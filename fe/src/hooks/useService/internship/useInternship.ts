import {
  useAddSkillToIntern,
  useArchiveInternship,
  useAssignSupervisorInternship,
  useChangeDepartmentInternship,
  useCreateInternProfile,
  useCreateSkill,
  useDeleteSkill,
  useExtendInternship,
  useFinishInternship,
  useMergeSkill,
  useProposeSkill,
  useRemoveSkillFromIntern,
  useRescheduleStartDateInternship,
  useStartInternship,
  useUpdateSkill,
  useVerifySkill,
} from './state/mutate';
import {
  useInternshipDetail,
  useInternshipList,
  useMyInternProfile,
  useMyInternship,
  useSkills,
} from './state/query';

export const useInternship = () => {
  return {
    query: {
      my: useMyInternship,
      list: useInternshipList,
      myProfile: useMyInternProfile,
      skills: useSkills,
      detail: useInternshipDetail,
    },
    mutate: {
      start: useStartInternship,
      finish: useFinishInternship,
      extend: useExtendInternship,
      rescheduleStartDate: useRescheduleStartDateInternship,
      assignSupervisor: useAssignSupervisorInternship,
      changeDepartment: useChangeDepartmentInternship,
      archive: useArchiveInternship,
      createProfile: useCreateInternProfile,
      addSkill: useAddSkillToIntern,
      removeSkill: useRemoveSkillFromIntern,
      createSkill: useCreateSkill,
      proposeSkill: useProposeSkill,
      updateSkill: useUpdateSkill,
      verifySkill: useVerifySkill,
      mergeSkill: useMergeSkill,
      deleteSkill: useDeleteSkill,
    },
  };
};
