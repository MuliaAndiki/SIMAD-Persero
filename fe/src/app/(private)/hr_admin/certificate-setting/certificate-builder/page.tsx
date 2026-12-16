import { Card } from '@/components/atoms/card';
import { TableLoader } from '@/components/atoms/loading';
import type { Metadata } from 'next';
import { Suspense } from 'react';
import CertificateBuilderContainer from './_containers/certificate-builder';

export const metadata: Metadata = {
  title: 'Penyusun Tata Letak Sertifikat - SIMAD',
  description: 'Atur tata letak posisi elemen teks dan QR pada sertifikat magang secara visual',
};

export default function CertificateBuilderPage() {
  return (
    <Suspense
      fallback={
        <div className="p-4 sm:p-6">
          <Card>
            <TableLoader label="Memuat konfigurasi layout sertifikat..." />
          </Card>
        </div>
      }
    >
      <CertificateBuilderContainer />
    </Suspense>
  );
}
