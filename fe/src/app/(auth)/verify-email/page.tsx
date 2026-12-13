import { AuthStatusFallback } from '@/components/page/auth/AuthStatusFallback';
import type { Metadata } from 'next';
import { Suspense } from 'react';
import VerifyEmailContainer from './_containers/verify-email';

export const metadata: Metadata = {
  title: 'Verifikasi Surel - SIMAD',
  description: 'Verifikasi surel akun Sistem Informasi Manajemen Magang & Absensi Digital',
};

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<AuthStatusFallback title="Verifikasi Surel" />}>
      <VerifyEmailContainer />
    </Suspense>
  );
}
