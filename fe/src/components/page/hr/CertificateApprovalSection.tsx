'use client';

import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import { Card } from '@/components/atoms/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/atoms/dialog';
import { TableLoader } from '@/components/atoms/loading';
import { Textarea } from '@/components/atoms/textarea';
import { EvaluationFormDialog } from '@/components/organisms/evaluation/EvaluationFormDialog';
import { DataCard } from '@/components/organisms/table/DataCard';
import { DataTableCard } from '@/components/organisms/table/DataTableCard';
import { ResponsiveDataView } from '@/components/organisms/table/ResponsiveDataView';
import { TableEmptyState } from '@/components/organisms/table/TableEmptyState';
import { TablePagination } from '@/components/organisms/table/TablePagination';
import { formatScore, getGradeBadgeClass, gradeToPredicate } from '@/utils/evaluation-grade';
import {
  AlertCircle,
  Award,
  CheckCircle2,
  Clock,
  Eye,
  RotateCcw,
  User,
  XCircle,
} from 'lucide-react';
import { useState } from 'react';

export interface CertificateApprovalSectionProps {
  state: {
    isPending: boolean;
    isError: boolean;
    errorMessage?: string;
    certificates: any[];
    isApproving: boolean;
    isRejecting: boolean;
  };
  actions: {
    onApprove: (id: string) => Promise<void>;
    onReject: (id: string, reason: string) => Promise<void>;
    onRetry?: () => void;
  };
}

const PAGE_SIZE = 10;

