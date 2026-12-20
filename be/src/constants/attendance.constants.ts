/**
 * Sumber kebenaran tunggal untuk default jadwal absensi SIMAD (WIB / UTC+7).
 * Dipakai konsisten oleh AttendanceService, OfficeService, dan prisma/seed.ts.
 */
export const DEFAULT_ATTENDANCE_HOURS = {
  checkInStart: '06:00',
  checkInEnd: '10:00',
  lateAfter: '08:00',
  checkOutStart: '16:00',
  checkOutEnd: '20:00',
} as const;

export const MAX_ATTENDANCE_EXPORT_ROWS = 10_000;
export const ATTENDANCE_EXPORT_BATCH_SIZE = 1_000;

/**
 * Konversi string waktu "HH:mm" atau "HH:mm:ss" ke Date Postgres `@db.Time`
 * (wall-clock WIB disimpan sebagai 1970-01-01Txx:xx:xx.000Z).
 */
export function parseTimeStringToDate(timeStr?: string | null): Date | null {
  if (!timeStr) return null;
  const parts = timeStr.trim().split(':');
  if (parts.length < 2) return null;
  const hNum = Number.parseInt(parts[0], 10);
  const mNum = Number.parseInt(parts[1], 10);
  const sNum = parts[2] ? Number.parseInt(parts[2], 10) : 0;
  if (Number.isNaN(hNum) || Number.isNaN(mNum) || Number.isNaN(sNum)) return null;
  const h = String(hNum).padStart(2, '0');
  const m = String(mNum).padStart(2, '0');
  const s = String(sNum).padStart(2, '0');
  return new Date(`1970-01-01T${h}:${m}:${s}.000Z`);
}

/**
 * Konversi Date Postgres `@db.Time` (1970-01-01Txx:xx:xx.000Z) ke string "HH:mm".
 */
export function formatDateToHHmm(date?: Date | null): string | null {
  if (!date) return null;
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return null;
  const h = String(d.getUTCHours()).padStart(2, '0');
  const m = String(d.getUTCMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export function hhmmToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map((v) => Number.parseInt(v, 10));
  return h * 60 + m;
}

export const DEFAULT_LATE_AFTER_MINUTES = hhmmToMinutes(DEFAULT_ATTENDANCE_HOURS.lateAfter);

export const DEFAULT_ATTENDANCE_TIME_DATES = {
  checkInStart: new Date(`1970-01-01T${DEFAULT_ATTENDANCE_HOURS.checkInStart}:00.000Z`),
  checkInEnd: new Date(`1970-01-01T${DEFAULT_ATTENDANCE_HOURS.checkInEnd}:00.000Z`),
  lateAfter: new Date(`1970-01-01T${DEFAULT_ATTENDANCE_HOURS.lateAfter}:00.000Z`),
  checkOutStart: new Date(`1970-01-01T${DEFAULT_ATTENDANCE_HOURS.checkOutStart}:00.000Z`),
  checkOutEnd: new Date(`1970-01-01T${DEFAULT_ATTENDANCE_HOURS.checkOutEnd}:00.000Z`),
} as const;
