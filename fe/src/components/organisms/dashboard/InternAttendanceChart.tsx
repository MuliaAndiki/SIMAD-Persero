'use client';

import { BarChart3, Lock, TrendingUp } from 'lucide-react';
import { useId, useMemo } from 'react';
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from 'recharts';

import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/atoms/card';
import {
  type ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/atoms/chart';
import type { InternAttendanceChartPoint } from '@/types/api/dashboard.types';
import { formatDate } from '@/utils/string.format';

const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

const MONTH_FULL = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const SERIES_KEYS = ['total', 'present', 'late', 'pendingReview', 'absent', 'invalid'] as const;

const chartConfig = {
  total: {
    label: 'Total Hari',
    theme: {
      light: '#00a2e9',
      dark: '#38bdf8',
    },
  },
  present: {
    label: 'Hadir Tepat',
    theme: {
      light: '#16a34a',
      dark: '#22c55e',
    },
  },
  late: {
    label: 'Terlambat',
    theme: {
      light: '#eab308',
      dark: '#facc15',
    },
  },
  pendingReview: {
    label: 'Menunggu Review',
    theme: {
      light: '#8b5cf6',
      dark: '#a78bfa',
    },
  },
  absent: {
    label: 'Tidak Hadir',
    theme: {
      light: '#dc2626',
      dark: '#ef4444',
    },
  },
  invalid: {
    label: 'Tidak Valid',
    theme: {
      light: '#db2777',
      dark: '#f472b6',
    },
  },
} satisfies ChartConfig;

function formatMonthLabel(monthKey: string, full = false): string {
  const [y, m] = monthKey.split('-').map((n) => Number.parseInt(n, 10));
  if (!y || !m || m < 1 || m > 12) return monthKey;
  const name = full ? MONTH_FULL[m - 1] : MONTH_SHORT[m - 1];
  return `${name} ${y}`;
}

export interface InternAttendanceChartProps {
  data: InternAttendanceChartPoint[];
  internshipStatus?: string | null;
  internshipStart?: string | null;
  internshipEnd?: string | null;
}

export function InternAttendanceChart({
  data,
  internshipStatus,
  internshipStart,
  internshipEnd,
}: InternAttendanceChartProps) {
  const uid = useId().replace(/:/g, '');

  const chartData = useMemo(
    () =>
      data.map((point) => ({
        ...point,
        monthLabel: formatMonthLabel(point.month, false),
        monthFullLabel: formatMonthLabel(point.month, true),
      })),
    [data],
  );

  const summary = useMemo(() => {
    let totalDays = 0;
    let presentDays = 0;
    let lateDays = 0;

    for (const point of data) {
      totalDays += point.total;
      presentDays += point.present;
      lateDays += point.late;
    }

    const attendedDays = presentDays + lateDays;
    const rate = totalDays > 0 ? Math.round((attendedDays / totalDays) * 100) : 0;
    const first = chartData[0]?.monthFullLabel;
    const last = chartData[chartData.length - 1]?.monthFullLabel;
    const rangeLabel = first && last ? (first === last ? first : `${first} s.d. ${last}`) : null;

    return { totalDays, attendedDays, rate, rangeLabel };
  }, [data, chartData]);

  const isSinglePoint = chartData.length === 1;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BarChart3 className="size-4 text-primary" />
          Statistik Kehadiran Magang
        </CardTitle>
        <CardDescription>
          Distribusi bulanan Total Hari, Hadir Tepat, Terlambat, Menunggu Review, Tidak Hadir, dan
          Tidak Valid.
        </CardDescription>
      </CardHeader>

      <CardContent>
        {internshipStatus === 'PENDING' ? (
          <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-800 dark:text-amber-300">
            <Lock className="mt-0.5 size-4 shrink-0" />
            <p className="leading-relaxed">
              Grafik kehadiran akan tampil otomatis setelah status magang aktif pada tanggal masuk{' '}
              <strong>{formatDate(internshipStart ?? null)}</strong>.
            </p>
          </div>
        ) : chartData.length === 0 ? (
          <div className="flex h-48 flex-col items-center justify-center gap-1 rounded-xl border border-dashed text-center">
            <p className="text-sm font-medium text-muted-foreground">
              Belum ada data statistik kehadiran
            </p>
            <p className="text-xs text-muted-foreground">
              Data presensi harian Anda akan otomatis divisualisasikan di sini.
            </p>
          </div>
        ) : (
          <ChartContainer config={chartConfig} className="aspect-auto h-64 w-full sm:h-72">
            <AreaChart
              accessibilityLayer
              data={chartData}
              margin={{
                top: 8,
                left: 4,
                right: 12,
                bottom: 8,
              }}
            >
              <defs>
                {SERIES_KEYS.map((key) => (
                  <linearGradient key={key} id={`fill-${key}-${uid}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={`var(--color-${key})`} stopOpacity={0.65} />
                    <stop offset="95%" stopColor={`var(--color-${key})`} stopOpacity={0.05} />
                  </linearGradient>
                ))}
              </defs>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="monthLabel" tickLine={false} axisLine={false} tickMargin={8} />
              <YAxis tickLine={false} axisLine={false} allowDecimals={false} width={28} />
              <ChartTooltip
                cursor={false}
                content={
                  <ChartTooltipContent
                    indicator="dot"
                    labelFormatter={(_, payload) => {
                      const entry = payload?.[0]?.payload as
                        | { monthFullLabel?: string }
                        | undefined;
                      return entry?.monthFullLabel ?? '';
                    }}
                  />
                }
              />
              <ChartLegend
                verticalAlign="bottom"
                content={<ChartLegendContent className="flex-wrap gap-x-3 gap-y-1.5 pt-2" />}
              />
              {SERIES_KEYS.map((key) => (
                <Area
                  key={key}
                  dataKey={key}
                  type="natural"
                  fill={`url(#fill-${key}-${uid})`}
                  fillOpacity={0.4}
                  stroke={`var(--color-${key})`}
                  strokeWidth={2}
                  dot={isSinglePoint ? { r: 3.5 } : false}
                  activeDot={{ r: 4 }}
                />
              ))}
            </AreaChart>
          </ChartContainer>
        )}
      </CardContent>

      {chartData.length > 0 && internshipStatus !== 'PENDING' && (
        <CardFooter>
          <div className="flex w-full items-start gap-2 text-sm">
            <div className="grid gap-1.5">
              <div className="flex items-center gap-2 leading-none font-medium">
                {summary.totalDays > 0 ? (
                  <>
                    Tingkat kehadiran {summary.rate}% ({summary.attendedDays} dari{' '}
                    {summary.totalDays} hari kerja)
                    <TrendingUp className="size-4 text-emerald-500" />
                  </>
                ) : (
                  'Belum ada hari kerja terdata pada periode ini'
                )}
              </div>
              <div className="flex items-center gap-2 leading-none text-xs text-muted-foreground">
                {summary.rangeLabel ??
                  (internshipStart && internshipEnd
                    ? `${formatDate(internshipStart)} s.d. ${formatDate(internshipEnd)}`
                    : 'Periode magang aktif')}
              </div>
            </div>
          </div>
        </CardFooter>
      )}
    </Card>
  );
}
