import { describe, expect, spyOn, test } from 'bun:test';
import { resolveHelpTarget } from '@/configs/help-map';
import {
  buildRefreshedSessionCookieConfig,
  computeDocsAccess,
  resolveDocsAccessWithRefresh,
} from './gate';
import { getDocArticle, getGroupedDocs, listDocArticles } from './loader';
import { searchDocs } from './search';

describe('SIMAD Documentation Authorization Matrix', () => {
  test('anonymous user only reads candidate docs', () => {
    const access = computeDocsAccess(null, false);
    expect(access.authenticated).toBe(false);
    expect(access.canReadInternDocs).toBe(false);
    expect(access.canReadMentorManual).toBe(false);
    expect(access.canReadHrManual).toBe(false);
    expect(access.allowedAudiences).toEqual(['candidate']);
  });

  test('intern without internship only reads candidate docs', () => {
    const access = computeDocsAccess({ id: 'u1', role: 'intern' }, false);
    expect(access.canReadInternDocs).toBe(false);
    expect(access.allowedAudiences).toEqual(['candidate']);
  });

  test('intern with internship (including archived alumni) reads intern docs', () => {
    const access = computeDocsAccess({ id: 'u2', role: 'intern', isArchived: true }, true);
    expect(access.canReadInternDocs).toBe(true);
    expect(access.canReadMentorManual).toBe(false);
    expect(access.canReadHrManual).toBe(false);
    expect(access.allowedAudiences).toEqual(['candidate', 'intern']);
  });

  test('supervisor reads mentor manual only', () => {
    const access = computeDocsAccess({ id: 'u3', role: 'supervisor' }, false);
    expect(access.canReadInternDocs).toBe(false);
    expect(access.canReadMentorManual).toBe(true);
    expect(access.canReadHrManual).toBe(false);
  });

  test('hr_admin reads mentor, hr-admin, and receptionist manuals', () => {
    const access = computeDocsAccess({ id: 'u4', role: 'hr_admin' }, false);
    expect(access.canReadInternDocs).toBe(false);
    expect(access.canReadMentorManual).toBe(true);
    expect(access.canReadHrManual).toBe(true);
    expect(access.canReadReceptionistManual).toBe(true);
  });

  test('receptionist reads receptionist manual only', () => {
    const access = computeDocsAccess({ id: 'u5', role: 'receptionist' }, false);
    expect(access.canReadInternDocs).toBe(false);
    expect(access.canReadMentorManual).toBe(false);
    expect(access.canReadHrManual).toBe(false);
    expect(access.canReadReceptionistManual).toBe(true);
    expect(access.allowedAudiences).toEqual(['candidate']);
  });
});

describe('Contextual Help Map (longest prefix match)', () => {
  test('maps auth routes to candidate guides', () => {
    expect(resolveHelpTarget('/register')?.href).toBe('/panduan/registrasi-dan-verifikasi-email');
    expect(resolveHelpTarget('/login')?.href).toBe('/panduan/login-dan-pemulihan-akun');
  });

  test('matches /intern/profile/intern over /intern/profile', () => {
    expect(
      resolveHelpTarget('/intern/profile/intern', { role: 'intern', hasInternship: true })?.href,
    ).toBe('/panduan/melengkapi-profil-magang');
    expect(
      resolveHelpTarget('/intern/profile/edit', { role: 'intern', hasInternship: true })?.href,
    ).toBe('/intern/guide/docs/profil-dan-keamanan-akun');
  });

  test('maps supervisor, hr_admin, and receptionist to PDF manual routes', () => {
    expect(resolveHelpTarget('/supervisor/evaluations/abc', { role: 'supervisor' })?.href).toBe(
      '/api/docs/manual/mentor',
    );
    expect(resolveHelpTarget('/hr_admin/archives', { role: 'hr_admin' })?.href).toBe(
      '/api/docs/manual/hr-admin',
    );
    expect(resolveHelpTarget('/hr_admin/iot', { role: 'hr_admin' })?.href).toBe(
      '/api/docs/manual/hr-admin',
    );
    expect(resolveHelpTarget('/receptionist/dashboard', { role: 'receptionist' })?.href).toBe(
      '/api/docs/manual/receptionist',
    );
    expect(resolveHelpTarget('/receptionist/iot', { role: 'receptionist' })?.href).toBe(
      '/api/docs/manual/receptionist',
    );
  });
});

describe('MDX Content Loader & MiniSearch', () => {
  test('all 10 candidate and 12 intern MDX files pass Zod validation', () => {
    const candidate = listDocArticles('candidate');
    const intern = listDocArticles('intern');
    expect(candidate.length).toBe(10);
    expect(intern.length).toBe(12);
    expect(getGroupedDocs('candidate').length).toBeGreaterThan(0);
    expect(
      getDocArticle('intern', 'sertifikat-dan-verifikasi-qr')?.headings.length,
    ).toBeGreaterThan(0);
  });

  test('MiniSearch finds relevant candidate and intern articles', () => {
    const candidateHits = searchDocs('verifikasi surel', ['candidate']);
    expect(candidateHits.length).toBeGreaterThan(0);
    expect(candidateHits[0].slug).toBe('registrasi-dan-verifikasi-email');

    const internHits = searchDocs('koreksi absensi', ['intern']);
    expect(internHits.length).toBeGreaterThan(0);
    expect(internHits.some((h) => h.slug === 'riwayat-dan-koreksi-absensi')).toBe(true);
  });
});

