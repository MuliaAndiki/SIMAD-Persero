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
import { Switch } from '@/components/atoms/switch';
import {
  type CreateIotDeviceBody,
  type IotDeviceDto,
  IotDeviceMode,
  type UpdateIotDeviceBody,
} from '@/types/api/iot.types';
import type { OfficeResponse } from '@/types/api/office.types';
import { Cpu, Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';

export interface IotCreateEditDeviceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  device: IotDeviceDto | null;
  offices: OfficeResponse[];
  isSubmitting: boolean;
  onCreate: (body: CreateIotDeviceBody) => Promise<void>;
  onUpdate: (deviceId: string, body: UpdateIotDeviceBody) => Promise<void>;
}

/**
 * Dialog tambah manual atau ubah data perangkat pembaca RFID IoT (HR Admin).
 */
export function IotCreateEditDeviceDialog({
  open,
  onOpenChange,
  device,
  offices,
  isSubmitting,
  onCreate,
  onUpdate,
}: IotCreateEditDeviceDialogProps) {
  const isEdit = Boolean(device);

  const [name, setName] = useState('');
  const [officeLocationId, setOfficeLocationId] = useState('');
  const [deviceCode, setDeviceCode] = useState('');
  const [firmwareVersion, setFirmwareVersion] = useState('');
  const [mode, setMode] = useState<IotDeviceMode>(IotDeviceMode.ATTENDANCE);
  const [isActive, setIsActive] = useState(true);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setValidationError(null);
    if (device) {
      setName(device.name ?? '');
      setOfficeLocationId(device.officeLocationId ?? '');
      setDeviceCode(device.deviceCode ?? '');
      setFirmwareVersion(device.firmwareVersion ?? '');
      setMode(device.mode ?? IotDeviceMode.ATTENDANCE);
      setIsActive(Boolean(device.isActive));
    } else {
      setName('');
      setOfficeLocationId(offices[0]?.id ?? '');
      setDeviceCode('');
      setFirmwareVersion('');
      setMode(IotDeviceMode.ATTENDANCE);
      setIsActive(true);
    }
  }, [device, offices, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (trimmedName.length < 3) {
      setValidationError('Nama perangkat minimal 3 karakter.');
      return;
    }
    if (!officeLocationId) {
      setValidationError('Pilih unit kantor penempatan perangkat terlebih dahulu.');
      return;
    }
    setValidationError(null);

    if (device) {
      await onUpdate(device.id, {
        name: trimmedName,
        officeLocationId,
        mode,
        isActive,
        ...(firmwareVersion.trim() ? { firmwareVersion: firmwareVersion.trim() } : {}),
      });
      return;
    }

    await onCreate({
      name: trimmedName,
      officeLocationId,
      mode,
      isActive,
      ...(deviceCode.trim() ? { deviceCode: deviceCode.trim() } : {}),
      ...(firmwareVersion.trim() ? { firmwareVersion: firmwareVersion.trim() } : {}),
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-foreground">
            <Cpu className="size-5 shrink-0 text-primary" aria-hidden="true" />
            <span>{isEdit ? 'Ubah Data Perangkat IoT' : 'Tambah Perangkat IoT Manual'}</span>
          </DialogTitle>
          <DialogDescription>
            {isEdit
              ? 'Perbarui identitas penempatan kantor, mode operasi, dan status aktif perangkat.'
              : 'Daftarkan perangkat secara manual dan dapatkan X-API-Key baru untuk konfigurasi firmware.'}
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

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="iot-device-name">Nama Perangkat</Label>
            <Input
              id="iot-device-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Reader Lobi Utama Gedung A"
              className="min-h-10 pointer-coarse:min-h-11"
              required
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="iot-device-office">Unit Kantor PLN</Label>
            <Select value={officeLocationId} onValueChange={setOfficeLocationId}>
              <SelectTrigger
                id="iot-device-office"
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

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {!isEdit ? (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="iot-device-code">Kode Perangkat (Opsional)</Label>
                <Input
                  id="iot-device-code"
                  value={deviceCode}
                  onChange={(e) => setDeviceCode(e.target.value)}
                  placeholder="Otomatis bila kosong"
                  className="min-h-10 pointer-coarse:min-h-11 font-mono text-sm"
                />
              </div>
            ) : (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="iot-device-mode">Mode Operasi</Label>
                <Select value={mode} onValueChange={(v) => setMode(v as IotDeviceMode)}>
                  <SelectTrigger
                    id="iot-device-mode"
                    className="min-h-10 pointer-coarse:min-h-11 w-full"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={IotDeviceMode.ATTENDANCE}>Mode Presensi</SelectItem>
                    <SelectItem value={IotDeviceMode.ENROLLMENT}>Mode Pendaftaran Kartu</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="iot-device-fw">Versi Firmware (Opsional)</Label>
              <Input
                id="iot-device-fw"
                value={firmwareVersion}
                onChange={(e) => setFirmwareVersion(e.target.value)}
                placeholder="Contoh: 1.0.0"
                className="min-h-10 pointer-coarse:min-h-11 font-mono text-sm"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-lg border border-border/80 px-3 py-2.5">
            <div className="flex flex-col gap-0.5">
              <Label htmlFor="iot-device-active" className="cursor-pointer font-medium">
                Status Perangkat Aktif
              </Label>
              <span className="text-xs text-muted-foreground">
                Perangkat nonaktif tidak dapat mengirim tap presensi.
              </span>
            </div>
            <Switch
              id="iot-device-active"
              checked={isActive}
              onCheckedChange={setIsActive}
              aria-label="Status perangkat aktif"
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
              disabled={isSubmitting}
              className="min-h-10 pointer-coarse:min-h-11 gap-1.5"
            >
              {isSubmitting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
              <span>{isEdit ? 'Simpan Perubahan' : 'Daftarkan Perangkat'}</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