export function CertificateApprovalSection({ state, actions }: CertificateApprovalSectionProps) {
  const [selectedCert, setSelectedCert] = useState<any | null>(null);
  const [previewInternship, setPreviewInternship] = useState<any | null>(null);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [page, setPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(state.certificates.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;
  const pagedCertificates = state.certificates.slice(startIdx, startIdx + PAGE_SIZE);

  const handleOpenReject = (cert: any) => {
    setSelectedCert(cert);
    setRejectionReason('');
    setRejectModalOpen(true);
  };

  const handleConfirmReject = async () => {
    if (!selectedCert || !rejectionReason.trim()) return;
    await actions.onReject(selectedCert.id, rejectionReason.trim());
    setRejectModalOpen(false);
    setSelectedCert(null);
  };

  const isBusy = state.isApproving || state.isRejecting;

  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="flex items-center gap-2 text-xl font-bold text-foreground @xl/main:text-2xl">
          <Award className="size-6 shrink-0 text-primary" />
          <span>Persetujuan & Penerbitan Sertifikat</span>
        </h1>
        <p className="text-sm text-muted-foreground">
          Tinjau penilaian akhir supervisor sebelum menyetujui dan menerbitkan sertifikat resmi
          bertanda tangan digital.
        </p>
      </header>

      <div className="w-full @xl/main:max-w-sm">
        <Card className="flex flex-col justify-between border-border/70 p-4 shadow-2xs transition-colors hover:border-border">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">Menunggu Persetujuan</span>
            <div className="flex size-7 shrink-0 items-center justify-center rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300">
              <Clock className="size-3.5" />
            </div>
          </div>
          <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-1">
              <span className="font-mono text-2xl font-bold tracking-tight text-foreground tabular-nums">
                {state.certificates.length}
              </span>
              <span className="text-xs text-muted-foreground">Sertifikat</span>
            </div>
            {state.certificates.length > 0 ? (
              <Badge
                variant="outline"
                className="border-amber-600/30 bg-amber-500/15 px-2 py-0.5 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300"
              >
                Antrean Aktif
              </Badge>
            ) : (
              <Badge variant="outline" className="px-2 py-0.5 text-xs text-muted-foreground">
                Antrean Bersih
              </Badge>
            )}
          </div>
        </Card>
      </div>

      {state.isPending ? (
        <Card>
          <TableLoader label="Memuat daftar sertifikat pending..." />
        </Card>
      ) : state.isError ? (
        <Card className="flex flex-wrap items-start justify-between gap-3 border-destructive/30 bg-destructive/5 p-5 text-destructive">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <AlertCircle className="mt-0.5 size-5 shrink-0" />
            <div className="min-w-0">
              <h4 className="text-sm font-semibold">Gagal memuat sertifikat</h4>
              <p className="mt-0.5 break-words text-xs text-destructive/90">
                {state.errorMessage ?? 'Terjadi kesalahan saat memuat data.'}
              </p>
            </div>
          </div>
          {actions.onRetry && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={actions.onRetry}
              className="min-h-9 bg-background text-foreground pointer-coarse:min-h-11"
            >
              <RotateCcw className="mr-1.5 size-3.5" />
              Coba Lagi
            </Button>
          )}
        </Card>
      ) : state.certificates.length === 0 ? (
        <Card>
          <TableEmptyState
            icon={Award}
            title="Tidak Ada Antrean Persetujuan"
            message="Seluruh peserta yang selesai magang telah diproses, atau supervisor belum memfinalisasi penilaian."
          />
        </Card>
      ) : (
        <ResponsiveDataView
          rows={pagedCertificates}
          rowKey={(item) => item.id}
          tableBreakpoint="wide"
          compactHeader={{
            title: 'Antrean Persetujuan Sertifikat',
            description: `${state.certificates.length} sertifikat menunggu`,
          }}
          desktop={
            <DataTableCard
              title="Antrean Persetujuan Sertifikat"
              description={`${state.certificates.length} sertifikat menunggu`}
              columns={[
                { label: 'Peserta Magang' },
                { label: 'Unit Kantor & Bidang' },
                { label: 'Nilai Akhir', className: 'px-4 py-3 text-center font-medium' },
                { label: 'Huruf Mutu', className: 'px-4 py-3 text-center font-medium' },
                { label: 'Mentor' },
                { label: 'Aksi Persetujuan', className: 'px-4 py-3 text-right font-medium' },
              ]}
              isEmpty={false}
              emptyIcon={Award}
              emptyMessage="Tidak ada sertifikat menunggu persetujuan."
            >
              {pagedCertificates.map((item) => {
                const internship = item.internship ?? item;
                const cert = { ...item, id: item.certificate?.id ?? item.id, internship };
                const internUser = internship.internProfile?.user;
                const evaluation = internship.evaluation;

                return (
                  <tr
                    key={item.id}
                    className="border-b transition-colors last:border-0 hover:bg-muted/30"
                  >
                    <td className="px-4 py-3.5">
                      <div className="flex min-w-0 flex-col">
                        <span className="flex items-center gap-1.5 font-semibold text-foreground break-words">
                          <User className="size-3.5 shrink-0 text-primary" />
                          <span>{internUser?.fullName ?? cert.recipientName ?? '-'}</span>
                        </span>
                        <span className="text-xs text-muted-foreground break-all">
                          {[internUser?.email, internship.internProfile?.studentNumber]
                            .filter(Boolean)
                            .join(' • ') || '-'}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex min-w-0 flex-col text-xs text-muted-foreground">
                        <span className="font-medium text-foreground break-words">
                          {internship.department?.name ?? '-'}
                        </span>
                        <span className="break-words">
                          {internship.officeLocation?.name ?? '-'}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <Badge variant="outline" className="font-mono text-sm font-bold tabular-nums">
                        {formatScore(evaluation?.finalScore)} / 100
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <div className="flex flex-col items-center gap-0.5">
                        <Badge variant="default" className={getGradeBadgeClass(evaluation?.grade)}>
                          Grade {evaluation?.grade ?? '-'}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          {gradeToPredicate(evaluation?.grade)}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="text-xs font-medium text-foreground break-words">
                        {evaluation?.supervisor?.fullName ??
                          internship.supervisor?.user?.fullName ??
                          '-'}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        {evaluation && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setPreviewInternship(internship)}
                            className="min-h-9 gap-1.5 pointer-coarse:min-h-11"
                          >
                            <Eye className="size-3.5" aria-hidden="true" />
                            Rincian
                          </Button>
                        )}
                        <Button
                          type="button"
                          variant="default"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => void actions.onApprove(cert.id)}
                          className="min-h-9 gap-1.5 bg-emerald-600 text-white hover:bg-emerald-700 pointer-coarse:min-h-11"
                        >
                          <CheckCircle2 className="size-3.5" aria-hidden="true" />
                          Setujui
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => handleOpenReject(cert)}
                          className="min-h-9 gap-1.5 border-destructive/40 text-destructive hover:bg-destructive/10 pointer-coarse:min-h-11"
                        >
                          <XCircle className="size-3.5" aria-hidden="true" />
                          Tolak
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </DataTableCard>
          }
          renderCard={(item) => {
            const internship = item.internship ?? item;
            const cert = { ...item, id: item.certificate?.id ?? item.id, internship };
            const internUser = internship.internProfile?.user;
            const evaluation = internship.evaluation;

            return (
              <DataCard
                title={internUser?.fullName ?? cert.recipientName ?? 'Peserta'}
                subtitle={internUser?.email ?? undefined}
                badge={
                  <Badge variant="default" className={getGradeBadgeClass(evaluation?.grade)}>
                    Grade {evaluation?.grade ?? '-'}
                  </Badge>
                }
                fields={[
                  {
                    label: 'Unit & Bidang',
                    value: `${internship.officeLocation?.name ?? '-'} / ${internship.department?.name ?? '-'}`,
                  },
                  {
                    label: 'Nilai Akhir',
                    value: `${formatScore(evaluation?.finalScore)} / 100 (${gradeToPredicate(evaluation?.grade)})`,
                  },
                  {
                    label: 'Mentor',
                    value:
                      evaluation?.supervisor?.fullName ??
                      internship.supervisor?.user?.fullName ??
                      '-',
                  },
                ]}
                primaryAction={
                  <div className="flex w-full flex-col gap-2">
                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        type="button"
                        variant="default"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => void actions.onApprove(cert.id)}
                        className="min-h-9 gap-1.5 bg-emerald-600 text-white hover:bg-emerald-700 pointer-coarse:min-h-11"
                      >
                        <CheckCircle2 className="size-3.5" aria-hidden="true" />
                        Setujui
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => handleOpenReject(cert)}
                        className="min-h-9 gap-1.5 border-destructive/40 text-destructive hover:bg-destructive/10 pointer-coarse:min-h-11"
                      >
                        <XCircle className="size-3.5" aria-hidden="true" />
                        Tolak
                      </Button>
                    </div>
                    {evaluation && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setPreviewInternship(internship)}
                        className="min-h-9 w-full gap-1.5 pointer-coarse:min-h-11"
                      >
                        <Eye className="size-3.5" aria-hidden="true" />
                        Lihat Rincian Nilai
                      </Button>
                    )}
                  </div>
                }
              />
            );
          }}
          pagination={
            <TablePagination
              page={safePage}
              totalPages={totalPages}
              description={`Menampilkan ${startIdx + 1}-${Math.min(startIdx + PAGE_SIZE, state.certificates.length)} dari ${state.certificates.length} sertifikat`}
              onPageChange={setPage}
            />
          }
        />
      )}

      <EvaluationFormDialog
        open={Boolean(previewInternship)}
        mode="readonly"
        internship={previewInternship}
        existingEvaluation={previewInternship?.evaluation ?? null}
        attendanceSummary={
          previewInternship?.evaluation?.attendanceSummary ??
          previewInternship?.attendanceSummary ??
          null
        }
        onClose={() => setPreviewInternship(null)}
      />

      <Dialog open={rejectModalOpen} onOpenChange={setRejectModalOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-[450px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <XCircle className="size-5 shrink-0" />
              Tolak Penerbitan Sertifikat
            </DialogTitle>
            <DialogDescription>
              Tuliskan alasan penolakan atau revisi yang harus diperbaiki oleh supervisor/peserta.
            </DialogDescription>
          </DialogHeader>
          <div className="py-2">
            <Textarea
              rows={3}
              placeholder="Contoh: Nilai belum lengkap atau periode magang belum mencapai durasi minimum..."
              className="text-base md:text-sm"
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
            />
          </div>
          <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => setRejectModalOpen(false)}
              className="min-h-9 w-full sm:w-auto pointer-coarse:min-h-11"
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmReject}
              disabled={!rejectionReason.trim() || state.isRejecting}
              className="min-h-9 w-full sm:w-auto pointer-coarse:min-h-11"
            >
              {state.isRejecting ? 'Menolak...' : 'Konfirmasi Tolak'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
