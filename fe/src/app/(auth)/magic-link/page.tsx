import { AuthStatusFallback } from '@/components/page/auth/AuthStatusFallback';
import type { Metadata } from 'next';
import { Suspense } from 'react';
import MagicLinkContainer from './_containers/magic-link';

export const metadata: Metadata = {
  title: 'Masuk via Tautan - SIMAD',
  description:
    'Masuk ke Sistem Informasi Manajemen Magang & Absensi Digital menggunakan tautan masuk instan',
};

export default function MagicLinkPage() {
  return (
    <Suspense fallback={<AuthStatusFallback title="Masuk via Tautan" />}>
      <MagicLinkContainer />
    </Suspense>
  );
}