describe('Docs Backend Gateway Auth & Refresh Fallback', () => {
  test('sends x-internal-api-key and Bearer token on /auth/me and /internships/me', async () => {
    const prevKey = process.env.NEXT_INTERNAL_API_SECRET;
    process.env.NEXT_INTERNAL_API_SECRET = 'test-internal-key-123';
    const seenCalls: Array<{ url: string; headers: Headers }> = [];

    const fetchSpy = spyOn(globalThis, 'fetch').mockImplementation((async (
      input: string | URL | Request,
      init?: RequestInit,
    ) => {
      const url = typeof input === 'string' ? input : input.toString();
      seenCalls.push({ url, headers: new Headers(init?.headers) });
      if (url.endsWith('/auth/me')) {
        return new Response(JSON.stringify({ data: { id: 'hr-1', role: 'hr_admin' } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ data: null }), { status: 404 });
    }) as typeof fetch);

    try {
      const access = await resolveDocsAccessWithRefresh('valid-hr-jwt', '');
      expect(access.authenticated).toBe(true);
      expect(access.role).toBe('hr_admin');
      expect(access.canReadHrManual).toBe(true);
      expect(access.canReadMentorManual).toBe(true);
      expect(access.canReadReceptionistManual).toBe(true);
      expect(access.refreshedSession).toBeUndefined();

      expect(seenCalls.length).toBe(1);
      expect(seenCalls[0].headers.get('Authorization')).toBe('Bearer valid-hr-jwt');
      expect(seenCalls[0].headers.get('x-internal-api-key')).toBe('test-internal-key-123');
    } finally {
      fetchSpy.mockRestore();
      if (prevKey === undefined) {
        Reflect.deleteProperty(process.env, 'NEXT_INTERNAL_API_SECRET');
      } else {
        process.env.NEXT_INTERNAL_API_SECRET = prevKey;
      }
    }
  });

  test('refreshes expired simad_session via simad_refres with x-internal-api-key and forwards non-HttpOnly cookie config', async () => {
    const prevKey = process.env.NEXT_INTERNAL_API_SECRET;
    process.env.NEXT_INTERNAL_API_SECRET = 'test-internal-key-123';
    const seenUrls: string[] = [];

    const fetchSpy = spyOn(globalThis, 'fetch').mockImplementation((async (
      input: string | URL | Request,
      init?: RequestInit,
    ) => {
      const url = typeof input === 'string' ? input : input.toString();
      const headers = new Headers(init?.headers);
      seenUrls.push(url);
      expect(headers.get('x-internal-api-key')).toBe('test-internal-key-123');

      if (url.endsWith('/auth/refresh-token')) {
        return new Response(
          JSON.stringify({ data: { accessToken: 'fresh-jwt', expiresIn: 3600 } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }

      if (url.endsWith('/auth/me')) {
        if (headers.get('Authorization') === 'Bearer stale-jwt') {
          return new Response(JSON.stringify({ message: 'Token expired' }), { status: 401 });
        }
        return new Response(JSON.stringify({ data: { id: 'int-1', role: 'intern' } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      if (url.endsWith('/internships/me')) {
        return new Response(JSON.stringify({ data: { id: 'internship-1' } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      return new Response('{}', { status: 404 });
    }) as typeof fetch);

    try {
      const access = await resolveDocsAccessWithRefresh('stale-jwt', 'valid-refresh-token');
      expect(access.authenticated).toBe(true);
      expect(access.canReadInternDocs).toBe(true);
      expect(access.refreshedSession).toEqual({ accessToken: 'fresh-jwt', expiresIn: 3600 });
      expect(seenUrls.some((u) => u.endsWith('/auth/refresh-token'))).toBe(true);
      expect(seenUrls.some((u) => u.endsWith('/internships/me'))).toBe(true);

      if (!access.refreshedSession) {
        throw new Error('refreshedSession wajib tersedia');
      }
      const cookieCfg = buildRefreshedSessionCookieConfig(access.refreshedSession);
      expect(cookieCfg.httpOnly).toBe(false);
      expect(cookieCfg.sameSite).toBe('lax');
      expect(cookieCfg.maxAge).toBe(3600);
      expect(cookieCfg.value).toBe('fresh-jwt');
    } finally {
      fetchSpy.mockRestore();
      if (prevKey === undefined) {
        Reflect.deleteProperty(process.env, 'NEXT_INTERNAL_API_SECRET');
      } else {
        process.env.NEXT_INTERNAL_API_SECRET = prevKey;
      }
    }
  });
});
