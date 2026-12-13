'use client';

import { useCallback, useMemo } from 'react';

import { PendingAttendanceNoticeCard } from '@/components/organisms/attendance/PendingAttendanceNoticeCard';
import { AttendanceDetailSection } from '@/components/page/intern/AttendanceDetailSection';
import { useAppNameSpace } from '@/hooks/useAppNameSpace';
import { useInternAccess } from '@/hooks/useInternAccess';
import { useApi } from '@/hooks/useService/useApi';
import type { AttendanceCorrectionItem } from '@/types/api/correction.types';

export interface AttendanceDetailContainerProps {
  attendanceId: string;
}

/**
 * Container halaman detail absensi intern (dynamic route `[id]`).
 * Fetch detail by attendanceId via React Query, lalu render
 * AttendanceDetailSection (presentasi).
 */
export default function AttendanceDetailContainer({
  attendanceId,
}: AttendanceDetailContainerProps) {
  const api = useApi();
  const ns = useAppNameSpace();
  const { internship, isInternshipPending, isChecking } = useInternAccess();

  const canQuery = Boolean(attendanceId) && !isChecking && !isInternshipPending;

  const detail = api.attendance.query.detail({ attendanceId }, { enabled: canQuery });
  const corrections = api.correction.query.myList({ page: 1, limit: 100 }, { enabled: canQuery });
  const cancelCorrectionMutation = api.correction.mutate.cancel();

  const activeCorrection = useMemo<AttendanceCorrectionItem | null>(() => {
    const items: AttendanceCorrectionItem[] = Array.isArray(corrections.data)
      ? corrections.data
      : ((corrections.data as { data?: AttendanceCorrectionItem[] } | null)?.data ?? []);

    const matched = items.filter((item) => item.attendanceId === attendanceId);
    if (matched.length === 0) return null;
    return matched.find((item) => item.status === 'PENDING') ?? matched[0] ?? null;
  }, [corrections.data, attendanceId]);

  const handleCancelCorrection = useCallback(
    async (correctionId: string): Promise<boolean> => {
      const confirmed = await ns.alert.confirm({
        title: 'Batalkan Pengajuan Koreksi?',
        deskripsi:
          'Pengajuan koreksi presensi ini akan dibatalkan dan Anda dapat mengajukan ulang bila diperlukan.',
        confirmButtonText: 'Ya, Batalkan',
        icon: 'warning',
      });
      if (!confirmed) return false;
      try {
        await cancelCorrectionMutation.mutateAsync(correctionId);
        return true;
      } catch {
        return false;
      }
    },
    [cancelCorrectionMutation, ns.alert],
  );

  if (isInternshipPending) {
    return (
      <PendingAttendanceNoticeCard
        section="history"
        startDate={internship?.actualStartDate}
        endDate={internship?.actualEndDate}
        officeName={internship?.officeLocation?.name}
        departmentName={internship?.department?.name}
      />
    );
  }

  return (
    <AttendanceDetailSection
      state={{
        isPending: detail.isPending,
        isError: detail.isError,
        errorMessage: detail.error?.message,
        detail: detail.data ?? null,
        correction: activeCorrection,
        isCancellingCorrection: cancelCorrectionMutation.isPending,
      }}
      service={{
        onCancelCorrection: handleCancelCorrection,
        onRetry: () => {
          void detail.refetch();
        },
      }}
    />
  );
}
