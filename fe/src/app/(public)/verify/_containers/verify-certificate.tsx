'use client';

import { LandingFooter } from '@/components/page/landing/LandingFooter';
import { LandingNavbar } from '@/components/page/landing/LandingNavbar';
import { VerifyCertificateSection } from '@/components/page/public/VerifyCertificateSection';
import { useApi } from '@/hooks/useService/useApi';
import {
  buildPublicVerifyPath,
  buildPublicVerifyUrl,
  resolveVerifyBackTarget,
} from '@/utils/certificate-retention';
import { getAuthenticatedDashboardPath } from '@/utils/session-cookie';
import { useRouter } from 'next/navigation';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

export interface VerifyCertificateContainerProps {
  initialCode?: string;
}

/**
 * Container halaman publik verifikasi sertifikat SIMAD (/verify & /verify/[verificationCode]).
 * Mengelola query API verifikasi sertifikat, navigasi rute, salin kode/tautan, serta cetak bukti.
 */
export default function VerifyCertificateContainer({
  initialCode = '',
}: VerifyCertificateContainerProps) {
  const router = useRouter();
  const api = useApi();

  const normalizedInitial = initialCode.trim();
  const [inputCode, setInputCode] = useState(normalizedInitial);
  const [activeCode, setActiveCode] = useState(normalizedInitial);
  const [copiedTarget, setCopiedTarget] = useState<'code' | 'link' | null>(null);
  const [origin, setOrigin] = useState('');
  const [safeFromParam, setSafeFromParam] = useState<string | null>(null);
  const [backTarget, setBackTarget] = useState(() =>
    resolveVerifyBackTarget({ authenticatedDashboardPath: null }),
  );
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const currentOrigin = window.location.origin;
    setOrigin(currentOrigin);

    const params = new URLSearchParams(window.location.search);
    const fromParam = params.get('from');
    const authenticatedDashboardPath = getAuthenticatedDashboardPath();
    const resolved = resolveVerifyBackTarget({
      authenticatedDashboardPath,
      fromParam,
      referrer: document.referrer,
      currentOrigin,
    });

    setSafeFromParam(
      resolved.isAuthenticated && resolved.href !== authenticatedDashboardPath
        ? resolved.href
        : null,
    );
    setBackTarget(resolved);
  }, []);

  useEffect(() => {
    const trimmed = initialCode.trim();
    setInputCode(trimmed);
    setActiveCode(trimmed);
  }, [initialCode]);

  const verifyQuery = api.certificate.query.verify(
    { verificationCode: activeCode },
    { enabled: Boolean(activeCode) },
  );

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleaned = inputCode.trim();
    if (!cleaned) return;
    setActiveCode(cleaned);
    router.push(buildPublicVerifyPath(cleaned, safeFromParam));
  };

  const handleClear = () => {
    setInputCode('');
    searchInputRef.current?.focus();
  };

  const copyValue = async (value: string, target: 'code' | 'link', successMessage: string) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedTarget(target);
      toast.success(successMessage);
      window.setTimeout(() => {
        setCopiedTarget((current) => (current === target ? null : current));
      }, 2000);
    } catch {
      toast.error('Gagal menyalin ke clipboard.');
    }
  };

  const resolvedCode = verifyQuery.data?.certificate?.verificationCode ?? activeCode;
  const qrVerifyUrl = buildPublicVerifyUrl(resolvedCode, origin);

  return (
    <VerifyCertificateSection
      header={<LandingNavbar />}
      footer={<LandingFooter />}
      searchInputRef={searchInputRef}
      state={{
        inputCode,
        activeCode,
        isPending: Boolean(activeCode) && verifyQuery.isLoading,
        isFetching: verifyQuery.isFetching,
        isError: Boolean(activeCode) && !verifyQuery.isLoading && verifyQuery.isError,
        errorMessage:
          verifyQuery.error instanceof Error
            ? verifyQuery.error.message
            : 'Terjadi kendala saat memeriksa keaslian sertifikat.',
        verifyData: verifyQuery.data ?? null,
        qrVerifyUrl,
        copiedTarget,
        backHref: backTarget.href,
        backLabel: backTarget.label,
        isAuthenticated: backTarget.isAuthenticated,
      }}
      service={{
        onInputChange: setInputCode,
        onClear: handleClear,
        onSubmit: handleSubmit,
        onCopyCode: () =>
          void copyValue(
            verifyQuery.data?.certificate?.verificationCode ?? '',
            'code',
            'Kode pribadi sertifikat disalin.',
          ),
        onCopyVerifyUrl: () =>
          void copyValue(qrVerifyUrl, 'link', 'Tautan verifikasi sertifikat disalin.'),
        onRetry: () => void verifyQuery.refetch(),
        onFocusSearch: () => searchInputRef.current?.focus(),
        onPrint: () => window.print(),
      }}
    />
  );
}
