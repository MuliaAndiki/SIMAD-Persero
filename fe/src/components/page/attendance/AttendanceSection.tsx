import { PhantomSkeleton } from "@/components/atoms/PhantomSkeleton";
import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/atoms/card";
import { StatCard } from "@/components/organisms/dashboard/StatCard";
import { AttendanceMethodBadge } from "@/components/organisms/attendance/AttendanceMethodBadge";
import { DEFAULT_ATTENDANCE_HOURS } from "@/constants/attendance.constants";
import type {
  AttendanceOfficeInfo,
  AttendanceResponse,
  AttendanceSettingInfo,
  AttendanceSummaryResponse,
} from "@/types/api/attendance.types";
import { getAttendanceStatusVariant } from "@/utils/attendance-status";
import { getAttendanceStatusLabel } from "@/utils/status-labels";
import { formatDate, formatTime } from "@/utils/string.format";
import {
  AlertTriangle,
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  Clock,
  History,
  LogIn,
  LogOut,
  MapPin,
  RotateCcw,
  XCircle,
} from "lucide-react";
import Link from "next/link";

/** State yang disuplai container — section murni presentasi. */
export interface AttendanceSectionState {
  isPending: boolean;
  isError: boolean;
  errorMessage?: string;
  userName?: string;
  today: AttendanceResponse | null;
  summary: AttendanceSummaryResponse | null;
  history: AttendanceResponse[];
  isCheckInPending: boolean;
  isCheckOutPending: boolean;
  office?: AttendanceOfficeInfo | null;
  setting?: AttendanceSettingInfo | null;
}

/** Aksi dari container (geolokasi + mutation) — section hanya memanggil. */
export interface AttendanceSectionService {
  onCheckIn: () => void;
  onCheckOut: () => void;
  onRetry?: () => void;
}

/** Kartu placeholder skeleton — kunci statis agar tidak memakai indeks array. */
const PLACEHOLDER_STATS = Array.from({ length: 6 }, (_, i) => ({
  id: `stat-skeleton-${i}`,
}));

/** Skeleton loading — PhantomSkeleton menimpa kartu statistik dengan shimmer. */
function AttendanceLoading() {
  return (
    <PhantomSkeleton loading>
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 @3xl/main:grid-cols-3 @wide/main:grid-cols-6">
        {PLACEHOLDER_STATS.map((card) => (
          <StatCard
            key={card.id}
            icon={Clock}
            label="Memuat data…"
            value="0"
            tone="muted"
          />
        ))}
      </div>
    </PhantomSkeleton>
  );
}

/** Pesan error — tampil jika salah satu query absensi gagal. */
function AttendanceError({
  message,
  onRetry,
}: {
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" />
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="font-medium text-foreground">
            Gagal memuat data absensi
          </span>
          <span className="break-words text-muted-foreground">
            {message ||
              "Terjadi kesalahan saat mengambil data. Silakan coba lagi."}
          </span>
        </div>
      </div>
      {onRetry && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onRetry}
          className="min-h-9 bg-background text-foreground pointer-coarse:min-h-11"
        >
          <RotateCcw className="mr-1.5 size-3.5" />
          Coba Lagi
        </Button>
      )}
    </div>
  );
}

/** Header halaman absensi. */
function AttendanceHeader({ userName }: { userName?: string }) {
  return (
    <header className="flex flex-col gap-1">
      <h1 className="text-xl font-bold text-foreground sm:text-2xl">
        {userName ? `Halo, ${userName}` : "Absensi"}
      </h1>
      <p className="text-sm text-muted-foreground">
        Kelola kehadiran harian Anda dengan check-in dan check-out berbasis
        lokasi kantor.
      </p>
    </header>
  );
}

