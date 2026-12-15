'use client';

import { AlertCircle, Building2, Loader2, Plus, RotateCcw, Search } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

import { Button } from '@/components/atoms/button';
import { Card } from '@/components/atoms/card';
import { Input } from '@/components/atoms/input';
import { TableLoader } from '@/components/atoms/loading';
import { OfficeTable } from '@/components/organisms/office/OfficeTable';
import type { OfficeResponse } from '@/types/api/office.types';

export interface OfficesSectionState {
  isPending: boolean;
  isFetching?: boolean;
  isError: boolean;
  errorMessage?: string;
  offices: OfficeResponse[];
  keyword: string;
  isDeleting: boolean;
}

export interface OfficesSectionActions {
  onKeywordChange: (keyword: string) => void;
  onDelete: (office: OfficeResponse) => void;
  onRetry?: () => void;
}

export interface OfficesSectionProps {
  state: OfficesSectionState;
  actions: OfficesSectionActions;
}

export function OfficesSection({ state, actions }: OfficesSectionProps) {
  const [query, setQuery] = useState(state.keyword);

  const isInitialLoading = state.isPending && state.offices.length === 0;

  return (
    <section className="flex flex-col gap-4 sm:gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-xl sm:text-2xl font-bold text-foreground flex items-start sm:items-center gap-2">
          <Building2 className="mt-0.5 sm:mt-0 size-5 sm:size-6 shrink-0 text-primary" />
          <span>Manajemen Lokasi Kantor &amp; Jadwal Presensi</span>
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Kelola lokasi unit kantor PLN, titik geofence absensi, departemen yang dinaungi, serta
          aturan jam masuk (maksimal jam 08:00 WIB) dan jam pulang.
        </p>
      </header>

      <div className="flex flex-row items-center justify-between gap-2 sm:gap-3">
        <div className="relative min-w-0 flex-1 @xl/main:max-w-md">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              actions.onKeywordChange(e.target.value);
            }}
            placeholder="Cari nama atau alamat kantor..."
            className="pl-9 pr-9 h-9 pointer-coarse:h-11 text-base md:text-sm"
          />
          {state.isFetching && (
            <Loader2 className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-primary" />
          )}
        </div>

        <Button asChild className="min-h-9 pointer-coarse:min-h-11 gap-1.5 shrink-0">
          <Link href="/hr_admin/offices/create">
            <Plus className="size-4" />
            <span className="sm:hidden">Tambah</span>
            <span className="hidden sm:inline">Tambah Kantor Baru</span>
          </Link>
        </Button>
      </div>

      {isInitialLoading ? (
        <Card className="p-0">
          <TableLoader label="Memuat data kantor..." />
        </Card>
      ) : state.isError ? (
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <div className="flex min-w-0 flex-col gap-1">
              <p className="font-semibold">Gagal memuat data kantor</p>
              <p className="break-words opacity-90">{state.errorMessage}</p>
            </div>
          </div>
          {actions.onRetry && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={actions.onRetry}
              className="min-h-9 pointer-coarse:min-h-11 bg-background text-foreground"
            >
              <RotateCcw className="mr-1.5 size-3.5" />
              Coba Lagi
            </Button>
          )}
        </div>
      ) : (
        <OfficeTable
          offices={state.offices}
          isDeleting={state.isDeleting}
          onDelete={actions.onDelete}
        />
      )}
    </section>
  );
}
