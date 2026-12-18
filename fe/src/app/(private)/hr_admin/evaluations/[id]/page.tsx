import { Card } from '@/components/atoms/card';
import { TableLoader } from '@/components/atoms/loading';
import type { Metadata } from 'next';
import { Suspense } from 'react';
import HrEvaluationDetailContainer from './_containers/evaluation-detail';

export const metadata: Metadata = {
  title: 'Rincian Penilaian Evaluasi - SIMAD',
  description: 'Rincian penilaian 6 aspek kompetensi dan kehadiran peserta magang',
};

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function HrEvaluationDetailPage({ params }: PageProps) {
  const { id } = await params;

  return (
    <Suspense
      fallback={
        <Card className="p-0">
          <TableLoader label="Memuat rincian penilaian..." />
        </Card>
      }
    >
      <HrEvaluationDetailContainer id={id} />
    </Suspense>
  );
}
