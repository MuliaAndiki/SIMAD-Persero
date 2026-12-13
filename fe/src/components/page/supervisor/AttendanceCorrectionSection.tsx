'use client';

import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import { Card } from '@/components/atoms/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/atoms/dialog';
import { TableLoader } from '@/components/atoms/loading';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/atoms/table';
import { Textarea } from '@/components/atoms/textarea';
import { DataCard } from '@/components/organisms/table/DataCard';
import { ResponsiveDataView } from '@/components/organisms/table/ResponsiveDataView';
import { RowActionsMenu } from '@/components/organisms/table/RowActionsMenu';
import { StatusBadge } from '@/components/organisms/table/StatusBadge';
import { TableEmptyState } from '@/components/organisms/table/TableEmptyState';
import type { AttendanceCorrectionItem } from '@/types/api/correction.types';
import { formatDate, formatTime } from '@/utils/string.format';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  RotateCcw,
  User,
  XCircle,
} from 'lucide-react';
import { useState } from 'react';

export interface AttendanceCorrectionSectionProps {
  corrections: AttendanceCorrectionItem[];
  isPending: boolean;
  isError?: boolean;
  errorMessage?: string;
  onRetry?: () => void;
  onApprove: (id: string, notes?: string) => Promise<void>;
  onReject: (id: string, reason: string) => Promise<void>;
}

const CORRECTION_TYPE_LABELS: Record<string, string> = {
  INVALID_OVERRIDE: 'Koreksi Tidak Valid',
  BOTH: 'Masuk & Pulang',
  CHECK_IN: 'Jam Masuk',
  CHECK_OUT: 'Jam Pulang',
};

function formatCorrectionType(type: string): string {
  return CORRECTION_TYPE_LABELS[type] ?? type.replaceAll('_', ' ');
}

function formatRequestedTimeSummary(item: AttendanceCorrectionItem): string {
  const parts: string[] = [];
  if (item.requestedCheckIn) parts.push(`Masuk ${formatTime(item.requestedCheckIn)}`);
  if (item.requestedCheckOut) parts.push(`Pulang ${formatTime(item.requestedCheckOut)}`);
  return parts.length > 0 ? parts.join(' • ') : '-';
}

