'use client';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Loader2,
  LogIn,
  LogOut,
  MapPin,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import Link from 'next/link';

import { PhantomSkeleton } from '@/components/atoms/PhantomSkeleton';
import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/atoms/card';
import { AttendanceCorrectionDialog } from '@/components/organisms/attendance/AttendanceCorrectionDialog';
import { AttendanceMethodBadge } from '@/components/organisms/attendance/AttendanceMethodBadge';
import { CorrectionStatusDialog } from '@/components/organisms/attendance/CorrectionStatusDialog';
import { formatMinutes } from '@/components/organisms/attendance/attendance-format';
import type { AttendanceDetailResponse } from '@/types/api/attendance.types';
import {
  type AttendanceCorrectionItem,
  AttendanceCorrectionType,
} from '@/types/api/correction.types';
import { getAttendanceStatusVariant } from '@/utils/attendance-status';
import { dateKey } from '@/utils/date-utils';
import { getAttendanceStatusLabel } from '@/utils/status-labels';
import { formatDate, formatDistanceMeter, formatTime } from '@/utils/string.format';
import { FileEdit } from 'lucide-react';
import { useState } from 'react';

const AttendanceMap = dynamic(
  () => import('@/components/organisms/attendance/AttendanceMap').then((mod) => mod.AttendanceMap),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-64 w-full flex-col items-center justify-center gap-2 rounded-xl border border-border bg-muted/30 text-sm text-muted-foreground sm:h-72">
        <Loader2 className="size-6 animate-spin text-primary" />
        <span>Memuat peta interaktif…</span>
      </div>
    ),
  },
);

/** State yang disuplai container — section murni presentasi. */
export interface AttendanceDetailSectionState {
  isPending: boolean;
  isError: boolean;
  errorMessage?: string;
  detail: AttendanceDetailResponse | null;
  correction?: AttendanceCorrectionItem | null;
  isCancellingCorrection?: boolean;
}

export interface AttendanceDetailSectionService {
  onCancelCorrection?: (correctionId: string) => Promise<boolean>;
  onRetry?: () => void;
}

export interface AttendanceDetailSectionProps {
  state: AttendanceDetailSectionState;
  service?: AttendanceDetailSectionService;
}

const DETAIL_SKELETON_IDS = ['d1', 'd2', 'd3', 'd4', 'd5', 'd6'];

/** Fallback skeleton untuk Suspense di halaman detail. */
export function AttendanceDetailFallback() {
  return (
    <PhantomSkeleton loading>
      <Card>
        <CardContent className="flex flex-col gap-4 p-6">
          {DETAIL_SKELETON_IDS.map((id) => (
            <div key={id} className="h-4 rounded bg-muted" />
          ))}
        </CardContent>
      </Card>
    </PhantomSkeleton>
  );
}

