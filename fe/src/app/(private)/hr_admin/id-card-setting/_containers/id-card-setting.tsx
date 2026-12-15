'use client';

import { Button } from '@/components/atoms/button';
import { Card, CardContent } from '@/components/atoms/card';
import { TableLoader } from '@/components/atoms/loading';
import { IdCardSettingSection } from '@/components/page/hr_admin/IdCardSettingSection';
import { useApi } from '@/hooks/useService/useApi';
import type { IdCardSide } from '@/types/api/id-card.types';
import { DEFAULT_ID_CARD_BACK_FIELDS, DEFAULT_ID_CARD_FRONT_FIELDS } from '@/utils/id-card-layout';
import { createUploadFormData, getErrorMessage } from '@/utils/upload-error';
import { AlertCircle, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

export default function IdCardSettingContainer() {
  const api = useApi();
  const [selectedOfficeId, setSelectedOfficeId] = useState('ALL');
  const [isSaving, setIsSaving] = useState(false);

  const officesQuery = api.office.query.list();
  const settingQuery = api.idCard.query.setting(selectedOfficeId);
  const uploadFile = api.file.mutate.upload();
  const saveSettingMutation = api.idCard.mutate.saveSetting();

  const handleSaveTemplates = async (payload: {
    officeLocationId?: string;
    frontFile?: File;
    backFile?: File;
  }) => {
    setIsSaving(true);
    try {
      toast.loading('Mengunggah template ID Card...', { id: 'save-idcard-setting' });

      let frontTemplateFileId = settingQuery.data?.frontTemplateFileId ?? null;
      let backTemplateFileId = settingQuery.data?.backTemplateFileId ?? null;

      if (payload.frontFile) {
        const uploadedFront = await uploadFile.mutateAsync(
          createUploadFormData(payload.frontFile, 'id-card-templates'),
        );
        if (!uploadedFront.data?.id) {
          throw new Error('Server tidak mengembalikan ID file template sisi depan.');
        }
        frontTemplateFileId = uploadedFront.data.id;
      }

      if (payload.backFile) {
        const uploadedBack = await uploadFile.mutateAsync(
          createUploadFormData(payload.backFile, 'id-card-templates'),
        );
        if (!uploadedBack.data?.id) {
          throw new Error('Server tidak mengembalikan ID file template sisi belakang.');
        }
        backTemplateFileId = uploadedBack.data.id;
      }

      await saveSettingMutation.mutateAsync({
        officeLocationId: payload.officeLocationId ?? null,
        frontTemplateFileId,
        backTemplateFileId,
      });

      await settingQuery.refetch();
      toast.success('Template ID Card berhasil disimpan', { id: 'save-idcard-setting' });
    } catch (error) {
      toast.error(`Gagal menyimpan template ID Card: ${getErrorMessage(error)}`, {
        id: 'save-idcard-setting',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetTemplate = async (side: IdCardSide) => {
    setIsSaving(true);
    try {
      await saveSettingMutation.mutateAsync({
        officeLocationId: selectedOfficeId === 'ALL' ? null : selectedOfficeId,
        ...(side === 'front' ? { frontTemplateFileId: null } : { backTemplateFileId: null }),
      });
      await settingQuery.refetch();
      toast.success(
        `Template sisi ${side === 'front' ? 'depan' : 'belakang'} dikembalikan ke default PLN`,
      );
    } catch (error) {
      toast.error(`Gagal mereset template: ${getErrorMessage(error)}`);
    } finally {
      setIsSaving(false);
    }
  };

  if (settingQuery.isPending && !settingQuery.data) {
    return (
      <Card>
        <TableLoader label="Memuat pengaturan ID Card..." />
      </Card>
    );
  }

  if (settingQuery.isError && !settingQuery.data) {
    return (
      <Card className="border-destructive/30 bg-destructive/5">
        <CardContent className="flex flex-wrap items-start justify-between gap-3 p-4 text-sm text-destructive sm:p-6">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <div className="min-w-0 space-y-1">
              <p className="font-semibold">Gagal memuat pengaturan ID Card</p>
              <p className="break-words text-xs opacity-90">
                {settingQuery.error instanceof Error
                  ? settingQuery.error.message
                  : 'Terjadi kesalahan saat mengambil konfigurasi ID Card.'}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              void settingQuery.refetch();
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
    <IdCardSettingSection
      state={{
        isPending: uploadFile.isPending || isSaving || settingQuery.isFetching,
        offices: officesQuery.data ?? [],
        selectedOfficeId,
        frontTemplateUrl: settingQuery.data?.frontTemplateUrl ?? null,
        frontTemplateFileName: settingQuery.data?.frontTemplateFile?.originalName ?? null,
        backTemplateUrl: settingQuery.data?.backTemplateUrl ?? null,
        backTemplateFileName: settingQuery.data?.backTemplateFile?.originalName ?? null,
        frontLayout: settingQuery.data?.frontLayout?.length
          ? settingQuery.data.frontLayout
          : DEFAULT_ID_CARD_FRONT_FIELDS,
        backLayout:
          settingQuery.data?.backLayout !== undefined
            ? settingQuery.data.backLayout
            : DEFAULT_ID_CARD_BACK_FIELDS,
      }}
      service={{
        onSelectOffice: setSelectedOfficeId,
        onSaveTemplates: handleSaveTemplates,
        onResetTemplate: handleResetTemplate,
      }}
    />
  );
}
