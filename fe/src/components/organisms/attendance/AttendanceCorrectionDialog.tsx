'use client';

import { Button } from '@/components/atoms/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/atoms/dialog';
import { Input } from '@/components/atoms/input';
import { Label } from '@/components/atoms/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/atoms/select';
import { Textarea } from '@/components/atoms/textarea';
import { useApi } from '@/hooks/useService/useApi';
import type { AttendanceResponse } from '@/types/api/attendance.types';
import {
  AttendanceCorrectionType,
  type AttendanceCorrectionTypeValue,
} from '@/types/api/correction.types';
import {
  ATTACHMENT_ALLOWED_EXTENSIONS,
  ATTACHMENT_ALLOWED_MIME_TYPES,
  MAX_UPLOAD_FILE_SIZE,
  createUploadFormData,
  validateUploadFile,
} from '@/utils/upload-error';
import { AlertCircle, FileUp, Loader2, UploadCloud, X } from 'lucide-react';
import React, { useState } from 'react';
import { toast } from 'sonner';

const MIN_REASON_LENGTH = 5;

export interface PreviousRejectionNote {
  notes: string;
  reviewerName?: string | null;
}

export interface AttendanceCorrectionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialAttendanceId?: string;
  initialDate?: string;
  initialCorrectionType?: AttendanceCorrectionTypeValue;
  previousRejectionNote?: PreviousRejectionNote | null;
  records?: AttendanceResponse[];
  onSuccess?: () => void;
}

