import { PhantomSkeleton } from '@/components/atoms/PhantomSkeleton';
import { Button } from '@/components/atoms/button';
import { Card, CardContent, CardHeader } from '@/components/atoms/card';
import { HrChartsSection } from '@/components/organisms/dashboard/HrChartsSection';
import { HrOverview } from '@/components/organisms/dashboard/HrOverview';
import { InternAlumniResumeCard } from '@/components/organisms/dashboard/InternAlumniResumeCard';
import { InternOverview } from '@/components/organisms/dashboard/InternOverview';
import { RecentActivityList } from '@/components/organisms/dashboard/RecentActivityList';
import { StatCard } from '@/components/organisms/dashboard/StatCard';
import { StatisticsGrid } from '@/components/organisms/dashboard/StatisticsGrid';
import { SupervisorAttendanceChart } from '@/components/organisms/dashboard/SupervisorAttendanceChart';
import { SupervisorOverview } from '@/components/organisms/dashboard/SupervisorOverview';
import { SupervisorTrendCharts } from '@/components/organisms/dashboard/SupervisorTrendCharts';
import { DASHBOARD_ROLE_LABELS } from '@/configs/app.config';
import type {
  ChartsResponse,
  DashboardStatistics,
  HrDashboardResponse,
  InternDashboardResponse,
  RecentActivityResponse,
  SupervisorAttendanceTrendPoint,
  SupervisorDashboardData,
} from '@/types/api/dashboard.types';
import { AlertTriangle, FileClock, RotateCcw } from 'lucide-react';
import type { ReactNode } from 'react';

/** State yang dibagi seluruh section dashboard per role (presentation-only). */
export interface DashboardBaseState {
  isPending: boolean;
  isError: boolean;
  errorMessage?: string;
  userName?: string;
}

/** Service yang dibagi seluruh section dashboard per role. */
export type DashboardService = {
  onRetry?: () => void;
};

export interface InternOnboardingPrerequisites {
  hasInternProfile: boolean;
  needsInstitutionReselection?: boolean;
  hasSkills: boolean;
  skillsCount: number;
  canApply: boolean;
}

export interface InternDashboardSectionProps {
  state: DashboardBaseState & {
    data: InternDashboardResponse | null;
    prerequisites?: InternOnboardingPrerequisites;
  };
  service: DashboardService;
}

/** State per blok data dashboard HR — tiap blok punya status loading/error sendiri. */
export interface DashboardBlockState<T> {
  data: T | null;
  isPending: boolean;
  isError: boolean;
  errorMessage?: string;
  onRetry?: () => void;
}

export interface HrDashboardSectionState {
  userName?: string;
  hr: DashboardBlockState<HrDashboardResponse>;
  statistics: DashboardBlockState<DashboardStatistics>;
  charts: DashboardBlockState<ChartsResponse>;
  recentActivities: DashboardBlockState<RecentActivityResponse[]>;
}

export interface HrDashboardSectionProps {
  state: HrDashboardSectionState;
  service: DashboardService;
}

export interface SupervisorDashboardSectionProps {
  state: DashboardBaseState & {
    data: SupervisorDashboardData | null;
    trend7: SupervisorAttendanceTrendPoint[];
    trend30: SupervisorAttendanceTrendPoint[];
  };
  service: DashboardService;
}

/** Kartu placeholder skeleton — kunci statis agar tidak memakai indeks array. */
const PLACEHOLDER_CARDS = Array.from({ length: 6 }, (_, i) => ({
  id: `skeleton-${i}`,
}));

/**
 * Skeleton loading berbasis phantom-ui — menggambar kartu placeholder yang sama
 * dengan kartu dashboard asli (icon, label, nilai, deskripsi), lalu shimmer
 * block menimpa pada koordinat hasil pengukuran DOM.
 */
function DashboardLoading({
  count = 4,
  columns = '@3xl/main:grid-cols-3 @wide/main:grid-cols-4',
}: {
  count?: number;
  columns?: string;
}) {
  return (
    <PhantomSkeleton loading>
      <div className={`grid grid-cols-2 gap-2.5 sm:gap-3 ${columns}`}>
        {PLACEHOLDER_CARDS.slice(0, count).map((card) => (
          <StatCard
            key={card.id}
            icon={FileClock}
            label="Memuat data…"
            value="0"
            description="Menunggu respons server"
          />
        ))}
      </div>
    </PhantomSkeleton>
  );
}

/** Pesan error sederhana (presentation-only). */
function DashboardError({
  message,
  onRetry,
}: {
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <AlertTriangle className="mt-0.5 size-4 shrink-0" />
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="font-semibold">Gagal memuat dashboard</span>
          <span className="break-words opacity-90">
            {message || 'Terjadi kesalahan saat mengambil data. Silakan coba lagi.'}
          </span>
        </div>
      </div>
      {onRetry && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onRetry}
          className="min-h-9 pointer-coarse:min-h-11 bg-background text-foreground"
        >
          <RotateCcw className="mr-1.5 size-3.5" />
          Coba Lagi
        </Button>
      )}
    </div>
  );
}

