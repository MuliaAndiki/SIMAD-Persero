import {
  Archive,
  Award,
  BarChart3,
  BookOpen,
  BriefcaseBusiness,
  Building2,
  CalendarClock,
  ClipboardCheck,
  Clock,
  FileText,
  GraduationCap,
  History,
  Home,
  IdCard,
  LayoutTemplate,
  type LucideIcon,
  MapPin,
  Radio,
  ScrollText,
  SlidersHorizontal,
  User,
  UserCheck,
  UserCog,
  Users,
  Wrench,
} from "lucide-react";
import type React from "react";

import type { DashboardRole } from "@/types/api/dashboard.types";

interface AppConfig {
  name: string;
  description: string;
  logo: string;
  metadata: {
    title: string;
    description: string;
    keywords: string[];
    author: string;
    image: string;
  };
  social_media: {
    twitter: {
      url: string;
      icon: string;
    };
    instagram: {
      url: string;
      icon: string;
    };
    linkedin: {
      url: string;
      icon: string;
    };
    youtube: {
      url: string;
      icon: string;
    };
    tiktok: {
      url: string;
      icon: string;
    };
  };
}

export type PropsParams = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
  id: Promise<string>;
};

export const appConfig: AppConfig = {
  name: "SIMAD",
  description: "Sistem Informasi Manajemen Magang & Absensi Digital.",
  logo: "/images/logo.png",
  metadata: {
    title: "SIMAD | Sistem Absensi Magang Digital",
    description:
      "Sistem Informasi Manajemen Magang & Absensi Digital untuk perusahaan dan institusi.",
    keywords: ["SIMAD", "Magang", "Absensi", "Digital", "Sistem Informasi"],
    author: "SIMAD Team",
    image: "/images/logo.png",
  },
  social_media: {
    twitter: {
      url: "https://twitter.com/app",
      icon: "hugeicons:new-twitter-rectangle",
    },
    instagram: {
      url: "https://instagram.com/app",
      icon: "basil:instagram-outline",
    },
    linkedin: {
      url: "https://linkedin.com/app",
      icon: "tabler:brand-linkedin",
    },
    youtube: {
      url: "https://youtube.com/app",
      icon: "mingcute:youtube-line",
    },
    tiktok: {
      url: "https://tiktok.com/app",
      icon: "hugeicons:tiktok",
    },
  },
};

interface NavigationMenuConfig {
  items: {
    title: string;
    href: string;
    icon?: React.ReactNode;
    description?: string;
    children?: NavigationMenuConfig["items"];
  }[];
}

export const navigationMenuConfig: NavigationMenuConfig = {
  items: [
    {
      title: "Program",
      href: "#program",
      description: "Keunggulan magang di PLN.",
    },
    {
      title: "Kehidupan di PLN",
      href: "#culture",
      description: "Budaya kerja dan fasilitas.",
    },
    {
      title: "Penempatan",
      href: "#divisions",
      description: "Berbagai bidang divisi yang tersedia.",
    },
  ],
};

export interface SidebarSubMenuItem {
  name: string;
  url: string;
  icon?: LucideIcon;
  requiresInternship?: boolean;
}

export interface SidebarMenuItem {
  name: string;
  /** Label singkat khusus mobile BottomNav (<=10 karakter agar tidak terpotong ellipsis). */
  mobileLabel?: string;
  url: string;
  icon: LucideIcon;
  subMenu?: SidebarSubMenuItem[];
  /**
   * Menu hanya ditampilkan jika intern sudah memiliki catatan magang
   * (`internship` tidak null pada GET /dashboard/intern).
   */
  requiresInternship?: boolean;
  /**
   * Menu terkunci selama status magang masih PENDING (menunggu tanggal masuk).
   * Otomatis terbuka begitu tanggal masuk tiba dan status menjadi ACTIVE.
   */
  requiresStartedInternship?: boolean;
  /**
   * Menu terkunci sampai intern melengkapi Profil Magang & minimal 1 Keterampilan.
   */
  requiresProfileComplete?: boolean;
  /**
   * Menampilkan badge progres prasyarat (0/2 atau 1/2) saat belum lengkap.
   */
  showOnboardingProgress?: boolean;
  /**
   * Sembunyikan menu ketika akun alumni sudah memasuki mode Archive (Baca-Saja).
   */
  hideWhenArchived?: boolean;
}

