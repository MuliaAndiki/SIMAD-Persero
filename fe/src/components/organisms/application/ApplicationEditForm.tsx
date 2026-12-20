import { Button } from '@/components/atoms';
import { Input } from '@/components/atoms';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/atoms/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/atoms/select';
import type { ApplicationSectionService } from '@/components/page/application/ApplicationSection';
import type { ApplicationResponse, UpdateApplicationBody } from '@/types/api/application.types';
import type { OfficeResponse } from '@/types/api/office.types';
import { cn } from '@/utils/classname';
import { getFilePreviewUrl } from '@/utils/file-preview';
import {
  MAX_UPLOAD_FILE_SIZE,
  PDF_ALLOWED_EXTENSIONS,
  PDF_ALLOWED_MIME_TYPES,
  formatFileSize,
  validateUploadFile,
} from '@/utils/upload-error';
import { AlertCircle, Eye, EyeOff, FileText, UploadCloud } from 'lucide-react';
import { useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';

interface EditDraftFormProps {
  app: ApplicationResponse;
  service: ApplicationSectionService;
  offices: OfficeResponse[];
  isOfficesPending: boolean;
  isSubmitting: boolean;
  onCancel: () => void;
}
const EditDraftForm: React.FC<EditDraftFormProps> = ({
  app,
  service,
  offices,
  isOfficesPending,
  isSubmitting,
  onCancel,
}) => {
  // Initialize dengan data dari app yang ada
  const [file, setFile] = useState<File | null>(null);
  const [showPdfPreview, setShowPdfPreview] = useState(false);
  const [startDate, setStartDate] = useState(
    app.requestedStartDate ? new Date(app.requestedStartDate).toISOString().split('T')[0] : '',
  );
  const [endDate, setEndDate] = useState(
    app.requestedEndDate ? new Date(app.requestedEndDate).toISOString().split('T')[0] : '',
  );
  const [officeId, setOfficeId] = useState(app.officeLocationId ?? '');
  const [motivation, setMotivation] = useState(app.motivation ?? '');
  const [localError, setLocalError] = useState<string | null>(null);
  const [willChangeFile, setWillChangeFile] = useState(false);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0] ?? null;
    if (!selected) {
      setFile(null);
      setWillChangeFile(false);
      return;
    }

    const validationError = validateUploadFile(selected, {
      label: 'berkas',
      maxSizeBytes: MAX_UPLOAD_FILE_SIZE,
      allowedMimes: PDF_ALLOWED_MIME_TYPES,
      allowedExts: PDF_ALLOWED_EXTENSIONS,
      invalidTypeMessage: 'Format berkas harus PDF.',
    });

    if (validationError) {
      setLocalError(validationError);
      setFile(null);
      e.target.value = '';
      return;
    }

    setFile(selected);
    setWillChangeFile(true);
    setLocalError(null);
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLocalError(null);

    if (!startDate || !endDate) {
      setLocalError('Tanggal mulai dan selesai harus diisi.');
      return;
    }
    if (!officeId) {
      setLocalError('Lokasi kantor tujuan wajib dipilih.');
      return;
    }
    if (new Date(startDate) >= new Date(endDate)) {
      setLocalError('Tanggal mulai harus sebelum tanggal selesai.');
      return;
    }

    const updateData: UpdateApplicationBody = {
      requestedStartDate: new Date(startDate).toISOString(),
      requestedEndDate: new Date(endDate).toISOString(),
      motivation: motivation.trim() || undefined,
      officeLocationId: officeId,
    };

    // Jika ada file baru, upload dulu
    if (file) {
      try {
        const upload = await service.onUploadFile(file);
        if (!upload) {
          setLocalError(
            `Gagal mengunggah berkas baru ("${file.name}"): respons layanan upload kosong.`,
          );
          return;
        }
        updateData.coverLetterFileId = upload.fileId;
      } catch (err) {
        const detail =
          err instanceof Error && err.message
            ? err.message
            : 'kesalahan tidak diketahui saat mengunggah berkas';
        setLocalError(
          detail.includes(file.name)
            ? detail
            : `Gagal mengunggah berkas baru ("${file.name}"): ${detail}`,
        );
        return;
      }
    }

    await service.onUpdateDraft(app.id, updateData);
    onCancel(); // Kembali ke view mode
  };

  const fieldClass =
    'border-input flex h-9 w-full min-w-0 rounded-md border bg-transparent px-3 py-1 text-base shadow-xs outline-none placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] md:text-sm';

  return (
    <Card>
      <CardHeader>
        <CardTitle>Ubah Draf Pengajuan</CardTitle>
        <CardDescription>
          Perbarui informasi pengajuan magang Anda sebelum mengirimkan.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <label htmlFor="edit-startDate" className="text-sm font-medium">
                Tanggal Mulai *
              </label>
              <Input
                id="edit-startDate"
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="edit-endDate" className="text-sm font-medium">
                Tanggal Selesai *
              </label>
              <Input
                id="edit-endDate"
                type="date"
                required
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="edit-office" className="text-sm font-medium">
              Lokasi Kantor Tujuan *
            </label>
            <Select value={officeId} onValueChange={setOfficeId} disabled={isOfficesPending}>
              <SelectTrigger id="edit-office" className="w-full border-input border rounded-md">
                <SelectValue
                  placeholder={
                    isOfficesPending ? 'Memuat daftar kantor…' : 'Pilih kantor tujuan magang'
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {offices.map((office) => (
                  <SelectItem key={office.id} value={office.id}>
                    {office.name ?? 'Kantor'}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="edit-motivation" className="text-sm font-medium">
              Motivasi <span className="text-muted-foreground">(opsional)</span>
            </label>
            <textarea
              id="edit-motivation"
              rows={4}
              placeholder="Ceritakan alasan dan tujuan Anda mengikuti magang…"
              className={cn(fieldClass, 'h-auto py-2')}
              value={motivation}
              onChange={(e) => setMotivation(e.target.value)}
            />
          </div>

          {/* File yang sudah ada */}
          {app.introductionLetterFile && !willChangeFile && (
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium">Surat Pengantar Saat Ini</span>
              <div className="flex flex-col gap-3 rounded-lg border p-4 bg-muted/20">
                <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex items-center gap-3 min-w-0">
                    <FileText className="size-5 shrink-0 text-primary" />
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="truncate text-sm font-semibold">
                        {app.introductionLetterFile.originalName}
                      </span>
                      <span className="text-xs text-muted-foreground">Berkas saat ini</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setShowPdfPreview((prev) => !prev)}
                    >
                      {showPdfPreview ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                      {showPdfPreview ? 'Tutup Pratinjau' : 'Pratinjau PDF'}
                    </Button>
                    {(() => {
                      const previewUrl = getFilePreviewUrl(app.introductionLetterFile);
                      return previewUrl ? (
                        <Button asChild variant="outline" size="sm">
                          <a href={previewUrl} target="_blank" rel="noreferrer">
                            Buka di Tab Baru
                          </a>
                        </Button>
                      ) : null;
                    })()}
                  </div>
                </div>

                {showPdfPreview &&
                  (() => {
                    const previewUrl = getFilePreviewUrl(app.introductionLetterFile);
                    return previewUrl ? (
                      <div className="mt-2 w-full overflow-hidden rounded-lg border border-border bg-muted/10 shadow-inner">
                        <iframe
                          src={previewUrl}
                          className="h-[60dvh] min-h-[260px] max-h-[400px] w-full border-0"
                          title={`Pratinjau ${app.introductionLetterFile.originalName}`}
                        />
                      </div>
                    ) : null;
                  })()}
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setWillChangeFile(true)}
                className="self-start"
              >
                Ganti Berkas
              </Button>
            </div>
          )}

          {/* Upload file baru */}
          {willChangeFile && (
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium">
                Unggah Surat Pengantar Baru (PDF, maks. 1 MB)
              </span>
              <label
                htmlFor="edit-coverLetter"
                className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-8 text-center transition-colors hover:border-primary/50 hover:bg-muted/40"
              >
                <UploadCloud className="size-8 text-muted-foreground" />
                <span className="text-sm font-medium">
                  {file ? file.name : 'Klik untuk memilih berkas baru'}
                </span>
                <span className="text-xs text-muted-foreground">
                  {file
                    ? `Berkas baru siap diunggah (${formatFileSize(file.size)})`
                    : 'Unggah surat pengantar baru berstempel resmi dalam format PDF (maks. 1 MB)'}
                </span>
                <input
                  id="edit-coverLetter"
                  type="file"
                  accept=".pdf,application/pdf"
                  className="hidden"
                  onChange={handleFileChange}
                />
              </label>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setWillChangeFile(false);
                  setFile(null);
                }}
                className="self-start"
              >
                Batal Ganti Berkas
              </Button>
            </div>
          )}

          {localError && (
            <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
              <AlertCircle className="size-4 shrink-0" />
              {localError}
            </div>
          )}

          <div className="flex flex-col-reverse gap-2.5 border-t pt-4 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={onCancel}
              disabled={isSubmitting}
              className="w-full sm:w-auto"
            >
              Batal
            </Button>
            <Button type="submit" disabled={isSubmitting} className="w-full sm:w-auto">
              {isSubmitting ? 'Menyimpan…' : 'Simpan Perubahan'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
};

export default EditDraftForm;
