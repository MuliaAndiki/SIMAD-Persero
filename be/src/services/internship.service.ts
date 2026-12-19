import { AppError } from '@/http/error';
import {
  AttendanceLogAction,
  AttendanceStatus,
  CheckInStatus,
  CheckOutStatus,
} from '@/types/attendance.types';
import {
  type AddSkillsBody,
  type AssignSupervisorBody,
  type BypassCompleteInternshipBody,
  type BypassCompleteInternshipResult,
  type ChangeDepartmentBody,
  type ExtendInternshipBody,
  type InternshipQuery,
  InternshipStatus,
  type PickMergeInternship,
  type RescheduleStartDateBody,
} from '@/types/internship.types';
import { createAuditLog } from '@/utils/audit.util';
import { getWibTodayRange } from '@/utils/date.util';
import {
  MASTER_DATA_STATUS,
  MAX_PENDING_SKILLS_PER_USER,
  type MasterDataViewer,
  buildMasterDataVisibilityWhere,
  cleanupUnusedMasterAsset,
  normalizeMasterDataName,
  normalizeMasterImageUrl,
  notifyHrAdminsMasterDataProposed,
  notifyMasterDataCurated,
  recordMasterDataAudit,
  viewerHasRole,
} from '@/utils/master-data.util';
import prisma from '../../prisma/client';
import { getLogger } from '../utils/logger';
import archiveService from './archive.service';
import attendanceService from './attendance.service';
import certificateService from './certificate.service';
import {
  sendInstitutionActionEmail,
  sendInternshipLifecycleEmail,
  sendStartDateEmail,
  sendSupervisorAssignmentEmail,
} from './email.service';
import notificationService from './notification.service';

const DEFAULT_BYPASS_CHECK_IN_TIME = '07:55';
const DEFAULT_BYPASS_CHECK_OUT_TIME = '17:05';
const HHMM_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;
const NON_WORKING_ATTENDANCE_STATUSES = new Set(['WEEKEND', 'HOLIDAY']);

export type BypassAttendanceRowInput = {
  id: string;
  attendanceDate: Date;
  checkInAt: Date | null;
  checkOutAt: Date | null;
  checkInStatus: string | null;
  checkOutStatus: string | null;
  attendanceStatus: string | null;
  notes: string | null;
};

export type PlannedAttendanceUpdate = {
  id: string;
  data: {
    checkInAt: Date;
    checkOutAt: Date;
    checkInStatus: string;
    checkOutStatus: string;
    attendanceStatus: string;
    totalWorkMinutes: number;
    notes: string;
  };
};

export type PlannedAttendanceLog = {
  attendanceId: string;
  action: string;
  latitude: number | null;
  longitude: number | null;
  accuracyMeter: number;
  distanceMeter: number;
  insideGeofence: boolean;
  deviceName: string;
  platform: string;
  browser: string;
  ipAddress: string | null;
  userAgent: string | null;
  fakeGpsDetected: boolean;
  createdAt: Date;
};

/**
 * Menggabungkan tanggal absensi (UTC midnight tanggal WIB) dengan jam WIB `HH:mm`
 * menjadi objek Date UTC yang presisi.
 */
export function combineWibDateTime(dateOnly: Date, hhmm: string): Date {
  const match = HHMM_REGEX.exec(hhmm);
  if (!match) {
    throw new AppError(400, `Format waktu tidak valid (${hhmm}). Gunakan HH:mm.`);
  }
  const dateStr = dateOnly.toISOString().slice(0, 10);
  return new Date(`${dateStr}T${match[1]}:${match[2]}:00.000+07:00`);
}

function hhmmToMinutes(hhmm: string): number {
  const match = HHMM_REGEX.exec(hhmm);
  if (!match) {
    throw new AppError(400, `Format waktu tidak valid (${hhmm}). Gunakan HH:mm.`);
  }
  return Number(match[1]) * 60 + Number(match[2]);
}

/**
 * Menyusun rencana update absensi & AttendanceLog secara deterministik untuk bypass penyelesaian magang.
 * Dipisahkan sebagai pure helper agar mudah diuji melalui unit test.
 */
export function planBypassAttendanceUpdates(params: {
  attendances: BypassAttendanceRowInput[];
  checkInTime?: string;
  checkOutTime?: string;
  includeAttendanceLogs?: boolean;
  overwriteExisting?: boolean;
  officeCoords?: { latitude: number | null; longitude: number | null };
  meta?: { ipAddress?: string; userAgent?: string };
}) {
  const checkInTime = params.checkInTime ?? DEFAULT_BYPASS_CHECK_IN_TIME;
  const checkOutTime = params.checkOutTime ?? DEFAULT_BYPASS_CHECK_OUT_TIME;
  const includeLogs = params.includeAttendanceLogs ?? true;
  const overwriteExisting = params.overwriteExisting ?? false;

  const checkInMin = hhmmToMinutes(checkInTime);
  const checkOutMin = hhmmToMinutes(checkOutTime);
  if (checkInMin >= checkOutMin) {
    throw new AppError(400, 'Jam check-in harus lebih awal dari jam check-out.');
  }

  const updates: PlannedAttendanceUpdate[] = [];
  const logsToCreate: PlannedAttendanceLog[] = [];
  let alreadyCompleted = 0;
  let skippedNonWorkingDays = 0;

  const lat = params.officeCoords?.latitude ?? null;
  const lng = params.officeCoords?.longitude ?? null;
  const ipAddress = params.meta?.ipAddress ?? null;
  const userAgent = params.meta?.userAgent ?? null;

  for (const att of params.attendances) {
    const currentStatus = (att.attendanceStatus ?? '').toUpperCase();
    if (NON_WORKING_ATTENDANCE_STATUSES.has(currentStatus)) {
      skippedNonWorkingDays += 1;
      continue;
    }

    const isAlreadyComplete =
      currentStatus === AttendanceStatus.COMPLETED &&
      att.checkInAt != null &&
      att.checkOutAt != null;

    if (isAlreadyComplete && !overwriteExisting) {
      alreadyCompleted += 1;
      continue;
    }

    const needFillCheckIn = overwriteExisting || !att.checkInAt;
    const needFillCheckOut = overwriteExisting || !att.checkOutAt;

    const finalCheckIn = needFillCheckIn
      ? combineWibDateTime(att.attendanceDate, checkInTime)
      : att.checkInAt!;

    let finalCheckOut = needFillCheckOut
      ? combineWibDateTime(att.attendanceDate, checkOutTime)
      : att.checkOutAt!;

    // Jaga konsistensi kronologis bila check-in asli lebih larut dari default check-out.
    if (finalCheckOut.getTime() <= finalCheckIn.getTime()) {
      finalCheckOut = new Date(finalCheckIn.getTime() + 60 * 60_000);
    }

    const totalWorkMinutes = Math.max(
      0,
      Math.round((finalCheckOut.getTime() - finalCheckIn.getTime()) / 60_000),
    );

    const checkInStatus = needFillCheckIn
      ? CheckInStatus.PRESENT
      : att.checkInStatus && att.checkInStatus !== AttendanceStatus.ABSENT
        ? att.checkInStatus
        : CheckInStatus.PRESENT;

    updates.push({
      id: att.id,
      data: {
        checkInAt: finalCheckIn,
        checkOutAt: finalCheckOut,
        checkInStatus,
        checkOutStatus: CheckOutStatus.COMPLETED,
        attendanceStatus: AttendanceStatus.COMPLETED,
        totalWorkMinutes,
        notes: att.notes?.trim() ? att.notes : 'Auto-completed via admin bypass',
      },
    });

    if (includeLogs) {
      if (needFillCheckIn) {
        logsToCreate.push({
          attendanceId: att.id,
          action: AttendanceLogAction.CHECK_IN,
          latitude: lat,
          longitude: lng,
          accuracyMeter: 10,
          distanceMeter: 0,
          insideGeofence: true,
          deviceName: 'SIMAD Admin Bypass',
          platform: 'Server',
          browser: 'Bypass',
          ipAddress,
          userAgent,
          fakeGpsDetected: false,
          createdAt: finalCheckIn,
        });
      }
      if (needFillCheckOut) {
        logsToCreate.push({
          attendanceId: att.id,
          action: AttendanceLogAction.CHECK_OUT,
          latitude: lat,
          longitude: lng,
          accuracyMeter: 10,
          distanceMeter: 0,
          insideGeofence: true,
          deviceName: 'SIMAD Admin Bypass',
          platform: 'Server',
          browser: 'Bypass',
          ipAddress,
          userAgent,
          fakeGpsDetected: false,
          createdAt: finalCheckOut,
        });
      }
    }
  }

  return {
    updates,
    logsToCreate,
    summary: {
      totalRecords: params.attendances.length,
      updatedWorkdays: updates.length,
      alreadyCompleted,
      skippedNonWorkingDays,
      logsCreated: logsToCreate.length,
      checkInTimeWib: checkInTime,
      checkOutTimeWib: checkOutTime,
    },
  };
}

/**
 * Service layer for the Internship module.
 * Source: docs/07-api-specification.md §15, docs/05-state-machine.md §9,
 *         docs/04-business-rules.md §11.
 */
class InternshipService {
  // ─── Helpers ─────────────────────────────────────────────────

