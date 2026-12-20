import { describe, expect, it } from 'bun:test';
import { CertificateRetentionCountdown } from '@/components/organisms/certificate/CertificateRetentionCountdown';
import { AttendanceReportTable } from '@/components/organisms/reporting/AttendanceReportTable';
import { CertificatesReportTable } from '@/components/organisms/reporting/CertificatesReportTable';
import { InternshipsReportTable } from '@/components/organisms/reporting/InternshipsReportTable';
import { StatusBadge } from '@/components/organisms/table/StatusBadge';
import { renderToStaticMarkup } from 'react-dom/server';

const FORBIDDEN_PASTEL_CLASSES = [
  'bg-emerald-50',
  'bg-rose-50',
  'bg-amber-50',
  'bg-slate-50',
  'bg-sky-50',
  'bg-[#0ba1b9]',
];

describe('Reports, Certificate Retention & StatusBadge Dark-Mode Safety + Real Filters', () => {
  it('renders CertificateRetentionCountdown compact and banner variants without light-only pastel backgrounds', () => {
    const activeExpiry = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString();
    const warningExpiry = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();

    const compactActiveHtml = renderToStaticMarkup(
      <CertificateRetentionCountdown
        variant="compact"
        hasActiveFile
        fileExpiresAt={activeExpiry}
      />,
    );
    const compactWarningHtml = renderToStaticMarkup(
      <CertificateRetentionCountdown
        variant="compact"
        hasActiveFile
        fileExpiresAt={warningExpiry}
      />,
    );
    const compactLockedHtml = renderToStaticMarkup(
      <CertificateRetentionCountdown variant="compact" hasActiveFile={false} />,
    );
    const bannerActiveHtml = renderToStaticMarkup(
      <CertificateRetentionCountdown
        variant="banner"
        hasActiveFile
        fileExpiresAt={activeExpiry}
        generatedAt="2026-12-10T00:00:00.000Z"
      />,
    );
    const bannerLockedHtml = renderToStaticMarkup(
      <CertificateRetentionCountdown
        variant="banner"
        hasActiveFile={false}
        fileDeletedAt="2026-12-26T00:00:00.000Z"
      />,
    );

    for (const html of [
      compactActiveHtml,
      compactWarningHtml,
      compactLockedHtml,
      bannerActiveHtml,
      bannerLockedHtml,
    ]) {
      for (const badClass of FORBIDDEN_PASTEL_CLASSES) {
        expect(html).not.toContain(badClass);
      }
    }

    expect(compactActiveHtml).toContain('w-fit');
    expect(compactLockedHtml).toContain('w-fit');
    expect(compactLockedHtml).toContain('Memuat retensi...');
    expect(compactLockedHtml).toContain('bg-muted/70');
    expect(bannerActiveHtml).toContain('bg-muted/50');
    expect(bannerLockedHtml).toContain('bg-muted/50');
  });

  it('renders StatusBadge for CERTIFICATE_GENERATED and ARCHIVED with translucent dark-safe tokens', () => {
    const certHtml = renderToStaticMarkup(<StatusBadge status="CERTIFICATE_GENERATED" />);
    const archiveHtml = renderToStaticMarkup(<StatusBadge status="ARCHIVED" />);

    expect(certHtml).toContain('Sertifikat Dibuat');
    expect(certHtml).toContain('dark:text-sky-300');
    expect(archiveHtml).toContain('Diarsipkan');
    expect(archiveHtml).toContain('dark:text-slate-300');
  });

  it('renders InternshipsReportTable with real Prisma InternshipStatus filters and Export CTA', () => {
    const html = renderToStaticMarkup(
      <InternshipsReportTable
        rows={[
          {
            intern: 'Budi Santoso',
            email: 'budi@simad.local',
            studentNumber: '2108107010001',
            institution: 'Universitas Syiah Kuala',
            major: 'Informatika',
            department: 'Teknologi Informasi',
            office: 'UID Aceh',
            supervisor: 'Rizky Pratama',
            actualStartDate: '2026-09-01',
            actualEndDate: '2026-12-01',
            status: 'ACTIVE',
          },
        ]}
        offices={[{ id: 'off-1', name: 'UID Aceh' } as never]}
        departments={[{ id: 'dept-1', name: 'Teknologi Informasi' }]}
        isPending={false}
        isError={false}
        onRetry={() => {}}
      />,
    );

    expect(html).toContain('Ekspor Excel');
    expect(html).toContain('Aktif');
    expect(html).toContain('Menunggu Masuk');
    expect(html).toContain('Sertifikat Terbit');
    expect(html).toContain('Diarsipkan');
    expect(html).not.toContain('Sedang Berjalan');
  });

  it('renders CertificatesReportTable with items-start pill alignment, retention filters, and Export CTA', () => {
    const activeExpiry = new Date(Date.now() + 12 * 24 * 60 * 60 * 1000).toISOString();
    const html = renderToStaticMarkup(
      <CertificatesReportTable
        rows={[
          {
            id: 'cert-1',
            certificateNumber: 'SIMAD/UID-ACEH/2026/0001',
            verificationToken: 'SIMAD-DEMO-2026',
            intern: 'Bagas Setiawan',
            email: 'bagas@simad.local',
            department: 'Teknologi Informasi',
            office: 'UID Aceh',
            internshipStatus: 'CERTIFICATE_GENERATED',
            generatedAt: '2026-12-18T00:00:00.000Z',
            generatedBy: 'Admin SIMAD',
            fileExpiresAt: activeExpiry,
            fileDeletedAt: null,
          },
        ]}
        offices={[{ id: 'off-1', name: 'UID Aceh' } as never]}
        departments={[{ id: 'dept-1', name: 'Teknologi Informasi' }]}
        isPending={false}
        isError={false}
        onRetry={() => {}}
      />,
    );

    expect(html).toContain('Ekspor Excel');
    expect(html).toContain('items-start');
    expect(html).toContain('Aktif di R2');
    expect(html).toContain('PDF R2 Terkunci');
    expect(html).toContain('w-fit');
    for (const badClass of FORBIDDEN_PASTEL_CLASSES) {
      expect(html).not.toContain(badClass);
    }
  });

  it('renders AttendanceReportTable with valid Prisma AttendanceStatus pills and Export CTA', () => {
    const html = renderToStaticMarkup(
      <AttendanceReportTable
        rows={[]}
        isPending={false}
        isError={false}
        onRetry={() => {}}
        offices={[]}
        allInternships={[]}
        selectedOfficeId="all"
        selectedDepartmentId="all"
        selectedInternshipId="all"
        onSelectOffice={() => {}}
        onSelectDepartment={() => {}}
        onSelectInternship={() => {}}
        onSelectMonth={() => {}}
        onSelectYear={() => {}}
        onResetFilter={() => {}}
      />,
    );

    expect(html).toContain('Ekspor Excel');
    expect(html).toContain('Menunggu Review');
    expect(html).toContain('Tidak Valid');
    expect(html).not.toContain('>Izin<');
    expect(html).not.toContain('>Sakit<');
  });
});
