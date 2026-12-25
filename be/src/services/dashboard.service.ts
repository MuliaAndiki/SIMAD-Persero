import { AppError } from '@/http/error';
import type {
  ChartsResponse,
  DashboardStatistics,
  HrDashboardResponse,
  InternAttendanceChartPoint,
  InternDashboardResponse,
  RecentActivityQuery,
  RecentActivityResponse,
  ReceptionistDashboardData,
  SupervisorAttendanceTrendPoint,
  SupervisorDashboardData,
} from '@/types/dashboard.types';
import {
  buildWibDayLabels,
  buildWibMonthWindow,
  formatWibDayLabel,
  getWibTodayDate,
} from '@/utils/date.util';
import prisma from '../../prisma/client';
import archiveService from './archive.service';
import evaluationService from './evaluation.service';
import internshipService from './internship.service';

/**
 * Service layer modul Dashboard.
 * Dashboard berbeda untuk setiap role (docs/07-api-specification.md §19).
 * Sumber aturan: docs/07-api-specification.md §19, docs/04-business-rules.md §27.
 */
class DashboardService {
  /** Tanggal hari ini dalam zona WIB (UTC+7). */
  private getTodayDate(): Date {
    return getWibTodayDate();
  }

  /** Label tanggal "YYYY-MM-DD" untuk n hari terakhir (dimulai hari ini WIB). */
  private buildDayLabels(days: number): string[] {
    return buildWibDayLabels(days);
  }

  /** Label tanggal "YYYY-MM-DD" untuk attendanceDate (UTC+7). */
  private dayLabelOf(date: Date): string {
    return formatWibDayLabel(date);
  }

  /** Agregasi 6 metrik kehadiran intern per bulan untuk AreaChart dashboard. */
  private buildInternAttendanceChart(
    attendances: Array<{
      attendanceDate: Date | null;
      attendanceStatus: string | null;
      checkInStatus: string | null;
      checkInAt: Date | null;
      checkOutAt: Date | null;
    }>,
    startDate: Date | null | undefined,
    endDate: Date | null | undefined,
    todayDate: Date,
  ): InternAttendanceChartPoint[] {
    const buckets = new Map<string, InternAttendanceChartPoint>();
    const ensureBucket = (monthKey: string): InternAttendanceChartPoint => {
      let bucket = buckets.get(monthKey);
      if (!bucket) {
        bucket = {
          month: monthKey,
          total: 0,
          present: 0,
          late: 0,
          pendingReview: 0,
          absent: 0,
          invalid: 0,
        };
        buckets.set(monthKey, bucket);
      }
      return bucket;
    };

    if (startDate && endDate && startDate <= endDate) {
      let cursorY = startDate.getUTCFullYear();
      let cursorM = startDate.getUTCMonth();
      const endY = endDate.getUTCFullYear();
      const endM = endDate.getUTCMonth();
      let guard = 0;
      while ((cursorY < endY || (cursorY === endY && cursorM <= endM)) && guard < 36) {
        ensureBucket(`${cursorY}-${String(cursorM + 1).padStart(2, '0')}`);
        cursorM += 1;
        if (cursorM > 11) {
          cursorM = 0;
          cursorY += 1;
        }
        guard += 1;
      }
    }

    for (const row of attendances) {
      if (!row.attendanceDate) continue;
      const status = row.attendanceStatus;
      if (status === 'WEEKEND' || status === 'HOLIDAY') continue;

      // Abaikan baris ABSENT pra-generasi untuk tanggal mendatang yang belum terjadi
      if (row.attendanceDate > todayDate && !row.checkInAt && !row.checkOutAt) {
        continue;
      }

      const monthKey = row.attendanceDate.toISOString().slice(0, 7);
      const bucket = ensureBucket(monthKey);

      switch (status) {
        case 'PENDING_REVIEW':
          bucket.pendingReview += 1;
          break;
        case 'INVALID':
          bucket.invalid += 1;
          break;
        case 'ABSENT':
          bucket.absent += 1;
          break;
        case 'LATE':
          bucket.late += 1;
          break;
        case 'COMPLETED':
          if (row.checkInStatus === 'LATE') {
            bucket.late += 1;
          } else {
            bucket.present += 1;
          }
          break;
        case 'PRESENT':
          bucket.present += 1;
          break;
        default:
          continue;
      }

      bucket.total =
        bucket.present + bucket.late + bucket.pendingReview + bucket.absent + bucket.invalid;
    }

    return Array.from(buckets.values()).sort((a, b) => a.month.localeCompare(b.month));
  }

