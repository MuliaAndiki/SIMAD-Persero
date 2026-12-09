/**
 * Sumber kebenaran tunggal untuk default jam absensi (WIB / UTC+7) di Frontend.
 * Disinkronkan dengan `be/src/constants/attendance.constants.ts`.
 */
export const DEFAULT_ATTENDANCE_HOURS = {
  checkInStart: '06:00',
  checkInEnd: '10:00',
  lateAfter: '08:00',
  checkOutStart: '16:00',
  checkOutEnd: '20:00',
} as const;
