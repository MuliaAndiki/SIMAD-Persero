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
import { Label } from '@/components/atoms/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/atoms/select';
import { Textarea } from '@/components/atoms/textarea';
import type { RevokeRfidCardBody, RfidCardDto } from '@/types/api/iot.types';
import { Loader2, ShieldAlert } from 'lucide-react';
import { useEffect, useState } from 'react';

export interface IotRevokeCardDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  card: RfidCardDto | null;
  isSubmitting: boolean;
  onSubmit: (cardId: string, body: RevokeRfidCardBody) => Promise<void>;
}

/**
 * Dialog pencabutan atau pemblokiran kartu RFID hilang/tidak aktif.
 */
export function IotRevokeCardDialog({
  open,
  onOpenChange,
  card,
  isSubmitting,
  onSubmit,
}: IotRevokeCardDialogProps) {
  const [status, setStatus] = useState<'REVOKED' | 'LOST'>('LOST');
  const [reason, setReason] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setStatus('LOST');
    setReason('');
    setValidationError(null);
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!card) return;
    const trimmed = reason.trim();
    if (trimmed.length < 3) {
      setValidationError('Tuliskan alasan pencabutan atau kehilangan kartu.');
      return;
    }
    setValidationError(null);
    await onSubmit(card.id, { status, reason: trimmed });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-destructive">
            <ShieldAlert className="size-5 shrink-0" aria-hidden="true" />
            <span>Blokir / Cabut Kartu RFID</span>
          </DialogTitle>
          <DialogDescription>
            Kartu{' '}
            <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">
              {card?.uid ?? '-'}
            </code>{' '}
            {card?.intern?.fullName ? `milik ${card.intern.fullName} ` : ''}
            tidak lagi bisa dipakai melakukan presensi setelah diblokir.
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
            <Label htmlFor="revoke-card-status">Status Akhir Kartu</Label>
            <Select value={status} onValueChange={(v) => setStatus(v as 'REVOKED' | 'LOST')}>
              <SelectTrigger
                id="revoke-card-status"
                className="min-h-10 pointer-coarse:min-h-11 w-full"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="LOST">Hilang / Diblokir</SelectItem>
                <SelectItem value="REVOKED">Dicabut / Masa Magang Selesai</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="revoke-card-reason">Alasan Pencabutan / Blokir</Label>
            <Textarea
              id="revoke-card-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Contoh: Peserta melapor kartu hilang di area parkir kantor."
              rows={3}
              required
            />
          </div>

          <DialogFooter className="gap-2">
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
              variant="destructive"
              disabled={isSubmitting}
              className="min-h-10 pointer-coarse:min-h-11 gap-1.5"
            >
              {isSubmitting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
              <span>Blokir Kartu Sekarang</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
