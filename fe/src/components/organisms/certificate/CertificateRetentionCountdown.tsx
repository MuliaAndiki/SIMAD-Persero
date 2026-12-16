"use client";

import {
  CERTIFICATE_RETENTION_DAYS,
  formatRetentionDateId,
  getCertificateRetentionState,
} from "@/utils/certificate-retention";
import { Clock, Lock, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";

export interface CertificateRetentionCountdownProps {
  hasActiveFile?: boolean;
  fileExpiresAt?: string | null;
  fileDeletedAt?: string | null;
  generatedAt?: string | null;
  variant?: "banner" | "compact";
  className?: string;
}

export function CertificateRetentionCountdown({
  hasActiveFile,
  fileExpiresAt,
  fileDeletedAt,
  generatedAt,
  variant = "banner",
  className = "",
}: CertificateRetentionCountdownProps) {
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    const updateNow = () => setNowMs(Date.now());
    updateNow();

    const initialState = getCertificateRetentionState({
      hasActiveFile,
      fileExpiresAt,
      fileDeletedAt,
      generatedAt,
      nowMs: Date.now(),
    });
    if (initialState.isLocked) {
      return;
    }

    const tickMs = initialState.days < 1 ? 1_000 : 60_000;
    const timer = window.setInterval(updateNow, tickMs);
    return () => window.clearInterval(timer);
  }, [hasActiveFile, fileExpiresAt, fileDeletedAt, generatedAt]);

  if (nowMs === null) {
    const parsedExpiry = fileExpiresAt ? new Date(fileExpiresAt) : null;
    const validExpiry =
      parsedExpiry && !Number.isNaN(parsedExpiry.getTime())
        ? parsedExpiry
        : null;
    if (variant === "compact") {
      return (
        <span
          className={`inline-flex max-w-full items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-left text-xs font-medium whitespace-normal text-slate-600 ${className}`}
        >
          <Clock className="h-3 w-3 shrink-0" />
          <span className="min-w-0 break-words">Memuat retensi...</span>
        </span>
      );
    }
    return (
      <div
        className={`rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600 ${className}`}
      >
        Memuat status penyimpanan PDF R2 ({CERTIFICATE_RETENTION_DAYS} hari
        {validExpiry ? `, batas ${formatRetentionDateId(validExpiry)}` : ""})...
      </div>
    );
  }

  const retention = getCertificateRetentionState({
    hasActiveFile,
    fileExpiresAt,
    fileDeletedAt,
    generatedAt,
    nowMs,
  });

  if (variant === "compact") {
    const badgeStyles =
      retention.tone === "expired"
        ? "border-rose-200 bg-rose-50 text-rose-700"
        : retention.tone === "warning"
          ? "border-amber-200 bg-amber-50 text-amber-800"
          : "border-emerald-200 bg-emerald-50 text-emerald-700";

    return (
      <span
        className={`inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-left text-xs font-semibold whitespace-normal ${badgeStyles} ${className}`}
        title={
          retention.expiresAt
            ? `Batas simpan PDF R2: ${retention.expiryDateText} WIB`
            : retention.countdownText
        }
      >
        {retention.isLocked ? (
          <Lock className="h-3 w-3 shrink-0" />
        ) : (
          <Clock className="h-3 w-3 shrink-0" />
        )}
        <span className="min-w-0 break-words">
          {retention.statusBadgeLabel}
        </span>
      </span>
    );
  }

  const containerStyle =
    retention.tone === "expired"
      ? "border-rose-200 bg-rose-50/70 text-rose-900"
      : retention.tone === "warning"
        ? "border-amber-200 bg-amber-50/80 text-amber-900"
        : "border-sky-200 bg-sky-50/60 text-slate-900";

  const barColor =
    retention.tone === "expired"
      ? "bg-rose-500"
      : retention.tone === "warning"
        ? "bg-amber-500"
        : "bg-[#0ba1b9]";

  const iconStyle =
    retention.tone === "expired"
      ? "bg-rose-100 text-rose-700"
      : retention.tone === "warning"
        ? "bg-amber-100 text-amber-700"
        : "bg-sky-100 text-[#0ba1b9]";

  return (
    <div
      className={`min-w-0 rounded-xl border p-4 ${containerStyle} ${className}`}
    >
      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${iconStyle}`}
          >
            {retention.isLocked ? (
              <Lock className="h-4 w-4" />
            ) : (
              <Clock className="h-4 w-4" />
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-0.5">
            <p className="text-xs font-semibold uppercase tracking-wide opacity-80">
              {retention.isLocked
                ? "File PDF Dihapus dari Penyimpanan R2"
                : "Countdown Retensi Penyimpanan R2 (15 Hari)"}
            </p>
            <p className="text-sm font-bold break-words">
              {retention.countdownText}
            </p>
            {retention.expiresAt && (
              <p className="text-xs break-words opacity-80">
                {retention.isLocked
                  ? "Batas simpan berakhir pada: "
                  : "Batas unduh hingga: "}
                <span className="font-medium">
                  {retention.expiryDateText} WIB
                </span>
              </p>
            )}
          </div>
        </div>
        <div className="inline-flex max-w-full items-center gap-1.5 self-start rounded-lg bg-primary px-2.5 py-1.5 text-xs font-medium whitespace-normal text-background ring-1 sm:shrink-0 sm:self-center">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
          <span>Verifikasi QR Aktif Permanen</span>
        </div>
      </div>

      {!retention.isLocked && retention.expiresAt && (
        <div className="mt-3 space-y-1">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-primary">
            <div
              className={`h-full rounded-full transition-all duration-500 ${barColor}`}
              style={{ width: `${retention.progressPercent}%` }}
            />
          </div>
          <p className="text-[11px] opacity-75">
            Segera unduh dan simpan salinan PDF sebelum masa simpan{" "}
            {CERTIFICATE_RETENTION_DAYS} hari berakhir. Setelah dihapus, hanya
            Admin HR yang dapat menerbitkan ulang PDF.
          </p>
        </div>
      )}

      {retention.isLocked && (
        <p className="mt-2.5 text-xs opacity-85">
          Untuk menjaga kapasitas Cloudflare R2, file PDF otomatis terhapus
          setelah {CERTIFICATE_RETENTION_DAYS} hari. Kode QR dan verifikasi
          keaslian sertifikat tetap valid selamanya; hubungi Admin HR jika perlu
          penerbitan ulang file PDF.
        </p>
      )}
    </div>
  );
}
