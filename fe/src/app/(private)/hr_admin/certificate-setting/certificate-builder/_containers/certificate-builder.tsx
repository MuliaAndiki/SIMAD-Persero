'use client';

import { Button } from '@/components/atoms/button';
import { Card, CardContent } from '@/components/atoms/card';
import { TableLoader } from '@/components/atoms/loading';
import { isValidUuid } from '@/components/organisms/builder/canvas-math';
import { CertificateDragEditor } from '@/components/organisms/certificate/CertificateDragEditor';
import { useApi } from '@/hooks/useService/useApi';
import { type CertificateFieldItem, sanitizeCertificateFields } from '@/utils/certificate-layout';
import { getErrorMessage } from '@/utils/upload-error';
import { AlertCircle, ArrowLeft, RotateCcw } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useMemo } from 'react';
import { toast } from 'sonner';

const DEFAULT_SIGNER_NAME = 'NURLANA';
const DEFAULT_SIGNER_ROLE = 'Senior Manager Keuangan, Komunikasi & Umum';

export default function CertificateBuilderContainer() {
  const api = useApi();
  const searchParams = useSearchParams();
  const rawOfficeId = searchParams.get('officeId');
  const officeId = isValidUuid(rawOfficeId) ? rawOfficeId : null;
  const scopeKey = officeId ?? 'ALL';

  const officesQuery = api.office.query.list();
  const globalSettingsQuery = api.certificate.query.settings({
    enabled: !officeId,
    refetchOnWindowFocus: false,
  });
  const officeSettingQuery = api.certificate.query.officeSetting(officeId ?? '', {
    enabled: Boolean(officeId),
    refetchOnWindowFocus: false,
  });
  const layoutQuery = api.certificate.query.layout(officeId, {
    refetchOnWindowFocus: false,
  });
  const saveLayoutMutation = api.certificate.mutate.saveLayout({ silentToast: true });

  const resolvedOfficeName = useMemo(() => {
    if (!officeId) return 'Pengaturan Global (Semua Kantor)';
    const matched = officesQuery.data?.find((o) => o.id === officeId);
    return matched?.name || officeSettingQuery.data?.officeLocation?.name || 'Unit Kantor PLN';
  }, [officeId, officesQuery.data, officeSettingQuery.data]);

  const activeSetting = officeId ? officeSettingQuery.data : globalSettingsQuery.data;
  const activeSettingQuery = officeId ? officeSettingQuery : globalSettingsQuery;

  const initialFields = useMemo(() => {
    const rawLayout = layoutQuery.data ?? activeSetting?.layout;
    return sanitizeCertificateFields(rawLayout);
  }, [layoutQuery.data, activeSetting?.layout]);

  const backHref = officeId
    ? `/hr_admin/certificate-setting?officeId=${encodeURIComponent(officeId)}`
    : '/hr_admin/certificate-setting';

  const isLoading =
    (activeSettingQuery.isPending && !activeSetting) ||
    (layoutQuery.isPending && !layoutQuery.data);

  if (isLoading) {
    return (
      <div className="p-4 sm:p-6">
        <Card>
          <TableLoader label="Memuat konfigurasi layout sertifikat..." />
        </Card>
      </div>
    );
  }

  const hasError =
    (activeSettingQuery.isError && !activeSetting) || (layoutQuery.isError && !layoutQuery.data);

  if (hasError) {
    const errObj = activeSettingQuery.error ?? layoutQuery.error;
    return (
      <div className="p-4 sm:p-6 space-y-4">
        <Button
          asChild
          variant="ghost"
          size="sm"
          className="min-h-9 pointer-coarse:min-h-11 gap-1.5"
        >
          <Link href={backHref}>
            <ArrowLeft className="size-4" />
            <span>Kembali ke Pengaturan Sertifikat</span>
          </Link>
        </Button>
        <Card className="border-destructive/30 bg-destructive/5">
          <CardContent className="flex flex-wrap items-start justify-between gap-3 p-4 text-sm text-destructive sm:p-6">
            <div className="flex min-w-0 flex-1 items-start gap-3">
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <div className="min-w-0 space-y-1">
                <p className="font-semibold">Gagal memuat konfigurasi layout sertifikat</p>
                <p className="break-words text-xs opacity-90">
                  {getErrorMessage(
                    errObj,
                    'Terjadi kesalahan saat mengambil tata letak dari server.',
                  )}
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                void activeSettingQuery.refetch();
                void layoutQuery.refetch();
              }}
              className="min-h-9 pointer-coarse:min-h-11 bg-background text-foreground"
            >
              <RotateCcw className="mr-1.5 size-3.5" />
              Coba Lagi
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const templateUrl = activeSetting?.templateUrl || activeSetting?.templateFile?.url || undefined;
  const templateFileName = activeSetting?.templateFile?.originalName || undefined;
  const signerName = activeSetting?.signerName || DEFAULT_SIGNER_NAME;
  const signerRole = activeSetting?.signerRole || DEFAULT_SIGNER_ROLE;
  const isLayoutInherited = Boolean(officeId && officeSettingQuery.data?.isLayoutInherited);

  const handleLayoutSaved = async (fields: CertificateFieldItem[]) => {
    try {
      await saveLayoutMutation.mutateAsync({
        officeLocationId: officeId,
        fields,
      });
      toast.success(
        officeId
          ? `Tata letak sertifikat ${resolvedOfficeName} berhasil disimpan`
          : 'Tata letak sertifikat global berhasil disimpan',
      );
    } catch (error) {
      toast.error(`Gagal menyimpan tata letak: ${getErrorMessage(error)}`);
      throw error;
    }
  };

  return (
    <div className="min-h-[calc(100dvh-4.5rem)] xl:h-[calc(100dvh-4rem)] flex flex-col">
      <CertificateDragEditor
        scopeKey={scopeKey}
        backHref={backHref}
        officeName={resolvedOfficeName}
        isLayoutInherited={isLayoutInherited}
        templateUrl={templateUrl}
        templateFileName={templateFileName}
        initialFields={initialFields}
        signerName={signerName}
        signerRole={signerRole}
        unitName={officeId ? resolvedOfficeName : 'Unit Induk Distribusi Aceh'}
        isSaving={saveLayoutMutation.isPending}
        onLayoutSaved={handleLayoutSaved}
      />
    </div>
  );
}