  /** Record a status transition in internship_status_histories. */
  private async recordStatusHistory(
    tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
    internshipId: string,
    oldStatus: string | null,
    newStatus: string,
    changedById: string | null,
    notes?: string,
  ) {
    await tx.internshipStatusHistory.create({
      data: {
        internshipId,
        oldStatus,
        newStatus,
        changedById,
        notes: notes || null,
      },
    });
  }

  /** Get an internship by id with common includes, or throw 404. */
  private async findById(id: string) {
    const internship = await prisma.internship.findUnique({
      where: { id },
      include: {
        department: { select: { id: true, code: true, name: true } },
        officeLocation: { select: { id: true, name: true, address: true } },
        internProfile: {
          select: {
            id: true,
            studentNumber: true,
            user: { select: { id: true, fullName: true, email: true } },
            institution: { select: { id: true, name: true } },
            major: { select: { id: true, name: true } },
          },
        },
        application: {
          select: {
            id: true,
            applicationNumber: true,
            status: true,
            requestedStartDate: true,
            requestedEndDate: true,
          },
        },
        supervisorAssignments: {
          where: { isActive: true },
          select: {
            id: true,
            supervisor: { select: { id: true, fullName: true, email: true } },
            assignedAt: true,
          },
        },
      },
    });

    if (!internship) {
      throw new AppError(404, 'Internship not found');
    }

    return internship;
  }

  // ─── 15.1 Get My Internship ─────────────────────────────────

