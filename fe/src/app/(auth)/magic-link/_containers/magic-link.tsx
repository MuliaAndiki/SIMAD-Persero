'use client';

import type { TResponse } from '@/api/types/response.types';
import { MagicLinkSection } from '@/components/page/auth/magic-link/MagicLinkSection';
import { useApi } from '@/hooks/useService/useApi';
import type { AuthSessionResponse } from '@/types/api/auth.types';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

type MagicLinkStatus = 'verifying' | 'success' | 'error';

const VERIFY_TIMEOUT_MS = 30000;

export default function MagicLinkContainer() {
  const api = useApi();
  const router = useRouter();
  const searchParams = useSearchParams();

  // Token dikirim lewat URL email: /magic-link?token=... (lihat email.service).
  const token = searchParams?.get('token') || '';
  const { mutateAsync } = api.auth.mutate.verifyMagicLink();

  const [status, setStatus] = useState<MagicLinkStatus>(token ? 'verifying' : 'error');
  const [message, setMessage] = useState(
    token ? 'Memverifikasi tautan, mohon tunggu sebentar...' : 'Token tidak ditemukan.',
  );
  const [retryCount, setRetryCount] = useState(0);

  // Simpan promise in-flight per (token, attempt) agar aman dari React 19 StrictMode
  // unmount/remount sekaligus mencegah double-request pada token magic link sekali pakai.
  const inFlightRef = useRef<{
    token: string;
    attempt: number;
    promise: Promise<TResponse<AuthSessionResponse>>;
  } | null>(null);
  const mutateAsyncRef = useRef(mutateAsync);
  mutateAsyncRef.current = mutateAsync;

  useEffect(() => {
    if (!token) {
      setStatus('error');
      setMessage('Token tidak ditemukan. Gunakan tautan yang dikirim ke email Anda.');
      return;
    }

    let active = true;
    setStatus('verifying');
    setMessage('Memverifikasi tautan, mohon tunggu sebentar...');

    // Failsafe 30 detik agar pengguna bisa mencoba ulang bila verifikasi token menggantung.
    const timeout = setTimeout(() => {
      if (!active) return;
      active = false;
      setStatus('error');
      setMessage(
        'Verifikasi tautan memakan waktu terlalu lama. Periksa koneksi internet Anda lalu coba lagi.',
      );
    }, VERIFY_TIMEOUT_MS);

    let promise: Promise<TResponse<AuthSessionResponse>>;
    if (inFlightRef.current?.token === token && inFlightRef.current.attempt === retryCount) {
      promise = inFlightRef.current.promise;
    } else {
      promise = mutateAsyncRef.current({ token });
      inFlightRef.current = { token, attempt: retryCount, promise };
    }

    // Simpan sesi & redirect dashboard sudah ditangani hook useVerifyMagicLink;
    // di sini kita sinkronkan status UI sukses/error agar tidak pernah macet di spinner.
    promise
      .then((res) => {
        if (!active) return;
        setStatus('success');
        setMessage(res.message || 'Login berhasil. Mengarahkan Anda ke dashboard...');
      })
      .catch((err: unknown) => {
        if (!active) return;
        const errMessage =
          err instanceof Error && err.message
            ? err.message
            : 'Tautan tidak valid atau sudah kedaluwarsa.';
        setStatus('error');
        setMessage(errMessage);
      })
      .finally(() => {
        clearTimeout(timeout);
      });

    return () => {
      active = false;
      clearTimeout(timeout);
    };
  }, [token, retryCount]);

  const handleRetry = () => {
    setRetryCount((c) => c + 1);
  };

  const handleGoToLogin = () => {
    router.replace('/login');
  };

  const handleGoToDashboard = () => {
    router.replace('/dashboard');
  };

  return (
    <MagicLinkSection
      state={{ status, message }}
      service={{
        onRetry: handleRetry,
        onGoToLogin: handleGoToLogin,
        onGoToDashboard: handleGoToDashboard,
      }}
    />
  );
}
