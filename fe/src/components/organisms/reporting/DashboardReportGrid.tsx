'use client';

import { Card } from '@/components/atoms/card';
import { StatCard } from '@/components/organisms/dashboard/StatCard';
import { ReportError } from '@/components/organisms/reporting/ReportError';
import type { DashboardReportData } from '@/types/api/reporting.types';
import {
  Award,
  Building2,
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  FileCheck2,
  FileClock,
  GraduationCap,
  MapPin,
  ShieldCheck,
  Timer,
  UserCheck,
  Users,
} from 'lucide-react';

export interface DashboardReportGridProps {
  data: DashboardReportData | null;
  isPending: boolean;
  isError: boolean;
  errorMessage?: string;
  onRetry: () => void;
}

/**
 * DashboardReportGrid — High-Density Categorized KPI Matrix (tab Ringkasan Laporan).
 */
export function DashboardReportGrid({
  data,
  isPending,
  isError,
  errorMessage,
  onRetry,
}: DashboardReportGridProps) {
  if (isPending) {
    return (
      <div className="grid grid-cols-1 @xl/main:grid-cols-2 gap-4">
        <Card className="h-44 animate-pulse bg-muted/40" />
        <Card className="h-44 animate-pulse bg-muted/40" />
        <Card className="h-44 animate-pulse bg-muted/40" />
        <Card className="h-44 animate-pulse bg-muted/40" />
      </div>
    );
  }
  if (isError) return <ReportError message={errorMessage} onRetry={onRetry} />;

  if (!data) return null;

  return (
    <div className="flex flex-col gap-3.5 sm:gap-5">
      {/* 1. Organisasi & Entitas */}
      <Card className="gap-2.5 p-3 sm:gap-3 sm:p-4">
        <div className="flex items-center gap-2">
          <Building2 className="size-4 text-primary" />
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Struktur Organisasi & Entitas
          </h3>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:gap-3 @xl/main:grid-cols-3">
          <StatCard
            icon={Building2}
            label="Bidang / Departemen"
            value={data.totalDepartments}
            description="Divisi aktif"
            tone="muted"
          />
          <StatCard
            icon={MapPin}
            label="Lokasi Kantor Unit"
            value={data.totalOffices}
            description="Unit cabang PLN"
            tone="muted"
          />
          <StatCard
            icon={Users}
            label="Total Peserta Terdaftar"
            value={data.totalInterns}
            description="Akun magang"
            tone="primary"
            className="col-span-2 @xl/main:col-span-1"
          />
        </div>
      </Card>

      {/* 2. Pengajuan & Seleksi Berkas */}
      <Card className="gap-2.5 p-3 sm:gap-3 sm:p-4">
        <div className="flex items-center gap-2">
          <FileClock className="size-4 text-primary" />
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Alur Pengajuan & Seleksi
          </h3>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:gap-3 @xl/main:grid-cols-3">
          <StatCard
            icon={FileClock}
            label="Total Pengajuan"
            value={data.totalApplications}
            description="Seluruh periode"
            tone="muted"
          />
          <StatCard
            icon={CalendarClock}
            label="Pengajuan Menunggu"
            value={data.pendingApplications}
            description="Perlu tindakan HR"
            tone={data.pendingApplications > 0 ? 'warning' : 'muted'}
          />
          <StatCard
            icon={CheckCircle2}
            label="Pengajuan Disetujui"
            value={data.approvedApplications}
            description="Lolos seleksi berkas"
            tone="success"
            className="col-span-2 @xl/main:col-span-1"
          />
        </div>
      </Card>

      {/* 3. Program Magang & Mentor */}
      <Card className="gap-2.5 p-3 sm:gap-3 sm:p-4">
        <div className="flex items-center gap-2">
          <GraduationCap className="size-4 text-primary" />
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Pelaksanaan Magang & Pembimbing
          </h3>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:gap-3 @xl/main:grid-cols-3">
          <StatCard
            icon={Timer}
            label="Magang Aktif"
            value={data.activeInternships}
            description="Dalam masa aktif"
            tone="primary"
          />
          <StatCard
            icon={FileCheck2}
            label="Magang Selesai"
            value={data.completedInternships}
            description="Telah lulus program"
            tone="success"
          />
          <StatCard
            icon={UserCheck}
            label="Total Pembimbing"
            value={data.totalSupervisors}
            description="Mentor pembimbing"
            tone="muted"
          />
          <StatCard
            icon={FileCheck2}
            label="Arsip Alumni"
            value={data.archivedInternships ?? 0}
            description="Resume alumni tersimpan"
            tone="info"
          />
          <StatCard
            icon={UserCheck}
            label="Kampus / Sekolah Alumni"
            value={data.uniqueAlumniInstitutions ?? 0}
            description="Asal institusi lulusan"
            tone="muted"
            className="col-span-2 @xl/main:col-span-1"
          />
        </div>
      </Card>

      {/* 4. Operasional Presensi & Sertifikasi */}
      <Card className="gap-2.5 p-3 sm:gap-3 sm:p-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="size-4 text-primary" />
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Operasional Presensi & Sertifikat
          </h3>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:gap-3 @xl/main:grid-cols-3">
          <StatCard
            icon={CalendarCheck}
            label="Total Log Presensi"
            value={data.totalAttendance}
            description="Akumulasi log presensi"
            tone="info"
          />
          <StatCard
            icon={CalendarClock}
            label="Presensi Hari Ini"
            value={data.attendanceToday}
            description="Masuk hari ini"
            tone="success"
          />
          <StatCard
            icon={Award}
            label="Sertifikat Diterbitkan"
            value={data.certificatesGenerated}
            description="Resmi bertanda digital"
            tone="info"
            className="col-span-2 @xl/main:col-span-1"
          />
        </div>
      </Card>
    </div>
  );
}
