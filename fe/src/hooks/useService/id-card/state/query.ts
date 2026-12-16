import { queryKey } from '@/configs/query-key';
import Api from '@/services/props.service';
import { useQuery } from '@tanstack/react-query';

export function useMyIdCard(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: queryKey.idCard.my(),
    queryFn: async () => {
      const res = await Api.IdCard.My();
      return res.data;
    },
    enabled: options?.enabled,
  });
}

export function useIdCardSettingsList(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: queryKey.idCard.settingsList(),
    queryFn: async () => {
      const res = await Api.IdCard.ListSettings();
      return res.data;
    },
    enabled: options?.enabled,
  });
}

export function useIdCardSetting(
  officeLocationId?: string | null,
  options?: { enabled?: boolean; refetchOnWindowFocus?: boolean },
) {
  return useQuery({
    queryKey: queryKey.idCard.setting(officeLocationId ?? 'ALL'),
    queryFn: async () => {
      const res = await Api.IdCard.GetSetting(
        officeLocationId && officeLocationId !== 'ALL' ? officeLocationId : null,
      );
      return res.data;
    },
    enabled: options?.enabled,
    refetchOnWindowFocus: options?.refetchOnWindowFocus,
  });
}
