import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/atoms/card';
import type { SupervisorDashboardData } from '@/types/api/dashboard.types';
import { useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Sector, Tooltip } from 'recharts';

/** Segmen status absensi (menggunakan warna hex untuk recharts DropShadow). */
const ATTENDANCE_ITEMS = [
  { key: 'Hadir', valueKey: 'present', color: '#10b981' },
  { key: 'Belum Masuk', valueKey: 'notCheckedIn', color: '#f59e0b' },
  { key: 'Tidak Valid', valueKey: 'invalidAttendance', color: '#f43f5e' },
] as const;

/** Shape interaktif saat kursor berada di atas pie chart. */
const renderActiveShape = (props: any) => {
  const { cx, cy, innerRadius, outerRadius, startAngle, endAngle, fill } = props;
  return (
    <g>
      <Sector
        cx={cx}
        cy={cy}
        innerRadius={innerRadius}
        outerRadius={outerRadius + 8}
        startAngle={startAngle}
        endAngle={endAngle}
        fill={fill}
        style={{ filter: `drop-shadow(0px 0px 8px ${fill}60)` }}
        className="transition-all duration-300"
      />
    </g>
  );
};

export function SupervisorAttendanceChart({
  data,
}: {
  data: SupervisorDashboardData;
}) {
  const [activeIndex, setActiveIndex] = useState<number | undefined>();

  const items = ATTENDANCE_ITEMS.map((item) => ({
    key: item.key,
    value: data[item.valueKey],
    color: item.color,
  }));

  return (
    <Card className="flex flex-col overflow-hidden">
      <CardHeader>
        <CardTitle>Status Absensi Hari Ini</CardTitle>
        <CardDescription>Distribusi kehadiran peserta bimbingan</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col items-center justify-center gap-4 pb-2 sm:gap-6 sm:pb-6 @2xl/main:flex-row @2xl/main:gap-8">
        <div className="relative h-40 w-40 sm:h-52 sm:w-52 shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                // @ts-expect-error recharts type issue
                activeIndex={activeIndex}
                activeShape={renderActiveShape}
                data={items}
                dataKey="value"
                nameKey="key"
                innerRadius="65%"
                outerRadius="85%"
                paddingAngle={5}
                strokeWidth={0}
                onMouseEnter={(_, index) => setActiveIndex(index)}
                onMouseLeave={() => setActiveIndex(undefined)}
              >
                {items.map((item) => (
                  <Cell
                    key={item.key}
                    fill={item.color}
                    className="cursor-pointer transition-all duration-300 hover:opacity-80"
                  />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  borderRadius: 12,
                  border: '1px solid var(--border)',
                  background: 'var(--card)',
                  color: 'var(--foreground)',
                  fontSize: 12,
                }}
                itemStyle={{ color: 'var(--foreground)', fontWeight: 500 }}
              />
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-2xl font-bold text-foreground sm:text-3xl">
              {data.departmentParticipants.toLocaleString('id-ID')}
            </span>
            <span className="text-xs text-muted-foreground">Peserta</span>
          </div>
        </div>

        <div className="grid w-full grid-cols-3 gap-2 @2xl/main:flex @2xl/main:w-auto @2xl/main:min-w-[200px] @2xl/main:flex-col @2xl/main:gap-3">
          {items.map((item, i) => (
            <div
              key={item.key}
              className="group flex cursor-pointer flex-col items-start justify-between gap-1 rounded-lg border border-transparent bg-muted/30 px-2.5 py-2 transition-colors hover:bg-muted/80 @2xl/main:flex-row @2xl/main:items-center @2xl/main:gap-4 @2xl/main:px-4 @2xl/main:py-3"
              onMouseEnter={() => setActiveIndex(i)}
              onMouseLeave={() => setActiveIndex(undefined)}
            >
              <div className="flex min-w-0 items-center gap-1.5 @2xl/main:gap-3">
                <div
                  className="size-2.5 shrink-0 rounded-full shadow-sm transition-transform group-hover:scale-125 @2xl/main:size-3.5"
                  style={{
                    backgroundColor: item.color,
                    boxShadow: `0 0 10px ${item.color}80`,
                  }}
                />
                <span className="truncate text-[11px] font-medium text-muted-foreground group-hover:text-foreground transition-colors @2xl/main:text-sm">
                  {item.key}
                </span>
              </div>
              <span className="text-base font-bold text-foreground shrink-0 @2xl/main:text-lg">
                {item.value}
              </span>
            </div>
          ))}
          {data.departmentParticipants === 0 && (
            <p className="col-span-3 text-xs text-muted-foreground text-center @2xl/main:text-left">
              Belum ada peserta bimbingan tercatat pada hari ini.
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
