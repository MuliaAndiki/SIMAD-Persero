import { queryKey } from '@/configs/query-key';
import { useAppMutation } from '@/hooks/useService/_shared/useAppMutation';
import Api from '@/services/props.service';
import type {
  AddSkillBody,
  AddSkillResponse,
  AssignSupervisorBody,
  ChangeDepartmentBody,
  CreateInternProfileResponse,
  CreateSkillBody,
  ExtendInternshipBody,
  InternshipParams,
  InternshipResponse,
  MergeSkillBody,
  MergeSkillResult,
  PickMergeInternship,
  ProposeSkillBody,
  ProposeSkillResult,
  RemoveSkillParams,
  RemoveSkillResponse,
  RescheduleStartDateBody,
  SkillResponse,
  UpdateSkillBody,
  VerifySkillBody,
} from '@/types/api/internship.types';
import {
  type InternshipCacheContext,
  readInternshipSnapshot,
} from '@/utils/cache/internship.cache';

export function useStartInternship() {
  return useAppMutation<InternshipResponse, Pick<InternshipParams, 'id'>, InternshipCacheContext>({
    mutationFn: (params) => Api.Internship.Start(params),
    invalidateKeys: [queryKey.internshipRoot(), queryKey.idCardRoot()],
    optimistic: (ns) => ({ previousData: readInternshipSnapshot(ns) }),
  });
}

export function useFinishInternship() {
  return useAppMutation<InternshipResponse, Pick<InternshipParams, 'id'>, InternshipCacheContext>({
    mutationFn: (params) => Api.Internship.Finish(params),
    invalidateKeys: [queryKey.internshipRoot(), queryKey.idCardRoot()],
    optimistic: (ns) => ({ previousData: readInternshipSnapshot(ns) }),
  });
}

export function useExtendInternship() {
  return useAppMutation<
    InternshipResponse,
    {
      params: Pick<InternshipParams, 'id'>;
      body: Pick<ExtendInternshipBody, 'newEndDate' | 'reason'>;
    },
    InternshipCacheContext
  >({
    mutationFn: ({ params, body }) => Api.Internship.Extend(params, body),
    invalidateKeys: [
      queryKey.internshipRoot(),
      queryKey.attendanceRoot(),
      queryKey.certificateRoot(),
      queryKey.reportingRoot(),
      queryKey.idCardRoot(),
    ],
    optimistic: (ns) => ({ previousData: readInternshipSnapshot(ns) }),
  });
}

export function useRescheduleStartDateInternship() {
  return useAppMutation<
    InternshipResponse,
    {
      params: Pick<InternshipParams, 'id'>;
      body: Pick<RescheduleStartDateBody, 'newStartDate' | 'reason'>;
    },
    InternshipCacheContext
  >({
    mutationFn: ({ params, body }) => Api.Internship.RescheduleStartDate(params, body),
    invalidateKeys: [
      queryKey.internshipRoot(),
      queryKey.attendanceRoot(),
      queryKey.certificateRoot(),
      queryKey.reportingRoot(),
      queryKey.idCardRoot(),
    ],
    optimistic: (ns) => ({ previousData: readInternshipSnapshot(ns) }),
  });
}

export function useAssignSupervisorInternship() {
  return useAppMutation<
    InternshipResponse,
    {
      params: Pick<InternshipParams, 'id'>;
      body: Pick<AssignSupervisorBody, 'supervisorId'>;
    },
    InternshipCacheContext
  >({
    mutationFn: ({ params, body }) => Api.Internship.AssignSupervisor(params, body),
    invalidateKeys: [queryKey.internshipRoot()],
    optimistic: (ns) => ({ previousData: readInternshipSnapshot(ns) }),
  });
}