export const SIDEBAR_MENU: SidebarMenuItem[] = [
  { name: "Beranda", url: "/intern/dashboard", icon: Home },
  {
    name: "Profil Magang",
    mobileLabel: "Profil",
    url: "/intern/profile/intern",
    icon: GraduationCap,
    showOnboardingProgress: true,
    hideWhenArchived: true,
  },
  {
    name: "Pengajuan",
    url: "/intern/application",
    icon: FileText,
    requiresProfileComplete: true,
    hideWhenArchived: true,
  },
  {
    name: "Orientasi",
    url: "/intern/onboarding",
    icon: ClipboardCheck,
    requiresInternship: true,
    hideWhenArchived: true,
  },
  {
    name: "ID Card",
    url: "/intern/id-card",
    icon: IdCard,
    hideWhenArchived: true,
  },
  {
    name: "Absensi",
    url: "/intern/attendance",
    icon: Clock,
    requiresInternship: true,
    requiresStartedInternship: true,
    hideWhenArchived: true,
  },
  {
    name: "Riwayat",
    url: "/intern/history",
    icon: History,
    requiresInternship: true,
    requiresStartedInternship: true,
    hideWhenArchived: true,
  },
  {
    name: "Sertifikat",
    url: "/intern/certificate",
    icon: Award,
    requiresInternship: true,
  },
  {
    name: "Panduan",
    url: "/intern/guide",
    icon: BookOpen,
  },
];

/** Menu sidebar khusus HR_ADMIN dengan struktur terkelompok (grouped/dropdown). */
export const SIDEBAR_MENU_HR_ADMIN: SidebarMenuItem[] = [
  { name: "Beranda", url: "/hr_admin/dashboard", icon: Home },
  {
    name: "Operasional",
    mobileLabel: "Operasi",
    url: "/hr_admin/applications",
    icon: BriefcaseBusiness,
    subMenu: [
      {
        name: "Pengajuan",
        url: "/hr_admin/applications",
        icon: FileText,
      },
      {
        name: "Magang",
        url: "/hr_admin/internships",
        icon: BriefcaseBusiness,
      },
      {
        name: "Kuota Magang",
        url: "/hr_admin/quotas",
        icon: Users,
      },
      {
        name: "Persetujuan Sertifikat",
        url: "/hr_admin/certificates/approvals",
        icon: Award,
      },
    ],
  },
  {
    name: "Organisasi",
    url: "/hr_admin/departments",
    icon: Building2,
    subMenu: [
      {
        name: "Departemen",
        url: "/hr_admin/departments",
        icon: Building2,
      },
      {
        name: "Kantor",
        url: "/hr_admin/offices",
        icon: MapPin,
      },
      {
        name: "Mentor",
        url: "/hr_admin/supervisors",
        icon: UserCheck,
      },
      {
        name: "Resepsionis",
        url: "/hr_admin/receptionists",
        icon: UserCog,
      },
    ],
  },
  {
    name: "Monitoring",
    url: "/hr_admin/reports",
    icon: BarChart3,
    subMenu: [
      {
        name: "Laporan",
        url: "/hr_admin/reports",
        icon: BarChart3,
      },
      {
        name: "Arsip Alumni",
        url: "/hr_admin/archives",
        icon: Archive,
      },
      {
        name: "Penilaian Magang",
        url: "/hr_admin/evaluations",
        icon: ClipboardCheck,
      },
      {
        name: "Log Audit",
        url: "/hr_admin/audit-logs",
        icon: ScrollText,
      },
    ],
  },
  {
    name: "Konfigurasi",
    mobileLabel: "Setelan",
    url: "/hr_admin/skills",
    icon: SlidersHorizontal,
    subMenu: [
      {
        name: "Keterampilan",
        url: "/hr_admin/skills",
        icon: Wrench,
      },
      {
        name: "Universitas",
        url: "/hr_admin/universities",
        icon: GraduationCap,
      },
      {
        name: "Sertifikat",
        url: "/hr_admin/certificate-setting",
        icon: Award,
      },
      {
        name: "ID Card",
        url: "/hr_admin/id-card-setting",
        icon: IdCard,
      },
      {
        name: "Perangkat & Kartu RFID",
        url: "/hr_admin/iot",
        icon: Radio,
      },
      {
        name: "Panduan",
        url: "/hr_admin/guides",
        icon: BookOpen,
      },
    ],
  },
];

/** Menu sidebar khusus SUPERVISOR. */
export const SIDEBAR_MENU_SUPERVISOR: SidebarMenuItem[] = [
  { name: "Beranda", url: "/supervisor/dashboard", icon: Home, subMenu: [] },
  {
    name: "Magang Bimbingan",
    mobileLabel: "Peserta",
    url: "/supervisor/interns",
    icon: Users,
    subMenu: [],
  },
  {
    name: "Absensi",
    url: "/supervisor/attendance",
    icon: Clock,
    subMenu: [],
  },
  {
    name: "Koreksi Absensi",
    mobileLabel: "Koreksi",
    url: "/supervisor/attendance-corrections",
    icon: CalendarClock,
    subMenu: [],
  },
  {
    name: "Penilaian Magang",
    mobileLabel: "Penilaian",
    url: "/supervisor/evaluations",
    icon: ClipboardCheck,
    subMenu: [],
  },
];

