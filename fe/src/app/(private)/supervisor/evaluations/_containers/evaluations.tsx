'use client';

import { EvaluationsSection } from '@/components/page/supervisor/EvaluationsSection';
import { useApi } from '@/hooks/useService/useApi';

export default function SupervisorEvaluationsContainer() {
  const api = useApi();
  const internsQuery = api.supervisor.query.internshipList();

  // Normalisasi data dari API response { total: number, intern: Array<{ id, internship: ... }> }
  const rawData: any = internsQuery.data;
  const internshipsList = Array.isArray(rawData?.intern)
    ? rawData.intern
    : Array.isArray(rawData?.data?.intern)
      ? rawData.data.intern
      : Array.isArray(rawData)
        ? rawData
        : [];

  return (
    <EvaluationsSection
      internships={internshipsList}
      isPending={internsQuery.isPending}
      isError={internsQuery.isError}
      errorMessage={internsQuery.error?.message}
      onRetry={() => {
        void internsQuery.refetch();
      }}
    />
  );
}
