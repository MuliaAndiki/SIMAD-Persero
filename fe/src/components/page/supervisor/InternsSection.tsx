'use client';

import { Button } from '@/components/atoms/button';
import { Card } from '@/components/atoms/card';
import { Input } from '@/components/atoms/input';
import { TableLoader } from '@/components/atoms/loading';
import { DataCard } from '@/components/organisms/table/DataCard';
import { DataTableCard } from '@/components/organisms/table/DataTableCard';
import { ResponsiveDataView } from '@/components/organisms/table/ResponsiveDataView';
import { StatusBadge } from '@/components/organisms/table/StatusBadge';
import { TablePagination } from '@/components/organisms/table/TablePagination';
import type { AttendanceSupervisorRow } from '@/types/api/attendance.types';
import { formatDate } from '@/utils/string.format';
import { AlertCircle, CalendarDays, Eye, RotateCcw, Search, UsersRound, X } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';

const PAGE_SIZE = 10;

export interface InternsSectionState {
  isPending: boolean;
  isError: boolean;
  errorMessage?: string;
  rows: AttendanceSupervisorRow[];
}

export interface InternsSectionService {
  onRetry?: () => void;
}

export interface InternsSectionProps {
  state: InternsSectionState;
  service: InternsSectionService;
}

/**
 * InternsSection — daftar peserta magang yang ditugaskan ke supervisor.
 * Menampilkan info magang (departemen, periode) dengan tombol detail langsung,
 * kartu responsif (<wide/main), pencarian cepat, dan paginasi klien.
 */
