export const CERTIFICATE_RETENTION_DAYS = 15;
export const CERTIFICATE_REMINDER_WINDOW_DAYS = 3;
export const DAY_MS = 24 * 60 * 60 * 1000;

export type CertificateRetentionTone = 'active' | 'warning' | 'expired';

export interface CertificateRetentionInput {
  hasActiveFile?: boolean;
  fileExpiresAt?: string | null;
  fileDeletedAt?: string | null;
  generatedAt?: string | null;
  nowMs?: number;
}

export interface CertificateRetentionState {
  expiresAt: Date | null;
  isDeleted: boolean;
  isExpiredByTime: boolean;
  isLocked: boolean;
  isWarningWindow: boolean;
  tone: CertificateRetentionTone;
  remainingMs: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  progressPercent: number;
  countdownText: string;
  expiryDateText: string;
  statusBadgeLabel: string;
}

function parseValidDate(value?: string | null): Date | null {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function formatRetentionDateId(date: Date | null): string {
  if (!date) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  }).format(date);
}

export function getCertificateRetentionState(
  input: CertificateRetentionInput,
): CertificateRetentionState {
  const nowMs = input.nowMs ?? Date.now();
  const explicitExpiry = parseValidDate(input.fileExpiresAt);
  const generated = parseValidDate(input.generatedAt);
  const expiresAt =
    explicitExpiry ??
    (generated ? new Date(generated.getTime() + CERTIFICATE_RETENTION_DAYS * DAY_MS) : null);

  const isDeleted = Boolean(input.fileDeletedAt) || input.hasActiveFile === false;
  const isExpiredByTime = Boolean(expiresAt && expiresAt.getTime() <= nowMs);
  const isLocked = isDeleted || isExpiredByTime;

  const remainingMs = isLocked || !expiresAt ? 0 : Math.max(0, expiresAt.getTime() - nowMs);
  const days = Math.floor(remainingMs / DAY_MS);
  const hours = Math.floor((remainingMs % DAY_MS) / 3_600_000);
  const minutes = Math.floor((remainingMs % 3_600_000) / 60_000);
  const seconds = Math.floor((remainingMs % 60_000) / 1_000);

  const isWarningWindow =
    !isLocked && expiresAt !== null && remainingMs <= CERTIFICATE_REMINDER_WINDOW_DAYS * DAY_MS;

  const tone: CertificateRetentionTone = isLocked
    ? 'expired'
    : isWarningWindow
      ? 'warning'
      : 'active';

  const progressPercent = isLocked
    ? 0
    : expiresAt === null
      ? 100
      : Math.min(
          100,
          Math.max(0, Math.round((remainingMs / (CERTIFICATE_RETENTION_DAYS * DAY_MS)) * 100)),
        );

  let countdownText: string;
  if (isDeleted) {
    countdownText = 'File PDF dihapus dari penyimpanan R2 (retensi 15 hari berakhir)';
  } else if (isExpiredByTime) {
    countdownText = 'Masa simpan unduh PDF 15 hari telah berakhir';
  } else if (!expiresAt) {
    countdownText = `Masa simpan aktif ${CERTIFICATE_RETENTION_DAYS} hari`;
  } else if (days >= 1) {
    countdownText = `${days} hari ${hours} jam tersisa`;
  } else if (hours >= 1) {
    countdownText = `${hours} jam ${minutes} menit tersisa`;
  } else {
    countdownText = `${minutes} menit ${seconds} detik tersisa`;
  }

  let statusBadgeLabel: string;
  if (isLocked) {
    statusBadgeLabel = 'PDF R2 Terkunci';
  } else if (isWarningWindow) {
    statusBadgeLabel = days >= 1 ? `H-${days} Dihapus (${hours}j)` : `Sisa ${hours}j ${minutes}m`;
  } else if (expiresAt) {
    statusBadgeLabel = `Aktif (${days} hari lagi)`;
  } else {
    statusBadgeLabel = 'Aktif';
  }

  return {
    expiresAt,
    isDeleted,
    isExpiredByTime,
    isLocked,
    isWarningWindow,
    tone,
    remainingMs,
    days,
    hours,
    minutes,
    seconds,
    progressPercent,
    countdownText,
    expiryDateText: formatRetentionDateId(expiresAt),
    statusBadgeLabel,
  };
}