/** Menu sidebar khusus RECEPTIONIST. */
export const SIDEBAR_MENU_RECEPTIONIST: SidebarMenuItem[] = [
  { name: "Beranda", url: "/receptionist/dashboard", icon: Home, subMenu: [] },
  {
    name: "Cek Ketersediaan Slot",
    mobileLabel: "Cek Slot",
    url: "/receptionist/availability",
    icon: Building2,
    subMenu: [],
  },
  {
    name: "Pengajuan",
    url: "/receptionist/applications",
    icon: FileText,
    subMenu: [],
  },
  {
    name: "Magang Aktif",
    mobileLabel: "Peserta",
    url: "/receptionist/interns",
    icon: Users,
    subMenu: [],
  },
  {
    name: "Kartu & Alat RFID",
    mobileLabel: "RFID",
    url: "/receptionist/iot",
    icon: Radio,
    subMenu: [],
  },
];

/** Peta menu sidebar per role — dipakai AppSidebar (single source of truth). */
export const ROLE_SIDEBAR_MENU: Record<DashboardRole, SidebarMenuItem[]> = {
  INTERN: SIDEBAR_MENU,
  HR_ADMIN: SIDEBAR_MENU_HR_ADMIN,
  SUPERVISOR: SIDEBAR_MENU_SUPERVISOR,
  RECEPTIONIST: SIDEBAR_MENU_RECEPTIONIST,
};

/** Label role untuk UI (header dashboard, badge, dll). */
export const DASHBOARD_ROLE_LABELS: Record<DashboardRole, string> = {
  INTERN: "Peserta Magang",
  HR_ADMIN: "Admin HR",
  SUPERVISOR: "Mentor",
  RECEPTIONIST: "Resepsionis",
};

/**
 * Path dashboard per role — single source of truth.
 *
 * Setiap role punya folder rutenya sendiri di `(private)/<role>/dashboard`
 * sehingga halaman khusus role (mis. hanya ada di intern, tidak di HR)
 * cukup dibuat di dalam folder role tersebut (scalable).
 */
export const ROLE_DASHBOARD_PATH: Record<DashboardRole, string> = {
  INTERN: "/intern/dashboard",
  HR_ADMIN: "/hr_admin/dashboard",
  SUPERVISOR: "/supervisor/dashboard",
  RECEPTIONIST: "/receptionist/dashboard",
};

/**
 * Petakan nilai role akun ke path dashboard-nya.
 *
 * Dipakai oleh `useLogin` (redirect setelah login) dan halaman `/dashboard`
 * (dispatcher berbasis role). Nilai role mengikuti `AuthSessionResponse.user.role`
 * / `SafeAuthUser.role` (string). Fallback `/dashboard` agar dispatcher tidak loop.
 */
export function getRoleDashboardPath(role?: string | null): string {
  const normalizedRole = role?.toUpperCase() as DashboardRole | undefined;
  switch (normalizedRole) {
    case "INTERN":
    case "HR_ADMIN":
    case "SUPERVISOR":
    case "RECEPTIONIST":
      return ROLE_DASHBOARD_PATH[normalizedRole];
    case "HR" as any:
      return ROLE_DASHBOARD_PATH.HR_ADMIN;
    default:
      return "/dashboard";
  }
}

/**
 * Cek apakah pathname sedang berada di area menu tertentu.
 *
 * Menu `Beranda` (/dashboard) dianggap aktif juga saat berada di
 * /intern/dashboard, /hr_admin/dashboard, atau /supervisor/dashboard.
 */
export function isMenuActive(menuUrl: string, pathname: string): boolean {
  const isDashboardPath = (url: string) =>
    url === "/dashboard" || url.endsWith("/dashboard");

  // Menu Beranda aktif saat berada di area dashboard role manapun.
  if (isDashboardPath(menuUrl)) {
    return (
      pathname === menuUrl ||
      pathname.startsWith(`${menuUrl}/`) ||
      (menuUrl === "/intern/dashboard" && pathname === "/dashboard")
    );
  }
  return pathname === menuUrl || pathname.startsWith(`${menuUrl}/`);
}

/**
 * Cek apakah item menu utama (atau salah satu subMenu di dalamnya) sedang aktif.
 */
export function isItemActive(item: SidebarMenuItem, pathname: string): boolean {
  if (item.url && isMenuActive(item.url, pathname)) {
    if (!item.subMenu || item.subMenu.length === 0) {
      return true;
    }
  }
  if (item.subMenu && item.subMenu.length > 0) {
    return item.subMenu.some((sub) => isMenuActive(sub.url, pathname));
  }
  return false;
}
