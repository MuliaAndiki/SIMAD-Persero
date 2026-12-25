import { PhantomSkeleton } from '@/components/atoms/PhantomSkeleton';
import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/atoms/card';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/atoms/tooltip';
import { AttendanceCorrectionDialog } from '@/components/organisms/attendance/AttendanceCorrectionDialog';
import { AttendanceMethodPair } from '@/components/organisms/attendance/AttendanceMethodBadge';
import { CorrectionStatusDialog } from '@/components/organisms/attendance/CorrectionStatusDialog';
import Api from '@/services/props.service';
import type { AttendanceResponse } from '@/types/api/attendance.types';
import {
  type AttendanceCorrectionItem,
  AttendanceCorrectionType,
} from '@/types/api/correction.types';
import { buildWorkdays, dateKey } from '@/utils/date-utils';
import { formatTime } from '@/utils/string.format';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  CalendarOff,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  FileEdit,
  LogIn,
  LogOut,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';

/** State yang disuplai container — section murni presentasi. */
export interface HistorySectionState {
  isPending: boolean;
  isError: boolean;
  errorMessage?: string;
  month: number;
  year: number;
  records: AttendanceResponse[];
  corrections?: AttendanceCorrectionItem[];
  isCancellingCorrection?: boolean;
  /** Periode magang (untuk menentukan hari kerja yang wajib absen). */
  internshipStart?: string | null;
  internshipEnd?: string | null;
  internshipStatus?: string | null;
}

/** Aksi navigasi bulan & pembatalan koreksi dari container. */
export interface HistorySectionService {
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onCurrentMonth: () => void;
  onCancelCorrection?: (correctionId: string) => Promise<boolean>;
  onRetry?: () => void;
}

export interface HistorySectionProps {
  state: HistorySectionState;
  service: HistorySectionService;
}

