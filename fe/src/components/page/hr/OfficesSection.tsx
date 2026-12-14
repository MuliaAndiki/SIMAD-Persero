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
    <section className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
          <Building2 className="size-6 text-primary" />
          Manajemen Lokasi Kantor & Jadwal Presensi
        </h1>
        <p className="text-sm text-muted-foreground">
          Kelola lokasi unit kantor PLN, titik geofence absensi, departemen yang dinaungi, serta
          aturan jam masuk (maksimal jam 08:00 WIB) dan jam pulang.
        </p>
      </header>

      <div className="flex flex-col gap-3 @xl/main:flex-row @xl/main:items-center justify-between">
        <div className="flex flex-1 items-center gap-2 w-full @xl/main:max-w-md">
          <div className="relative flex-1">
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
        </div>

        <Button
          asChild
          className="w-full @xl/main:w-auto min-h-9 pointer-coarse:min-h-11 gap-2 shrink-0"
        >
          <Link href="/hr_admin/offices/create">
            <Plus className="size-4" />
            Tambah Kantor Baru
          </Link>
        </Button>
      </div>

      {isInitialLoading ? (
        <Card>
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
