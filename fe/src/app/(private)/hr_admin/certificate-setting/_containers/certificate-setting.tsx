'use client';

import { Button } from '@/components/atoms/button';
import { Card, CardContent } from '@/components/atoms/card';
import { TableLoader } from '@/components/atoms/loading';
import { CertificateSettingSection } from '@/components/page/hr_admin/CertificateSettingSection';
import { useApi } from '@/hooks/useService/useApi';
import { createUploadFormData, getErrorMessage } from '@/utils/upload-error';
import { AlertCircle, RotateCcw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

const DEFAULT_FORMAT = 'SIMAD/{OFFICE_CODE}/{YEAR}/{NUM}';

export default function CertificateSettingContainer() {
  const api = useApi();
  const [selectedOfficeId, setSelectedOfficeId] = useState('ALL');
  const [signerName, setSignerName] = useState('NURLANA');
  const [signerRole, setSignerRole] = useState('Senior Manager Keuangan, Komunikasi & Umum');
  const [certificateNumberFormat, setCertificateNumberFormat] = useState(DEFAULT_FORMAT);
  const [templateUrl, setTemplateUrl] = useState('');
  const [templateFileId, setTemplateFileId] = useState<string | undefined>(undefined);
  const [templateFileName, setTemplateFileName] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const officesQuery = api.office.query.list();
  const uploadFile = api.file.mutate.upload();
  const settingsQuery = api.certificate.query.settings();
  const officeSettingQuery = api.certificate.query.officeSetting(selectedOfficeId, {
    enabled: selectedOfficeId !== 'ALL',
  });
  const saveSettingsMutation = api.certificate.mutate.saveSettings();
  const createOfficeSettingMutation = api.certificate.mutate.createOfficeSetting();

  // Muat pengaturan umum atau spesifik kantor secara sinkron
  useEffect(() => {
    if (selectedOfficeId === 'ALL' && settingsQuery.data) {
      setSignerName(settingsQuery.data.signerName || 'NURLANA');
      setSignerRole(settingsQuery.data.signerRole || 'Senior Manager Keuangan, Komunikasi & Umum');
      setCertificateNumberFormat(settingsQuery.data.certificateNumberFormat || DEFAULT_FORMAT);
      setTemplateUrl(settingsQuery.data.templateUrl || '');
      setTemplateFileId(undefined);
      setTemplateFileName('');
    }
  }, [selectedOfficeId, settingsQuery.data]);

  useEffect(() => {
    if (selectedOfficeId !== 'ALL' && officeSettingQuery.data) {
      setSignerName(officeSettingQuery.data.signerName || 'NURLANA');
      setSignerRole(
        officeSettingQuery.data.signerRole || 'Senior Manager Keuangan, Komunikasi & Umum',
      );
      setCertificateNumberFormat(officeSettingQuery.data.certificateNumberFormat || DEFAULT_FORMAT);
      setTemplateUrl(officeSettingQuery.data.templateFile?.url || '');
      setTemplateFileId(officeSettingQuery.data.templateFileId ?? undefined);
      setTemplateFileName(officeSettingQuery.data.templateFile?.originalName || '');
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

      let updatedTplUrl = templateUrl;
      let updatedTplFileId = templateFileId;
      let updatedTplName = templateFileName;

      // Upload file template langsung ke backend (BE -> R2 folder certificate-templates/)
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

        updatedTplUrl = uploadedTpl.data.url;
        updatedTplFileId = uploadedTpl.data.id;
        updatedTplName = data.templateFile.name;

        setTemplateUrl(updatedTplUrl);
        setTemplateFileId(updatedTplFileId);
        setTemplateFileName(updatedTplName);
      }

      const nextFormat = data.certificateNumberFormat?.trim() || DEFAULT_FORMAT;

      if (data.officeLocationId && data.officeLocationId !== 'ALL') {
        await createOfficeSettingMutation.mutateAsync({
          officeLocationId: data.officeLocationId,
          signerName: data.signerName,
          signerRole: data.signerRole,
          templateFileId: updatedTplFileId,
          certificateNumberFormat: nextFormat,
        });
        await officeSettingQuery.refetch();
      } else {
        await saveSettingsMutation.mutateAsync({
          signerName: data.signerName,
          signerRole: data.signerRole,
          templateUrl: updatedTplUrl,
          certificateNumberFormat: nextFormat,
        });
        if (typeof window !== 'undefined') {
          localStorage.setItem('simad_cert_signer_name', data.signerName);
          localStorage.setItem('simad_cert_signer_role', data.signerRole);
          localStorage.setItem('simad_cert_template_url', updatedTplUrl);
          localStorage.removeItem('simad_cert_signature_url');
        }
      }

      setSignerName(data.signerName);
      setSignerRole(data.signerRole);
      setCertificateNumberFormat(nextFormat);

      toast.success('Pengaturan sertifikat berhasil disimpan', {
        id: 'save-cert-setting',
      });
    } catch (error) {
      toast.error(`Gagal menyimpan pengaturan sertifikat: ${getErrorMessage(error)}`, {
        id: 'save-cert-setting',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetTemplate = async () => {
    setTemplateUrl('');
    setTemplateFileId(undefined);
    setTemplateFileName('');
    try {
      if (selectedOfficeId !== 'ALL') {
        await createOfficeSettingMutation.mutateAsync({
          officeLocationId: selectedOfficeId,
          signerName,
          signerRole,
          certificateNumberFormat,
        });
        await officeSettingQuery.refetch();
      } else {
        await saveSettingsMutation.mutateAsync({
          signerName,
          signerRole,
          templateUrl: '',
          certificateNumberFormat,
        });
        if (typeof window !== 'undefined') {
          localStorage.setItem('simad_cert_template_url', '');
        }
      }
      toast.success('Template sertifikat dikembalikan ke default PLN');
    } catch {
      toast.error('Gagal memperbarui pengaturan template');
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

  return (
    <CertificateSettingSection
      state={{
        isPending:
          uploadFile.isPending ||
          isSaving ||
          (selectedOfficeId !== 'ALL' && officeSettingQuery.isFetching),
        offices: officesQuery.data ?? [],
        selectedOfficeId,
        signerName,
        signerRole,
        certificateNumberFormat,
        templateUrl,
        templateFileName,
      }}
      service={{
        onSelectOffice: setSelectedOfficeId,
        onSaveSettings: handleSaveSettings,
        onResetTemplate: handleResetTemplate,
      }}
    />
  );
}
