import { Button } from '@/components/atoms/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/atoms/dialog';
import { KeyValueList } from '@/components/organisms/table/KeyValueList';
import type { InternshipResponse } from '@/types/api/internship.types';
import { Award, Loader2 } from 'lucide-react';

export interface GenerateCertificateModalProps {
  open: boolean;
  isPending: boolean;
  internship: InternshipResponse | null;
  onClose: () => void;
  onSubmit: (internshipId: string) => Promise<void>;
}

export function GenerateCertificateModal({
  open,
  isPending,
  internship,
  onClose,
  onSubmit,
}: GenerateCertificateModalProps) {
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!internship) return;
    await onSubmit(internship.id);
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(val) => !val && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Award className="size-5 shrink-0 text-primary" />
            <span>Terbitkan Sertifikat Magang</span>
          </DialogTitle>
          <DialogDescription>
            Terbitkan sertifikat digital resmi untuk peserta magang{' '}
            <span className="font-semibold text-foreground break-words">
              {internship?.internProfile?.user.fullName}
            </span>
            . Berkas PDF sertifikat akan dibuat otomatis dan dapat diunduh oleh peserta.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 py-2">
          <div className="rounded-lg border bg-muted/30 p-3.5">
            <KeyValueList
              columns={1}
              items={[
                { label: 'Peserta', value: internship?.internProfile?.user.fullName },
                { label: 'Departemen', value: internship?.department?.name },
                { label: 'Instansi', value: internship?.internProfile?.institution?.name },
              ]}
            />
          </div>

          <DialogFooter className="sticky bottom-0 z-10 -mx-4 -mb-4 mt-2 flex-col-reverse gap-2 border-t bg-background px-4 py-3 sm:-mx-6 sm:-mb-6 sm:flex-row sm:justify-end sm:px-6 sm:py-4">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isPending}
              className="min-h-10 w-full sm:w-auto pointer-coarse:min-h-11"
            >
              Batal
            </Button>
            <Button
              type="submit"
              disabled={isPending || !internship}
              className="min-h-10 w-full sm:w-auto pointer-coarse:min-h-11"
            >
              {isPending && <Loader2 className="mr-1.5 size-4 animate-spin" />}
              Terbitkan Sertifikat
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
