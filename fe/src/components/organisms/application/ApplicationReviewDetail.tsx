'use client';

import { SkillIcon } from '@/components/atoms/SkillIcon';
import { Button } from '@/components/atoms/button';
import { ApplicationDetailField } from '@/components/organisms/application/ApplicationDetailField';
import { ApplicationStatusBadge } from '@/components/organisms/application/ApplicationStatusBadge';
import {
  DOCUMENT_LABELS,
  DocumentPreview,
} from '@/components/organisms/application/DocumentPreview';
import type { ApplicationResponse, ApplicationStatusValue } from '@/types/api/application.types';
import { formatDate } from '@/utils/string.format';
import { CalendarCheck, CalendarClock, CheckCircle2, FileText, XCircle } from 'lucide-react';

// Hanya SUBMITTED / UNDER_REVIEW yang bisa diapprove/direject —
// diselaraskan dengan gate backend (application.service.ts approve/reject).
export const REVIEWABLE_STATUSES: ApplicationStatusValue[] = ['SUBMITTED', 'UNDER_REVIEW'];

export interface ApplicationReviewDetailProps {
  app: ApplicationResponse | null;
  onApprove: () => void;
  onReject: () => void;
}

export function ApplicationReviewDetail({
  app,
  onApprove,
  onReject,
}: ApplicationReviewDetailProps) {
  if (!app) return null;

  const reviewable = REVIEWABLE_STATUSES.includes(app.status as ApplicationStatusValue);
  const documents = (app.documents ?? []).filter((d) => d.file?.url);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h2 className="flex min-w-0 items-center gap-2 text-lg leading-snug font-semibold">
          <FileText className="size-5 shrink-0" />
          <span className="min-w-0 break-all">{app.applicationNumber ?? 'Pengajuan'}</span>
        </h2>
        <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <ApplicationStatusBadge status={app.status} />
          <span className="min-w-0 break-words">{app.internProfile?.user.fullName}</span>
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
        <div className="flex items-start gap-2.5 rounded-lg border bg-muted/40 p-3 sm:p-4">
          <CalendarCheck className="mt-0.5 size-4 shrink-0 text-primary" />
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="text-xs text-muted-foreground">Tanggal Mulai</span>
            <span className="text-xs sm:text-sm font-medium">
              {formatDate(app.requestedStartDate)}
            </span>
          </div>
        </div>
        <div className="flex items-start gap-2.5 rounded-lg border bg-muted/40 p-3 sm:p-4">
          <CalendarClock className="mt-0.5 size-4 shrink-0 text-primary" />
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="text-xs text-muted-foreground">Tanggal Selesai</span>
            <span className="text-xs sm:text-sm font-medium">
              {formatDate(app.requestedEndDate)}
            </span>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-2 rounded-lg border p-4">
        <span className="text-xs font-medium text-muted-foreground">Data Peserta</span>
        <div className="grid grid-cols-1 gap-3 text-sm @xl/main:grid-cols-2">
          <ApplicationDetailField label="Nama" value={app.internProfile?.user.fullName} />
          <ApplicationDetailField label="Surel" value={app.internProfile?.user.email} />
          <ApplicationDetailField label="NIM" value={app.internProfile?.studentNumber} />
          <ApplicationDetailField label="Institusi" value={app.internProfile?.institution?.name} />
          <ApplicationDetailField label="Jurusan" value={app.internProfile?.major?.name} />
          <ApplicationDetailField label="No. HP" value={app.internProfile?.phone} />
        </div>
      </div>

      {app.internProfile?.profileSkills && app.internProfile.profileSkills.length > 0 && (
        <div className="flex flex-col gap-2 rounded-lg border p-4">
          <span className="text-xs font-medium text-muted-foreground">Keterampilan</span>
          <div className="flex flex-wrap gap-2">
            {app.internProfile.profileSkills.map(({ skill }) => (
              <span
                key={skill.id}
                className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary"
              >
                {skill.icon ? (
                  <SkillIcon
                    icon={skill.icon}
                    size="xs"
                    decorative
                    className="border-primary/20 bg-background"
                  />
                ) : null}
                <span>{skill.name}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {app.motivation && (
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-muted-foreground">Motivasi:</span>
          <p className="rounded-lg border bg-muted/30 p-3 text-sm">{app.motivation}</p>
        </div>
      )}

      {documents.length > 0 ? (
        <div className="flex flex-col gap-3">
          <span className="text-xs font-medium text-muted-foreground">
            Dokumen Pelamar ({documents.length})
          </span>
          {documents.map((doc) => (
            <DocumentPreview
              key={doc.id}
              subtitle={DOCUMENT_LABELS[doc.type] ?? doc.type}
              file={doc.file!}
            />
          ))}
        </div>
      ) : (
        app.introductionLetterFile?.url && (
          <DocumentPreview
            subtitle="Surat Pengantar Universitas"
            file={app.introductionLetterFile}
          />
        )
      )}

      {app.status === 'REJECTED' && app.rejectionReason && (
        <div className="flex items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4">
          <XCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
          <div className="flex flex-col gap-0.5">
            <span className="text-xs font-medium text-destructive">Alasan Penolakan</span>
            <p className="text-sm text-destructive/90">{app.rejectionReason}</p>
          </div>
        </div>
      )}

      {app.reviewedBy && (
        <p className="text-xs text-muted-foreground">
          Direview oleh {app.reviewedBy.fullName}
          {app.reviewedAt ? ` pada ${formatDate(app.reviewedAt)}` : ''}
        </p>
      )}

      {reviewable && (
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between pt-2 border-t">
          <Button variant="destructive" onClick={onReject} className="w-full sm:w-auto">
            <XCircle className="size-4" />
            Tolak
          </Button>
          <Button onClick={onApprove} className="w-full sm:w-auto">
            <CheckCircle2 className="size-4" />
            Setujui & Tugaskan
          </Button>
        </div>
      )}
    </div>
  );
}
