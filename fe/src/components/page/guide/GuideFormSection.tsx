import { Button } from '@/components/atoms/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/atoms/card';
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
import { Textarea } from '@/components/atoms/textarea';
import { GuideVideoPlayer } from '@/components/organisms/guide/GuideVideoPlayer';
import { ArrowLeft, Loader2 } from 'lucide-react';
import Link from 'next/link';

export interface GuideFormState {
  title: string;
  slug: string;
  category: string;
  description: string;
  videoUrl: string;
  content: string;
  displayOrder: number;
  isPublished: boolean;
}

export type GuideFormField = keyof GuideFormState;

export interface GuideFormSectionProps {
  mode: 'create' | 'edit';
  form: GuideFormState;
  isPending: boolean;
  backHref: string;
  onTitleChange: (value: string) => void;
  onFieldChange: (field: GuideFormField, value: string | boolean | number) => void;
  onSubmit: () => void;
}

export const GUIDE_FORM_DEFAULT: GuideFormState = {
  title: '',
  slug: '',
  category: 'ONBOARDING',
  description: '',
  videoUrl: '',
  content: '',
  displayOrder: 0,
  isPublished: true,
};

export function GuideFormSection({
  mode,
  form,
  isPending,
  backHref,
  onTitleChange,
  onFieldChange,
  onSubmit,
}: GuideFormSectionProps) {
  const isValid = form.title.trim().length > 0 && form.content.trim().length > 0;

  return (
    <section className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <Button
        asChild
        variant="ghost"
        size="sm"
        className="-ml-2 min-h-9 gap-1.5 self-start px-2 text-xs pointer-coarse:min-h-11"
      >
        <Link href={backHref}>
          <ArrowLeft className="size-3.5" />
          Kembali ke daftar panduan
        </Link>
      </Button>

      <Card>
        <CardHeader>
          <CardTitle>{mode === 'create' ? 'Tambah Panduan Baru' : 'Edit Panduan'}</CardTitle>
          <CardDescription>
            Buat atau perbarui materi panduan modul dan tutorial video untuk peserta magang.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="grid gap-5"
            onSubmit={(e) => {
              e.preventDefault();
              onSubmit();
            }}
          >
            <div className="grid grid-cols-1 gap-5 @2xl/main:grid-cols-3">
              <div className="grid min-w-0 gap-2 @2xl/main:col-span-2">
                <Label htmlFor="guideTitle">Judul Panduan *</Label>
                <Input
                  id="guideTitle"
                  placeholder="Contoh: Tata Cara Presensi & Batas Lokasi"
                  className="h-9 text-base pointer-coarse:h-11 md:text-sm"
                  value={form.title}
                  onChange={(e) => onTitleChange(e.target.value)}
                  required
                />
              </div>
              <div className="grid min-w-0 gap-2">
                <Label htmlFor="guideCategory">Kategori *</Label>
                <Select value={form.category} onValueChange={(v) => onFieldChange('category', v)}>
                  <SelectTrigger id="guideCategory" className="h-9 w-full pointer-coarse:h-11">
                    <SelectValue placeholder="Pilih Kategori" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ONBOARDING">Orientasi</SelectItem>
                    <SelectItem value="ATTENDANCE">Presensi</SelectItem>
                    <SelectItem value="LOGBOOK">Jurnal</SelectItem>
                    <SelectItem value="FINAL_REPORT">Laporan Akhir</SelectItem>
                    <SelectItem value="CERTIFICATE">Sertifikat</SelectItem>
                    <SelectItem value="GENERAL">Umum</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-5 @2xl/main:grid-cols-2">
              <div className="grid min-w-0 gap-2">
                <Label htmlFor="guideSlug">Slug URL (Opsional)</Label>
                <Input
                  id="guideSlug"
                  placeholder="contoh-tata-cara-presensi"
                  className="h-9 text-base pointer-coarse:h-11 md:text-sm"
                  value={form.slug}
                  onChange={(e) => onFieldChange('slug', e.target.value)}
                />
              </div>
              <div className="grid min-w-0 gap-2">
                <Label htmlFor="guideOrder">Urutan Tampil (Display Order)</Label>
                <Input
                  id="guideOrder"
                  type="number"
                  min="0"
                  className="h-9 text-base pointer-coarse:h-11 md:text-sm"
                  value={form.displayOrder}
                  onChange={(e) => onFieldChange('displayOrder', Number(e.target.value))}
                />
              </div>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="guideDesc">Ringkasan / Deskripsi Singkat</Label>
              <Input
                id="guideDesc"
                placeholder="Deskripsi singkat panduan..."
                className="h-9 text-base pointer-coarse:h-11 md:text-sm"
                value={form.description}
                onChange={(e) => onFieldChange('description', e.target.value)}
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="guideVideo">Tautan Video Tutorial (YouTube / MP4)</Label>
              <Input
                id="guideVideo"
                placeholder="https://www.youtube.com/watch?v=..."
                className="h-9 text-base pointer-coarse:h-11 md:text-sm"
                value={form.videoUrl}
                onChange={(e) => onFieldChange('videoUrl', e.target.value)}
              />
              {form.videoUrl.trim() && (
                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-muted-foreground">Pratinjau Video</span>
                  <GuideVideoPlayer
                    url={form.videoUrl.trim()}
                    title={form.title || 'Pratinjau Video'}
                  />
                </div>
              )}
            </div>

            <div className="grid gap-2">
              <Label htmlFor="guideContent">Konten Panduan / Petunjuk Lengkap *</Label>
              <Textarea
                id="guideContent"
                placeholder="Tulis langkah-langkah detail atau petunjuk bagi peserta magang..."
                rows={8}
                className="min-h-40 text-base @2xl/main:min-h-72 md:text-sm"
                value={form.content}
                onChange={(e) => onFieldChange('content', e.target.value)}
                required
              />
            </div>

            <div className="flex items-center justify-between gap-4 rounded-xl border bg-muted/20 p-3.5">
              <div className="min-w-0 space-y-0.5">
                <Label htmlFor="isPublished" className="cursor-pointer text-sm font-medium">
                  Publikasikan panduan ini ke peserta magang
                </Label>
                <p className="text-xs text-muted-foreground">
                  Aktifkan agar panduan langsung muncul di halaman Pusat Panduan peserta.
                </p>
              </div>
              <Switch
                id="isPublished"
                checked={form.isPublished}
                onCheckedChange={(checked) => onFieldChange('isPublished', checked)}
              />
            </div>

            <div className="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                asChild
                disabled={isPending}
                className="min-h-10 w-full sm:w-auto pointer-coarse:min-h-11"
              >
                <Link href={backHref}>Batal</Link>
              </Button>
              <Button
                type="submit"
                disabled={isPending || !isValid}
                className="min-h-10 w-full sm:w-auto pointer-coarse:min-h-11"
              >
                {isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
                {isPending
                  ? 'Menyimpan...'
                  : mode === 'create'
                    ? 'Buat Panduan'
                    : 'Simpan Perubahan'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </section>
  );
}
