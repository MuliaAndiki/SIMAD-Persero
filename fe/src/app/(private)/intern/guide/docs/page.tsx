import { DocsIndexView } from '@/components/docs/DocsIndexView';
import { DocsShell } from '@/components/docs/DocsShell';
import { getRoleDashboardRedirect, resolveDocsAccess } from '@/lib/docs/gate';
import { getGroupedDocs } from '@/lib/docs/loader';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Panduan Peserta Magang — SIMAD',
  description: 'Panduan operasional peserta magang aktif dan alumni SIMAD PT PLN (Persero).',
};

export default async function InternDocsIndexPage() {
  const access = await resolveDocsAccess();
  if (!access.authenticated) {
    redirect('/login');
  }
  if (!access.canReadInternDocs) {
    redirect(getRoleDashboardRedirect(access.role));
  }

  const groups = getGroupedDocs('intern');

  return (
    <DocsShell audience="intern" groups={groups} embeddedInApp>
      <DocsIndexView audience="intern" groups={groups} showArchiveBanner={access.isArchived} />
    </DocsShell>
  );
}