export function AttendanceCorrectionSection({
  corrections,
  isPending,
  isError = false,
  errorMessage,
  onRetry,
  onApprove,
  onReject,
}: AttendanceCorrectionSectionProps) {
  const [selectedCorrection, setSelectedCorrection] = useState<AttendanceCorrectionItem | null>(
    null,
  );
  const [approveModalOpen, setApproveModalOpen] = useState(false);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [notes, setNotes] = useState('');
  const [isActionLoading, setIsActionLoading] = useState(false);

  const handleOpenApprove = (item: AttendanceCorrectionItem) => {
    setSelectedCorrection(item);
    setNotes('');
    setApproveModalOpen(true);
  };

  const handleOpenReject = (item: AttendanceCorrectionItem) => {
    setSelectedCorrection(item);
    setNotes('');
    setRejectModalOpen(true);
  };

  const handleConfirmApprove = async () => {
    if (!selectedCorrection) return;
    setIsActionLoading(true);
    try {
      await onApprove(selectedCorrection.id, notes || undefined);
      setApproveModalOpen(false);
      setSelectedCorrection(null);
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleConfirmReject = async () => {
    if (!selectedCorrection || !notes.trim()) return;
    setIsActionLoading(true);
    try {
      await onReject(selectedCorrection.id, notes.trim());
      setRejectModalOpen(false);
      setSelectedCorrection(null);
    } finally {
      setIsActionLoading(false);
    }
  };

  const pendingCount = corrections.filter((c) => c.status === 'PENDING').length;

  return (
    <section className="flex flex-col gap-5 sm:gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="flex items-center gap-2 text-xl font-bold text-foreground sm:text-2xl">
          <Clock className="size-5 shrink-0 text-primary sm:size-6" />
          Review Pengajuan Koreksi Absensi
        </h1>
        <p className="text-sm text-muted-foreground">
          Periksa permohonan koreksi jam masuk atau keluar yang diajukan oleh peserta magang
          bimbingan Anda.
        </p>
      </header>

      {/* Summary info card */}
      <div className="grid grid-cols-1 gap-3 @xl/main:grid-cols-2 @wide/main:grid-cols-3">
        <Card className="flex flex-col justify-between border-border/70 p-4 shadow-2xs hover:border-border">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">Menunggu Review</span>
            <div className="flex size-7 shrink-0 items-center justify-center rounded-md bg-amber-500/10 text-amber-700 dark:text-amber-400">
              <Clock className="size-3.5" />
            </div>
          </div>
          <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-1.5">
              <span className="font-mono text-2xl font-bold tracking-tight text-foreground">
                {pendingCount}
              </span>
              <span className="text-xs text-muted-foreground">Pengajuan</span>
            </div>
            {pendingCount > 0 ? (
              <Badge
                variant="outline"
                className="border-amber-500/40 bg-amber-100 text-[11px] font-medium text-amber-900 dark:bg-amber-950 dark:text-amber-200"
              >
                Perlu Ditinjau
              </Badge>
            ) : (
              <Badge variant="outline" className="text-[11px] text-muted-foreground">
                Tidak Ada Antrean
              </Badge>
            )}
          </div>
        </Card>
      </div>

      {isPending ? (
        <Card>
          <TableLoader label="Memuat daftar pengajuan koreksi..." />
        </Card>
      ) : isError ? (
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <div className="flex min-w-0 flex-col gap-1">
              <p className="font-semibold">Gagal memuat daftar pengajuan koreksi</p>
              <p className="break-words opacity-90">
                {errorMessage || 'Terjadi kesalahan saat mengambil pengajuan koreksi absensi.'}
              </p>
            </div>
          </div>
          {onRetry ? (
            <Button type="button" variant="outline" size="sm" onClick={onRetry} className="gap-1.5">
              <RotateCcw className="size-3.5" />
              Coba Lagi
            </Button>
          ) : null}
        </div>
      ) : corrections.length === 0 ? (
        <Card>
          <TableEmptyState
            icon={AlertCircle}
            message="Tidak ada pengajuan koreksi absensi yang masuk."
          />
        </Card>
      ) : (
        <ResponsiveDataView
          rows={corrections}
          rowKey={(item) => item.id}
          tableBreakpoint="wide"
          compactColumns={2}
          ariaLabel="Daftar pengajuan koreksi absensi"
          compactHeader={{
            title: 'Daftar Pengajuan Koreksi',
            description: `${corrections.length} pengajuan (${pendingCount} menunggu review)`,
          }}
          desktop={
            <div className="overflow-x-auto rounded-lg border bg-card">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead className="px-4 font-semibold">Nama Peserta</TableHead>
                    <TableHead className="px-4 font-semibold">Tanggal Absen</TableHead>
                    <TableHead className="px-4 text-center font-semibold">Jenis Koreksi</TableHead>
                    <TableHead className="px-4 font-semibold">Jam Diajukan</TableHead>
                    <TableHead className="px-4 font-semibold">Alasan & Bukti</TableHead>
                    <TableHead className="px-4 text-center font-semibold">Status</TableHead>
                    <TableHead className="px-4 text-right font-semibold">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {corrections.map((item) => {
                    const isPendingItem = item.status === 'PENDING';
                    return (
                      <TableRow key={item.id} className="transition-colors hover:bg-muted/30">
                        <TableCell className="px-4 py-3.5">
                          <div className="flex items-center gap-2">
                            <User className="size-4 shrink-0 text-primary" />
                            <span className="break-words font-medium text-foreground">
                              {item.intern?.fullName ?? '-'}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="px-4 py-3.5 text-xs whitespace-nowrap">
                          <div className="flex items-center gap-1 text-muted-foreground">
                            <Calendar className="size-3.5 shrink-0 text-primary" />
                            <span>
                              {formatDate(item.attendance?.attendanceDate ?? item.createdAt)}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="px-4 py-3.5 text-center">
                          <Badge variant="secondary" className="text-xs">
                            {formatCorrectionType(item.correctionType)}
                          </Badge>
                        </TableCell>
                        <TableCell className="px-4 py-3.5 text-xs whitespace-nowrap">
                          <div className="flex flex-col">
                            {item.requestedCheckIn && (
                              <span>
                                Masuk: <strong>{formatTime(item.requestedCheckIn)}</strong>
                              </span>
                            )}
                            {item.requestedCheckOut && (
                              <span>
                                Pulang: <strong>{formatTime(item.requestedCheckOut)}</strong>
                              </span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="max-w-xs px-4 py-3.5 text-xs whitespace-normal">
                          <p className="break-words text-muted-foreground">{item.reason}</p>
                          {item.evidenceFile?.url && (
                            <a
                              href={item.evidenceFile.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-1 inline-flex items-center gap-1 font-medium text-primary hover:underline"
                            >
                              <FileText className="size-3 shrink-0" />
                              Lihat Bukti Foto
                            </a>
                          )}
                        </TableCell>
                        <TableCell className="px-4 py-3.5 text-center">
                          <StatusBadge status={item.status} />
                        </TableCell>
                        <TableCell className="px-4 py-3.5 text-right">
                          {isPendingItem ? (
                            <RowActionsMenu
                              items={[
                                {
                                  key: 'approve',
                                  label: 'Setujui',
                                  icon: CheckCircle2,
                                  onSelect: () => handleOpenApprove(item),
                                },
                                {
                                  key: 'reject',
                                  label: 'Tolak',
                                  icon: XCircle,
                                  variant: 'destructive',
                                  onSelect: () => handleOpenReject(item),
                                },
                              ]}
                            />
                          ) : (
                            <span className="text-xs text-muted-foreground">Telah diproses</span>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          }
          renderCard={(item) => {
            const isPendingItem = item.status === 'PENDING';
            return (
              <DataCard
                title={item.intern?.fullName ?? '-'}
                subtitle={formatDate(item.attendance?.attendanceDate ?? item.createdAt)}
                badge={<StatusBadge status={item.status} />}
                fields={[
                  {
                    label: 'Jenis Koreksi',
                    value: formatCorrectionType(item.correctionType),
                  },
                  {
                    label: 'Jam Diajukan',
                    value: formatRequestedTimeSummary(item),
                  },
                  {
                    label: 'Alasan Pengajuan',
                    value: item.reason,
                    spanFull: true,
                  },
                ]}
                primaryAction={
                  isPendingItem ? (
                    <div className="flex w-full flex-wrap items-center justify-end gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="min-h-11 flex-1 gap-1.5 border-destructive/40 text-destructive hover:bg-destructive/10 sm:flex-none"
                        onClick={() => handleOpenReject(item)}
                      >
                        <XCircle className="size-4" />
                        Tolak
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        className="min-h-11 flex-1 gap-1.5 bg-emerald-700 text-white hover:bg-emerald-800 sm:flex-none"
                        onClick={() => handleOpenApprove(item)}
                      >
                        <CheckCircle2 className="size-4" />
                        Setujui
                      </Button>
                    </div>
                  ) : undefined
                }
              >
                {item.evidenceFile?.url ? (
                  <a
                    href={item.evidenceFile.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-9 w-fit items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                  >
                    <FileText className="size-3.5 shrink-0" />
                    Lihat Bukti Foto
                  </a>
                ) : null}
              </DataCard>
            );
          }}
        />
      )}

      {/* Approve Modal */}
      <Dialog open={approveModalOpen} onOpenChange={setApproveModalOpen}>
        <DialogContent className="sm:max-w-[450px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="size-5" />
              Setujui Koreksi Absensi
            </DialogTitle>
            <DialogDescription>
              Menyetujui koreksi akan memperbarui log absensi peserta dengan jam yang diajukan.
            </DialogDescription>
          </DialogHeader>
          <div className="py-2">
            <Textarea
              rows={2}
              placeholder="Catatan mentor (opsional)..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
          <DialogFooter className="sticky bottom-0 z-10 -mx-4 -mb-4 mt-2 gap-2 border-t bg-background px-4 py-3 sm:-mx-6 sm:-mb-6 sm:px-6 sm:py-4">
            <Button variant="outline" onClick={() => setApproveModalOpen(false)}>
              Batal
            </Button>
            <Button
              className="bg-emerald-700 text-white hover:bg-emerald-800"
              onClick={handleConfirmApprove}
              disabled={isActionLoading}
            >
              {isActionLoading ? 'Memproses...' : 'Konfirmasi Setujui'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject Modal */}
      <Dialog open={rejectModalOpen} onOpenChange={setRejectModalOpen}>
        <DialogContent className="sm:max-w-[450px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <XCircle className="size-5" />
              Tolak Koreksi Absensi
            </DialogTitle>
            <DialogDescription>
              Tuliskan alasan penolakan permohonan koreksi absensi ini.
            </DialogDescription>
          </DialogHeader>
          <div className="py-2">
            <Textarea
              rows={3}
              placeholder="Contoh: Bukti foto tidak sesuai dengan tanggal atau lokasi absensi..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
          <DialogFooter className="sticky bottom-0 z-10 -mx-4 -mb-4 mt-2 gap-2 border-t bg-background px-4 py-3 sm:-mx-6 sm:-mb-6 sm:px-6 sm:py-4">
            <Button variant="outline" onClick={() => setRejectModalOpen(false)}>
              Batal
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirmReject}
              disabled={!notes.trim() || isActionLoading}
            >
              {isActionLoading ? 'Memproses...' : 'Konfirmasi Tolak'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
