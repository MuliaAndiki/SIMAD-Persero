'use client';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/atoms/dropdown-menu';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/atoms/sheet';
import {
  ROLE_SIDEBAR_MENU,
  SIDEBAR_MENU,
  type SidebarMenuItem,
  isItemActive,
  isMenuActive,
} from '@/configs/app.config';
import { useAppNameSpace } from '@/hooks/useAppNameSpace';
import { useInternAccess } from '@/hooks/useInternAccess';
import { useApi } from '@/hooks/useService/useApi';
import { cn } from '@/utils/classname';
import { profileBasePath } from '@/utils/profile-path';
import { formatDate } from '@/utils/string.format';
import { LayoutGrid, Lock, User } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';

const MAX_PRIMARY_SLOTS = 4;
const INTERN_ACTIVE_PRIMARY_URLS = [
  '/intern/dashboard',
  '/intern/attendance',
  '/intern/history',
  '/intern/certificate',
];
const INTERN_PENDING_PRIMARY_URLS = [
  '/intern/dashboard',
  '/intern/id-card',
  '/intern/onboarding',
  '/intern/application',
];

function splitBottomNavItems(menus: SidebarMenuItem[], isInternshipPending: boolean) {
  if (menus.length <= 5) {
    return { primaryItems: menus, overflowItems: [] as SidebarMenuItem[] };
  }

  const priorityUrls = isInternshipPending
    ? INTERN_PENDING_PRIMARY_URLS
    : INTERN_ACTIVE_PRIMARY_URLS;

  const prioritized = priorityUrls
    .map((url) => menus.find((m) => m.url === url))
    .filter((m): m is SidebarMenuItem => Boolean(m));

  const fallback = menus.filter((m) => !prioritized.includes(m));
  const primaryItems = [...prioritized, ...fallback].slice(0, MAX_PRIMARY_SLOTS);
  const overflowItems = menus.filter((m) => !primaryItems.includes(m));

  return { primaryItems, overflowItems };
}

/**
 * Bottom navigation khusus mobile (<768px / md:hidden).
 *
 * Maksimal 5 slot seimbang dengan tinggi >=48px:
 * - <=5 menu (pra-magang, Supervisor, Receptionist, HR Admin): tampil langsung.
 * - >5 menu (Intern menunggu mulai): Beranda, ID Card, Orientasi, Pengajuan + "Lainnya".
 * - >5 menu (Intern magang aktif): 4 menu harian + tombol "Lainnya" (bottom sheet)
 *   yang menampung menu sisa beserta pintasan Profil Akun.
 */
