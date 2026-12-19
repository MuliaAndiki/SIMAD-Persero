import { describe, expect, test } from 'bun:test';
import { resolveHelpTarget } from '@/configs/help-map';
import { computeDocsAccess } from './gate';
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
    expect(resolveHelpTarget('/receptionist/dashboard', { role: 'receptionist' })?.href).toBe(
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
