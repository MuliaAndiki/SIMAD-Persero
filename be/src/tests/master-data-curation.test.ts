import { afterEach, describe, expect, it, spyOn } from 'bun:test';
import { DeleteObjectCommand, S3Client } from '@aws-sdk/client-s3';
import prisma from '../../prisma/client';
import { AppError } from '../http/error';
import institutionService from '../services/institution.service';
import internshipService from '../services/internship.service';
import notificationService from '../services/notification.service';

function stubPrismaModel(
  modelName:
    | 'user'
    | 'educationLevel'
    | 'institution'
    | 'institutionMajor'
    | 'internProfile'
    | 'skill'
    | 'internProfileSkill'
    | 'auditLog'
    | 'file'
    | '$transaction',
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

describe('Master Data Curation — Institusi & Keterampilan (Propose, Isolate, Verify, Merge)', () => {
  const restorers: Array<() => void> = [];

  afterEach(() => {
    while (restorers.length > 0) {
      restorers.pop()?.();
    }
  });

  it('InstitutionService.propose deduplicates VERIFIED match (name/shortName), enforces pending quota & archive guard', async () => {
    let archivedAt: Date | null = null;
    let pendingCount = 0;
    let verifiedMatch: Record<string, unknown> | null = {
      id: 'inst-usk',
      name: 'Universitas Syiah Kuala',
      shortName: 'USK',
      verificationStatus: 'VERIFIED',
    };
    let ownPendingMatch: Record<string, unknown> | null = null;

    stubPrismaModel(
      'user',
      {
        findUnique: async () => ({ id: 'intern-1', archivedAt, fullName: 'Budi' }),
        findMany: async () => [{ id: 'hr-1' }],
      },
      restorers,
    );
    stubPrismaModel(
      'educationLevel',
      {
        findUnique: async () => ({ id: 'edu-univ', name: 'Universitas' }),
      },
      restorers,
    );
    stubPrismaModel(
      'institution',
      {
        findFirst: async ({ where }: { where: Record<string, unknown> }) => {
          if (where.verificationStatus === 'VERIFIED') return verifiedMatch;
          if (where.verificationStatus === 'PENDING') return ownPendingMatch;
          return null;
        },
        count: async () => pendingCount,
        create: async ({ data }: { data: Record<string, unknown> }) => ({
          id: 'inst-new',
          ...data,
          createdAt: new Date(),
        }),
      },
      restorers,
    );
    stubPrismaModel('auditLog', { create: async () => ({}) }, restorers);

    const notifSpy = spyOn(notificationService, 'send').mockResolvedValue({} as any);
    restorers.push(() => notifSpy.mockRestore());

    // 1. Sudah ada di VERIFIED -> mengembalikan entri resmi tanpa membuat baris baru
    const deduped = await institutionService.propose('intern-1', {
      name: '  USK  ',
      educationLevelId: 'edu-univ',
    });
    expect(deduped.created).toBe(false);
    expect(deduped.outcome).toBe('ALREADY_VERIFIED');
    expect(deduped.institution.id).toBe('inst-usk');

    // 2. Baru benar-benar belum ada -> buat PENDING & kirim notifikasi ke HR
    verifiedMatch = null;
    const proposed = await institutionService.propose('intern-1', {
      name: 'Politeknik   Negeri Lhokseumawe',
      shortName: 'PNL',
      educationLevelId: 'edu-univ',
      city: 'Lhokseumawe',
      province: 'Aceh',
    });
    expect(proposed.created).toBe(true);
    expect(proposed.outcome).toBe('PROPOSED');
    expect(proposed.institution.verificationStatus).toBe('PENDING');
    expect(proposed.institution.name).toBe('Politeknik Negeri Lhokseumawe');
    expect(notifSpy).toHaveBeenCalledTimes(1);

    // 3. Kuota maks 3 PENDING per intern
    pendingCount = 3;
    ownPendingMatch = null;
    await expect(
      institutionService.propose('intern-1', {
        name: 'Kampus Keempat',
        educationLevelId: 'edu-univ',
      }),
    ).rejects.toThrow(AppError);

    // 4. Akun arsip alumni diblokir
    archivedAt = new Date();
    await expect(
      institutionService.propose('intern-1', {
        name: 'Kampus Baru',
        educationLevelId: 'edu-univ',
      }),
    ).rejects.toThrow(AppError);
  });

  it('InstitutionService isolates PENDING rows from other interns and verifies/merges atomically', async () => {
    const deletedR2Keys: string[] = [];
    const s3Spy = spyOn(S3Client.prototype, 'send').mockImplementation(async (cmd: any) => {
      if (cmd instanceof DeleteObjectCommand) {
        deletedR2Keys.push(cmd.input.Key ?? '');
      }
      return {} as any;
    });
    restorers.push(() => s3Spy.mockRestore());

    const notifSpy = spyOn(notificationService, 'send').mockResolvedValue({} as any);
    restorers.push(() => notifSpy.mockRestore());

    const sourceInst = {
      id: 'inst-pending',
      name: 'Unsyiah Banda Aceh',
      logo: 'https://pub-test.r2.dev/univImage/temp-logo.webp',
      verificationStatus: 'PENDING',
      proposedByUserId: 'intern-owner',
      institutionMajors: [
        { id: 'maj-overlap', name: 'Teknik   Informatika', institutionId: 'inst-pending' },
        { id: 'maj-unique', name: 'Sistem Informasi', institutionId: 'inst-pending' },
      ],
    };
    const targetInst = {
      id: 'inst-verified',
      name: 'Universitas Syiah Kuala',
      logo: 'https://pub-test.r2.dev/univImage/usk.webp',
      verificationStatus: 'VERIFIED',
      institutionMajors: [
        { id: 'maj-target-ti', name: 'Teknik Informatika', institutionId: 'inst-verified' },
      ],
    };

    const updatedMajors: Array<{ from: string; to: string }> = [];
    let profileUpdatedToInst = false;
    let deletedInstId = '';

    stubPrismaModel(
      'institution',
      {
        findUnique: async ({ where }: { where: { id: string } }) =>
          where.id === 'inst-pending'
            ? sourceInst
            : where.id === 'inst-verified'
              ? targetInst
              : null,
        count: async () => 0,
        delete: async ({ where }: { where: { id: string } }) => {
          deletedInstId = where.id;
          return sourceInst;
        },
      },
      restorers,
    );

    stubPrismaModel(
      'institutionMajor',
      {
        update: async () => ({}),
        delete: async () => ({}),
      },
      restorers,
    );
    stubPrismaModel(
      'internProfile',
      {
        updateMany: async ({
          where,
          data,
        }: {
          where: Record<string, string>;
          data: Record<string, string>;
        }) => {
          if (where.majorId && data.majorId) {
            updatedMajors.push({ from: where.majorId, to: data.majorId });
          }
          if (where.institutionId === 'inst-pending' && data.institutionId === 'inst-verified') {
            profileUpdatedToInst = true;
          }
          return { count: 1 };
        },
      },
      restorers,
    );
    stubPrismaModel('file', { findFirst: async () => null }, restorers);
    stubPrismaModel('auditLog', { create: async () => ({}) }, restorers);
    stubPrismaModel('$transaction', async (fn: any) => fn(prisma), restorers);

    // Intern lain tidak bisa melihat PENDING milik intern-owner (via roles array seperti AuthUser)
    await expect(
      institutionService.getById('inst-pending', { userId: 'other-intern', roles: ['intern'] }),
    ).rejects.toThrow(AppError);

    // Pemilik dan HR Admin dapat melihat
    const ownView = await institutionService.getById('inst-pending', {
      userId: 'intern-owner',
      roles: ['intern'],
    });
    expect(ownView.id).toBe('inst-pending');

    const hrView = await institutionService.getById('inst-pending', {
      userId: 'hr-1',
      roles: ['hr_admin'],
    });
    expect(hrView.id).toBe('inst-pending');

    // Merge ke target VERIFIED
    const merged = await institutionService.merge('inst-pending', 'inst-verified', 'hr-1');
    expect(merged.targetInstitutionId).toBe('inst-verified');
    expect(updatedMajors).toEqual([{ from: 'maj-overlap', to: 'maj-target-ti' }]);
    expect(profileUpdatedToInst).toBe(true);
    expect(deletedInstId).toBe('inst-pending');
    expect(deletedR2Keys).toEqual(['univImage/temp-logo.webp']);
    expect(notifSpy).toHaveBeenCalledTimes(1);
  });

  it('InternshipService.proposeSkill attaches skill to profile & mergeSkill migrates links safely without duplicates', async () => {
    const notifSpy = spyOn(notificationService, 'send').mockResolvedValue({} as any);
    restorers.push(() => notifSpy.mockRestore());

    let verifiedSkillMatch: Record<string, unknown> | null = null;
    const upsertedLinks: Array<{ skillId: string; proficiency: string }> = [];
    const createdLinksOnMerge: Array<{ profileId: string; skillId: string }> = [];

    stubPrismaModel(
      'user',
      {
        findUnique: async () => ({ id: 'intern-1', archivedAt: null }),
        findMany: async () => [{ id: 'hr-1' }],
      },
      restorers,
    );
    stubPrismaModel(
      'internProfile',
      {
        findUnique: async () => ({ id: 'prof-1', userId: 'intern-1' }),
      },
      restorers,
    );
    stubPrismaModel(
      'internProfileSkill',
      {
        upsert: async ({ create }: { create: { skillId: string; proficiency: string } }) => {
          upsertedLinks.push({ skillId: create.skillId, proficiency: create.proficiency });
          return create;
        },
        findMany: async () => [
          { internProfileId: 'prof-1', skillId: 'skill-pending', proficiency: 'INTERMEDIATE' },
          { internProfileId: 'prof-2', skillId: 'skill-pending', proficiency: 'ADVANCED' },
        ],
        findUnique: async ({
          where,
        }: {
          where: { internProfileId_skillId: { internProfileId: string; skillId: string } };
        }) => {
          // prof-1 sudah memiliki skill target, prof-2 belum
          if (where.internProfileId_skillId.internProfileId === 'prof-1') {
            return { internProfileId: 'prof-1', skillId: 'skill-target' };
          }
          return null;
        },
        create: async ({
          data,
        }: {
          data: { internProfileId: string; skillId: string };
        }) => {
          createdLinksOnMerge.push({ profileId: data.internProfileId, skillId: data.skillId });
          return data;
        },
        deleteMany: async () => ({ count: 2 }),
      },
      restorers,
    );
    stubPrismaModel(
      'skill',
      {
        findFirst: async () => verifiedSkillMatch,
        findUnique: async ({ where }: { where: { id: string } }) =>
          where.id === 'skill-pending'
            ? {
                id: 'skill-pending',
                name: 'AutoCAD Listrik',
                verificationStatus: 'PENDING',
                proposedByUserId: 'intern-1',
                icon: null,
              }
            : where.id === 'skill-target'
              ? {
                  id: 'skill-target',
                  name: 'AutoCAD Electrical',
                  verificationStatus: 'VERIFIED',
                  icon: null,
                }
              : null,
        count: async () => 0,
        create: async ({ data }: { data: Record<string, unknown> }) => ({
          id: 'skill-pending',
          ...data,
        }),
        delete: async () => ({ id: 'skill-pending' }),
      },
      restorers,
    );
    stubPrismaModel('auditLog', { create: async () => ({}) }, restorers);
    stubPrismaModel('$transaction', async (fn: any) => fn(prisma), restorers);

    const proposed = await internshipService.proposeSkill('intern-1', {
      name: 'AutoCAD   Listrik',
      category: 'Design',
      proficiency: 'INTERMEDIATE',
      attachToProfile: true,
    });
    expect(proposed.created).toBe(true);
    expect(proposed.attached).toBe(true);
    expect(upsertedLinks).toEqual([{ skillId: 'skill-pending', proficiency: 'INTERMEDIATE' }]);

    // Merge idempoten: prof-1 tidak duplikat, prof-2 dipindah ke skill-target
    const merged = await internshipService.mergeSkill('skill-pending', 'skill-target', 'hr-1');
    expect(merged.targetSkillId).toBe('skill-target');
    expect(createdLinksOnMerge).toEqual([{ profileId: 'prof-2', skillId: 'skill-target' }]);

    // Deduplikasi ke VERIFIED bila sudah ada
    verifiedSkillMatch = { id: 'skill-target', name: 'AutoCAD Electrical' };
    const existingRes = await internshipService.proposeSkill('intern-1', {
      name: 'autocad electrical',
      category: 'Design',
      proficiency: 'ADVANCED',
    });
    expect(existingRes.created).toBe(false);
    expect(existingRes.outcome).toBe('ALREADY_VERIFIED');
  });
});