  public async list(query?: InternshipQuery, userId?: string, userRoles?: string[]) {
    const isReceptionist = userRoles?.some((r) => r.toLowerCase() === 'receptionist');
    let officeLocationId: string | undefined = query?.officeLocationId || query?.officeId;

    if (isReceptionist && userId) {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { officeId: true },
      });
      if (user?.officeId) {
        officeLocationId = user.officeId;
      }
    }

    const where: Record<string, unknown> = {};

    // 1. Filter Kantor
    if (officeLocationId) {
      where.officeLocationId = officeLocationId;
    }

    // 2. Filter Departemen
    if (query?.departmentId) {
      where.departmentId = query.departmentId;
    }

    // 3. Filter Status
    if (query?.status) {
      where.status = query.status;
    }

    // 4. Pencarian Keyword
    if (query?.keyword?.trim()) {
      const kw = query.keyword.trim();
      where.OR = [
        {
          internProfile: {
            user: { fullName: { contains: kw, mode: 'insensitive' } },
          },
        },
        {
          internProfile: {
            user: { email: { contains: kw, mode: 'insensitive' } },
          },
        },
        {
          internProfile: {
            studentNumber: { contains: kw, mode: 'insensitive' },
          },
        },
        {
          internProfile: {
            institution: { name: { contains: kw, mode: 'insensitive' } },
          },
        },
        { department: { name: { contains: kw, mode: 'insensitive' } } },
        { department: { code: { contains: kw, mode: 'insensitive' } } },
        { officeLocation: { name: { contains: kw, mode: 'insensitive' } } },
        {
          supervisorAssignments: {
            some: {
              isActive: true,
              supervisor: { fullName: { contains: kw, mode: 'insensitive' } },
            },
          },
        },
      ];
    }

    const page = Math.max(1, Number(query?.page) || 1);
    const limit = Math.min(500, Math.max(1, Number(query?.limit) || 10));
    const shouldIncludeAttendance = Boolean(
      query?.includeAttendance === true || query?.includeAttendance === 'true' || isReceptionist,
    );
    const skip = (page - 1) * limit;

    const [total, data] = await prisma.$transaction([
      prisma.internship.count({ where }),
      prisma.internship.findMany({
        where,
        skip,
        take: limit,
        include: {
          department: { select: { id: true, code: true, name: true } },
          officeLocation: { select: { id: true, name: true, address: true } },
          internProfile: {
            select: {
              id: true,
              studentNumber: true,
              user: { select: { id: true, fullName: true, email: true } },
              institution: { select: { id: true, name: true } },
              major: { select: { id: true, name: true } },
            },
          },
          application: {
            select: {
              id: true,
              applicationNumber: true,
              status: true,
              requestedStartDate: true,
              requestedEndDate: true,
            },
          },
          supervisorAssignments: {
            where: { isActive: true },
            select: {
              id: true,
              supervisor: { select: { id: true, fullName: true, email: true } },
              assignedAt: true,
            },
          },
          ...(shouldIncludeAttendance
            ? {
                attendances: {
                  orderBy: { attendanceDate: 'desc' },
                  take: 14,
                  select: {
                    id: true,
                    attendanceDate: true,
                    checkInAt: true,
                    checkOutAt: true,
                    checkInStatus: true,
                    checkOutStatus: true,
                    attendanceStatus: true,
                    notes: true,
                  },
                },
              }
            : {}),
        },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    return {
      data,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  public async getMyInternship(userId: string) {
    const profile = await prisma.internProfile.findUnique({
      where: { userId },
      select: { id: true },
    });

    if (!profile) {
      throw new AppError(422, 'Intern profile not found');
    }

    // Lazy auto-start: jika ada magang PENDING yang sudah mencapai tanggal masuk WIB,
    // aktifkan otomatis sebelum membaca data agar status langsung ACTIVE.
    const { todayDate } = getWibTodayRange();
    const duePending = await prisma.internship.findMany({
      where: {
        internProfileId: profile.id,
        status: InternshipStatus.PENDING,
        actualStartDate: { lte: todayDate },
      },
      select: { id: true },
    });
    for (const item of duePending) {
      await this.startSingleInternshipIfDue(item.id);
    }

    const internships = await prisma.internship.findMany({
      where: { internProfileId: profile.id },
      orderBy: { createdAt: 'desc' },
      include: {
        department: { select: { id: true, code: true, name: true } },
        officeLocation: {
          select: {
            id: true,
            name: true,
            address: true,
            latitude: true,
            longitude: true,
            radiusMeter: true,
            attendanceSettings: true,
          },
        },
        application: {
          select: { id: true, applicationNumber: true, status: true },
        },
        internProfile: {
          select: {
            institution: true,
            user: {
              select: {
                id: true,
                fullName: true,
                email: true,
                isActive: true,
                avatarFileId: true,
                avatarFile: true,
              },
            },
            major: true,
          },
        },
        supervisorAssignments: {
          where: { isActive: true },
          select: {
            id: true,
            supervisor: { select: { id: true, fullName: true, email: true } },
          },
        },
      },
    });

    return internships.map((item) => ({
      ...item,
      officeLocation: item.officeLocation
        ? {
            ...item.officeLocation,
            latitude:
              item.officeLocation.latitude != null ? Number(item.officeLocation.latitude) : null,
            longitude:
              item.officeLocation.longitude != null ? Number(item.officeLocation.longitude) : null,
          }
        : null,
    }));
  }

  // ─── 15.2 Get Internship Detail ─────────────────────────────

  public async getById(id: string, userId?: string, roles?: string[]) {
    const internship = await this.findById(id);

    // Jika supervisor (dan bukan hr_admin), pastikan internship ini berada di bawah bimbingannya.
    if (
      roles &&
      !roles.some((r) => r.toLowerCase() === 'hr_admin') &&
      roles.some((r) => r.toLowerCase() === 'supervisor')
    ) {
      const isSupervising = internship.supervisorAssignments?.some(
        (sa) => sa.supervisor?.id === userId,
      );
      if (!isSupervising) {
        throw new AppError(403, 'Access denied. You can only view internships assigned to you');
      }
    }

    return internship;
  }

  // ─── 15.3 Start Internship (HR_ADMIN) ───────────────────────

  public async notifyStartedInternship(id: string) {
    try {
      const full = await this.findById(id);
      const internUser = full.internProfile?.user;
      const supervisorName = full.supervisorAssignments?.[0]?.supervisor?.fullName ?? null;
      if (internUser?.id && typeof notificationService?.send === 'function') {
        await notificationService
          .send(null, {
            userIds: [internUser.id],
            typeCode: 'INTERNSHIP_STARTED',
            title: 'Masa Magang Resmi Dimulai',
            message:
              'Masa magang Anda kini berstatus Aktif. Fitur Absensi harian dan ID Card sudah dapat digunakan.',
          })
          .catch(() => null);
      }
      if (internUser?.email) {
        await sendInternshipLifecycleEmail({
          to: internUser.email,
          recipientName: internUser.fullName,
          variant: 'STARTED',
          departmentName: full.department?.name ?? null,
          departmentCode: full.department?.code ?? null,
          officeName: full.officeLocation?.name ?? null,
          supervisorName,
          startDate: full.actualStartDate,
          endDate: full.actualEndDate ?? full.application?.requestedEndDate ?? null,
        }).catch(() => null);
      }
    } catch {
      // Best-effort notification
    }
  }

  public async start(id: string, userId: string) {
    const internship = await this.findById(id);

    if (internship.status !== InternshipStatus.PENDING) {
      throw new AppError(400, 'Internship can only be started from PENDING status');
    }

    const actualStartDate = internship.actualStartDate ?? new Date();
    const endDate = internship.actualEndDate ?? internship.application?.requestedEndDate;

    // Build attendance records outside transaction to avoid holding DB transaction during external API calls
    const initialAttendances = endDate
      ? await attendanceService.buildInitialAttendances(id, actualStartDate, endDate)
      : [];

    const started = await prisma.$transaction(
      async (tx) => {
        const transition = await tx.internship.updateMany({
          where: { id, status: InternshipStatus.PENDING },
          data: {
            status: InternshipStatus.ACTIVE,
            onboardingCompleted: true,
            actualStartDate,
          },
        });
        if (transition.count === 0) {
          throw new AppError(409, 'Internship sudah dimulai atau tidak berstatus PENDING.');
        }

        const updated = await tx.internship.findUniqueOrThrow({ where: { id } });

        await this.recordStatusHistory(
          tx,
          id,
          internship.status,
          InternshipStatus.ACTIVE,
          userId,
          'Internship started',
        );

        if (initialAttendances.length > 0) {
          await tx.attendance.createMany({
            data: initialAttendances,
            skipDuplicates: true,
          });
        }

        return updated;
      },
      { timeout: 30000, maxWait: 10000 },
    );

    await this.notifyStartedInternship(id);
    return started;
  }

  // ─── 15.3b Auto-Start Due Internships (Scheduled Job) ───────

  /**
   * Automatically start internships whose determined start date
   * (actualStartDate) has arrived.
   *
   * Only PENDING internships are considered.
   * Called by the daily cron job
   * (src/cron/internship.cron.ts); transitions are recorded with
   * changedById = null (system-triggered).
   */
  /**
   * Aktivasi otomatis satu internship PENDING jika tanggal masuk (WIB) telah tiba.
   */
  public async startSingleInternshipIfDue(internshipId: string): Promise<boolean> {
    try {
      return await attendanceService.startInternshipIfDue(internshipId);
    } catch (error) {
      getLogger().error(
        { err: error, internshipId },
        '[internship] Failed to auto-start due internship',
      );
      return false;
    }
  }

  public async autoStartDueInternships() {
    const { todayDate } = getWibTodayRange();

    const dueInternships = await prisma.internship.findMany({
      where: {
        status: InternshipStatus.PENDING,
        actualStartDate: { lte: todayDate },
      },
      select: { id: true },
    });

    let started = 0;
    for (const internship of dueInternships) {
      const didStart = await this.startSingleInternshipIfDue(internship.id);
      if (didStart) {
        started += 1;
      }
    }

    return { processed: dueInternships.length, started };
  }

  /**
   * Automatically transition ACTIVE internships to COMPLETED when their end date
   * (actualEndDate or application.requestedEndDate) has arrived or passed.
   *
   * Only ACTIVE internships are considered.
   * Transitions are recorded with changedById = null (system-triggered).
   */
  public async autoCompleteDueInternships() {
    const now = new Date();

    const dueInternships = await prisma.internship.findMany({
      where: {
        status: InternshipStatus.ACTIVE,
        OR: [
          { actualEndDate: { lte: now } },
          {
            actualEndDate: null,
            application: { requestedEndDate: { lte: now } },
          },
        ],
      },
      select: {
        id: true,
        status: true,
        actualStartDate: true,
        actualEndDate: true,
        application: { select: { requestedEndDate: true } },
      },
    });

    let completed = 0;
    for (const internship of dueInternships) {
      try {
        const resolvedEndDate =
          internship.actualEndDate ?? internship.application?.requestedEndDate ?? now;

        const didComplete = await prisma.$transaction(
          async (tx) => {
            const transition = await tx.internship.updateMany({
              where: { id: internship.id, status: InternshipStatus.ACTIVE },
              data: {
                status: InternshipStatus.COMPLETED,
                completedAt: now,
                ...(internship.actualEndDate ? {} : { actualEndDate: resolvedEndDate }),
              },
            });
            if (transition.count === 0) {
              return false;
            }

            await this.recordStatusHistory(
              tx,
              internship.id,
              internship.status,
              InternshipStatus.COMPLETED,
              null,
              'Auto-completed by scheduled job (end date reached)',
            );
            return true;
          },
          { timeout: 30000, maxWait: 10000 },
        );
        if (didComplete) {
          completed += 1;
          await this.notifyFinishedInternship(internship.id, null, resolvedEndDate);
        }
      } catch (error) {
        getLogger().error(
          { err: error, internshipId: internship.id },
          '[internship-cron] Failed to auto-complete internship',
        );
      }
    }

    return { processed: dueInternships.length, completed };
  }

  /**
   * Execute both auto-start for due PENDING internships and auto-complete
   * for due ACTIVE internships in a single cron run.
   */
  public async runInternshipCronAutomations() {
    const startResult = await this.autoStartDueInternships();
    const completeResult = await this.autoCompleteDueInternships();

    return {
      processed: startResult.processed + completeResult.processed,
      started: startResult.started,
      completed: completeResult.completed,
      details: {
        autoStart: startResult,
        autoComplete: completeResult,
      },
    };
  }

  // ─── 15.4 Finish Internship (HR_ADMIN) ──────────────────────

  private async notifyFinishedInternship(
    id: string,
    actorUserId: string | null,
    resolvedEndDate?: Date | null,
  ) {
    try {
      const full = await this.findById(id);
      const internUser = full.internProfile?.user;
      const supervisor = full.supervisorAssignments?.[0]?.supervisor;
      const endDate = resolvedEndDate ?? full.actualEndDate ?? full.application?.requestedEndDate;
      const tasks: Promise<unknown>[] = [];

      if (supervisor?.id && typeof notificationService?.send === 'function') {
        tasks.push(
          notificationService
            .send(actorUserId, {
              userIds: [supervisor.id],
              typeCode: 'INTERNSHIP_FINISHED',
              title: 'Peserta Magang Siap Dinilai',
              message: `Masa magang ${internUser?.fullName ?? 'peserta'} telah selesai. Silakan isi dan finalisasi penilaian akhir 6 aspek.`,
            })
            .catch(() => null),
        );
      }
      if (supervisor?.email) {
        tasks.push(
          sendInternshipLifecycleEmail({
            to: supervisor.email,
            recipientName: supervisor.fullName,
            internName: internUser?.fullName ?? 'Peserta Magang',
            variant: 'FINISHED_MENTOR',
            departmentName: full.department?.name ?? null,
            departmentCode: full.department?.code ?? null,
            endDate,
          }).catch(() => null),
        );
      }
      if (internUser?.id && typeof notificationService?.send === 'function') {
        tasks.push(
          notificationService
            .send(actorUserId, {
              userIds: [internUser.id],
              typeCode: 'INTERNSHIP_FINISHED',
              title: 'Masa Magang Selesai',
              message:
                'Periode magang Anda telah selesai. Menunggu penilaian akhir dari Mentor pembimbing sebelum penerbitan sertifikat.',
            })
            .catch(() => null),
        );
      }
      if (internUser?.email) {
        tasks.push(
          sendInternshipLifecycleEmail({
            to: internUser.email,
            recipientName: internUser.fullName,
            variant: 'FINISHED_INTERN',
            departmentName: full.department?.name ?? null,
            departmentCode: full.department?.code ?? null,
            supervisorName: supervisor?.fullName ?? null,
            endDate,
          }).catch(() => null),
        );
      }
      if (tasks.length > 0) {
        await Promise.allSettled(tasks);
      }
    } catch {
      // Best-effort notification
    }
  }

  public async finish(id: string, userId: string) {
    const internship = await this.findById(id);

    if (internship.status !== InternshipStatus.ACTIVE) {
      throw new AppError(400, 'Only ACTIVE internships can be finished');
    }

    const updated = await prisma.$transaction(async (tx) => {
      const transition = await tx.internship.updateMany({
        where: { id, status: InternshipStatus.ACTIVE },
        data: {
          status: InternshipStatus.COMPLETED,
          completedAt: new Date(),
        },
      });
      if (transition.count === 0) {
        throw new AppError(409, 'Internship sudah selesai atau tidak berstatus ACTIVE.');
      }

      const res = await tx.internship.findUniqueOrThrow({ where: { id } });

      await this.recordStatusHistory(
        tx,
        id,
        InternshipStatus.ACTIVE,
        InternshipStatus.COMPLETED,
        userId,
        'Internship completed',
      );

      return res;
    });

    await this.notifyFinishedInternship(id, userId, updated.actualEndDate);
    return updated;
  }

  // ─── 15.4b Bypass Complete Internship (HR_ADMIN ONLY) ───────

  /**
   * Bypass khusus HR_ADMIN untuk internship ACTIVE yang absensinya sudah di-generate:
   * - Melengkapi seluruh absensi hari kerja (melewati WEEKEND/HOLIDAY) menjadi PRESENT / COMPLETED
   * - Mencatat AttendanceLog (opsional, default true)
   * - Mengubah status internship ACTIVE -> COMPLETED (menunggu evaluasi mentor & sertifikat)
   * - Mencatat InternshipStatusHistory & AuditLog serta mengirim notifikasi ke mentor & intern.
   */
  public async bypassComplete(
    id: string,
    userId: string,
    actorRoles: string[] = [],
    input: BypassCompleteInternshipBody = {},
    meta?: { ipAddress?: string; userAgent?: string },
  ): Promise<BypassCompleteInternshipResult> {
    // Defense-in-depth: pastikan hanya HR_ADMIN yang dapat mengeksekusi bypass
    const isAdmin = actorRoles.some((r) => r.toLowerCase() === 'hr_admin');
    if (!isAdmin) {
      throw new AppError(
        403,
        'Akses ditolak. Endpoint bypass hanya dapat digunakan oleh HR Admin.',
      );
    }

    const internship = await prisma.internship.findUnique({
      where: { id },
      include: {
        officeLocation: {
          select: { id: true, name: true, latitude: true, longitude: true },
        },
        internProfile: {
          select: {
            id: true,
            user: { select: { id: true, fullName: true, email: true } },
          },
        },
        supervisorAssignments: {
          where: { isActive: true },
          select: {
            id: true,
            supervisorId: true,
            supervisor: { select: { id: true, fullName: true, email: true } },
          },
        },
        attendances: {
          orderBy: { attendanceDate: 'asc' },
          select: {
            id: true,
            attendanceDate: true,
            checkInAt: true,
            checkOutAt: true,
            checkInStatus: true,
            checkOutStatus: true,
            attendanceStatus: true,
            notes: true,
          },
        },
      },
    });

    if (!internship) {
      throw new AppError(404, 'Internship tidak ditemukan.');
    }

    if (internship.status !== InternshipStatus.ACTIVE) {
      throw new AppError(
        400,
        `Hanya internship berstatus ACTIVE yang dapat di-bypass selesai (status saat ini: ${internship.status ?? 'UNKNOWN'}).`,
      );
    }

    if (internship.attendances.length === 0) {
      throw new AppError(
        400,
        'Data absensi untuk internship ini belum di-generate. Pastikan internship telah dimulai dan memiliki jadwal absensi.',
      );
    }

    const plan = planBypassAttendanceUpdates({
      attendances: internship.attendances,
      checkInTime: input.checkInTime,
      checkOutTime: input.checkOutTime,
      includeAttendanceLogs: input.includeAttendanceLogs,
      overwriteExisting: input.overwriteExisting,
      officeCoords: {
        latitude:
          internship.officeLocation?.latitude != null
            ? Number(internship.officeLocation.latitude)
            : null,
        longitude:
          internship.officeLocation?.longitude != null
            ? Number(internship.officeLocation.longitude)
            : null,
      },
      meta,
    });

    const reasonNote =
      input.reason?.trim() ||
      `Bypass admin: ${plan.summary.updatedWorkdays} absensi hari kerja dilengkapi otomatis dan magang ditandai COMPLETED (menunggu evaluasi mentor & sertifikat).`;

    const updatedInternship = await prisma.$transaction(
      async (tx) => {
        const completedAt = new Date();
        const transition = await tx.internship.updateMany({
          where: { id, status: InternshipStatus.ACTIVE },
          data: {
            status: InternshipStatus.COMPLETED,
            onboardingCompleted: true,
            completedAt,
          },
        });
        if (transition.count === 0) {
          throw new AppError(
            409,
            'Internship ini sudah diproses selesai sebelumnya (tidak lagi berstatus ACTIVE).',
          );
        }

        // Update absensi secara batch (chunk 20) agar cepat dan aman terhadap pool koneksi
        const CHUNK_SIZE = 20;
        for (let i = 0; i < plan.updates.length; i += CHUNK_SIZE) {
          const chunk = plan.updates.slice(i, i + CHUNK_SIZE);
          await Promise.all(
            chunk.map((item) =>
              tx.attendance.update({
                where: { id: item.id },
                data: item.data,
              }),
            ),
          );
        }

        if (plan.logsToCreate.length > 0) {
          await tx.attendanceLog.createMany({
            data: plan.logsToCreate,
          });
        }

        const updated = await tx.internship.findUniqueOrThrow({ where: { id } });

        await this.recordStatusHistory(
          tx,
          id,
          InternshipStatus.ACTIVE,
          InternshipStatus.COMPLETED,
          userId,
          reasonNote,
        );

        await createAuditLog(tx, {
          userId,
          module: 'INTERNSHIP',
          action: 'BYPASS_COMPLETE',
          tableName: 'internships',
          recordId: id,
          oldData: {
            status: internship.status,
            completedAt: internship.completedAt,
          },
          newData: {
            status: InternshipStatus.COMPLETED,
            completedAt: completedAt.toISOString(),
            reason: reasonNote,
            summary: plan.summary,
          },
          ipAddress: meta?.ipAddress ?? null,
          userAgent: meta?.userAgent ?? null,
        });

        return updated;
      },
      { timeout: 30000, maxWait: 10000 },
    );

    const activeSupervisorId = internship.supervisorAssignments[0]?.supervisorId ?? null;
    const internUserId = internship.internProfile?.user?.id ?? null;
    const internName = internship.internProfile?.user?.fullName ?? 'Peserta magang';

    // Kirim notifikasi ke mentor & intern di luar transaksi (best-effort)
    if (activeSupervisorId) {
      await notificationService
        .send(userId, {
          userIds: [activeSupervisorId],
          typeCode: 'INTERNSHIP_FINISHED',
          title: 'Peserta Magang Siap Dinilai',
          message: `Masa magang ${internName} telah selesai (COMPLETED). Silakan isi dan finalisasi evaluasi kinerja agar sertifikat dapat diproses HR Admin.`,
        })
        .catch(() => null);
    }

    if (internUserId) {
      await notificationService
        .send(userId, {
          userIds: [internUserId],
          typeCode: 'INTERNSHIP_FINISHED',
          title: 'Masa Magang Selesai',
          message:
            'Seluruh kehadiran magang Anda telah selesai dan status magang kini COMPLETED. Menunggu penilaian pembimbing sebelum penerbitan sertifikat.',
        })
        .catch(() => null);
    }

    return {
      internship: updatedInternship,
      summary: plan.summary,
      nextSteps: {
        readyForEvaluation: true,
        readyForCertificateAfterEvaluation: true,
        assignedSupervisorId: activeSupervisorId,
      },
    };
  }

  // ─── 15.5 Extend Internship (HR_ADMIN) ──────────────────────

  public async extend(id: string, userId: string, input: ExtendInternshipBody) {
    const internship = await this.findById(id);

    if (
      internship.status !== InternshipStatus.ACTIVE &&
      internship.status !== InternshipStatus.COMPLETED
    ) {
      throw new AppError(400, 'Only ACTIVE or COMPLETED internships can be extended');
    }

    const newEndDate = new Date(input.newEndDate);
    if (Number.isNaN(newEndDate.getTime())) {
      throw new AppError(400, 'Invalid date format for newEndDate');
    }

    if (internship.actualEndDate && newEndDate <= internship.actualEndDate) {
      throw new AppError(400, 'New end date must be after the current end date');
    }

    const currentEndDate = internship.actualEndDate ?? internship.application?.requestedEndDate;
    const extensionStartDate = currentEndDate
      ? new Date(currentEndDate.getTime() + 24 * 60 * 60 * 1000)
      : (internship.actualStartDate ?? newEndDate);

    // Build initial attendance records for the extended period outside transaction to avoid holding DB connection
    const extendedAttendances =
      extensionStartDate <= newEndDate
        ? await attendanceService.buildInitialAttendances(id, extensionStartDate, newEndDate)
        : [];

    const updated = await prisma.$transaction(
      async (tx) => {
        // Concurrency Lock: Lock per officeLocationId during quota check & extension (OPT-004)
        if (internship.officeLocationId) {
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`quota_${internship.officeLocationId}`}))`;
        }

        // Re-validasi kuota kantor untuk periode perpanjangan (slot terbatas)
        if (internship.officeLocationId && internship.departmentId) {
          const quota = await tx.internshipQuota.findUnique({
            where: { officeLocationId: internship.officeLocationId },
            include: { departmentAllocations: true },
          });
          if (quota?.isActive) {
            const officeOccupied = await tx.internship.count({
              where: {
                id: { not: id },
                officeLocationId: internship.officeLocationId,
                status: {
                  in: [InternshipStatus.PENDING, InternshipStatus.ACTIVE],
                },
                actualStartDate: { lte: newEndDate },
                actualEndDate: { gte: extensionStartDate },
              },
            });
            if (officeOccupied >= quota.totalCapacity) {
              throw new AppError(
                400,
                `Total kuota kantor untuk periode perpanjangan sudah penuh (Kapasitas: ${quota.totalCapacity}, Terisi: ${officeOccupied})`,
              );
            }
          }
        }

        const res = await tx.internship.update({
          where: { id },
          data: {
            actualEndDate: newEndDate,
            status: InternshipStatus.ACTIVE,
            completedAt: null,
          },
        });

        if (extendedAttendances.length > 0) {
          await tx.attendance.createMany({
            data: extendedAttendances,
            skipDuplicates: true,
          });
        }

        await this.recordStatusHistory(
          tx,
          id,
          internship.status,
          InternshipStatus.ACTIVE,
          userId,
          `Internship extended to ${input.newEndDate}. ${input.reason || ''}`.trim(),
        );

        return res;
      },
      { timeout: 30000, maxWait: 10000 },
    );

    // Synchronize certificate if already exists
    await certificateService.syncCertificateEndDate(id, newEndDate, userId).catch((err) => {
      getLogger().warn(
        { err, internshipId: id },
        '[internship-extend] Failed to sync certificate end date',
      );
    });

    // Notifikasi & email perpanjangan masa magang ke peserta dan mentor (best-effort)
    const internUser = internship.internProfile?.user;
    const supervisor = internship.supervisorAssignments?.[0]?.supervisor;
    const extendTasks: Promise<unknown>[] = [];
    if (internUser?.id && typeof notificationService?.send === 'function') {
      extendTasks.push(
        notificationService
          .send(userId, {
            userIds: [internUser.id],
            typeCode: 'INTERNSHIP_EXTENDED',
            title: 'Masa Magang Diperpanjang',
            message: `Masa magang Anda diperpanjang hingga ${input.newEndDate}.`,
          })
          .catch(() => null),
      );
    }
    if (internUser?.email) {
      extendTasks.push(
        sendInternshipLifecycleEmail({
          to: internUser.email,
          recipientName: internUser.fullName,
          variant: 'EXTENDED',
          departmentName: internship.department?.name ?? null,
          departmentCode: internship.department?.code ?? null,
          previousEndDate: currentEndDate ?? null,
          endDate: newEndDate,
          reason: input.reason ?? null,
        }).catch(() => null),
      );
    }
    if (supervisor?.id && typeof notificationService?.send === 'function') {
      extendTasks.push(
        notificationService
          .send(userId, {
            userIds: [supervisor.id],
            typeCode: 'INTERNSHIP_EXTENDED',
            title: 'Perpanjangan Masa Magang Peserta Bimbingan',
            message: `Masa magang ${internUser?.fullName ?? 'peserta bimbingan'} diperpanjang hingga ${input.newEndDate}.`,
          })
          .catch(() => null),
      );
    }
    if (supervisor?.email) {
      extendTasks.push(
        sendInternshipLifecycleEmail({
          to: supervisor.email,
          recipientName: supervisor.fullName,
          internName: internUser?.fullName ?? 'Peserta Magang',
          variant: 'EXTENDED',
          departmentName: internship.department?.name ?? null,
          departmentCode: internship.department?.code ?? null,
          previousEndDate: currentEndDate ?? null,
          endDate: newEndDate,
          reason: input.reason ?? null,
        }).catch(() => null),
      );
    }
    if (extendTasks.length > 0) {
      await Promise.allSettled(extendTasks);
    }

    return updated;
  }

  // ─── 15.5b Reschedule Start Date (HR_ADMIN) ──────────────────

  public async rescheduleStartDate(id: string, userId: string, input: RescheduleStartDateBody) {
    const internship = await this.findById(id);

    // Hanya internship PENDING (belum mulai) yang boleh digeser tanggal masuknya.
    if (internship.status !== InternshipStatus.PENDING) {
      throw new AppError(
        400,
        'Hanya internship berstatus PENDING yang dapat diubah tanggal masuknya',
      );
    }

    const newStartDate = new Date(input.newStartDate);
    if (Number.isNaN(newStartDate.getTime())) {
      throw new AppError(400, 'Invalid date format for newStartDate');
    }

    const actualEnd = internship.actualEndDate ?? internship.application?.requestedEndDate;
    if (!actualEnd) {
      throw new AppError(400, 'Tanggal selesai magang tidak ditemukan');
    }
    if (newStartDate >= new Date(actualEnd)) {
      throw new AppError(400, 'Tanggal masuk baru harus sebelum tanggal selesai');
    }

    const oldStartDate = internship.actualStartDate;

    const updated = await prisma.$transaction(async (tx) => {
      // Concurrency Lock: Lock per officeLocationId during quota check & rescheduling (OPT-004)
      if (internship.officeLocationId) {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`quota_${internship.officeLocationId}`}))`;
      }

      // Re-validasi kuota untuk periode baru (slot terbatas) secara atomik di dalam transaksi
      if (internship.officeLocationId && internship.departmentId) {
        const quota = await tx.internshipQuota.findUnique({
          where: { officeLocationId: internship.officeLocationId },
          include: { departmentAllocations: true },
        });
        if (quota?.isActive) {
          const endDate = new Date(actualEnd);
          const officeOccupied = await tx.internship.count({
            where: {
              id: { not: id },
              officeLocationId: internship.officeLocationId,
              status: {
                in: [InternshipStatus.PENDING, InternshipStatus.ACTIVE],
              },
              actualStartDate: { lte: endDate },
              actualEndDate: { gte: newStartDate },
            },
          });
          if (officeOccupied >= quota.totalCapacity) {
            throw new AppError(
              400,
              `Total kuota kantor untuk periode tersebut sudah penuh (Kapasitas Kantor: ${quota.totalCapacity}, Terisi: ${officeOccupied})`,
            );
          }

          const deptAlloc = quota.departmentAllocations.find(
            (a) => a.departmentId === internship.departmentId,
          );
          if (deptAlloc) {
            const deptOccupied = await tx.internship.count({
              where: {
                id: { not: id },
                officeLocationId: internship.officeLocationId,
                departmentId: internship.departmentId,
                status: {
                  in: [InternshipStatus.PENDING, InternshipStatus.ACTIVE],
                },
                actualStartDate: { lte: endDate },
                actualEndDate: { gte: newStartDate },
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

      const res = await tx.internship.update({
        where: { id },
        data: { actualStartDate: newStartDate },
      });

      if (internship.applicationId) {
        await tx.internshipApplication.update({
          where: { id: internship.applicationId },
          data: { actualStartDate: newStartDate },
        });
      }

      await this.recordStatusHistory(
        tx,
        id,
        internship.status,
        internship.status ?? InternshipStatus.PENDING,
        userId,
        `Tanggal masuk diubah menjadi ${input.newStartDate}. ${input.reason || ''}`.trim(),
      );

      return res;
    });

    // Kirim email pemberitahuan perubahan tanggal masuk beserta info penempatan (best-effort).
    const internUser = internship.internProfile?.user;
    if (internUser?.email) {
      const primarySupervisor = internship.supervisorAssignments?.[0]?.supervisor?.fullName ?? null;
      await sendStartDateEmail({
        to: internUser.email,
        fullName: internUser.fullName,
        applicationNumber: internship.application?.applicationNumber,
        oldStartDate,
        newStartDate,
        endDate: internship.actualEndDate,
        departmentName: internship.department?.name ?? null,
        departmentCode: internship.department?.code ?? null,
        officeName: internship.officeLocation?.name ?? null,
        officeAddress: internship.officeLocation?.address ?? null,
        supervisorName: primarySupervisor,
        notes: input.reason ?? null,
        isReschedule: true,
        badgeText: 'Perubahan Jadwal Masuk',
        badgeTone: 'warning',
        headline: 'Tanggal masuk magang Anda telah diperbarui oleh HR/Admin.',
      }).catch((err) => {
        getLogger().warn({ err, internshipId: id }, '[reschedule-start-date] Gagal mengirim email');
      });
    }

    return updated;
  }

  // ─── 15.6 Assign Supervisor (HR_ADMIN) ──────────────────────

  public async assignSupervisor(id: string, userId: string, input: AssignSupervisorBody) {
    const internship = await this.findById(id);

    if (
      internship.status === InternshipStatus.COMPLETED ||
      internship.status === InternshipStatus.ARCHIVED ||
      internship.status === InternshipStatus.CERTIFICATE_GENERATED
    ) {
      throw new AppError(400, 'Cannot assign supervisor to a finalized internship');
    }

    // Validate supervisor user
    const supervisorUser = await prisma.user.findUnique({
      where: { id: input.supervisorId },
      include: {
        userRoles: { include: { role: { select: { code: true } } } },
      },
    });

    if (!supervisorUser || !supervisorUser.isActive) {
      throw new AppError(404, 'Supervisor user not found or inactive');
    }

    const isSupervisor = supervisorUser.userRoles.some((ur) => ur.role?.code === 'supervisor');

    if (supervisorUser.departmentId !== internship.departmentId) {
      throw new AppError(
        404,
        'Departement supervisor tidak sesuai, Mohon Untuk Menganti Departement Terlebih Dahulu',
      );
    }

    if (!isSupervisor) {
      throw new AppError(400, 'Selected user does not have the supervisor role');
    }

    const assignment = await prisma.$transaction(async (tx) => {
      // Deactivate previous active assignments
      await tx.supervisorAssignment.updateMany({
        where: { internshipId: id, isActive: true },
        data: { isActive: false, endedAt: new Date() },
      });

      // Create new assignment
      const createdAssignment = await tx.supervisorAssignment.create({
        data: {
          internshipId: id,
          supervisorId: input.supervisorId,
          assignedById: userId,
          assignedAt: new Date(),
          isActive: true,
        },
      });

      await this.recordStatusHistory(
        tx,
        id,
        internship.status,
        internship.status!,
        userId,
        `Supervisor changed to ${supervisorUser.fullName}`,
      );

      return createdAssignment;
    });

    const internUser = internship.internProfile?.user;
    const assignTasks: Promise<unknown>[] = [];
    if (supervisorUser.id && typeof notificationService?.send === 'function') {
      assignTasks.push(
        notificationService
          .send(userId, {
            userIds: [supervisorUser.id],
            typeCode: 'SUPERVISOR_ASSIGNED',
            title: 'Penunjukan Mentor Pembimbing',
            message: `Anda ditunjuk membimbing ${internUser?.fullName ?? 'peserta magang'} di ${internship.department?.name ?? 'unit penempatan'}.`,
          })
          .catch(() => null),
      );
    }
    if (supervisorUser.email && internship.actualStartDate && internship.actualEndDate) {
      assignTasks.push(
        sendSupervisorAssignmentEmail({
          to: supervisorUser.email,
          supervisorName: supervisorUser.fullName,
          internName: internUser?.fullName ?? '-',
          applicationNumber: internship.application?.applicationNumber,
          departmentName: internship.department?.name ?? null,
          officeName: internship.officeLocation?.name ?? null,
          startDate: internship.actualStartDate,
          endDate: internship.actualEndDate,
        }).catch(() => null),
      );
    }
    if (internUser?.id && typeof notificationService?.send === 'function') {
      assignTasks.push(
        notificationService
          .send(userId, {
            userIds: [internUser.id],
            typeCode: 'SUPERVISOR_CHANGED',
            title: 'Pembaruan Mentor Pembimbing',
            message: `Mentor pembimbing magang Anda kini dijabat oleh ${supervisorUser.fullName}.`,
          })
          .catch(() => null),
      );
    }
    if (internUser?.email) {
      assignTasks.push(
        sendInternshipLifecycleEmail({
          to: internUser.email,
          recipientName: internUser.fullName,
          variant: 'SUPERVISOR_CHANGED',
          supervisorName: supervisorUser.fullName,
          departmentName: internship.department?.name ?? null,
          departmentCode: internship.department?.code ?? null,
          officeName: internship.officeLocation?.name ?? null,
        }).catch(() => null),
      );
    }
    if (assignTasks.length > 0) {
      await Promise.allSettled(assignTasks);
    }

    return assignment;
  }

  // ─── 15.7 Change Department (HR_ADMIN) ──────────────────────

  public async changeDepartment(id: string, userId: string, input: ChangeDepartmentBody) {
    const internship = await this.findById(id);

    if (
      internship.status === InternshipStatus.COMPLETED ||
      internship.status === InternshipStatus.ARCHIVED ||
      internship.status === InternshipStatus.CERTIFICATE_GENERATED
    ) {
      throw new AppError(400, 'Cannot change department for a finalized internship');
    }

    // Validate department
    const department = await prisma.department.findUnique({
      where: { id: input.departmentId },
    });
    if (!department || !department.isActive) {
      throw new AppError(404, 'Department not found or inactive');
    }

    // Validate office location (optional)
    let officeLocationId: string | null = internship.officeLocationId;
    let resolvedOfficeName: string | null = internship.officeLocation?.name ?? null;
    if (input.officeLocationId) {
      const office = await prisma.officeLocation.findUnique({
        where: { id: input.officeLocationId },
      });
      if (!office) {
        throw new AppError(404, 'Office location not found');
      }
      officeLocationId = office.id;
      resolvedOfficeName = office.name;
    }

    const updated = await prisma.$transaction(async (tx) => {
      // Concurrency Lock: Lock per officeLocationId during quota check & department change (OPT-004)
      if (officeLocationId) {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`quota_${officeLocationId}`}))`;
      }

      // Re-validasi kuota di departemen/kantor baru
      if (officeLocationId && input.departmentId) {
        const quota = await tx.internshipQuota.findUnique({
          where: { officeLocationId },
          include: { departmentAllocations: true },
        });
        if (quota?.isActive) {
          const actualStart = internship.actualStartDate ?? new Date();
          const actualEnd = internship.actualEndDate ?? new Date();

          // 1. Cek kapasitas total kantor baru (jika kantor berpindah)
          if (officeLocationId !== internship.officeLocationId) {
            const officeOccupied = await tx.internship.count({
              where: {
                id: { not: id },
                officeLocationId,
                status: {
                  in: [InternshipStatus.PENDING, InternshipStatus.ACTIVE],
                },
                actualStartDate: { lte: actualEnd },
                actualEndDate: { gte: actualStart },
              },
            });
            if (officeOccupied >= quota.totalCapacity) {
              throw new AppError(
                400,
                `Total kuota kantor tujuan sudah penuh (Kapasitas: ${quota.totalCapacity}, Terisi: ${officeOccupied})`,
              );
            }
          }

          // 2. Cek alokasi departemen baru
          const deptAlloc = quota.departmentAllocations.find(
            (a) => a.departmentId === input.departmentId,
          );
          if (deptAlloc) {
            const deptOccupied = await tx.internship.count({
              where: {
                id: { not: id },
                officeLocationId,
                departmentId: input.departmentId,
                status: {
                  in: [InternshipStatus.PENDING, InternshipStatus.ACTIVE],
                },
                actualStartDate: { lte: actualEnd },
                actualEndDate: { gte: actualStart },
              },
            });
            if (deptOccupied >= deptAlloc.capacity) {
              throw new AppError(
                400,
                `Alokasi kuota departemen tujuan sudah penuh (Alokasi: ${deptAlloc.capacity}, Terisi: ${deptOccupied})`,
              );
            }
          }
        }
      }

      const res = await tx.internship.update({
        where: { id },
        data: {
          departmentId: input.departmentId,
          officeLocationId,
        },
      });

      await this.recordStatusHistory(
        tx,
        id,
        internship.status,
        internship.status!,
        userId,
        `Department changed to ${department.name} (${department.code})`,
      );

      return res;
    });

    const internUser = internship.internProfile?.user;
    if (internUser?.id && typeof notificationService?.send === 'function') {
      await notificationService
        .send(userId, {
          userIds: [internUser.id],
          typeCode: 'DEPARTMENT_CHANGED',
          title: 'Pembaruan Bidang / Kantor Penempatan',
          message: `Penempatan magang Anda dipindahkan ke ${department.name}${resolvedOfficeName ? ` (${resolvedOfficeName})` : ''}.`,
        })
        .catch(() => null);
    }
    if (internUser?.email) {
      await sendInternshipLifecycleEmail({
        to: internUser.email,
        recipientName: internUser.fullName,
        variant: 'DEPARTMENT_CHANGED',
        departmentName: department.name,
        departmentCode: department.code,
        officeName: resolvedOfficeName,
      }).catch(() => null);
    }

    return updated;
  }

  // ─── 15.8 Archive Internship (HR_ADMIN) ─────────────────────

  public async archive(id: string, userId: string) {
    await archiveService.archiveSingleInternship(id, {
      actorUserId: userId,
      trigger: 'MANUAL_HR',
    });
    return prisma.internship.findUniqueOrThrow({ where: { id } });
  }

  private async assertInternNotArchived(userId: string): Promise<void> {
    if (typeof prisma.user?.findUnique !== 'function') return;
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { archivedAt: true },
    });
    if (user?.archivedAt) {
      throw new AppError(
        403,
        'Akun Anda berada dalam Mode Arsip Alumni (hanya-baca) dan tidak dapat mengubah profil magang.',
      );
    }
  }

  // ----- 15.9  Update InternProfile --------
  public async internProfile(userId: string, payload: PickMergeInternship) {
    await this.assertInternNotArchived(userId);
    const normalizedInstitutionId = payload.institutionId?.trim();
    if (!normalizedInstitutionId) {
      throw new AppError(422, 'Institusi pendidikan wajib dipilih.');
    }

    if (typeof prisma.institution?.findUnique === 'function') {
      const institution = await prisma.institution.findUnique({
        where: { id: normalizedInstitutionId },
        select: { id: true, verificationStatus: true, proposedByUserId: true },
      });
      if (
        !institution ||
        institution.verificationStatus === MASTER_DATA_STATUS.REJECTED ||
        (institution.verificationStatus !== MASTER_DATA_STATUS.VERIFIED &&
          institution.proposedByUserId !== userId)
      ) {
        throw new AppError(
          422,
          'Institusi pendidikan tidak tersedia atau sudah dihapus. Silakan pilih ulang institusi lain.',
        );
      }
    }
    const existingProfile = await prisma.internProfile.findUnique({
      where: { userId },
    });

    const [queryInstitutionMajor, queryInternProfile] = await prisma.$transaction(async (tx) => {
      let major = null;
      const isSameInstitution = existingProfile?.institutionId === normalizedInstitutionId;
      const targetMajorId =
        payload.majorId || (isSameInstitution ? existingProfile?.majorId : undefined);

      if (targetMajorId) {
        const candidate = await tx.institutionMajor.findUnique({
          where: { id: targetMajorId },
        });
        // Pastikan jurusan berasal dari institusi yang saat ini dipilih, bukan sekolah lama yang dihapus
        if (candidate && candidate.institutionId === normalizedInstitutionId) {
          major = candidate;
        }
      }

      if (!major && payload.name) {
        major = await tx.institutionMajor.findFirst({
          where: {
            institutionId: normalizedInstitutionId,
            name: { equals: payload.name, mode: 'insensitive' },
          },
        });

        if (!major) {
          major = await tx.institutionMajor.create({
            data: {
              name: payload.name,
              institutionId: normalizedInstitutionId,
            },
          });
        }
      }

      if (major && payload.name && major.name !== payload.name) {
        major = await tx.institutionMajor.update({
          where: { id: major.id },
          data: { name: payload.name },
        });
      }

      if (!major) {
        throw new AppError(400, 'Informasi jurusan (major) wajib diisi');
      }

      let birthDate: Date | null = null;
      if (payload.birthDate) {
        const parsed = new Date(payload.birthDate);
        if (!Number.isNaN(parsed.getTime())) {
          birthDate = parsed;
        }
      }

      const newProfile = await tx.internProfile.upsert({
        where: { userId },
        update: {
          phone: payload.phone,
          studentNumber: payload.studentNumber,
          address: payload.address,
          bio: payload.bio,
          birthDate,
          birthPlace: payload.birthPlace,
          emergencyContact: payload.emergencyContact,
          gender: payload.gender,
          institutionId: normalizedInstitutionId,
          majorId: major.id,
        },
        create: {
          phone: payload.phone,
          studentNumber: payload.studentNumber,
          address: payload.address,
          bio: payload.bio,
          birthDate,
          birthPlace: payload.birthPlace,
          emergencyContact: payload.emergencyContact,
          gender: payload.gender,
          userId: userId,
          institutionId: normalizedInstitutionId,
          majorId: major.id,
        },
      });
      return [major, newProfile];
    });
    return [queryInstitutionMajor, queryInternProfile];
  }
  //
  public async getMyProfileIntern(userId: string) {
    const queryService = await prisma.internProfile.findUnique({
      where: {
        userId: userId,
      },
      include: {
        major: true,
        institution: true,
        internships: true,
        profileSkills: {
          include: {
            skill: true,
          },
        },
      },
    });
    return queryService;
  }

  // get All Skill
  public async getSkillAll(
    query: {
      search?: string;
      folderId?: string;
      startDate?: string;
      endDate?: string;
      page?: number;
      limit?: number;
      sortBy?: string;
      sortOrder?: 'asc' | 'desc';
      verificationStatus?: string;
    } = {},
    viewer?: MasterDataViewer,
  ) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;
    const isCurator = viewerHasRole(viewer, ['hr_admin', 'supervisor']);

    const andConditions: Array<Record<string, unknown>> = [];
    if (viewer || query.verificationStatus) {
      andConditions.push(
        buildMasterDataVisibilityWhere({
          viewer,
          isCurator,
          requestedStatus: query.verificationStatus,
        }),
      );
    }

    if (query.search?.trim()) {
      const kw = query.search.trim();
      andConditions.push({
        OR: [
          { name: { contains: kw, mode: 'insensitive' } },
          { category: { contains: kw, mode: 'insensitive' } },
        ],
      });
    }

    if (query.startDate || query.endDate) {
      const createdAt: Record<string, unknown> = {};
      if (query.startDate) createdAt.gte = new Date(query.startDate);
      if (query.endDate) createdAt.lte = new Date(query.endDate);
      andConditions.push({ createdAt });
    }

    const where: Record<string, unknown> =
      andConditions.length === 0
        ? {}
        : andConditions.length === 1
          ? andConditions[0]
          : { AND: andConditions };

    const orderBy: Record<string, unknown>[] = [];
    if (query.sortBy) {
      orderBy.push({ [query.sortBy]: query.sortOrder ?? 'asc' });
    } else if (isCurator && query.verificationStatus === MASTER_DATA_STATUS.PENDING) {
      orderBy.push({ createdAt: 'desc' });
    } else {
      orderBy.push({ createdAt: 'asc' });
    }

    const [totalData, data] = await prisma.$transaction([
      prisma.skill.count({ where }),
      prisma.skill.findMany({
        where,
        include: {
          proposedByUser: { select: { id: true, fullName: true, email: true } },
          _count: { select: { internProfileSkills: true } },
        },
        orderBy,
        skip,
        take: limit,
      }),
    ]);
    const totalPage = Math.ceil(totalData / limit);

    return {
      data,
      meta: {
        currentPage: page,
        limit: limit,
        totalData: totalData,
        totalPage: totalPage,
      },
    };
  }

  private normalizeSkillIcon(icon?: string | null): string | null | undefined {
    return normalizeMasterImageUrl(
      icon,
      'icon keterampilan',
      (message) => new AppError(422, message),
    );
  }

  private async cleanupUnusedSkillIcon(
    iconUrl: string | null | undefined,
    excludeSkillId: string,
  ): Promise<void> {
    await cleanupUnusedMasterAsset(iconUrl, 'skillImage/', () =>
      prisma.skill.count({
        where: { icon: iconUrl, id: { not: excludeSkillId } },
      }),
    );
  }

  public async createSkill(
    data: { name: string; category: string; icon?: string | null },
    adminUserId?: string,
  ) {
    const normalizedName = normalizeMasterDataName(data.name);
    const normalizedCategory = normalizeMasterDataName(data.category);
    const existing = await prisma.skill.findFirst({
      where: { name: { equals: normalizedName, mode: 'insensitive' } },
    });
    if (existing) {
      throw new AppError(400, 'Skill dengan nama tersebut sudah ada');
    }
    const normalizedIcon = this.normalizeSkillIcon(data.icon);
    return await prisma.skill.create({
      data: {
        name: normalizedName,
        category: normalizedCategory,
        ...(normalizedIcon !== undefined && { icon: normalizedIcon }),
        ...(adminUserId && {
          verificationStatus: MASTER_DATA_STATUS.VERIFIED,
          verifiedByUserId: adminUserId,
          verifiedAt: new Date(),
        }),
      },
    });
  }

  public async proposeSkill(
    userId: string,
    data: {
      name: string;
      category: string;
      proficiency?: string;
      attachToProfile?: boolean;
    },
  ) {
    await this.assertInternNotArchived(userId);
    const normalizedName = normalizeMasterDataName(data.name);
    const normalizedCategory = normalizeMasterDataName(data.category) || 'Lainnya';

    if (normalizedName.length < 2) {
      throw new AppError(422, 'Nama keterampilan minimal 2 karakter');
    }

    const shouldAttach = data.attachToProfile !== false;
    const proficiency = data.proficiency || 'BEGINNER';

    const attachIfProfileExists = async (skillId: string) => {
      if (!shouldAttach || typeof prisma.internProfile?.findUnique !== 'function') {
        return false;
      }
      const profile = await prisma.internProfile.findUnique({
        where: { userId },
        select: { id: true },
      });
      if (!profile?.id) return false;

      if (typeof prisma.internProfileSkill?.upsert === 'function') {
        await prisma.internProfileSkill.upsert({
          where: {
            internProfileId_skillId: {
              internProfileId: profile.id,
              skillId,
            },
          },
          update: { proficiency },
          create: {
            internProfileId: profile.id,
            skillId,
            proficiency,
          },
        });
      } else if (typeof prisma.internProfileSkill?.createMany === 'function') {
        await prisma.internProfileSkill.createMany({
          data: [{ internProfileId: profile.id, skillId, proficiency }],
          skipDuplicates: true,
        });
      }
      return true;
    };

    // 1. Cek kecocokan terhadap skill VERIFIED
    const verifiedMatch = await prisma.skill.findFirst({
      where: {
        verificationStatus: MASTER_DATA_STATUS.VERIFIED,
        name: { equals: normalizedName, mode: 'insensitive' },
      },
    });
    if (verifiedMatch) {
      const attached = await attachIfProfileExists(verifiedMatch.id);
      return {
        skill: verifiedMatch,
        outcome: 'ALREADY_VERIFIED' as const,
        created: false,
        attached,
      };
    }

    // 2. Cek kecocokan terhadap usulan PENDING milik user ini sendiri
    const ownPendingMatch = await prisma.skill.findFirst({
      where: {
        verificationStatus: MASTER_DATA_STATUS.PENDING,
        proposedByUserId: userId,
        name: { equals: normalizedName, mode: 'insensitive' },
      },
    });
    if (ownPendingMatch) {
      const attached = await attachIfProfileExists(ownPendingMatch.id);
      return {
        skill: ownPendingMatch,
        outcome: 'ALREADY_PROPOSED' as const,
        created: false,
        attached,
      };
    }

    // 3. Anti-spam: batasi usulan skill PENDING per akun
    const pendingCount = await prisma.skill.count({
      where: {
        verificationStatus: MASTER_DATA_STATUS.PENDING,
        proposedByUserId: userId,
      },
    });
    if (pendingCount >= MAX_PENDING_SKILLS_PER_USER) {
      throw new AppError(
        422,
        `Batas maksimal ${MAX_PENDING_SKILLS_PER_USER} usulan keterampilan yang menunggu verifikasi telah tercapai.`,
      );
    }

    const created = await prisma.skill.create({
      data: {
        name: normalizedName,
        category: normalizedCategory,
        verificationStatus: MASTER_DATA_STATUS.PENDING,
        proposedByUserId: userId,
      },
    });

    const attached = await attachIfProfileExists(created.id);

    await recordMasterDataAudit({
      userId,
      module: 'SKILL',
      action: 'PROPOSE_SKILL',
      tableName: 'skills',
      recordId: created.id,
      newData: created,
    });

    await notifyHrAdminsMasterDataProposed({
      proposerUserId: userId,
      title: 'Usulan Keterampilan Baru Menunggu Verifikasi',
      message: `Peserta mengusulkan keterampilan "${normalizedName}" (Kategori: ${normalizedCategory}). Tinjau di menu Keterampilan untuk verifikasi atau penggabungan.`,
    });

    return {
      skill: created,
      outcome: 'PROPOSED' as const,
      created: true,
      attached,
    };
  }

  public async updateSkill(
    id: string,
    data: { name?: string; category?: string; icon?: string | null },
  ) {
    const existing = await prisma.skill.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError(404, 'Skill tidak ditemukan');
    }
    const normalizedName = data.name !== undefined ? normalizeMasterDataName(data.name) : undefined;
    if (
      normalizedName &&
      existing.name &&
      normalizedName.toLowerCase() !== existing.name.toLowerCase()
    ) {
      const duplicate = await prisma.skill.findFirst({
        where: {
          id: { not: id },
          verificationStatus: MASTER_DATA_STATUS.VERIFIED,
          name: { equals: normalizedName, mode: 'insensitive' },
        },
      });
      if (duplicate) {
        throw new AppError(400, 'Skill dengan nama tersebut sudah ada');
      }
    }
    const normalizedIcon = this.normalizeSkillIcon(data.icon);
    const updated = await prisma.skill.update({
      where: { id },
      data: {
        ...(normalizedName !== undefined && { name: normalizedName }),
        ...(data.category !== undefined && { category: normalizeMasterDataName(data.category) }),
        ...(normalizedIcon !== undefined && { icon: normalizedIcon }),
      },
    });

    if (normalizedIcon !== undefined && existing.icon && existing.icon !== updated.icon) {
      await this.cleanupUnusedSkillIcon(existing.icon, id);
    }

    return updated;
  }

  public async verifySkill(
    id: string,
    adminUserId: string,
    data: { name?: string; category?: string; icon?: string | null } = {},
  ) {
    const existing = await prisma.skill.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError(404, 'Skill tidak ditemukan');
    }

    const normalizedName = data.name !== undefined ? normalizeMasterDataName(data.name) : undefined;
    const targetName = normalizedName ?? existing.name ?? '';

    if (targetName) {
      const duplicate = await prisma.skill.findFirst({
        where: {
          id: { not: id },
          verificationStatus: MASTER_DATA_STATUS.VERIFIED,
          name: { equals: targetName, mode: 'insensitive' },
        },
      });
      if (duplicate) {
        throw new AppError(
          409,
          'Skill terverifikasi dengan nama ini sudah ada. Gunakan fitur Gabungkan (Merge).',
        );
      }
    }

    const normalizedIcon = this.normalizeSkillIcon(data.icon);
    const verified = await prisma.skill.update({
      where: { id },
      data: {
        ...(normalizedName !== undefined && { name: normalizedName }),
        ...(data.category !== undefined && { category: normalizeMasterDataName(data.category) }),
        ...(normalizedIcon !== undefined && { icon: normalizedIcon }),
        verificationStatus: MASTER_DATA_STATUS.VERIFIED,
        verifiedByUserId: adminUserId,
        verifiedAt: new Date(),
      },
    });

    if (normalizedIcon !== undefined && existing.icon && existing.icon !== verified.icon) {
      await this.cleanupUnusedSkillIcon(existing.icon, id);
    }

    await recordMasterDataAudit({
      userId: adminUserId,
      module: 'SKILL',
      action: 'VERIFY_SKILL',
      tableName: 'skills',
      recordId: id,
      oldData: existing,
      newData: verified,
    });

    await notifyMasterDataCurated({
      adminUserId,
      proposerUserId: existing.proposedByUserId,
      title: 'Usulan Keterampilan Disetujui',
      message: `Keterampilan "${verified.name ?? 'Usulan Anda'}" telah diverifikasi dan masuk ke katalog resmi SIMAD.`,
    });

    return verified;
  }

  public async mergeSkill(sourceId: string, targetSkillId: string, adminUserId: string) {
    if (sourceId === targetSkillId) {
      throw new AppError(400, 'Keterampilan asal dan tujuan penggabungan tidak boleh sama.');
    }

    const { source, target } = await prisma.$transaction(async (tx) => {
      const src = await tx.skill.findUnique({ where: { id: sourceId } });
      if (!src) {
        throw new AppError(404, 'Keterampilan asal tidak ditemukan');
      }
      const tgt = await tx.skill.findUnique({ where: { id: targetSkillId } });
      if (!tgt) {
        throw new AppError(404, 'Keterampilan tujuan tidak ditemukan');
      }
      if (tgt.verificationStatus !== MASTER_DATA_STATUS.VERIFIED) {
        throw new AppError(400, 'Keterampilan tujuan penggabungan harus berstatus terverifikasi.');
      }

      const sourceLinks = await tx.internProfileSkill.findMany({
        where: { skillId: sourceId },
      });

      for (const link of sourceLinks) {
        const existingTargetLink = await tx.internProfileSkill.findUnique({
          where: {
            internProfileId_skillId: {
              internProfileId: link.internProfileId,
              skillId: targetSkillId,
            },
          },
        });
        if (!existingTargetLink) {
          await tx.internProfileSkill.create({
            data: {
              internProfileId: link.internProfileId,
              skillId: targetSkillId,
              proficiency: link.proficiency,
            },
          });
        }
      }

      await tx.internProfileSkill.deleteMany({ where: { skillId: sourceId } });
      await tx.skill.delete({ where: { id: sourceId } });

      return { source: src, target: tgt };
    });

    if (source.icon && source.icon !== target.icon) {
      await this.cleanupUnusedSkillIcon(source.icon, sourceId);
    }

    await recordMasterDataAudit({
      userId: adminUserId,
      module: 'SKILL',
      action: 'MERGE_SKILL',
      tableName: 'skills',
      recordId: targetSkillId,
      oldData: { id: source.id, name: source.name },
      newData: { mergedFromId: source.id, targetSkillId: target.id, targetName: target.name },
    });

    await notifyMasterDataCurated({
      adminUserId,
      proposerUserId: source.proposedByUserId,
      title: 'Usulan Keterampilan Diselaraskan',
      message: `Keterampilan "${source.name ?? 'Usulan'}" digabungkan ke "${target.name ?? 'Keterampilan Resmi'}" dan profil Anda otomatis diperbarui.`,
    });

    return {
      mergedFromId: source.id,
      targetSkillId: target.id,
      targetSkill: target,
    };
  }

  public async deleteSkill(id: string) {
    const existing = await prisma.skill.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError(404, 'Skill tidak ditemukan');
    }
    const [, deleted] = await prisma.$transaction([
      prisma.internProfileSkill.deleteMany({ where: { skillId: id } }),
      prisma.skill.delete({ where: { id } }),
    ]);

    if (existing.icon) {
      await this.cleanupUnusedSkillIcon(existing.icon, id);
    }

    if (
      existing.verificationStatus === MASTER_DATA_STATUS.PENDING &&
      existing.proposedByUserId &&
      typeof prisma.user?.findUnique === 'function'
    ) {
      try {
        const proposer = await prisma.user.findUnique({
          where: { id: existing.proposedByUserId },
          select: { id: true, fullName: true, email: true },
        });
        if (proposer?.id && typeof notificationService?.send === 'function') {
          await notificationService
            .send(null, {
              typeCode: 'MASTER_DATA_CURATED',
              title: 'Usulan Keterampilan Dihapus',
              message: `Usulan keterampilan "${existing.name ?? 'sebelumnya'}" telah dihapus dari antrean oleh HR Admin.`,
              userIds: [proposer.id],
            })
            .catch(() => null);
        }
        if (proposer?.email) {
          await sendInstitutionActionEmail({
            to: proposer.email,
            fullName: proposer.fullName,
            variant: 'MASTER_DATA_REMOVED',
            itemName: existing.name ?? 'Keterampilan',
            itemType: 'Keterampilan',
          }).catch(() => null);
        }
      } catch {
        // Best-effort proposer notification
      }
    }

    return deleted;
  }

  public async AddSkillInternShip(input: AddSkillsBody, callerUserId?: string) {
    if (typeof prisma.internProfile?.findUnique === 'function') {
      const prof = await prisma.internProfile.findUnique({
        where: { id: input.internProfileId },
        select: { userId: true },
      });
      if (callerUserId && prof?.userId && prof.userId !== callerUserId) {
        throw new AppError(403, 'Anda tidak memiliki izin mengubah keterampilan profil lain.');
      }
      if (prof?.userId) {
        await this.assertInternNotArchived(prof.userId);
      }
    }

    const skillIds = Array.from(new Set(input.skills.map((s) => s.skillId)));
    if (callerUserId && typeof prisma.skill?.findMany === 'function') {
      const validSkills = await prisma.skill.findMany({
        where: {
          id: { in: skillIds },
          OR: [
            { verificationStatus: MASTER_DATA_STATUS.VERIFIED },
            { verificationStatus: MASTER_DATA_STATUS.PENDING, proposedByUserId: callerUserId },
          ],
        },
        select: { id: true },
      });
      if (validSkills.length !== skillIds.length) {
        throw new AppError(400, 'Terdapat keterampilan yang tidak valid atau belum tersedia.');
      }
    }

    const query = await prisma.internProfileSkill.createMany({
      data: input.skills.map((skill) => ({
        skillId: skill.skillId,
        internProfileId: input.internProfileId,
        proficiency: skill.proficiency,
      })),
      skipDuplicates: true,
    });

    if (!query) {
      throw new AppError(400, 'Service Crashes');
    }
    return query;
  }

  // DELETE /internships/remove-skill/:skillId
  public async removeSkillInternShip(userId: string, skillId: string) {
    await this.assertInternNotArchived(userId);
    const profile = await prisma.internProfile.findUnique({
      where: { userId },
    });

    if (!profile) {
      throw new AppError(404, 'Intern profile not found');
    }

    const query = await prisma.internProfileSkill.deleteMany({
      where: {
        internProfileId: profile.id,
        skillId,
      },
    });

    if (query.count === 0) {
      throw new AppError(404, 'Skill tidak ditemukan di profil magang');
    }

    return query;
  }
}

export default new InternshipService();
