'use client';

import { AttendanceCorrectionSection } from '@/components/page/supervisor/AttendanceCorrectionSection';
import { useApi } from '@/hooks/useService/useApi';
import { useCallback } from 'react';

export default function SupervisorCorrectionsContainer() {
  const api = useApi();

  const correctionsQuery = api.correction.query.supervisorList();
  const approveMutation = api.correction.mutate.approve();
  const rejectMutation = api.correction.mutate.reject();

  const handleApprove = useCallback(
    async (id: string, supervisorNotes?: string) => {
      await approveMutation.mutateAsync({
        id,
        body: { supervisorNotes },
      });
    },
    [approveMutation],
  );

  const handleReject = useCallback(
    async (id: string, supervisorNotes: string) => {
      await rejectMutation.mutateAsync({
        id,
        body: { supervisorNotes },
      });
    },
    [rejectMutation],
  );

  return (
    <AttendanceCorrectionSection
      corrections={
        correctionsQuery.data?.data ??
        (Array.isArray(correctionsQuery.data) ? correctionsQuery.data : [])
      }
      isPending={correctionsQuery.isPending}
      isError={correctionsQuery.isError}
      errorMessage={correctionsQuery.error?.message}
      onRetry={() => {
        void correctionsQuery.refetch();
      }}
      onApprove={handleApprove}
      onReject={handleReject}
    />
  );
}
