/**
 * Helper tanggal & rentang bulan berbasis zona waktu WIB (Asia/Jakarta, UTC+7).
 * Seluruh kalkulasi memakai Date.UTC / offset eksplisit agar independen dari
 * timezone OS server (Docker / cloud UTC vs lokal WIB).
 */
export const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

export interface WibDateParts {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
  hours: number; // 0..23
  minutes: number; // 0..59
  dateStr: string; // YYYY-MM-DD
}

/** Ekstrak komponen kalender & jam WIB dari timestamp UTC. */
export function getWibParts(now: Date = new Date()): WibDateParts {
  const wib = new Date(now.getTime() + WIB_OFFSET_MS);
  const year = wib.getUTCFullYear();
  const month = wib.getUTCMonth() + 1;
  const day = wib.getUTCDate();
  const hours = wib.getUTCHours();
  const minutes = wib.getUTCMinutes();
  const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return { year, month, day, hours, minutes, dateStr };
}

/** Rentang hari ini dalam WIB: `todayDate` untuk kolom `@db.Date`, `start`/`end` untuk `@db.Timestamp`. */
export function getWibTodayRange(now: Date = new Date()): {
  start: Date;
  end: Date;
  todayDate: Date;
  dateStr: string;
} {
  const { dateStr } = getWibParts(now);
  return {
    dateStr,
    todayDate: new Date(`${dateStr}T00:00:00.000Z`),
    start: new Date(`${dateStr}T00:00:00.000+07:00`),
    end: new Date(`${dateStr}T23:59:59.999+07:00`),
  };
}

/** Tanggal hari ini (UTC midnight representasi tanggal WIB) untuk kolom `@db.Date`. */
export function getWibTodayDate(now: Date = new Date()): Date {
  return getWibTodayRange(now).todayDate;
}

/**
 * Rentang bulan penuh WIB (UTC-safe, bebas bug local timezone OS).
 * - `start` / `end`: cocok untuk filter kolom Prisma `@db.Date` (`attendanceDate`).
 * - `startUtc` / `endUtc`: cocok untuk filter kolom Prisma `@db.Timestamp` (`completedAt`, `createdAt`).
 */
export function getWibMonthRange(
  year?: number | null,
  month?: number | null,
  now: Date = new Date(),
): {
  year: number;
  month: number;
  start: Date;
  end: Date;
  startDateStr: string;
  endDateStr: string;
  startUtc: Date;
  endUtc: Date;
} {
  const current = getWibParts(now);
  const y = year ?? current.year;
  const m = month ?? current.month;
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();

  const mm = String(m).padStart(2, '0');
  const dd = String(lastDay).padStart(2, '0');
  const startDateStr = `${y}-${mm}-01`;
  const endDateStr = `${y}-${mm}-${dd}`;

  return {
    year: y,
    month: m,
    start: new Date(`${startDateStr}T00:00:00.000Z`),
    end: new Date(`${endDateStr}T23:59:59.999Z`),
    startDateStr,
    endDateStr,
    startUtc: new Date(`${startDateStr}T00:00:00.000+07:00`),
    endUtc: new Date(`${endDateStr}T23:59:59.999+07:00`),
  };
}

/** Label bulan "YYYY-MM" untuk n bulan terakhir (termasuk bulan WIB berjalan) beserta rentangnya. */
export function buildWibMonthWindow(
  months: number,
  now: Date = new Date(),
): {
  labels: string[];
  startDateStr: string;
  endDateStr: string;
  startUtc: Date;
  endUtc: Date;
} {
  const current = getWibParts(now);
  const labels: string[] = [];

  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(current.year, current.month - 1 - i, 1));
    labels.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`);
  }

  const firstParts = labels[0].split('-').map(Number);
  const lastParts = labels[labels.length - 1].split('-').map(Number);
  const firstRange = getWibMonthRange(firstParts[0], firstParts[1], now);
  const lastRange = getWibMonthRange(lastParts[0], lastParts[1], now);

  return {
    labels,
    startDateStr: firstRange.startDateStr,
    endDateStr: lastRange.endDateStr,
    startUtc: firstRange.startUtc,
    endUtc: lastRange.endUtc,
  };
}

/** Label tanggal "YYYY-MM-DD" untuk n hari terakhir (termasuk hari WIB berjalan). */
export function buildWibDayLabels(days: number, now: Date = new Date()): string[] {
  const today = getWibTodayDate(now);
  const labels: string[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today.getTime() - i * 24 * 3600 * 1000);
    labels.push(d.toISOString().slice(0, 10));
  }
  return labels;
}

/** Label tanggal "YYYY-MM-DD" dalam WIB untuk nilai Date. */
export function formatWibDayLabel(date: Date): string {
  return new Date(date.getTime() + WIB_OFFSET_MS).toISOString().slice(0, 10);
}
