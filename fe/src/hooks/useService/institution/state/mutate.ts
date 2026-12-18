import { queryKey } from '@/configs/query-key';
import { useAppMutation } from '@/hooks/useService/_shared/useAppMutation';
import Api from '@/services/props.service';
import type {
  InstitutionParams,
  InstitutionResponse,
  MergeInstitutionBody,
  MergeInstitutionResult,
  ProposeInstitutionBody,
  ProposeInstitutionResult,
  VerifyInstitutionBody,
} from '@/types/api/institution.types';

export function useCreateInstitution() {
  return useAppMutation<
    InstitutionResponse,
    {
      name: string;
      shortName?: string;
      educationLevelId?: string;
      province?: string;
      city?: string;
      logo?: string;
    }
  >({
    mutationFn: (payload) => Api.Institution.Create(payload),
    invalidateKeys: [queryKey.institutionRoot()],
  });
}

export function useProposeInstitution() {
  return useAppMutation<ProposeInstitutionResult, ProposeInstitutionBody>({
    mutationFn: (payload) => Api.Institution.Propose(payload),
    invalidateKeys: [queryKey.institutionRoot(), queryKey.internship.profile()],
  });
}

export function useUpdateInstitution() {
  return useAppMutation<
    InstitutionResponse,
    {
      params: Pick<InstitutionParams, 'institutionId'>;
      body: {
        name?: string;
        shortName?: string;
        educationLevelId?: string;
        province?: string;
        city?: string;
        logo?: string;
      };
    }
  >({
    mutationFn: ({ params, body }) => Api.Institution.Update(params, body),
    invalidateKeys: [
      queryKey.institutionRoot(),
      queryKey.idCardRoot(),
      queryKey.internship.profile(),
    ],
  });
}

export function useVerifyInstitution() {
  return useAppMutation<
    InstitutionResponse,
    {
      params: Pick<InstitutionParams, 'institutionId'>;
      body?: VerifyInstitutionBody;
    }
  >({
    mutationFn: ({ params, body }) => Api.Institution.Verify(params, body),
    invalidateKeys: [
      queryKey.institutionRoot(),
      queryKey.idCardRoot(),
      queryKey.internship.profile(),
      queryKey.applicationRoot(),
    ],
  });
}

export function useMergeInstitution() {
  return useAppMutation<
    MergeInstitutionResult,
    {
      params: Pick<InstitutionParams, 'institutionId'>;
      body: MergeInstitutionBody;
    }
  >({
    mutationFn: ({ params, body }) => Api.Institution.Merge(params, body),
    invalidateKeys: [
      queryKey.institutionRoot(),
      queryKey.idCardRoot(),
      queryKey.internship.profile(),
      queryKey.internshipRoot(),
      queryKey.applicationRoot(),
    ],
  });
}

export function useDeleteInstitution() {
  return useAppMutation<null, Pick<InstitutionParams, 'institutionId'>>({
    mutationFn: (params) => Api.Institution.Delete(params),
    invalidateKeys: [queryKey.institutionRoot()],
  });
}
