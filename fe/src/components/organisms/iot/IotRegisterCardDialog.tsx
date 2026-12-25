'use client';

import { Button } from '@/components/atoms/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/atoms/command';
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
import { Popover, PopoverContent, PopoverTrigger } from '@/components/atoms/popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/atoms/select';
import { useIot } from '@/hooks/useService/iot/useIot';
import { ApiError } from '@/types/api.types';
import type { InternshipResponse } from '@/types/api/internship.types';
import {
  type CreateRfidCardBody,
  type IotDeviceDto,
  IotDeviceMode,
  IotProvisioningStatus,
  type RfidCardDto,
  type UpdateRfidCardBody,
} from '@/types/api/iot.types';
import { cn } from '@/utils/classname';
import { formatRfidUidInput, isDeviceOnline, isValidRfidUid } from '@/utils/iot-labels';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronsUpDown,
  CreditCard,
  Loader2,
  PauseCircle,
  ScanLine,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';

export interface IotRegisterCardDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  card: RfidCardDto | null;
  devices: IotDeviceDto[];
  internships: InternshipResponse[];
  isSubmitting: boolean;
  onCreate: (body: CreateRfidCardBody) => Promise<void>;
  onUpdate: (cardId: string, body: UpdateRfidCardBody) => Promise<void>;
}

/**
 * Dialog registrasi & penautan kartu RFID ke peserta magang aktif (HR Admin & Resepsionis).
 * Mendukung alur Quick-Scan mode ENROLLMENT (Gambar 3.8B Proposal) dengan polling 3 detik
 * serta dialog konfirmasi replaceExisting saat peserta sudah memiliki kartu aktif (HTTP 409).
 */
