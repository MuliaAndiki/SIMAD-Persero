"use client";

import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button";
import { Card, CardContent } from "@/components/atoms/card";
import { diffDaysFromToday } from "@/utils/date-utils";
import { formatDate } from "@/utils/string.format";
import {
  Briefcase,
  CalendarClock,
  ClipboardCheck,
  Home,
  Lock,
  MapPin,
} from "lucide-react";
import Link from "next/link";

export interface PendingAttendanceNoticeCardProps {
  section: "attendance" | "history";
  startDate?: string | null;
  endDate?: string | null;
  officeName?: string | null;
  departmentName?: string | null;
}

export function PendingAttendanceNoticeCard({
  section,
  startDate,
  endDate,
  officeName,
  departmentName,
}: PendingAttendanceNoticeCardProps) {
  const title =
    section === "attendance"
      ? "Absensi Belum Dapat Diakses"
      : "Riwayat Absensi Belum Dapat Diakses";

  const startLabel = startDate ? formatDate(startDate) : null;
  const endLabel = endDate ? formatDate(endDate) : null;
  const daysRemaining = startDate ? diffDaysFromToday(startDate) : null;

  const countdownLabel =
    daysRemaining === null
      ? null
      : daysRemaining <= 0
        ? "Segera aktif hari ini"
        : daysRemaining === 1
          ? "Besok (1 hari lagi)"
          : `${daysRemaining} hari lagi`;

  return (
    <section className="mx-auto flex w-full max-w-2xl flex-col gap-6 py-4">
      <Card className="border-amber-500/30 bg-card shadow-sm">
        <CardContent className="flex flex-col items-center gap-5 p-6 text-center sm:p-8">
          <div className="relative flex size-14 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
            <CalendarClock className="size-7" />
            <span className="absolute -right-1.5 -bottom-1.5 flex size-6 items-center justify-center rounded-full border-2 border-background bg-amber-500 text-white">
              <Lock className="size-3" />
            </span>
          </div>

          <div className="flex flex-col items-center gap-2">
            <Badge
              variant="outline"
              className="border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400"
            >
              Status Magang: Menunggu
            </Badge>
            <h1 className="text-xl font-bold text-foreground sm:text-2xl">
              {title}
            </h1>
            <p className="max-w-lg text-sm leading-relaxed text-muted-foreground">
              Status magang Anda saat ini masih{" "}
              <strong className="text-foreground">PENDING</strong>. Akses
              absensi dan riwayat kehadiran akan{" "}
              <strong className="text-foreground">
                otomatis terbuka pada tanggal masuk yang telah ditentukan
              </strong>
              {startLabel ? (
                <>
                  , yaitu{" "}
                  <strong className="text-foreground">{startLabel}</strong>.
                </>
              ) : (
                "."
              )}
            </p>
          </div>

          <div className="grid w-full grid-cols-1 gap-3 rounded-xl border bg-muted/40 p-4 text-left text-xs sm:grid-cols-2">
            <div className="flex flex-col gap-0.5">
              <span className="text-muted-foreground">
                Tanggal Masuk Otomatis Aktif
              </span>
              <span className="text-sm font-semibold text-foreground">
                {startLabel ?? "Menunggu jadwal"}
              </span>
              {countdownLabel && (
                <span className="font-medium text-amber-700 dark:text-amber-400">
                  {countdownLabel}
                </span>
              )}
            </div>

            <div className="flex flex-col gap-0.5">
              <span className="text-muted-foreground">Periode Magang</span>
              <span className="text-sm font-medium text-foreground">
                {startLabel && endLabel ? `${startLabel} – ${endLabel}` : "-"}
              </span>
            </div>

            {officeName && (
              <div className="flex items-start gap-1.5 text-muted-foreground">
                <MapPin className="mt-0.5 size-3.5 shrink-0 text-primary" />
                <span>
                  <strong className="text-foreground">Kantor:</strong>{" "}
                  {officeName}
                </span>
              </div>
            )}

            {departmentName && (
              <div className="flex items-start gap-1.5 text-muted-foreground">
                <Briefcase className="mt-0.5 size-3.5 shrink-0 text-primary" />
                <span>
                  <strong className="text-foreground">Departemen:</strong>{" "}
                  {departmentName}
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <Button asChild variant="outline" size="sm">
              <Link href="/intern/dashboard">
                <Home className="size-4" />
                Kembali ke Beranda
              </Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/intern/onboarding">
                <ClipboardCheck className="size-4" />
                Lihat Orientasi
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
