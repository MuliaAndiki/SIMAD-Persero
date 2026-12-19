import { DEFAULT_ATTENDANCE_HOURS } from '@/constants/attendance.constants';
import { AppError } from '@/http/error';
import {
  formatTimeWib,
  sendApplicationRejectedEmail,
  sendApplicationSubmittedEmail,
  sendNewApplicationHrEmail,
  sendStartDateEmail,
  sendSupervisorAssignmentEmail,
} from '@/services/email.service';
import FileService from '@/services/file.service';
import notificationService from '@/services/notification.service';
import {
  ACTIVE_APPLICATION_STATUSES,
  ApplicationDocumentType,
  type ApplicationQuery,
  ApplicationStatus,
  type ApproveApplicationBody,
  type CreateApplicationBody,
  type RejectApplicationBody,
  type UpdateApplicationBody,
} from '@/types/application.types';
import type { AuthUser } from '@/types/auth.types';
import { InternshipStatus } from '@/types/internship.types';
import { calculateLockedEndDate, parseIsoDateUtc } from '@/utils/duration.util';
import { MASTER_DATA_STATUS, findActiveHrAdmins } from '@/utils/master-data.util';
import prisma from '../../prisma/client';
import { getLogger } from '../utils/logger';

/**
 * Service layer for the Internship Application module.
 * Source: docs/07-api-specification.md §14, docs/05-state-machine.md §8,
 *         docs/04-business-rules.md §10-11 (BR-APP-013..018).
 */
class ApplicationService {
  // ─── Helpers ─────────────────────────────────────────────────

  /** Konversi BigInt `file.size` ke `number | null` agar aman diserialisasi oleh `JSON.stringify`. */
  private serializeApplication<
    T extends {
      documents?: Array<{ file?: { size?: bigint | number | null } | null }>;
    },
  >(app: T | null) {
    if (!app?.documents) return app;
    return {
      ...app,
      documents: app.documents.map((doc) => ({
        ...doc,
        file: doc.file
          ? {
              ...doc.file,
              size: doc.file.size != null ? Number(doc.file.size) : null,
            }
          : doc.file,
      })),
    };
  }

