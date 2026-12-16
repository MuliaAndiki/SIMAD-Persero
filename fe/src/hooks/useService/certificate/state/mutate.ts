import { queryKey } from '@/configs/query-key';
import { useAppNameSpace } from '@/hooks/useAppNameSpace';
import { useAppMutation } from '@/hooks/useService/_shared/useAppMutation';
import Api from '@/services/props.service';
import {
  type CertificateCacheContext,
  readCertificateSnapshot,
} from '@/utils/cache/certificate.cache';
import { ResponseTitles } from '@/utils/response-titles';
import { useMutation } from '@tanstack/react-query';

import type {
  CertificateLayoutField,
  CertificateParams,
  CertificateResponse,
  CertificateSettingsResponse,
  GenerateCertificateBody,
  OfficeCertificateSettingResponse,
  SaveCertificateLayoutBody,
  UpdateCertificateSettingsBody,
  UpsertOfficeCertificateSettingBody,
} from '@/types/api/certificate.types';

export function useGenerateCertificate() {
  return useAppMutation<
    CertificateResponse,
    Pick<GenerateCertificateBody, 'internshipId'>,
    CertificateCacheContext
  >({
    mutationFn: (body) => Api.Certificate.Generate(body),
    invalidateKeys: [queryKey.certificateRoot()],
    optimistic: (ns) => ({ previousData: readCertificateSnapshot(ns) }),
  });
}

export function useApproveCertificate() {
  return useAppMutation<CertificateResponse, string, CertificateCacheContext>({
    mutationFn: (id) => Api.Certificate.Approve(id),
    invalidateKeys: [queryKey.certificateRoot()],
    optimistic: (ns) => ({ previousData: readCertificateSnapshot(ns) }),
  });
}

export function useRejectCertificate() {
  return useAppMutation<any, { id: string; reason: string }, CertificateCacheContext>({
    mutationFn: ({ id, reason }) => Api.Certificate.Reject(id, reason),
    invalidateKeys: [queryKey.certificateRoot()],
    optimistic: (ns) => ({ previousData: readCertificateSnapshot(ns) }),
  });
}

export function useRegenerateCertificate() {
  return useAppMutation<
    CertificateResponse,
    Pick<CertificateParams, 'certificateId'>,
    CertificateCacheContext
  >({
    mutationFn: (params) => Api.Certificate.Regenerate(params),
    invalidateKeys: [queryKey.certificateRoot()],
    optimistic: (ns) => ({ previousData: readCertificateSnapshot(ns) }),
  });
}

const CERTIFICATE_SETTINGS_INVALIDATE_KEYS = [
  queryKey.certificate.settings(),
  queryKey.certificate.officeSettings(),
  queryKey.certificate.officeSettingRoot(),
  queryKey.certificate.layoutRoot(),
];

export function useSaveCertificateSettings(options?: { silentToast?: boolean }) {
  return useAppMutation<CertificateSettingsResponse, UpdateCertificateSettingsBody>({
    mutationFn: (body) => Api.Certificate.SaveSettings(body),
    invalidateKeys: CERTIFICATE_SETTINGS_INVALIDATE_KEYS,
    showSuccessToast: !options?.silentToast,
    showErrorToast: !options?.silentToast,
  });
}

export function useCreateOfficeCertificateSetting(options?: { silentToast?: boolean }) {
  return useAppMutation<OfficeCertificateSettingResponse, UpsertOfficeCertificateSettingBody>({
    mutationFn: (body) => Api.Certificate.CreateOfficeSetting(body),
    invalidateKeys: CERTIFICATE_SETTINGS_INVALIDATE_KEYS,
    showSuccessToast: !options?.silentToast,
    showErrorToast: !options?.silentToast,
  });
}

export function useUpdateOfficeCertificateSetting(options?: { silentToast?: boolean }) {
  return useAppMutation<
    OfficeCertificateSettingResponse,
    { id: string; body: UpsertOfficeCertificateSettingBody }
  >({
    mutationFn: ({ id, body }) => Api.Certificate.UpdateOfficeSetting(id, body),
    invalidateKeys: CERTIFICATE_SETTINGS_INVALIDATE_KEYS,
    showSuccessToast: !options?.silentToast,
    showErrorToast: !options?.silentToast,
  });
}

export function useSaveCertificateLayout(options?: { silentToast?: boolean }) {
  return useAppMutation<CertificateLayoutField[], SaveCertificateLayoutBody>({
    mutationFn: (body) => Api.Certificate.SaveLayout(body),
    invalidateKeys: CERTIFICATE_SETTINGS_INVALIDATE_KEYS,
    showSuccessToast: !options?.silentToast,
    showErrorToast: !options?.silentToast,
  });
}

export function useDownloadCertificate() {
  const ns = useAppNameSpace();
  return useMutation<Response, Error, Pick<CertificateParams, 'certificateId'>>({
    mutationFn: (params) => Api.Certificate.Download(params),
    onSuccess: () => {
      ns.alert.toast({
        title: ResponseTitles.success,
        message: 'Downloaded successfully',
        icon: 'success',
      });
    },
    onError: (err) => {
      ns.alert.toast({
        title: ResponseTitles.error,
        message: err.message,
        icon: 'error',
      });
    },
  });
}

export function useDownloadMyCertificate() {
  const ns = useAppNameSpace();
  return useMutation<Response, Error, void>({
    mutationFn: () => Api.Certificate.DownloadMy(),
    onError: (err) => {
      ns.alert.toast({
        title: ResponseTitles.error,
        message: err.message,
        icon: 'error',
      });
    },
  });
}
