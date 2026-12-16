'use client';

import { Button } from '@/components/atoms/button';
import { Card, CardContent } from '@/components/atoms/card';
import { TableLoader } from '@/components/atoms/loading';
import { isValidUuid } from '@/components/organisms/builder/canvas-math';
import { IdCardDragEditor } from '@/components/organisms/id-card/IdCardDragEditor';
import { useApi } from '@/hooks/useService/useApi';
import type { IdCardLayoutField } from '@/types/api/id-card.types';
import { DEFAULT_ID_CARD_BACK_FIELDS, DEFAULT_ID_CARD_FRONT_FIELDS } from '@/utils/id-card-layout';
import { getErrorMessage } from '@/utils/upload-error';
import { AlertCircle, ArrowLeft, RotateCcw } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useMemo } from 'react';
import { toast } from 'sonner';

export default function IdCardBuilderContainer() {
  const searchParams = useSearchParams();
  const rawOfficeId = searchParams.get('officeId');
  const officeLocationId = isValidUuid(rawOfficeId) ? rawOfficeId : null;
  const scopeKey = officeLocationId ?? 'ALL';

  const api = useApi();
  const officesQuery = api.office.query.list();
  const settingQuery = api.idCard.query.setting(scopeKey, {
    refetchOnWindowFocus: false,
  });
  const saveLayoutMutation = api.idCard.mutate.saveLayout({ silentToast: true });

  const resolvedOfficeName = useMemo(() => {
    if (!officeLocationId) return 'Pengaturan Global (Semua Kantor)';
    const matched = officesQuery.data?.find((o) => o.id === officeLocationId);
    return matched?.name || settingQuery.data?.officeLocation?.name || 'Unit Kantor PLN';
  }, [officeLocationId, officesQuery.data, settingQuery.data]);

  const backHref = officeLocationId
    ? `/hr_admin/id-card-setting?officeId=${encodeURIComponent(officeLocationId)}`
    : '/hr_admin/id-card-setting';

  const handleSaveLayout = async (payload: {
    frontLayout: IdCardLayoutField[];
    backLayout: IdCardLayoutField[];
  }) => {
    try {
      await saveLayoutMutation.mutateAsync({
        officeLocationId,
        frontLayout: payload.frontLayout,
        backLayout: payload.backLayout,
      });
      await settingQuery.refetch();
      toast.success(
        officeLocationId
          ? `Tata letak ID Card ${resolvedOfficeName} berhasil disimpan`
          : 'Tata letak ID Card global berhasil disimpan',
      );
    } catch (error) {
      toast.error(`Gagal menyimpan tata letak ID Card: ${getErrorMessage(error)}`);
      throw error;
    }
  };

  if (settingQuery.isPending && !settingQuery.data) {
    return (
      <div className="p-4 sm:p-6">
        <Card>
          <TableLoader label="Memuat konfigurasi ID Card Builder..." />
        </Card>
      </div>
    );
  }

  if (settingQuery.isError && !settingQuery.data) {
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
            <span>Kembali ke Pengaturan ID Card</span>
          </Link>
        </Button>
        <Card className="border-destructive/30 bg-destructive/5">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm text-destructive">
            <div className="flex items-start gap-2 min-w-0 flex-1">
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <div className="min-w-0">
                <p className="font-semibold">Gagal memuat konfigurasi ID Card Builder</p>
                <p className="text-xs opacity-90 break-words">
                  {getErrorMessage(
                    settingQuery.error,
                    'Terjadi kesalahan saat mengambil tata letak ID Card.',
                  )}
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void settingQuery.refetch()}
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

  return (
    <div className="min-h-[calc(100dvh-4.5rem)] xl:h-[calc(100dvh-4rem)] flex flex-col">
      <IdCardDragEditor
        scopeKey={scopeKey}
        backHref={backHref}
        officeName={resolvedOfficeName}
        isLayoutInherited={Boolean(officeLocationId && settingQuery.data?.isLayoutInherited)}
        frontTemplateUrl={settingQuery.data?.frontTemplateUrl ?? null}
        backTemplateUrl={settingQuery.data?.backTemplateUrl ?? null}
        initialFrontLayout={
          settingQuery.data?.frontLayout?.length
            ? settingQuery.data.frontLayout
            : DEFAULT_ID_CARD_FRONT_FIELDS
        }
        initialBackLayout={
          settingQuery.data?.backLayout !== undefined
            ? settingQuery.data.backLayout
            : DEFAULT_ID_CARD_BACK_FIELDS
        }
        isSaving={saveLayoutMutation.isPending}
        onSaveLayout={handleSaveLayout}
      />
    </div>
  );
}