/**
 * DashboardBlock — wadah presentasi per blok data dashboard HR.
 * Menangani status pending (fallback skeleton), error, dan kosong secara
 * konsisten sehingga tiap blok data independen satu sama lain.
 */
function DashboardBlock<T>({
  block,
  emptyText = 'Belum ada data untuk ditampilkan.',
  fallback,
  children,
}: {
  block: DashboardBlockState<T>;
  emptyText?: string;
  fallback: ReactNode;
  children: (data: T) => ReactNode;
}) {
  if (block.isPending) return <>{fallback}</>;
  if (block.isError) return <DashboardError message={block.errorMessage} onRetry={block.onRetry} />;
  if (!block.data) {
    return <p className="text-sm text-muted-foreground">{emptyText}</p>;
  }
  return <>{children(block.data)}</>;
}

/** Skeleton statistik berbasis tab aktif. */
function StatisticsSkeleton() {
  return (
    <PhantomSkeleton loading>
      <Card className="flex flex-col gap-4 p-4 @xl/main:p-5">
        <div className="flex flex-col gap-1.5">
          <div className="h-5 w-44 max-w-full rounded bg-muted" />
          <div className="h-3 w-64 max-w-full rounded bg-muted" />
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="h-9 w-36 max-w-full rounded-lg bg-muted" />
          <div className="h-9 w-32 max-w-full rounded-lg bg-muted" />
          <div className="h-9 w-36 max-w-full rounded-lg bg-muted" />
          <div className="h-9 w-28 max-w-full rounded-lg bg-muted" />
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2.5 sm:gap-3 @4xl/main:grid-cols-4">
          {PLACEHOLDER_CARDS.slice(0, 4).map((card) => (
            <div
              key={`stats-skeleton-${card.id}`}
              className="flex items-center gap-3.5 rounded-xl border p-4"
            >
              <div className="size-10 rounded-xl bg-muted" />
              <div className="flex flex-col gap-1.5">
                <div className="h-3 w-20 rounded bg-muted" />
                <div className="h-4 w-12 rounded bg-muted" />
              </div>
            </div>
          ))}
        </div>
      </Card>
    </PhantomSkeleton>
  );
}

/** Skeleton komposisi grafik dashboard HR berbasis phantom-ui. */
function ChartsSkeleton() {
  return (
    <PhantomSkeleton loading>
      <div className="grid grid-cols-1 gap-4 @3xl/main:grid-cols-3">
        <Card className="h-64 @3xl/main:col-span-2" />
        <Card className="h-64" />
        <Card className="h-72 @3xl/main:col-span-3" />
      </div>
    </PhantomSkeleton>
  );
}