function DetailError({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" />
        <div className="flex min-w-0 flex-col gap-1">
          <p className="font-medium text-destructive">Gagal memuat detail absensi</p>
          <p className="break-words text-muted-foreground">
            {message ?? 'Silakan muat ulang halaman untuk mencoba lagi.'}
          </p>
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

function CheckPointCard({
  title,
  icon: Icon,
  time,
  status,
  method,
  log,
}: {
  title: string;
  icon: typeof LogIn;
  time: string | null;
  status: string | null;
  method?: string | null;
  log?: {
    insideGeofence: boolean | null;
    distanceMeter: number | null;
    accuracyMeter: number | null;
  } | null;
}) {
  const valid = status !== 'ABSENT' && status !== 'INVALID';

  return (
    <Card>
      <CardHeader className="space-y-0.5">
        <CardTitle className="flex items-center gap-2 text-base">
          <Icon className={`size-4 ${valid ? 'text-emerald-500' : 'text-red-500'}`} />
          {title}
        </CardTitle>
        <CardDescription className="flex flex-wrap items-center gap-1.5">
          {status ? (
            <Badge variant={getAttendanceStatusVariant(status)}>
              {getAttendanceStatusLabel(status)}
            </Badge>
          ) : (
            'Belum tercatat'
          )}
          <AttendanceMethodBadge method={method} />
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2 text-sm">
        <div className="flex items-center gap-2">
          <Clock className="size-4 shrink-0 text-muted-foreground" />
          <span className="text-lg font-semibold">{formatTime(time)}</span>
        </div>
        {log ? (
          <div className="flex flex-col gap-1.5 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <MapPin className="size-3.5" />
              {log.insideGeofence ? 'Di dalam area kantor' : 'Di luar area kantor'}
            </span>
            <span className="flex items-center gap-1.5">
              Jarak {formatDistanceMeter(log.distanceMeter)} · Akurasi{' '}
              {formatDistanceMeter(log.accuracyMeter)}
            </span>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

export function AttendanceDetailSection({ state, service }: AttendanceDetailSectionProps) {
  const { detail, correction } = state;
  const [isCorrectionOpen, setIsCorrectionOpen] = useState(false);
  const [isStatusOpen, setIsStatusOpen] = useState(false);
  const checkInLog = detail?.logs?.find((log) => log.action === 'CHECK_IN');
  const checkOutLog = detail?.logs?.find((log) => log.action === 'CHECK_OUT');

  const todayKey = dateKey(new Date());
  const rawStatus = detail?.attendanceStatus as string | null | undefined;
  const canRequestCorrection = Boolean(
    detail &&
      rawStatus !== 'HOLIDAY' &&
      rawStatus !== 'WEEKEND' &&
      dateKey(detail.attendanceDate) <= todayKey,
  );
  const defaultCorrectionType =
    detail?.attendanceStatus === 'ABSENT' || detail?.attendanceStatus === 'INVALID'
      ? AttendanceCorrectionType.INVALID_OVERRIDE
      : detail?.checkInAt && !detail?.checkOutAt
        ? AttendanceCorrectionType.CHECK_OUT
        : AttendanceCorrectionType.BOTH;

  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            asChild
            aria-label="Kembali ke riwayat"
            className="size-9 pointer-coarse:size-11 shrink-0"
          >
            <Link href="/intern/history">
              <ArrowLeft />
            </Link>
          </Button>
          <div className="flex min-w-0 flex-col gap-0.5">
            <h1 className="text-2xl font-semibold tracking-tight">Detail Absensi</h1>
            <p className="text-sm text-muted-foreground">
              {detail ? formatDate(detail.attendanceDate) : 'Kembali ke riwayat absensi Anda.'}
            </p>
          </div>
        </div>

        {canRequestCorrection &&
          (correction?.status === 'PENDING' ? (
            <Button
              variant="outline"
              className="w-full sm:w-auto min-h-9 pointer-coarse:min-h-11 flex items-center gap-1.5 border-amber-500/40 bg-amber-500/10 text-amber-800 hover:bg-amber-500/20 dark:text-amber-300"
              onClick={() => setIsStatusOpen(true)}
            >
              <Clock className="size-4" />
              Menunggu Review Koreksi
            </Button>
          ) : (
            <Button
              variant="outline"
              className="w-full sm:w-auto min-h-9 pointer-coarse:min-h-11 flex items-center gap-1.5"
              onClick={() => setIsCorrectionOpen(true)}
            >
              <FileEdit className="size-4" />
              {correction?.status === 'REJECTED' ? 'Ajukan Ulang Koreksi' : 'Ajukan Koreksi'}
            </Button>
          ))}
      </header>

      {state.isPending ? (
        <AttendanceDetailFallback />
      ) : state.isError ? (
        <DetailError message={state.errorMessage} onRetry={service?.onRetry} />
      ) : !detail ? (
        <div className="flex items-start gap-3 rounded-xl border p-4 text-sm text-muted-foreground">
          Data absensi tidak ditemukan.
        </div>
      ) : (
        <>
          {/* Ringkasan */}
          <Card>
            <CardHeader className="flex flex-wrap flex-row items-start justify-between gap-3">
              <div className="flex flex-col gap-1">
                <CardTitle className="flex items-center gap-2">
                  <CalendarCheck className="size-4 text-primary" />
                  Ringkasan Kehadiran
                </CardTitle>
                <CardDescription>{formatDate(detail.attendanceDate)}</CardDescription>
              </div>
              <Badge variant={getAttendanceStatusVariant(detail.attendanceStatus)}>
                {getAttendanceStatusLabel(detail.attendanceStatus)}
              </Badge>
            </CardHeader>
            <CardContent className="flex flex-col gap-2 text-sm">
              <div className="flex items-center gap-2">
                {detail.attendanceStatus === 'ABSENT' || detail.attendanceStatus === 'INVALID' ? (
                  <XCircle className="size-4 text-red-500" />
                ) : (
                  <CheckCircle2 className="size-4 text-emerald-500" />
                )}
                <span>
                  Total jam kerja:{' '}
                  <span className="font-medium">{formatMinutes(detail.totalWorkMinutes)}</span>
                </span>
              </div>
              {detail.notes ? (
                <p className="text-xs text-muted-foreground">Catatan: {detail.notes}</p>
              ) : null}
            </CardContent>
          </Card>

          {/* Check-in / check-out */}
          <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
            <CheckPointCard
              title="Masuk"
              icon={LogIn}
              time={detail.checkInAt}
              status={detail.checkInStatus}
              method={detail.checkInMethod}
              log={checkInLog}
            />
            <CheckPointCard
              title="Pulang"
              icon={LogOut}
              time={detail.checkOutAt}
              status={detail.checkOutStatus}
              method={detail.checkOutMethod}
              log={checkOutLog}
            />
          </div>

          {/* Peta Lokasi Geofence jika data kantor tersedia */}
          {detail.office && detail.office.latitude != null && detail.office.longitude != null && (
            <Card>
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <MapPin className="size-4 shrink-0 text-primary" />
                    Peta Validasi Lokasi Presensi
                  </CardTitle>
                  <Badge variant="outline" className="text-xs whitespace-normal break-words">
                    {detail.office.name}
                  </Badge>
                </div>
                <CardDescription>
                  Visualisasi titik lokasi kantor PLN ({detail.office.radiusMeter} m) dan koordinat
                  GPS saat presensi dilakukan.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <AttendanceMap
                  officeLatitude={detail.office.latitude}
                  officeLongitude={detail.office.longitude}
                  officeRadiusMeter={detail.office.radiusMeter}
                  officeName={detail.office.name}
                  userLatitude={checkInLog?.latitude ?? checkOutLog?.latitude}
                  userLongitude={checkInLog?.longitude ?? checkOutLog?.longitude}
                  userAccuracyMeter={checkInLog?.accuracyMeter ?? checkOutLog?.accuracyMeter}
                  isInsideGeofence={
                    checkInLog?.insideGeofence ?? checkOutLog?.insideGeofence ?? false
                  }
                  distanceMeter={checkInLog?.distanceMeter ?? checkOutLog?.distanceMeter}
                />
              </CardContent>
            </Card>
          )}

          {/* Riwayat log */}
          <Card>
            <CardHeader className="space-y-0.5">
              <CardTitle className="flex items-center gap-2 text-base">
                <Clock className="size-4 text-primary" />
                Riwayat Absen
              </CardTitle>
              <CardDescription>Waktu dan lokasi tercatatnya aktivitas absen Anda.</CardDescription>
            </CardHeader>
            <CardContent>
              {detail.logs && detail.logs.length > 0 ? (
                <ol className="flex flex-col gap-3">
                  {detail.logs.map((log) => (
                    <li
                      key={log.id}
                      className="flex items-start gap-3 rounded-xl border bg-muted/30 p-3 text-sm"
                    >
                      <span
                        className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full ${
                          log.action === 'CHECK_IN'
                            ? 'bg-emerald-500/10 text-emerald-600'
                            : 'bg-primary/10 text-primary'
                        }`}
                      >
                        {log.action === 'CHECK_IN' ? (
                          <LogIn className="size-3.5" />
                        ) : (
                          <LogOut className="size-3.5" />
                        )}
                      </span>
                      <div className="flex flex-col gap-1">
                        <p className="font-medium">
                          {log.action === 'CHECK_IN' ? 'Masuk' : 'Pulang'}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(log.createdAt).toLocaleString('id-ID', {
                            day: '2-digit',
                            month: 'long',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <MapPin className="size-3" />
                            {log.insideGeofence ? 'Di dalam area' : 'Di luar area'} ·{' '}
                            {formatDistanceMeter(log.distanceMeter)}
                          </span>
                          <span>
                            Akurasi {formatDistanceMeter(log.accuracyMeter)}
                            {log.fakeGpsDetected ? ' · Terdeteksi GPS palsu' : ''}
                          </span>
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Belum ada log absen tercatat pada hari ini.
                </p>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {detail && (
        <>
          <AttendanceCorrectionDialog
            open={isCorrectionOpen}
            onOpenChange={setIsCorrectionOpen}
            initialAttendanceId={detail.id}
            initialDate={detail.attendanceDate}
            initialCorrectionType={defaultCorrectionType}
            previousRejectionNote={
              correction?.status === 'REJECTED' && correction.supervisorNotes
                ? {
                    notes: correction.supervisorNotes,
                    reviewerName: correction.reviewedBy?.fullName,
                  }
                : null
            }
          />
          <CorrectionStatusDialog
            open={isStatusOpen}
            onOpenChange={setIsStatusOpen}
            correction={correction ?? null}
            attendanceDate={detail.attendanceDate}
            isCancelling={state.isCancellingCorrection}
            onCancel={service?.onCancelCorrection}
            onResubmit={() => setIsCorrectionOpen(true)}
          />
        </>
      )}
    </section>
  );
}