export function IotRegisterCardDialog({
  open,
  onOpenChange,
  card,
  devices,
  internships,
  isSubmitting,
  onCreate,
  onUpdate,
}: IotRegisterCardDialogProps) {
  const isEdit = Boolean(card);
  const iot = useIot();
  const toggleMode = iot.mutate.toggleDeviceMode();

  const [uid, setUid] = useState('');
  const [label, setLabel] = useState('');
  const [internProfileId, setInternProfileId] = useState<string>('');
  const [internPopoverOpen, setInternPopoverOpen] = useState(false);

  // Quick-Scan enrollment state
  const [scanDeviceId, setScanDeviceId] = useState<string>('');
  const [isScanning, setIsScanning] = useState(false);
  const [scanPaused, setScanPaused] = useState(false);
  const [detectedScanHint, setDetectedScanHint] = useState<{
    uid: string;
    alreadyRegistered: boolean;
    ownerName: string | null;
  } | null>(null);
  const switchedDeviceRef = useRef<string | null>(null);
  const lastAppliedScanLogIdRef = useRef<string | null>(null);

  // Error & Conflict (409) state
  const [validationError, setValidationError] = useState<string | null>(null);
  const [conflictPrompt, setConflictPrompt] = useState<string | null>(null);

  // Perangkat yang bisa dipakai untuk Quick-Scan (CLAIMED / ACTIVE)
  const readerDevices = useMemo(
    () =>
      devices.filter(
        (d) =>
          d.isActive &&
          d.provisioningStatus !== IotProvisioningStatus.PENDING &&
          d.provisioningStatus !== IotProvisioningStatus.REVOKED,
      ),
    [devices],
  );

  // Polling latest-scan setiap 3 detik selama Quick-Scan aktif dan tidak dijeda
  const latestScanQuery = iot.query.latestScan(
    { deviceId: scanDeviceId },
    { windowSeconds: 45 },
    {
      enabled: open && !isEdit && Boolean(scanDeviceId) && isScanning && !scanPaused,
      refetchInterval: open && !isEdit && isScanning && !scanPaused ? 3000 : false,
    },
  );

  // Inisialisasi ulang state setiap kali dialog dibuka
  useEffect(() => {
    if (!open) return;
    setValidationError(null);
    setConflictPrompt(null);
    setDetectedScanHint(null);
    setIsScanning(false);
    setScanPaused(false);
    lastAppliedScanLogIdRef.current = null;
    switchedDeviceRef.current = null;

    if (card) {
      setUid(card.uid);
      setLabel(card.label ?? '');
      setInternProfileId(card.internProfileId ?? '');
      return;
    }

    setUid('');
    setLabel('');
    setInternProfileId('');

    const preferredDevice =
      readerDevices.find((d) => isDeviceOnline(d)) ?? readerDevices[0] ?? null;
    setScanDeviceId(preferredDevice?.id ?? '');
  }, [card, open, readerDevices]);

  // Isi otomatis UID ketika kartu baru di-tap ke reader pada mode ENROLLMENT
  useEffect(() => {
    const scan = latestScanQuery.data?.scan;
    if (!scan || !isScanning || scanPaused) return;
    if (lastAppliedScanLogIdRef.current === scan.logId) return;

    lastAppliedScanLogIdRef.current = scan.logId;
    const formatted = formatRfidUidInput(scan.uid);
    setUid(formatted);
    setDetectedScanHint({
      uid: formatted,
      alreadyRegistered: scan.alreadyRegistered,
      ownerName: scan.existingCard?.internName ?? null,
    });
    setConflictPrompt(null);
  }, [isScanning, latestScanQuery.data, scanPaused]);

  const restoreSwitchedDeviceMode = async () => {
    const targetId = switchedDeviceRef.current;
    if (!targetId) return;
    switchedDeviceRef.current = null;
    try {
      await toggleMode.mutateAsync({
        params: { deviceId: targetId },
        body: { mode: IotDeviceMode.ATTENDANCE },
      });
    } catch {
      // Abaikan jika perangkat sudah dikembalikan manual oleh operator
    }
  };

  const handleClose = async (nextOpen: boolean) => {
    if (!nextOpen) {
      setIsScanning(false);
      setScanPaused(false);
      await restoreSwitchedDeviceMode();
    }
    onOpenChange(nextOpen);
  };

  const handleStartQuickScan = async () => {
    if (!scanDeviceId) {
      setValidationError('Pilih perangkat pembaca RFID terlebih dahulu untuk mode pindai cepat.');
      return;
    }
    setValidationError(null);
    setDetectedScanHint(null);
    lastAppliedScanLogIdRef.current = null;

    const selectedReader = readerDevices.find((d) => d.id === scanDeviceId);
    if (selectedReader && selectedReader.mode !== IotDeviceMode.ENROLLMENT) {
      await toggleMode.mutateAsync({
        params: { deviceId: scanDeviceId },
        body: { mode: IotDeviceMode.ENROLLMENT },
      });
      switchedDeviceRef.current = scanDeviceId;
    }
    setIsScanning(true);
    setScanPaused(false);
  };

  const handleStopQuickScan = async () => {
    setIsScanning(false);
    setScanPaused(false);
    await restoreSwitchedDeviceMode();
  };

  const selectedInternOption = useMemo(() => {
    if (!internProfileId) return null;
    const match = internships.find(
      (i) => (i.internProfileId || i.internProfile?.id) === internProfileId,
    );
    if (match) {
      return {
        name: match.internProfile?.user?.fullName ?? 'Peserta',
        studentNumber: match.internProfile?.studentNumber ?? '',
        officeName: match.officeLocation?.name ?? '',
      };
    }
    if (card?.intern && card.intern.internProfileId === internProfileId) {
      return {
        name: card.intern.fullName ?? 'Peserta',
        studentNumber: card.intern.studentNumber ?? '',
        officeName: card.intern.activeInternship?.officeLocation?.name ?? '',
      };
    }
    return null;
  }, [card, internProfileId, internships]);

  const executeSubmit = async (replaceExisting: boolean) => {
    const normalizedUid = formatRfidUidInput(uid);
    if (!isEdit && !isValidRfidUid(normalizedUid)) {
      setValidationError(
        'UID kartu harus terdiri atas 4, 7, atau 10 byte heksadesimal (contoh: 04:A1:B2:C3).',
      );
      return;
    }
    setValidationError(null);

    try {
      if (card) {
        await onUpdate(card.id, {
          internProfileId: internProfileId || null,
          label: label.trim() || null,
          ...(replaceExisting ? { replaceExisting: true } : {}),
        });
      } else {
        await onCreate({
          uid: normalizedUid,
          internProfileId: internProfileId || null,
          ...(label.trim() ? { label: label.trim() } : {}),
          ...(replaceExisting ? { replaceExisting: true } : {}),
        });
      }
      setConflictPrompt(null);
      setIsScanning(false);
      await restoreSwitchedDeviceMode();
      onOpenChange(false);
    } catch (err) {
      const status = err instanceof ApiError ? err.status : (err as { status?: number })?.status;
      const message = err instanceof Error ? err.message : 'Gagal menyimpan kartu RFID.';
      if (status === 409 && !replaceExisting && /aktif|kartu|peserta/i.test(message)) {
        setConflictPrompt(message);
        return;
      }
      setValidationError(message);
      toast.error(message);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await executeSubmit(false);
  };

  return (
    <Dialog open={open} onOpenChange={(next) => void handleClose(next)}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-foreground">
            <CreditCard className="size-5 shrink-0 text-primary" aria-hidden="true" />
            <span>{isEdit ? 'Ubah Penautan Kartu RFID' : 'Daftarkan & Tautkan Kartu RFID'}</span>
          </DialogTitle>
          <DialogDescription>
            {isEdit
              ? 'Perbarui pemilik peserta magang atau label kartu RFID terdaftar.'
              : 'Gunakan Quick-Scan langsung dari pembaca RFID unit atau ketik UID heksadesimal kartu.'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {validationError ? (
            <div
              role="alert"
              className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
            >
              {validationError}
            </div>
          ) : null}

          {conflictPrompt ? (
            <div
              role="alert"
              className="flex flex-col gap-2.5 rounded-lg border border-amber-400 bg-amber-50 p-3.5 text-xs text-amber-950 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-100"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <div className="flex flex-col gap-1">
                  <p className="font-semibold">Peserta Sudah Memiliki Kartu Aktif</p>
                  <p className="leading-relaxed">{conflictPrompt}</p>
                </div>
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setConflictPrompt(null)}
                  className="min-h-9 pointer-coarse:min-h-11 bg-background"
                >
                  Pilih Peserta Lain
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={isSubmitting}
                  onClick={() => void executeSubmit(true)}
                  className="min-h-9 pointer-coarse:min-h-11 gap-1.5"
                >
                  {isSubmitting ? (
                    <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                  ) : null}
                  <span>Nonaktifkan Kartu Lama &amp; Pakai Kartu Baru</span>
                </Button>
              </div>
            </div>
          ) : null}

          {/* Panel Quick-Scan (Khusus mode Tambah Baru) */}
          {!isEdit ? (
            <div className="flex flex-col gap-3 rounded-lg border border-border bg-muted/40 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                  <ScanLine className="size-4 text-primary" aria-hidden="true" />
                  <span>Quick-Scan dari Perangkat Pembaca RFID</span>
                </div>
                {isScanning ? (
                  <span className="rounded-md border border-amber-400 bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-950 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100">
                    {scanPaused ? 'Pemindaian Dijeda' : 'Menunggu Tap Kartu di Alat'}
                  </span>
                ) : null}
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                <div className="flex flex-1 flex-col gap-1.5">
                  <Label htmlFor="quickscan-device" className="text-xs text-muted-foreground">
                    Pilih Pembaca RFID Unit
                  </Label>
                  <Select
                    value={scanDeviceId}
                    onValueChange={setScanDeviceId}
                    disabled={isScanning || readerDevices.length === 0}
                  >
                    <SelectTrigger
                      id="quickscan-device"
                      className="min-h-9 pointer-coarse:min-h-11 w-full bg-background"
                    >
                      <SelectValue placeholder="Belum ada perangkat aktif" />
                    </SelectTrigger>
                    <SelectContent>
                      {readerDevices.map((d) => (
                        <SelectItem key={d.id} value={d.id}>
                          {d.name} ({isDeviceOnline(d) ? 'Online' : 'Offline'})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {!isScanning ? (
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={!scanDeviceId || toggleMode.isPending}
                    onClick={() => void handleStartQuickScan()}
                    className="min-h-9 pointer-coarse:min-h-11 shrink-0 gap-1.5"
                  >
                    {toggleMode.isPending ? (
                      <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <ScanLine className="size-4" aria-hidden="true" />
                    )}
                    <span>Aktifkan Mode Pindai</span>
                  </Button>
                ) : (
                  <div className="flex shrink-0 items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setScanPaused((prev) => !prev)}
                      className="min-h-9 pointer-coarse:min-h-11 gap-1.5 bg-background"
                    >
                      <PauseCircle className="size-4" aria-hidden="true" />
                      <span>{scanPaused ? 'Lanjutkan' : 'Jeda'}</span>
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      onClick={() => void handleStopQuickScan()}
                      disabled={toggleMode.isPending}
                      className="min-h-9 pointer-coarse:min-h-11"
                    >
                      Hentikan Scan
                    </Button>
                  </div>
                )}
              </div>

              {isScanning && !scanPaused ? (
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Loader2 className="size-3.5 animate-spin text-primary" aria-hidden="true" />
                  <span>
                    Tempelkan kartu RFID kosong ke alat sekarang. UID akan masuk otomatis ke kolom
                    di bawah (cek tiap 3 detik).
                  </span>
                </p>
              ) : null}

              {detectedScanHint ? (
                <div
                  className={cn(
                    'flex items-start gap-2 rounded-md border px-2.5 py-2 text-xs',
                    detectedScanHint.alreadyRegistered
                      ? 'border-amber-400 bg-amber-50 text-amber-950 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-100'
                      : 'border-emerald-600/40 bg-emerald-50 text-emerald-950 dark:border-emerald-600/50 dark:bg-emerald-950/60 dark:text-emerald-100',
                  )}
                >
                  {detectedScanHint.alreadyRegistered ? (
                    <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>
                    {detectedScanHint.alreadyRegistered
                      ? `Kartu ${detectedScanHint.uid} terdeteksi sudah terdaftar${
                          detectedScanHint.ownerName
                            ? ` atas nama ${detectedScanHint.ownerName}`
                            : ''
                        }.`
                      : `Kartu baru ${detectedScanHint.uid} berhasil dipindai dan siap ditautkan.`}
                  </span>
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="rfid-card-uid">UID Kartu RFID (Heksadesimal)</Label>
            <Input
              id="rfid-card-uid"
              value={uid}
              onChange={(e) => setUid(formatRfidUidInput(e.target.value))}
              placeholder="Contoh: 04:A1:B2:C3"
              disabled={isEdit}
              className="min-h-10 pointer-coarse:min-h-11 font-mono text-sm uppercase"
              required={!isEdit}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="rfid-card-intern-trigger">Tautkan ke Peserta Magang Aktif</Label>
            <Popover open={internPopoverOpen} onOpenChange={setInternPopoverOpen}>
              <PopoverTrigger asChild>
                <Button
                  id="rfid-card-intern-trigger"
                  type="button"
                  variant="outline"
                  // biome-ignore lint/a11y/useSemanticElements: Combobox pattern menggunakan button trigger popover
                  role="combobox"
                  aria-expanded={internPopoverOpen}
                  className="min-h-10 pointer-coarse:min-h-11 w-full justify-between gap-2 px-3 font-normal text-sm"
                >
                  <span className="min-w-0 truncate text-left">
                    {selectedInternOption
                      ? `${selectedInternOption.name}${
                          selectedInternOption.studentNumber
                            ? ` (${selectedInternOption.studentNumber})`
                            : ''
                        }`
                      : 'Belum ditautkan (Simpan sebagai stok kartu)'}
                  </span>
                  <ChevronsUpDown className="size-4 shrink-0 opacity-60" aria-hidden="true" />
                </Button>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-[min(26rem,calc(100vw-2rem))] p-0">
                <Command>
                  <CommandInput placeholder="Cari nama, NIM, atau kantor peserta..." />
                  <CommandList className="max-h-60">
                    <CommandEmpty>Tidak ada peserta magang aktif yang cocok.</CommandEmpty>
                    <CommandGroup>
                      <CommandItem
                        value="__unassigned__ Belum ditautkan stok kartu"
                        onSelect={() => {
                          setInternProfileId('');
                          setConflictPrompt(null);
                          setInternPopoverOpen(false);
                        }}
                        className="cursor-pointer gap-2 text-xs"
                      >
                        <Check
                          className={cn(
                            'size-4 shrink-0',
                            !internProfileId ? 'opacity-100' : 'opacity-0',
                          )}
                        />
                        <span>Belum ditautkan (Simpan sebagai stok kartu)</span>
                      </CommandItem>
                      {internships.map((item) => {
                        const profileId = item.internProfileId || item.internProfile?.id || '';
                        if (!profileId) return null;
                        const name = item.internProfile?.user?.fullName ?? 'Peserta';
                        const nim = item.internProfile?.studentNumber ?? '';
                        const officeName = item.officeLocation?.name ?? '';
                        return (
                          <CommandItem
                            key={item.id}
                            value={`${name} ${nim} ${officeName}`}
                            onSelect={() => {
                              setInternProfileId(profileId);
                              setConflictPrompt(null);
                              setInternPopoverOpen(false);
                            }}
                            className="cursor-pointer gap-2 text-xs"
                          >
                            <Check
                              className={cn(
                                'size-4 shrink-0',
                                internProfileId === profileId ? 'opacity-100' : 'opacity-0',
                              )}
                            />
                            <div className="flex min-w-0 flex-1 flex-col">
                              <span className="truncate font-medium text-foreground">
                                {name}
                                {nim ? ` (${nim})` : ''}
                              </span>
                              {officeName ? (
                                <span className="truncate text-[11px] text-muted-foreground">
                                  {officeName}
                                </span>
                              ) : null}
                            </div>
                          </CommandItem>
                        );
                      })}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="rfid-card-label">Label / Nomor Kartu Fisik (Opsional)</Label>
            <Input
              id="rfid-card-label"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Contoh: Kartu RFID Lobi #04"
              className="min-h-10 pointer-coarse:min-h-11"
            />
          </div>

          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => void handleClose(false)}
              disabled={isSubmitting}
              className="min-h-10 pointer-coarse:min-h-11"
            >
              Batal
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="min-h-10 pointer-coarse:min-h-11 gap-1.5"
            >
              {isSubmitting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
              <span>{isEdit ? 'Simpan Perubahan' : 'Daftarkan Kartu RFID'}</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
