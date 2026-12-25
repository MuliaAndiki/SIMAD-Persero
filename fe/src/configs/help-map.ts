import {
  AUDIENCE_BASE_PATH,
  type DocAudience,
  type DocSearchResult,
  type DocSummary,
} from '@/lib/docs/schema';

export interface HelpResolveContext {
  role?: string | null;
  hasInternship?: boolean;
  authenticated?: boolean;
}

export interface HelpTarget {
  href: string;
  label: string;
  externalTab?: boolean;
}

interface HelpRule {
  prefix: string;
  resolve: (ctx: HelpResolveContext) => HelpTarget | null;
}

const candidateGuide = (slug: string, label = 'Panduan Halaman'): HelpTarget => ({
  href: `${AUDIENCE_BASE_PATH.candidate}/${slug}`,
  label,
});

const internGuide = (slug: string, label = 'Panduan Halaman'): HelpTarget => ({
  href: `${AUDIENCE_BASE_PATH.intern}/${slug}`,
  label,
});

/**
 * Daftar pemetaan prefix route SIMAD ke halaman panduan atau manual PDF.
 * Diurutkan berdasarkan panjang prefix (longest prefix match).
 */
const HELP_RULES: HelpRule[] = [
  { prefix: '/register', resolve: () => candidateGuide('registrasi-dan-verifikasi-email') },
  { prefix: '/check-email', resolve: () => candidateGuide('registrasi-dan-verifikasi-email') },
  { prefix: '/verify-email', resolve: () => candidateGuide('registrasi-dan-verifikasi-email') },
  { prefix: '/login', resolve: () => candidateGuide('login-dan-pemulihan-akun') },
  { prefix: '/forgot-password', resolve: () => candidateGuide('login-dan-pemulihan-akun') },
  { prefix: '/reset-password', resolve: () => candidateGuide('login-dan-pemulihan-akun') },
  { prefix: '/magic-link', resolve: () => candidateGuide('login-dan-pemulihan-akun') },
  {
    prefix: '/verify',
    resolve: (ctx) =>
      ctx.authenticated && ctx.role === 'intern' && ctx.hasInternship
        ? internGuide('sertifikat-dan-verifikasi-qr')
        : candidateGuide('pengenalan-simad'),
  },
  {
    prefix: '/intern/dashboard',
    resolve: (ctx) =>
      ctx.hasInternship ? internGuide('dashboard-peserta') : candidateGuide('pengenalan-simad'),
  },
  {
    prefix: '/intern/profile/intern',
    resolve: () => candidateGuide('melengkapi-profil-magang'),
  },
  {
    prefix: '/intern/profile/skills',
    resolve: () => candidateGuide('melengkapi-profil-magang'),
  },
  {
    prefix: '/intern/profile',
    resolve: (ctx) =>
      ctx.hasInternship
        ? internGuide('profil-dan-keamanan-akun')
        : candidateGuide('melengkapi-profil-magang'),
  },
  {
    prefix: '/intern/application',
    resolve: () => candidateGuide('mengajukan-magang'),
  },
  {
    prefix: '/intern/onboarding',
    resolve: () => internGuide('orientasi-hari-pertama'),
  },
  {
    prefix: '/intern/id-card',
    resolve: () => internGuide('id-card-peserta'),
  },
  {
    prefix: '/intern/attendance',
    resolve: () => internGuide('absensi-check-in-check-out'),
  },
  {
    prefix: '/intern/history',
    resolve: () => internGuide('riwayat-dan-koreksi-absensi'),
  },
  {
    prefix: '/intern/certificate',
    resolve: () => internGuide('sertifikat-dan-verifikasi-qr'),
  },
  {
    prefix: '/intern/guide',
    resolve: (ctx) =>
      ctx.hasInternship
        ? { href: AUDIENCE_BASE_PATH.intern, label: 'Panduan Peserta' }
        : { href: AUDIENCE_BASE_PATH.candidate, label: 'Panduan Calon Peserta' },
  },
  {
    prefix: '/notifications',
    resolve: (ctx) =>
      ctx.role === 'intern' && ctx.hasInternship
        ? internGuide('notifikasi-dan-pengingat')
        : ctx.role === 'supervisor'
          ? { href: '/api/docs/manual/mentor', label: 'Manual Mentor (PDF)', externalTab: true }
          : ctx.role === 'hr_admin'
            ? {
                href: '/api/docs/manual/hr-admin',
                label: 'Manual HR/Admin (PDF)',
                externalTab: true,
              }
            : ctx.role === 'receptionist'
              ? {
                  href: '/api/docs/manual/receptionist',
                  label: 'Manual Resepsionis (PDF)',
                  externalTab: true,
                }
              : null,
  },
  {
    prefix: '/supervisor',
    resolve: () => ({
      href: '/api/docs/manual/mentor',
      label: 'Manual Mentor (PDF)',
      externalTab: true,
    }),
  },
  {
    prefix: '/hr_admin/iot',
    resolve: () => ({
      href: '/api/docs/manual/hr-admin',
      label: 'Manual HR/Admin (PDF)',
      externalTab: true,
    }),
  },
  {
    prefix: '/hr_admin',
    resolve: () => ({
      href: '/api/docs/manual/hr-admin',
      label: 'Manual HR/Admin (PDF)',
      externalTab: true,
    }),
  },
  {
    prefix: '/receptionist/iot',
    resolve: () => ({
      href: '/api/docs/manual/receptionist',
      label: 'Manual Resepsionis (PDF)',
      externalTab: true,
    }),
  },
  {
    prefix: '/receptionist',
    resolve: () => ({
      href: '/api/docs/manual/receptionist',
      label: 'Manual Resepsionis (PDF)',
      externalTab: true,
    }),
  },
];

const SORTED_HELP_RULES = [...HELP_RULES].sort((a, b) => b.prefix.length - a.prefix.length);

export function resolveHelpTarget(
  pathname: string | null | undefined,
  ctx: HelpResolveContext = {},
): HelpTarget | null {
  if (!pathname) return null;
  const cleanPath = pathname.split('?')[0].split('#')[0] || '/';

  for (const rule of SORTED_HELP_RULES) {
    if (cleanPath === rule.prefix || cleanPath.startsWith(`${rule.prefix}/`)) {
      return rule.resolve(ctx);
    }
  }

  // Fallback berbasis role
  if (ctx.role === 'supervisor') {
    return { href: '/api/docs/manual/mentor', label: 'Manual Mentor (PDF)', externalTab: true };
  }
  if (ctx.role === 'hr_admin') {
    return { href: '/api/docs/manual/hr-admin', label: 'Manual HR/Admin (PDF)', externalTab: true };
  }
  if (ctx.role === 'receptionist') {
    return {
      href: '/api/docs/manual/receptionist',
      label: 'Manual Resepsionis (PDF)',
      externalTab: true,
    };
  }
  return null;
}

export function normalizeDocSummary(item: DocSummary): DocSearchResult {
  return {
    slug: item.slug,
    title: item.title,
    summary: item.summary,
    category: item.category,
    audience: item.audience,
    href: item.href,
    score: 0,
  };
}

export function audienceFromPathname(pathname: string | null | undefined): DocAudience {
  if (pathname?.startsWith('/intern/guide/docs')) return 'intern';
  return 'candidate';
}
