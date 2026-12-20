import { APP_SESSION_COOKIE_KEY, APP_SESSION_COOKIE_REFRESH } from '@/configs/cookies.config';
import { baseurl } from '@/configs/repo.config';
import { cookies } from 'next/headers';
import type { DocAudience, DocsAccessState } from './schema';

export interface AuthMePayload {
  id: string;
  role?: string | null;
  isArchived?: boolean;
}

export interface RefreshedDocsSession {
  accessToken: string;
  expiresIn?: number;
}

export interface DocsAccessResolution extends DocsAccessState {
  refreshedSession?: RefreshedDocsSession;
}

function buildDocsBackendHeaders(accessToken?: string): Record<string, string> {
  const internalApiKey =
    process.env.NEXT_INTERNAL_API_SECRET ||
    process.env.NEXT_PUBLIC_INTERNAL_API_SECRET ||
    process.env.INTERNAL_API_SECRET ||
    process.env.INTERNAL_API_KEY ||
    '';

  const headers: Record<string, string> = {
    'x-internal-api-key': internalApiKey,
  };

  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  return headers;
}

async function refreshDocsAccessToken(refreshToken: string): Promise<RefreshedDocsSession | null> {
  try {
    const res = await fetch(`${baseurl}/auth/refresh-token`, {
      method: 'POST',
      headers: {
        ...buildDocsBackendHeaders(),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ refreshToken }),
      cache: 'no-store',
    });

    if (!res.ok) return null;

    const json = (await res.json()) as {
      data?: { accessToken?: string; expiresIn?: number };
      accessToken?: string;
      expiresIn?: number;
    };
    const accessToken = json?.data?.accessToken ?? json?.accessToken;
    if (!accessToken) return null;

    return {
      accessToken,
      expiresIn: json?.data?.expiresIn ?? json?.expiresIn,
    };
  } catch {
    return null;
  }
}

export function buildRefreshedSessionCookieConfig(refreshed: RefreshedDocsSession) {
  return {
    name: APP_SESSION_COOKIE_KEY,
    value: refreshed.accessToken,
    httpOnly: false,
    sameSite: 'lax' as const,
    path: '/',
    maxAge: refreshed.expiresIn ?? 3600,
    secure: process.env.NODE_ENV === 'production',
  };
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
 * Memverifikasi sesi & role pengguna langsung ke backend menggunakan Bearer cookie + x-internal-api-key,
 * dengan fallback pembaruan token via refresh token bila access token kedaluwarsa.
 * Dipakai oleh Server Component (/intern/guide/docs) dan Route Handler (/api/docs/*).
 */
export async function resolveDocsAccessWithRefresh(
  explicitToken?: string,
  explicitRefreshToken?: string,
): Promise<DocsAccessResolution> {
  let token = explicitToken;
  let refreshToken = explicitRefreshToken;

  if (explicitToken === undefined && explicitRefreshToken === undefined) {
    const cookieStore = await cookies();
    token = cookieStore.get(APP_SESSION_COOKIE_KEY)?.value;
    refreshToken = cookieStore.get(APP_SESSION_COOKIE_REFRESH)?.value;
  }

  let refreshedSession: RefreshedDocsSession | undefined;
  let activeToken = token;

  if (!activeToken && refreshToken) {
    const renewed = await refreshDocsAccessToken(refreshToken);
    if (renewed) {
      refreshedSession = renewed;
      activeToken = renewed.accessToken;
    }
  }

  if (!activeToken) {
    return computeDocsAccess(null, false);
  }

  try {
    let meRes = await fetch(`${baseurl}/auth/me`, {
      headers: buildDocsBackendHeaders(activeToken),
      cache: 'no-store',
    });

    if (meRes.status === 401 && refreshToken && !refreshedSession) {
      const renewed = await refreshDocsAccessToken(refreshToken);
      if (renewed) {
        refreshedSession = renewed;
        activeToken = renewed.accessToken;
        meRes = await fetch(`${baseurl}/auth/me`, {
          headers: buildDocsBackendHeaders(activeToken),
          cache: 'no-store',
        });
      }
    }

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
        headers: buildDocsBackendHeaders(activeToken),
        cache: 'no-store',
      });
      if (internRes.ok) {
        const internJson = await internRes.json();
        hasInternship = detectHasInternship(internJson);
      }
    }

    return {
      ...computeDocsAccess(meData, hasInternship),
      ...(refreshedSession ? { refreshedSession } : {}),
    };
  } catch {
    return computeDocsAccess(null, false);
  }
}

/**
 * Memverifikasi sesi & role pengguna langsung ke backend menggunakan Bearer cookie + x-internal-api-key.
 * Dipakai oleh Server Component (/intern/guide/docs) dan pengujian.
 */
export async function resolveDocsAccess(
  explicitToken?: string,
  explicitRefreshToken?: string,
): Promise<DocsAccessState> {
  const { refreshedSession: _refreshed, ...access } = await resolveDocsAccessWithRefresh(
    explicitToken,
    explicitRefreshToken,
  );
  return access;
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
