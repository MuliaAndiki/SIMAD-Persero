import {
  useCreateInstitution,
  useDeleteInstitution,
  useMergeInstitution,
  useProposeInstitution,
  useUpdateInstitution,
  useVerifyInstitution,
} from './state/mutate';
import { useEducationLevelList, useInstitutionDetail, useInstitutionList } from './state/query';

/**
 * Facade modul Institution — grouping layer.
 */
export const useInstitution = () => {
  return {
    query: {
      list: useInstitutionList,
      educationLevels: useEducationLevelList,
      detail: useInstitutionDetail,
    },
    mutate: {
      create: useCreateInstitution,
      propose: useProposeInstitution,
      update: useUpdateInstitution,
      verify: useVerifyInstitution,
      merge: useMergeInstitution,
      delete: useDeleteInstitution,
    },
  };
};
