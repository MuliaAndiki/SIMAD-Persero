'use client';

import { EvaluationDetailSection } from '@/components/page/supervisor/EvaluationDetailSection';
import { useAppNameSpace } from '@/hooks/useAppNameSpace';
import { useApi } from '@/hooks/useService/useApi';
import type { SaveEvaluationBody } from '@/types/api/evaluation.types';
import { useCallback } from 'react';

export default function SupervisorEvaluationDetailContainer({ id }: { id: string }) {
  const api = useApi();
  const ns = useAppNameSpace();

  const detailQuery = api.evaluation.query.byInternship(id, {
    enabled: Boolean(id),
  });
  const saveDraftMutation = api.evaluation.mutate.saveDraft();
  const submitFinalMutation = api.evaluation.mutate.submitFinal();

  const handleSaveDraft = useCallback(
    async (body: SaveEvaluationBody) => {
      await saveDraftMutation.mutateAsync({ internshipId: id, body });
      await detailQuery.refetch();
    },
    [id, saveDraftMutation, detailQuery],
  );

  const handleSubmitFinal = useCallback(
    async (body: SaveEvaluationBody) => {
      const confirmed = await ns.alert.confirm({
        title: 'Finalisasi Nilai Evaluasi?',
        deskripsi:
          'Setelah difinalisasi, seluruh nilai (termasuk skor absensi) terkunci permanen dan akan langsung masuk ke antrean persetujuan sertifikat HR Admin.',
        confirmButtonText: 'Ya, Finalisasi Nilai',
        icon: 'warning',
      });
      if (!confirmed) return;

      await submitFinalMutation.mutateAsync({ internshipId: id, body });
      await detailQuery.refetch();
    },
    [id, submitFinalMutation, detailQuery, ns.alert],
  );

  return (
    <EvaluationDetailSection
      internshipId={id}
      evaluation={detailQuery.data ?? null}
      isPending={detailQuery.isPending}
      isError={detailQuery.isError}
      errorMessage={detailQuery.error?.message}
      isSaving={saveDraftMutation.isPending || submitFinalMutation.isPending}
      onRetry={() => {
        void detailQuery.refetch();
      }}
      onSaveDraft={handleSaveDraft}
      onSubmitFinal={handleSubmitFinal}
    />
  );
}
