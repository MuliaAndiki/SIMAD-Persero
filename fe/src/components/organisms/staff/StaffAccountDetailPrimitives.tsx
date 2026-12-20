'use client';

import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/atoms/card';
import { StatusBadge } from '@/components/organisms/table/StatusBadge';
import type { AuditLogResponse } from '@/types/api/auditLog.types';
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Globe,
  History,
  Loader2,
  MailCheck,
  MailWarning,
  RotateCcw,
  Shield,
} from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

export function formatDateTimeId(value?: string | null): string {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

function getInitials(name?: string | null): string {
  if (!name) return 'ST';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

export interface StaffDetailHeaderProps {
  backHref: string;
  backLabel: string;
  roleTitle: string;
  fullName: string;
  email: string;
  isActive: boolean;
  emailVerified?: boolean;
  subtitleBadges?: ReactNode;
  actions?: ReactNode;
}

export function StaffDetailHeader({
  backHref,
  backLabel,
  roleTitle,
  fullName,
  email,
  isActive,
  emailVerified,
  subtitleBadges,
  actions,
}: StaffDetailHeaderProps) {
  return (
    <div className="flex flex-col gap-3 sm:gap-4">
      <div className="flex items-center justify-between gap-2">
        <Button
          variant="ghost"
          size="sm"
          asChild
          className="-ml-2 min-h-9 w-fit text-muted-foreground hover:text-foreground pointer-coarse:min-h-11"
        >
          <Link href={backHref}>
            <ArrowLeft className="mr-1.5 size-4 shrink-0" />
            <span>{backLabel}</span>
          </Link>
        </Button>
      </div>

      <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 shadow-xs sm:p-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-start gap-3.5 sm:items-center sm:gap-4">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-primary/25 bg-primary/12 text-base font-bold text-primary sm:size-14 sm:text-lg">
            {getInitials(fullName)}
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-primary">
                {roleTitle}
              </span>
              <StatusBadge active={isActive} />
              {emailVerified ? (
                <Badge
                  variant="outline"
                  className="gap-1 border-emerald-500/30 bg-emerald-500/12 text-xs text-emerald-700 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-300"
                >
                  <MailCheck className="size-3" />
                  Surel Terverifikasi
                </Badge>
              ) : (
                <Badge
                  variant="outline"
                  className="gap-1 border-amber-500/35 bg-amber-500/12 text-xs text-amber-700 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-300"
                >
                  <MailWarning className="size-3" />
                  Belum Verifikasi
                </Badge>
              )}
              {subtitleBadges}
            </div>
            <h1 className="text-xl font-bold tracking-tight text-foreground break-words sm:text-2xl">
              {fullName}
            </h1>
            <p className="text-xs text-muted-foreground break-all sm:text-sm">{email}</p>
          </div>
        </div>

        {actions ? (
          <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3 lg:border-t-0 lg:pt-0">
            {actions}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export interface StaffInfoItem {
  label: string;
  value: ReactNode;
  hint?: string;
}

export interface StaffAccountSecurityCardProps {
  title?: string;
  description?: string;
  roleLabel: string;
  isActive: boolean;
  emailVerified?: boolean;
  emailVerifiedAt?: string | null;
  createdAt?: string | null;
  lastLoginAt?: string | null;
  lastActiveAt?: string | null;
  extraItems?: StaffInfoItem[];
}

export function StaffAccountSecurityCard({
  title = 'Informasi Akun & Aktivitas Sesi',
  description = 'Status otorisasi, verifikasi surel, serta catatan waktu akses akun.',
  roleLabel,
  isActive,
  emailVerified,
  emailVerifiedAt,
  createdAt,
  lastLoginAt,
  lastActiveAt,
  extraItems = [],
}: StaffAccountSecurityCardProps) {
  const rows: StaffInfoItem[] = [
    { label: 'Peran Sistem', value: roleLabel },
    {
      label: 'Status Akun',
      value: isActive ? 'Aktif — dapat masuk ke aplikasi' : 'Nonaktif — akses masuk dibekukan',
    },
    {
      label: 'Verifikasi Surel',
      value: emailVerified ? 'Sudah Terverifikasi' : 'Menunggu Verifikasi',
      hint: emailVerifiedAt ? `Pada ${formatDateTimeId(emailVerifiedAt)}` : undefined,
    },
    { label: 'Terdaftar Sejak', value: formatDateTimeId(createdAt) },
    { label: 'Terakhir Login', value: formatDateTimeId(lastLoginAt) },
    { label: 'Aktivitas Terakhir', value: formatDateTimeId(lastActiveAt) },
    ...extraItems,
  ];

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Shield className="size-4 text-primary shrink-0" />
          <span>{title}</span>
        </CardTitle>
        <CardDescription className="text-xs sm:text-sm">{description}</CardDescription>
      </CardHeader>
      <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {rows.map((item) => (
          <div
            key={item.label}
            className="flex flex-col gap-0.5 rounded-lg border border-border/70 bg-muted/25 p-3"
          >
            <span className="text-xs font-medium text-muted-foreground">{item.label}</span>
            <div className="text-sm font-medium text-foreground break-words">{item.value}</div>
            {item.hint ? (
              <span className="text-[11px] text-muted-foreground">{item.hint}</span>
            ) : null}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

export interface StaffActivityLogPanelProps {
  title?: string;
  description?: string;
  logs: AuditLogResponse[];
  isPending: boolean;
  isError: boolean;
  errorMessage?: string;
  onRetry?: () => void;
}

export function StaffActivityLogPanel({
  title = 'Riwayat Aktivitas Akun (Log Audit)',
  description = 'Catatan perubahan dan aktivitas sistem yang terkait dengan pengguna ini.',
  logs,
  isPending,
  isError,
  errorMessage,
  onRetry,
}: StaffActivityLogPanelProps) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <History className="size-4 text-primary shrink-0" />
          <span>{title}</span>
        </CardTitle>
        <CardDescription className="text-xs sm:text-sm">{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {isPending ? (
          <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin text-primary" />
            <span>Memuat riwayat aktivitas...</span>
          </div>
        ) : isError ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-xs sm:text-sm text-destructive">
            <div className="flex items-center gap-2">
              <AlertCircle className="size-4 shrink-0" />
              <span>{errorMessage || 'Gagal memuat riwayat aktivitas akun.'}</span>
            </div>
            {onRetry ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={onRetry}
                className="min-h-8 bg-background text-foreground"
              >
                <RotateCcw className="mr-1.5 size-3.5" />
                Coba Lagi
              </Button>
            ) : null}
          </div>
        ) : logs.length === 0 ? (
          <div className="flex items-center gap-2.5 rounded-lg border border-dashed border-border bg-muted/20 p-5 text-sm text-muted-foreground">
            <CheckCircle2 className="size-4 shrink-0 text-muted-foreground/70" />
            <span>Belum ada catatan aktivitas sistem untuk akun ini.</span>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {logs.map((log) => (
              <div
                key={log.id}
                className="flex flex-col gap-1.5 rounded-lg border border-border/80 bg-muted/20 p-3 text-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline" className="font-mono text-[11px]">
                      {log.module}
                    </Badge>
                    <span className="font-semibold text-foreground break-words">{log.action}</span>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <Clock className="size-3 shrink-0" />
                    {formatDateTimeId(log.createdAt)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  {log.tableName ? (
                    <span className="inline-flex items-center gap-1">
                      <Activity className="size-3 shrink-0" />
                      Target: <span className="font-mono text-foreground">{log.tableName}</span>
                    </span>
                  ) : null}
                  {log.ipAddress ? (
                    <span className="inline-flex items-center gap-1">
                      <Globe className="size-3 shrink-0" />
                      IP: <span className="font-mono">{log.ipAddress}</span>
                    </span>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