const SAFE_PRIVATE_BACK_PREFIXES = [
  '/intern/',
  '/hr_admin/',
  '/supervisor/',
  '/receptionist/',
  '/dashboard',
] as const;

export interface VerifyBackTargetInput {
  authenticatedDashboardPath?: string | null;
  fromParam?: string | null;
  referrer?: string | null;
  currentOrigin?: string | null;
}

export interface VerifyBackTarget {
  href: string;
  label: string;
  isAuthenticated: boolean;
}

function normalizeSafePrivatePath(
  candidate?: string | null,
  currentOrigin?: string | null,
): string | null {
  const raw = candidate?.trim();
  if (!raw) return null;

  let pathnameAndSearch = raw;
  if (raw.startsWith('http://') || raw.startsWith('https://')) {
    if (!currentOrigin) return null;
    try {
      const parsed = new URL(raw);
      if (parsed.origin !== currentOrigin) return null;
      pathnameAndSearch = `${parsed.pathname}${parsed.search}`;
    } catch {
      return null;
    }
  }

  // Tolak URL protocol-relative (//evil.com) dan backslash agar aman dari open redirect
  if (
    !pathnameAndSearch.startsWith('/') ||
    pathnameAndSearch.startsWith('//') ||
    pathnameAndSearch.includes('\\')
  ) {
    return null;
  }

  const pathnameOnly = pathnameAndSearch.split(/[?#]/, 1)[0] ?? '';
  const isPrivateRoute = SAFE_PRIVATE_BACK_PREFIXES.some((prefix) =>
    prefix.endsWith('/')
      ? pathnameOnly.startsWith(prefix) || pathnameOnly === prefix.slice(0, -1)
      : pathnameOnly === prefix || pathnameOnly.startsWith(`${prefix}/`),
  );

  return isPrivateRoute ? pathnameAndSearch : null;
}

function labelForPrivateBackPath(path: string): string {
  const pathnameOnly = path.split(/[?#]/, 1)[0] ?? path;
  if (pathnameOnly.startsWith('/intern/certificate')) return 'Kembali ke Sertifikat';
  if (pathnameOnly.startsWith('/hr_admin/certificates/approvals')) return 'Kembali ke Persetujuan';
  if (pathnameOnly.startsWith('/hr_admin/archives')) return 'Kembali ke Arsip Alumni';
  if (pathnameOnly.endsWith('/dashboard') || pathnameOnly === '/dashboard') {
    return 'Kembali ke Dashboard';
  }
  return 'Kembali';
}

export function resolveVerifyBackTarget(input: VerifyBackTargetInput): VerifyBackTarget {
  const dashboardPath = normalizeSafePrivatePath(input.authenticatedDashboardPath);
  if (!dashboardPath) {
    return {
      href: '/home',
      label: 'Beranda SIMAD',
      isAuthenticated: false,
    };
  }

  const safeFrom =
    normalizeSafePrivatePath(input.fromParam, input.currentOrigin) ??
    normalizeSafePrivatePath(input.referrer, input.currentOrigin);

  if (safeFrom) {
    return {
      href: safeFrom,
      label: labelForPrivateBackPath(safeFrom),
      isAuthenticated: true,
    };
  }

  return {
    href: dashboardPath,
    label: 'Kembali ke Dashboard',
    isAuthenticated: true,
  };
}

export function buildPublicVerifyPath(
  verificationCode?: string | null,
  fromPath?: string | null,
): string {
  const code = verificationCode?.trim();
  const basePath = code ? `/verify/${encodeURIComponent(code)}` : '/verify';
  const safeFrom = normalizeSafePrivatePath(fromPath);
  return safeFrom ? `${basePath}?from=${encodeURIComponent(safeFrom)}` : basePath;
}

export function buildPublicVerifyUrl(verificationCode?: string | null, origin?: string): string {
  const path = buildPublicVerifyPath(verificationCode);
  const resolvedOrigin = origin ?? (typeof window !== 'undefined' ? window.location.origin : '');
  return resolvedOrigin ? `${resolvedOrigin.replace(/\/$/, '')}${path}` : path;
}
