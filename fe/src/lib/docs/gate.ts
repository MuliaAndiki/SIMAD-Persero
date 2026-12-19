import { APP_SESSION_COOKIE_KEY } from '@/configs/cookies.config';
import { baseurl } from '@/configs/repo.config';
import { cookies } from 'next/headers';
import type { DocAudience, DocsAccessState } from './schema';

export interface AuthMePayload {
  id: string;
  role?: string | null;
  isArchived?: boolean;
}

/**
 * Fungsi murni penentu matriks akses dokumentasi agar dapat diuji unit secara langsung.
 * Mengikuti peta otorisasi di SIMAD-DOCUMENTATION-ARCHITECTURE.md §4.
 */
export function computeDocsAccess(
  user: AuthMePayload | null,
  hasInternship: boolean,
): DocsAccessState {
  if (!user) {
    return {
      authenticated: false,
      role: null,
      isArchived: false,
      hasInternship: false,
      canReadInternDocs: false,
      canReadMentorManual: false,
      canReadHrManual: false,
      canReadReceptionistManual: false,
      allowedAudiences: ['candidate'],
    };
  }

  const role = (user.role ?? 'intern').toLowerCase();
  const isArchived = Boolean(user.isArchived);
  const canReadInternDocs = role === 'intern' && hasInternship;
  const canReadMentorManual = role === 'supervisor' || role === 'hr_admin';
  const canReadHrManual = role === 'hr_admin';
  const canReadReceptionistManual = role === 'receptionist' || role === 'hr_admin';
  const allowedAudiences: DocAudience[] = canReadInternDocs
    ? ['candidate', 'intern']
    : ['candidate'];

  return {
    authenticated: true,
    role,
    isArchived,
    hasInternship,
    canReadInternDocs,
    canReadMentorManual,
    canReadHrManual,
    canReadReceptionistManual,
    allowedAudiences,
  };
}

function detectHasInternship(payload: unknown): boolean {
  if (!payload || typeof payload !== 'object') return false;
  const data = (payload as { data?: unknown }).data ?? payload;
  if (Array.isArray(data)) return data.length > 0;
  if (data && typeof data === 'object') {
    const obj = data as Record<string, unknown>;
    if (typeof obj.id === 'string' && obj.id.length > 0) return true;
    if (Array.isArray(obj.items)) return obj.items.length > 0;
  }
  return false;
}

/**
 * Memverifikasi sesi & role pengguna langsung ke backend menggunakan Bearer cookie.
 * Dipakai oleh Server Component (/intern/guide/docs) dan Route Handler (/api/docs/*).
 */
export async function resolveDocsAccess(explicitToken?: string): Promise<DocsAccessState> {
  const token =
    explicitToken !== undefined
      ? explicitToken
      : (await cookies()).get(APP_SESSION_COOKIE_KEY)?.value;

  if (!token) {
    return computeDocsAccess(null, false);
  }

  try {
    const meRes = await fetch(`${baseurl}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });

    if (!meRes.ok) {
      return computeDocsAccess(null, false);
    }

    const meJson = (await meRes.json()) as { data?: AuthMePayload } & Partial<AuthMePayload>;
    const meData: AuthMePayload | null = meJson?.data?.id
      ? meJson.data
      : meJson?.id
        ? { id: meJson.id, role: meJson.role, isArchived: meJson.isArchived }
        : null;

    if (!meData) {
      return computeDocsAccess(null, false);
    }

    const role = (meData.role ?? 'intern').toLowerCase();
    let hasInternship = false;

    if (role === 'intern') {
      const internRes = await fetch(`${baseurl}/internships/me`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      if (internRes.ok) {
        const internJson = await internRes.json();
        hasInternship = detectHasInternship(internJson);
      }
    }

    return computeDocsAccess(meData, hasInternship);
  } catch {
    return computeDocsAccess(null, false);
  }
}

export function getRoleDashboardRedirect(role: string | null): string {
  switch (role) {
    case 'supervisor':
      return '/supervisor/dashboard';
    case 'hr_admin':
      return '/hr_admin/dashboard';
    case 'receptionist':
      return '/receptionist/dashboard';
    default:
      return '/panduan';
  }
}
