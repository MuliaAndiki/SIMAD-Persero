import { queryKey } from '@/configs/query-key';
import { useAppNameSpace } from '@/hooks/useAppNameSpace';
import { useAppMutation } from '@/hooks/useService/_shared/useAppMutation';
import Api from '@/services/props.service';
import type {
  ArchiveBatchResult,
  ArchiveListQuery,
  RunArchiveBody,
} from '@/types/api/archive.types';
import { ResponseTitles } from '@/utils/response-titles';
import { useMutation } from '@tanstack/react-query';

export function useRunArchiveBatch() {
  return useAppMutation<ArchiveBatchResult, RunArchiveBody | undefined>({
    mutationFn: (body) => Api.Archive.RunBatch(body),
    invalidateKeys: [queryKey.archiveRoot(), queryKey.internshipRoot(), queryKey.dashboardRoot()],
  });
}

export function useExportArchiveExcel() {
  const ns = useAppNameSpace();
  return useMutation<Response, Error, ArchiveListQuery | undefined>({
    mutationFn: (query) => Api.Archive.ExportExcel(query),
    onError: (err) => {
      ns.alert.toast({
        title: ResponseTitles.error,
        message: err.message || 'Gagal mengekspor data arsip alumni',
        icon: 'error',
      });
    },
  });
}