export function AttendanceCorrectionDialog({
  open,
  onOpenChange,
  initialAttendanceId,
  initialDate,
  initialCorrectionType,
  previousRejectionNote,
  records = [],
  onSuccess,
}: AttendanceCorrectionDialogProps) {
  const api = useApi();
  const submitMutation = api.correction.mutate.submit();
  const uploadFileMutation = api.file.mutate.upload();

  const [selectedAttendanceId, setSelectedAttendanceId] = useState<string>(
    initialAttendanceId ?? '',
  );
  const [correctionType, setCorrectionType] = useState<AttendanceCorrectionTypeValue>(
    initialCorrectionType ?? AttendanceCorrectionType.BOTH,
  );
  const [requestedCheckIn, setRequestedCheckIn] = useState('07:30');
  const [requestedCheckOut, setRequestedCheckOut] = useState('16:30');
  const [reason, setReason] = useState('');
  const [evidenceFileId, setEvidenceFileId] = useState<string | null>(null);
  const [evidenceFileName, setEvidenceFileName] = useState<string | null>(null);
  const [evidenceError, setEvidenceError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  // Reset form setiap kali dialog dibuka atau target tanggal berubah
  React.useEffect(() => {
    if (!open) return;
    setSelectedAttendanceId(initialAttendanceId ?? records[0]?.id ?? '');
    setCorrectionType(initialCorrectionType ?? AttendanceCorrectionType.BOTH);
    setRequestedCheckIn('07:30');
    setRequestedCheckOut('16:30');
    setReason('');
    setEvidenceFileId(null);
    setEvidenceFileName(null);
    setEvidenceError(null);
  }, [open, initialAttendanceId, initialCorrectionType, records]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validationError = validateUploadFile(file, {
      label: 'berkas bukti',
      maxSizeBytes: MAX_UPLOAD_FILE_SIZE,
      allowedMimes: ATTACHMENT_ALLOWED_MIME_TYPES,
      allowedExts: ATTACHMENT_ALLOWED_EXTENSIONS,
      invalidTypeMessage: 'Format berkas bukti harus PDF, JPG, JPEG, PNG, atau WebP.',
    });
    if (validationError) {
      setEvidenceError(validationError);
      toast.error(validationError);
      e.target.value = '';
      return;
    }

    setEvidenceError(null);
    try {
      setIsUploading(true);
      const formData = createUploadFormData(file, 'corrections');
      const res = await uploadFileMutation.mutateAsync(formData);
      const uploadedId = res?.data?.id;
      if (uploadedId) {
        setEvidenceFileId(uploadedId);
        setEvidenceFileName(file.name);
      }
    } catch {
      setEvidenceError('Gagal mengunggah berkas bukti. Pastikan format dan ukuran maksimal 1 MB.');
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAttendanceId) {
      toast.error('Pilih tanggal absensi yang ingin dikoreksi');
      return;
    }

    const trimmedReason = reason.trim();
    if (trimmedReason.length < MIN_REASON_LENGTH) {
      toast.error(`Alasan koreksi minimal ${MIN_REASON_LENGTH} karakter`);
      return;
    }

    const targetRecord = records.find((r) => r.id === selectedAttendanceId);
    const baseDateStr = targetRecord?.attendanceDate
      ? targetRecord.attendanceDate.slice(0, 10)
      : initialDate
        ? initialDate.slice(0, 10)
        : new Date().toISOString().slice(0, 10);

    let checkInIso: string | undefined;
    let checkOutIso: string | undefined;

    if (
      correctionType === AttendanceCorrectionType.CHECK_IN ||
      correctionType === AttendanceCorrectionType.BOTH ||
      correctionType === AttendanceCorrectionType.INVALID_OVERRIDE
    ) {
      if (requestedCheckIn) {
        checkInIso = new Date(`${baseDateStr}T${requestedCheckIn}:00`).toISOString();
      }
    }

    if (
      correctionType === AttendanceCorrectionType.CHECK_OUT ||
      correctionType === AttendanceCorrectionType.BOTH ||
      correctionType === AttendanceCorrectionType.INVALID_OVERRIDE
    ) {
      if (requestedCheckOut) {
        checkOutIso = new Date(`${baseDateStr}T${requestedCheckOut}:00`).toISOString();
      }
    }

    try {
      await submitMutation.mutateAsync({
        attendanceId: selectedAttendanceId,
        correctionType,
        requestedCheckIn: checkInIso,
        requestedCheckOut: checkOutIso,
        reason: trimmedReason,
        evidenceFileId: evidenceFileId ?? undefined,
      });

      onOpenChange(false);
      onSuccess?.();
    } catch {
      // Error toast sudah ditangani otomatis oleh useAppMutation
    }
  };

  const trimmedLength = reason.trim().length;
  const isReasonTooShort = trimmedLength > 0 && trimmedLength < MIN_REASON_LENGTH;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>
              {previousRejectionNote ? 'Ajukan Ulang Koreksi Presensi' : 'Ajukan Koreksi Presensi'}
            </DialogTitle>
            <DialogDescription>
              Ajukan permohonan koreksi jam hadir atau status presensi kepada mentor Anda.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            {/* Catatan penolakan sebelumnya bila mengajukan ulang */}
            {previousRejectionNote && (
              <div className="flex items-start gap-2 rounded-lg border border-destructive/25 bg-destructive/5 p-3 text-xs">
                <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
                <div className="flex flex-col gap-0.5">
                  <span className="font-semibold text-destructive">
                    Pengajuan sebelumnya ditolak
                    {previousRejectionNote.reviewerName
                      ? ` oleh ${previousRejectionNote.reviewerName}`
                      : ''}
                  </span>
                  <p className="text-foreground/90">{previousRejectionNote.notes}</p>
                </div>
              </div>
            )}

            {/* Tanggal Presensi */}
            <div className="grid gap-2">
              <Label htmlFor="attendanceRecord">Tanggal Presensi</Label>
              {initialDate && initialAttendanceId ? (
                <Input
                  id="attendanceRecord"
                  value={new Date(initialDate).toLocaleDateString('id-ID', {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
                  disabled
                />
              ) : (
                <Select value={selectedAttendanceId} onValueChange={setSelectedAttendanceId}>
                  <SelectTrigger id="attendanceRecord" className="w-full">
                    <SelectValue placeholder="Pilih tanggal absensi" />
                  </SelectTrigger>
                  <SelectContent className="max-h-56">
                    {records.map((r) => (
                      <SelectItem key={r.id} value={r.id}>
                        {new Date(r.attendanceDate).toLocaleDateString('id-ID', {
                          weekday: 'short',
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}{' '}
                        — ({r.attendanceStatus ?? 'PENDING'})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            {/* Tipe Koreksi */}
            <div className="grid gap-2">
              <Label htmlFor="correctionType">Jenis Koreksi</Label>
              <Select
                value={correctionType}
                onValueChange={(val) => setCorrectionType(val as AttendanceCorrectionTypeValue)}
              >
                <SelectTrigger id="correctionType" className="w-full">
                  <SelectValue placeholder="Pilih jenis koreksi" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={AttendanceCorrectionType.INVALID_OVERRIDE}>
                    Koreksi Presensi Tidak Valid / Alpa
                  </SelectItem>
                  <SelectItem value={AttendanceCorrectionType.BOTH}>
                    Koreksi Masuk & Pulang
                  </SelectItem>
                  <SelectItem value={AttendanceCorrectionType.CHECK_IN}>
                    Koreksi Jam Masuk Saja
                  </SelectItem>
                  <SelectItem value={AttendanceCorrectionType.CHECK_OUT}>
                    Koreksi Jam Pulang Saja
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Requested Times */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {(correctionType === AttendanceCorrectionType.CHECK_IN ||
                correctionType === AttendanceCorrectionType.BOTH ||
                correctionType === AttendanceCorrectionType.INVALID_OVERRIDE) && (
                <div className="grid gap-2">
                  <Label htmlFor="requestedCheckIn">Jam Masuk Diminta</Label>
                  <Input
                    id="requestedCheckIn"
                    type="time"
                    value={requestedCheckIn}
                    onChange={(e) => setRequestedCheckIn(e.target.value)}
                    required
                  />
                </div>
              )}

              {(correctionType === AttendanceCorrectionType.CHECK_OUT ||
                correctionType === AttendanceCorrectionType.BOTH ||
                correctionType === AttendanceCorrectionType.INVALID_OVERRIDE) && (
                <div className="grid gap-2">
                  <Label htmlFor="requestedCheckOut">Jam Pulang Diminta</Label>
                  <Input
                    id="requestedCheckOut"
                    type="time"
                    value={requestedCheckOut}
                    onChange={(e) => setRequestedCheckOut(e.target.value)}
                    required
                  />
                </div>
              )}
            </div>

            {/* Alasan */}
            <div className="grid gap-2">
              <Label htmlFor="reason">Alasan Koreksi</Label>
              <Textarea
                id="reason"
                placeholder="Jelaskan alasan mengapa presensi perlu dikoreksi (misal: kendala GPS, penugasan luar, dsb)..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
                minLength={MIN_REASON_LENGTH}
                required
              />
              {isReasonTooShort && (
                <p className="text-xs text-destructive">
                  Minimal {MIN_REASON_LENGTH} karakter ({MIN_REASON_LENGTH - trimmedLength} lagi).
                </p>
              )}
            </div>

            {/* Upload Bukti Pendukung */}
            <div className="grid gap-2">
              <Label htmlFor="evidence">Bukti Pendukung (Opsional)</Label>
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-input bg-muted/30 px-4 py-2 text-sm transition hover:bg-muted/60">
                  <UploadCloud className="size-4 text-muted-foreground" />
                  <span>{isUploading ? 'Mengunggah...' : 'Pilih Berkas Bukti (Foto/PDF)'}</span>
                  <input
                    id="evidence"
                    type="file"
                    className="hidden"
                    accept=".pdf,application/pdf,image/jpeg,image/png,image/webp"
                    onChange={handleFileUpload}
                    disabled={isUploading}
                  />
                </label>
                {evidenceFileName && (
                  <span className="flex max-w-[220px] items-center gap-1.5 text-xs font-medium text-primary">
                    <FileUp className="size-3.5 shrink-0" />
                    <span className="truncate">{evidenceFileName}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setEvidenceFileId(null);
                        setEvidenceFileName(null);
                        setEvidenceError(null);
                      }}
                      className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                      aria-label="Hapus berkas bukti"
                    >
                      <X className="size-3" />
                    </button>
                  </span>
                )}
              </div>
              <p className="text-[11px] text-muted-foreground">
                Format PDF, JPG, PNG, atau WebP (maks. 1 MB).
              </p>
              {evidenceError && <p className="text-xs text-destructive">{evidenceError}</p>}
            </div>

            <div className="flex items-start gap-2 rounded-lg border border-amber-500/20 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-400">
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <p>
                Pengajuan koreksi akan diteruskan kepada pembimbing lapangan (mentor) Anda untuk
                ditinjau dan disetujui.
              </p>
            </div>
          </div>

          <DialogFooter className="sticky bottom-0 z-10 -mx-4 -mb-4 mt-2 gap-2 border-t bg-background px-4 py-3 sm:-mx-6 sm:-mb-6 sm:px-6 sm:py-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitMutation.isPending || isUploading}
            >
              Batal
            </Button>
            <Button
              type="submit"
              disabled={
                submitMutation.isPending || isUploading || trimmedLength < MIN_REASON_LENGTH
              }
            >
              {submitMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Mengirim...
                </>
              ) : (
                'Kirim Pengajuan'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
