import { VerifyCertificateSection } from '@/components/page/public/VerifyCertificateSection';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Verifikasi Sertifikat Magang - SIMAD PT PLN (Persero)',
  description:
    'Verifikasi keaslian sertifikat magang SIMAD melalui QR Code atau kode pribadi sertifikat.',
};

export default function VerifyCertificateIndexPage() {
  return <VerifyCertificateSection />;
}
