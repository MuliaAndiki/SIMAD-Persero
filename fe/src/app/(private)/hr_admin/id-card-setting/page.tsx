import { Card } from '@/components/atoms/card';
import { TableLoader } from '@/components/atoms/loading';
import type { Metadata } from 'next';
import { Suspense } from 'react';
import IdCardSettingContainer from './_containers/id-card-setting';

export const metadata: Metadata = {
  title: 'Pengaturan ID Card | SIMAD PLN',
};

export default function IdCardSettingPage() {
  return (
    <Suspense
      fallback={
        <Card>
          <TableLoader label="Memuat pengaturan ID Card..." />
        </Card>
      }
    >
      <IdCardSettingContainer />
    </Suspense>
  );
}
