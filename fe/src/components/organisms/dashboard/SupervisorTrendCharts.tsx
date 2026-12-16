'use client';

import type { SupervisorAttendanceTrendPoint } from '@/types/api/dashboard.types';
import { useState } from 'react';
import { AttendanceTrendChart, type AttendanceTrendDatum } from './AttendanceTrendChart';

/** Format "YYYY-MM-DD" menjadi label ringkas untuk sumbu X. */
function dayLabel(date: string, compact: boolean): string {
  const [year, month, day] = date.split('-').map(Number);
  if (!year || !month || !day) return date;
  return new Date(year, month - 1, day).toLocaleDateString('id-ID', {
    ...(compact ? { day: '2-digit', month: 'short' } : { weekday: 'short', day: '2-digit' }),
  });
}

function toDatum(
  points: SupervisorAttendanceTrendPoint[],
  compact: boolean,
): AttendanceTrendDatum[] {
  return points.map((point) => ({
    label: dayLabel(point.date, compact),
    hadir: point.hadir,
    tidakHadir: point.tidakHadir,
  }));
}

/**
 * SupervisorTrendCharts — tren absensi harian 7 & 30 hari peserta bimbingan.
 * Pada layar sempit (<@4xl/main) memakai switcher 7 Hari | 30 Hari agar tidak menumpuk 2 grafik.
 */
export function SupervisorTrendCharts({
  trend7,
  trend30,
}: {
  trend7: SupervisorAttendanceTrendPoint[];
  trend30: SupervisorAttendanceTrendPoint[];
}) {
  const [range, setRange] = useState<'7d' | '30d'>('7d');
  const data7 = toDatum(trend7, false);
  const data30 = toDatum(trend30, true);

  return (
    <>
      <div className="flex flex-col gap-3 @4xl/main:hidden">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-muted-foreground">Rentang Tren</span>
          <div className="inline-flex rounded-lg border bg-muted/50 p-0.5">
            <button
              type="button"
              onClick={() => setRange('7d')}
              aria-pressed={range === '7d'}
              className={`min-h-8 pointer-coarse:min-h-10 rounded-md px-3 text-xs font-medium transition-colors cursor-pointer ${
                range === '7d'
                  ? 'bg-background text-foreground shadow-2xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              7 Hari
            </button>
            <button
              type="button"
              onClick={() => setRange('30d')}
              aria-pressed={range === '30d'}
              className={`min-h-8 pointer-coarse:min-h-10 rounded-md px-3 text-xs font-medium transition-colors cursor-pointer ${
                range === '30d'
                  ? 'bg-background text-foreground shadow-2xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              30 Hari
            </button>
          </div>
        </div>
        <AttendanceTrendChart
          data={range === '7d' ? data7 : data30}
          title={range === '7d' ? 'Tren Absensi 7 Hari' : 'Tren Absensi 30 Hari'}
          description="Hadir vs tidak hadir peserta bimbingan"
        />
      </div>

      <div className="hidden gap-4 @4xl/main:grid @4xl/main:grid-cols-2">
        <AttendanceTrendChart
          data={data7}
          title="Tren Absensi 7 Hari"
          description="Hadir vs tidak hadir peserta bimbingan"
        />
        <AttendanceTrendChart
          data={data30}
          title="Tren Absensi 30 Hari"
          description="Hadir vs tidak hadir peserta bimbingan"
        />
      </div>
    </>
  );
}
