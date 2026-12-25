import {
  useClaimIotDevice,
  useCreateIotDevice,
  useCreateRfidCard,
  useDeleteIotDevice,
  useDeleteRfidCard,
  useRevokeRfidCard,
  useRotateIotDeviceKey,
  useToggleIotDeviceMode,
  useUpdateIotDevice,
  useUpdateRfidCard,
} from './state/mutate';
import {
  useIotDeviceDetail,
  useIotDeviceList,
  useIotLatestScan,
  useIotLogList,
  useRfidCardList,
} from './state/query';

export const useIot = () => {
  return {
    query: {
      devices: useIotDeviceList,
      deviceDetail: useIotDeviceDetail,
      latestScan: useIotLatestScan,
      cards: useRfidCardList,
      logs: useIotLogList,
    },
    mutate: {
      createDevice: useCreateIotDevice,
      claimDevice: useClaimIotDevice,
      updateDevice: useUpdateIotDevice,
      toggleDeviceMode: useToggleIotDeviceMode,
      rotateDeviceKey: useRotateIotDeviceKey,
      deleteDevice: useDeleteIotDevice,
      createCard: useCreateRfidCard,
      updateCard: useUpdateRfidCard,
      revokeCard: useRevokeRfidCard,
      deleteCard: useDeleteRfidCard,
    },
  };
};
