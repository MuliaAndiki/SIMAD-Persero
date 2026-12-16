import { Card } from '@/components/atoms/card';
import { TableLoader } from '@/components/atoms/loading';
import type { Metadata } from 'next';
import { Suspense } from 'react';
import CertificateSettingContainer from './_containers/certificate-setting';

export const metadata: Metadata = {
  title: 'Pengaturan Sertifikat - SIMAD',
  description: 'Pengaturan template sertifikat, format nomor, dan pengesahan QR elektronik',
};

export default function CertificateSettingPage() {
  return (
    <Suspense
      fallback={
        <Card>
          <TableLoader label="Memuat pengaturan sertifikat..." />
        </Card>
      }
    >
      <CertificateSettingContainer />
    </Suspense>
  );
}
