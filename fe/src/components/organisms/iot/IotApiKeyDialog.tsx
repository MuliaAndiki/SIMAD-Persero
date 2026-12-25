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
import { AlertTriangle, Check, Copy, KeyRound } from 'lucide-react';
import { useEffect, useState } from 'react';

export interface IotApiKeyDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: 'create' | 'rotate';
  deviceName: string;
  deviceCode: string | null;
  apiKey: string | null;
}

/**
 * Dialog keamanan untuk menampilkan X-API-Key perangkat IoT satu kali saja
 * segera setelah pembuatan manual atau rotasi kunci.
 */
export function IotApiKeyDialog({
  open,
  onOpenChange,
  mode,
  deviceName,
  deviceCode,
  apiKey,
}: IotApiKeyDialogProps) {
  const [copiedKey, setCopiedKey] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);

  useEffect(() => {
    if (open) {
      setCopiedKey(false);
      setAcknowledged(false);
    }
  }, [open]);

  const handleCopy = async () => {
    if (!apiKey || typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(apiKey);
      setCopiedKey(true);
      setAcknowledged(true);
    } catch {
      setCopiedKey(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-foreground">
            <KeyRound className="size-5 shrink-0 text-primary" aria-hidden="true" />
            <span>
              {mode === 'rotate' ? 'API Key Baru Perangkat IoT' : 'Simpan API Key Perangkat IoT'}
            </span>
          </DialogTitle>
          <DialogDescription>
            Kredensial untuk <strong className="text-foreground">{deviceName}</strong> hanya
            ditampilkan satu kali sekarang demi keamanan akses perangkat keras.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <div className="flex items-start gap-2.5 rounded-lg border border-amber-400 bg-amber-50 p-3 text-xs text-amber-950 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-100">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <p className="leading-relaxed">
              {mode === 'rotate'
                ? 'API Key lama langsung dicabut dan tidak berlaku lagi. Salin kunci baru di bawah ke konfigurasi firmware ESP32-S3 sebelum menutup jendela ini.'
                : 'Setelah jendela ini ditutup, kunci mentah tidak dapat dilihat kembali dari SIMAD. Simpan ke konfigurasi ESP32-S3 atau lakukan rotasi kunci bila hilang.'}
            </p>
          </div>

          {deviceCode ? (
            <div className="flex flex-col gap-1">
              <span className="text-xs font-medium text-muted-foreground">Kode Perangkat</span>
              <code className="rounded-md border bg-muted px-3 py-2 font-mono text-sm font-semibold text-foreground select-all">
                {deviceCode}
              </code>
            </div>
          ) : null}

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">X-API-Key Perangkat</span>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-stretch">
              <code className="flex-1 break-all rounded-md border bg-muted px-3 py-2.5 font-mono text-xs text-foreground select-all sm:text-sm">
                {apiKey || '-'}
              </code>
              <Button
                type="button"
                variant={copiedKey ? 'secondary' : 'default'}
                onClick={handleCopy}
                disabled={!apiKey}
                className="min-h-10 pointer-coarse:min-h-11 shrink-0 gap-1.5"
              >
                {copiedKey ? (
                  <>
                    <Check className="size-4" aria-hidden="true" />
                    <span>Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="size-4" aria-hidden="true" />
                    <span>Salin Kunci</span>
                  </>
                )}
              </Button>
            </div>
          </div>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-md border border-border/70 p-3 text-xs text-foreground">
            <input
              type="checkbox"
              checked={acknowledged}
              onChange={(e) => setAcknowledged(e.target.checked)}
              className="mt-0.5 size-4 shrink-0 cursor-pointer accent-primary"
            />
            <span>
              Saya sudah menyalin dan menyimpan API Key di tempat aman untuk perangkat{' '}
              <strong>{deviceName}</strong>.
            </span>
          </label>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={!acknowledged}
            onClick={() => onOpenChange(false)}
            className="min-h-10 pointer-coarse:min-h-11"
          >
            Selesai &amp; Tutup
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
