'use client';

import { Card } from '@/components/atoms/card';
import { TableLoader } from '@/components/atoms/loading';
import { CertificateRetentionCountdown } from '@/components/organisms/certificate/CertificateRetentionCountdown';
import { ReportError } from '@/components/organisms/reporting/ReportError';
import { DataCard } from '@/components/organisms/table/DataCard';
import { DataTableCard } from '@/components/organisms/table/DataTableCard';
import { ResponsiveDataView } from '@/components/organisms/table/ResponsiveDataView';
import { TablePagination } from '@/components/organisms/table/TablePagination';
import type { CertificateReportRow } from '@/types/api/reporting.types';
import { buildPublicVerifyPath } from '@/utils/certificate-retention';
import { formatDate } from '@/utils/string.format';
import { ExternalLink, FileCheck2 } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';

const PAGE_SIZE = 10;

export interface CertificatesReportTableProps {
  rows: CertificateReportRow[];
  isPending: boolean;
  isError: boolean;
  errorMessage?: string;
  onRetry: () => void;
}

/**
 * CertificatesReportTable — organism tabel laporan sertifikat (tab Sertifikat).
 */
export function CertificatesReportTable({
  rows,
  isPending,
  isError,
  errorMessage,
  onRetry,
}: CertificatesReportTableProps) {
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  const pagedRows = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return rows.slice(start, start + PAGE_SIZE);
  }, [rows, safePage]);

  if (isPending)
    return (
      <Card>
        <TableLoader label="Memuat laporan sertifikat..." />
      </Card>
    );
  if (isError) return <ReportError message={errorMessage} onRetry={onRetry} />;

  const rangeStart = rows.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(safePage * PAGE_SIZE, rows.length);

  return (
    <ResponsiveDataView
      rows={pagedRows}
      rowKey={(row) => row.id || row.certificateNumber}
      tableBreakpoint="wide"
      compactHeader={{
        title: 'Laporan Sertifikat',
        description: `${rows.length} sertifikat diterbitkan`,
      }}
      emptyState={{
        icon: FileCheck2,
        title: 'Belum Ada Sertifikat',
        message: 'Belum ada sertifikat yang diterbitkan.',
      }}
      desktop={
        <DataTableCard
          title="Laporan Sertifikat"
          description={`${rows.length} sertifikat diterbitkan`}
          columns={[
            { label: 'No. Sertifikat' },
            { label: 'Magang' },
            { label: 'Departemen' },
            { label: 'Diterbitkan' },
            { label: 'Kode QR & Retensi R2' },
            { label: 'Oleh' },
          ]}
          isEmpty={pagedRows.length === 0}
          emptyIcon={FileCheck2}
          emptyMessage="Belum ada sertifikat yang diterbitkan."
        >
          {pagedRows.map((row) => (
            <tr
              key={row.id || row.certificateNumber}
              className="border-b last:border-0 hover:bg-muted/40"
            >
              <td className="px-4 py-4 font-mono text-xs font-semibold break-all">
                {row.certificateNumber}
              </td>
              <td className="px-4 py-4">
                <div className="flex flex-col">
                  <span className="font-medium">{row.intern}</span>
                  <span className="text-xs text-muted-foreground break-all">{row.email}</span>
                </div>
              </td>
              <td className="px-4 py-4">{row.department}</td>
              <td className="px-4 py-4 whitespace-nowrap">{formatDate(row.generatedAt)}</td>
              <td className="px-4 py-4">
                <div className="flex flex-col gap-1.5">
                  {row.verificationToken && (
                    <Link
                      href={buildPublicVerifyPath(row.verificationToken)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-primary hover:underline break-all"
                    >
                      <span>{row.verificationToken}</span>
                      <ExternalLink className="size-3 shrink-0" />
                    </Link>
                  )}
                  <CertificateRetentionCountdown
                    variant="compact"
                    fileExpiresAt={row.fileExpiresAt}
                    fileDeletedAt={row.fileDeletedAt}
                    generatedAt={row.generatedAt}
                  />
                </div>
              </td>
              <td className="px-4 py-4">{row.generatedBy}</td>
            </tr>
          ))}
        </DataTableCard>
      }
      renderCard={(row) => (
        <DataCard
          title={row.intern}
          subtitle={`${row.certificateNumber} • ${row.email}`}
          badge={
            <CertificateRetentionCountdown
              variant="compact"
              fileExpiresAt={row.fileExpiresAt}
              fileDeletedAt={row.fileDeletedAt}
              generatedAt={row.generatedAt}
            />
          }
          fields={[
            { label: 'Departemen', value: row.department },
            { label: 'Kode QR', value: row.verificationToken || '-' },
            { label: 'Tanggal Terbit', value: formatDate(row.generatedAt) },
            { label: 'Diterbitkan Oleh', value: row.generatedBy },
          ]}
        />
      )}
      pagination={
        totalPages > 1 ? (
          <TablePagination
            page={safePage}
            totalPages={totalPages}
            description={
              <span>
                Menampilkan {rangeStart} - {rangeEnd} dari{' '}
                <strong className="font-semibold text-foreground">{rows.length}</strong> sertifikat
              </span>
            }
            onPageChange={setPage}
          />
        ) : undefined
      }
    />
  );
}
