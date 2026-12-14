import { afterEach, describe, expect, it, spyOn } from 'bun:test';
import { DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import sharp from 'sharp';
import prisma from '../../prisma/client';
import { AppError } from '../http/error';
import FileService from '../services/file.service';
import internshipService from '../services/internship.service';
import { isAllowedR2Key, resolveR2Folder } from '../utils/r2-utils';
import { SKILL_ICON_TARGET_MAX_BYTES, SKILL_ICON_WEBP_MAX_DIMENSION } from '../utils/storage.util';

async function createTransparentIconPng(width = 800, height = 600): Promise<Buffer> {
  return sharp({
    create: {
      width,
      height,
      channels: 4,
      background: { r: 14, g: 165, b: 233, alpha: 0.7 },
    },
  })
    .png()
    .toBuffer();
}

function stubPrismaModel(
  modelName: 'file' | 'skill' | 'internProfileSkill' | '$transaction',
  delegate: unknown,
  restorers: Array<() => void>,
) {
  const prismaRecord = prisma as unknown as Record<string, unknown>;
  const original = prismaRecord[modelName];
  prismaRecord[modelName] = delegate;
  restorers.push(() => {
    prismaRecord[modelName] = original;
  });
}

describe('Skill Icon Upload, WebP Compression & R2 Lifecycle', () => {
  const restorers: Array<() => void> = [];

  afterEach(() => {
    while (restorers.length > 0) {
      restorers.pop()?.();
    }
  });

  it('recognizes skillImage R2 folder as valid and routes images there', () => {
    expect(isAllowedR2Key('skillImage/typescript-123.webp')).toBe(true);
    expect(resolveR2Folder('image/webp', 'skillImage')).toBe('skillImage');
  });

  it('FileService.upload compacts skillImage PNG into transparent WebP within 256px & 50KB', async () => {
    const putKeys: Array<{ key: string; contentType: string; body: Buffer }> = [];
    const s3Spy = spyOn(S3Client.prototype, 'send').mockImplementation(async (cmd: any) => {
      if (cmd instanceof PutObjectCommand) {
        putKeys.push({
          key: cmd.input.Key ?? '',
          contentType: cmd.input.ContentType ?? '',
          body: cmd.input.Body as Buffer,
        });
      }
      return {} as any;
    });
    restorers.push(() => s3Spy.mockRestore());

    stubPrismaModel(
      'file',
      {
        create: async ({ data }: { data: Record<string, unknown> }) => ({
          id: 'file-skill-1',
          ...data,
          createdAt: new Date(),
        }),
      },
      restorers,
    );

    const pngBuf = await createTransparentIconPng(800, 600);
    const uploaded = await FileService.upload('user-hr-1', {
      originalName: 'typescript-logo.png',
      mimeType: 'image/png',
      size: pngBuf.length,
      buffer: pngBuf,
      folder: 'skillImage',
    });

    expect(uploaded.extension).toBe('webp');
    expect(uploaded.mimeType).toBe('image/webp');
    expect(uploaded.url).toContain('/skillImage/');
    expect(uploaded.url?.endsWith('.webp')).toBe(true);
    expect(putKeys.length).toBe(1);
    expect(putKeys[0].key).toStartWith('skillImage/');
    expect(putKeys[0].contentType).toBe('image/webp');
    expect(putKeys[0].body.length).toBeLessThanOrEqual(SKILL_ICON_TARGET_MAX_BYTES);

    const meta = await sharp(putKeys[0].body).metadata();
    expect(meta.format).toBe('webp');
    expect(meta.hasAlpha).toBe(true);
    expect(meta.width ?? 0).toBeLessThanOrEqual(SKILL_ICON_WEBP_MAX_DIMENSION);
    expect(meta.height ?? 0).toBeLessThanOrEqual(SKILL_ICON_WEBP_MAX_DIMENSION);
  });

  it('rejects dangerous skill icon URL schemes and persists valid R2 URL', async () => {
    let createdPayload: Record<string, unknown> | undefined;
    stubPrismaModel(
      'skill',
      {
        findFirst: async () => null,
        create: async ({ data }: { data: Record<string, unknown> }) => {
          createdPayload = data;
          return { id: 'skill-1', ...data, createdAt: new Date() };
        },
      },
      restorers,
    );

    await expect(
      internshipService.createSkill({
        name: 'XSS Skill',
        category: 'Security',
        icon: 'javascript:alert(1)',
      }),
    ).rejects.toThrow(AppError);

    await expect(
      internshipService.createSkill({
        name: 'Data URL Skill',
        category: 'Security',
        icon: 'data:text/html,<script>alert(1)</script>',
      }),
    ).rejects.toThrow(AppError);

    const validIconUrl = 'https://pub-test.r2.dev/skillImage/react-abc.webp';
    const created = await internshipService.createSkill({
      name: 'React',
      category: 'Frontend',
      icon: validIconUrl,
    });

    expect(created.icon).toBe(validIconUrl);
    expect(createdPayload).toEqual({
      name: 'React',
      category: 'Frontend',
      icon: validIconUrl,
    });
  });

  it('cleans up old R2 skill icon file when replaced/cleared on update or deleted, respecting shared refs', async () => {
    const deletedR2Keys: string[] = [];
    const softDeletedFileIds: string[] = [];

    const s3Spy = spyOn(S3Client.prototype, 'send').mockImplementation(async (cmd: any) => {
      if (cmd instanceof DeleteObjectCommand) {
        deletedR2Keys.push(cmd.input.Key ?? '');
      }
      return {} as any;
    });
    restorers.push(() => s3Spy.mockRestore());

    const skillIconOld = 'https://pub-test.r2.dev/skillImage/old-ts.webp';
    const skillIconNew = 'https://pub-test.r2.dev/skillImage/new-ts.webp';
    let currentIcon: string | null = skillIconOld;
    let sharedRefCount = 0;

    stubPrismaModel(
      'skill',
      {
        findUnique: async () => ({
          id: 'skill-ts',
          name: 'TypeScript',
          category: 'Language',
          icon: currentIcon,
        }),
        findFirst: async () => null,
        update: async ({ data }: { data: Record<string, unknown> }) => {
          if ('icon' in data) {
            currentIcon = (data.icon as string | null) ?? null;
          }
          return {
            id: 'skill-ts',
            name: 'TypeScript',
            category: 'Language',
            icon: currentIcon,
          };
        },
        count: async () => sharedRefCount,
        delete: async () => ({
          id: 'skill-ts',
          name: 'TypeScript',
          category: 'Language',
          icon: currentIcon,
        }),
      },
      restorers,
    );

    stubPrismaModel(
      'internProfileSkill',
      {
        deleteMany: async () => ({ count: 1 }),
      },
      restorers,
    );

    stubPrismaModel(
      '$transaction',
      async (ops: unknown) => Promise.all(ops as Promise<unknown>[]),
      restorers,
    );

    stubPrismaModel(
      'file',
      {
        findFirst: async ({ where }: { where: { url?: string } }) => ({
          id: where.url === skillIconOld ? 'file-old' : 'file-new',
        }),
        update: async ({ where }: { where: { id: string } }) => {
          softDeletedFileIds.push(where.id);
          return {};
        },
      },
      restorers,
    );

    // 1. Replace icon when unreferenced elsewhere -> removes old file
    const updated = await internshipService.updateSkill('skill-ts', { icon: skillIconNew });
    expect(updated.icon).toBe(skillIconNew);
    expect(softDeletedFileIds).toEqual(['file-old']);
    expect(deletedR2Keys).toEqual(['skillImage/old-ts.webp']);

    // 2. Delete skill while sharedRefCount = 1 -> preserves R2 object
    sharedRefCount = 1;
    await internshipService.deleteSkill('skill-ts');
    expect(deletedR2Keys).toEqual(['skillImage/old-ts.webp']);

    // 3. Clear icon with null when sharedRefCount = 0 -> deletes file-new
    sharedRefCount = 0;
    const cleared = await internshipService.updateSkill('skill-ts', { icon: null });
    expect(cleared.icon).toBeNull();
    expect(softDeletedFileIds).toEqual(['file-old', 'file-new']);
    expect(deletedR2Keys).toEqual(['skillImage/old-ts.webp', 'skillImage/new-ts.webp']);
  });
});
