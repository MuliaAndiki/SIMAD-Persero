'use client';

import { Button } from '@/components/atoms/button';
import { MotionConfig, motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, Home, Zap } from 'lucide-react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';

export const NotFound = () => {
  const router = useRouter();
  const shouldReduceMotion = useReducedMotion();

  return (
    <MotionConfig reducedMotion="user">
      <main className="relative flex min-h-[100dvh] flex-col items-center justify-center overflow-hidden bg-background p-4 sm:p-6 md:p-8">
        {/* Background ambient lighting and grid */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden select-none">
          <div className="absolute inset-0 bg-gradient-to-b from-[#00A2E9]/5 via-transparent to-[#FDB913]/5" />

          {/* Abstract gradient orbs — dinonaktifkan saat prefers-reduced-motion */}
          <motion.div
            className="pointer-events-none absolute -top-32 -left-32 size-96 rounded-full bg-[#00A2E9]/10 blur-3xl"
            animate={
              shouldReduceMotion ? undefined : { scale: [1, 1.15, 1], opacity: [0.5, 0.8, 0.5] }
            }
            transition={
              shouldReduceMotion
                ? undefined
                : { duration: 7, repeat: Number.POSITIVE_INFINITY, ease: 'easeInOut' }
            }
          />
          <motion.div
            className="pointer-events-none absolute -right-32 -bottom-32 size-96 rounded-full bg-[#FDB913]/10 blur-3xl"
            animate={
              shouldReduceMotion ? undefined : { scale: [1, 1.2, 1], opacity: [0.4, 0.7, 0.4] }
            }
            transition={
              shouldReduceMotion
                ? undefined
                : { duration: 9, repeat: Number.POSITIVE_INFINITY, ease: 'easeInOut', delay: 1 }
            }
          />

          {/* Subtle grid pattern */}
          <svg
            aria-hidden="true"
            className="absolute inset-0 h-full w-full opacity-[0.03] dark:opacity-[0.05]"
            xmlns="http://www.w3.org/2000/svg"
          >
            <title>Grid Pattern</title>
            <defs>
              <pattern id="not-found-grid" width="48" height="48" patternUnits="userSpaceOnUse">
                <path d="M 48 0 L 0 0 0 48" fill="none" stroke="currentColor" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#not-found-grid)" />
          </svg>
        </div>

        <div className="relative z-10 flex w-full max-w-2xl flex-col items-center text-center">
          {/* Brand Header */}
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="mb-6 flex items-center gap-2 rounded-full border border-border/70 bg-background/80 px-3.5 py-1.5 shadow-xs backdrop-blur-md sm:mb-8"
          >
            <div className="flex size-6 items-center justify-center rounded-full bg-[#006B9E]/10 text-[#006B9E] dark:bg-[#38BDF8]/15 dark:text-[#38BDF8]">
              <Zap className="size-3.5 fill-current" />
            </div>
            <span className="text-xs font-semibold tracking-wide text-foreground">
              PLN SIMAD - Sistem Informasi Magang
            </span>
          </motion.div>

          {/* 404 Illustration Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="relative mb-6"
          >
            <div className="relative flex size-52 items-center justify-center overflow-hidden rounded-3xl border border-border/60 bg-gradient-to-b from-card/80 to-card/40 p-4 shadow-2xl backdrop-blur-xl sm:size-64 md:size-72">
              <Image
                alt="Halaman Tidak Ditemukan - SIMAD PLN"
                src="/illustrations/404.png"
                className="object-contain drop-shadow-md"
                width={280}
                height={280}
                priority
              />
            </div>
            {/* Decorative badge dengan rasio kontras AA >= 4.5:1 */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4, duration: 0.5 }}
              className="absolute -right-2 -bottom-3 flex items-center gap-1.5 rounded-full bg-[#006B9E] px-3 py-1 text-[11px] font-bold text-white shadow-lg sm:right-2"
            >
              <span>Kode 404</span>
            </motion.div>
          </motion.div>

          {/* Copy / Message */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.5 }}
            className="mb-8 space-y-3"
          >
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-4xl">
              Halaman Tidak Ditemukan
            </h1>
            <p className="mx-auto max-w-md text-sm leading-relaxed text-muted-foreground sm:text-base">
              Maaf, halaman yang Anda tuju tidak tersedia, telah dipindahkan, atau tautan yang
              dimasukkan kurang tepat.
            </p>
          </motion.div>

          {/* Action Buttons */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.5 }}
            className="flex w-full flex-col items-center gap-3 sm:w-auto sm:flex-row"
          >
            <Button
              size="lg"
              className="min-h-11 w-full gap-2 rounded-xl bg-[#006B9E] px-6 text-white shadow-md shadow-[#006B9E]/20 hover:bg-[#005882] active:bg-[#004A6E] sm:w-auto"
              onClick={() => router.push('/')}
            >
              <Home className="size-4" />
              <span>Kembali ke Beranda</span>
            </Button>

            <Button
              variant="outline"
              size="lg"
              className="min-h-11 w-full gap-2 rounded-xl border-border/80 px-6 hover:bg-muted/60 sm:w-auto"
              onClick={() => router.back()}
            >
              <ArrowLeft className="size-4" />
              <span>Halaman Sebelumnya</span>
            </Button>
          </motion.div>

          {/* Footer Support Info */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.6, duration: 0.5 }}
            className="mt-10 text-xs text-muted-foreground sm:mt-12"
          >
            Butuh bantuan? Silakan hubungi tim administrator SIMAD PLN.
          </motion.div>
        </div>
      </main>
    </MotionConfig>
  );
};

export default NotFound;
