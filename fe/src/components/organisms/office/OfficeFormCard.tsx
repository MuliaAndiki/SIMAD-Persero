'use client';

import { DEFAULT_ATTENDANCE_HOURS } from '@/constants/attendance.constants';

import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/atoms/card';
import { Input } from '@/components/atoms/input';
import { Label } from '@/components/atoms/label';
import { Switch } from '@/components/atoms/switch';
import { Textarea } from '@/components/atoms/textarea';
import type { DepartmentResponse } from '@/types/api/department.types';
import type { AttendanceSettingInput, OfficeResponse } from '@/types/api/office.types';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  Clock,
  ExternalLink,
  Info,
  Loader2,
  LocateFixed,
  MapPin,
  RotateCcw,
  Save,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import type React from 'react';
import { useState } from 'react';
import { toast } from 'sonner';

/** Peta interaktif Leaflet di-load secara dinamis dengan SSR dinonaktifkan */
const OfficeLocationMap = dynamic(
  () => import('./OfficeLocationMap').then((mod) => mod.OfficeLocationMap),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-72 sm:h-80 w-full flex-col items-center justify-center gap-2 rounded-xl border border-border bg-muted/30 text-sm text-muted-foreground">
        <Loader2 className="size-6 animate-spin text-primary" />
        <span>Memuat peta interaktif…</span>
      </div>
    ),
  },
);

export interface OfficeFormValues {
  name: string;
  address: string;
  latitude: string;
  longitude: string;
  radiusMeter: string;
  departmentIds: string[];
  attendanceSetting: {
    checkInStart: string;
    checkInEnd: string;
    checkOutStart: string;
    checkOutEnd: string;
    lateAfter: string;
    allowWeekend: boolean;
  };
}

interface OfficeFormCardProps {
  initialData?: OfficeResponse | null;
  departments: DepartmentResponse[];
  departmentsPending?: boolean;
  departmentsError?: boolean;
  departmentsErrorMessage?: string;
  onRetryDepartments?: () => void;
  isSaving: boolean;
  onSave: (values: OfficeFormValues) => Promise<void>;
}