const DAY_SHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const WORKDAY_HEADERS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'];
const FIRST_DAY_COL_START: Record<number, string> = {
  1: 'col-start-1',
  2: 'col-start-2',
  3: 'col-start-3',
  4: 'col-start-4',
  5: 'col-start-5',
};
const MONTH_NAME = [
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

/** Warna & label kartu hari: hijau masuk / merah tidak masuk / kuning belum absen / netral libur. */
type DayCardKind = 'present' | 'absent' | 'pending' | 'holiday';

function dayCardKind(
  record: AttendanceResponse | undefined,
  dayKey: string,
  todayKey: string,
): DayCardKind {
  if (!record) return 'pending';

  const status = record.attendanceStatus as string | null;
  if (status === 'HOLIDAY' || status === 'WEEKEND') {
    return 'holiday';
  }

  const isRedStatus =
    status === 'ABSENT' ||
    status === 'INVALID' ||
    record.checkInStatus === 'ABSENT' ||
    record.checkInStatus === 'INVALID';

  if (isRedStatus) {
    // Record ABSENT pra-generasi untuk tanggal mendatang tetap ditampilkan sebagai Belum Absen
    if (dayKey > todayKey && !record.checkInAt && !record.checkOutAt) {
      return 'pending';
    }
    return 'absent';
  }

  return 'present';
}

/** Peta koreksi per attendanceId — prioritaskan PENDING, fallback ke pengajuan terbaru. */
function buildCorrectionMap(
  corrections: AttendanceCorrectionItem[],
): Map<string, AttendanceCorrectionItem> {
  const map = new Map<string, AttendanceCorrectionItem>();
  for (const item of corrections) {
    const existing = map.get(item.attendanceId);
    if (!existing) {
      map.set(item.attendanceId, item);
    } else if (item.status === 'PENDING' && existing.status !== 'PENDING') {
      map.set(item.attendanceId, item);
    }
  }
  return map;
}

const DAY_CARD_STYLE: Record<DayCardKind, { card: string; text: string; label: string }> = {
  present: {
    card: 'border-emerald-500/40 bg-emerald-500/5 hover:bg-emerald-500/10',
    text: 'text-emerald-600',
    label: 'Masuk',
  },
  absent: {
    card: 'border-red-500/40 bg-red-500/5 hover:bg-red-500/10',
    text: 'text-red-600',
    label: 'Tidak Masuk',
  },
  pending: {
    card: 'border-amber-500/40 bg-amber-500/5',
    text: 'text-amber-600',
    label: 'Belum Absen',
  },
  holiday: {
    card: 'border-border/60 bg-muted/30',
    text: 'text-muted-foreground',
    label: 'Hari Libur',
  },
};

const SKELETON_IDS = ['s1', 's2', 's3', 's4', 's5', 's6'];

function HistoryLoading() {
  return (
    <PhantomSkeleton loading>
      <Card>
        <CardContent className="flex flex-col gap-4 p-6">
          {SKELETON_IDS.map((id) => (
            <div key={id} className="h-16 rounded bg-muted" />
          ))}
        </CardContent>
      </Card>
    </PhantomSkeleton>
  );
}

function HistoryError({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" />
        <div className="flex min-w-0 flex-col gap-1">
          <p className="font-medium text-destructive">Gagal memuat riwayat absensi</p>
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

/** Legenda warna kartu. */
function Legend({
  counts,
}: {
  counts: { present: number; absent: number; pending: number; holiday: number };
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
      <span className="flex items-center gap-1.5">
        <span className="size-2.5 rounded-full bg-emerald-500" />
        Masuk ({counts.present})
      </span>
      <span className="flex items-center gap-1.5">
        <span className="size-2.5 rounded-full bg-red-500" />
        Tidak Masuk ({counts.absent})
      </span>
      <span className="flex items-center gap-1.5">
        <span className="size-2.5 rounded-full bg-amber-500" />
        Belum Absen ({counts.pending})
      </span>
      {counts.holiday > 0 && (
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-muted-foreground/50" />
          Hari Libur ({counts.holiday})
        </span>
      )}
    </div>
  );
}

/** Kartu satu hari absensi — hijau/merah/kuning/libur dengan aksi koreksi langsung pada kartu merah. */
function DayCard({
  dayNumber,
  date,
  kind,
  record,
  correction,
  onRequestCorrection,
  onViewCorrectionStatus,
}: {
  dayNumber: number;
  date: Date;
  kind: DayCardKind;
  record?: AttendanceResponse;
  correction?: AttendanceCorrectionItem;
  onRequestCorrection: (
    record: AttendanceResponse,
    rejectedCorrection?: AttendanceCorrectionItem,
  ) => void;
  onViewCorrectionStatus: (
    record: AttendanceResponse,
    correction: AttendanceCorrectionItem,
  ) => void;
}) {
  const style = DAY_CARD_STYLE[kind];
  const dayName = DAY_SHORT[date.getDay()];
  const statusLabel =
    kind === 'absent' && record?.attendanceStatus === 'INVALID' ? 'Tidak Valid' : style.label;

  // Kartu hijau: seluruh kartu mengarah ke detail absensi
  if (kind === 'present' && record) {
    return (
      <Link href={`/intern/history/${record.id}`} className="block h-full">
        <div
          className={`flex h-full flex-col gap-1 rounded-xl border p-3 transition-colors ${style.card}`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-lg font-semibold leading-none">{dayNumber}</span>
            <span className={`text-xs font-medium ${style.text}`}>{dayName}</span>
          </div>

          <Badge variant="default" className="mt-1 w-fit">
            {statusLabel}
          </Badge>
          <AttendanceMethodPair
            checkInMethod={record.checkInMethod}
            checkOutMethod={record.checkOutMethod}
            className="mt-0.5"
          />

          <div className="mt-auto flex flex-col gap-1 pt-2 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <LogIn className="size-3" />
              {formatTime(record.checkInAt)}
            </span>
            <span className="flex items-center gap-1">
              <LogOut className="size-3" />
              {formatTime(record.checkOutAt)}
            </span>
            <span className="mt-1 flex items-center gap-1 font-medium text-foreground/80">
              Lihat detail <ArrowRight className="size-3" />
            </span>
          </div>
        </div>
      </Link>
    );
  }

  // Kartu merah: langsung menyediakan aksi ajukan koreksi / status koreksi pada kartu
  if (kind === 'absent' && record) {
    const isPendingCorrection = correction?.status === 'PENDING';
    const isRejectedCorrection = correction?.status === 'REJECTED';

    return (
      <div
        className={`flex h-full flex-col gap-1 rounded-xl border p-3 transition-colors ${style.card}`}
      >
        <div className="flex items-center justify-between gap-1">
          <span className="text-lg font-semibold leading-none">{dayNumber}</span>
          <div className="flex items-center gap-1">
            <span className={`text-xs font-medium ${style.text}`}>{dayName}</span>
            <Link
              href={`/intern/history/${record.id}`}
              aria-label={`Lihat detail absensi tanggal ${dayNumber}`}
              title="Lihat detail absensi"
              className="rounded p-0.5 text-muted-foreground/70 transition-colors hover:bg-red-500/15 hover:text-foreground"
            >
              <ArrowUpRight className="size-3.5" />
            </Link>
          </div>
        </div>

        <Badge variant="destructive" className="mt-1 w-fit">
          {statusLabel}
        </Badge>

        <div className="mt-1 flex flex-col gap-0.5 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <LogIn className="size-3" />
            {formatTime(record.checkInAt)}
          </span>
          <span className="flex items-center gap-1">
            <LogOut className="size-3" />
            {formatTime(record.checkOutAt)}
          </span>
        </div>

        <div className="mt-auto flex flex-col gap-1 pt-2">
          {isPendingCorrection && correction ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => onViewCorrectionStatus(record, correction)}
              className="min-h-8 pointer-coarse:min-h-10 h-auto w-full gap-1 border-amber-500/40 bg-amber-500/10 px-2 py-1 text-[11px] font-medium text-amber-800 hover:bg-amber-500/20 hover:text-amber-900 dark:text-amber-300 dark:hover:text-amber-200"
            >
              <Clock className="size-3 shrink-0" />
              <span className="truncate">Menunggu Review</span>
            </Button>
          ) : isRejectedCorrection && correction ? (
            <>
              {correction.supervisorNotes ? (
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        onClick={() => onViewCorrectionStatus(record, correction)}
                        className="flex min-h-8 pointer-coarse:min-h-10 items-center gap-1 text-left text-[11px] font-medium text-red-600 hover:underline dark:text-red-400"
                      >
                        <XCircle className="size-3 shrink-0" />
                        <span className="truncate">Koreksi ditolak</span>
                      </button>
                    </TooltipTrigger>
                    <TooltipContent className="max-w-xs">
                      <p className="text-xs">Catatan mentor: {correction.supervisorNotes}</p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              ) : (
                <span className="flex items-center gap-1 text-[11px] font-medium text-red-600 dark:text-red-400">
                  <XCircle className="size-3 shrink-0" />
                  Koreksi ditolak
                </span>
              )}
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => onRequestCorrection(record, correction)}
                className="min-h-8 pointer-coarse:min-h-10 h-auto w-full gap-1 border-red-500/40 bg-red-500/10 px-2 py-1 text-[11px] font-medium text-red-600 hover:bg-red-600 hover:text-white dark:text-red-400 dark:hover:text-white"
              >
                <FileEdit className="size-3 shrink-0" />
                <span className="truncate">Ajukan Ulang</span>
              </Button>
            </>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => onRequestCorrection(record)}
              className="min-h-8 pointer-coarse:min-h-10 h-auto w-full gap-1 border-red-500/40 bg-red-500/10 px-2 py-1 text-[11px] font-medium text-red-600 hover:bg-red-600 hover:text-white dark:text-red-400 dark:hover:text-white"
            >
              <FileEdit className="size-3 shrink-0" />
              <span className="truncate">Ajukan Koreksi</span>
            </Button>
          )}
        </div>
      </div>
    );
  }

  // Kartu hari libur
  if (kind === 'holiday') {
    return (
      <div className={`flex h-full flex-col gap-1 rounded-xl border p-3 ${style.card}`}>
        <div className="flex items-center justify-between gap-2">
          <span className="text-lg font-semibold leading-none text-muted-foreground">
            {dayNumber}
          </span>
          <span className={`text-xs font-medium ${style.text}`}>{dayName}</span>
        </div>

        <Badge variant="outline" className="mt-1 w-fit text-muted-foreground">
          {style.label}
        </Badge>

        <div className="mt-auto flex items-center gap-1 pt-2 text-xs text-muted-foreground">
          <CalendarOff className="size-3 shrink-0" />
          <span className="truncate">{record?.notes || 'Hari libur'}</span>
        </div>
      </div>
    );
  }

  // Kartu kuning (Belum Absen / hari mendatang)
  return (
    <div className={`flex h-full flex-col gap-1 rounded-xl border p-3 ${style.card}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-lg font-semibold leading-none">{dayNumber}</span>
        <span className={`text-xs font-medium ${style.text}`}>{dayName}</span>
      </div>

      <Badge variant="outline" className="mt-1 w-fit border-amber-500/40 text-amber-600">
        {style.label}
      </Badge>

      <div className="mt-auto flex items-center gap-1 pt-2 text-xs text-muted-foreground">
        <Clock className="size-3 shrink-0" />
        Belum ada absensi
      </div>
    </div>
  );
}

/** Presenter daftar ringkas harian untuk ponsel & tablet (<wide/main). */
function CompactDayCard({
  dayNumber,
  date,
  kind,
  record,
  correction,
  onRequestCorrection,
  onViewCorrectionStatus,
}: {
  dayNumber: number;
  date: Date;
  kind: DayCardKind;
  record?: AttendanceResponse;
  correction?: AttendanceCorrectionItem;
  onRequestCorrection: (
    record: AttendanceResponse,
    rejectedCorrection?: AttendanceCorrectionItem,
  ) => void;
  onViewCorrectionStatus: (
    record: AttendanceResponse,
    correction: AttendanceCorrectionItem,
  ) => void;
}) {
  const style = DAY_CARD_STYLE[kind];
  const dayName = DAY_SHORT[date.getDay()];
  const statusLabel =
    kind === 'absent' && record?.attendanceStatus === 'INVALID' ? 'Tidak Valid' : style.label;
  const isPendingCorrection = correction?.status === 'PENDING';
  const isRejectedCorrection = correction?.status === 'REJECTED';

  if (kind === 'present' && record) {
    return (
      <Link
        href={`/intern/history/${record.id}`}
        className={`flex items-center justify-between gap-3 rounded-xl border p-3 transition-colors hover:border-primary/40 ${style.card}`}
      >
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-bold text-foreground">
              {dayNumber} {dayName}
            </span>
            <Badge variant="default" className="text-[11px]">
              {statusLabel}
            </Badge>
            <AttendanceMethodPair
              checkInMethod={record.checkInMethod}
              checkOutMethod={record.checkOutMethod}
            />
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <LogIn className="size-3 shrink-0" />
              {formatTime(record.checkInAt)}
            </span>
            <span className="flex items-center gap-1">
              <LogOut className="size-3 shrink-0" />
              {formatTime(record.checkOutAt)}
            </span>
          </div>
        </div>
        <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
      </Link>
    );
  }

  return (
    <div className={`flex flex-col gap-2.5 rounded-xl border p-3 ${style.card}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-baseline gap-2">
          <span className="text-base font-bold text-foreground">{dayNumber}</span>
          <span className={`text-xs font-medium ${style.text}`}>{dayName}</span>
        </div>
        {kind === 'absent' ? (
          <Badge variant="destructive">{statusLabel}</Badge>
        ) : kind === 'pending' ? (
          <Badge
            variant="outline"
            className="border-amber-500/40 text-amber-700 dark:text-amber-300"
          >
            {statusLabel}
          </Badge>
        ) : (
          <Badge variant="outline" className="text-muted-foreground">
            {statusLabel}
          </Badge>
        )}
      </div>

      {record && kind === 'absent' ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <LogIn className="size-3.5 shrink-0" />
            Masuk: {formatTime(record.checkInAt)}
          </span>
          <span className="flex items-center gap-1">
            <LogOut className="size-3.5 shrink-0" />
            Pulang: {formatTime(record.checkOutAt)}
          </span>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">
          {kind === 'holiday' ? record?.notes || 'Hari libur' : 'Belum ada absensi'}
        </p>
      )}

      {kind === 'absent' && record ? (
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border/50 pt-2.5">
          <Button asChild size="sm" variant="ghost" className="min-h-11 gap-1.5">
            <Link href={`/intern/history/${record.id}`}>
              Detail
              <ArrowUpRight className="size-3.5" />
            </Link>
          </Button>

          {isPendingCorrection && correction ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => onViewCorrectionStatus(record, correction)}
              className="min-h-11 gap-1.5 border-amber-500/40 bg-amber-500/10 text-amber-800 hover:bg-amber-500/20 dark:text-amber-300"
            >
              <Clock className="size-3.5 shrink-0" />
              Menunggu Review
            </Button>
          ) : isRejectedCorrection && correction ? (
            <>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => onViewCorrectionStatus(record, correction)}
                className="min-h-11 gap-1 text-xs text-red-600 dark:text-red-400"
              >
                <XCircle className="size-3.5 shrink-0" />
                Catatan Penolakan
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => onRequestCorrection(record, correction)}
                className="min-h-11 gap-1.5 border-red-500/40 bg-red-500/10 text-red-700 hover:bg-red-600 hover:text-white dark:text-red-400"
              >
                <FileEdit className="size-3.5 shrink-0" />
                Ajukan Ulang
              </Button>
            </>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => onRequestCorrection(record)}
              className="min-h-11 gap-1.5 border-red-500/40 bg-red-500/10 text-red-700 hover:bg-red-600 hover:text-white dark:text-red-400"
            >
              <FileEdit className="size-3.5 shrink-0" />
              Ajukan Koreksi
            </Button>
          )}
        </div>
      ) : null}
    </div>
  );
}

