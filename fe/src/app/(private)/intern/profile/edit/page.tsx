import { Card } from '@/components/atoms/card';
import { TableLoader } from '@/components/atoms/loading';
import type { Metadata } from 'next';
import { Suspense } from 'react';
import EditProfileContainer from './_container/edit-profile';

export const metadata: Metadata = {
  title: 'Ubah Profil - SIMAD',
  description: 'Perbarui data profil peserta magang PLN Persero',
};

export default function EditProfilePage() {
  return (
    <Suspense
      fallback={
        <Card>
          <TableLoader label="Memuat halaman ubah profil..." />
        </Card>
      }
    >
      <EditProfileContainer />
    </Suspense>
  );
}
