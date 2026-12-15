'use client';

import { Button } from '@/components/atoms/button';
import { Card, CardContent } from '@/components/atoms/card';
import { IdCardDragEditor } from '@/components/organisms/id-card/IdCardDragEditor';
import { useApi } from '@/hooks/useService/useApi';
import type { IdCardLayoutField } from '@/types/api/id-card.types';
import { DEFAULT_ID_CARD_BACK_FIELDS, DEFAULT_ID_CARD_FRONT_FIELDS } from '@/utils/id-card-layout';
import { getErrorMessage } from '@/utils/upload-error';
import { AlertCircle, RotateCcw } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { toast } from 'sonner';

export default function IdCardBuilderContainer() {
  const searchParams = useSearchParams();
  const officeIdParam = searchParams.get('officeId') || 'ALL';
  const officeLocationId = officeIdParam !== 'ALL' ? officeIdParam : null;

  const api = useApi();
  const settingQuery = api.idCard.query.setting(officeIdParam);
  const saveLayoutMutation = api.idCard.mutate.saveLayout();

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
      toast.success('Tata letak ID Card (Depan & Belakang) berhasil disimpan');
    } catch (error) {
      toast.error(`Gagal menyimpan tata letak ID Card: ${getErrorMessage(error)}`);
      throw error;
    }
  };

  if (settingQuery.isPending && !settingQuery.data) {
    return (
      <div className="p-4 sm:p-6">
        <div className="rounded-xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
          Memuat konfigurasi ID Card Builder...
        </div>
      </div>
    );
  }

  if (settingQuery.isError && !settingQuery.data) {
    return (
      <div className="p-4 sm:p-6">
        <Card className="border-destructive/30 bg-destructive/5">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm text-destructive">
            <div className="flex items-center gap-2">
              <AlertCircle className="size-4 shrink-0" />
              <span>Gagal memuat konfigurasi ID Card Builder.</span>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void settingQuery.refetch()}
              className="bg-background text-foreground"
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
        officeName={
          settingQuery.data?.officeLocation?.name ||
          (officeLocationId ? 'Kantor Terpilih' : 'Default PLN')
        }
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
