import { Button } from '@/components/atoms';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/atoms/card';
import type { ApplicationSectionService } from '@/components/page/application/ApplicationSection';
import type { ApplicationResponse } from '@/types/api/application.types';
import type { OfficeResponse } from '@/types/api/office.types';
import { formatDate } from '@/utils/string.format';
import {
  Building2,
  CalendarCheck,
  CalendarClock,
  Edit,
  FileText,
  Send,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useState } from 'react';
import EditDraftForm from './ApplicationEditForm';
import { ApplicationStatusBadge } from './ApplicationStatusBadge';
import { DOCUMENT_LABELS, DocumentPreview } from './DocumentPreview';

interface ApplicationStatusCardProps {
  app: ApplicationResponse;
  service: ApplicationSectionService;
  offices: OfficeResponse[];
  isOfficesPending: boolean;
  isSubmitting: boolean;
}
const ApplicationStatusCard: React.FC<ApplicationStatusCardProps> = ({
  app,
  service,
  offices,
  isOfficesPending,
  isSubmitting,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const isDraft = app.status === 'DRAFT';
  const isTerminal = app.status === 'APPROVED' || app.status === 'REJECTED';
  const documents = (app.documents ?? []).filter((d) => d.file?.url);

  // Jika sedang edit dan status adalah DRAFT, tampilkan form edit
  if (isDraft && isEditing) {
    return (
      <EditDraftForm
        app={app}
        service={service}
        offices={offices}
        isOfficesPending={isOfficesPending}
        isSubmitting={isSubmitting}
        onCancel={() => setIsEditing(false)}
      />
    );
  }

  const hasFooterActions = isDraft || (!isDraft && !isTerminal);

  return (
    <Card>
      <CardHeader className="flex flex-wrap items-start justify-between gap-3 space-y-0">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <CardTitle>Pengajuan Aktif</CardTitle>
          <CardDescription className="flex min-w-0 items-center gap-2">
            <FileText className="size-3.5 shrink-0" />
            <span className="min-w-0 break-all">
              {app.applicationNumber ?? 'Belum ada nomor pengajuan'}
            </span>
          </CardDescription>
        </div>
        <div className="shrink-0">
          <ApplicationStatusBadge status={app.status} />
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 sm:gap-6">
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

        {app.officeLocation && (
          <div className="flex items-start gap-3 rounded-lg border bg-muted/40 p-4">
            <Building2 className="mt-0.5 size-4 shrink-0 text-primary" />
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="text-xs text-muted-foreground">Lokasi Kantor Tujuan</span>
              <span className="min-w-0 break-words text-sm font-medium">
                {app.officeLocation.name ?? '-'}
              </span>
            </div>
          </div>
        )}

        {app.motivation && (
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">Motivasi</span>
            <p className="min-w-0 break-words rounded-lg border bg-muted/30 p-3 text-sm">
              {app.motivation}
            </p>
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
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="text-xs font-medium text-destructive">Alasan Penolakan</span>
              <p className="min-w-0 break-words text-sm text-destructive/90">
                {app.rejectionReason}
              </p>
            </div>
          </div>
        )}
      </CardContent>
      {hasFooterActions ? (
        <CardFooter className="flex flex-col gap-2 border-t pt-4 sm:flex-row sm:flex-wrap sm:justify-end">
          {isDraft ? (
            <>
              <Button
                onClick={() => service.onSubmitDraft(app.id)}
                disabled={isSubmitting}
                className="w-full min-h-10 pointer-coarse:min-h-11 sm:order-3 sm:w-auto"
              >
                <Send className="size-4" />
                {isSubmitting ? 'Mengirim…' : 'Submit Pengajuan'}
              </Button>
              <div className="grid w-full grid-cols-2 gap-2 sm:contents">
                <Button
                  variant="outline"
                  onClick={() => setIsEditing(true)}
                  disabled={isSubmitting}
                  className="min-h-10 pointer-coarse:min-h-11 sm:order-2 sm:w-auto"
                >
                  <Edit className="size-4" />
                  Ubah Draf
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => service.onDeleteDraft(app.id)}
                  disabled={isSubmitting}
                  className="min-h-10 pointer-coarse:min-h-11 sm:order-1 sm:w-auto"
                >
                  {!isSubmitting ? (
                    <>
                      <Trash2 className="size-4" />
                      Hapus Draf
                    </>
                  ) : (
                    <span>Memuat...</span>
                  )}
                </Button>
              </div>
            </>
          ) : (
            <Button
              variant="outline"
              onClick={() => service.onCancel(app.id)}
              disabled={isSubmitting}
              className="w-full border-destructive/30 text-destructive hover:bg-destructive/10 sm:w-auto"
            >
              <XCircle className="size-4" />
              Batalkan Pengajuan
            </Button>
          )}
        </CardFooter>
      ) : null}
    </Card>
  );
};

export default ApplicationStatusCard;
