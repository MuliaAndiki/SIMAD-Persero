import type { Metadata } from 'next';
import HrArchivesContainer from './_containers/archives';

export const metadata: Metadata = {
  title: 'Arsip & Analitik Alumni - SIMAD PT PLN (Persero)',
  description:
    'Statistik alumni magang per kampus/sekolah, resume ringkas pasca-magang, dan pengarsipan otomatis 60 hari inaktif.',
};

export default function HrArchivesPage() {
  return <HrArchivesContainer />;
}
