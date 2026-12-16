'use client';

import { Button } from '@/components/atoms/button';
import { Card, CardContent } from '@/components/atoms/card';
import { TableLoader } from '@/components/atoms/loading';
import { isValidUuid } from '@/components/organisms/builder/canvas-math';
import { CertificateSettingSection } from '@/components/page/hr_admin/CertificateSettingSection';
import { useApi } from '@/hooks/useService/useApi';
import { createUploadFormData, getErrorMessage } from '@/utils/upload-error';
import { AlertCircle, RotateCcw } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';

const DEFAULT_FORMAT = 'SIMAD/{OFFICE_CODE}/{YEAR}/{NUM}';
const DEFAULT_SIGNER_NAME = 'NURLANA';
const DEFAULT_SIGNER_ROLE = 'Senior Manager Keuangan, Komunikasi & Umum';

export default function CertificateSettingContainer() {
  const api = useApi();
  const router = useRouter();
  const searchParams = useSearchParams();

  const officeIdFromUrl = searchParams.get('officeId');
  const initialOfficeId = isValidUuid(officeIdFromUrl) ? officeIdFromUrl : 'ALL';

  const [selectedOfficeId, setSelectedOfficeId] = useState(initialOfficeId);
  const [signerName, setSignerName] = useState(DEFAULT_SIGNER_NAME);
  const [signerRole, setSignerRole] = useState(DEFAULT_SIGNER_ROLE);
  const [certificateNumberFormat, setCertificateNumberFormat] = useState(DEFAULT_FORMAT);
  const [templateUrl, setTemplateUrl] = useState('');
  const [templateFileName, setTemplateFileName] = useState('');
  const [isTemplateInherited, setIsTemplateInherited] = useState(false);
  const [hasOwnTemplate, setHasOwnTemplate] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  // Sinkronkan state ketika query param berubah dari luar (mis. navigasi back browser)
  useEffect(() => {
    const nextOffice = isValidUuid(officeIdFromUrl) ? officeIdFromUrl : 'ALL';
    setSelectedOfficeId(nextOffice);
  }, [officeIdFromUrl]);

  const officesQuery = api.office.query.list();
  const uploadFile = api.file.mutate.upload({ silentToast: true });
  const settingsQuery = api.certificate.query.settings({ refetchOnWindowFocus: false });
  const officeSettingQuery = api.certificate.query.officeSetting(selectedOfficeId, {
    enabled: selectedOfficeId !== 'ALL',
    refetchOnWindowFocus: false,
  });
  const saveSettingsMutation = api.certificate.mutate.saveSettings({ silentToast: true });
  const createOfficeSettingMutation = api.certificate.mutate.createOfficeSetting({
    silentToast: true,
  });

  const selectedOfficeName = useMemo(() => {
    if (selectedOfficeId === 'ALL') return 'PLN UID Aceh';
    const found = officesQuery.data?.find((o) => o.id === selectedOfficeId);
    return found?.name || officeSettingQuery.data?.officeLocation?.name || 'Unit Kantor PLN';
  }, [selectedOfficeId, officesQuery.data, officeSettingQuery.data]);

  const handleSelectOffice = useCallback(
    (officeId: string) => {
      const normalized = officeId !== 'ALL' && isValidUuid(officeId) ? officeId : 'ALL';
      setSelectedOfficeId(normalized);
      const nextUrl =
        normalized === 'ALL'
          ? '/hr_admin/certificate-setting'
          : `/hr_admin/certificate-setting?officeId=${encodeURIComponent(normalized)}`;
      router.replace(nextUrl, { scroll: false });
    },
    [router],
  );

  // Sinkronkan state form dari data server (Global)
  useEffect(() => {
    if (selectedOfficeId === 'ALL' && settingsQuery.data) {
      const data = settingsQuery.data;
      setSignerName(data.signerName || DEFAULT_SIGNER_NAME);
      setSignerRole(data.signerRole || DEFAULT_SIGNER_ROLE);
      setCertificateNumberFormat(data.certificateNumberFormat || DEFAULT_FORMAT);
      const activeUrl = data.templateFile?.url || data.templateUrl || '';
      setTemplateUrl(activeUrl);
      setTemplateFileName(data.templateFile?.originalName || '');
      setIsTemplateInherited(false);
      setHasOwnTemplate(Boolean(data.templateFileId || data.templateFile?.id || activeUrl));
    }
  }, [selectedOfficeId, settingsQuery.data]);

  // Sinkronkan state form dari data server (Per Kantor)
  useEffect(() => {
    if (selectedOfficeId !== 'ALL' && officeSettingQuery.data) {
      const data = officeSettingQuery.data;
      setSignerName(data.signerName || DEFAULT_SIGNER_NAME);
      setSignerRole(data.signerRole || DEFAULT_SIGNER_ROLE);
      setCertificateNumberFormat(data.certificateNumberFormat || DEFAULT_FORMAT);
      const activeUrl = data.templateUrl || data.templateFile?.url || '';
      setTemplateUrl(activeUrl);
      setTemplateFileName(data.templateFile?.originalName || '');
      setIsTemplateInherited(Boolean(data.isTemplateInherited));
      setHasOwnTemplate(Boolean(data.templateFileId || data.templateFile?.id));
    }
  }, [selectedOfficeId, officeSettingQuery.data]);

  const handleSaveSettings = async (data: {
    officeLocationId?: string;
    signerName: string;
    signerRole: string;
    certificateNumberFormat?: string;
    templateFile?: File;
  }) => {
    setIsSaving(true);
    try {
      toast.loading('Menyimpan pengaturan sertifikat...', {
        id: 'save-cert-setting',
      });

      let uploadedFileId: string | undefined;
      let uploadedFileUrl: string | undefined;
      let uploadedFileName: string | undefined;

      if (data.templateFile) {
        toast.loading('Mengunggah template sertifikat...', {
          id: 'save-cert-setting',
        });
        const uploadedTpl = await uploadFile.mutateAsync(
          createUploadFormData(data.templateFile, 'certificate-templates'),
        );
        if (!uploadedTpl.data?.url || !uploadedTpl.data?.id) {
          throw new Error('Respons server tidak menyertakan metadata template.');
        }

        uploadedFileId = uploadedTpl.data.id;
        uploadedFileUrl = uploadedTpl.data.url;
        uploadedFileName = data.templateFile.name;
      }

      const trimmedSignerName = data.signerName.trim();
      const trimmedSignerRole = data.signerRole.trim();
      const nextFormat = data.certificateNumberFormat?.trim() || DEFAULT_FORMAT;

      if (data.officeLocationId && data.officeLocationId !== 'ALL') {
        const res = await createOfficeSettingMutation.mutateAsync({
          officeLocationId: data.officeLocationId,
          signerName: trimmedSignerName,
          signerRole: trimmedSignerRole,
          ...(uploadedFileId ? { templateFileId: uploadedFileId } : {}),
          certificateNumberFormat: nextFormat,
        });
        const saved = res.data;
        if (saved) {
          setTemplateUrl(saved.templateUrl || saved.templateFile?.url || uploadedFileUrl || '');
          setTemplateFileName(saved.templateFile?.originalName || uploadedFileName || '');
          setIsTemplateInherited(Boolean(saved.isTemplateInherited));
          setHasOwnTemplate(
            Boolean(saved.templateFileId || saved.templateFile?.id || uploadedFileId),
          );
        }
        await officeSettingQuery.refetch();
      } else {
        const res = await saveSettingsMutation.mutateAsync({
          signerName: trimmedSignerName,
          signerRole: trimmedSignerRole,
          ...(uploadedFileId
            ? { templateFileId: uploadedFileId, templateUrl: uploadedFileUrl }
            : {}),
          certificateNumberFormat: nextFormat,
        });
        const saved = res.data;
        if (saved) {
          const nextUrl = saved.templateFile?.url || saved.templateUrl || uploadedFileUrl || '';
          setTemplateUrl(nextUrl);
          setTemplateFileName(saved.templateFile?.originalName || uploadedFileName || '');
          setIsTemplateInherited(false);
          setHasOwnTemplate(Boolean(saved.templateFileId || saved.templateFile?.id || nextUrl));
        }
        await settingsQuery.refetch();
      }

      setSignerName(trimmedSignerName);
      setSignerRole(trimmedSignerRole);
      setCertificateNumberFormat(nextFormat);

      toast.success('Pengaturan sertifikat berhasil disimpan', {
        id: 'save-cert-setting',
      });
    } catch (error) {
      toast.error(`Gagal menyimpan pengaturan sertifikat: ${getErrorMessage(error)}`, {
        id: 'save-cert-setting',
      });
      throw error;
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetTemplate = async () => {
    setIsResetting(true);
    try {
      toast.loading('Mengatur ulang template sertifikat...', { id: 'reset-cert-template' });
      if (selectedOfficeId !== 'ALL') {
        await createOfficeSettingMutation.mutateAsync({
          officeLocationId: selectedOfficeId,
          signerName: signerName.trim() || DEFAULT_SIGNER_NAME,
          signerRole: signerRole.trim() || DEFAULT_SIGNER_ROLE,
          templateFileId: null,
          certificateNumberFormat: certificateNumberFormat.trim() || DEFAULT_FORMAT,
        });
        await officeSettingQuery.refetch();
        toast.success('Template khusus kantor dihapus. Kini mengikuti template global.', {
          id: 'reset-cert-template',
        });
      } else {
        await saveSettingsMutation.mutateAsync({
          signerName: signerName.trim() || DEFAULT_SIGNER_NAME,
          signerRole: signerRole.trim() || DEFAULT_SIGNER_ROLE,
          templateFileId: null,
          templateUrl: null,
          certificateNumberFormat: certificateNumberFormat.trim() || DEFAULT_FORMAT,
        });
        await settingsQuery.refetch();
        toast.success('Template global dikembalikan ke default PLN', {
          id: 'reset-cert-template',
        });
      }
    } catch (error) {
      toast.error(`Gagal mengatur ulang template: ${getErrorMessage(error)}`, {
        id: 'reset-cert-template',
      });
      throw error;
    } finally {
      setIsResetting(false);
    }
  };

  if (settingsQuery.isPending && !settingsQuery.data) {
    return (
      <Card>
        <TableLoader label="Memuat pengaturan sertifikat..." />
      </Card>
    );
  }

  if (settingsQuery.isError && !settingsQuery.data) {
    return (
      <Card className="border-destructive/30 bg-destructive/5">
        <CardContent className="flex flex-wrap items-start justify-between gap-3 p-4 text-sm text-destructive sm:p-6">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <div className="min-w-0 space-y-1">
              <p className="font-semibold">Gagal memuat pengaturan sertifikat</p>
              <p className="break-words text-xs opacity-90">
                {settingsQuery.error instanceof Error
                  ? settingsQuery.error.message
                  : 'Terjadi kesalahan saat mengambil konfigurasi sertifikat.'}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              void settingsQuery.refetch();
              void officesQuery.refetch();
            }}
            className="min-h-9 pointer-coarse:min-h-11 bg-background text-foreground"
          >
            <RotateCcw className="mr-1.5 size-3.5" />
            Coba Lagi
          </Button>
        </CardContent>
      </Card>
    );
  }

  const officeErrorMessage =
    selectedOfficeId !== 'ALL' && officeSettingQuery.isError
      ? officeSettingQuery.error instanceof Error
        ? officeSettingQuery.error.message
        : 'Gagal memuat konfigurasi sertifikat untuk kantor yang dipilih.'
      : null;

  return (
    <CertificateSettingSection
      state={{
        isPending:
          uploadFile.isPending ||
          isSaving ||
          isResetting ||
          (selectedOfficeId !== 'ALL' && officeSettingQuery.isFetching),
        isResetting,
        officeError: officeErrorMessage,
        offices: officesQuery.data ?? [],
        selectedOfficeId,
        selectedOfficeName,
        signerName,
        signerRole,
        certificateNumberFormat,
        templateUrl,
        templateFileName,
        isTemplateInherited,
        hasOwnTemplate,
      }}
      service={{
        onSelectOffice: handleSelectOffice,
        onSaveSettings: handleSaveSettings,
        onResetTemplate: handleResetTemplate,
        onRetryOfficeSetting: () => {
          void officeSettingQuery.refetch();
        },
      }}
    />
  );
}
