import { queryKey } from '@/configs/query-key';
import { useAppNameSpace } from '@/hooks/useAppNameSpace';
import { useAppMutation } from '@/hooks/useService/_shared/useAppMutation';
import Api from '@/services/props.service';
import type {
  IdCardDispositionMode,
  IdCardLayoutResponse,
  IdCardPrintLayoutMode,
  IdCardSettingResponse,
  SaveIdCardLayoutBody,
  UpsertIdCardSettingBody,
} from '@/types/api/id-card.types';
import { ResponseTitles } from '@/utils/response-titles';
import { useMutation } from '@tanstack/react-query';

export function useSaveIdCardSetting(options?: { silentToast?: boolean }) {
  return useAppMutation<IdCardSettingResponse, UpsertIdCardSettingBody>({
    mutationFn: (body) => Api.IdCard.SaveSetting(body),
    invalidateKeys: [queryKey.idCardRoot()],
    showSuccessToast: !options?.silentToast,
    showErrorToast: !options?.silentToast,
  });
}

export function useSaveIdCardLayout(options?: { silentToast?: boolean }) {
  return useAppMutation<IdCardLayoutResponse, SaveIdCardLayoutBody>({
    mutationFn: (body) => Api.IdCard.SaveLayout(body),
    invalidateKeys: [queryKey.idCardRoot()],
    showSuccessToast: !options?.silentToast,
    showErrorToast: !options?.silentToast,
  });
}

export function useDownloadMyIdCard() {
  const ns = useAppNameSpace();
  return useMutation<
    Response,
    Error,
    { layout?: IdCardPrintLayoutMode; disposition?: IdCardDispositionMode; silentError?: boolean }
  >({
    mutationFn: ({ layout = 'card', disposition = 'attachment' }) =>
      Api.IdCard.DownloadMy(layout, disposition),
    onError: (err, vars) => {
      if (vars?.silentError) return;
      ns.alert.toast({
        title: ResponseTitles.error,
        message: err.message || 'Gagal menyiapkan PDF ID Card',
        icon: 'error',
      });
    },
  });
}

export function useDownloadInternIdCard() {
  const ns = useAppNameSpace();
  return useMutation<Response, Error, { internshipId: string; layout?: IdCardPrintLayoutMode }>({
    mutationFn: ({ internshipId, layout = 'card' }) =>
      Api.IdCard.DownloadIntern(internshipId, layout),
    onError: (err) => {
      ns.alert.toast({
        title: ResponseTitles.error,
        message: err.message || 'Gagal mengunduh PDF ID Card peserta',
        icon: 'error',
      });
    },
  });
}