export function OfficeFormCard({
  initialData,
  departments,
  departmentsPending = false,
  departmentsError = false,
  departmentsErrorMessage,
  onRetryDepartments,
  isSaving,
  onSave,
}: OfficeFormCardProps) {
  const isEdit = Boolean(initialData);

  const [form, setForm] = useState<OfficeFormValues>({
    name: initialData?.name ?? '',
    address: initialData?.address ?? '',
    latitude: initialData?.latitude != null ? String(initialData.latitude) : '',
    longitude: initialData?.longitude != null ? String(initialData.longitude) : '',
    radiusMeter: initialData?.radiusMeter != null ? String(initialData.radiusMeter) : '100',
    departmentIds: initialData?.departments ? initialData.departments.map((d) => d.id) : [],
    attendanceSetting: {
      checkInStart:
        initialData?.attendanceSetting?.checkInStart ?? DEFAULT_ATTENDANCE_HOURS.checkInStart,
      checkInEnd: initialData?.attendanceSetting?.checkInEnd ?? DEFAULT_ATTENDANCE_HOURS.checkInEnd,
      checkOutStart:
        initialData?.attendanceSetting?.checkOutStart ?? DEFAULT_ATTENDANCE_HOURS.checkOutStart,
      checkOutEnd:
        initialData?.attendanceSetting?.checkOutEnd ?? DEFAULT_ATTENDANCE_HOURS.checkOutEnd,
      lateAfter: initialData?.attendanceSetting?.lateAfter ?? DEFAULT_ATTENDANCE_HOURS.lateAfter,
      allowWeekend: initialData?.attendanceSetting?.allowWeekend ?? false,
    },
  });

  const [isGettingGps, setIsGettingGps] = useState(false);

  const handleGetCurrentLocation = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation tidak didukung oleh browser Anda');
      return;
    }

    setIsGettingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((prev) => ({
          ...prev,
          latitude: String(pos.coords.latitude.toFixed(6)),
          longitude: String(pos.coords.longitude.toFixed(6)),
        }));
        setIsGettingGps(false);
        toast.success('Koordinat GPS berhasil diambil dari lokasi saat ini');
      },
      (err) => {
        setIsGettingGps(false);
        toast.error(`Gagal mengambil koordinat: ${err.message}`);
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const handleLocationPicked = (lat: number, lng: number) => {
    setForm((prev) => ({
      ...prev,
      latitude: String(lat),
      longitude: String(lng),
    }));
  };

  const handleToggleDepartment = (deptId: string) => {
    setForm((prev) => ({
      ...prev,
      departmentIds: prev.departmentIds.includes(deptId)
        ? prev.departmentIds.filter((id) => id !== deptId)
        : [...prev.departmentIds, deptId],
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error('Nama kantor wajib diisi');
      return;
    }
    if (!form.latitude || !form.longitude) {
      toast.error('Koordinat latitude dan longitude wajib diisi. Silakan klik pada peta.');
      return;
    }
    await onSave(form);
  };

  const parsedLat = form.latitude ? Number.parseFloat(form.latitude) : null;
  const parsedLng = form.longitude ? Number.parseFloat(form.longitude) : null;
  const parsedRadius = form.radiusMeter ? Number.parseFloat(form.radiusMeter) : 100;

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      {/* Top Header & Actions */}
      <div className="flex flex-col justify-between gap-4 @2xl/main:flex-row @2xl/main:items-center">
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
            <span className="font-medium text-foreground break-words">
              {isEdit ? `Edit: ${initialData?.name}` : 'Tambah Kantor Baru'}
            </span>
          </div>
          <h1 className="text-xl font-bold text-foreground @xl/main:text-2xl">
            {isEdit ? 'Ubah Informasi & Pengaturan Kantor' : 'Tambah Lokasi Kantor PLN Baru'}
          </h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Konfigurasikan detail lokasi, batas lokasi pada peta, departemen yang dinaungi, dan
            jadwal waktu absensi kantor.
          </p>
        </div>

        <div className="flex shrink-0 flex-col gap-2 @xl/main:flex-row @xl/main:items-center">
          <Button
            variant="outline"
            asChild
            disabled={isSaving}
            className="min-h-9 w-full @xl/main:w-auto pointer-coarse:min-h-11"
          >
            <Link href="/hr_admin/offices">Batal</Link>
          </Button>
          <Button
            type="submit"
            disabled={isSaving}
            className="min-h-9 w-full gap-2 @xl/main:w-auto pointer-coarse:min-h-11"
          >
            {isSaving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
            {isSaving ? 'Menyimpan...' : isEdit ? 'Simpan Perubahan' : 'Buat Kantor'}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 @4xl/main:grid-cols-3">
        {/* Left Column: Office info & Geolocation */}
        <div className="flex min-w-0 flex-col gap-6 @4xl/main:col-span-2">
          {/* Card 1: Informasi Kantor & Lokasi */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Building2 className="size-5 text-primary" />
                Informasi Kantor & Titik Batas Lokasi
              </CardTitle>
              <CardDescription>
                Tentukan lokasi kantor pada peta dan sesuaikan radius toleransi jarak presensi
                peserta magang.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid gap-2">
                <Label htmlFor="name" className="font-semibold">
                  Nama Kantor / Unit PLN <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="name"
                  placeholder="Contoh: PT PLN (Persero) UID Lampung"
                  className="h-9 text-base pointer-coarse:h-11 md:text-sm"
                  value={form.name}
                  onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                  required
                />
              </div>

              <div className="grid gap-2">
                <Label htmlFor="address">Alamat Lengkap Kantor</Label>
                <Textarea
                  id="address"
                  rows={2}
                  placeholder="Jl. ZA. Pagar Alam No. 5, Rajabasa, Bandar Lampung"
                  className="text-base md:text-sm"
                  value={form.address}
                  onChange={(e) => setForm((prev) => ({ ...prev, address: e.target.value }))}
                />
              </div>

              {/* Interactive Map Picker Section */}
              <div className="space-y-4 rounded-xl border bg-muted/20 p-4">
                <div className="flex flex-col justify-between gap-2 @xl/main:flex-row @xl/main:items-center">
                  <div className="flex items-center gap-2">
                    <MapPin className="size-4 shrink-0 text-primary" />
                    <span className="text-sm font-semibold text-foreground">
                      Peta Interaktif Batas Lokasi Presensi
                    </span>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleGetCurrentLocation}
                    disabled={isGettingGps}
                    className="min-h-9 w-full gap-1.5 text-xs @xl/main:w-auto pointer-coarse:min-h-11"
                  >
                    {isGettingGps ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <LocateFixed className="size-3.5 text-primary" />
                    )}
                    Ambil Lokasi Saat Ini (GPS)
                  </Button>
                </div>

                {/* Map Component */}
                <OfficeLocationMap
                  latitude={parsedLat}
                  longitude={parsedLng}
                  radiusMeter={parsedRadius}
                  officeName={form.name || 'Kantor PLN'}
                  isInteractive={true}
                  onLocationSelect={handleLocationPicked}
                  heightClassName="h-80 sm:h-96"
                />

                <div className="grid grid-cols-1 gap-3 @2xl/main:grid-cols-3">
                  <div className="grid gap-1.5">
                    <Label htmlFor="latitude" className="text-xs font-medium">
                      Latitude <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="latitude"
                      type="number"
                      step="any"
                      placeholder="-5.381234"
                      className="h-9 text-base pointer-coarse:h-11 md:text-sm"
                      value={form.latitude}
                      onChange={(e) => setForm((prev) => ({ ...prev, latitude: e.target.value }))}
                      required
                    />
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor="longitude" className="text-xs font-medium">
                      Longitude <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="longitude"
                      type="number"
                      step="any"
                      placeholder="105.256789"
                      className="h-9 text-base pointer-coarse:h-11 md:text-sm"
                      value={form.longitude}
                      onChange={(e) => setForm((prev) => ({ ...prev, longitude: e.target.value }))}
                      required
                    />
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor="radiusMeter" className="text-xs font-medium">
                      Radius Batas Lokasi (Meter) <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="radiusMeter"
                      type="number"
                      min="10"
                      max="5000"
                      placeholder="100"
                      className="h-9 text-base pointer-coarse:h-11 md:text-sm"
                      value={form.radiusMeter}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, radiusMeter: e.target.value }))
                      }
                      required
                    />
                  </div>
                </div>

                {form.latitude && form.longitude && (
                  <div className="flex flex-col justify-between gap-2 border-t pt-2 text-xs text-muted-foreground @xl/main:flex-row @xl/main:items-center">
                    <span className="min-w-0 break-all">
                      Koordinat:{' '}
                      <strong className="text-foreground">
                        {form.latitude}, {form.longitude}
                      </strong>{' '}
                      (Radius: <strong className="text-foreground">{form.radiusMeter} m</strong>)
                    </span>
                    <a
                      href={`https://maps.google.com/?q=${form.latitude},${form.longitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex shrink-0 items-center gap-1 font-medium text-primary hover:underline"
                    >
                      Buka di Google Maps
                      <ExternalLink className="size-3" />
                    </a>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Card 2: Setting Waktu Absensi (Attendance Setting) */}
          <Card className="border-primary/20 bg-gradient-to-b from-primary/5 to-transparent">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Clock className="size-5 shrink-0 text-primary" />
                  <span>Pengaturan Jam & Waktu Absensi</span>
                </CardTitle>
                <Badge variant="outline" className="border-primary/30 bg-primary/10 text-primary">
                  Waktu Indonesia Barat (WIB)
                </Badge>
              </div>
              <CardDescription>
                Tentukan jendela waktu check-in, batas toleransi tepat waktu (maksimal jam 08:00
                WIB), dan waktu check-out.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-5">
              {/* Alert standard rule */}
              <div className="flex items-start gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-950 dark:text-amber-100">
                <Info className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <div className="space-y-1">
                  <p className="font-semibold">Standar Disiplin Presensi SIMAD PLN:</p>
                  <p className="opacity-90">
                    Batas kehadiran tepat waktu adalah <strong>08:00:00 WIB</strong>. Peserta magang
                    yang melakukan presensi di atas jam tersebut akan otomatis ditandai berstatus{' '}
                    <strong>TERLAMBAT</strong>.
                  </p>
                </div>
              </div>

              {/* Check-in group */}
              <div className="space-y-3 rounded-xl border bg-background p-4">
                <h4 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <span className="size-2 rounded-full bg-emerald-500" />
                  Sesi Masuk (Check-In)
                </h4>
                <div className="grid grid-cols-1 gap-3 @2xl/main:grid-cols-3">
                  <div className="grid gap-1.5">
                    <Label htmlFor="checkInStart" className="text-xs">
                      Jam Mulai Buka Masuk
                    </Label>
                    <Input
                      id="checkInStart"
                      type="time"
                      className="h-9 text-base pointer-coarse:h-11 md:text-sm"
                      value={form.attendanceSetting.checkInStart}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          attendanceSetting: {
                            ...prev.attendanceSetting,
                            checkInStart: e.target.value,
                          },
                        }))
                      }
                      required
                    />
                    <span className="text-xs text-muted-foreground">Bawaan: 06:00 WIB</span>
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor="lateAfter" className="text-xs font-semibold text-primary">
                      Batas Tepat Waktu (Max)
                    </Label>
                    <Input
                      id="lateAfter"
                      type="time"
                      value={form.attendanceSetting.lateAfter}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          attendanceSetting: {
                            ...prev.attendanceSetting,
                            lateAfter: e.target.value,
                          },
                        }))
                      }
                      required
                      className="h-9 border-primary text-base font-bold pointer-coarse:h-11 md:text-sm"
                    />
                    <span className="text-xs font-medium text-primary">
                      Lewat jam ini = Terlambat (08:00)
                    </span>
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor="checkInEnd" className="text-xs">
                      Batas Akhir Masuk
                    </Label>
                    <Input
                      id="checkInEnd"
                      type="time"
                      className="h-9 text-base pointer-coarse:h-11 md:text-sm"
                      value={form.attendanceSetting.checkInEnd}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          attendanceSetting: {
                            ...prev.attendanceSetting,
                            checkInEnd: e.target.value,
                          },
                        }))
                      }
                      required
                    />
                    <span className="text-xs text-muted-foreground">Bawaan: 10:00 WIB</span>
                  </div>
                </div>
              </div>

              {/* Check-out group */}
              <div className="space-y-3 rounded-xl border bg-background p-4">
                <h4 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <span className="size-2 rounded-full bg-blue-500" />
                  Sesi Pulang (Check-Out)
                </h4>
                <div className="grid grid-cols-1 gap-3 @xl/main:grid-cols-2">
                  <div className="grid gap-1.5">
                    <Label htmlFor="checkOutStart" className="text-xs">
                      Jam Mulai Buka Pulang
                    </Label>
                    <Input
                      id="checkOutStart"
                      type="time"
                      className="h-9 text-base pointer-coarse:h-11 md:text-sm"
                      value={form.attendanceSetting.checkOutStart}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          attendanceSetting: {
                            ...prev.attendanceSetting,
                            checkOutStart: e.target.value,
                          },
                        }))
                      }
                      required
                    />
                    <span className="text-xs text-muted-foreground">Bawaan: 16:00 WIB</span>
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor="checkOutEnd" className="text-xs">
                      Batas Akhir Pulang
                    </Label>
                    <Input
                      id="checkOutEnd"
                      type="time"
                      className="h-9 text-base pointer-coarse:h-11 md:text-sm"
                      value={form.attendanceSetting.checkOutEnd}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          attendanceSetting: {
                            ...prev.attendanceSetting,
                            checkOutEnd: e.target.value,
                          },
                        }))
                      }
                      required
                    />
                    <span className="text-xs text-muted-foreground">Bawaan: 20:00 WIB</span>
                  </div>
                </div>
              </div>

              {/* Weekend toggle */}
              <div className="flex items-center justify-between gap-4 rounded-xl border bg-background p-4">
                <div className="min-w-0 space-y-0.5">
                  <Label htmlFor="allowWeekend" className="text-sm font-semibold">
                    Izinkan Absensi Akhir Pekan (Sabtu & Minggu)
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Aktifkan jika unit ini memberlakukan piket dinas / kegiatan magang pada hari
                    libur akhir pekan.
                  </p>
                </div>
                <Switch
                  id="allowWeekend"
                  checked={form.attendanceSetting.allowWeekend}
                  onCheckedChange={(val) =>
                    setForm((prev) => ({
                      ...prev,
                      attendanceSetting: {
                        ...prev.attendanceSetting,
                        allowWeekend: val,
                      },
                    }))
                  }
                />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Embedded Departments Selection */}
        <div className="flex min-w-0 flex-col gap-6">
          <Card className="h-fit">
            <CardHeader>
              <CardTitle className="flex flex-wrap items-center justify-between gap-2 text-base">
                <span className="flex items-center gap-2">
                  <Building2 className="size-4 text-primary" />
                  Departemen / Bidang
                </span>
                <Badge variant="secondary" className="font-mono text-xs tabular-nums">
                  {form.departmentIds.length} Dipilih
                </Badge>
              </CardTitle>
              <CardDescription>
                Pilih departemen/divisi yang beroperasi di kantor unit ini.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {departmentsPending ? (
                <div className="flex items-center justify-center gap-2 py-6 text-xs text-muted-foreground">
                  <Loader2 className="size-4 animate-spin text-primary" />
                  <span>Memuat daftar departemen...</span>
                </div>
              ) : departmentsError ? (
                <div className="flex flex-col gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 size-4 shrink-0" />
                    <span className="break-words">
                      {departmentsErrorMessage || 'Gagal memuat daftar departemen.'}
                    </span>
                  </div>
                  {onRetryDepartments && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={onRetryDepartments}
                      className="min-h-9 w-fit bg-background text-foreground pointer-coarse:min-h-11"
                    >
                      <RotateCcw className="mr-1.5 size-3.5" />
                      Coba Lagi
                    </Button>
                  )}
                </div>
              ) : departments.length === 0 ? (
                <p className="py-4 text-center text-xs italic text-muted-foreground">
                  Belum ada data departemen master.
                </p>
              ) : (
                <div className="flex max-h-96 flex-col gap-2 overflow-y-auto pr-1">
                  {departments.map((dept) => {
                    const isSelected = form.departmentIds.includes(dept.id);
                    return (
                      <button
                        type="button"
                        key={dept.id}
                        onClick={() => handleToggleDepartment(dept.id)}
                        className={`flex min-h-11 items-center justify-between gap-2 rounded-lg border p-3 text-left transition-all ${
                          isSelected
                            ? 'border-primary bg-primary/10 font-medium text-primary'
                            : 'border-border text-foreground hover:bg-muted/40'
                        }`}
                      >
                        <div className="flex min-w-0 flex-col">
                          <span className="text-sm font-medium break-words">{dept.name}</span>
                          <span className="font-mono text-xs text-muted-foreground">
                            {dept.code}
                          </span>
                        </div>
                        {isSelected && <CheckCircle2 className="size-4 shrink-0 text-primary" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </form>
  );
}
