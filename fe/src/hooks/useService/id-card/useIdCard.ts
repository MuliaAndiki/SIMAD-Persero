import {
  useDownloadInternIdCard,
  useDownloadMyIdCard,
  useSaveIdCardLayout,
  useSaveIdCardSetting,
} from './state/mutate';
import { useIdCardSetting, useIdCardSettingsList, useMyIdCard } from './state/query';

export const useIdCard = () => {
  return {
    query: {
      my: useMyIdCard,
      settingsList: useIdCardSettingsList,
      setting: useIdCardSetting,
    },
    mutate: {
      saveSetting: useSaveIdCardSetting,
      saveLayout: useSaveIdCardLayout,
      downloadMine: useDownloadMyIdCard,
      downloadIntern: useDownloadInternIdCard,
    },
  };
};
