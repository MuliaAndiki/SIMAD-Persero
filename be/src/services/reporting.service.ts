import type {
  AttendanceReportRow,
  CertificateReportRow,
  DashboardReportData,
  InternshipReportRow,
  ReportingQuery,
} from '@/types/reporting.types';
import { getWibMonthRange, getWibTodayDate } from '@/utils/date.util';
import prisma from '../../prisma/client';

/**
 * Service layer modul Reporting.
 * Hanya dapat diakses HR (BR-REPORT-001).
 * Sumber aturan: docs/07-api-specification.md §26, docs/04-business-rules.md §28.
 */
class ReportingService {
  /**
   * 26.1 Attendance Report.
   * Filter: departmentId, month, year (BR-REPORT-003).
   * format=xlsx dikembalikan sebagai JSON — generasi .xlsx adalah future
   * enhancement (konsisten dengan AttendanceService.exportAttendance).
   */
  public async getAttendanceReport(query: ReportingQuery): Promise<{
    data: AttendanceReportRow[];
    meta: { page: number; limit: number; total: number; totalPages: number };
  }> {
    const where: Record<string, unknown> = {};

    const internshipWhere: Record<string, unknown> = {};
    if (query.internshipId) {
      internshipWhere.id = query.internshipId;
    }
    if (query.departmentId) {
      internshipWhere.departmentId = query.departmentId;
    }
    if (query.officeLocationId) {
      internshipWhere.officeLocationId = query.officeLocationId;
    }
    if (Object.keys(internshipWhere).length > 0) {
      where.internship = internshipWhere;
    }

    if (query.month || query.year) {
      const { start, end } = getWibMonthRange(
        query.year ? Number(query.year) : undefined,
        query.month ? Number(query.month) : undefined,
      );
      where.attendanceDate = { gte: start, lte: end };
    }

    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
    const skip = (page - 1) * limit;

    const [total, data] = await Promise.all([
      prisma.attendance.count({ where }),
      prisma.attendance.findMany({
        where,
        skip,
        take: limit,
        include: {
          internship: {
            include: {
              internProfile: {
                include: {
                  user: { select: { fullName: true, email: true } },
                  institution: { select: { name: true } },
                },
              },
              department: { select: { name: true } },
              officeLocation: { select: { name: true } },
            },
          },
        },
        orderBy: { attendanceDate: 'desc' },
      }),
    ]);

    const items: AttendanceReportRow[] = data.map((a: (typeof data)[number]) => ({
      date: a.attendanceDate,
      intern: a.internship?.internProfile?.user?.fullName ?? '-',
      email: a.internship?.internProfile?.user?.email ?? '-',
      studentNumber: a.internship?.internProfile?.studentNumber ?? '-',
      institution: a.internship?.internProfile?.institution?.name ?? '-',
      department: a.internship?.department?.name ?? '-',
      office: a.internship?.officeLocation?.name ?? '-',
      checkInAt: a.checkInAt,
      checkOutAt: a.checkOutAt,
      checkInStatus: a.checkInStatus,
      checkOutStatus: a.checkOutStatus,
      status: a.attendanceStatus,
      totalWorkMinutes: a.totalWorkMinutes,
    }));

    return {
      data: items,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * 26.2 Internship Report.
   * Daftar peserta magang beserta department, office, dan supervisor aktif.
   */
  public async getInternshipReport(): Promise<InternshipReportRow[]> {
    const data = await prisma.internship.findMany({
      take: 1000,
      include: {
        internProfile: {
          include: {
            user: { select: { fullName: true, email: true } },
            institution: { select: { name: true } },
            major: { select: { name: true } },
          },
        },
        department: { select: { name: true } },
        officeLocation: { select: { name: true } },
        supervisorAssignments: {
          where: { isActive: true },
          include: { supervisor: { select: { fullName: true } } },
          orderBy: { assignedAt: 'desc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return data.map((i: (typeof data)[number]) => ({
      intern: i.internProfile?.user?.fullName ?? '-',
      email: i.internProfile?.user?.email ?? '-',
      studentNumber: i.internProfile?.studentNumber ?? '-',
      institution: i.internProfile?.institution?.name ?? '-',
      major: i.internProfile?.major?.name ?? '-',
      department: i.department?.name ?? '-',
      office: i.officeLocation?.name ?? '-',
      actualStartDate: i.actualStartDate,
      actualEndDate: i.actualEndDate,
      status: i.status,
      supervisor: i.supervisorAssignments?.[0]?.supervisor?.fullName ?? '-',
    }));
  }

  /**
   * 26.3 Certificate Report.
   * Daftar sertifikat yang telah di-generate.
   */
  public async getCertificateReport(): Promise<CertificateReportRow[]> {
    const data = await prisma.certificate.findMany({
      take: 1000,
      include: {
        internship: {
          include: {
            internProfile: {
              include: {
                user: { select: { fullName: true, email: true } },
              },
            },
            department: { select: { name: true } },
          },
        },
        generatedBy: { select: { fullName: true } },
      },
      orderBy: { generatedAt: 'desc' },
    });

    return data.map((c: (typeof data)[number]) => ({
      id: c.id,
      certificateNumber: c.certificateNumber ?? '-',
      verificationToken: c.verificationToken ?? null,
      intern: c.internship?.internProfile?.user?.fullName ?? '-',
      email: c.internship?.internProfile?.user?.email ?? '-',
      department: c.internship?.department?.name ?? '-',
      generatedAt: c.generatedAt,
      fileExpiresAt: c.fileExpiresAt,
      fileDeletedAt: c.fileDeletedAt,
      generatedBy: c.generatedBy?.fullName ?? '-',
    }));
  }

  /**
   * 26.4 Dashboard Report.
   * Ringkasan statistik sistem untuk laporan.
   */
  public async getDashboardReport(): Promise<DashboardReportData> {
    const todayDate = this.getTodayDate();

    const [
      totalDepartments,
      totalOffices,
      totalInterns,
      totalApplications,
      pendingApplications,
      approvedApplications,
      activeInternships,
      completedInternships,
      archivedInternships,
      finishedInstitutions,
      totalSupervisors,
      totalAttendance,
      attendanceToday,
      certificatesGenerated,
    ] = await Promise.all([
      prisma.department.count(),
      prisma.officeLocation.count(),
      prisma.internProfile.count(),
      prisma.internshipApplication.count(),
      prisma.internshipApplication.count({
        where: { status: { in: ['SUBMITTED', 'UNDER_REVIEW'] } },
      }),
      prisma.internshipApplication.count({ where: { status: 'APPROVED' } }),
      prisma.internship.count({ where: { status: 'ACTIVE' } }),
      prisma.internship.count({ where: { status: 'COMPLETED' } }),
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
      totalDepartments,
      totalOffices,
      totalInterns,
      totalApplications,
      pendingApplications,
      approvedApplications,
      activeInternships,
      completedInternships,
      archivedInternships,
      uniqueAlumniInstitutions: finishedInstitutions.length,
      totalSupervisors,
      totalAttendance,
      attendanceToday,
      certificatesGenerated,
    };
  }

  /** Tanggal hari ini dalam zona WIB (UTC+7). */
  private getTodayDate(): Date {
    return getWibTodayDate();
  }
}

export default new ReportingService();
