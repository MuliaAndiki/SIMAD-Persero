'use client';

import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/atoms/card';
import { DEFAULT_ATTENDANCE_HOURS } from '@/constants/attendance.constants';
import type { OfficeResponse } from '@/types/api/office.types';
import {
  ArrowLeft,
  Building2,
  Clock,
  Edit,
  ExternalLink,
  Loader2,
  MapPin,
  Trash2,
  Users,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import Link from 'next/link';

/** Peta interaktif Leaflet di-load secara dinamis dengan SSR dinonaktifkan */
const OfficeLocationMap = dynamic(
  () =>
    import('@/components/organisms/office/OfficeLocationMap').then((mod) => mod.OfficeLocationMap),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-72 w-full flex-col items-center justify-center gap-2 rounded-xl border border-border bg-muted/30 text-sm text-muted-foreground sm:h-80">
        <Loader2 className="size-6 animate-spin text-primary" />
        <span>Memuat peta lokasi kantor…</span>
      </div>
    ),
  },
);

interface OfficeDetailSectionProps {
  office: OfficeResponse;
  isDeleting: boolean;
  onDelete: () => void;
}

export function OfficeDetailSection({ office, isDeleting, onDelete }: OfficeDetailSectionProps) {
  const setting = office.attendanceSetting;
  const quotas = office.internshipQuotas || [];
  const activeQuota = quotas[0] || null;

  return (
    <section className="flex flex-col gap-4 sm:gap-6">
      {/* Top Header */}
      <div className="flex flex-col justify-between gap-3 @2xl/main:flex-row @2xl/main:items-center">
        <div className="min-w-0">
          <div className="mb-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <Link
              href="/hr_admin/offices"
              className="inline-flex min-h-9 items-center gap-1 hover:underline pointer-coarse:min-h-11"
            >
              <ArrowLeft className="size-3.5" />
              Daftar Kantor
            </Link>
            <span>/</span>
            <span className="font-medium text-foreground break-words">{office.name}</span>
          </div>
          <h1 className="flex items-start gap-2 text-xl font-bold text-foreground @xl/main:items-center @xl/main:text-2xl">
            <Building2 className="mt-0.5 size-6 shrink-0 text-primary @xl/main:mt-0 @xl/main:size-7" />
            <span className="break-words">{office.name}</span>
          </h1>
          {office.address && (
            <p className="mt-1 flex items-start gap-1.5 text-sm text-muted-foreground">
              <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <span className="break-words">{office.address}</span>
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Button
            type="button"
            variant="outline"
            aria-label="Hapus Kantor"
            className="min-h-9 shrink-0 text-destructive hover:bg-destructive/10 pointer-coarse:min-h-11"
            onClick={onDelete}
            disabled={isDeleting}
          >
            <Trash2 className="size-4" />
            <span className="hidden sm:inline">Hapus Kantor</span>
          </Button>
          <Button asChild className="min-h-9 flex-1 @xl/main:flex-none pointer-coarse:min-h-11">
            <Link href={`/hr_admin/offices/${office.id}/edit`}>
              <Edit className="mr-1.5 size-4" />
              Ubah Kantor & Jadwal
            </Link>
          </Button>
        </div>
      </div>

      {/* Map & Geolocation Section */}
      <Card>
        <CardHeader>
          <div className="flex flex-col justify-between gap-2 @2xl/main:flex-row @2xl/main:items-center">
            <div className="min-w-0">
              <CardTitle className="flex items-center gap-2 text-base">
                <MapPin className="size-4 shrink-0 text-primary" />
                <span>Peta Lokasi Kantor & Radius Geofence Presensi</span>
              </CardTitle>
              <CardDescription>
                Area lingkaran biru menunjukkan zona valid presensi GPS (Radius:{' '}
                {office.radiusMeter} meter).
              </CardDescription>
            </div>
            {office.latitude && office.longitude && (
              <a
                href={`https://maps.google.com/?q=${office.latitude},${office.longitude}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-primary/20 bg-primary/5 px-3 py-1.5 text-xs font-medium text-primary hover:underline pointer-coarse:min-h-11"
              >
                <ExternalLink className="size-3.5" />
                Buka di Google Maps
              </a>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <OfficeLocationMap
            latitude={office.latitude}
            longitude={office.longitude}
            radiusMeter={office.radiusMeter}
            officeName={office.name}
            isInteractive={false}
            showSearch={false}
            heightClassName="h-52 sm:h-80"
          />

          <div className="grid grid-cols-2 gap-2 border-t pt-2.5 text-xs @2xl/main:grid-cols-3">
            <div className="col-span-2 flex items-center justify-between gap-2 rounded-lg border bg-muted/30 p-2.5 @2xl/main:col-span-1">
              <span className="text-muted-foreground">Radius Toleransi:</span>
              <Badge variant="secondary" className="font-mono font-semibold tabular-nums">
                {office.radiusMeter} Meter
              </Badge>
            </div>
            <div className="flex flex-col gap-0.5 rounded-lg border bg-muted/30 p-2.5 @2xl/main:flex-row @2xl/main:items-center @2xl/main:justify-between">
              <span className="text-muted-foreground">Latitude</span>
              <span className="font-mono font-medium break-all">{office.latitude ?? '-'}</span>
            </div>
            <div className="flex flex-col gap-0.5 rounded-lg border bg-muted/30 p-2.5 @2xl/main:flex-row @2xl/main:items-center @2xl/main:justify-between">
              <span className="text-muted-foreground">Longitude</span>
              <span className="font-mono font-medium break-all">{office.longitude ?? '-'}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Setting Waktu Presensi */}
      <Card className="border-primary/20 bg-primary/5">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Clock className="size-4 shrink-0 text-primary" />
              <span>Pengaturan Waktu Absensi (WIB)</span>
            </CardTitle>
            <Badge
              variant="default"
              className="max-w-full bg-emerald-700 text-left text-xs whitespace-normal text-white"
            >
              {setting?.allowWeekend
                ? 'Senin - Minggu (Termasuk Libur)'
                : 'Senin - Jumat (Hari Kerja)'}
            </Badge>
          </div>
          <CardDescription>
            Aturan jam buka masuk, batas tepat waktu, dan jam pulang untuk unit kantor ini.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-4 @2xl/main:grid-cols-2">
            {/* Check-In info */}
            <div className="space-y-2 rounded-xl border bg-background p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <span className="size-2 rounded-full bg-emerald-500" />
                  Sesi Masuk (Check-In)
                </span>
                <Badge
                  variant="outline"
                  className="border-emerald-300 bg-emerald-500/10 text-xs text-emerald-700 dark:text-emerald-300"
                >
                  Batas: {setting?.lateAfter ?? DEFAULT_ATTENDANCE_HOURS.lateAfter} WIB
                </Badge>
              </div>
              <div className="space-y-1 text-xs text-muted-foreground">
                <p>
                  Rentang Waktu:{' '}
                  <strong>{setting?.checkInStart ?? DEFAULT_ATTENDANCE_HOURS.checkInStart}</strong>{' '}
                  s/d{' '}
                  <strong>{setting?.checkInEnd ?? DEFAULT_ATTENDANCE_HOURS.checkInEnd} WIB</strong>
                </p>
                <p className="text-xs text-amber-700 dark:text-amber-300">
                  * Lewat dari jam{' '}
                  <strong>{setting?.lateAfter ?? DEFAULT_ATTENDANCE_HOURS.lateAfter} WIB</strong>{' '}
                  otomatis dianggap{' '}
                  <span className="font-bold text-red-700 dark:text-red-400">Terlambat</span>.
                </p>
              </div>
            </div>

            {/* Check-Out info */}
            <div className="space-y-2 rounded-xl border bg-background p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <span className="size-2 rounded-full bg-blue-500" />
                  Sesi Pulang (Check-Out)
                </span>
                <Badge
                  variant="outline"
                  className="border-blue-300 bg-blue-500/10 text-xs text-blue-700 dark:text-blue-300"
                >
                  Mulai: {setting?.checkOutStart ?? DEFAULT_ATTENDANCE_HOURS.checkOutStart} WIB
                </Badge>
              </div>
              <div className="space-y-1 text-xs text-muted-foreground">
                <p>
                  Rentang Waktu:{' '}
                  <strong>
                    {setting?.checkOutStart ?? DEFAULT_ATTENDANCE_HOURS.checkOutStart}
                  </strong>{' '}
                  s/d{' '}
                  <strong>
                    {setting?.checkOutEnd ?? DEFAULT_ATTENDANCE_HOURS.checkOutEnd} WIB
                  </strong>
                </p>
                <p className="text-xs">
                  Presensi pulang wajib dilakukan sebelum jam{' '}
                  <strong>
                    {setting?.checkOutEnd ?? DEFAULT_ATTENDANCE_HOURS.checkOutEnd} WIB
                  </strong>
                  .
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Embedded Departments & Quota Section */}
      <div className="grid grid-cols-1 gap-6 @3xl/main:grid-cols-2">
        {/* Departemen yang dinaungi */}
        <Card className="min-w-0">
          <CardHeader className="pb-3">
            <CardTitle className="flex flex-wrap items-center justify-between gap-2 text-base">
              <span className="flex items-center gap-2">
                <Building2 className="size-4 shrink-0 text-primary" />
                Departemen / Bidang Penempatan
              </span>
              <Badge variant="secondary" className="font-mono text-xs tabular-nums">
                {office.departments.length} Bidang
              </Badge>
            </CardTitle>
            <CardDescription>
              Daftar divisi/bidang yang bernaung di bawah kantor {office.name}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {office.departments.length === 0 ? (
              <p className="py-4 text-center text-xs italic text-muted-foreground">
                Belum ada departemen yang dihubungkan ke kantor ini.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {office.departments.map((dept) => (
                  <Badge
                    key={dept.id}
                    variant="outline"
                    className="max-w-full flex-wrap gap-1.5 bg-muted/40 px-2.5 py-1.5 text-left text-xs font-medium whitespace-normal"
                  >
                    <Building2 className="size-3.5 shrink-0 text-primary" />
                    <span className="break-words">{dept.name}</span>
                    {dept.code && (
                      <span className="text-xs text-muted-foreground">({dept.code})</span>
                    )}
                  </Badge>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Kuota Magang Kantor */}
        <Card className="min-w-0">
          <CardHeader className="pb-3">
            <CardTitle className="flex flex-wrap items-center justify-between gap-2 text-base">
              <span className="flex items-center gap-2">
                <Users className="size-4 shrink-0 text-primary" />
                Kapasitas Kuota Magang Kantor
              </span>
              {activeQuota && (
                <Badge variant="default" className="bg-primary tabular-nums">
                  {activeQuota.totalCapacity} Total Slot
                </Badge>
              )}
            </CardTitle>
            <CardDescription>
              Alokasi kuota penerimaan peserta magang per bidang di kantor ini.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!activeQuota ? (
              <div className="flex flex-col items-center justify-center space-y-2 py-6 text-center">
                <p className="text-xs text-muted-foreground">
                  Belum ada master kuota yang dikonfigurasi untuk kantor ini.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  asChild
                  className="min-h-9 pointer-coarse:min-h-11"
                >
                  <Link href="/hr_admin/quotas">Atur Kuota Magang</Link>
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b pb-2 text-xs">
                  <span className="text-muted-foreground">Total Kapasitas Kuota:</span>
                  <strong className="text-foreground tabular-nums">
                    {activeQuota.totalCapacity} Peserta
                  </strong>
                </div>
                <div className="space-y-1.5">
                  <span className="block text-xs text-muted-foreground">
                    Alokasi per Departemen:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {(activeQuota.departmentAllocations || []).map((alloc: any) => (
                      <Badge
                        key={alloc.id || alloc.departmentId}
                        variant="secondary"
                        className="max-w-full px-2.5 py-1 text-left text-xs whitespace-normal"
                      >
                        <span className="mr-1 font-medium break-words">
                          {alloc.department?.name ?? 'Dept'}:
                        </span>
                        <strong className="tabular-nums">{alloc.capacity} Slot</strong>
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
