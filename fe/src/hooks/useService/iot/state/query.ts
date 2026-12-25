import { queryKey } from '@/configs/query-key';
import Api from '@/services/props.service';
import type {
  IotAttendanceLogQuery,
  IotDeviceParams,
  IotDeviceQuery,
  RfidCardQuery,
} from '@/types/api/iot.types';
import { useQuery } from '@tanstack/react-query';

export function useIotDeviceList(
  query?: IotDeviceQuery,
  options?: { enabled?: boolean; refetchInterval?: number | false },
) {
  return useQuery({
    queryKey: queryKey.iot.devices(query),
    queryFn: async () => Api.Iot.ListDevices(query),
    enabled: options?.enabled,
    refetchInterval: options?.refetchInterval,
  });
}

export function useIotDeviceDetail(
  params: Pick<IotDeviceParams, 'deviceId'>,
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: queryKey.iot.deviceDetail(params.deviceId),
    queryFn: async () => {
      const res = await Api.Iot.DeviceDetail(params);
      return res.data;
    },
    enabled: options?.enabled,
  });
}

export function useIotLatestScan(
  params: Pick<IotDeviceParams, 'deviceId'>,
  query?: { windowSeconds?: number },
  options?: { enabled?: boolean; refetchInterval?: number | false },
) {
  return useQuery({
    queryKey: queryKey.iot.latestScan(params.deviceId, query?.windowSeconds),
    queryFn: async () => {
      const res = await Api.Iot.LatestScan(params, query);
      return res.data;
    },
    enabled: options?.enabled,
    refetchInterval: options?.refetchInterval,
  });
}

export function useRfidCardList(query?: RfidCardQuery, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: queryKey.iot.cards(query),
    queryFn: async () => Api.Iot.ListCards(query),
    enabled: options?.enabled,
  });
}

export function useIotLogList(
  query?: IotAttendanceLogQuery,
  options?: { enabled?: boolean; refetchInterval?: number | false },
) {
  return useQuery({
    queryKey: queryKey.iot.logs(query),
    queryFn: async () => Api.Iot.ListLogs(query),
    enabled: options?.enabled,
    refetchInterval: options?.refetchInterval,
  });
}
