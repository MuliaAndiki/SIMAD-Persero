import type {
  AttendanceReportRow,
  CertificateReportQuery,
  CertificateReportRow,
  DashboardReportData,
  InternshipReportQuery,
  InternshipReportRow,
  ReportingQuery,
} from '@/types/reporting.types';
import { getWibMonthRange, getWibTodayDate } from '@/utils/date.util';
import { appendFilterSummarySheet, styleExcelHeaderRow } from '@/utils/excel-export.util';
import type { Prisma } from '@prisma/client';
import ExcelJS from 'exceljs';
import prisma from '../../prisma/client';

const DAY_MS = 24 * 60 * 60 * 1000;
const CERTIFICATE_RETENTION_DAYS = 15;
const CERTIFICATE_REMINDER_WINDOW_DAYS = 3;

function formatDateIdShort(value?: Date | string | null): string {
  if (!value) return '-';
  const parsed = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(parsed.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(parsed);
}

function resolveCertificateRetentionState(row: {
  fileDeletedAt: Date | null;
  fileExpiresAt: Date | null;
  generatedAt: Date | null;
}): 'ACTIVE' | 'WARNING' | 'EXPIRED' {
  const nowMs = Date.now();
  const expiresAt =
    row.fileExpiresAt ??
    (row.generatedAt
      ? new Date(row.generatedAt.getTime() + CERTIFICATE_RETENTION_DAYS * DAY_MS)
      : null);

  if (row.fileDeletedAt || (expiresAt && expiresAt.getTime() <= nowMs)) {
    return 'EXPIRED';
  }
  if (expiresAt && expiresAt.getTime() - nowMs <= CERTIFICATE_REMINDER_WINDOW_DAYS * DAY_MS) {
    return 'WARNING';
  }
  return 'ACTIVE';
}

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
      checkInMethod: a.checkInMethod ?? null,
      checkOutMethod: a.checkOutMethod ?? null,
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
   * Mendukung filter status (ACTIVE, PENDING, COMPLETED, CERTIFICATE_GENERATED, ARCHIVED),
   * officeLocationId, departmentId, dan kata kunci pencarian.
   */
  public async getInternshipReport(
    query: InternshipReportQuery = {},
  ): Promise<InternshipReportRow[]> {
    const where: Prisma.InternshipWhereInput = {};
    const status = query.status?.trim().toUpperCase();
    if (status && status !== 'ALL') {
      where.status = status;
    }
    if (query.officeLocationId) {
      where.officeLocationId = query.officeLocationId;
    }
    if (query.departmentId) {
      where.departmentId = query.departmentId;
    }

    const kw = query.search?.trim();
    if (kw) {
      where.OR = [
        { internProfile: { is: { studentNumber: { contains: kw, mode: 'insensitive' } } } },
        { internProfile: { is: { user: { is: { fullName: { contains: kw, mode: 'insensitive' } } } } } },
        { internProfile: { is: { user: { is: { email: { contains: kw, mode: 'insensitive' } } } } } },
        { internProfile: { is: { institution: { is: { name: { contains: kw, mode: 'insensitive' } } } } } },
        { internProfile: { is: { major: { is: { name: { contains: kw, mode: 'insensitive' } } } } } },
        { department: { is: { name: { contains: kw, mode: 'insensitive' } } } },
        { officeLocation: { is: { name: { contains: kw, mode: 'insensitive' } } } },
        {
          supervisorAssignments: {
            some: { isActive: true, supervisor: { fullName: { contains: kw, mode: 'insensitive' } } },
          },
        },
      ];
    }

    const data = await prisma.internship.findMany({
      where,
      take: 2000,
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

  /** Ekspor Excel (.xlsx) Laporan Peserta Magang sesuai filter aktif. */
  public async exportInternshipReportWorkbook(query: InternshipReportQuery = {}): Promise<Buffer> {
    const rows = await this.getInternshipReport(query);
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'SIMAD PT PLN (Persero)';
    workbook.created = new Date();

    const sheet = workbook.addWorksheet('Laporan Peserta Magang');
    sheet.columns = [
      { header: 'Nama Peserta', key: 'intern', width: 26 },
      { header: 'Email', key: 'email', width: 28 },
      { header: 'NIM / NISN', key: 'studentNumber', width: 18 },
      { header: 'Instansi Asal', key: 'institution', width: 32 },
      { header: 'Program Studi / Jurusan', key: 'major', width: 24 },
      { header: 'Kantor PLN', key: 'office', width: 24 },
      { header: 'Departemen / Bidang', key: 'department', width: 24 },
      { header: 'Mentor Pembimbing', key: 'supervisor', width: 24 },
      { header: 'Tanggal Mulai', key: 'startDate', width: 15 },
      { header: 'Tanggal Selesai', key: 'endDate', width: 15 },
      { header: 'Status Magang', key: 'status', width: 22 },
    ];
    styleExcelHeaderRow(sheet);

    for (const r of rows) {
      sheet.addRow({
        intern: r.intern,
        email: r.email,
        studentNumber: r.studentNumber,
        institution: r.institution,
        major: r.major,
        office: r.office,
        department: r.department,
        supervisor: r.supervisor,
        startDate: formatDateIdShort(r.actualStartDate),
        endDate: formatDateIdShort(r.actualEndDate),
        status: r.status ?? '-',
      });
    }

    appendFilterSummarySheet(workbook, 'Laporan Peserta Magang', [
      ['Status Magang', query.status && query.status !== 'ALL' ? query.status : 'Semua Status'],
      ['Kantor PLN', query.officeLocationId || 'Semua Kantor'],
      ['Departemen', query.departmentId || 'Semua Departemen'],
      ['Kata Kunci', query.search?.trim() || '-'],
      ['Total Baris Diekspor', String(rows.length)],
    ]);

    const buffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(buffer);
  }

  /**
   * 26.3 Certificate Report.
   * Daftar sertifikat terbit dengan filter departemen, kantor, status magang/arsip, & retensi R2.
   */
  public async getCertificateReport(
    query: CertificateReportQuery = {},
  ): Promise<CertificateReportRow[]> {
    const internshipWhere: Prisma.InternshipWhereInput = {};
    if (query.departmentId) {
      internshipWhere.departmentId = query.departmentId;
    }
    if (query.officeLocationId) {
      internshipWhere.officeLocationId = query.officeLocationId;
    }
    const internshipStatus = query.internshipStatus?.trim().toUpperCase();
    if (internshipStatus && internshipStatus !== 'ALL') {
      internshipWhere.status = internshipStatus;
    }

    const where: Prisma.CertificateWhereInput = {};
    if (Object.keys(internshipWhere).length > 0) {
      where.internship = { is: internshipWhere };
    }

    const kw = query.search?.trim();
    if (kw) {
      where.OR = [
        { certificateNumber: { contains: kw, mode: 'insensitive' } },
        { verificationToken: { contains: kw, mode: 'insensitive' } },
        {
          internship: {
            is: {
              internProfile: {
                is: { user: { is: { fullName: { contains: kw, mode: 'insensitive' } } } },
              },
            },
          },
        },
        {
          internship: {
            is: {
              internProfile: {
                is: { user: { is: { email: { contains: kw, mode: 'insensitive' } } } },
              },
            },
          },
        },
        {
          internship: {
            is: { department: { is: { name: { contains: kw, mode: 'insensitive' } } } },
          },
        },
      ];
    }

    const data = await prisma.certificate.findMany({
      where,
      take: 2000,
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
        generatedBy: { select: { fullName: true } },
      },
      orderBy: { generatedAt: 'desc' },
    });

    const mapped = data.map((c: (typeof data)[number]) => ({
      id: c.id,
      certificateNumber: c.certificateNumber ?? '-',
      verificationToken: c.verificationToken ?? null,
      intern: c.internship?.internProfile?.user?.fullName ?? '-',
      email: c.internship?.internProfile?.user?.email ?? '-',
      department: c.internship?.department?.name ?? '-',
      office: c.internship?.officeLocation?.name ?? '-',
      internshipStatus: c.internship?.status ?? null,
      generatedAt: c.generatedAt,
      fileExpiresAt: c.fileExpiresAt,
      fileDeletedAt: c.fileDeletedAt,
      generatedBy: c.generatedBy?.fullName ?? '-',
    }));

    if (query.retentionStatus && query.retentionStatus !== 'ALL') {
      return mapped.filter(
        (row) => resolveCertificateRetentionState(row) === query.retentionStatus,
      );
    }

    return mapped;
  }

  /** Ekspor Excel (.xlsx) Laporan Sertifikat sesuai filter aktif. */
  public async exportCertificateReportWorkbook(
    query: CertificateReportQuery = {},
  ): Promise<Buffer> {
    const rows = await this.getCertificateReport(query);
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'SIMAD PT PLN (Persero)';
    workbook.created = new Date();

    const sheet = workbook.addWorksheet('Laporan Sertifikat');
    sheet.columns = [
      { header: 'Nomor Sertifikat', key: 'certificateNumber', width: 26 },
      { header: 'Kode QR Verifikasi', key: 'verificationToken', width: 24 },
      { header: 'Nama Peserta', key: 'intern', width: 26 },
      { header: 'Email', key: 'email', width: 28 },
      { header: 'Kantor PLN', key: 'office', width: 24 },
      { header: 'Departemen', key: 'department', width: 24 },
      { header: 'Status Magang', key: 'internshipStatus', width: 20 },
      { header: 'Tanggal Terbit', key: 'generatedAt', width: 16 },
      { header: 'Status Retensi R2', key: 'retentionState', width: 22 },
      { header: 'Batas Simpan PDF R2', key: 'fileExpiresAt', width: 18 },
      { header: 'Diterbitkan Oleh', key: 'generatedBy', width: 22 },
    ];
    styleExcelHeaderRow(sheet);

    const retentionLabels: Record<'ACTIVE' | 'WARNING' | 'EXPIRED', string> = {
      ACTIVE: 'Aktif di R2',
      WARNING: 'Segera Kedaluwarsa (<=3 Hari)',
      EXPIRED: 'PDF R2 Terkunci (>15 Hari)',
    };

    for (const r of rows) {
      const ret = resolveCertificateRetentionState(r);
      sheet.addRow({
        certificateNumber: r.certificateNumber,
        verificationToken: r.verificationToken ?? '-',
        intern: r.intern,
        email: r.email,
        office: r.office,
        department: r.department,
        internshipStatus: r.internshipStatus ?? '-',
        generatedAt: formatDateIdShort(r.generatedAt),
        retentionState: retentionLabels[ret],
        fileExpiresAt: formatDateIdShort(r.fileExpiresAt),
        generatedBy: r.generatedBy,
      });
    }

    appendFilterSummarySheet(workbook, 'Laporan Sertifikat & Retensi R2', [
      [
        'Status Retensi R2',
        query.retentionStatus && query.retentionStatus !== 'ALL'
          ? query.retentionStatus
          : 'Semua Retensi',
      ],
      [
        'Status Magang',
        query.internshipStatus && query.internshipStatus !== 'ALL'
          ? query.internshipStatus
          : 'Semua Status',
      ],
      ['Kantor PLN', query.officeLocationId || 'Semua Kantor'],
      ['Departemen', query.departmentId || 'Semua Departemen'],
      ['Kata Kunci', query.search?.trim() || '-'],
      ['Total Baris Diekspor', String(rows.length)],
    ]);

    const buffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(buffer);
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