  /** Generate a unique application number: APP-YYYYMMDD-XXXX */
  private generateApplicationNumber(): string {
    const now = new Date();
    const datePart = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, '0'),
      String(now.getDate()).padStart(2, '0'),
    ].join('');
    const random = Math.floor(1000 + Math.random() * 9000);
    return `APP-${datePart}-${random}`;
  }

  /** Resolve the current user's intern profile id, or throw. */
  private async getInternProfileId(userId: string): Promise<string> {
    const profile = await prisma.internProfile.findUnique({
      where: { userId },
      select: { id: true, deletedAt: true },
    });
    if (!profile || profile.deletedAt) {
      throw new AppError(
        422,
        'Profil magang belum lengkap. Silakan lengkapi profil magang terlebih dahulu.',
      );
    }
    return profile.id;
  }

  /**
   * Memastikan intern telah melengkapi kedua prasyarat pengajuan:
   * 1. Profil magang (institusi, jurusan, NIM/NPM, nomor telepon)
   * 2. Minimal 1 keterampilan (skill) pada profil magang
   */
  private async assertInternReadyForApplication(userId: string): Promise<string> {
    const profile = (await prisma.internProfile.findUnique({
      where: { userId },
      select: {
        id: true,
        deletedAt: true,
        institutionId: true,
        majorId: true,
        studentNumber: true,
        phone: true,
        institution: {
          select: { id: true, verificationStatus: true },
        },
        user: {
          select: { archivedAt: true },
        },
        internships: {
          where: { status: InternshipStatus.ARCHIVED },
          select: { id: true },
          take: 1,
        },
        _count: {
          select: { profileSkills: true },
        },
      },
    })) as {
      id: string;
      deletedAt: Date | null;
      institutionId: string | null;
      majorId: string | null;
      studentNumber: string;
      phone: string;
      institution?: { id: string; verificationStatus: string } | null;
      user?: { archivedAt?: Date | null } | null;
      internships?: Array<{ id: string }>;
      _count: { profileSkills: number };
    } | null;
    if (profile?.user?.archivedAt || (profile?.internships?.length ?? 0) > 0) {
      throw new AppError(
        403,
        'Akun alumni berada dalam mode Arsip (hanya-baca) dan tidak dapat membuat pengajuan magang baru.',
      );
    }
    if (!profile || profile.deletedAt || !profile.studentNumber?.trim() || !profile.phone?.trim()) {
      throw new AppError(
        422,
        'Profil magang belum lengkap. Silakan lengkapi profil magang terlebih dahulu.',
      );
    }
    if (
      !profile.institutionId ||
      !profile.institution ||
      profile.institution.verificationStatus === MASTER_DATA_STATUS.REJECTED ||
      !profile.majorId
    ) {
      throw new AppError(
        422,
        'Institusi pendidikan Anda belum dipilih atau sudah dihapus. Silakan pilih ulang Institusi Pendidikan di menu Profil Magang terlebih dahulu.',
      );
    }
    if (profile._count.profileSkills < 1) {
      throw new AppError(
        422,
        'Keterampilan (skill) belum diisi. Tambahkan minimal 1 keterampilan di profil magang terlebih dahulu.',
      );
    }
    return profile.id;
  }

  /** Ensure no other active application exists for this intern profile. */
  private async assertNoActiveApplication(internProfileId: string, excludeId?: string) {
    const where: Record<string, unknown> = {
      internProfileId,
      status: { in: ACTIVE_APPLICATION_STATUSES },
    };
    if (excludeId) {
      where.id = { not: excludeId };
    }
    const existing = await prisma.internshipApplication.findFirst({ where });
    if (existing) {
      throw new AppError(
        409,
        'You already have an active application. Please wait until it is resolved.',
      );
    }
  }

  /** Validate date range. */
  private validateDates(startDate: string, endDate: string) {
    const start = new Date(startDate);
    const end = new Date(endDate);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      throw new AppError(400, 'Invalid date format');
    }
    if (start >= end) {
      throw new AppError(400, 'Start date must be before end date');
    }
    if (start < new Date()) {
      throw new AppError(400, 'Start date must be in the future');
    }
  }

  /** Validate that a file exists and is not deleted. */
  private async assertFileExists(fileId: string, label = 'File') {
    const file = await prisma.file.findUnique({
      where: { id: fileId },
      select: { id: true, deletedAt: true },
    });
    if (!file || file.deletedAt) {
      throw new AppError(404, `${label} not found`);
    }
  }

  /** Validate that the office location exists. */
  private async assertOfficeExists(officeLocationId: string) {
    const office = await prisma.officeLocation.findUnique({
      where: { id: officeLocationId },
      select: { id: true },
    });
    if (!office) {
      throw new AppError(404, 'Office location not found');
    }
  }

  // ─── 14.1 Create Application ────────────────────────────────

  public async create(userId: string, input: CreateApplicationBody) {
    const internProfileId = await this.assertInternReadyForApplication(userId);
    await this.assertNoActiveApplication(internProfileId);
    this.validateDates(input.requestedStartDate, input.requestedEndDate);
    await this.assertOfficeExists(input.officeLocationId);

    // Resolve primary introduction letter file (for backwards compatibility)
    const introFileId = input.facultyLetterFileId || input.coverLetterFileId || input.cvFileId;

    if (!introFileId) {
      throw new AppError(
        400,
        'Dokumen pengajuan magang (CV / Surat Permohonan) wajib dilampirkan.',
      );
    }

    await this.assertFileExists(introFileId, 'Dokumen pengajuan');

    if (input.cvFileId) {
      await this.assertFileExists(input.cvFileId, 'CV File');
    }
    if (input.facultyLetterFileId) {
      await this.assertFileExists(input.facultyLetterFileId, 'Surat Permohonan Fakultas');
    }

    return prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`app_create_${internProfileId}`}))`;
      const activeExisting = await tx.internshipApplication.findFirst({
        where: {
          internProfileId,
          status: { in: ACTIVE_APPLICATION_STATUSES },
        },
        select: { id: true },
      });
      if (activeExisting) {
        throw new AppError(
          409,
          'You already have an active application. Please wait until it is resolved.',
        );
      }

      const app = await tx.internshipApplication.create({
        data: {
          internProfileId,
          applicationNumber: this.generateApplicationNumber(),
          introductionLetterFileId: introFileId,
          requestedStartDate: new Date(input.requestedStartDate),
          requestedEndDate: new Date(input.requestedEndDate),
          motivation: input.motivation?.trim() || null,
          officeLocationId: input.officeLocationId,
          status: ApplicationStatus.DRAFT,
        },
      });

      // Simpan dokumen CV jika ada
      if (input.cvFileId) {
        await tx.applicationDocument.create({
          data: {
            applicationId: app.id,
            fileId: input.cvFileId,
            type: ApplicationDocumentType.CV,
          },
        });
      }

      // Simpan dokumen Surat Permohonan Fakultas jika ada
      if (input.facultyLetterFileId) {
        await tx.applicationDocument.create({
          data: {
            applicationId: app.id,
            fileId: input.facultyLetterFileId,
            type: ApplicationDocumentType.FACULTY_REQUEST_LETTER,
          },
        });
      }

      const created = await tx.internshipApplication.findUnique({
        where: { id: app.id },
        include: {
          documents: {
            include: {
              file: {
                select: { id: true, originalName: true, mimeType: true, url: true, size: true },
              },
            },
          },
          introductionLetterFile: {
            select: { id: true, originalName: true, mimeType: true, url: true },
          },
          officeLocation: { select: { id: true, name: true } },
        },
      });
      return this.serializeApplication(created);
    });
  }

  // ─── 14.2 Get My Applications ───────────────────────────────

  public async getMyApplications(userId: string) {
    const profile = await prisma.internProfile.findUnique({
      where: { userId },
      select: { id: true, deletedAt: true },
    });
    if (!profile || profile.deletedAt) {
      return [];
    }
    const internProfileId = profile.id;

    const apps = await prisma.internshipApplication.findMany({
      where: { internProfileId },
      orderBy: { createdAt: 'desc' },
      include: {
        documents: {
          include: {
            file: {
              select: { id: true, originalName: true, mimeType: true, url: true, size: true },
            },
          },
        },
        introductionLetterFile: {
          select: { id: true, originalName: true, mimeType: true, url: true },
        },
        officeLocation: { select: { id: true, name: true } },
      },
    });
    return apps.map((app) => this.serializeApplication(app));
  }

  // ─── 14.3 Update Draft Application ──────────────────────────

  public async updateDraft(id: string, userId: string, input: UpdateApplicationBody) {
    const app = await this.findOwnedApplication(id, userId);

    if (app.status !== ApplicationStatus.DRAFT) {
      throw new AppError(400, 'Only DRAFT applications can be edited');
    }

    const data: Record<string, unknown> = {};

    if (input.requestedStartDate !== undefined || input.requestedEndDate !== undefined) {
      const startDate = input.requestedStartDate ?? app.requestedStartDate?.toISOString();
      const endDate = input.requestedEndDate ?? app.requestedEndDate?.toISOString();
      if (startDate && endDate) {
        this.validateDates(startDate, endDate);
      }
      if (input.requestedStartDate) {
        data.requestedStartDate = new Date(input.requestedStartDate);
      }
      if (input.requestedEndDate) {
        data.requestedEndDate = new Date(input.requestedEndDate);
      }
    }

    if (input.motivation !== undefined) {
      data.motivation = input.motivation.trim() || null;
    }

    if (input.coverLetterFileId !== undefined) {
      await this.assertFileExists(input.coverLetterFileId, 'Cover letter');
      data.introductionLetterFileId = input.coverLetterFileId;
    }

    if (input.officeLocationId !== undefined) {
      await this.assertOfficeExists(input.officeLocationId);
      data.officeLocationId = input.officeLocationId;
    }

    const existingDocs = await prisma.applicationDocument.findMany({
      where: { applicationId: id },
      select: { fileId: true },
    });
    const candidateOldFileIds = Array.from(
      new Set(
        [app.introductionLetterFileId, ...existingDocs.map((d) => d.fileId)].filter(
          (fileId): fileId is string => Boolean(fileId),
        ),
      ),
    );

    const updatedApp = await prisma.$transaction(async (tx) => {
      if (Object.keys(data).length > 0) {
        await tx.internshipApplication.update({ where: { id }, data });
      }

      if (input.cvFileId) {
        await this.assertFileExists(input.cvFileId, 'CV File');
        await tx.applicationDocument.upsert({
          where: {
            applicationId_type: {
              applicationId: id,
              type: ApplicationDocumentType.CV,
            },
          },
          update: { fileId: input.cvFileId },
          create: {
            applicationId: id,
            fileId: input.cvFileId,
            type: ApplicationDocumentType.CV,
          },
        });
      }

      if (input.facultyLetterFileId) {
        await this.assertFileExists(input.facultyLetterFileId, 'Surat Permohonan Fakultas');
        await tx.applicationDocument.upsert({
          where: {
            applicationId_type: {
              applicationId: id,
              type: ApplicationDocumentType.FACULTY_REQUEST_LETTER,
            },
          },
          update: { fileId: input.facultyLetterFileId },
          create: {
            applicationId: id,
            fileId: input.facultyLetterFileId,
            type: ApplicationDocumentType.FACULTY_REQUEST_LETTER,
          },
        });
        await tx.internshipApplication.update({
          where: { id },
          data: { introductionLetterFileId: input.facultyLetterFileId },
        });
      }

      const updated = await tx.internshipApplication.findUnique({
        where: { id },
        include: {
          documents: {
            include: {
              file: {
                select: { id: true, originalName: true, mimeType: true, url: true, size: true },
              },
            },
          },
          introductionLetterFile: {
            select: { id: true, originalName: true, mimeType: true, url: true },
          },
          officeLocation: { select: { id: true, name: true } },
        },
      });
      return this.serializeApplication(updated);
    });

    const activeFileIds = new Set<string>(
      [
        updatedApp?.introductionLetterFile?.id,
        ...(updatedApp?.documents ?? []).map((doc) => (doc.file as { id?: string } | null)?.id),
      ].filter((fileId): fileId is string => Boolean(fileId)),
    );

    const orphanedIds = candidateOldFileIds.filter((oldId) => !activeFileIds.has(oldId));
    if (orphanedIds.length > 0) {
      await Promise.all(
        orphanedIds.map((oldId) => FileService.removeIfUnreferenced(oldId).catch(() => {})),
      );
    }

    return updatedApp;
  }

  // ─── 14.4 Submit Application ────────────────────────────────

  public async submit(id: string, userId: string) {
    await this.assertInternReadyForApplication(userId);
    const app = await this.findOwnedApplication(id, userId);

    if (app.status !== ApplicationStatus.DRAFT && app.status !== ApplicationStatus.RESUBMITTED) {
      throw new AppError(400, 'Only DRAFT or RESUBMITTED applications can be submitted');
    }

    if (!app.requestedStartDate || !app.requestedEndDate) {
      throw new AppError(
        400,
        'Tanggal mulai dan tanggal selesai magang wajib diisi sebelum mengajukan',
      );
    }

    // Validasi kelengkapan dokumen wajib v1.0.1 (CV dan Surat Permohonan Fakultas)
    const docs = await prisma.applicationDocument.findMany({
      where: { applicationId: id },
    });

    const hasCv = docs.some((d) => d.type === ApplicationDocumentType.CV);
    const hasFacultyLetter =
      docs.some((d) => d.type === ApplicationDocumentType.FACULTY_REQUEST_LETTER) ||
      Boolean(app.introductionLetterFileId);

    if (!hasCv || !hasFacultyLetter) {
      throw new AppError(
        400,
        'Dokumen CV dan Surat Permohonan Fakultas wajib diunggah sebelum mengajukan permohonan magang.',
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const transition = await tx.internshipApplication.updateMany({
        where: {
          id,
          status: { in: [ApplicationStatus.DRAFT, ApplicationStatus.RESUBMITTED] },
        },
        data: { status: ApplicationStatus.SUBMITTED },
      });
      if (transition.count === 0) {
        throw new AppError(400, 'Only DRAFT or RESUBMITTED applications can be submitted');
      }

      return tx.internshipApplication.findUniqueOrThrow({
        where: { id },
        include: {
          documents: {
            include: {
              file: {
                select: { id: true, originalName: true, mimeType: true, url: true },
              },
            },
          },
          internProfile: {
            select: {
              institution: { select: { name: true } },
              user: { select: { id: true, fullName: true, email: true } },
            },
          },
          officeLocation: { select: { id: true, name: true } },
        },
      });
    });

    // Kirim email terima kasih ke calon peserta + kabari HR Admin unit (best-effort).
    const internUser = updated.internProfile?.user;
    const submitNotifyTasks: Promise<unknown>[] = [];

    if (internUser?.email) {
      submitNotifyTasks.push(
        sendApplicationSubmittedEmail({
          to: internUser.email,
          fullName: internUser.fullName,
          applicationNumber: updated.applicationNumber,
          officeName: updated.officeLocation?.name ?? null,
          requestedStartDate: updated.requestedStartDate,
          requestedEndDate: updated.requestedEndDate,
        }).catch((err) => {
          getLogger().warn(
            { err, applicationId: id },
            '[submit] Gagal mengirim email konfirmasi pengajuan magang',
          );
        }),
      );
    }

    const hrAdmins = await findActiveHrAdmins(
      updated.officeLocation?.id ?? updated.officeLocationId,
    );
    if (hrAdmins.length > 0) {
      const hrUserIds = hrAdmins.map((u) => u.id).filter(Boolean);
      if (hrUserIds.length > 0 && typeof notificationService?.send === 'function') {
        submitNotifyTasks.push(
          notificationService
            .send(userId, {
              userIds: hrUserIds,
              typeCode: 'APPLICATION_SUBMITTED',
              title: 'Pengajuan Magang Baru Masuk',
              message: `${internUser?.fullName ?? 'Calon peserta'} mengajukan permohonan magang (${updated.applicationNumber ?? '-'}).`,
            })
            .catch(() => null),
        );
      }
      for (const hr of hrAdmins) {
        if (!hr.email) continue;
        submitNotifyTasks.push(
          sendNewApplicationHrEmail({
            to: hr.email,
            hrName: hr.fullName,
            applicantName: internUser?.fullName ?? 'Calon Peserta',
            applicationNumber: updated.applicationNumber,
            officeName: updated.officeLocation?.name ?? null,
            institutionName: updated.internProfile?.institution?.name ?? null,
            requestedStartDate: updated.requestedStartDate,
            requestedEndDate: updated.requestedEndDate,
          }).catch((err) => {
            getLogger().warn(
              { err, applicationId: id, hrId: hr.id },
              '[submit] Gagal mengirim email pengajuan baru ke HR Admin',
            );
          }),
        );
      }
    }

    if (submitNotifyTasks.length > 0) {
      await Promise.allSettled(submitNotifyTasks);
    }

    const { internProfile: _ip, officeLocation: _ol, ...responseApp } = updated;
    return responseApp;
  }

  // ─── 14.5 Cancel Application ────────────────────────────────

  public async cancel(id: string, userId: string) {
    const app = await this.findOwnedApplication(id, userId);

    if (app.status === ApplicationStatus.APPROVED) {
      throw new AppError(400, 'Cannot cancel an already approved application');
    }

    await prisma.internshipApplication.delete({ where: { id } });
    return { message: 'Application cancelled and removed' };
  }

  // ─── 14.6 List All Applications (HR) ────────────────────────

  public async list(query: ApplicationQuery) {
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(100, Math.max(1, query.limit ?? 10));
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {};

    if (query.status) {
      where.status = query.status;
    }

    if (query.officeLocationId) {
      where.officeLocationId = query.officeLocationId;
    }

    if (query.keyword) {
      const kw = query.keyword.trim();
      where.OR = [
        { applicationNumber: { contains: kw, mode: 'insensitive' } },
        {
          internProfile: {
            user: {
              fullName: { contains: kw, mode: 'insensitive' },
            },
          },
        },
        {
          internProfile: {
            user: {
              email: { contains: kw, mode: 'insensitive' },
            },
          },
        },
        {
          internProfile: {
            studentNumber: { contains: kw, mode: 'insensitive' },
          },
        },
        {
          internProfile: {
            institution: {
              name: { contains: kw, mode: 'insensitive' },
            },
          },
        },
        {
          internProfile: {
            major: {
              name: { contains: kw, mode: 'insensitive' },
            },
          },
        },
        {
          officeLocation: {
            name: { contains: kw, mode: 'insensitive' },
          },
        },
        {
          internship: {
            department: {
              name: { contains: kw, mode: 'insensitive' },
            },
          },
        },
        {
          internship: {
            department: {
              code: { contains: kw, mode: 'insensitive' },
            },
          },
        },
      ];
    }

    if (query.departmentId) {
      where.internship = {
        ...(where.internship as Record<string, unknown> | undefined),
        departmentId: query.departmentId,
      };
    }

    if (query.institution) {
      where.internProfile = {
        ...(where.internProfile as Record<string, unknown> | undefined),
        institution: {
          name: { contains: query.institution, mode: 'insensitive' },
        },
      };
    }

    const [data, total] = await prisma.$transaction([
      prisma.internshipApplication.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: {
          internProfile: {
            select: {
              id: true,
              studentNumber: true,
              user: { select: { id: true, fullName: true, email: true } },
              institution: { select: { id: true, name: true } },
              major: { select: { id: true, name: true } },
            },
          },
          documents: {
            include: {
              file: {
                select: { id: true, originalName: true, mimeType: true, url: true, size: true },
              },
            },
          },
          introductionLetterFile: {
            select: { id: true, originalName: true, mimeType: true, url: true },
          },
          officeLocation: { select: { id: true, name: true } },
          internship: {
            select: {
              id: true,
              status: true,
              department: { select: { id: true, name: true, code: true } },
            },
          },
        },
      }),
      prisma.internshipApplication.count({ where }),
    ]);

    return {
      data: data.map((app) => this.serializeApplication(app)),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // ─── 14.7 Get Application Detail (HR / Supervisor / INTERN own) ─

  public async getById(id: string, userId?: string, roles?: string[]) {
    const app = await prisma.internshipApplication.findUnique({
      where: { id },
      include: {
        internProfile: {
          select: {
            id: true,
            studentNumber: true,
            phone: true,
            user: { select: { id: true, fullName: true, email: true } },
            institution: { select: { id: true, name: true } },
            major: { select: { id: true, name: true } },
            profileSkills: {
              select: {
                skill: { select: { id: true, name: true, category: true, icon: true } },
              },
            },
          },
        },
        documents: {
          include: {
            file: {
              select: { id: true, originalName: true, mimeType: true, url: true, size: true },
            },
          },
        },
        introductionLetterFile: {
          select: { id: true, originalName: true, mimeType: true, url: true },
        },
        reviewedBy: { select: { id: true, fullName: true, email: true } },
        officeLocation: { select: { id: true, name: true } },
        internship: {
          select: {
            id: true,
            status: true,
            department: { select: { id: true, name: true, code: true } },
          },
        },
      },
    });

    if (!app) {
      throw new AppError(404, 'Application not found');
    }

    // INTERN hanya boleh melihat aplikasi miliknya sendiri.
    const isIntern = roles?.some((r) => r.toLowerCase() === 'intern');
    if (isIntern) {
      if (!userId) {
        throw new AppError(403, 'Forbidden');
      }
      const internProfileId = await this.getInternProfileId(userId);
      if (app.internProfileId !== internProfileId) {
        throw new AppError(403, 'You do not own this application');
      }
    }

    return this.serializeApplication(app);
  }

  // ─── 14.8 Approve Application (HR) ──────────────────────────

  public async approve(id: string, reviewerId: string, input: ApproveApplicationBody) {
    const app = await prisma.internshipApplication.findUnique({
      where: { id },
      include: {
        internProfile: {
          select: {
            user: { select: { id: true, fullName: true, email: true } },
          },
        },
      },
    });
    if (!app) {
      throw new AppError(404, 'Application not found');
    }

    if (
      app.status !== ApplicationStatus.SUBMITTED &&
      app.status !== ApplicationStatus.UNDER_REVIEW
    ) {
      throw new AppError(400, 'Only SUBMITTED or UNDER_REVIEW applications can be approved');
    }

    // Validate department
    const department = await prisma.department.findUnique({
      where: { id: input.departmentId },
    });
    if (!department || !department.isActive) {
      throw new AppError(404, 'Department not found or inactive');
    }

    // Validate office location — default ke kantor pilihan intern saat pengajuan.
    let officeLocationId: string | null = null;
    let officeRecord: { id: string; name: string | null; address: string | null } | null = null;
    const requestedOfficeId = input.officeLocationId ?? app.officeLocationId;
    if (requestedOfficeId) {
      const office = await prisma.officeLocation.findUnique({
        where: { id: requestedOfficeId },
        select: { id: true, name: true, address: true },
      });
      if (!office) {
        throw new AppError(404, 'Office location not found');
      }
      officeLocationId = office.id;
      officeRecord = office;
    }

    // Validate supervisor (must be user with SUPERVISOR role)
    const supervisorUser = await prisma.user.findUnique({
      where: { id: input.supervisorId },
      include: {
        userRoles: {
          include: { role: { select: { code: true } } },
        },
      },
    });
    if (!supervisorUser || !supervisorUser.isActive) {
      throw new AppError(404, 'Supervisor user not found or inactive');
    }
    const isSupervisor = supervisorUser.userRoles.some((ur) => ur.role?.code === 'supervisor');
    if (!isSupervisor) {
      throw new AppError(400, 'Selected user does not have the SUPERVISOR role');
    }

    // Tentukan tanggal aktual yang disetujui HR (actualStartDate WAJIB)
    if (
      !input.actualStartDate ||
      typeof input.actualStartDate !== 'string' ||
      !input.actualStartDate.trim()
    ) {
      throw new AppError(
        422,
        'Tanggal mulai aktual (actualStartDate) wajib diisi saat menyetujui pengajuan',
      );
    }

    const actualStart = parseIsoDateUtc(input.actualStartDate);
    if (!actualStart) {
      throw new AppError(422, 'Format tanggal mulai aktual (actualStartDate) tidak valid');
    }

    // Durasi magang terkunci mengikuti pengajuan awal pelamar:
    // HR hanya menentukan tanggal masuk (actualStartDate), tanggal keluar dihitung otomatis.
    let actualEnd: Date;
    const lockedEnd = calculateLockedEndDate(
      actualStart,
      app.requestedStartDate,
      app.requestedEndDate,
    );
    if (lockedEnd) {
      actualEnd = lockedEnd;
    } else if (input.actualEndDate) {
      const parsedEnd = parseIsoDateUtc(input.actualEndDate);
      if (!parsedEnd) {
        throw new AppError(422, 'Format tanggal selesai aktual (actualEndDate) tidak valid');
      }
      actualEnd = parsedEnd;
    } else if (app.requestedEndDate) {
      const parsedReqEnd = parseIsoDateUtc(app.requestedEndDate);
      if (!parsedReqEnd) {
        throw new AppError(422, 'Format tanggal selesai pengajuan (requestedEndDate) tidak valid');
      }
      actualEnd = parsedReqEnd;
    } else {
      throw new AppError(
        422,
        'Tanggal selesai aktual (actualEndDate) wajib diisi karena tanggal selesai pengajuan tidak tersedia',
      );
    }

    if (actualStart >= actualEnd) {
      throw new AppError(400, 'Tanggal mulai aktual harus sebelum tanggal selesai aktual');
    }

    // Transactional: quota validation + update application + create internship + supervisor assignment
    const result = await prisma.$transaction(async (tx) => {
      let quotaId: string | null = null;

      if (officeLocationId && input.departmentId) {
        // Concurrency Lock: Lock per officeLocationId during quota check & allocation (OPT-004)
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`quota_${officeLocationId}`}))`;

        // Cari kuota aktif kantor
        const quota = await tx.internshipQuota.findUnique({
          where: {
            officeLocationId,
          },
          include: {
            departmentAllocations: true,
          },
        });

        if (quota?.isActive) {
          quotaId = quota.id;

          // 1. Validasi kapasitas total kantor
          const officeOccupied = await tx.internship.count({
            where: {
              officeLocationId,
              status: { in: [InternshipStatus.PENDING, InternshipStatus.ACTIVE] },
              actualStartDate: { lte: actualEnd },
              actualEndDate: { gte: actualStart },
            },
          });

          if (officeOccupied >= quota.totalCapacity) {
            throw new AppError(
              400,
              `Total kuota kantor untuk periode tersebut sudah penuh (Kapasitas Kantor: ${quota.totalCapacity}, Terisi: ${officeOccupied})`,
            );
          }

          // 2. Validasi alokasi kuota departemen
          const deptAlloc = quota.departmentAllocations.find(
            (a) => a.departmentId === input.departmentId,
          );

          if (deptAlloc) {
            const deptOccupied = await tx.internship.count({
              where: {
                officeLocationId,
                departmentId: input.departmentId,
                status: { in: [InternshipStatus.PENDING, InternshipStatus.ACTIVE] },
                actualStartDate: { lte: actualEnd },
                actualEndDate: { gte: actualStart },
              },
            });

            if (deptOccupied >= deptAlloc.capacity) {
              throw new AppError(
                400,
                `Alokasi kuota magang untuk departemen ini pada periode tersebut sudah penuh (Alokasi: ${deptAlloc.capacity}, Terisi: ${deptOccupied})`,
              );
            }
          }
        }
      }

      // 1. Atomic conditional update: mencegah race condition approve/reject paralel
      const transition = await tx.internshipApplication.updateMany({
        where: {
          id,
          status: { in: [ApplicationStatus.SUBMITTED, ApplicationStatus.UNDER_REVIEW] },
        },
        data: {
          status: ApplicationStatus.APPROVED,
          actualStartDate: actualStart,
          actualEndDate: actualEnd,
          reviewedById: reviewerId,
          reviewedAt: new Date(),
          rejectionReason: null,
        },
      });
      if (transition.count === 0) {
        throw new AppError(
          409,
          'Pengajuan ini sudah diproses sebelumnya (tidak lagi berstatus SUBMITTED/UNDER_REVIEW).',
        );
      }

      const updatedApp = await tx.internshipApplication.findUniqueOrThrow({
        where: { id },
      });

      // 2. Create internship record
      const internship = await tx.internship.create({
        data: {
          applicationId: id,
          internProfileId: app.internProfileId,
          departmentId: input.departmentId,
          officeLocationId,
          quotaId,
          actualStartDate: actualStart,
          actualEndDate: actualEnd,
          status: InternshipStatus.PENDING,
          onboardingCompleted: false,
        },
      });

      // 3. Create supervisor assignment
      await tx.supervisorAssignment.create({
        data: {
          internshipId: internship.id,
          supervisorId: input.supervisorId,
          assignedById: reviewerId,
          assignedAt: new Date(),
          isActive: true,
        },
      });

      // 4. Create onboarding history entry
      await tx.onboardingHistory.create({
        data: {
          internshipId: internship.id,
          accepted: null,
        },
      });

      // 5. Record status history
      await tx.internshipStatusHistory.create({
        data: {
          internshipId: internship.id,
          oldStatus: null,
          newStatus: InternshipStatus.PENDING,
          changedById: reviewerId,
          notes: input.notes || 'Application approved, internship created with quota allocation.',
        },
      });

      return { application: updatedApp, internship };
    });

    // Ambil batas jam masuk kantor (fallback ke default WIB terpusat) untuk arahan hari pertama.
    const attendanceSetting = officeLocationId
      ? await prisma.attendanceSetting.findFirst({
          where: { officeLocationId },
          orderBy: { createdAt: 'desc' },
          select: { lateAfter: true },
        })
      : null;
    const checkInTime = formatTimeWib(
      attendanceSetting?.lateAfter,
      DEFAULT_ATTENDANCE_HOURS.lateAfter,
    );

    // Kirim email persetujuan (tanggal masuk + penempatan departemen) ke peserta dan
    // email penunjukan ke mentor secara paralel & best-effort di luar transaksi DB.
    const internUser = app.internProfile?.user;
    const mailTasks: Promise<unknown>[] = [];

    if (internUser?.email) {
      mailTasks.push(
        sendStartDateEmail({
          to: internUser.email,
          fullName: internUser.fullName,
          applicationNumber: app.applicationNumber,
          oldStartDate: app.requestedStartDate,
          newStartDate: actualStart,
          endDate: actualEnd,
          departmentName: department.name,
          departmentCode: department.code,
          officeName: officeRecord?.name ?? null,
          officeAddress: officeRecord?.address ?? null,
          supervisorName: supervisorUser.fullName,
          checkInTime,
          notes: input.notes ?? null,
          badgeText: 'Pengajuan Disetujui',
          badgeTone: 'success',
          headline: 'Selamat! Pengajuan magang Anda telah disetujui oleh HR.',
        }).catch((err) => {
          getLogger().warn(
            { err, applicationId: id },
            '[approve] Gagal mengirim email penetapan tanggal masuk & departemen',
          );
        }),
      );
    }

    if (supervisorUser.email) {
      mailTasks.push(
        sendSupervisorAssignmentEmail({
          to: supervisorUser.email,
          supervisorName: supervisorUser.fullName,
          internName: internUser?.fullName ?? '-',
          applicationNumber: app.applicationNumber,
          departmentName: department.name,
          officeName: officeRecord?.name ?? null,
          startDate: actualStart,
          endDate: actualEnd,
        }).catch((err) => {
          getLogger().warn(
            { err, applicationId: id },
            '[approve] Gagal mengirim email penunjukan supervisor',
          );
        }),
      );
    }

    if (internUser?.id && typeof notificationService?.send === 'function') {
      mailTasks.push(
        notificationService
          .send(reviewerId, {
            userIds: [internUser.id],
            typeCode: 'APPLICATION_APPROVED',
            title: 'Pengajuan Magang Disetujui',
            message: `Selamat! Pengajuan magang (${app.applicationNumber ?? '-'}) disetujui untuk penempatan di ${department.name}.`,
          })
          .catch(() => null),
      );
    }

    if (supervisorUser.id && typeof notificationService?.send === 'function') {
      mailTasks.push(
        notificationService
          .send(reviewerId, {
            userIds: [supervisorUser.id],
            typeCode: 'SUPERVISOR_ASSIGNED',
            title: 'Penunjukan Mentor Pembimbing Baru',
            message: `Anda ditunjuk membimbing peserta magang ${internUser?.fullName ?? '-'} di ${department.name}.`,
          })
          .catch(() => null),
      );
    }

    if (mailTasks.length > 0) {
      await Promise.allSettled(mailTasks);
    }

    return result;
  }

  // ─── 14.9 Reject Application (HR) ──────────────────────────

  public async reject(id: string, reviewerId: string, input: RejectApplicationBody) {
    const app = await prisma.internshipApplication.findUnique({
      where: { id },
      include: {
        internProfile: {
          select: {
            user: { select: { id: true, fullName: true, email: true } },
          },
        },
        officeLocation: { select: { name: true } },
      },
    });
    if (!app) {
      throw new AppError(404, 'Application not found');
    }

    if (
      app.status !== ApplicationStatus.SUBMITTED &&
      app.status !== ApplicationStatus.UNDER_REVIEW
    ) {
      throw new AppError(400, 'Only SUBMITTED or UNDER_REVIEW applications can be rejected');
    }

    const reasonTrimmed = input.reason.trim();
    const updated = await prisma.$transaction(async (tx) => {
      const transition = await tx.internshipApplication.updateMany({
        where: {
          id,
          status: { in: [ApplicationStatus.SUBMITTED, ApplicationStatus.UNDER_REVIEW] },
        },
        data: {
          status: ApplicationStatus.REJECTED,
          reviewedById: reviewerId,
          reviewedAt: new Date(),
          rejectionReason: reasonTrimmed,
        },
      });
      if (transition.count === 0) {
        throw new AppError(
          409,
          'Pengajuan ini sudah diproses sebelumnya (tidak lagi berstatus SUBMITTED/UNDER_REVIEW).',
        );
      }
      return tx.internshipApplication.findUniqueOrThrow({ where: { id } });
    });

    const internUser = app.internProfile?.user;
    const rejectNotifyTasks: Promise<unknown>[] = [];
    if (internUser?.id && typeof notificationService?.send === 'function') {
      rejectNotifyTasks.push(
        notificationService
          .send(reviewerId, {
            userIds: [internUser.id],
            typeCode: 'APPLICATION_REJECTED',
            title: 'Pengajuan Magang Ditolak',
            message: `Pengajuan (${app.applicationNumber ?? '-'}) belum disetujui. Alasan: ${reasonTrimmed}`,
          })
          .catch(() => null),
      );
    }
    if (internUser?.email) {
      rejectNotifyTasks.push(
        sendApplicationRejectedEmail({
          to: internUser.email,
          fullName: internUser.fullName,
          applicationNumber: app.applicationNumber,
          officeName: app.officeLocation?.name ?? null,
          reason: reasonTrimmed,
        }).catch((err) => {
          getLogger().warn(
            { err, applicationId: id },
            '[reject] Gagal mengirim email penolakan pengajuan magang',
          );
        }),
      );
    }
    if (rejectNotifyTasks.length > 0) {
      await Promise.allSettled(rejectNotifyTasks);
    }

    return updated;
  }

  // ─── 14.10 Delete Draft Application ─────────────────────────

  public async deleteDraft(id: string, userId: string) {
    const app = await this.findOwnedApplication(id, userId);

    if (app.status !== ApplicationStatus.DRAFT) {
      throw new AppError(400, 'Only DRAFT applications can be deleted');
    }

    const existingDocs = await prisma.applicationDocument.findMany({
      where: { applicationId: id },
      select: { fileId: true },
    });
    const candidateFileIds = Array.from(
      new Set(
        [app.introductionLetterFileId, ...existingDocs.map((d) => d.fileId)].filter(
          (fileId): fileId is string => Boolean(fileId),
        ),
      ),
    );

    await prisma.internshipApplication.delete({ where: { id } });

    await Promise.all(
      candidateFileIds.map((fileId) => FileService.removeIfUnreferenced(fileId).catch(() => {})),
    );

    return { message: 'Draft application deleted' };
  }

  // ─── Private Utilities ──────────────────────────────────────

  /** Find an application that belongs to the current user (intern). */
  private async findOwnedApplication(applicationId: string, userId: string) {
    const internProfileId = await this.getInternProfileId(userId);

    const app = await prisma.internshipApplication.findUnique({
      where: { id: applicationId },
    });

    if (!app) {
      throw new AppError(404, 'Application not found');
    }

    if (app.internProfileId !== internProfileId) {
      throw new AppError(403, 'You do not own this application');
    }

    return app;
  }
}

export default new ApplicationService();
