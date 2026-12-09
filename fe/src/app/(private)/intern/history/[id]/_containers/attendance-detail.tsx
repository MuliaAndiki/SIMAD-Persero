'use client';

import { PendingAttendanceNoticeCard } from '@/components/organisms/attendance/PendingAttendanceNoticeCard';
import { AttendanceDetailSection } from '@/components/page/intern/AttendanceDetailSection';
import { useInternAccess } from '@/hooks/useInternAccess';
import { useApi } from '@/hooks/useService/useApi';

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
  const { internship, isInternshipPending, isChecking } = useInternAccess();

  const detail = api.attendance.query.detail(
    { attendanceId },
    { enabled: Boolean(attendanceId) && !isChecking && !isInternshipPending },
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
      }}
    />
  );
}
