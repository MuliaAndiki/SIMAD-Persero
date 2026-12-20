import { afterEach, describe, expect, it } from 'bun:test';
import ExcelJS from 'exceljs';
import prisma from '../../prisma/client';
import app from '../app';
import reportingService from '../services/reporting.service';
import { signAccessToken } from '../utils/auth.util';

describe('HR Reports & Archive Filtered Excel Export', () => {
  const originalInternship = prisma.internship;
  const originalCertificate = prisma.certificate;
  const originalAttendance = prisma.attendance;
  const originalUser = prisma.user;

  afterEach(() => {
    (prisma as unknown as { internship: typeof prisma.internship }).internship = originalInternship;
    (prisma as unknown as { certificate: typeof prisma.certificate }).certificate =
      originalCertificate;
    (prisma as unknown as { attendance: typeof prisma.attendance }).attendance = originalAttendance;
    (prisma as unknown as { user: typeof prisma.user }).user = originalUser;
  });

  it('filters internship report and exports workbook with Keterangan Ekspor sheet', async () => {
    let capturedWhere: Record<string, unknown> | undefined;
    (prisma as unknown as { internship: unknown }).internship = {
      findMany: async (args: { where?: Record<string, unknown> }) => {
        capturedWhere = args?.where;
        return [
          {
            actualStartDate: new Date('2026-07-01T00:00:00.000Z'),
            actualEndDate: new Date('2026-09-01T00:00:00.000Z'),
            status: 'ARCHIVED',
            internProfile: {
              studentNumber: '220810701001',
              user: { fullName: 'Maya Kartika', email: 'maya@demo.local' },
              institution: { name: 'SMKN 1 Banda Aceh' },
              major: { name: 'Rekayasa Perangkat Lunak' },
            },
            department: { name: 'Teknologi Informasi' },
            officeLocation: { name: 'PLN UID Aceh' },
            supervisorAssignments: [{ supervisor: { fullName: 'Rizky Mentor' } }],
          },
        ];
      },
    };

    const rows = await reportingService.getInternshipReport({
      status: 'ARCHIVED',
      officeLocationId: 'office-1',
      search: 'Maya',
    });
    expect(capturedWhere?.status).toBe('ARCHIVED');
    expect(capturedWhere?.officeLocationId).toBe('office-1');
    expect(Array.isArray(capturedWhere?.OR)).toBe(true);
    expect(rows.length).toBe(1);
    expect(rows[0].intern).toBe('Maya Kartika');
    expect(rows[0].status).toBe('ARCHIVED');

    const buffer = await reportingService.exportInternshipReportWorkbook({
      status: 'ARCHIVED',
      search: 'Maya',
    });
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer as unknown as Parameters<ExcelJS.Workbook['xlsx']['load']>[0]);
    const mainSheet = wb.getWorksheet('Laporan Peserta Magang');
    const metaSheet = wb.getWorksheet('Keterangan Ekspor');
    expect(mainSheet).toBeDefined();
    expect(metaSheet).toBeDefined();
    expect(mainSheet?.rowCount).toBe(2);
    expect(mainSheet?.getRow(2).getCell(1).value).toBe('Maya Kartika');
    expect(metaSheet?.getCell('B4').value).toBe('ARCHIVED');
  });

  it('filters certificate report by retention state & internshipStatus and exports filtered Excel', async () => {
    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;
    (prisma as unknown as { certificate: unknown }).certificate = {
      findMany: async () => [
        {
          id: 'c-active',
          certificateNumber: 'SIMAD/PLN/2026/0010',
          verificationToken: 'SIMAD-ACTIVE-10',
          generatedAt: new Date(now - 2 * dayMs),
          fileExpiresAt: new Date(now + 13 * dayMs),
          fileDeletedAt: null,
          generatedBy: { fullName: 'Admin SIMAD' },
          internship: {
            status: 'CERTIFICATE_GENERATED',
            department: { name: 'Perencanaan' },
            officeLocation: { name: 'PLN UID Aceh' },
            internProfile: { user: { fullName: 'Bagas Setiawan', email: 'bagas@demo.local' } },
          },
        },
        {
          id: 'c-expired',
          certificateNumber: 'SIMAD/PLN/2026/0001',
          verificationToken: 'SIMAD-ARCH-01',
          generatedAt: new Date(now - 40 * dayMs),
          fileExpiresAt: new Date(now - 25 * dayMs),
          fileDeletedAt: new Date(now - 25 * dayMs),
          generatedBy: { fullName: 'Admin SIMAD' },
          internship: {
            status: 'ARCHIVED',
            department: { name: 'Teknologi Informasi' },
            officeLocation: { name: 'PLN UID Aceh' },
            internProfile: { user: { fullName: 'Maya Kartika', email: 'maya@demo.local' } },
          },
        },
      ],
    };

    (prisma as unknown as { user: unknown }).user = {
      findUnique: async () => ({
        id: 'hr-1',
        email: 'hr@simad.local',
        isActive: true,
        deletedAt: null,
        archivedAt: null,
        tokenVersion: 0,
        userRoles: [{ role: { code: 'hr_admin' } }],
      }),
    };

    const expiredRows = await reportingService.getCertificateReport({ retentionStatus: 'EXPIRED' });
    expect(expiredRows.length).toBe(1);
    expect(expiredRows[0].certificateNumber).toBe('SIMAD/PLN/2026/0001');
    expect(expiredRows[0].internshipStatus).toBe('ARCHIVED');

    const token = await signAccessToken({
      id: 'hr-1',
      email: 'hr@simad.local',
      fullName: 'HR Admin',
    });
    const req = new Request(
      'http://localhost/api/v1/reports/certificates/export?retentionStatus=EXPIRED',
      {
        headers: {
          Authorization: `Bearer ${token}`,
          'x-internal-api-key': process.env.INTERNAL_API_SECRET || '',
        },
      },
    );
    const res = await app.handle(req);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-disposition')).toContain('SIMAD-Laporan-Sertifikat-EXPIRED');

    // Verify dynamic filename for archive-only export
    (prisma as unknown as { internship: unknown }).internship = {
      count: async () => 0,
      findMany: async () => [],
    };
    const archiveReq = new Request(
      'http://localhost/api/v1/archives/alumni/export?status=ARCHIVED',
      {
        headers: {
          Authorization: `Bearer ${token}`,
          'x-internal-api-key': process.env.INTERNAL_API_SECRET || '',
        },
      },
    );
    const archiveRes = await app.handle(archiveReq);
    expect(archiveRes.status).toBe(200);
    expect(archiveRes.headers.get('content-disposition')).toContain('SIMAD-Arsip-Alumni-Diarsipkan');
  });
});