/** Kartu status hari ini + aksi check-in/check-out. */
function TodayCard({
  today,
  office,
  setting,
  isCheckInPending,
  isCheckOutPending,
  onCheckIn,
  onCheckOut,
}: {
  today: AttendanceResponse | null;
  office?: AttendanceOfficeInfo | null;
  setting?: AttendanceSettingInfo | null;
  isCheckInPending: boolean;
  isCheckOutPending: boolean;
  onCheckIn: () => void;
  onCheckOut: () => void;
}) {
  const canCheckIn = !today || !today.checkInAt;
  const canCheckOut = Boolean(today?.checkInAt) && !today?.checkOutAt;
  const hasAttendanceRecord = Boolean(today && (today.id || today.checkInAt));
  const checkInStart =
    setting?.checkInStart ?? DEFAULT_ATTENDANCE_HOURS.checkInStart;
  const checkInEnd = setting?.checkInEnd ?? DEFAULT_ATTENDANCE_HOURS.checkInEnd;
  const lateAfter = setting?.lateAfter ?? DEFAULT_ATTENDANCE_HOURS.lateAfter;
  const checkOutStart =
    setting?.checkOutStart ?? DEFAULT_ATTENDANCE_HOURS.checkOutStart;
  const checkOutEnd =
    setting?.checkOutEnd ?? DEFAULT_ATTENDANCE_HOURS.checkOutEnd;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CalendarCheck className="size-4 text-primary" />
          Absensi Hari Ini
        </CardTitle>
        <CardDescription>
          {formatDate(today?.attendanceDate ?? null)}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {hasAttendanceRecord && today ? (
          <div className="flex flex-col gap-3 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Check-in</span>
              <span className="flex flex-wrap items-center justify-end gap-1.5 font-medium text-foreground">
                {formatTime(today.checkInAt)}
                <AttendanceMethodBadge method={today.checkInMethod} />
                <Badge
                  variant={getAttendanceStatusVariant(today.checkInStatus)}
                >
                  {getAttendanceStatusLabel(today.checkInStatus)}
                </Badge>
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Check-out</span>
              <span className="flex flex-wrap items-center justify-end gap-1.5 font-medium text-foreground">
                {formatTime(today.checkOutAt)}
                <AttendanceMethodBadge method={today.checkOutMethod} />
                <Badge
                  variant={getAttendanceStatusVariant(today.checkOutStatus)}
                >
                  {getAttendanceStatusLabel(today.checkOutStatus)}
                </Badge>
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
              <span className="text-muted-foreground">Status</span>
              <Badge
                variant={getAttendanceStatusVariant(today.attendanceStatus)}
              >
                {getAttendanceStatusLabel(today.attendanceStatus)}
              </Badge>
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Belum ada absensi hari ini. Silakan lakukan check-in.
          </p>
        )}

        {/* Aksi utama Check-in / Check-out diprioritaskan di atas agar langsung terjangkau di mobile */}
        <div className="mt-4 flex flex-col gap-2.5 border-t border-border pt-3.5">
          <div className="flex flex-wrap items-center gap-2">
            {canCheckIn ? (
              <Button
                onClick={onCheckIn}
                disabled={isCheckInPending}
                className="min-h-11 w-full @xl/main:w-auto font-semibold"
              >
                <LogIn />
                {isCheckInPending ? "Memproses…" : "Check-in Sekarang"}
              </Button>
            ) : null}
            {canCheckOut ? (
              <Button
                variant="secondary"
                onClick={onCheckOut}
                disabled={isCheckOutPending}
                className="min-h-11 w-full @xl/main:w-auto font-semibold"
              >
                <LogOut />
                {isCheckOutPending ? "Memproses…" : "Check-out Sekarang"}
              </Button>
            ) : null}
            {!canCheckIn && !canCheckOut ? (
              <p className="text-sm text-muted-foreground">
                Absensi hari ini telah selesai. Terima kasih!
              </p>
            ) : null}
          </div>
          <p className="flex items-center gap-2 text-xs text-muted-foreground">
            <MapPin className="size-3.5 shrink-0 text-primary" />
            Pastikan GPS aktif dan Anda berada di area kantor penempatan.
          </p>
        </div>

        {/* Informasi Jadwal & Lokasi Kantor */}
        <div className="mt-3.5 flex flex-col gap-1.5 rounded-lg border border-border bg-muted/20 p-3 text-xs text-muted-foreground">
          <div className="flex items-center gap-1.5 font-medium text-foreground">
            <Clock className="size-3.5 text-primary" />
            <span>Ketentuan Jam & Lokasi Absensi SIMAD:</span>
          </div>
          <div className="grid grid-cols-1 gap-1.5 @xl/main:grid-cols-2">
            <span>
              • Check-in:{" "}
              <strong className="text-foreground">
                {formatTime(checkInStart)} - {formatTime(checkInEnd)} WIB
              </strong>{" "}
              (Tepat waktu s.d. {formatTime(lateAfter)})
            </span>
            <span>
              • Check-out:{" "}
              <strong className="text-foreground">
                {formatTime(checkOutStart)} - {formatTime(checkOutEnd)} WIB
              </strong>
            </span>
          </div>
          {office ? (
            <div className="mt-1 flex items-center gap-1.5 border-t border-border/60 pt-2 text-xs text-foreground">
              <MapPin className="size-3.5 shrink-0 text-primary" />
              <span className="font-medium break-words">{office.name}</span>
              <span className="text-muted-foreground">
                ({office.radiusMeter}m radius)
              </span>
            </div>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}

/** Ringkasan bulanan — enam kartu statistik High-Density. */
function SummaryGrid({
  summary,
}: {
  summary: AttendanceSummaryResponse | null;
}) {
  if (!summary) return null;

  return (
    <div className="grid grid-cols-2 gap-2.5 sm:gap-3 @3xl/main:grid-cols-3 @wide/main:grid-cols-6">
      <StatCard
        icon={CalendarCheck}
        label="Total Hari"
        value={summary.total}
        description="Hari kerja terdata"
        tone="primary"
      />
      <StatCard
        icon={CheckCircle2}
        label="Hadir Tepat"
        value={summary.present}
        description="Presensi terverifikasi"
        tone="success"
      />
      <StatCard
        icon={Clock}
        label="Terlambat"
        value={summary.late}
        description="Lewat toleransi masuk"
        tone={summary.late > 0 ? "warning" : "muted"}
      />
      <StatCard
        icon={CalendarClock}
        label="Menunggu Review"
        value={summary.pendingReview}
        description="Pengajuan koreksi"
        tone={summary.pendingReview > 0 ? "warning" : "muted"}
      />
      <StatCard
        icon={XCircle}
        label="Tidak Hadir"
        value={summary.absent}
        description="Tanpa keterangan"
        tone={summary.absent > 0 ? "destructive" : "muted"}
      />
      <StatCard
        icon={AlertTriangle}
        label="Tidak Valid"
        value={summary.invalid}
        description="Di luar geofence / GPS"
        tone={summary.invalid > 0 ? "destructive" : "muted"}
      />
    </div>
  );
}

/** Riwayat kehadiran terbaru (GET /attendance/me). */
function HistoryCard({ history }: { history: AttendanceResponse[] }) {
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <div>
          <CardTitle className="flex items-center gap-2">
            <History className="size-4 text-primary" />
            Riwayat Kehadiran
          </CardTitle>
          <CardDescription>10 catatan absensi terbaru Anda.</CardDescription>
        </div>
        <Button
          asChild
          variant="outline"
          size="sm"
          className="min-h-9 pointer-coarse:min-h-11"
        >
          <Link href="/intern/history">Lihat Kalender</Link>
        </Button>
      </CardHeader>
      <CardContent>
        {history.length > 0 ? (
          <ul className="flex flex-col divide-y divide-border">
            {history.map((item) => (
              <li
                key={item.id}
                className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-foreground">
                    {formatDate(item.attendanceDate)}
                  </span>
                  <Badge
                    variant={getAttendanceStatusVariant(item.attendanceStatus)}
                  >
                    {getAttendanceStatusLabel(item.attendanceStatus)}
                  </Badge>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                  <span>Masuk: {formatTime(item.checkInAt)}</span>
                  <span>Keluar: {formatTime(item.checkOutAt)}</span>
                  {item.totalWorkMinutes != null ? (
                    <span>
                      Durasi: {Math.floor(item.totalWorkMinutes / 60)}j{" "}
                      {item.totalWorkMinutes % 60}m
                    </span>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">
            Belum ada riwayat kehadiran.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

/**
 * AttendanceSection — halaman absensi peserta magang (GET /attendance/*).
 * Presentasi murni; state & service disuplai container (folder (private)/attendance).
 */
export function AttendanceSection({
  state,
  service,
}: {
  state: AttendanceSectionState;
  service: AttendanceSectionService;
}) {
  const hasData =
    state.today !== null || state.summary !== null || state.history.length > 0;

  return (
    <section className="flex flex-col gap-4 sm:gap-6">
      <AttendanceHeader userName={state.userName} />

      {state.isPending ? <AttendanceLoading /> : null}
      {!state.isPending && state.isError ? (
        <AttendanceError
          message={state.errorMessage}
          onRetry={service.onRetry}
        />
      ) : null}
      {!state.isPending && !state.isError && hasData ? (
        <div className="flex flex-col gap-4 sm:gap-6">
          <div className="order-2 @4xl/main:order-1">
            <SummaryGrid summary={state.summary} />
          </div>
          <div className="order-1 grid grid-cols-1 gap-4 sm:gap-6 @4xl/main:order-2 @4xl/main:grid-cols-2">
            <TodayCard
              today={state.today}
              office={state.office}
              setting={state.setting}
              isCheckInPending={state.isCheckInPending}
              isCheckOutPending={state.isCheckOutPending}
              onCheckIn={service.onCheckIn}
              onCheckOut={service.onCheckOut}
            />
            <HistoryCard history={state.history} />
          </div>
        </div>
      ) : null}
      {!state.isPending && !state.isError && !hasData ? (
        <p className="text-sm text-muted-foreground">
          Belum ada data untuk ditampilkan.
        </p>
      ) : null}
    </section>
  );
}