export function HistorySection({ state, service }: HistorySectionProps) {
  const [isExporting, setIsExporting] = useState(false);
  const [correctionTarget, setCorrectionTarget] = useState<{
    record: AttendanceResponse;
    rejectedCorrection?: AttendanceCorrectionItem;
  } | null>(null);
  const [statusTarget, setStatusTarget] = useState<{
    record: AttendanceResponse;
    correction: AttendanceCorrectionItem;
  } | null>(null);

  const handleExport = async () => {
    try {
      setIsExporting(true);
      toast.loading('Sedang menyiapkan ekspor data absensi...', { id: 'export-attendance' });
      await Api.Attendance.DownloadExcel({
        month: state.month,
        year: state.year,
      });
      toast.success('Data absensi berhasil diekspor!', { id: 'export-attendance' });
    } catch (error) {
      console.error('Failed to export:', error);
      toast.error('Gagal mengekspor data absensi. Silakan coba lagi.', { id: 'export-attendance' });
    } finally {
      setIsExporting(false);
    }
  };

  const { month, year } = state;
  const records = Array.isArray(state.records) ? state.records : [];
  const corrections = Array.isArray(state.corrections) ? state.corrections : [];
  const todayKey = dateKey(new Date());

  const recordByKey = useMemo(() => {
    const map = new Map<string, AttendanceResponse>();
    for (const record of records) {
      const key = dateKey(record.attendanceDate);
      if (!map.has(key)) {
        map.set(key, record);
      }
    }
    return map;
  }, [records]);

  const correctionByAttendanceId = useMemo(() => buildCorrectionMap(corrections), [corrections]);

  const workdays = useMemo(
    () => buildWorkdays(month, year, state.internshipStart, state.internshipEnd),
    [month, year, state.internshipStart, state.internshipEnd],
  );

  const classifiedDays = useMemo(
    () =>
      workdays.map((day) => {
        const record = recordByKey.get(day.key);
        const kind = dayCardKind(record, day.key, todayKey);
        return { day, record, kind };
      }),
    [workdays, recordByKey, todayKey],
  );

  const legendCounts = useMemo(() => {
    const counts = { present: 0, absent: 0, pending: 0, holiday: 0 };
    for (const item of classifiedDays) {
      counts[item.kind] += 1;
    }
    return counts;
  }, [classifiedDays]);

  const isCurrentMonth = month === new Date().getMonth() + 1 && year === new Date().getFullYear();

  const handleRequestCorrection = (
    record: AttendanceResponse,
    rejectedCorrection?: AttendanceCorrectionItem,
  ) => {
    setCorrectionTarget({ record, rejectedCorrection });
  };

  const handleViewCorrectionStatus = (
    record: AttendanceResponse,
    correction: AttendanceCorrectionItem,
  ) => {
    setStatusTarget({ record, correction });
  };

  return (
    <section className="flex flex-col gap-4 sm:gap-6">
      <div className="flex items-start justify-between gap-2 sm:gap-4">
        <header className="flex min-w-0 flex-1 flex-col gap-1">
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">Riwayat Absensi</h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Rekap kehadiran harian magang. Ketuk kartu hadir untuk detail atau ajukan koreksi pada
            kartu merah.
          </p>
        </header>

        <div className="flex shrink-0 flex-col items-end gap-1">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="inline-block">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleExport}
                    disabled={isExporting || state.internshipStatus !== 'COMPLETED'}
                    className="min-h-9 pointer-coarse:min-h-11 gap-1.5"
                  >
                    <Download className="size-4" />
                    <span className="sm:hidden">{isExporting ? 'Ekspor...' : 'Excel'}</span>
                    <span className="hidden sm:inline">
                      {isExporting ? 'Mengekspor...' : 'Ekspor Excel'}
                    </span>
                  </Button>
                </div>
              </TooltipTrigger>
              {state.internshipStatus !== 'COMPLETED' && (
                <TooltipContent>
                  <p>
                    Ekspor data hanya bisa dilakukan ketika status magang telah selesai (COMPLETED).
                  </p>
                </TooltipContent>
              )}
            </Tooltip>
          </TooltipProvider>
          {state.internshipStatus !== 'COMPLETED' && (
            <span className="text-[10px] text-muted-foreground sm:hidden">Aktif saat selesai</span>
          )}
        </div>
      </div>

      {state.isPending ? (
        <HistoryLoading />
      ) : state.isError ? (
        <HistoryError message={state.errorMessage} onRetry={service.onRetry} />
      ) : (
        <Card className="border-0 bg-transparent py-0 shadow-none @xl/main:border @xl/main:bg-card @xl/main:py-6 @xl/main:shadow-sm">
          <CardHeader className="flex flex-col gap-2.5 px-0 @xl/main:px-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
                <CalendarDays className="size-4 text-primary" />
                {MONTH_NAME[month - 1]} {year}
              </CardTitle>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="icon"
                  onClick={service.onPrevMonth}
                  aria-label="Bulan sebelumnya"
                  className="size-9 pointer-coarse:size-11"
                >
                  <ChevronLeft />
                </Button>
                {!isCurrentMonth ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={service.onCurrentMonth}
                    className="min-h-9 pointer-coarse:min-h-11 text-xs"
                  >
                    Bulan Ini
                  </Button>
                ) : null}
                <Button
                  variant="outline"
                  size="icon"
                  onClick={service.onNextMonth}
                  aria-label="Bulan berikutnya"
                  className="size-9 pointer-coarse:size-11"
                >
                  <ChevronRight />
                </Button>
              </div>
            </div>
            <CardDescription className="hidden @xl/main:block">
              Klik kartu hijau untuk melihat detail absen harian, atau klik tombol pada kartu merah
              untuk mengajukan dan memantau koreksi.
            </CardDescription>
            <Legend counts={legendCounts} />
          </CardHeader>
          <CardContent className="px-0 @xl/main:px-6">
            {classifiedDays.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Tidak ada hari kerja pada bulan ini dalam periode magang Anda.
              </p>
            ) : (
              <>
                {/* Desktop: grid 5 kolom Sen-Jum selaras hari kerja */}
                <div className="hidden @wide/main:block">
                  <div className="mb-2 grid grid-cols-5 gap-3 text-center text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {WORKDAY_HEADERS.map((weekday) => (
                      <div key={weekday} className="rounded-md bg-muted/40 py-1.5">
                        {weekday}
                      </div>
                    ))}
                  </div>
                  <div className="grid grid-cols-5 gap-3">
                    {classifiedDays.map(({ day, record, kind }, idx) => (
                      <div
                        key={day.key}
                        className={idx === 0 ? FIRST_DAY_COL_START[day.date.getDay()] : undefined}
                      >
                        <DayCard
                          dayNumber={day.dayNumber}
                          date={day.date}
                          kind={kind}
                          record={record}
                          correction={record ? correctionByAttendanceId.get(record.id) : undefined}
                          onRequestCorrection={handleRequestCorrection}
                          onViewCorrectionStatus={handleViewCorrectionStatus}
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Mobile & Tablet: Compact List */}
                <ul
                  aria-label="Riwayat absensi bulanan"
                  className="grid grid-cols-1 gap-2.5 @2xl/main:grid-cols-2 @wide/main:hidden"
                >
                  {classifiedDays.map(({ day, record, kind }) => (
                    <li key={day.key} className="min-w-0">
                      <CompactDayCard
                        dayNumber={day.dayNumber}
                        date={day.date}
                        kind={kind}
                        record={record}
                        correction={record ? correctionByAttendanceId.get(record.id) : undefined}
                        onRequestCorrection={handleRequestCorrection}
                        onViewCorrectionStatus={handleViewCorrectionStatus}
                      />
                    </li>
                  ))}
                </ul>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* Dialog Ajukan Koreksi Presensi (langsung terkunci ke tanggal kartu merah) */}
      <AttendanceCorrectionDialog
        open={Boolean(correctionTarget)}
        onOpenChange={(open) => {
          if (!open) setCorrectionTarget(null);
        }}
        initialAttendanceId={correctionTarget?.record.id}
        initialDate={correctionTarget?.record.attendanceDate}
        initialCorrectionType={AttendanceCorrectionType.INVALID_OVERRIDE}
        previousRejectionNote={
          correctionTarget?.rejectedCorrection?.supervisorNotes
            ? {
                notes: correctionTarget.rejectedCorrection.supervisorNotes,
                reviewerName: correctionTarget.rejectedCorrection.reviewedBy?.fullName,
              }
            : null
        }
        records={records}
      />

      {/* Dialog Status & Pembatalan Koreksi */}
      <CorrectionStatusDialog
        open={Boolean(statusTarget)}
        onOpenChange={(open) => {
          if (!open) setStatusTarget(null);
        }}
        correction={
          statusTarget
            ? (correctionByAttendanceId.get(statusTarget.record.id) ?? statusTarget.correction)
            : null
        }
        attendanceDate={statusTarget?.record.attendanceDate}
        isCancelling={state.isCancellingCorrection}
        onCancel={service.onCancelCorrection}
        onResubmit={
          statusTarget
            ? () => handleRequestCorrection(statusTarget.record, statusTarget.correction)
            : undefined
        }
      />
    </section>
  );
}
