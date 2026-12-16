'use client';

import { Button } from '@/components/atoms/button';
import { Card, CardContent } from '@/components/atoms/card';
import { TableLoader } from '@/components/atoms/loading';
import { isValidUuid } from '@/components/organisms/builder/canvas-math';
import { IdCardSettingSection } from '@/components/page/hr_admin/IdCardSettingSection';
import { useApi } from '@/hooks/useService/useApi';
import type { IdCardSide, UpsertIdCardSettingBody } from '@/types/api/id-card.types';
import { DEFAULT_ID_CARD_BACK_FIELDS, DEFAULT_ID_CARD_FRONT_FIELDS } from '@/utils/id-card-layout';
import { createUploadFormData, getErrorMessage } from '@/utils/upload-error';
import { AlertCircle, RotateCcw } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';

export default function IdCardSettingContainer() {
  const api = useApi();
  const router = useRouter();
  const searchParams = useSearchParams();

  const officeIdFromUrl = searchParams.get('officeId');
  const initialOfficeId = isValidUuid(officeIdFromUrl) ? officeIdFromUrl : 'ALL';

  const [selectedOfficeId, setSelectedOfficeId] = useState(initialOfficeId);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const nextOffice = isValidUuid(officeIdFromUrl) ? officeIdFromUrl : 'ALL';
    setSelectedOfficeId(nextOffice);
  }, [officeIdFromUrl]);

  const handleSelectOffice = useCallback(
    (officeId: string) => {
      const normalized = officeId !== 'ALL' && isValidUuid(officeId) ? officeId : 'ALL';
      setSelectedOfficeId(normalized);
      const nextUrl =
        normalized === 'ALL'
          ? '/hr_admin/id-card-setting'
          : `/hr_admin/id-card-setting?officeId=${encodeURIComponent(normalized)}`;
      router.replace(nextUrl, { scroll: false });
    },
    [router],
  );

  const officesQuery = api.office.query.list();
  const settingQuery = api.idCard.query.setting(selectedOfficeId, {
    refetchOnWindowFocus: false,
  });
  const uploadFile = api.file.mutate.upload({ silentToast: true });
  const saveSettingMutation = api.idCard.mutate.saveSetting({ silentToast: true });

  const handleSaveTemplates = async (payload: {
    officeLocationId?: string;
    frontFile?: File;
    backFile?: File;
  }) => {
    setIsSaving(true);
    try {
      toast.loading('Mengunggah template ID Card...', { id: 'save-idcard-setting' });

      const body: UpsertIdCardSettingBody = {
        officeLocationId: payload.officeLocationId ?? null,
      };

      if (payload.frontFile) {
        const uploadedFront = await uploadFile.mutateAsync(
          createUploadFormData(payload.frontFile, 'id-card-templates'),
        );
        if (!uploadedFront.data?.id) {
          throw new Error('Server tidak mengembalikan ID file template sisi depan.');
        }
        body.frontTemplateFileId = uploadedFront.data.id;
      }

      if (payload.backFile) {
        const uploadedBack = await uploadFile.mutateAsync(
          createUploadFormData(payload.backFile, 'id-card-templates'),
        );
        if (!uploadedBack.data?.id) {
          throw new Error('Server tidak mengembalikan ID file template sisi belakang.');
        }
        body.backTemplateFileId = uploadedBack.data.id;
      }

      await saveSettingMutation.mutateAsync(body);
      await settingQuery.refetch();
      toast.success('Template ID Card berhasil disimpan', { id: 'save-idcard-setting' });
    } catch (error) {
      toast.error(`Gagal menyimpan template ID Card: ${getErrorMessage(error)}`, {
        id: 'save-idcard-setting',
      });
      throw error;
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetTemplate = async (side: IdCardSide) => {
    setIsSaving(true);
    const toastId = `reset-idcard-${side}`;
    try {
      toast.loading('Mengatur ulang template ID Card...', { id: toastId });
      const isOffice = selectedOfficeId !== 'ALL';
      await saveSettingMutation.mutateAsync({
        officeLocationId: isOffice ? selectedOfficeId : null,
        ...(side === 'front' ? { frontTemplateFileId: null } : { backTemplateFileId: null }),
      });
      await settingQuery.refetch();
      toast.success(
        isOffice
          ? `Template sisi ${side === 'front' ? 'depan' : 'belakang'} khusus kantor dihapus (kini mengikuti global)`
          : `Template sisi ${side === 'front' ? 'depan' : 'belakang'} dikembalikan ke default PLN`,
        { id: toastId },
      );
    } catch (error) {
      toast.error(`Gagal mereset template: ${getErrorMessage(error)}`, { id: toastId });
      throw error;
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

  const setting = settingQuery.data;

  return (
    <IdCardSettingSection
      state={{
        isPending: uploadFile.isPending || isSaving || settingQuery.isFetching,
        offices: officesQuery.data ?? [],
        selectedOfficeId,
        frontTemplateUrl: setting?.frontTemplateUrl ?? null,
        frontTemplateFileName: setting?.frontTemplateFile?.originalName ?? null,
        hasOwnFrontTemplate: Boolean(setting?.frontTemplateFileId),
        isFrontTemplateInherited: Boolean(setting?.isFrontTemplateInherited),
        backTemplateUrl: setting?.backTemplateUrl ?? null,
        backTemplateFileName: setting?.backTemplateFile?.originalName ?? null,
        hasOwnBackTemplate: Boolean(setting?.backTemplateFileId),
        isBackTemplateInherited: Boolean(setting?.isBackTemplateInherited),
        frontLayout: setting?.frontLayout?.length
          ? setting.frontLayout
          : DEFAULT_ID_CARD_FRONT_FIELDS,
        backLayout:
          setting?.backLayout !== undefined ? setting.backLayout : DEFAULT_ID_CARD_BACK_FIELDS,
      }}
      service={{
        onSelectOffice: handleSelectOffice,
        onSaveTemplates: handleSaveTemplates,
        onResetTemplate: handleResetTemplate,
      }}
    />
  );
}
