import type { DocAudience, DocCategoryGroup } from '@/lib/docs/schema';
import { AUDIENCE_LABEL } from '@/lib/docs/schema';
import { ArrowRight, BookOpen } from 'lucide-react';
import Link from 'next/link';
import { DocsBreadcrumb } from './DocsBreadcrumb';
import { DocsSearchDialog } from './DocsSearchDialog';

interface DocsIndexViewProps {
  audience: DocAudience;
  groups: DocCategoryGroup[];
  showArchiveBanner?: boolean;
}

export function DocsIndexView({ audience, groups, showArchiveBanner = false }: DocsIndexViewProps) {
  return (
    <div className="min-w-0">
      <DocsBreadcrumb items={[{ label: `Panduan ${AUDIENCE_LABEL[audience]}` }]} />

      <header className="mb-8 rounded-2xl border border-border bg-gradient-to-br from-primary/10 via-card to-card p-5 sm:p-7">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/12 px-3 py-1 text-xs font-semibold text-primary">
          <BookOpen className="size-3.5" aria-hidden="true" />
          Dokumentasi Resmi SIMAD
        </div>
        <h1 className="mt-3 text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
          Panduan {AUDIENCE_LABEL[audience]}
        </h1>
        <p className="mt-2 max-w-2xl text-sm sm:text-base text-muted-foreground leading-relaxed">
          {audience === 'candidate'
            ? 'Pelajari langkah lengkap menggunakan SIMAD PT PLN (Persero), mulai dari pembuatan akun, melengkapi profil magang, mengunggah dokumen persyaratan, hingga memantau hasil seleksi.'
            : 'Panduan praktis peserta magang aktif dan alumni: beranda, orientasi hari pertama, ID Card, presensi GPS & geofencing, koreksi absensi, hingga unduh dan verifikasi QR sertifikat.'}
        </p>

        <div className="mt-5 max-w-md">
          <DocsSearchDialog audience={audience} />
        </div>
      </header>

      {showArchiveBanner && (
        <div className="mb-6 rounded-xl border border-warning/60 bg-warning/15 p-4 text-sm text-foreground dark:bg-warning/10">
          <p className="font-semibold text-amber-800 dark:text-warning">Mode Arsip Alumni</p>
          <p className="mt-1 text-xs sm:text-sm text-foreground/90 leading-relaxed">
            Akun Anda berstatus alumni terarsip. Anda tetap dapat membaca panduan sertifikat QR,
            penjelasan masa simpan 15 hari, dan FAQ.
          </p>
        </div>
      )}

      <div className="space-y-8">
        {groups.map((group) => (
          <section key={group.category} aria-labelledby={`cat-${group.category}`}>
            <h2
              id={`cat-${group.category}`}
              className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-foreground"
            >
              <span className="size-2 rounded-full bg-primary" aria-hidden="true" />
              {group.category}
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {group.items.map((item) => (
                <Link
                  key={item.slug}
                  href={item.href}
                  className="group flex flex-col justify-between rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/50 hover:bg-muted/35"
                >
                  <div>
                    <h3 className="text-base font-semibold text-foreground group-hover:text-primary leading-snug">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 text-xs sm:text-sm text-muted-foreground leading-relaxed line-clamp-2">
                      {item.summary}
                    </p>
                  </div>
                  <div className="mt-3 flex items-center justify-between text-xs font-medium text-primary">
                    <span>Baca panduan</span>
                    <ArrowRight
                      className="size-3.5 transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </div>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
