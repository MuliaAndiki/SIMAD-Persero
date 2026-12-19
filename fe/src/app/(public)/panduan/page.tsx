import { DocsIndexView } from '@/components/docs/DocsIndexView';
import { DocsShell } from '@/components/docs/DocsShell';
import { resolveDocsAccess } from '@/lib/docs/gate';
import { getGroupedDocs } from '@/lib/docs/loader';
import type { Metadata } from 'next';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Panduan Calon Peserta — SIMAD PT PLN (Persero)',
  description:
    'Panduan lengkap pendaftaran magang SIMAD PT PLN (Persero): registrasi akun, pengisian profil, unggah dokumen, hingga memantau hasil seleksi.',
};

export default async function PanduanIndexPage() {
  const groups = getGroupedDocs('candidate');
  const access = await resolveDocsAccess();

  return (
    <DocsShell audience="candidate" groups={groups} showInternSwitch={access.canReadInternDocs}>
      <DocsIndexView audience="candidate" groups={groups} />
    </DocsShell>
  );
}
