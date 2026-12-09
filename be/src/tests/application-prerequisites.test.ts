import { randomUUID } from 'node:crypto';
import { describe, expect, it, spyOn } from 'bun:test';
import applicationService from '@/services/application.service';
import { emailService } from '@/services/email.service';
import prisma from '../../prisma/client';

describe('Application Prerequisites — InternProfile & Minimal 1 Skill Gate', () => {
  it('blocks create & submit until both InternProfile and at least 1 skill exist, while getMyApplications returns [] safely', async () => {
    const suffix = randomUUID().slice(0, 8);
    const futureStart = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const futureEnd = new Date(Date.now() + 70 * 24 * 60 * 60 * 1000).toISOString();

    const user = await prisma.user.create({
      data: {
        fullName: `Prereq Intern ${suffix}`,
        email: `prereq-${suffix}@simad.test`,
        isActive: true,
        emailVerified: true,
      },
    });

    const office = await prisma.officeLocation.create({
      data: { name: `Prereq Office ${suffix}` },
    });
    const institution = await prisma.institution.create({
      data: { name: `Prereq Univ ${suffix}`, shortName: `PU-${suffix}` },
    });
    const major = await prisma.institutionMajor.create({
      data: { name: `Informatika ${suffix}`, institutionId: institution.id },
    });
    const skill = await prisma.skill.create({
      data: { name: `TypeScript ${suffix}`, category: 'Programming' },
    });
    const cvFile = await prisma.file.create({
      data: {
        originalName: 'cv.pdf',
        fileName: `cv-${suffix}.pdf`,
        mimeType: 'application/pdf',
        extension: 'pdf',
        size: BigInt(1024),
        storageProvider: 'r2',
        url: `cv/cv-${suffix}.pdf`,
        uploadedById: user.id,
      },
    });
    const letterFile = await prisma.file.create({
      data: {
        originalName: 'surat.pdf',
        fileName: `surat-${suffix}.pdf`,
        mimeType: 'application/pdf',
        extension: 'pdf',
        size: BigInt(1024),
        storageProvider: 'r2',
        url: `surat-pengantar/surat-${suffix}.pdf`,
        uploadedById: user.id,
      },
    });

    let internProfileId: string | null = null;
    let createdAppId: string | null = null;
    const emailSpy = spyOn(emailService, 'sendEmail').mockResolvedValue(undefined);

    try {
      // 1. Tanpa InternProfile: getMyApplications return [] (bukan 422), create ditolak 422
      const emptyApps = await applicationService.getMyApplications(user.id);
      expect(emptyApps).toEqual([]);

      await expect(
        applicationService.create(user.id, {
          requestedStartDate: futureStart,
          requestedEndDate: futureEnd,
          officeLocationId: office.id,
          cvFileId: cvFile.id,
          facultyLetterFileId: letterFile.id,
        }),
      ).rejects.toThrow('Profil magang belum lengkap');

      // 2. Punya InternProfile tetapi 0 skill: create tetap ditolak 422
      const profile = await prisma.internProfile.create({
        data: {
          userId: user.id,
          studentNumber: `NIM-${suffix}`,
          institutionId: institution.id,
          majorId: major.id,
          phone: `0812${suffix.slice(0, 8)}`,
        },
      });
      internProfileId = profile.id;

      await expect(
        applicationService.create(user.id, {
          requestedStartDate: futureStart,
          requestedEndDate: futureEnd,
          officeLocationId: office.id,
          cvFileId: cvFile.id,
          facultyLetterFileId: letterFile.id,
        }),
      ).rejects.toThrow('Keterampilan (skill) belum diisi');

      // 3. Tambahkan minimal 1 skill -> create draft berhasil!
      await prisma.internProfileSkill.create({
        data: {
          internProfileId: profile.id,
          skillId: skill.id,
          proficiency: 'INTERMEDIATE',
        },
      });

      const created = await applicationService.create(user.id, {
        requestedStartDate: futureStart,
        requestedEndDate: futureEnd,
        officeLocationId: office.id,
        cvFileId: cvFile.id,
        facultyLetterFileId: letterFile.id,
        motivation: 'Belajar sistem distribusi kelistrikan',
      });
      expect(created).not.toBeNull();
      if (!created) throw new Error('Expected application draft to be created');
      createdAppId = created.id;
      expect(created.status).toBe('DRAFT');

      // 4. Jika semua skill dihapus sebelum submit -> submit juga ditolak 422!
      await prisma.internProfileSkill.deleteMany({
        where: { internProfileId: profile.id },
      });

      await expect(applicationService.submit(created.id, user.id)).rejects.toThrow(
        'Keterampilan (skill) belum diisi',
      );

      // 5. Tambahkan skill kembali -> submit berhasil!
      await prisma.internProfileSkill.create({
        data: {
          internProfileId: profile.id,
          skillId: skill.id,
          proficiency: 'ADVANCED',
        },
      });
      const submitted = await applicationService.submit(created.id, user.id);
      expect(submitted.status).toBe('SUBMITTED');
    } finally {
      emailSpy.mockRestore();
      if (createdAppId) {
        await prisma.applicationDocument.deleteMany({ where: { applicationId: createdAppId } });
        await prisma.internshipApplication.deleteMany({ where: { id: createdAppId } });
      }
      if (internProfileId) {
        await prisma.internProfileSkill.deleteMany({ where: { internProfileId } });
        await prisma.internProfile.deleteMany({ where: { id: internProfileId } });
      }
      await prisma.file.deleteMany({ where: { id: { in: [cvFile.id, letterFile.id] } } });
      await prisma.skill.deleteMany({ where: { id: skill.id } });
      await prisma.institutionMajor.deleteMany({ where: { id: major.id } });
      await prisma.institution.deleteMany({ where: { id: institution.id } });
      await prisma.officeLocation.deleteMany({ where: { id: office.id } });
      await prisma.user.deleteMany({ where: { id: user.id } });
    }
  });
});
