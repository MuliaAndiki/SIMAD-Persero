'use client';

import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import { Card } from '@/components/atoms/card';
import { TableLoader } from '@/components/atoms/loading';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/atoms/table';
import { StatusBadge } from '@/components/organisms/table/StatusBadge';
import { TableEmptyState } from '@/components/organisms/table/TableEmptyState';
import { formatScore, getGradeBadgeClass, gradeToPredicate } from '@/utils/evaluation-grade';
import { formatDate } from '@/utils/string.format';
import { AlertCircle, ClipboardCheck, Eye, Lock, Pencil, Users } from 'lucide-react';
import Link from 'next/link';
import React from 'react';

export interface EvaluationsSectionProps {
  internships: any[];
  isPending: boolean;
  isError?: boolean;
  errorMessage?: string;
  onRetry?: () => void;
}

export function EvaluationsSection({
  internships,
  isPending,
  isError = false,
  errorMessage,
  onRetry,
}: EvaluationsSectionProps) {
  return (
    <section className="flex flex-col gap-4 sm:gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-xl sm:text-2xl font-bold text-foreground flex items-center gap-2">
          <ClipboardCheck
            className="h-5 w-5 sm:h-6 sm:w-6 text-primary shrink-0"
            aria-hidden="true"
          />
          <span>Penilaian & Evaluasi Peserta Magang</span>
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Pilih peserta bimbingan Anda untuk membuka halaman penilaian 6 aspek. Aspek Kedisiplinan &
          Kehadiran dihitung otomatis dari rekap absensi dan terkunci oleh sistem.
        </p>
      </header>

      {isPending ? (
        <Card className="p-0">
          <TableLoader label="Memuat data peserta magang..." />
        </Card>
      ) : isError ? (
        <Card className="flex-row p-4 border-destructive/30 bg-destructive/5 text-destructive items-start gap-3">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="flex flex-col gap-1.5">
            <h2 className="font-semibold text-sm">Gagal memuat daftar penilaian peserta</h2>
            <p className="text-xs text-destructive/90">
              {errorMessage || 'Terjadi kendala saat mengambil data peserta bimbingan.'}
            </p>
            {onRetry && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-1 w-fit min-h-11 sm:min-h-9"
                onClick={onRetry}
              >
                Coba Lagi
              </Button>
            )}
          </div>
        </Card>
      ) : internships.length === 0 ? (
        <Card className="p-0">
          <TableEmptyState
            icon={Users}
            title="Belum Ada Peserta Bimbingan"
            message="Anda belum memiliki peserta magang selesai yang ditugaskan untuk dinilai."
          />
        </Card>
      ) : (
        <>
          {/* Tampilan Kartu Responsif untuk Mobile & Tablet (< @wide/main = 960px) */}
          <div className="grid grid-cols-1 gap-3 @2xl/main:grid-cols-2 @wide/main:hidden">
            {internships.map((item) => {
              const internship = item.internship ?? item;
              const internId = internship.id || item.id;
              const evalData = internship.evaluation;
              const attendanceSummary =
                evalData?.attendanceSummary ?? internship.attendanceSummary ?? null;
              const isFinal = evalData?.status === 'FINAL';
              const hasFinalScore =
                evalData !== null &&
                evalData !== undefined &&
                evalData.finalScore !== undefined &&
                evalData.finalScore !== null;
              const disciplineDisplay = isFinal
                ? evalData?.disciplineScore
                : (attendanceSummary?.disciplineScore ?? evalData?.disciplineScore ?? null);

              const internProfile = internship.internProfile;
              const user = internProfile?.user;
              const fullName = user?.fullName ?? '-';
              const initial = fullName.charAt(0).toUpperCase() || 'P';
              const institutionName =
                internProfile?.institution?.name ?? internProfile?.universityName ?? '';
              const departmentName = internship.department?.name ?? '-';
              const startDate =
                internship.actualStartDate || internship.application?.requestedStartDate;
              const endDate = internship.actualEndDate || internship.application?.requestedEndDate;

              const ctaLabel = isFinal ? 'Lihat Nilai' : evalData ? 'Lanjutkan Draf' : 'Beri Nilai';
              const ctaVariant = isFinal ? 'outline' : evalData ? 'secondary' : 'default';

              return (
                <Card key={internId} className="gap-3 p-3.5 sm:p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-xs shrink-0">
                        {initial}
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-foreground truncate">{fullName}</p>
                        {institutionName && (
                          <p className="text-xs text-muted-foreground truncate">
                            {institutionName}
                          </p>
                        )}
                      </div>
                    </div>
                    {evalData || isFinal ? (
                      <StatusBadge status={isFinal ? 'FINAL' : 'DRAFT'} />
                    ) : (
                      <Badge variant="outline" className="text-muted-foreground shrink-0">
                        Belum Dinilai
                      </Badge>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs border-y border-border/60 py-2.5">
                    <div className="min-w-0">
                      <span className="block text-muted-foreground">Departemen</span>
                      <span className="font-medium text-foreground break-words">
                        {departmentName}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <span className="block text-muted-foreground">Periode</span>
                      <span className="text-foreground break-words">
                        {startDate ? formatDate(startDate) : '-'} s/d{' '}
                        {endDate ? formatDate(endDate) : '-'}
                      </span>
                    </div>
                    <div>
                      <span className="block text-muted-foreground">Kedisiplinan (Absensi)</span>
                      <span className="inline-flex items-center gap-1 font-mono font-semibold text-foreground mt-0.5">
                        <Lock
                          className="h-3 w-3 text-muted-foreground shrink-0"
                          aria-hidden="true"
                        />
                        {disciplineDisplay !== null && disciplineDisplay !== undefined
                          ? formatScore(disciplineDisplay)
                          : '-'}
                      </span>
                    </div>
                    <div>
                      <span className="block text-muted-foreground">Nilai Akhir</span>
                      {hasFinalScore ? (
                        <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-foreground mt-0.5">
                          {formatScore(evalData.finalScore)}
                          <Badge
                            variant="default"
                            className={`text-[10px] px-1.5 py-0 font-bold ${getGradeBadgeClass(evalData.grade)}`}
                          >
                            Grade {evalData.grade}
                          </Badge>
                        </span>
                      ) : (
                        <span className="text-muted-foreground">Belum dinilai</span>
                      )}
                    </div>
                  </div>

                  <Button asChild variant={ctaVariant} className="w-full min-h-11">
                    <Link href={`/supervisor/evaluations/${internId}`}>
                      {isFinal ? (
                        <Eye className="mr-1.5 h-4 w-4" aria-hidden="true" />
                      ) : evalData ? (
                        <Pencil className="mr-1.5 h-4 w-4" aria-hidden="true" />
                      ) : (
                        <ClipboardCheck className="mr-1.5 h-4 w-4" aria-hidden="true" />
                      )}
                      {ctaLabel}
                    </Link>
                  </Button>
                </Card>
              );
            })}
          </div>

          {/* Tampilan Tabel untuk Desktop Lebar (@wide/main >= 960px) */}
          <div className="hidden @wide/main:block rounded-lg border overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead className="font-semibold">Nama Peserta</TableHead>
                  <TableHead className="font-semibold">Departemen & Periode</TableHead>
                  <TableHead className="font-semibold text-center">Status Magang</TableHead>
                  <TableHead className="font-semibold text-center">
                    Kedisiplinan (Absensi)
                  </TableHead>
                  <TableHead className="font-semibold text-center">Skor Evaluasi</TableHead>
                  <TableHead className="font-semibold text-center">Status Nilai</TableHead>
                  <TableHead className="font-semibold text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {internships.map((item) => {
                  const internship = item.internship ?? item;
                  const internId = internship.id || item.id;
                  const evalData = internship.evaluation;
                  const attendanceSummary =
                    evalData?.attendanceSummary ?? internship.attendanceSummary ?? null;
                  const isFinal = evalData?.status === 'FINAL';
                  const hasFinalScore =
                    evalData !== null &&
                    evalData !== undefined &&
                    evalData.finalScore !== undefined &&
                    evalData.finalScore !== null;

                  const disciplineDisplay = isFinal
                    ? evalData?.disciplineScore
                    : (attendanceSummary?.disciplineScore ?? evalData?.disciplineScore ?? null);

                  const internProfile = internship.internProfile;
                  const user = internProfile?.user;
                  const fullName = user?.fullName ?? '-';
                  const initial = fullName.charAt(0).toUpperCase() || 'P';
                  const institutionName =
                    internProfile?.institution?.name ?? internProfile?.universityName ?? '';
                  const departmentName = internship.department?.name ?? '-';
                  const startDate =
                    internship.actualStartDate || internship.application?.requestedStartDate;
                  const endDate =
                    internship.actualEndDate || internship.application?.requestedEndDate;

                  const ctaLabel = isFinal
                    ? 'Lihat Nilai'
                    : evalData
                      ? 'Lanjutkan Draf'
                      : 'Beri Nilai';
                  const ctaVariant = isFinal ? 'outline' : evalData ? 'secondary' : 'default';

                  return (
                    <TableRow key={internId} className="hover:bg-muted/30 transition-colors">
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-xs shrink-0">
                            {initial}
                          </div>
                          <div className="flex flex-col min-w-0">
                            <span className="font-semibold text-sm text-foreground truncate">
                              {fullName}
                            </span>
                            {institutionName && (
                              <p className="text-xs text-muted-foreground truncate">
                                {institutionName}
                              </p>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col text-xs">
                          <span className="font-medium text-foreground">{departmentName}</span>
                          <span className="text-muted-foreground">
                            {startDate ? formatDate(startDate) : '-'} s/d{' '}
                            {endDate ? formatDate(endDate) : '-'}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="text-center">
                        <StatusBadge status={internship.status} />
                      </TableCell>
                      <TableCell className="text-center">
                        {disciplineDisplay !== null && disciplineDisplay !== undefined ? (
                          <div className="inline-flex items-center gap-1 rounded-md border bg-muted/40 px-2 py-0.5 text-xs font-mono font-semibold text-foreground">
                            <Lock
                              className="h-3 w-3 text-muted-foreground shrink-0"
                              aria-hidden="true"
                            />
                            <span>{formatScore(disciplineDisplay)}</span>
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        {hasFinalScore ? (
                          <div className="flex flex-col items-center justify-center gap-0.5">
                            <div className="flex items-center gap-1.5 font-mono font-bold text-sm">
                              <span>{formatScore(evalData.finalScore)}</span>
                              <Badge
                                variant="default"
                                className={`text-[10px] px-1.5 py-0 font-bold ${getGradeBadgeClass(evalData.grade)}`}
                              >
                                Grade {evalData.grade}
                              </Badge>
                            </div>
                            <span className="text-[11px] text-muted-foreground">
                              {gradeToPredicate(evalData.grade)}
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground italic">
                            Belum Dinilai
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        {evalData || isFinal ? (
                          <StatusBadge status={isFinal ? 'FINAL' : 'DRAFT'} />
                        ) : (
                          <Badge variant="outline" className="text-muted-foreground">
                            Belum Dibuat
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button asChild variant={ctaVariant} size="sm" className="min-h-9">
                          <Link
                            href={`/supervisor/evaluations/${internId}`}
                            aria-label={`${ctaLabel} untuk ${fullName}`}
                          >
                            {isFinal ? (
                              <Eye className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                            ) : evalData ? (
                              <Pencil className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <ClipboardCheck className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            {ctaLabel}
                          </Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </>
      )}
    </section>
  );
}
