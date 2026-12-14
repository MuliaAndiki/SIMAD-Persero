export const DAY_MS = 24 * 60 * 60 * 1000;

export function formatInternshipDuration(
  startDate?: string | null,
  endDate?: string | null,
  fallbackDays?: number,
): string {
  let days = fallbackDays && fallbackDays > 0 ? fallbackDays : 0;

  if (days <= 0 && startDate && endDate) {
    const startMs = new Date(startDate).getTime();
    const endMs = new Date(endDate).getTime();
    if (!Number.isNaN(startMs) && !Number.isNaN(endMs) && endMs >= startMs) {
      days = Math.floor((endMs - startMs) / DAY_MS) + 1;
    }
  }

  if (days <= 0) return '-';

  if (days < 28) {
    return `${days} hari`;
  }

  const months = Math.round((days / 30) * 10) / 10;
  const formattedMonths = Number.isInteger(months)
    ? `${months}`
    : months.toFixed(1).replace('.', ',');
  return `${days} hari (${formattedMonths} bulan)`;
}

export function formatShortDateId(value?: string | null): string {
  if (!value) return '-';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(parsed);
}

export function isInternshipArchivedStatus(status?: string | null): boolean {
  return status?.toUpperCase() === 'ARCHIVED';
}