export function BottomNav() {
  const pathname = usePathname();
  const api = useApi();
  const ns = useAppNameSpace();
  const [moreOpen, setMoreOpen] = useState(false);

  const {
    isIntern,
    isArchived,
    hasActiveInternship,
    isInternshipPending,
    internshipStartDate,
    hasInternProfile,
    needsInstitutionReselection,
    canApply,
    completedPrerequisites,
    isChecking,
    isProfileChecking,
  } = useInternAccess();

  const role = api.auth.query.me().data?.role?.toUpperCase();
  const roleMenus =
    (role === 'INTERN' || role === 'HR_ADMIN' || role === 'SUPERVISOR' || role === 'RECEPTIONIST'
      ? ROLE_SIDEBAR_MENU[role]
      : null) ?? SIDEBAR_MENU;

  const menus = roleMenus.filter(
    (item) =>
      (!item.requiresInternship || hasActiveInternship) && (!item.hideWhenArchived || !isArchived),
  );
  const { primaryItems, overflowItems } = splitBottomNavItems(
    menus,
    !isChecking && isInternshipPending,
  );
  const hasOverflow = overflowItems.length > 0;
  const isOverflowActive = overflowItems.some((item) => isItemActive(item, pathname));

  const getLockState = (item: SidebarMenuItem) => {
    const isProfileLocked = Boolean(
      item.requiresProfileComplete &&
        isIntern &&
        !isProfileChecking &&
        !canApply &&
        !hasActiveInternship,
    );
    const isPendingStartLocked = Boolean(
      item.requiresStartedInternship && isIntern && !isChecking && isInternshipPending,
    );
    const showProgressBadge = Boolean(
      item.showOnboardingProgress &&
        isIntern &&
        !isProfileChecking &&
        !canApply &&
        !hasActiveInternship,
    );
    return { isProfileLocked, isPendingStartLocked, showProgressBadge };
  };

  const handleLockedClick = (item: SidebarMenuItem, isProfileLocked: boolean) => {
    setMoreOpen(false);
    if (isProfileLocked) {
      const lockHint = needsInstitutionReselection
        ? 'Institusi pendidikan Anda sebelumnya dihapus. Pilih ulang SMK atau Universitas di Profil Magang.'
        : !hasInternProfile
          ? 'Lengkapi Profil Magang dan minimal 1 Keterampilan terlebih dahulu.'
          : 'Tambahkan minimal 1 Keterampilan di Profil Magang terlebih dahulu.';
      const targetUrl = hasInternProfile
        ? '/intern/profile/intern#skills'
        : '/intern/profile/intern';
      ns.alert.toast({
        title: needsInstitutionReselection ? 'Institusi Perlu Dipilih Ulang' : 'Pengajuan Terkunci',
        message: lockHint,
        icon: 'warning',
      });
      ns.router.push(targetUrl);
      return;
    }

    const startLabel = internshipStartDate ? formatDate(internshipStartDate) : null;
    const pendingHint = startLabel
      ? `Status magang Anda masih PENDING. Anda akan otomatis bisa mengakses ${item.name.toLowerCase()} mulai tanggal masuk ${startLabel}.`
      : `Status magang Anda masih PENDING. Anda akan otomatis bisa mengakses ${item.name.toLowerCase()} pada tanggal masuk yang telah ditentukan.`;
    ns.alert.toast({
      title: `${item.name} Belum Dibuka`,
      message: pendingHint,
      icon: 'info',
    });
  };

  const renderPrimarySlot = (item: SidebarMenuItem) => {
    const hasSubMenu = Boolean(item.subMenu && item.subMenu.length > 0);
    const isActive = isItemActive(item, pathname);
    const Icon = item.icon;
    const displayLabel = item.mobileLabel ?? item.name;
    const { isProfileLocked, isPendingStartLocked, showProgressBadge } = getLockState(item);

    const slotClass = cn(
      'flex min-h-12 w-full flex-col items-center justify-center gap-0.5 py-1.5 text-[10px] sm:text-[11px] font-medium transition-colors cursor-pointer outline-none',
      isProfileLocked || isPendingStartLocked
        ? 'text-muted-foreground/70 hover:text-muted-foreground'
        : isActive
          ? 'text-primary'
          : 'text-muted-foreground hover:text-foreground',
    );

    if (hasSubMenu && item.subMenu) {
      return (
        <li key={item.name} className="flex-1 min-w-0">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label={item.name}
                aria-current={isActive ? 'page' : undefined}
                className={slotClass}
              >
                <Icon className="size-5 shrink-0" strokeWidth={isActive ? 2.2 : 1.8} />
                <span className="w-full truncate px-0.5 text-center leading-tight">
                  {displayLabel}
                </span>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              side="top"
              align="center"
              sideOffset={10}
              className="w-52 p-1.5 shadow-xl border-border/80 rounded-xl bg-background/98 backdrop-blur-md"
            >
              <DropdownMenuLabel className="text-xs font-semibold text-muted-foreground px-2 py-1">
                {item.name}
              </DropdownMenuLabel>
              <DropdownMenuSeparator className="my-1" />
              {item.subMenu.map((subItem) => {
                const isSubActive = isMenuActive(subItem.url, pathname);
                const SubIcon = subItem.icon;
                return (
                  <DropdownMenuItem key={subItem.url} asChild>
                    <Link
                      href={subItem.url}
                      className={cn(
                        'flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors cursor-pointer',
                        isSubActive
                          ? 'bg-primary/10 text-primary font-semibold'
                          : 'text-foreground/85 hover:bg-accent hover:text-foreground',
                      )}
                    >
                      {SubIcon && <SubIcon className="size-4 shrink-0" />}
                      <span>{subItem.name}</span>
                    </Link>
                  </DropdownMenuItem>
                );
              })}
            </DropdownMenuContent>
          </DropdownMenu>
        </li>
      );
    }

    if (isProfileLocked || isPendingStartLocked) {
      return (
        <li key={item.name} className="flex-1 min-w-0">
          <button
            type="button"
            aria-label={item.name}
            onClick={() => handleLockedClick(item, isProfileLocked)}
            className={slotClass}
          >
            <span className="relative">
              <Icon className="size-5" strokeWidth={1.8} />
              <Lock className="absolute -right-1.5 -top-1 size-3 text-amber-600 dark:text-amber-400" />
            </span>
            <span className="w-full truncate px-0.5 text-center leading-tight">{displayLabel}</span>
          </button>
        </li>
      );
    }

    return (
      <li key={item.name} className="flex-1 min-w-0">
        <Link
          href={item.url}
          aria-label={item.name}
          aria-current={isActive ? 'page' : undefined}
          className={slotClass}
        >
          <span className="relative">
            <Icon className="size-5" strokeWidth={isActive ? 2.2 : 1.8} />
            {showProgressBadge && (
              <span className="absolute -right-2.5 -top-1.5 rounded-full bg-amber-700 px-1 text-[10px] font-bold leading-tight text-white">
                {completedPrerequisites}/2
              </span>
            )}
          </span>
          <span className="w-full truncate px-0.5 text-center leading-tight">{displayLabel}</span>
        </Link>
      </li>
    );
  };

  return (
    <nav
      aria-label="Navigasi bawah"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border/60 bg-background/95 backdrop-blur-md md:hidden"
    >
      <ul className="mx-auto flex max-w-lg items-stretch justify-around gap-1 px-1.5 pb-[env(safe-area-inset-bottom)]">
        {primaryItems.map(renderPrimarySlot)}

        {hasOverflow && (
          <li className="flex-1 min-w-0">
            <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
              <SheetTrigger asChild>
                <button
                  type="button"
                  aria-current={isOverflowActive ? 'page' : undefined}
                  className={cn(
                    'flex min-h-12 w-full flex-col items-center justify-center gap-0.5 py-1.5 text-[10px] sm:text-[11px] font-medium transition-colors cursor-pointer outline-none',
                    isOverflowActive
                      ? 'text-primary'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <LayoutGrid
                    className="size-5 shrink-0"
                    strokeWidth={isOverflowActive ? 2.2 : 1.8}
                  />
                  <span className="w-full truncate px-0.5 text-center leading-tight">Lainnya</span>
                </button>
              </SheetTrigger>
              <SheetContent
                side="bottom"
                className="rounded-t-2xl pb-[calc(1rem+env(safe-area-inset-bottom))]"
              >
                <SheetHeader className="text-left pb-2">
                  <SheetTitle>Menu Lainnya</SheetTitle>
                  <SheetDescription>Akses cepat fitur magang & akun SIMAD.</SheetDescription>
                </SheetHeader>
                <div className="flex flex-col gap-1 px-4">
                  {overflowItems.map((item) => {
                    const isActive = isItemActive(item, pathname);
                    const Icon = item.icon;
                    const { isProfileLocked, isPendingStartLocked, showProgressBadge } =
                      getLockState(item);

                    if (isProfileLocked || isPendingStartLocked) {
                      return (
                        <button
                          key={item.name}
                          type="button"
                          onClick={() => handleLockedClick(item, isProfileLocked)}
                          className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-muted-foreground hover:bg-muted/60"
                        >
                          <Icon className="size-5 shrink-0" />
                          <span className="flex-1 truncate">{item.name}</span>
                          <Lock className="size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                        </button>
                      );
                    }

                    return (
                      <Link
                        key={item.name}
                        href={item.url}
                        onClick={() => setMoreOpen(false)}
                        aria-current={isActive ? 'page' : undefined}
                        className={cn(
                          'flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors',
                          isActive
                            ? 'bg-primary/10 text-primary font-semibold'
                            : 'text-foreground hover:bg-muted/60',
                        )}
                      >
                        <Icon className="size-5 shrink-0" />
                        <span className="flex-1 truncate">{item.name}</span>
                        {showProgressBadge && (
                          <span className="rounded-full bg-amber-700 px-2 py-0.5 text-[11px] font-semibold text-white">
                            {completedPrerequisites}/2
                          </span>
                        )}
                      </Link>
                    );
                  })}

                  <div className="my-1 border-t border-border" />
                  <Link
                    href={profileBasePath(role)}
                    onClick={() => setMoreOpen(false)}
                    className={cn(
                      'flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors',
                      isMenuActive(profileBasePath(role), pathname)
                        ? 'text-primary font-semibold'
                        : 'text-foreground hover:bg-muted/60',
                    )}
                  >
                    <User className="size-5 shrink-0" />
                    <span className="flex-1 truncate">Profil & Akun</span>
                  </Link>
                </div>
              </SheetContent>
            </Sheet>
          </li>
        )}
      </ul>
    </nav>
  );
}
