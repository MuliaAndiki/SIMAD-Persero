import type { Metadata } from 'next';
import VerifyCertificateContainer from './_containers/verify-certificate';

export const metadata: Metadata = {
  title: 'Verifikasi Sertifikat Magang - SIMAD PT PLN (Persero)',
  description:
    'Verifikasi keaslian sertifikat magang SIMAD PT PLN (Persero) melalui QR Code atau kode pribadi sertifikat.',
};

export default function VerifyCertificateIndexPage() {
  return <VerifyCertificateContainer />;
}
