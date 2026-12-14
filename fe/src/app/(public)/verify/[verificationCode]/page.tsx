import { VerifyCertificateSection } from '@/components/page/public/VerifyCertificateSection';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Hasil Verifikasi Sertifikat - SIMAD PT PLN (Persero)',
  description:
    'Detail hasil verifikasi QR Code dan kode pribadi sertifikat magang PT PLN (Persero).',
};

interface PageProps {
  params: Promise<{ verificationCode: string }>;
}

export default async function VerifyCertificateCodePage({ params }: PageProps) {
  const { verificationCode } = await params;
  const decodedCode = decodeURIComponent(verificationCode);

  return <VerifyCertificateSection initialCode={decodedCode} />;
}
