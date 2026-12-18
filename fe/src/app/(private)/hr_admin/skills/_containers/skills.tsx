"use client";

import type { UploadedSkillIconResult } from "@/components/organisms/skill/SkillFormDialog";
import { SkillsSection } from "@/components/page/hr/SkillsSection";
import type { MasterDataStatusFilter } from "@/components/page/hr/UniversitiesSection";
import { useAppNameSpace } from "@/hooks/useAppNameSpace";
import { useDebounce } from "@/hooks/useDebounce";
import { useApi } from "@/hooks/useService/useApi";
import Api from "@/services/props.service";
import type { SkillResponse } from "@/types/api/internship.types";
import {
  SKILL_ICON_MAX_DIMENSION,
  SKILL_ICON_RAW_MAX_BYTES,
  SKILL_ICON_TARGET_BYTES,
  compressImageFileToWebp,
} from "@/utils/image-compress";
import {
  IMAGE_ALLOWED_EXTENSIONS,
  IMAGE_ALLOWED_MIME_TYPES,
  MAX_UPLOAD_FILE_SIZE,
  createUploadFormData,
  formatFileSize,
  validateUploadFile,
} from "@/utils/upload-error";
import { useCallback, useState } from "react";

export default function SkillsContainer() {
  const api = useApi();
  const ns = useAppNameSpace();
  const [keyword, setKeyword] = useState("");
  const [verificationFilter, setVerificationFilter] =
    useState<MasterDataStatusFilter>("");
  const [mergeSource, setMergeSource] = useState<SkillResponse | null>(null);
  const [mergeSearch, setMergeSearch] = useState("");
  const [mergeTargetId, setMergeTargetId] = useState("");

  const debouncedKeyword = useDebounce(keyword, 350);
  const debouncedMergeSearch = useDebounce(mergeSearch, 300);

  const skillsQuery = api.internship.query.skills({
    search: debouncedKeyword || undefined,
    verificationStatus: verificationFilter || undefined,
    limit: 100,
  });

  const pendingSkillsQuery = api.internship.query.skills({
    verificationStatus: "PENDING",
    limit: 100,
  });

  const mergeCandidatesQuery = api.internship.query.skills(
    {
      verificationStatus: "VERIFIED",
      search: debouncedMergeSearch.trim() || undefined,
      limit: 50,
    },
    { enabled: Boolean(mergeSource) },
  );

  const isSearching = skillsQuery.isFetching || keyword !== debouncedKeyword;

  const createSkill = api.internship.mutate.createSkill();
  const updateSkill = api.internship.mutate.updateSkill();
  const verifySkill = api.internship.mutate.verifySkill();
  const mergeSkill = api.internship.mutate.mergeSkill();
  const deleteSkill = api.internship.mutate.deleteSkill();
  const uploadFile = api.file.mutate.upload({ silentToast: true });

  const handleKeywordChange = useCallback((value: string) => {
    setKeyword(value);
  }, []);

  const handleRetry = useCallback(() => {
    void skillsQuery.refetch();
  }, [skillsQuery]);

  const handleResetFilter = useCallback(() => {
    setKeyword("");
    setVerificationFilter("");
  }, []);

  const handleUploadIcon = useCallback(
    async (file: File): Promise<UploadedSkillIconResult> => {
      const rawError = validateUploadFile(file, {
        label: "icon keterampilan",
        maxSizeBytes: SKILL_ICON_RAW_MAX_BYTES,
        allowedMimes: IMAGE_ALLOWED_MIME_TYPES,
        allowedExts: IMAGE_ALLOWED_EXTENSIONS,
        invalidTypeMessage: "Format icon harus PNG, JPG, JPEG, atau WebP.",
      });
      if (rawError) {
        throw new Error(rawError);
      }

      const compressed = await compressImageFileToWebp(file, {
        maxDimension: SKILL_ICON_MAX_DIMENSION,
        targetMaxBytes: SKILL_ICON_TARGET_BYTES,
      });

      if (compressed.compressedSize > MAX_UPLOAD_FILE_SIZE) {
        throw new Error(
          `Ukuran hasil kompresi (${formatFileSize(compressed.compressedSize)}) masih melebihi batas 1 MB.`,
        );
      }

      const formData = createUploadFormData(compressed.file, "skillImage");
      const res = await uploadFile.mutateAsync(formData);
      const url = res.data?.url;
      const fileId = res.data?.id ?? "";
      if (!url) {
        throw new Error("Respons server tidak menyertakan URL icon.");
      }

      return {
        fileId,
        url,
        originalSize: compressed.originalSize,
        compressedSize: compressed.compressedSize,
        isWebp: compressed.isWebp,
      };
    },
    [uploadFile],
  );

  const handleDiscardUploadedIcon = useCallback((fileId: string) => {
    if (!fileId) return;
    void Api.File.Delete({ fileId }).catch(() => {});
  }, []);

  const handleAddSkill = useCallback(
    async (data: { name: string; category: string; icon?: string | null }) => {
      await createSkill.mutateAsync({
        name: data.name,
        category: data.category,
        ...(data.icon ? { icon: data.icon } : {}),
      });
    },
    [createSkill],
  );

  const handleUpdateSkill = useCallback(
    async (
      skill: SkillResponse,
      data: { name: string; category: string; icon?: string | null },
    ) => {
      await updateSkill.mutateAsync({
        params: { id: skill.id },
        body: {
          name: data.name,
          category: data.category,
          icon: data.icon ?? null,
        },
      });
    },
    [updateSkill],
  );

  const handleVerifySkill = useCallback(
    async (
      skill: SkillResponse,
      data: { name: string; category: string; icon?: string | null },
    ) => {
      await verifySkill.mutateAsync({
        params: { id: skill.id },
        body: {
          name: data.name,
          category: data.category,
          icon: data.icon ?? null,
        },
      });
    },
    [verifySkill],
  );

  const handleOpenMerge = useCallback((skill: SkillResponse) => {
    setMergeSource(skill);
    setMergeSearch(skill.name ?? "");
    setMergeTargetId("");
  }, []);

  const handleCloseMerge = useCallback(() => {
    if (mergeSkill.isPending) return;
    setMergeSource(null);
    setMergeSearch("");
    setMergeTargetId("");
  }, [mergeSkill.isPending]);

  const handleConfirmMerge = useCallback(async () => {
    if (!mergeSource || !mergeTargetId) return;
    try {
      await mergeSkill.mutateAsync({
        params: { id: mergeSource.id },
        body: { targetSkillId: mergeTargetId },
      });
      setMergeSource(null);
      setMergeSearch("");
      setMergeTargetId("");
    } catch {
      // Toast error otomatis ditangani useAppMutation
    }
  }, [mergeSkill, mergeSource, mergeTargetId]);

  const handleDeleteSkill = useCallback(
    async (skill: SkillResponse) => {
      await deleteSkill.mutateAsync({ id: skill.id });
    },
    [deleteSkill],
  );

  return (
    <SkillsSection
      state={{
        isPending: skillsQuery.isPending,
        isFetching: isSearching,
        isError: skillsQuery.isError,
        errorMessage: skillsQuery.error?.message,
        skills: skillsQuery.data ?? [],
        keyword,
        verificationFilter,
        pendingCount: pendingSkillsQuery.data?.length ?? 0,
        alert: ns.alert,
        isSaving:
          createSkill.isPending ||
          updateSkill.isPending ||
          verifySkill.isPending,
        isDeleting: deleteSkill.isPending,
        mergeSource,
        mergeSearch,
        mergeIsSearching:
          mergeCandidatesQuery.isFetching ||
          mergeSearch !== debouncedMergeSearch,
        mergeCandidates: mergeCandidatesQuery.data ?? [],
        mergeTargetId,
        isMerging: mergeSkill.isPending,
      }}
      actions={{
        onKeywordChange: handleKeywordChange,
        onVerificationFilterChange: setVerificationFilter,
        onSearch: () => {},
        onAddSkill: handleAddSkill,
        onUpdateSkill: handleUpdateSkill,
        onVerifySkill: handleVerifySkill,
        onOpenMerge: handleOpenMerge,
        onCloseMerge: handleCloseMerge,
        onMergeSearchChange: setMergeSearch,
        onMergeTargetChange: setMergeTargetId,
        onConfirmMerge: handleConfirmMerge,
        onUploadIcon: handleUploadIcon,
        onDiscardUploadedIcon: handleDiscardUploadedIcon,
        onDeleteSkill: handleDeleteSkill,
        onRetry: handleRetry,
        onResetFilter: handleResetFilter,
      }}
    />
  );
}
