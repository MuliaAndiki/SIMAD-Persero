import type { Metadata } from 'next';
import { Suspense } from 'react';
import ReceptionistDetailContainer from './_containers/receptionist-detail';

export const metadata: Metadata = {
  title: 'Detail Resepsionis - SIMAD',
  description: 'Detail akun, unit kantor penugasan, dan riwayat aktivitas resepsionis',
};

type HrReceptionistDetailPageProps = {
  params: Promise<{ id: string }>;
};

export default async function HrReceptionistDetailPage({ params }: HrReceptionistDetailPageProps) {
  const { id } = await params;

  return (
    <Suspense fallback={<div className="p-8">Memuat detail resepsionis...</div>}>
      <ReceptionistDetailContainer receptionistId={id} />
    </Suspense>
  );
}
