import { describe, expect, it } from 'bun:test';
import {
  VerifyCertificateSection,
  type VerifyCertificateSectionService,
  type VerifyCertificateSectionState,
} from '@/components/page/public/VerifyCertificateSection';
import {
  buildPublicVerifyPath,
  buildPublicVerifyUrl,
  resolveVerifyBackTarget,
} from '@/utils/certificate-retention';
import { renderToStaticMarkup } from 'react-dom/server';

const NOOP_SERVICE: VerifyCertificateSectionService = {
  onInputChange: () => undefined,
  onClear: () => undefined,
  onSubmit: () => undefined,
  onCopyCode: () => undefined,
  onCopyVerifyUrl: () => undefined,
  onRetry: () => undefined,
  onFocusSearch: () => undefined,
  onPrint: () => undefined,
};

function createBaseState(
  overrides?: Partial<VerifyCertificateSectionState>,
): VerifyCertificateSectionState {
  return {
    inputCode: '',
    activeCode: '',
    isPending: false,
    isFetching: false,
    isError: false,
    errorMessage: undefined,
    verifyData: null,
    qrVerifyUrl: 'https://simad.pln.test/verify',
    copiedTarget: null,
    ...overrides,
  };
}

describe('VerifyCertificateSection SIMAD design & state coverage', () => {
  it('renders index state with SIMAD semantic tokens, scribble highlight, and permanent QR policy guidance', () => {
    const html = renderToStaticMarkup(
      <VerifyCertificateSection state={createBaseState()} service={NOOP_SERVICE} />,
    );

    expect(html).toContain('Verifikasi Keaslian');
    expect(html).toContain('text-warning');
    expect(html).toContain('Cara Memverifikasi Dokumen');
    expect(html).toContain('Pengesahan QR Elektronik Resmi');
    expect(html).toContain('bg-background');
    expect(html).toContain('bg-card');
    expect(html).not.toContain('#0ba1b9');
    expect(html).not.toContain('bg-slate-50');
    expect(html).not.toContain('—');
  });

  it('renders structured loading skeleton state without hardcoded legacy colors', () => {
    const html = renderToStaticMarkup(
      <VerifyCertificateSection
        state={createBaseState({
          inputCode: 'SIMAD-AB23-CD45',
          activeCode: 'SIMAD-AB23-CD45',
          isPending: true,
          isFetching: true,
        })}
        service={NOOP_SERVICE}
      />,
    );

    expect(html).toContain('Memeriksa keaslian kode');
    expect(html).toContain('SIMAD-AB23-CD45');
    expect(html).toContain('<phantom-ui');
    expect(html).not.toContain('—');
  });

  it('renders error and invalid states with accessible recovery actions', () => {
    const errorHtml = renderToStaticMarkup(
      <VerifyCertificateSection
        state={createBaseState({
          inputCode: 'SIMAD-ERR1',
          activeCode: 'SIMAD-ERR1',
          isError: true,
          errorMessage: 'Koneksi terputus sementara.',
        })}
        service={NOOP_SERVICE}
      />,
    );

    expect(errorHtml).toContain('Gagal Menghubungi Server Verifikasi');
    expect(errorHtml).toContain('Coba Lagi');

    const invalidHtml = renderToStaticMarkup(
      <VerifyCertificateSection
        state={createBaseState({
          inputCode: 'SIMAD-NONE',
          activeCode: 'SIMAD-NONE',
          verifyData: {
            valid: false,
            message: 'Sertifikat tidak ditemukan pada sistem.',
            certificate: null,
          },
        })}
        service={NOOP_SERVICE}
      />,
    );

    expect(invalidHtml).toContain('Tidak Terverifikasi');
    expect(invalidHtml).toContain('Cari Kode Lain');
    expect(invalidHtml).toContain('SIMAD-NONE');
  });

  it('renders verified dossier with overflow-safe 64-char hex token, white QR surface, and R2 retention info', () => {
    const longToken = '35205e837734cdd6ea14f583fab4269634b5f5bea97b785e1234567890abcdef';
    const html = renderToStaticMarkup(
      <VerifyCertificateSection
        state={createBaseState({
          inputCode: longToken,
          activeCode: longToken,
          qrVerifyUrl: `https://simad.pln.test/verify/${longToken}`,
          verifyData: {
            valid: true,
            message: 'Sertifikat sah dan terverifikasi oleh sistem SIMAD PT PLN (Persero)',
            certificate: {
              certificateNumber: 'SIMAD/PLN/2026/0001',
              verificationCode: longToken,
              recipientName: 'Mulia Andiki',
              studentNumber: '2308107010013',
              institutionName: 'Universitas Syiah Kuala',
              majorName: 'Informatika',
              department: 'Teknologi Informasi',
              officeLocation: 'PLN UID Aceh',
              unitName: 'Unit Induk Distribusi Aceh',
              signerName: 'Sari Ulfa Yanti',
              signerRole: 'Manajer HC PLN UID Aceh',
              period: {
                startDate: '2026-07-20T00:00:00.000Z',
                endDate: '2026-09-24T00:00:00.000Z',
              },
              evaluation: {
                grade: 'A',
                finalScore: 93.5,
              },
              issuedAt: '2026-12-10T00:00:00.000Z',
              pdfAvailable: true,
              fileExpiresAt: '2026-12-25T00:00:00.000Z',
              fileDeletedAt: null,
            },
          },
        })}
        service={NOOP_SERVICE}
      />,
    );

    expect(html).toContain('Sertifikat Asli &amp; Sah');
    expect(html).toContain('Mulia Andiki');
    expect(html).toContain('SIMAD/PLN/2026/0001');
    expect(html).toContain(`break-all text-primary">${longToken}`);
    expect(html).toContain('rounded-xl border border-border bg-white p-3.5');
    expect(html).toContain('Cetak Bukti');
    expect(html).toContain('Salin Tautan Verifikasi');
    expect(html).toContain('Nilai: 93.5');
    expect(html).toContain('Grade A');
    expect(html).toContain('WIB');
    expect(html).not.toContain('#0ba1b9');
    expect(html).not.toContain('bg-slate-50');
    expect(html).not.toContain('—');
  });

  it('routes authenticated users back to private origin or role dashboard without polluting public QR URLs', () => {
    expect(resolveVerifyBackTarget({ authenticatedDashboardPath: null })).toEqual({
      href: '/home',
      label: 'Beranda SIMAD',
      isAuthenticated: false,
    });

    expect(
      resolveVerifyBackTarget({
        authenticatedDashboardPath: '/intern/dashboard',
      }),
    ).toEqual({
      href: '/intern/dashboard',
      label: 'Kembali ke Dashboard',
      isAuthenticated: true,
    });

    expect(
      resolveVerifyBackTarget({
        authenticatedDashboardPath: '/intern/dashboard',
        fromParam: '/intern/certificate',
      }),
    ).toEqual({
      href: '/intern/certificate',
      label: 'Kembali ke Sertifikat',
      isAuthenticated: true,
    });

    expect(
      resolveVerifyBackTarget({
        authenticatedDashboardPath: '/hr_admin/dashboard',
        referrer: 'https://simad-persero.vercel.app/hr_admin/certificates/approvals',
        currentOrigin: 'https://simad-persero.vercel.app',
      }),
    ).toEqual({
      href: '/hr_admin/certificates/approvals',
      label: 'Kembali ke Persetujuan',
      isAuthenticated: true,
    });

    // Reject open redirects & non-private routes
    expect(
      resolveVerifyBackTarget({
        authenticatedDashboardPath: '/hr_admin/dashboard',
        fromParam: '//evil.com/intern/certificate',
      }),
    ).toEqual({
      href: '/hr_admin/dashboard',
      label: 'Kembali ke Dashboard',
      isAuthenticated: true,
    });

    expect(
      resolveVerifyBackTarget({
        authenticatedDashboardPath: '/supervisor/dashboard',
        fromParam: '/dashboard-evil',
      }),
    ).toEqual({
      href: '/supervisor/dashboard',
      label: 'Kembali ke Dashboard',
      isAuthenticated: true,
    });

    expect(buildPublicVerifyPath('SIMAD-35KE-4UCE', '/intern/certificate')).toBe(
      '/verify/SIMAD-35KE-4UCE?from=%2Fintern%2Fcertificate',
    );
    expect(buildPublicVerifyPath('SIMAD-35KE-4UCE', '//evil.com')).toBe('/verify/SIMAD-35KE-4UCE');
    expect(buildPublicVerifyUrl('SIMAD-35KE-4UCE', 'https://simad-persero.vercel.app')).toBe(
      'https://simad-persero.vercel.app/verify/SIMAD-35KE-4UCE',
    );
  });

  it('renders authenticated back button on both /verify/[code] and /verify index', () => {
    const codeHtml = renderToStaticMarkup(
      <VerifyCertificateSection
        state={createBaseState({
          inputCode: 'SIMAD-35KE-4UCE',
          activeCode: 'SIMAD-35KE-4UCE',
          isPending: true,
          backHref: '/hr_admin/dashboard',
          backLabel: 'Kembali ke Dashboard',
          isAuthenticated: true,
        })}
        service={NOOP_SERVICE}
      />,
    );
    expect(codeHtml).toContain('href="/hr_admin/dashboard"');
    expect(codeHtml).toContain('Kembali ke Dashboard');
    expect(codeHtml).toContain('Sesi Aktif · PLN');
    expect(codeHtml).not.toContain('href="/home"');

    const indexHtml = renderToStaticMarkup(
      <VerifyCertificateSection
        state={createBaseState({
          backHref: '/intern/dashboard',
          backLabel: 'Kembali ke Dashboard',
          isAuthenticated: true,
        })}
        service={NOOP_SERVICE}
      />,
    );
    expect(indexHtml).toContain('href="/intern/dashboard"');
    expect(indexHtml).toContain('Kembali ke Dashboard');
  });
});
