import { queryKey } from '@/configs/query-key';
import { useAppMutation } from '@/hooks/useService/_shared/useAppMutation';
import Api from '@/services/props.service';
import type {
  ClaimIotDeviceBody,
  CreateIotDeviceBody,
  CreateRfidCardBody,
  IotDeviceClaimResponse,
  IotDeviceCreateResponse,
  IotDeviceDto,
  IotDeviceParams,
  IotDeviceRotateKeyResponse,
  RevokeRfidCardBody,
  RfidCardDto,
  RfidCardParams,
  ToggleIotDeviceModeBody,
  UpdateIotDeviceBody,
  UpdateRfidCardBody,
} from '@/types/api/iot.types';

export function useCreateIotDevice() {
  return useAppMutation<IotDeviceCreateResponse, CreateIotDeviceBody>({
    mutationFn: (body) => Api.Iot.CreateDevice(body),
    invalidateKeys: [queryKey.iotRoot()],
  });
}

export function useClaimIotDevice() {
  return useAppMutation<
    IotDeviceClaimResponse,
    { params: Pick<IotDeviceParams, 'deviceId'>; body: ClaimIotDeviceBody }
  >({
    mutationFn: ({ params, body }) => Api.Iot.ClaimDevice(params, body),
    invalidateKeys: [queryKey.iotRoot()],
  });
}

export function useUpdateIotDevice() {
  return useAppMutation<
    IotDeviceDto,
    { params: Pick<IotDeviceParams, 'deviceId'>; body: UpdateIotDeviceBody }
  >({
    mutationFn: ({ params, body }) => Api.Iot.UpdateDevice(params, body),
    invalidateKeys: [queryKey.iotRoot()],
  });
}

export function useToggleIotDeviceMode() {
  return useAppMutation<
    IotDeviceDto,
    { params: Pick<IotDeviceParams, 'deviceId'>; body: ToggleIotDeviceModeBody }
  >({
    mutationFn: ({ params, body }) => Api.Iot.ToggleDeviceMode(params, body),
    invalidateKeys: [queryKey.iotRoot()],
  });
}

export function useRotateIotDeviceKey() {
  return useAppMutation<IotDeviceRotateKeyResponse, Pick<IotDeviceParams, 'deviceId'>>({
    mutationFn: (params) => Api.Iot.RotateDeviceKey(params),
    invalidateKeys: [queryKey.iotRoot()],
  });
}

export function useDeleteIotDevice() {
  return useAppMutation<null, Pick<IotDeviceParams, 'deviceId'>>({
    mutationFn: (params) => Api.Iot.DeleteDevice(params),
    invalidateKeys: [queryKey.iotRoot()],
  });
}

export function useCreateRfidCard() {
  return useAppMutation<RfidCardDto, CreateRfidCardBody>({
    mutationFn: (body) => Api.Iot.CreateCard(body),
    invalidateKeys: [queryKey.iotRoot()],
    // Konflik 409 (peserta sudah punya kartu aktif) ditangani langsung lewat dialog replaceExisting.
    showErrorToast: false,
  });
}

export function useUpdateRfidCard() {
  return useAppMutation<
    RfidCardDto,
    { params: Pick<RfidCardParams, 'cardId'>; body: UpdateRfidCardBody }
  >({
    mutationFn: ({ params, body }) => Api.Iot.UpdateCard(params, body),
    invalidateKeys: [queryKey.iotRoot()],
    showErrorToast: false,
  });
}

export function useRevokeRfidCard() {
  return useAppMutation<
    RfidCardDto,
    { params: Pick<RfidCardParams, 'cardId'>; body: RevokeRfidCardBody }
  >({
    mutationFn: ({ params, body }) => Api.Iot.RevokeCard(params, body),
    invalidateKeys: [queryKey.iotRoot()],
  });
}

export function useDeleteRfidCard() {
  return useAppMutation<null, Pick<RfidCardParams, 'cardId'>>({
    mutationFn: (params) => Api.Iot.DeleteCard(params),
    invalidateKeys: [queryKey.iotRoot()],
  });
}
