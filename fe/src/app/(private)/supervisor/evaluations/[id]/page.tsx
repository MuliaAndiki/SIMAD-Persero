import type { Metadata } from 'next';
import SupervisorEvaluationDetailContainer from './_containers/evaluation-detail';

export const metadata: Metadata = {
  title: 'Form Penilaian Peserta - SIMAD',
  description: 'Pengisian dan tinjauan nilai 6 aspek kompetensi peserta magang oleh mentor',
};

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function SupervisorEvaluationDetailPage({ params }: PageProps) {
  const { id } = await params;

  return <SupervisorEvaluationDetailContainer id={id} />;
}
