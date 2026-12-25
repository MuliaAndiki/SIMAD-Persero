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
import type {
  ClaimIotDeviceBody,
  IotDeviceClaimResponse,
  IotDeviceDto,
} from '@/types/api/iot.types';
import type { OfficeResponse } from '@/types/api/office.types';
import { formatDateTime } from '@/utils/string.format';
import { CheckCircle2, Loader2, Radio } from 'lucide-react';
import { useEffect, useState } from 'react';

export interface IotClaimDeviceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  device: IotDeviceDto | null;
  pendingDevices: IotDeviceDto[];
  offices: OfficeResponse[];
  isSubmitting: boolean;
  onSubmit: (
    deviceId: string,
    body: ClaimIotDeviceBody,
  ) => Promise<IotDeviceClaimResponse | null | undefined>;
}

/**
 * Dialog Self-Provisioning Claim (Gambar 3.8A Proposal):
 * HR Admin menautkan perangkat PENDING memakai Claim Code 6 karakter dari layar OLED ESP32-S3.
 */
export function IotClaimDeviceDialog({
  open,
  onOpenChange,
  device,
  pendingDevices,
  offices,
  isSubmitting,
  onSubmit,
}: IotClaimDeviceDialogProps) {
  const [selectedDeviceId, setSelectedDeviceId] = useState('');
  const [claimCode, setClaimCode] = useState('');
  const [name, setName] = useState('');
  const [officeLocationId, setOfficeLocationId] = useState('');
  const [deviceCode, setDeviceCode] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [claimResult, setClaimResult] = useState<IotDeviceClaimResponse | null>(null);

  useEffect(() => {
    if (!open) return;
    setValidationError(null);
    setClaimResult(null);
    const target = device ?? pendingDevices[0] ?? null;
    setSelectedDeviceId(target?.id ?? '');
    setClaimCode('');
    setName(target?.name && target.name !== target.chipId ? target.name : '');
    setOfficeLocationId(target?.officeLocationId ?? offices[0]?.id ?? '');
    setDeviceCode('');
  }, [device, offices, open, pendingDevices]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedCode = claimCode.trim().toUpperCase();
    if (!selectedDeviceId) {
      setValidationError('Tidak ada perangkat menunggu klaim yang dipilih.');
      return;
    }
    if (cleanedCode.length < 4) {
      setValidationError('Masukkan kode klaim yang tampil di layar OLED perangkat.');
      return;
    }
    if (name.trim().length < 3) {
      setValidationError('Nama perangkat minimal 3 karakter.');
      return;
    }
    if (!officeLocationId) {
      setValidationError('Pilih unit kantor penempatan perangkat.');
      return;
    }
    setValidationError(null);

    const res = await onSubmit(selectedDeviceId, {
      claimCode: cleanedCode,
      name: name.trim(),
      officeLocationId,
      ...(deviceCode.trim() ? { deviceCode: deviceCode.trim() } : {}),
    });

    if (res) {
      setClaimResult(res);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-foreground">
            <Radio className="size-5 shrink-0 text-primary" aria-hidden="true" />
            <span>Klaim Perangkat IoT Baru</span>
          </DialogTitle>
          <DialogDescription>
            Hubungkan perangkat ESP32-S3 yang menyala dengan memasukkan kode klaim 6 karakter pada
            layar OLED alat.
          </DialogDescription>
        </DialogHeader>

        {claimResult ? (
          <div className="flex flex-col gap-4">
            <div className="flex items-start gap-2.5 rounded-lg border border-emerald-700/30 bg-emerald-50 p-3.5 text-sm text-emerald-950 dark:border-emerald-600/40 dark:bg-emerald-950/50 dark:text-emerald-100">
              <CheckCircle2
                className="mt-0.5 size-5 shrink-0 text-emerald-700 dark:text-emerald-400"
                aria-hidden="true"
              />
              <div className="flex flex-col gap-1">
                <p className="font-semibold">Perangkat Berhasil Diklaim</p>
                <p className="text-xs leading-relaxed">
                  {claimResult.message ||
                    'Perangkat sudah ditautkan ke unit kantor dan siap menerima kredensial otomatis.'}
                </p>
                <p className="text-xs font-medium">
                  Batas sinkronisasi otomatis perangkat:{' '}
                  <span className="font-mono">
                    {formatDateTime(claimResult.pendingApiKeyExpiresAt)}
                  </span>
                </p>
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                onClick={() => onOpenChange(false)}
                className="min-h-10 pointer-coarse:min-h-11"
              >
                Tutup
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {validationError ? (
              <div
                role="alert"
                className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
              >
                {validationError}
              </div>
            ) : null}

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="claim-device-select">Perangkat Menunggu Klaim (Chip ID)</Label>
              <Select
                value={selectedDeviceId}
                onValueChange={setSelectedDeviceId}
                disabled={Boolean(device) || pendingDevices.length === 0}
              >
                <SelectTrigger
                  id="claim-device-select"
                  className="min-h-10 pointer-coarse:min-h-11 w-full"
                >
                  <SelectValue placeholder="Belum ada perangkat berstatus Menunggu Klaim" />
                </SelectTrigger>
                <SelectContent>
                  {pendingDevices.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.chipId || item.deviceCode || item.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="claim-code-input">Kode Klaim OLED</Label>
              <Input
                id="claim-code-input"
                value={claimCode}
                onChange={(e) => setClaimCode(e.target.value.toUpperCase())}
                placeholder="Contoh: A1B2C3"
                maxLength={12}
                className="min-h-10 pointer-coarse:min-h-11 font-mono text-base tracking-widest uppercase"
                required
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="claim-device-name">Nama Penempatan Perangkat</Label>
              <Input
                id="claim-device-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Reader Lobi Resepsionis"
                className="min-h-10 pointer-coarse:min-h-11"
                required
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="claim-device-office">Unit Kantor PLN</Label>
              <Select value={officeLocationId} onValueChange={setOfficeLocationId}>
                <SelectTrigger
                  id="claim-device-office"
                  className="min-h-10 pointer-coarse:min-h-11 w-full"
                >
                  <SelectValue placeholder="Pilih unit kantor penempatan" />
                </SelectTrigger>
                <SelectContent>
                  {offices.map((office) => (
                    <SelectItem key={office.id} value={office.id}>
                      {office.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="claim-custom-code">Kode Perangkat Khusus (Opsional)</Label>
              <Input
                id="claim-custom-code"
                value={deviceCode}
                onChange={(e) => setDeviceCode(e.target.value)}
                placeholder="Kosongkan untuk pakai kode bawaan"
                className="min-h-10 pointer-coarse:min-h-11 font-mono text-sm"
              />
            </div>

            <DialogFooter className="gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isSubmitting}
                className="min-h-10 pointer-coarse:min-h-11"
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting || pendingDevices.length === 0}
                className="min-h-10 pointer-coarse:min-h-11 gap-1.5"
              >
                {isSubmitting ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : null}
                <span>Klaim &amp; Tautkan Perangkat</span>
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
