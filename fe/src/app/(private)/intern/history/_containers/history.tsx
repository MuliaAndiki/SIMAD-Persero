'use client';

import { useCallback, useState } from 'react';

import { PendingAttendanceNoticeCard } from '@/components/organisms/attendance/PendingAttendanceNoticeCard';
import { ArchivedAlumniNoticeCard } from '@/components/organisms/dashboard/ArchivedAlumniNoticeCard';
import { HistorySection } from '@/components/page/intern/HistorySection';
import { useAppNameSpace } from '@/hooks/useAppNameSpace';
import { useInternAccess } from '@/hooks/useInternAccess';
import { useApi } from '@/hooks/useService/useApi';
import type { AttendanceResponse } from '@/types/api/attendance.types';
import type { AttendanceCorrectionItem } from '@/types/api/correction.types';
import type { InternshipResponse } from '@/types/api/internship.types';

/**
 * Container halaman riwayat absensi intern.
 *
 * Mengambil riwayat absensi bulan berjalan (GET /attendance/me) + periode
 * internship (GET /internships/me) untuk menentukan hari kerja wajib absen,
 * lalu menyerahkan data ke HistorySection (presentasi).
 */
export default function InternHistoryContainer() {
  const api = useApi();
  const ns = useAppNameSpace();

  const [{ month, year }, setPeriod] = useState(() => {
    const now = new Date();
    return { month: now.getMonth() + 1, year: now.getFullYear() };
  });

  const {
    internship: dashboardInternship,
    isArchived,
    isInternshipPending,
    isChecking: isAccessChecking,
  } = useInternAccess();
  const internship = api.internship.query.my();

  // Backend GET /internships/me mengembalikan array; tipe FE masih tunggal.
  const internshipData: InternshipResponse | null = Array.isArray(internship.data)
    ? ((internship.data as InternshipResponse[])[0] ?? null)
    : (internship.data ?? null);

  const isStatusArchived = isArchived || internshipData?.status === 'ARCHIVED';
  const isStatusPending =
    !isStatusArchived && (isInternshipPending || internshipData?.status === 'PENDING');
  const canQueryHistory =
    !isAccessChecking && !isStatusArchived && !internship.isPending && !isStatusPending;

  const my = api.attendance.query.my(
    { page: 1, limit: 62, month, year },
    { enabled: canQueryHistory },
  );
  const corrections = api.correction.query.myList(
    { page: 1, limit: 100 },
    { enabled: canQueryHistory },
  );
  const cancelCorrectionMutation = api.correction.mutate.cancel();

  // GET /attendance/me mengembalikan array pada field `data` envelope
  // (meta terpisah). Guard Array.isArray untuk toleransi bentuk wrapper
  // lama { data, meta } bila cache/SSR masih menyimpan data lama.
  const myRecords: AttendanceResponse[] = Array.isArray(my.data)
    ? my.data
    : ((my.data as { data?: AttendanceResponse[] } | null)?.data ?? []);

  const myCorrections: AttendanceCorrectionItem[] = Array.isArray(corrections.data)
    ? corrections.data
    : ((corrections.data as { data?: AttendanceCorrectionItem[] } | null)?.data ?? []);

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

  const handlePrevMonth = useCallback(() => {
    setPeriod((prev) =>
      prev.month === 1
        ? { month: 12, year: prev.year - 1 }
        : { month: prev.month - 1, year: prev.year },
    );
  }, []);

  const handleNextMonth = useCallback(() => {
    setPeriod((prev) =>
      prev.month === 12
        ? { month: 1, year: prev.year + 1 }
        : { month: prev.month + 1, year: prev.year },
    );
  }, []);

  const handleCurrentMonth = useCallback(() => {
    const date = new Date();
    setPeriod({ month: date.getMonth() + 1, year: date.getFullYear() });
  }, []);

  if (isStatusArchived) {
    return (
      <ArchivedAlumniNoticeCard
        section="history"
        archivedAt={internshipData?.archivedAt ?? dashboardInternship?.archivedAt}
      />
    );
  }

  if (isStatusPending) {
    return (
      <PendingAttendanceNoticeCard
        section="history"
        startDate={internshipData?.actualStartDate ?? dashboardInternship?.actualStartDate}
        endDate={internshipData?.actualEndDate ?? dashboardInternship?.actualEndDate}
        officeName={
          internshipData?.officeLocation?.name ?? dashboardInternship?.officeLocation?.name
        }
        departmentName={internshipData?.department?.name ?? dashboardInternship?.department?.name}
      />
    );
  }

  return (
    <HistorySection
      state={{
        isPending: my.isPending || internship.isPending,
        isError: my.isError || internship.isError,
        errorMessage: my.error?.message ?? internship.error?.message,
        month,
        year,
        records: myRecords,
        corrections: myCorrections,
        isCancellingCorrection: cancelCorrectionMutation.isPending,
        internshipStart: internshipData?.actualStartDate,
        internshipEnd: internshipData?.actualEndDate,
        internshipStatus: internshipData?.status,
      }}
      service={{
        onPrevMonth: handlePrevMonth,
        onNextMonth: handleNextMonth,
        onCurrentMonth: handleCurrentMonth,
        onCancelCorrection: handleCancelCorrection,
        onRetry: () => {
          void my.refetch();
          void internship.refetch();
        },
      }}
    />
  );
}