export function useChangeDepartmentInternship() {
  return useAppMutation<
    InternshipResponse,
    {
      params: Pick<InternshipParams, 'id'>;
      body: Pick<ChangeDepartmentBody, 'departmentId' | 'officeLocationId'>;
    },
    InternshipCacheContext
  >({
    mutationFn: ({ params, body }) => Api.Internship.ChangeDepartment(params, body),
    invalidateKeys: [queryKey.internshipRoot(), queryKey.idCardRoot()],
    optimistic: (ns) => ({ previousData: readInternshipSnapshot(ns) }),
  });
}

export function useArchiveInternship() {
  return useAppMutation<InternshipResponse, Pick<InternshipParams, 'id'>, InternshipCacheContext>({
    mutationFn: (params) => Api.Internship.Archive(params),
    invalidateKeys: [queryKey.internshipRoot(), queryKey.idCardRoot()],
    optimistic: (ns) => ({ previousData: readInternshipSnapshot(ns) }),
  });
}

export function useCreateInternProfile() {
  return useAppMutation<CreateInternProfileResponse, PickMergeInternship>({
    mutationFn: (payload) => Api.Internship.CreateProfile(payload),
    invalidateKeys: [
      queryKey.internshipRoot(),
      queryKey.internship.profile(),
      queryKey.applicationRoot(),
      queryKey.idCardRoot(),
    ],
  });
}

export function useAddSkillToIntern() {
  return useAppMutation<AddSkillResponse, AddSkillBody>({
    mutationFn: (body) => Api.Internship.AddSkill(body),
    invalidateKeys: [
      queryKey.internshipRoot(),
      queryKey.internship.profile(),
      queryKey.applicationRoot(),
    ],
  });
}

export function useCreateSkill() {
  return useAppMutation<SkillResponse, CreateSkillBody>({
    mutationFn: (body) => Api.Internship.CreateSkill(body),
    invalidateKeys: [queryKey.internship.skillsRoot(), queryKey.internship.profile()],
  });
}

export function useProposeSkill() {
  return useAppMutation<ProposeSkillResult, ProposeSkillBody>({
    mutationFn: (body) => Api.Internship.ProposeSkill(body),
    invalidateKeys: [
      queryKey.internship.skillsRoot(),
      queryKey.internship.profile(),
      queryKey.internshipRoot(),
      queryKey.applicationRoot(),
    ],
  });
}

export function useUpdateSkill() {
  return useAppMutation<SkillResponse, { params: { id: string }; body: UpdateSkillBody }>({
    mutationFn: ({ params, body }) => Api.Internship.UpdateSkill(params, body),
    invalidateKeys: [
      queryKey.internship.skillsRoot(),
      queryKey.internship.profile(),
      queryKey.applicationRoot(),
    ],
  });
}

export function useVerifySkill() {
  return useAppMutation<SkillResponse, { params: { id: string }; body?: VerifySkillBody }>({
    mutationFn: ({ params, body }) => Api.Internship.VerifySkill(params, body),
    invalidateKeys: [
      queryKey.internship.skillsRoot(),
      queryKey.internship.profile(),
      queryKey.applicationRoot(),
    ],
  });
}

export function useMergeSkill() {
  return useAppMutation<MergeSkillResult, { params: { id: string }; body: MergeSkillBody }>({
    mutationFn: ({ params, body }) => Api.Internship.MergeSkill(params, body),
    invalidateKeys: [
      queryKey.internship.skillsRoot(),
      queryKey.internship.profile(),
      queryKey.applicationRoot(),
    ],
  });
}

export function useDeleteSkill() {
  return useAppMutation<null, { id: string }>({
    mutationFn: ({ id }) => Api.Internship.DeleteSkill({ id }),
    invalidateKeys: [
      queryKey.internship.skillsRoot(),
      queryKey.internship.profile(),
      queryKey.applicationRoot(),
    ],
  });
}

export function useRemoveSkillFromIntern() {
  return useAppMutation<RemoveSkillResponse, RemoveSkillParams>({
    mutationFn: (params) => Api.Internship.RemoveSkill(params),
    invalidateKeys: [
      queryKey.internshipRoot(),
      queryKey.internship.profile(),
      queryKey.applicationRoot(),
    ],
  });
}