  // ── 19.1 Intern Dashboard ───────────────────────────────────────────

  public async getInternDashboard(userId: string): Promise<InternDashboardResponse> {
    const internProfile = await prisma.internProfile.findUnique({
      where: { userId },
      select: {
        id: true,
        studentNumber: true,
        institution: { select: { name: true } },
        major: { select: { name: true } },
        user: { select: { archivedAt: true } },
      },
    });

    const internship = internProfile
      ? await prisma.internship.findFirst({
          where: { internProfileId: internProfile.id },
          include: {
            department: { select: { id: true, name: true } },
            officeLocation: { select: { id: true, name: true } },
            evaluation: {
              include: {
                supervisor: { select: { fullName: true } },
              },
            },
            supervisorAssignments: {
              include: { supervisor: { select: { fullName: true } } },
              orderBy: [{ isActive: 'desc' }, { assignedAt: 'desc' }],
              take: 1,
            },
            certificate: {
              select: {
                id: true,
                certificateNumber: true,
                generatedAt: true,
                verificationToken: true,
                fileExpiresAt: true,
                fileDeletedAt: true,
                fileId: true,
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        })
      : null;

    const todayDate = this.getTodayDate();
    const isArchived = Boolean(
      internProfile?.user?.archivedAt || internship?.status === 'ARCHIVED',
    );

    // Otomatis aktifkan magang PENDING saat tanggal masuk WIB telah tiba.
    if (
      internship &&
      internship.status === 'PENDING' &&
      internship.actualStartDate &&
      internship.actualStartDate <= todayDate
    ) {
      const autoStarted = await internshipService.startSingleInternshipIfDue(internship.id);
      if (autoStarted) {
        internship.status = 'ACTIVE';
      }
    }

    const canAggregateAttendance = Boolean(
      internship && internship.status !== 'PENDING' && internship.status !== 'ARCHIVED',
    );

    const [todayAttendance, notifications, internshipAttendances] = await Promise.all([
      internship && internship.status !== 'ARCHIVED'
        ? prisma.attendance.findUnique({
            where: {
              internshipId_attendanceDate: {
                internshipId: internship.id,
                attendanceDate: todayDate,
              },
            },
          })
        : Promise.resolve(null),
      prisma.notification.findMany({
        where: {
          OR: [{ isBroadcast: true }, { notificationReads: { some: { userId } } }],
        },
        include: {
          notificationReads: { where: { userId }, select: { readAt: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
      canAggregateAttendance && internship
        ? prisma.attendance.findMany({
            where: { internshipId: internship.id },
            select: {
              attendanceDate: true,
              attendanceStatus: true,
              checkInStatus: true,
              checkInAt: true,
              checkOutAt: true,
            },
            orderBy: { attendanceDate: 'asc' },
          })
        : Promise.resolve([]),
    ]);

    const attendanceChart =
      canAggregateAttendance && internship
        ? this.buildInternAttendanceChart(
            internshipAttendances,
            internship.actualStartDate,
            internship.actualEndDate,
            todayDate,
          )
        : [];

    const parsedSummary = internship
      ? archiveService.parseArchivedAttendanceSummary(
          internship.archivedAttendanceSummary,
          internshipAttendances,
          internship.actualStartDate,
          internship.actualEndDate,
        )
      : null;

    const { durationDays, durationMonths } = archiveService.calculateDurationMetrics(
      internship?.actualStartDate,
      internship?.actualEndDate,
    );
    const mentorName =
      internship?.supervisorAssignments?.[0]?.supervisor?.fullName ??
      internship?.evaluation?.supervisor?.fullName ??
      '-';
    const evalRow = internship?.evaluation ?? null;

    const alumniResume =
      internship && internProfile
        ? {
            studentNumber: internProfile.studentNumber,
            institutionName: internProfile.institution?.name ?? '-',
            majorName: internProfile.major?.name ?? '-',
            mentorName,
            durationDays,
            durationMonths,
            attendanceSummary: parsedSummary,
            evaluation: evalRow
              ? {
                  disciplineScore: Number(evalRow.disciplineScore),
                  responsibilityScore: Number(evalRow.responsibilityScore),
                  teamworkScore: Number(evalRow.teamworkScore),
                  communicationScore: Number(evalRow.communicationScore),
                  technicalScore: Number(evalRow.technicalScore),
                  initiativeScore: Number(evalRow.initiativeScore),
                  finalScore: Number(evalRow.finalScore),
                  grade: evalRow.grade ?? null,
                  gradePredicate: evaluationService.getGradePredicate(evalRow.grade),
                  comments: evalRow.comments ?? null,
                }
              : null,
          }
        : null;

    return {
      isArchived,
      internship: internship
        ? {
            id: internship.id,
            status: internship.status,
            actualStartDate: internship.actualStartDate,
            actualEndDate: internship.actualEndDate,
            archivedAt: internship.archivedAt ?? null,
            archiveTrigger: internship.archiveTrigger ?? null,
            archivedAttendanceSummary: parsedSummary,
            department: internship.department ?? null,
            officeLocation: internship.officeLocation ?? null,
          }
        : null,
      alumniResume,
      todayAttendance: todayAttendance
        ? {
            id: todayAttendance.id,
            attendanceDate: todayAttendance.attendanceDate,
            checkInAt: todayAttendance.checkInAt,
            checkOutAt: todayAttendance.checkOutAt,
            checkInStatus: todayAttendance.checkInStatus,
            checkOutStatus: todayAttendance.checkOutStatus,
            attendanceStatus: todayAttendance.attendanceStatus,
          }
        : null,
      notifications: notifications.map((n: (typeof notifications)[number]) => ({
        id: n.id,
        title: n.title,
        message: n.message,
        createdAt: n.createdAt,
        readAt: n.notificationReads?.[0]?.readAt ?? null,
      })),
      certificate: internship?.certificate
        ? {
            id: internship.certificate.id,
            certificateNumber: internship.certificate.certificateNumber,
            generatedAt: internship.certificate.generatedAt,
            verificationToken: internship.certificate.verificationToken,
            fileExpiresAt: internship.certificate.fileExpiresAt,
            fileDeletedAt: internship.certificate.fileDeletedAt,
            hasActiveFile: Boolean(
              internship.certificate.fileId &&
                !internship.certificate.fileDeletedAt &&
                (!internship.certificate.fileExpiresAt ||
                  internship.certificate.fileExpiresAt.getTime() > Date.now()),
            ),
          }
        : null,
      attendanceChart,
    };
  }

  // ── 19.2 HR Dashboard ───────────────────────────────────────────────

  public async getHrDashboard(): Promise<HrDashboardResponse> {
    const todayDate = this.getTodayDate();

    const [
      pendingApplications,
      activeInternships,
      archivedInternships,
      finishedInstitutions,
      attendanceToday,
      certificatesGenerated,
      totalSupervisors,
    ] = await Promise.all([
      prisma.internshipApplication.count({
        where: { status: { in: ['SUBMITTED', 'UNDER_REVIEW'] } },
      }),
      prisma.internship.count({ where: { status: 'ACTIVE' } }),
      prisma.internship.count({ where: { status: 'ARCHIVED' } }),
      prisma.internProfile.findMany({
        where: {
          internships: {
            some: { status: { in: ['COMPLETED', 'CERTIFICATE_GENERATED', 'ARCHIVED'] } },
          },
        },
        distinct: ['institutionId'],
        select: { institutionId: true },
      }),
      prisma.attendance.count({
        where: { attendanceDate: todayDate, checkInAt: { not: null } },
      }),
      prisma.certificate.count(),
      prisma.user.count({
        where: {
          deletedAt: null,
          userRoles: { some: { role: { code: { equals: 'supervisor', mode: 'insensitive' } } } },
        },
      }),
    ]);

    return {
      pendingApplications,
      activeInternships,
      archivedInternships,
      uniqueAlumniInstitutions: finishedInstitutions.length,
      attendanceToday,
      certificatesGenerated,
      totalSupervisors,
    };
  }

  // ── 19.3 Supervisor Dashboard ───────────────────────────────────────

  public async getSupervisorDashboard(userId: string): Promise<SupervisorDashboardData> {
    const assignments = await prisma.supervisorAssignment.findMany({
      where: { supervisorId: userId, isActive: true },
      select: { internshipId: true },
    });

    const internshipIds = assignments
      .map((a) => a.internshipId)
      .filter((id): id is string => Boolean(id));

    const departmentParticipants = internshipIds.length;

    const todayDate = this.getTodayDate();

    const todayAttendances = internshipIds.length
      ? await prisma.attendance.findMany({
          where: {
            internshipId: { in: internshipIds },
            attendanceDate: todayDate,
          },
          select: { attendanceStatus: true, checkInAt: true },
        })
      : [];

    const present = todayAttendances.filter(
      (a) =>
        a.attendanceStatus === 'PRESENT' ||
        a.attendanceStatus === 'LATE' ||
        a.attendanceStatus === 'COMPLETED',
    ).length;
    const invalidAttendance = todayAttendances.filter(
      (a) => a.attendanceStatus === 'INVALID',
    ).length;
    const checkedInCount = todayAttendances.filter((a) => a.checkInAt !== null).length;
    const notCheckedIn = Math.max(departmentParticipants - checkedInCount, 0);

    return {
      departmentParticipants,
      notCheckedIn,
      present,
      invalidAttendance,
    };
  }

  // ── 19.3a Supervisor Attendance Trend (7/30 hari) ───────────────────

  public async getSupervisorAttendanceTrend(
    userId: string,
    days: number,
  ): Promise<SupervisorAttendanceTrendPoint[]> {
    const assignments = await prisma.supervisorAssignment.findMany({
      where: { supervisorId: userId, isActive: true },
      select: { internshipId: true },
    });
    const internshipIds = assignments
      .map((a) => a.internshipId)
      .filter((id): id is string => Boolean(id));
    const totalInterns = internshipIds.length;

    const labels = this.buildDayLabels(days);
    const start = new Date(`${labels[0]}T00:00:00.000Z`);
    const end = new Date(`${labels[labels.length - 1]}T23:59:59.999Z`);

    const attendances = internshipIds.length
      ? await prisma.attendance.findMany({
          where: {
            internshipId: { in: internshipIds },
            attendanceDate: { gte: start, lte: end },
          },
          select: { attendanceDate: true, attendanceStatus: true },
        })
      : [];

    const hadirPerDay: Record<string, number> = {};
    for (const label of labels) hadirPerDay[label] = 0;
    for (const a of attendances) {
      const day = this.dayLabelOf(a.attendanceDate);
      if (!(day in hadirPerDay)) continue;
      if (
        a.attendanceStatus === 'PRESENT' ||
        a.attendanceStatus === 'LATE' ||
        a.attendanceStatus === 'COMPLETED'
      ) {
        hadirPerDay[day] += 1;
      }
    }

    return labels.map((label) => ({
      date: label,
      hadir: hadirPerDay[label],
      tidakHadir: Math.max(totalInterns - hadirPerDay[label], 0),
    }));
  }

  // ── Receptionist Dashboard ─────────────────────────────────────────

  public async getReceptionistDashboard(userId?: string): Promise<ReceptionistDashboardData> {
    const todayDate = this.getTodayDate();

    let officeId: string | null = null;
    if (userId) {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { officeId: true },
      });
      officeId = user?.officeId ?? null;
    }

    const internshipWhere: Record<string, unknown> = { status: 'ACTIVE' };
    if (officeId) {
      internshipWhere.officeLocationId = officeId;
    }

    const activeInternships = await prisma.internship.findMany({
      where: internshipWhere,
      select: {
        id: true,
        departmentId: true,
        department: { select: { name: true } },
      },
    });
    const internshipIds = activeInternships.map((i) => i.id);
    const activeInternsCount = activeInternships.length;

    const [todayAttendances, recentAttendancesRaw] = await Promise.all([
      internshipIds.length
        ? prisma.attendance.findMany({
            where: { internshipId: { in: internshipIds }, attendanceDate: todayDate },
            select: { internshipId: true, attendanceStatus: true },
          })
        : Promise.resolve([]),
      internshipIds.length
        ? prisma.attendance.findMany({
            where: { internshipId: { in: internshipIds }, attendanceDate: todayDate },
            include: {
              internship: {
                include: {
                  internProfile: {
                    include: {
                      user: { select: { fullName: true, email: true } },
                    },
                  },
                  department: { select: { name: true } },
                  officeLocation: { select: { name: true } },
                },
              },
            },
            orderBy: { checkInAt: 'desc' },
            take: 20,
          })
        : Promise.resolve([]),
    ]);

    const presentInternshipIds = new Set(
      todayAttendances
        .filter(
          (a) =>
            a.attendanceStatus === 'PRESENT' ||
            a.attendanceStatus === 'LATE' ||
            a.attendanceStatus === 'COMPLETED',
        )
        .map((a) => a.internshipId),
    );
    const presentTodayCount = presentInternshipIds.size;
    const pendingCheckInCount = Math.max(activeInternsCount - presentTodayCount, 0);

    // Ringkasan hadir/tidak hadir per departemen.
    const deptMap = new Map<string, { department: string; total: number; hadir: number }>();
    for (const intern of activeInternships) {
      const name = intern.department?.name ?? 'Tanpa Departemen';
      const entry = deptMap.get(name) ?? { department: name, total: 0, hadir: 0 };
      entry.total += 1;
      if (presentInternshipIds.has(intern.id)) entry.hadir += 1;
      deptMap.set(name, entry);
    }
    const departmentAttendance = Array.from(deptMap.values())
      .map((entry) => ({
        department: entry.department,
        hadir: entry.hadir,
        tidakHadir: Math.max(entry.total - entry.hadir, 0),
      }))
      .sort((a, b) => b.hadir - a.hadir || a.department.localeCompare(b.department));

    const recentAttendances = recentAttendancesRaw.map((a) => ({
      id: a.id,
      internName: a.internship?.internProfile?.user?.fullName ?? 'Peserta Magang',
      internEmail: a.internship?.internProfile?.user?.email ?? '',
      departmentName: a.internship?.department?.name ?? null,
      officeName: a.internship?.officeLocation?.name ?? null,
      checkInAt: a.checkInAt,
      checkInStatus: a.checkInStatus,
      checkInMethod: a.checkInMethod ?? null,
      attendanceStatus: a.attendanceStatus,
    }));

    return {
      activeInternsCount,
      presentTodayCount,
      pendingCheckInCount,
      departmentAttendance,
      recentAttendances,
    };
  }

  // ── 19.4 Dashboard Statistics ───────────────────────────────────────

  public async getStatistics(): Promise<DashboardStatistics> {
    const todayDate = this.getTodayDate();

    const [
      totalUsers,
      totalInterns,
      totalDepartments,
      totalOffices,
      totalApplications,
      approvedApplications,
      pendingApplications,
      activeInternships,
      completedInternships,
      totalSupervisors,
      totalAttendance,
      attendanceToday,
      certificatesGenerated,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.internProfile.count(),
      prisma.department.count(),
      prisma.officeLocation.count(),
      prisma.internshipApplication.count(),
      prisma.internshipApplication.count({ where: { status: 'APPROVED' } }),
      prisma.internshipApplication.count({
        where: { status: { in: ['SUBMITTED', 'UNDER_REVIEW'] } },
      }),
      prisma.internship.count({ where: { status: 'ACTIVE' } }),
      prisma.internship.count({ where: { status: 'COMPLETED' } }),
      prisma.user.count({
        where: {
          deletedAt: null,
          userRoles: { some: { role: { code: { equals: 'supervisor', mode: 'insensitive' } } } },
        },
      }),
      prisma.attendance.count(),
      prisma.attendance.count({
        where: { attendanceDate: todayDate, checkInAt: { not: null } },
      }),
      prisma.certificate.count(),
    ]);

    return {
      totalUsers,
      totalInterns,
      totalDepartments,
      totalOffices,
      totalApplications,
      approvedApplications,
      pendingApplications,
      activeInternships,
      completedInternships,
      totalSupervisors,
      totalAttendance,
      attendanceToday,
      certificatesGenerated,
    };
  }

  // ── 19.5 Dashboard Chart ────────────────────────────────────────────

  public async getCharts(): Promise<ChartsResponse> {
    const months = 6;
    const { labels, startDateStr, endDateStr, startUtc, endUtc } = buildWibMonthWindow(months);

    const [attendanceAgg, startedAgg, completedAgg, grouped] = await Promise.all([
      prisma.$queryRaw<Array<{ month: string; present: number; late: number; invalid: number }>>`
        SELECT
          TO_CHAR(attendance_date, 'YYYY-MM') AS month,
          COUNT(*) FILTER (WHERE attendance_status IN ('PRESENT', 'COMPLETED'))::int AS present,
          COUNT(*) FILTER (WHERE attendance_status = 'LATE')::int AS late,
          COUNT(*) FILTER (WHERE attendance_status = 'INVALID')::int AS invalid
        FROM attendances
        WHERE attendance_date >= ${startDateStr}::date
          AND attendance_date <= ${endDateStr}::date
        GROUP BY 1
      `,
      prisma.$queryRaw<Array<{ month: string; started: number }>>`
        SELECT
          TO_CHAR(actual_start_date, 'YYYY-MM') AS month,
          COUNT(*)::int AS started
        FROM internships
        WHERE actual_start_date >= ${startDateStr}::date
          AND actual_start_date <= ${endDateStr}::date
        GROUP BY 1
      `,
      prisma.$queryRaw<Array<{ month: string; completed: number }>>`
        SELECT
          TO_CHAR(completed_at + INTERVAL '7 hours', 'YYYY-MM') AS month,
          COUNT(*)::int AS completed
        FROM internships
        WHERE completed_at >= ${startUtc}
          AND completed_at <= ${endUtc}
        GROUP BY 1
      `,
      prisma.internship.groupBy({
        by: ['departmentId'],
        where: { departmentId: { not: null } },
        _count: { _all: true },
      }),
    ]);

    // Attendance Trend
    const attendanceBuckets: Record<
      string,
      { month: string; present: number; late: number; invalid: number }
    > = {};
    for (const label of labels) {
      attendanceBuckets[label] = {
        month: label,
        present: 0,
        late: 0,
        invalid: 0,
      };
    }
    for (const row of attendanceAgg) {
      const bucket = attendanceBuckets[row.month];
      if (!bucket) continue;
      bucket.present = Number(row.present ?? 0);
      bucket.late = Number(row.late ?? 0);
      bucket.invalid = Number(row.invalid ?? 0);
    }
    const attendanceTrend = labels.map((label) => attendanceBuckets[label]);

    // Internship Trend
    const internshipBuckets: Record<string, { month: string; started: number; completed: number }> =
      {};
    for (const label of labels) {
      internshipBuckets[label] = { month: label, started: 0, completed: 0 };
    }
    for (const row of startedAgg) {
      const bucket = internshipBuckets[row.month];
      if (bucket) bucket.started = Number(row.started ?? 0);
    }
    for (const row of completedAgg) {
      const bucket = internshipBuckets[row.month];
      if (bucket) bucket.completed = Number(row.completed ?? 0);
    }
    const internshipTrend = labels.map((label) => internshipBuckets[label]);

    // Department Distribution
    const departmentIds = grouped
      .map((g) => g.departmentId)
      .filter((id): id is string => Boolean(id));
    const departments = departmentIds.length
      ? await prisma.department.findMany({
          where: { id: { in: departmentIds } },
          select: { id: true, name: true },
        })
      : [];
    const nameMap = new Map(departments.map((d) => [d.id, d.name ?? '-']));
    const departmentDistribution = grouped
      .map((g) => ({
        department: nameMap.get(g.departmentId ?? '') ?? '-',
        internCount: g._count._all,
      }))
      .sort((a, b) => b.internCount - a.internCount);

    return { attendanceTrend, internshipTrend, departmentDistribution };
  }

  // ── 19.6 Recent Activities ──────────────────────────────────────────

  public async getRecentActivities(query: RecentActivityQuery) {
    const page = query.page && query.page > 0 ? query.page : 1;
    const limit = query.limit && query.limit > 0 ? Math.min(query.limit, 100) : 20;

    const [total, activities] = await Promise.all([
      prisma.activityLog.count(),
      prisma.activityLog.findMany({
        include: {
          user: { select: { id: true, fullName: true, email: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    const data: RecentActivityResponse[] = activities.map((a: (typeof activities)[number]) => ({
      id: a.id,
      user: a.user ?? null,
      activity: a.activity,
      description: a.description,
      createdAt: a.createdAt,
    }));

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
}

export default new DashboardService();
