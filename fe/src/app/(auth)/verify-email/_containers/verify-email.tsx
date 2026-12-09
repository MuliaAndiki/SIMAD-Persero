'use client';

import type { TResponse } from '@/api/types/response.types';
import { VerifyEmailSection } from '@/components/page/auth/verify-email/VerifyEmailSection';
import { useApi } from '@/hooks/useService/useApi';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

type VerifyEmailStatus = 'verifying' | 'success' | 'error';

const REDIRECT_DELAY_MS = 1500;

export default function VerifyEmailContainer() {
  const api = useApi();
  const router = useRouter();
  const searchParams = useSearchParams();

  // Token dikirim lewat URL email: /verify-email?token=... (lihat email.service).
  const token = searchParams?.get('token') || '';
  const { mutateAsync } = api.auth.mutate.verifyEmail();

  const [status, setStatus] = useState<VerifyEmailStatus>(token ? 'verifying' : 'error');
  const [message, setMessage] = useState(
    token
      ? 'Memverifikasi email Anda, mohon tunggu sebentar...'
      : 'Token verifikasi tidak ditemukan.',
  );
  const [retryCount, setRetryCount] = useState(0);

  // Simpan promise in-flight per (token, attempt) agar aman dari React 19 StrictMode
  // unmount/remount: hanya 1 request POST yang dikirim dan mount ke-2 tetap menerima
  // hasil resolve/reject (berbeda dengan callback mutate(..., { onSuccess }) yang
  // dibatalkan TanStack Query saat observer unsubscribe).
  const inFlightRef = useRef<{
    token: string;
    attempt: number;
    promise: Promise<TResponse<null>>;
  } | null>(null);
  const mutateAsyncRef = useRef(mutateAsync);
  mutateAsyncRef.current = mutateAsync;

  useEffect(() => {
    if (!token) {
      setStatus('error');
      setMessage('Token verifikasi tidak ditemukan. Gunakan tautan yang dikirim ke email Anda.');
      return;
    }

    let active = true;
    setStatus('verifying');
    setMessage('Memverifikasi email Anda, mohon tunggu sebentar...');

    let promise: Promise<TResponse<null>>;
    if (inFlightRef.current?.token === token && inFlightRef.current.attempt === retryCount) {
      promise = inFlightRef.current.promise;
    } else {
      promise = mutateAsyncRef.current({ token });
      inFlightRef.current = { token, attempt: retryCount, promise };
    }

    promise
      .then((res) => {
        if (!active) return;
        setStatus('success');
        setMessage(
          `${res.message || 'Email berhasil diverifikasi.'} Mengalihkan ke halaman masuk...`,
        );
      })
      .catch((err: unknown) => {
        if (!active) return;
        const errMessage =
          err instanceof Error && err.message
            ? err.message
            : 'Verifikasi gagal. Token mungkin tidak valid atau kedaluwarsa.';
        setStatus('error');
        setMessage(errMessage);
      });

    return () => {
      active = false;
    };
  }, [token, retryCount]);

  // Auto-redirect ke halaman /login setelah verifikasi berhasil.
  useEffect(() => {
    if (status !== 'success') return;
    const timer = setTimeout(() => {
      router.replace('/login');
    }, REDIRECT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [status, router]);

  // Failsafe: spinner tidak boleh jalan selamanya — bila 30 detik belum selesai,
  // tampilkan error agar pengguna bisa coba lagi.
  useEffect(() => {
    if (status !== 'verifying') return;
    const timeout = setTimeout(() => {
      setStatus('error');
      setMessage(
        'Verifikasi memakan waktu terlalu lama. Periksa koneksi internet Anda lalu coba lagi.',
      );
    }, 30000);
    return () => clearTimeout(timeout);
  }, [status]);

  const handleRetry = () => {
    setRetryCount((c) => c + 1);
  };

  const handleGoToLogin = () => {
    router.replace('/login');
  };

  return (
    <VerifyEmailSection
      state={{ status, message }}
      service={{ onRetry: handleRetry, onGoToLogin: handleGoToLogin }}
    />
  );
}
