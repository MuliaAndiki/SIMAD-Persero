import type { Metadata } from 'next';
import VerifyCertificateContainer from '../_containers/verify-certificate';

export const metadata: Metadata = {
  title: 'Hasil Verifikasi Sertifikat - SIMAD PT PLN (Persero)',
  description:
    'Detail hasil verifikasi QR Code dan kode pribadi sertifikat magang PT PLN (Persero).',
};

interface PageProps {
  params: Promise<{ verificationCode: string }>;
}

function safeDecodeVerificationParam(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export default async function VerifyCertificateCodePage({ params }: PageProps) {
  const { verificationCode } = await params;
  const decodedCode = safeDecodeVerificationParam(verificationCode);

  return <VerifyCertificateContainer initialCode={decodedCode} />;
}
