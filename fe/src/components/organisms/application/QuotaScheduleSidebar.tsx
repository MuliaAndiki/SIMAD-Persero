'use client';

import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import { Card } from '@/components/atoms/card';
import type {
  DepartmentAvailabilityInfo,
  OfficeAvailabilityItem,
  QuotaAvailabilityResult,
  QuotaOccupantItem,
} from '@/types/api/quota.types';
import { cn } from '@/utils/classname';
import { diffDaysFromToday } from '@/utils/date-utils';
import { formatDate } from '@/utils/string.format';
import {
  AlertTriangle,
  Briefcase,
  Building2,
  CalendarCheck2,
  CalendarClock,
  CalendarRange,
  CheckCircle2,
  Clock,
  Info,
  Loader2,
  MapPin,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';

export interface QuotaScheduleSidebarProps {
  mode: 'view' | 'approve' | 'reject';
  selectedOfficeId: string;
  selectedOfficeName?: string | null;
  selectedDepartmentId: string;
  startDate: string;
  endDate: string;
  durationLabel?: string | null;
  officeAvailability?: QuotaAvailabilityResult | null;
  isOfficeLoading: boolean;
  allOfficesAvailability?: QuotaAvailabilityResult | null;
  isAllOfficesLoading: boolean;
  onSelectOffice?: (officeId: string) => void;
  onSelectDepartment?: (departmentId: string) => void;
  onApplySuggestedDate?: (isoDate: string) => void;
}

type SidebarTab = 'office' | 'all';
type OccupantFilter = 'all' | 'conflict' | 'department';

function getOccupancyColor(occupied: number, capacity: number) {
  if (capacity <= 0) {
    return { bar: 'bg-muted-foreground/30', badge: 'text-muted-foreground' };
  }
  const ratio = occupied / capacity;
  if (ratio >= 1) {
    return { bar: 'bg-destructive', badge: 'text-destructive' };
  }
  if (ratio >= 0.75) {
    return { bar: 'bg-amber-500', badge: 'text-amber-600 dark:text-amber-400' };
  }
  return { bar: 'bg-emerald-500', badge: 'text-emerald-600 dark:text-emerald-400' };
}

function formatExitCountdown(endIsoDate: string): string {
  const days = diffDaysFromToday(endIsoDate);
  if (days === null) return '';
  if (days < 0) return 'Baru selesai';
  if (days === 0) return 'Keluar hari ini';
  if (days === 1) return 'Keluar besok';
  if (days <= 30) return `Sisa ${days} hari`;
  const approxMonths = Math.floor(days / 30);
  const remDays = days % 30;
  return remDays > 0 ? `±${approxMonths} bln ${remDays} hr lagi` : `±${approxMonths} bln lagi`;
}

export function QuotaScheduleSidebar({
  mode,
  selectedOfficeId,
  selectedOfficeName,
  selectedDepartmentId,
  startDate,
  endDate,
  durationLabel,
  officeAvailability,
  isOfficeLoading,
  allOfficesAvailability,
  isAllOfficesLoading,
  onSelectOffice,
  onSelectDepartment,
  onApplySuggestedDate,
}: QuotaScheduleSidebarProps) {
  const [activeTab, setActiveTab] = useState<SidebarTab>(selectedOfficeId ? 'office' : 'all');
  const [occupantFilter, setOccupantFilter] = useState<OccupantFilter>('all');

  const occupants: QuotaOccupantItem[] = officeAvailability?.occupants ?? [];
  const departments: DepartmentAvailabilityInfo[] = officeAvailability?.departments ?? [];
  const allOffices: OfficeAvailabilityItem[] = allOfficesAvailability?.offices ?? [];

  const hasActiveQuota = Boolean(
    officeAvailability?.quotaId && officeAvailability.totalCapacity > 0,
  );
  const selectedDeptInfo = useMemo(
    () => departments.find((d) => d.departmentId === selectedDepartmentId) ?? null,
    [departments, selectedDepartmentId],
  );

  const isOfficeFull = hasActiveQuota && (officeAvailability?.totalAvailable ?? 0) <= 0;
  const isDeptFull = Boolean(selectedDeptInfo && selectedDeptInfo.available <= 0);
  const isConflictFull = isOfficeFull || isDeptFull;

  const suggestedDate = isDeptFull
    ? (selectedDeptInfo?.nextAvailableDate ??
      officeAvailability?.departmentNextAvailableDate ??
      null)
    : isOfficeFull
      ? (officeAvailability?.nextAvailableDate ?? null)
      : null;

  const earliestEndDate = isDeptFull
    ? (selectedDeptInfo?.earliestEndDate ?? officeAvailability?.departmentEarliestEndDate ?? null)
    : (officeAvailability?.earliestEndDate ?? null);

  const conflictCount = useMemo(
    () => occupants.filter((o) => o.overlapsRequestedPeriod).length,
    [occupants],
  );
  const selectedDeptOccupantCount = useMemo(
    () =>
      selectedDepartmentId
        ? occupants.filter((o) => o.departmentId === selectedDepartmentId).length
        : 0,
    [occupants, selectedDepartmentId],
  );

  const filteredOccupants = useMemo(() => {
    if (occupantFilter === 'conflict') {
      return occupants.filter((o) => o.overlapsRequestedPeriod);
    }
    if (occupantFilter === 'department' && selectedDepartmentId) {
      return occupants.filter((o) => o.departmentId === selectedDepartmentId);
    }
    return occupants;
  }, [occupants, occupantFilter, selectedDepartmentId]);

  const officeColor = getOccupancyColor(
    officeAvailability?.totalOccupied ?? 0,
    officeAvailability?.totalCapacity ?? 0,
  );
  const officePct =
    officeAvailability && officeAvailability.totalCapacity > 0
      ? Math.min(
          100,
          Math.round((officeAvailability.totalOccupied / officeAvailability.totalCapacity) * 100),
        )
      : 0;

  return (
    <Card className="p-4 sm:p-5 flex flex-col gap-4 border-border/80">
      {/* Header & Switcher */}
      <div className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-col gap-0.5">
            <h2 className="text-base font-semibold text-foreground flex items-center gap-2">
              <Users className="size-4 text-primary shrink-0" />
              Monitor Kuota & Jadwal
            </h2>
            <p className="text-xs text-muted-foreground">
              Cek sisa slot kantor, departemen, & jadwal keluar peserta agar tidak bentrok.
            </p>
          </div>
          {(isOfficeLoading || isAllOfficesLoading) && (
            <Loader2 className="size-4 animate-spin text-primary shrink-0 mt-0.5" />
          )}
        </div>

        {/* Periode yang sedang disimulasikan */}
        {startDate && endDate && (
          <div className="flex items-center justify-between gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-xs">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <CalendarRange className="size-3.5 text-primary shrink-0" />
              <span>Periode dicek:</span>
            </span>
            <span className="font-semibold text-foreground text-right">
              {formatDate(startDate)} – {formatDate(endDate)}
              {durationLabel ? (
                <span className="ml-1 font-normal text-muted-foreground">({durationLabel})</span>
              ) : null}
            </span>
          </div>
        )}

        {/* Tab Kantor Terpilih vs Semua Kantor */}
        <div className="grid grid-cols-2 rounded-lg bg-muted p-1 text-xs font-medium">
          <button
            type="button"
            onClick={() => setActiveTab('office')}
            className={cn(
              'min-h-9 pointer-coarse:min-h-11 rounded-md px-2.5 py-1.5 transition-colors flex items-center justify-center gap-1.5',
              activeTab === 'office'
                ? 'bg-background text-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <MapPin className="size-3.5 shrink-0" />
            <span className="truncate">Kantor Terpilih</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('all')}
            className={cn(
              'min-h-9 pointer-coarse:min-h-11 rounded-md px-2.5 py-1.5 transition-colors flex items-center justify-center gap-1.5',
              activeTab === 'all'
                ? 'bg-background text-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <Building2 className="size-3.5 shrink-0" />
            <span className="truncate">Semua Kantor ({allOffices.length})</span>
          </button>
        </div>
      </div>

      {/* TAB 1: DETAIL KANTOR TERPILIH */}
      {activeTab === 'office' ? (
        !selectedOfficeId ? (
          <div className="rounded-lg border border-dashed bg-muted/20 p-4 text-center text-xs text-muted-foreground flex flex-col items-center gap-2">
            <Info className="size-5 text-muted-foreground/70" />
            <p>
              Pilih lokasi kantor terlebih dahulu untuk melihat detail kuota dan jadwal keluar anak
              magang.
            </p>
            {allOffices.length > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-xs"
                onClick={() => setActiveTab('all')}
              >
                Lihat Semua Kantor
              </Button>
            )}
          </div>
        ) : isOfficeLoading && !officeAvailability ? (
          <div className="space-y-3 py-2">
            <div className="h-16 rounded-lg bg-muted/50 animate-pulse" />
            <div className="h-24 rounded-lg bg-muted/40 animate-pulse" />
            <div className="h-32 rounded-lg bg-muted/30 animate-pulse" />
          </div>
        ) : !hasActiveQuota ? (
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-800 dark:text-amber-300 flex flex-col gap-2">
            <div className="flex items-start gap-2">
              <Info className="size-4 shrink-0 mt-0.5" />
              <div className="flex flex-col gap-0.5">
                <p className="font-semibold">Kuota Kantor Belum Diatur</p>
                <p className="opacity-90">
                  Kantor <strong>{selectedOfficeName || 'terpilih'}</strong> belum memiliki batas
                  kuota aktif sehingga persetujuan tidak dibatasi slot.
                </p>
              </div>
            </div>
            <Link
              href="/hr_admin/quotas"
              className="text-xs font-semibold underline underline-offset-2 w-fit"
            >
              Kelola Kuota Kantor →
            </Link>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {/* Banner Status Slot Real-Time */}
            {isConflictFull ? (
              <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-3.5 text-xs flex flex-col gap-2.5">
                <div className="flex items-start gap-2 text-destructive">
                  <AlertTriangle className="size-4 shrink-0 mt-0.5" />
                  <div className="flex flex-col gap-0.5">
                    <span className="font-semibold text-sm">Kuota Penuh / Bentrok Jadwal</span>
                    <span className="text-destructive/90 leading-relaxed">
                      {isOfficeFull
                        ? `Total kapasitas kantor penuh (${officeAvailability?.totalOccupied}/${officeAvailability?.totalCapacity} terisi) pada periode ini.`
                        : `Alokasi departemen ${selectedDeptInfo?.departmentName} penuh (${selectedDeptInfo?.occupied}/${selectedDeptInfo?.allocatedCapacity} terisi) pada periode ini.`}
                    </span>
                  </div>
                </div>

                {(earliestEndDate || suggestedDate) && (
                  <div className="rounded-lg bg-background/90 border border-destructive/20 p-2.5 flex flex-col gap-2">
                    {earliestEndDate && (
                      <p className="text-[11px] text-muted-foreground flex items-center gap-1.5">
                        <Clock className="size-3.5 text-amber-600 shrink-0" />
                        <span>
                          Peserta terawal keluar pada{' '}
                          <strong className="text-foreground">{formatDate(earliestEndDate)}</strong>
                          .
                        </span>
                      </p>
                    )}
                    {suggestedDate && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-border/60">
                        <div className="flex flex-col">
                          <span className="text-[10px] uppercase tracking-wide text-muted-foreground font-semibold">
                            Saran Tanggal Masuk Aman
                          </span>
                          <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                            {formatDate(suggestedDate)}
                          </span>
                        </div>
                        {mode === 'approve' && onApplySuggestedDate && (
                          <Button
                            type="button"
                            size="sm"
                            className="h-7 px-2.5 text-xs gap-1"
                            onClick={() => onApplySuggestedDate(suggestedDate)}
                          >
                            <CalendarCheck2 className="size-3.5" />
                            Pakai Tanggal Ini
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs flex items-start gap-2.5 text-emerald-800 dark:text-emerald-300">
                <CheckCircle2 className="size-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
                <div className="flex flex-col gap-0.5">
                  <span className="font-semibold text-sm">Slot Tersedia — Tidak Bentrok</span>
                  <span className="opacity-90">
                    Kantor tersisa <strong>{officeAvailability?.totalAvailable}</strong> dari{' '}
                    {officeAvailability?.totalCapacity} slot
                    {selectedDeptInfo
                      ? ` • ${selectedDeptInfo.departmentName}: sisa ${selectedDeptInfo.available}/${selectedDeptInfo.allocatedCapacity} slot`
                      : ''}
                    .
                  </span>
                </div>
              </div>
            )}

            {/* Kapasitas Total Kantor */}
            <div className="rounded-lg border bg-card p-3 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-foreground flex items-center gap-1.5 truncate">
                  <Building2 className="size-3.5 text-primary shrink-0" />
                  <span className="truncate">
                    {officeAvailability?.officeName || selectedOfficeName || 'Kantor Terpilih'}
                  </span>
                </span>
                <Badge
                  variant={isOfficeFull ? 'destructive' : 'secondary'}
                  className="text-[11px] shrink-0"
                >
                  {isOfficeFull ? 'Penuh' : `Sisa ${officeAvailability?.totalAvailable ?? 0} slot`}
                </Badge>
              </div>
              <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                <div
                  className={cn('h-full rounded-full transition-all duration-300', officeColor.bar)}
                  style={{ width: `${officePct}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span>Terisi pada periode ini</span>
                <span className="font-semibold text-foreground">
                  {officeAvailability?.totalOccupied ?? 0} /{' '}
                  {officeAvailability?.totalCapacity ?? 0} peserta
                </span>
              </div>
            </div>

            {/* Breakdown per Departemen */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <Briefcase className="size-3.5 text-muted-foreground" />
                  Kuota per Departemen ({departments.length})
                </span>
                {mode === 'approve' && departments.length > 0 && (
                  <span className="text-[11px] text-muted-foreground">Klik baris untuk pilih</span>
                )}
              </div>

              {departments.length === 0 ? (
                <p className="text-xs text-muted-foreground italic rounded-lg border border-dashed p-3 text-center">
                  Tidak ada alokasi khusus per departemen (menggunakan kuota umum kantor).
                </p>
              ) : (
                <div className="flex flex-col gap-1.5">
                  {departments.map((dept) => {
                    const isSelected = dept.departmentId === selectedDepartmentId;
                    const deptFull = dept.available <= 0;
                    const deptPct =
                      dept.allocatedCapacity > 0
                        ? Math.min(100, Math.round((dept.occupied / dept.allocatedCapacity) * 100))
                        : 0;
                    const deptColor = getOccupancyColor(dept.occupied, dept.allocatedCapacity);
                    const interactive = mode === 'approve' && Boolean(onSelectDepartment);

                    return (
                      <button
                        key={dept.departmentId}
                        type="button"
                        disabled={!interactive}
                        onClick={() => interactive && onSelectDepartment?.(dept.departmentId)}
                        className={cn(
                          'w-full text-left rounded-lg border p-2.5 flex flex-col gap-1.5 transition-colors',
                          isSelected
                            ? 'border-primary bg-primary/5 ring-1 ring-primary/30'
                            : 'border-border/70 bg-background',
                          interactive && !isSelected && 'hover:bg-muted/50 cursor-pointer',
                          !interactive && 'cursor-default',
                        )}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="font-medium text-foreground truncate">
                              {dept.departmentName}
                            </span>
                            {dept.departmentCode && (
                              <span className="text-[10px] text-muted-foreground shrink-0">
                                ({dept.departmentCode})
                              </span>
                            )}
                            {isSelected && (
                              <Badge variant="default" className="text-[10px] px-1.5 py-0 h-4">
                                Dipilih
                              </Badge>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="text-[11px] font-semibold text-foreground">
                              {dept.occupied}/{dept.allocatedCapacity}
                            </span>
                            <span
                              className={cn(
                                'text-[10px] font-semibold px-1.5 py-0.5 rounded-full',
                                deptFull
                                  ? 'bg-destructive/15 text-destructive'
                                  : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400',
                              )}
                            >
                              {deptFull ? 'Penuh' : `Sisa ${dept.available}`}
                            </span>
                          </div>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                          <div
                            className={cn('h-full rounded-full transition-all', deptColor.bar)}
                            style={{ width: `${deptPct}%` }}
                          />
                        </div>
                        {deptFull && dept.earliestEndDate && (
                          <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-muted-foreground">
                            <span>Keluar terawal: {formatDate(dept.earliestEndDate)}</span>
                            {dept.nextAvailableDate && (
                              <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                                Kosong: {formatDate(dept.nextAvailableDate)}
                              </span>
                            )}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Daftar Anak Magang & Tanggal Keluar */}
            <div className="flex flex-col gap-2.5 pt-2 border-t border-border/70">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <CalendarClock className="size-3.5 text-muted-foreground" />
                  Jadwal Keluar Anak Magang
                </span>
                <span className="text-[11px] text-muted-foreground">Paling cepat keluar ↑</span>
              </div>

              {/* Filter Pill Peserta */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setOccupantFilter('all')}
                  className={cn(
                    'rounded-full px-2.5 py-1 text-[11px] font-medium border transition-colors',
                    occupantFilter === 'all'
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-background text-muted-foreground hover:text-foreground border-border',
                  )}
                >
                  Semua ({occupants.length})
                </button>
                <button
                  type="button"
                  onClick={() => setOccupantFilter('conflict')}
                  className={cn(
                    'rounded-full px-2.5 py-1 text-[11px] font-medium border transition-colors',
                    occupantFilter === 'conflict'
                      ? 'bg-destructive text-destructive-foreground border-destructive'
                      : conflictCount > 0
                        ? 'bg-destructive/10 text-destructive border-destructive/30 hover:bg-destructive/15'
                        : 'bg-background text-muted-foreground border-border',
                  )}
                >
                  Bentrok ({conflictCount})
                </button>
                {selectedDepartmentId && (
                  <button
                    type="button"
                    onClick={() => setOccupantFilter('department')}
                    className={cn(
                      'rounded-full px-2.5 py-1 text-[11px] font-medium border transition-colors',
                      occupantFilter === 'department'
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'bg-background text-muted-foreground hover:text-foreground border-border',
                    )}
                  >
                    Dept. Dipilih ({selectedDeptOccupantCount})
                  </button>
                )}
              </div>

              {filteredOccupants.length === 0 ? (
                <div className="rounded-lg border border-dashed bg-muted/20 p-3.5 text-center text-xs text-muted-foreground">
                  {occupantFilter === 'conflict'
                    ? 'Tidak ada anak magang yang bentrok pada periode ini.'
                    : 'Belum ada anak magang aktif atau terjadwal di filter ini.'}
                </div>
              ) : (
                <div className="flex flex-col gap-2 max-h-[340px] overflow-y-auto pr-1">
                  {filteredOccupants.map((item) => {
                    const countdown = formatExitCountdown(item.actualEndDate);
                    return (
                      <div
                        key={item.internshipId}
                        className={cn(
                          'rounded-lg border p-2.5 text-xs flex flex-col gap-1.5',
                          item.overlapsRequestedPeriod
                            ? 'border-amber-500/40 bg-amber-500/5'
                            : 'border-border/70 bg-muted/20',
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-semibold text-foreground truncate">
                              {item.internName}
                            </p>
                            <p className="text-[11px] text-muted-foreground truncate">
                              {item.departmentName}
                              {item.departmentCode ? ` (${item.departmentCode})` : ''}
                            </p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <Badge
                              variant={item.status === 'ACTIVE' ? 'secondary' : 'outline'}
                              className={cn(
                                'text-[10px] px-1.5 py-0 h-4',
                                item.status === 'ACTIVE'
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-0'
                                  : 'text-sky-700 dark:text-sky-400 border-sky-500/40',
                              )}
                            >
                              {item.status === 'ACTIVE' ? 'Aktif' : 'Terjadwal'}
                            </Badge>
                            {item.overlapsRequestedPeriod && (
                              <Badge variant="destructive" className="text-[10px] px-1.5 py-0 h-4">
                                Bentrok
                              </Badge>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1 border-t border-border/50 text-[11px]">
                          <span className="text-muted-foreground">
                            Masuk: {formatDate(item.actualStartDate)}
                          </span>
                          <span className="font-semibold text-foreground flex items-center gap-1">
                            <span>Keluar: {formatDate(item.actualEndDate)}</span>
                            {countdown && (
                              <span className="font-normal text-muted-foreground">
                                ({countdown})
                              </span>
                            )}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )
      ) : (
        /* TAB 2: RINGKASAN SELURUH KANTOR */
        <div className="flex flex-col gap-2.5 max-h-[560px] overflow-y-auto pr-1">
          {isAllOfficesLoading && allOffices.length === 0 ? (
            <div className="space-y-2.5 py-2">
              <div className="h-24 rounded-lg bg-muted/50 animate-pulse" />
              <div className="h-24 rounded-lg bg-muted/40 animate-pulse" />
            </div>
          ) : allOffices.length === 0 ? (
            <div className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
              Belum ada kantor dengan kuota magang aktif.
            </div>
          ) : (
            allOffices.map((off) => {
              const isCurrent = off.officeLocationId === selectedOfficeId;
              const full = off.totalAvailable <= 0;
              const pct =
                off.totalCapacity > 0
                  ? Math.min(100, Math.round((off.totalOccupied / off.totalCapacity) * 100))
                  : 0;
              const color = getOccupancyColor(off.totalOccupied, off.totalCapacity);

              return (
                <div
                  key={off.officeLocationId}
                  className={cn(
                    'rounded-lg border p-3 flex flex-col gap-2 transition-colors',
                    isCurrent ? 'border-primary bg-primary/5' : 'border-border/70 bg-background',
                  )}
                >
                  <div className="flex items-start justify-between gap-2 text-xs">
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <span className="font-semibold text-foreground truncate flex items-center gap-1.5">
                        <Building2 className="size-3.5 text-primary shrink-0" />
                        <span className="truncate">{off.officeName}</span>
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        Terisi {off.totalOccupied} / {off.totalCapacity} peserta
                        {off.earliestEndDate
                          ? ` • Keluar terawal ${formatDate(off.earliestEndDate)}`
                          : ''}
                      </span>
                    </div>
                    <Badge
                      variant={full ? 'destructive' : 'secondary'}
                      className="text-[10px] shrink-0"
                    >
                      {full ? 'Penuh' : `Sisa ${off.totalAvailable}`}
                    </Badge>
                  </div>

                  <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                    <div
                      className={cn('h-full rounded-full transition-all', color.bar)}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  {off.departments.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {off.departments.map((dept) => {
                        const dFull = dept.available <= 0;
                        return (
                          <span
                            key={dept.departmentId}
                            className={cn(
                              'inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium border',
                              dFull
                                ? 'bg-destructive/10 text-destructive border-destructive/30'
                                : 'bg-muted/60 text-foreground border-border/60',
                            )}
                          >
                            <span>{dept.departmentCode || dept.departmentName}</span>
                            <span className="opacity-80">
                              {dept.occupied}/{dept.allocatedCapacity}
                            </span>
                          </span>
                        );
                      })}
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-1.5 pt-1">
                    {!isCurrent && onSelectOffice && (
                      <Button
                        type="button"
                        variant={mode === 'approve' ? 'default' : 'outline'}
                        size="sm"
                        className="px-2.5 text-[11px]"
                        onClick={() => {
                          onSelectOffice(off.officeLocationId);
                          setActiveTab('office');
                        }}
                      >
                        {mode === 'approve' ? 'Pilih & Lihat Detail' : 'Lihat Detail Kantor'}
                      </Button>
                    )}
                    {isCurrent && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="px-2 text-[11px] text-primary"
                        onClick={() => setActiveTab('office')}
                      >
                        Lihat Jadwal Keluar →
                      </Button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </Card>
  );
}