export function InternsSection({ state, service }: InternsSectionProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return state.rows;
    return state.rows.filter((row) => {
      const name = row.internship.intern?.fullName?.toLowerCase() ?? '';
      const email = row.internship.intern?.email?.toLowerCase() ?? '';
      const dept = row.internship.department?.name?.toLowerCase() ?? '';
      return name.includes(q) || email.includes(q) || dept.includes(q);
    });
  }, [state.rows, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  const pagedRows = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredRows.slice(start, start + PAGE_SIZE);
  }, [filteredRows, safePage]);

  const hasFilter = Boolean(searchQuery.trim());
  const rangeStart = filteredRows.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(safePage * PAGE_SIZE, filteredRows.length);

  const emptyTitle = hasFilter ? 'Peserta tidak ditemukan' : 'Belum ada peserta yang ditugaskan';
  const emptyMessage = hasFilter
    ? 'Tidak ada peserta bimbingan yang cocok dengan kata kunci pencarian.'
    : 'Hubungi HR Admin untuk menetapkan peserta magang kepada Anda.';
  const emptyAction = hasFilter ? (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={() => {
        setSearchQuery('');
        setPage(1);
      }}
      className="min-h-9 pointer-coarse:min-h-11 gap-1.5"
    >
      <RotateCcw className="size-3.5" />
      Reset Pencarian
    </Button>
  ) : undefined;

  return (
    <section className="flex flex-col gap-4 sm:gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-xl font-bold text-foreground sm:text-2xl">Peserta Bimbingan</h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Daftar peserta magang yang ditugaskan kepada Anda. Pilih tombol &ldquo;Detail&rdquo; untuk
          melihat profil dan riwayat absensi lengkap.
        </p>
      </header>

      <div className="relative max-w-md">
        <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            setPage(1);
          }}
          placeholder="Cari nama, surel, atau departemen..."
          className="pl-9 pr-10 h-9 pointer-coarse:h-11 text-base md:text-sm"
        />
        {searchQuery && (
          <button
            type="button"
            aria-label="Hapus pencarian"
            onClick={() => {
              setSearchQuery('');
              setPage(1);
            }}
            className="absolute right-2 top-1/2 -translate-y-1/2 flex size-7 pointer-coarse:size-9 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
          >
            <X className="size-3.5" />
          </button>
        )}
      </div>

      {state.isPending ? (
        <Card className="p-0">
          <TableLoader label="Memuat data peserta bimbingan..." />
        </Card>
      ) : state.isError ? (
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <div className="flex min-w-0 flex-col gap-1">
              <p className="font-semibold">Gagal memuat data peserta</p>
              <p className="break-words opacity-90">{state.errorMessage}</p>
            </div>
          </div>
          {service.onRetry ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-9 pointer-coarse:min-h-11 bg-background text-foreground"
              onClick={service.onRetry}
            >
              <RotateCcw className="mr-1.5 size-3.5" />
              Coba Lagi
            </Button>
          ) : null}
        </div>
      ) : (
        <ResponsiveDataView
          rows={pagedRows}
          rowKey={(row) => row.internship.id ?? row.internship.intern?.id ?? 'unknown'}
          tableBreakpoint="wide"
          compactHeader={{
            title: `Daftar Peserta (${filteredRows.length})`,
            description: 'Peserta magang di bawah bimbingan Anda',
          }}
          emptyState={{
            icon: UsersRound,
            title: emptyTitle,
            message: emptyMessage,
            action: emptyAction,
          }}
          desktop={
            <DataTableCard
              title={`Daftar Peserta (${filteredRows.length})`}
              columns={[
                { label: 'Peserta' },
                { label: 'Departemen' },
                { label: 'Periode Magang' },
                { label: 'Status' },
                { label: 'Aksi', className: 'px-4 py-3 text-right font-medium' },
              ]}
              isEmpty={pagedRows.length === 0}
              emptyIcon={UsersRound}
              emptyTitle={emptyTitle}
              emptyMessage={emptyMessage}
              emptyAction={emptyAction}
            >
              {pagedRows.map((row) => {
                const intern = row.internship.intern;
                const department = row.internship.department;
                const internshipId = row.internship.id;

                return (
                  <tr
                    key={internshipId ?? intern?.id ?? 'unknown'}
                    className="border-b transition-colors last:border-0 hover:bg-muted/40"
                  >
                    <td className="px-4 py-4">
                      <div className="flex flex-col">
                        <span className="font-medium text-foreground">
                          {intern?.fullName ?? '-'}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {intern?.email ?? '-'}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-4">{department?.name ?? '-'}</td>
                    <td className="px-4 py-4">
                      {row.internship.startDate || row.internship.endDate ? (
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <CalendarDays className="size-3.5 shrink-0" />
                          <span>
                            {row.internship.startDate ? formatDate(row.internship.startDate) : '?'}{' '}
                            &ndash;{' '}
                            {row.internship.endDate ? formatDate(row.internship.endDate) : '?'}
                          </span>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">-</span>
                      )}
                    </td>
                    <td className="px-4 py-4">
                      <StatusBadge status={row.internship.status} />
                    </td>
                    <td className="px-4 py-4 text-right">
                      {internshipId ? (
                        <Button asChild variant="outline" size="sm" className="min-h-8 gap-1.5">
                          <Link href={`/supervisor/interns/${internshipId}`}>
                            <Eye className="size-3.5" />
                            Detail
                          </Link>
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground">-</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </DataTableCard>
          }
          renderCard={(row) => {
            const intern = row.internship.intern;
            const department = row.internship.department;
            const internshipId = row.internship.id;
            const periode =
              row.internship.startDate || row.internship.endDate
                ? `${row.internship.startDate ? formatDate(row.internship.startDate) : '?'} s.d. ${
                    row.internship.endDate ? formatDate(row.internship.endDate) : '?'
                  }`
                : '-';

            return (
              <DataCard
                title={intern?.fullName ?? '-'}
                subtitle={<span className="break-all">{intern?.email ?? '-'}</span>}
                badge={<StatusBadge status={row.internship.status} />}
                fields={[
                  { label: 'Departemen', value: department?.name ?? '-' },
                  { label: 'Periode Magang', value: periode },
                ]}
                primaryAction={
                  internshipId ? (
                    <Button asChild variant="outline" size="sm" className="w-full min-h-11 gap-2">
                      <Link href={`/supervisor/interns/${internshipId}`}>
                        <Eye className="size-4" />
                        Lihat Detail
                      </Link>
                    </Button>
                  ) : undefined
                }
              />
            );
          }}
          pagination={
            totalPages > 1 ? (
              <TablePagination
                page={safePage}
                totalPages={totalPages}
                description={
                  <span>
                    Menampilkan {rangeStart} - {rangeEnd} dari{' '}
                    <strong className="font-semibold text-foreground">{filteredRows.length}</strong>{' '}
                    peserta
                  </span>
                }
                onPageChange={setPage}
              />
            ) : undefined
          }
        />
      )}
    </section>
  );
}