/** Skeleton daftar aktivitas terbaru berbasis phantom-ui. */
function RecentActivitySkeleton() {
  return (
    <PhantomSkeleton loading>
      <Card>
        <CardHeader className="space-y-0.5">
          <div className="h-5 w-44 max-w-full rounded bg-muted" />
          <div className="h-3 w-72 max-w-full rounded bg-muted" />
        </CardHeader>
        <CardContent className="flex flex-col">
          {PLACEHOLDER_CARDS.slice(0, 5).map((item) => (
            <div
              key={`activity-${item.id}`}
              className="flex items-start gap-3 border-b border-border/60 py-3 last:border-b-0 last:pb-0"
            >
              <div className="mt-0.5 size-9 rounded-full bg-muted" />
              <div className="flex flex-1 flex-col gap-1.5">
                <div className="h-3 w-1/3 rounded bg-muted" />
                <div className="h-3 w-2/3 rounded bg-muted" />
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </PhantomSkeleton>
  );
}

/** Header halaman dashboard (presentation-only). */
function DashboardHeader({
  title,
  subtitle,
}: {
  title: string;
  subtitle: string;
}) {
  return (
    <header className="flex flex-col gap-1">
      <h1 className="text-xl font-bold text-foreground sm:text-2xl">{title}</h1>
      <p className="text-sm text-muted-foreground">{subtitle}</p>
    </header>
  );
}

/**
 * Kerangka section dashboard per role (presentation-only).
 *
 * Loading/error/empty state & header disusun di sini sehingga setiap section
 * role cukup menyuplai data via props `state` (dan aksi via `service`).
 * `subtitle` disuplai section karena label role spesifik per halaman.
 * `skeletonCount`/`skeletonColumns` menyesuaikan bentuk skeleton dengan grid
 * kartu dashboard role masing-masing.
 */
function DashboardFrame({
  userName,
  subtitle,
  isPending,
  isError,
  errorMessage,
  onRetry,
  hasData,
  skeletonCount,
  skeletonColumns,
  children,
}: {
  userName?: string;
  subtitle: string;
  isPending: boolean;
  isError: boolean;
  errorMessage?: string;
  onRetry?: () => void;
  hasData: boolean;
  skeletonCount?: number;
  skeletonColumns?: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4 sm:gap-6">
      <DashboardHeader title={userName ? `Halo, ${userName}` : 'Dashboard'} subtitle={subtitle} />

      {isPending ? <DashboardLoading count={skeletonCount} columns={skeletonColumns} /> : null}
      {!isPending && isError ? <DashboardError message={errorMessage} onRetry={onRetry} /> : null}
      {!isPending && !isError && hasData ? children : null}
      {!isPending && !isError && !hasData ? (
        <p className="text-sm text-muted-foreground">Belum ada data untuk ditampilkan.</p>
      ) : null}
    </section>
  );
}

/**
 * InternDashboardSection — tampilan dashboard peserta magang.
 * Presentasi murni; state & service disuplai container (folder /intern/dashboard).
 */
export function InternDashboardSection({ state, service }: InternDashboardSectionProps) {
  // service disiapkan untuk aksi masa depan (mis. buka detail notifikasi).
  void service;

  const isArchived = Boolean(state.data?.isArchived);

  return (
    <DashboardFrame
      userName={state.userName}
      subtitle={
        isArchived
          ? 'Resume alumni dan status verifikasi sertifikat magang Anda di SIMAD.'
          : `Ringkasan aktivitas Anda sebagai ${DASHBOARD_ROLE_LABELS.INTERN.toLowerCase()} di SIMAD.`
      }
      isPending={state.isPending}
      isError={state.isError}
      errorMessage={state.errorMessage}
      hasData={state.data !== null}
      skeletonCount={4}
      skeletonColumns="@2xl/main:grid-cols-2"
    >
      {state.data ? (
        isArchived ? (
          <InternAlumniResumeCard data={state.data} userName={state.userName} />
        ) : (
          <InternOverview data={state.data} prerequisites={state.prerequisites} />
        )
      ) : null}
    </DashboardFrame>
  );
}

/**
 * HrDashboardSection — tampilan dashboard HR Admin.
 * Presentasi murni; state & service disuplai container (folder /hr_admin/dashboard).
 *
 * Dashboard disusun dari 4 blok independen — ringkasan cepat, statistik, grafik,
 * dan aktivitas terbaru. Tiap blok menangani pending/error/kosong sendiri lewat
 * DashboardBlock sehingga satu kegagalan tidak mengganggu blok lain.
 */
export function HrDashboardSection({ state, service }: HrDashboardSectionProps) {
  // service disiapkan untuk aksi masa depan (mis. buka daftar pengajuan).
  void service;

  return (
    <section className="flex flex-col gap-4 sm:gap-6">
      <DashboardHeader
        title={state.userName ? `Halo, ${state.userName}` : 'Dashboard'}
        subtitle={`Ringkasan aktivitas Anda sebagai ${DASHBOARD_ROLE_LABELS.HR_ADMIN.toLowerCase()} di SIMAD.`}
      />

      <DashboardBlock
        block={state.hr}
        fallback={
          <DashboardLoading count={6} columns="@3xl/main:grid-cols-3 @wide/main:grid-cols-6" />
        }
      >
        {(data) => <HrOverview data={data} />}
      </DashboardBlock>

      <DashboardBlock block={state.statistics} fallback={<StatisticsSkeleton />}>
        {(data) => <StatisticsGrid data={data} />}
      </DashboardBlock>

      <DashboardBlock block={state.charts} fallback={<ChartsSkeleton />}>
        {(data) => <HrChartsSection charts={data} />}
      </DashboardBlock>

      <DashboardBlock block={state.recentActivities} fallback={<RecentActivitySkeleton />}>
        {(data) => <RecentActivityList items={data} />}
      </DashboardBlock>
    </section>
  );
}

/**
 * SupervisorDashboardSection — tampilan dashboard supervisor.
 * Presentasi murni; state & service disuplai container (folder /supervisor/dashboard).
 */
export function SupervisorDashboardSection({ state, service }: SupervisorDashboardSectionProps) {
  return (
    <DashboardFrame
      userName={state.userName}
      subtitle={`Ringkasan aktivitas Anda sebagai ${DASHBOARD_ROLE_LABELS.SUPERVISOR.toLowerCase()} di SIMAD.`}
      isPending={state.isPending}
      isError={state.isError}
      errorMessage={state.errorMessage}
      onRetry={service.onRetry}
      hasData={state.data !== null}
      skeletonCount={4}
      skeletonColumns="@4xl/main:grid-cols-4"
    >
      {state.data ? (
        <>
          <SupervisorOverview data={state.data} />
          <SupervisorAttendanceChart data={state.data} />
          <SupervisorTrendCharts trend7={state.trend7} trend30={state.trend30} />
        </>
      ) : null}
    </DashboardFrame>
  );
}
