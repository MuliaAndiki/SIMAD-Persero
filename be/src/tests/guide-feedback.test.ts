import { afterEach, describe, expect, it } from 'bun:test';
import GuideService from '@/services/guide.service';
import prisma from '../../prisma/client';

function stubPrismaProp(prop: string, value: unknown, restorers: Array<() => void>) {
  const target = prisma as unknown as Record<string, unknown>;
  const descriptor = Object.getOwnPropertyDescriptor(target, prop);
  Object.defineProperty(target, prop, {
    value,
    configurable: true,
    writable: true,
  });
  restorers.push(() => {
    if (descriptor) {
      Object.defineProperty(target, prop, descriptor);
    } else {
      delete target[prop];
    }
  });
}

describe('GuideService.submitFeedback', () => {
  const restorers: Array<() => void> = [];

  afterEach(() => {
    for (const restore of restorers.splice(0).reverse()) {
      restore();
    }
  });

  it('creates anonymous feedback with hashed client fingerprint (never raw IP)', async () => {
    let createdData = null as Record<string, unknown> | null;
    stubPrismaProp(
      'guideFeedback',
      {
        findFirst: async () => null,
        create: async (args: { data: Record<string, unknown> }) => {
          createdData = args.data;
          return {
            id: '00000000-0000-0000-0000-000000000001',
            articleSlug: args.data.articleSlug,
            audience: args.data.audience,
            helpful: args.data.helpful,
            createdAt: new Date('2026-12-19T05:00:00Z'),
          };
        },
      },
      restorers,
    );

    const res = await GuideService.submitFeedback(
      {
        articleSlug: 'mengajukan-magang',
        audience: 'candidate',
        helpful: true,
        comment: '  Langkahnya jelas  ',
      },
      { userId: null, ip: '203.0.113.10', userAgent: 'Mozilla/5.0 Test' },
    );

    expect(res.updated).toBe(false);
    expect(createdData).not.toBeNull();
    expect(createdData?.comment).toBe('Langkahnya jelas');
    expect(createdData?.userId).toBeNull();
    expect(String(createdData?.clientHash)).toMatch(/^[a-f0-9]{64}$/);
    expect(String(createdData?.clientHash)).not.toContain('203.0.113.10');
  });

  it('updates existing feedback within 24h window instead of inserting duplicate', async () => {
    let updatedPayload = null as Record<string, unknown> | null;
    stubPrismaProp(
      'guideFeedback',
      {
        findFirst: async () => ({
          id: '00000000-0000-0000-0000-000000000099',
          userId: 'user-1',
        }),
        update: async (args: { data: Record<string, unknown> }) => {
          updatedPayload = args.data;
          return {
            id: '00000000-0000-0000-0000-000000000099',
            articleSlug: 'absensi-check-in-check-out',
            audience: 'intern',
            helpful: args.data.helpful,
            createdAt: new Date('2026-12-19T05:00:00Z'),
          };
        },
      },
      restorers,
    );

    const res = await GuideService.submitFeedback(
      {
        articleSlug: 'absensi-check-in-check-out',
        audience: 'intern',
        helpful: false,
        comment: 'Butuh info radius',
      },
      { userId: 'user-1', ip: '10.0.0.1', userAgent: 'TestAgent' },
    );

    expect(res.updated).toBe(true);
    expect(updatedPayload?.helpful).toBe(false);
    expect(updatedPayload?.comment).toBe('Butuh info radius');
  });

  it('rejects invalid article slug characters', async () => {
    await expect(
      GuideService.submitFeedback(
        { articleSlug: '../secret', audience: 'candidate', helpful: true },
        { userId: null, ip: '127.0.0.1', userAgent: 'Test' },
      ),
    ).rejects.toThrow('Slug artikel tidak valid');
  });
});
