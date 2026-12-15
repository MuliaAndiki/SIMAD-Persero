import { Badge } from '@/components/atoms/badge';
import { StatCard } from '@/components/organisms/dashboard/StatCard';
import type { HrDashboardResponse } from '@/types/api/dashboard.types';
import { Archive, Award, Briefcase, CalendarCheck, FileClock, Users } from 'lucide-react';
import Link from 'next/link';

/**
 * HrOverview — ringkasan dashboard HR (GET /dashboard/hr).
 * High-Density Executive KPI Ribbon.
 */
export function HrOverview({ data }: { data: HrDashboardResponse }) {
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:gap-3 @3xl/main:grid-cols-3 @wide/main:grid-cols-6">
      <StatCard
        icon={FileClock}
        label="Pengajuan Menunggu"
        value={data.pendingApplications}
        description="Perlu ditinjau"
        tone={data.pendingApplications > 0 ? 'warning' : 'muted'}
        badge={
          data.pendingApplications > 0 ? (
            <Badge
              variant="outline"
              className="border-amber-600/30 bg-amber-500/15 px-1.5 py-0 text-[11px] sm:text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300"
            >
              <span className="sm:hidden">Tinjau</span>
              <span className="hidden sm:inline">Perlu Review</span>
            </Badge>
          ) : undefined
        }
      />
      <StatCard
        icon={Briefcase}
        label="Magang Aktif"
        value={data.activeInternships}
        description="Peserta aktif berjalan"
        tone="primary"
      />
      <StatCard
        icon={CalendarCheck}
        label="Absensi Hari Ini"
        value={data.attendanceToday}
        description="Total presensi masuk"
        tone="success"
      />
      <StatCard
        icon={Award}
        label="Sertifikat Terbit"
        value={data.certificatesGenerated}
        description="Telah diverifikasi"
        tone="info"
      />
      <StatCard
        icon={Users}
        label="Total Mentor"
        value={data.totalSupervisors}
        description="Pembimbing terdaftar"
        tone="muted"
      />
      <Link
        href="/hr_admin/archives"
        className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <StatCard
          icon={Archive}
          label="Arsip Alumni"
          value={data.archivedInternships ?? 0}
          description={`${data.uniqueAlumniInstitutions ?? 0} kampus/sekolah`}
          tone="info"
        />
      </Link>
    </div>
  );
}
