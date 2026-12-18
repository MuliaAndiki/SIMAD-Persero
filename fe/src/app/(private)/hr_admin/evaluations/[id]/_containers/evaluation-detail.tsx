'use client';

import { EvaluationDetailSection } from '@/components/page/supervisor/EvaluationDetailSection';
import { useApi } from '@/hooks/useService/useApi';
import { useSearchParams } from 'next/navigation';

/**
 * Halaman Rincian Penilaian Evaluasi Magang (read-only) untuk HR Admin.
 * Mendukung navigasi kembali ke `/hr_admin/certificates` bila dibuka dari `?from=certificates`.
 */
export default function HrEvaluationDetailContainer({ id }: { id: string }) {
  const api = useApi();
  const searchParams = useSearchParams();
  const fromCertificates = searchParams.get('from') === 'certificates';

  const detailQuery = api.evaluation.query.byInternship(id, {
    enabled: Boolean(id),
  });

  return (
    <EvaluationDetailSection
      internshipId={id}
      evaluation={detailQuery.data ?? null}
      isPending={detailQuery.isPending}
      isError={detailQuery.isError}
      errorMessage={detailQuery.error?.message}
      mode="readonly"
      backHref={fromCertificates ? '/hr_admin/certificates' : '/hr_admin/evaluations'}
      backLabel={
        fromCertificates ? 'Kembali ke Persetujuan Sertifikat' : 'Kembali ke Evaluasi & Nilai'
      }
      onRetry={() => {
        void detailQuery.refetch();
      }}
    />
  );
}
