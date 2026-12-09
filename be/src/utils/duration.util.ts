/**
 * Utilitas perhitungan durasi magang terkunci & tanggal berbasis UTC (@db.Date-safe).
 * Dipakai oleh ApplicationService.approve() dan QuotaService.checkAvailability()
 * agar durasi pengajuan tidak dapat diubah dan tanggal selesai selalu akurat.
 */

export interface LockedDurationInfo {
  unit: 'months' | 'days';
  value: number;
  label: string;
  days: number;
}

const MS_PER_DAY = 86_400_000;

/** Parse Date atau string YYYY-MM-DD/ISO menjadi UTC midnight Date. */
export function parseIsoDateUtc(input: Date | string | null | undefined): Date | null {
  if (!input) return null;
  let isoDay: string;
  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) return null;
    isoDay = input.toISOString().slice(0, 10);
  } else if (typeof input === 'string') {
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
  } else {
    return null;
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

/** Format Date UTC ke YYYY-MM-DD. */
export function formatIsoDateUtc(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Tambah N hari secara aman dalam UTC. */
export function addDaysUtc(date: Date, days: number): Date {
  return new Date(date.getTime() + days * MS_PER_DAY);
}

/** Selisih hari (end - start) berbasis UTC midnight. */
export function diffDaysUtc(start: Date, end: Date): number {
  return Math.round((end.getTime() - start.getTime()) / MS_PER_DAY);
}

/**
 * Tambah N bulan kalender berbasis UTC dengan clamp ke hari terakhir bulan tujuan.
 * Contoh: 2026-12-31 + 2 bulan -> 2027-02-28 (tidak overflow ke Maret).
 */
export function addMonthsClampedUtc(start: Date, months: number): Date {
  const totalMonths = start.getUTCFullYear() * 12 + start.getUTCMonth() + months;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = totalMonths % 12;
  const lastDayOfTargetMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const targetDay = Math.min(start.getUTCDate(), lastDayOfTargetMonth);
  return new Date(Date.UTC(targetYear, targetMonth, targetDay));
}

/**
 * Ekstrak durasi asli dari rentang tanggal pengajuan pelamar.
 * Mendeteksi kelipatan bulan kalender (1..24 bulan, termasuk hasil legacy Date.setMonth),
 * atau fallback ke jumlah hari eksak bila non-kelipatan bulan.
 */
export function extractRequestedDuration(
  requestedStart: Date | string | null | undefined,
  requestedEnd: Date | string | null | undefined,
): LockedDurationInfo | null {
  const start = parseIsoDateUtc(requestedStart);
  const end = parseIsoDateUtc(requestedEnd);
  if (!start || !end || end <= start) return null;

  const endKey = formatIsoDateUtc(end);
  const totalDays = diffDaysUtc(start, end);

  for (let m = 1; m <= 24; m += 1) {
    const clamped = addMonthsClampedUtc(start, m);
    if (formatIsoDateUtc(clamped) === endKey) {
      return { unit: 'months', value: m, label: `${m} Bulan`, days: totalDays };
    }
    // Kompatibilitas dengan data lama yang dihitung memakai JS Date.setMonth() tanpa clamp
    const legacy = new Date(
      Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + m, start.getUTCDate()),
    );
    if (formatIsoDateUtc(legacy) === endKey) {
      return { unit: 'months', value: m, label: `${m} Bulan`, days: totalDays };
    }
  }

  return { unit: 'days', value: totalDays, label: `${totalDays} Hari`, days: totalDays };
}

/**
 * Hitung tanggal selesai aktual (actualEndDate) secara otomatis dari tanggal masuk baru
 * sambil mengunci durasi mengikuti pengajuan awal pelamar.
 */
export function calculateLockedEndDate(
  actualStart: Date | string | null | undefined,
  requestedStart: Date | string | null | undefined,
  requestedEnd: Date | string | null | undefined,
): Date | null {
  const start = parseIsoDateUtc(actualStart);
  const duration = extractRequestedDuration(requestedStart, requestedEnd);
  if (!start || !duration) return null;

  if (duration.unit === 'months') {
    return addMonthsClampedUtc(start, duration.value);
  }
  return addDaysUtc(start, duration.value);
}

/** Majukan tanggal ke hari kerja terdekat (Senin–Jumat) bila jatuh di Sabtu/Minggu. */
export function nextWorkdayUtc(date: Date): Date {
  let cursor = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  while (cursor.getUTCDay() === 0 || cursor.getUTCDay() === 6) {
    cursor = addDaysUtc(cursor, 1);
  }
  return cursor;
}
