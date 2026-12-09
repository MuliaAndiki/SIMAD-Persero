const MS_PER_DAY = 86_400_000;

export interface LockedDurationInfo {
  unit: 'months' | 'days';
  value: number;
  label: string;
  days: number;
}

/** Parse tanggal YYYY-MM-DD / ISO / Date menjadi UTC midnight Date. */
export function parseIsoDateUtc(input: string | Date | null | undefined): Date | null {
  if (!input) return null;
  let isoDay: string;
  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) return null;
    isoDay = input.toISOString().slice(0, 10);
  } else {
    const trimmed = input.trim();
    if (!trimmed) return null;
    const match = trimmed.match(/^(\d{4}-\d{2}-\d{2})/);
    if (!match) {
      const parsed = new Date(trimmed);
      if (Number.isNaN(parsed.getTime())) return null;
      isoDay = parsed.toISOString().slice(0, 10);
    } else {
      isoDay = match[1];
    }
  }
  const [y, m, d] = isoDay.split('-').map((n) => Number.parseInt(n, 10));
  if (!y || !m || !d) return null;
  const date = new Date(Date.UTC(y, m - 1, d));
  if (
    Number.isNaN(date.getTime()) ||
    date.getUTCFullYear() !== y ||
    date.getUTCMonth() !== m - 1 ||
    date.getUTCDate() !== d
  ) {
    return null;
  }
  return date;
}

export function formatIsoDateUtc(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Tambah N bulan berbasis UTC dengan clamp hari akhir bulan (31 Jan + 1 bln -> 28 Feb). */
export function addMonthsClampedUtc(start: Date, months: number): Date {
  const totalMonths = start.getUTCFullYear() * 12 + start.getUTCMonth() + months;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = totalMonths % 12;
  const lastDay = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const targetDay = Math.min(start.getUTCDate(), lastDay);
  return new Date(Date.UTC(targetYear, targetMonth, targetDay));
}

/** Estimasi tanggal selesai = tanggal mulai + N bulan (format YYYY-MM-DD). */
export function calculateEndDate(startIsoDate: string, monthsStr: string): string {
  const start = parseIsoDateUtc(startIsoDate);
  if (!start) return '';
  const months = Number.parseInt(monthsStr, 10) || 2;
  return formatIsoDateUtc(addMonthsClampedUtc(start, months));
}

/** Ekstrak durasi asli dari rentang pengajuan pelamar (selaras dengan backend duration.util.ts). */
export function extractRequestedDuration(
  requestedStart: string | Date | null | undefined,
  requestedEnd: string | Date | null | undefined,
): LockedDurationInfo | null {
  const start = parseIsoDateUtc(requestedStart);
  const end = parseIsoDateUtc(requestedEnd);
  if (!start || !end || end <= start) return null;

  const endKey = formatIsoDateUtc(end);
  const totalDays = Math.round((end.getTime() - start.getTime()) / MS_PER_DAY);

  for (let m = 1; m <= 24; m += 1) {
    const clamped = addMonthsClampedUtc(start, m);
    if (formatIsoDateUtc(clamped) === endKey) {
      return { unit: 'months', value: m, label: `${m} Bulan`, days: totalDays };
    }
    const legacy = new Date(
      Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + m, start.getUTCDate()),
    );
    if (formatIsoDateUtc(legacy) === endKey) {
      return { unit: 'months', value: m, label: `${m} Bulan`, days: totalDays };
    }
  }

  return { unit: 'days', value: totalDays, label: `${totalDays} Hari`, days: totalDays };
}

/** Hitung tanggal selesai otomatis (YYYY-MM-DD) dari tanggal mulai baru mengikuti durasi terkunci pengajuan. */
export function calculateLockedEndDate(
  actualStart: string | Date | null | undefined,
  requestedStart: string | Date | null | undefined,
  requestedEnd: string | Date | null | undefined,
): string {
  const start = parseIsoDateUtc(actualStart);
  const duration = extractRequestedDuration(requestedStart, requestedEnd);
  if (!start || !duration) return '';

  if (duration.unit === 'months') {
    return formatIsoDateUtc(addMonthsClampedUtc(start, duration.value));
  }
  return formatIsoDateUtc(new Date(start.getTime() + duration.value * MS_PER_DAY));
}

/** Hitung selisih hari dari hari ini (WIB) ke tanggal ISO target (positif = sisa hari di masa depan). */
export function diffDaysFromToday(targetIsoDate: string): number | null {
  const target = parseIsoDateUtc(targetIsoDate);
  if (!target) return null;
  const now = new Date();
  const todayUtc = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  return Math.round((target.getTime() - todayUtc.getTime()) / MS_PER_DAY);
}

/** Normalisasi tanggal (ISO / Date) menjadi kunci YYYY-MM-DD. */
export function dateKey(value: string | Date): string {
  if (typeof value === 'string') {
    return value.slice(0, 10);
  }
  const y = value.getFullYear();
  const m = String(value.getMonth() + 1).padStart(2, '0');
  const d = String(value.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Apakah hari Senin–Jumat (hari kerja magang). */
export function isWorkday(date: Date): boolean {
  const day = date.getDay();
  return day >= 1 && day <= 5;
}

export interface Workday {
  date: Date;
  key: string;
  dayNumber: number;
}

/** Daftar hari kerja (Senin–Jumat) pada bulan yang ditampilkan. */
export function buildWorkdays(
  month: number,
  year: number,
  start?: string | null,
  end?: string | null,
): Workday[] {
  const daysInMonth = new Date(year, month, 0).getDate();
  const startKey = start ? dateKey(start) : null;
  const endKey = end ? dateKey(end) : null;

  const days: Workday[] = [];
  for (let d = 1; d <= daysInMonth; d += 1) {
    const date = new Date(year, month - 1, d);
    if (!isWorkday(date)) continue;
    const key = dateKey(date);
    if (startKey && key < startKey) continue;
    if (endKey && key > endKey) continue;
    days.push({ date, key, dayNumber: d });
  }
  return days;
}

/** Jarak dalam meter, mis. "120 m". */
export function formatDistanceMeter(value: number | null | undefined): string {
  if (value == null) return '-';
  return `${value.toFixed(0)} m`;
}
