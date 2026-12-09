'use client';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/atoms/dropdown-menu';
import { ROLE_SIDEBAR_MENU, SIDEBAR_MENU, isItemActive, isMenuActive } from '@/configs/app.config';
import { useAppNameSpace } from '@/hooks/useAppNameSpace';
import { useInternAccess } from '@/hooks/useInternAccess';
import { useApi } from '@/hooks/useService/useApi';
import { cn } from '@/utils/classname';
import { formatDate } from '@/utils/string.format';
import { Lock } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

/**
 * Bottom navigation khusus mobile (md:hidden).
 *
 * Menyediakan akses cepat ke modul utama SIMAD di layar kecil —
 * melengkapi sidebar desktop pada AppShell.
 * Mendukung Popover / Dropdown untuk menu yang memiliki subMenu.
 */
export function BottomNav() {
  const pathname = usePathname();
  const api = useApi();
  const ns = useAppNameSpace();
  const {
    isIntern,
    hasActiveInternship,
    isInternshipPending,
    internshipStartDate,
    hasInternProfile,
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

  // Sembunyikan menu yang menuntut magang aktif (Absensi/Riwayat) bila belum ada.
  const menus = roleMenus.filter((item) => !item.requiresInternship || hasActiveInternship);

  return (
    <nav
      aria-label="Navigasi bawah"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border/60 bg-background/95 backdrop-blur-md md:hidden"
    >
      <ul className="mx-auto flex max-w-md items-stretch justify-around px-2 pb-[env(safe-area-inset-bottom)]">
        {menus.map((item) => {
          const hasSubMenu = Boolean(item.subMenu && item.subMenu.length > 0);
          const isActive = isItemActive(item, pathname);
          const Icon = item.icon;

          if (hasSubMenu && item.subMenu) {
            return (
              <li key={item.name} className="flex-1">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      aria-current={isActive ? 'page' : undefined}
                      className={cn(
                        'flex w-full flex-col items-center gap-1 py-2.5 text-[10px] font-medium transition-colors cursor-pointer outline-none',
                        isActive ? 'text-primary' : 'text-muted-foreground hover:text-foreground',
                      )}
                    >
                      <Icon className="size-5" strokeWidth={isActive ? 2.2 : 1.8} />
                      <span className="truncate max-w-[56px] text-center">{item.name}</span>
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    side="top"
                    align="center"
                    sideOffset={10}
                    className="w-48 p-1.5 shadow-xl border-border/80 rounded-xl bg-background/98 backdrop-blur-md"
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
                              'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer',
                              isSubActive
                                ? 'bg-primary/10 text-primary font-semibold'
                                : 'text-foreground/80 hover:bg-accent hover:text-foreground',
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

          if (isProfileLocked) {
            const lockHint = !hasInternProfile
              ? 'Lengkapi Profil Magang dan minimal 1 Keterampilan terlebih dahulu.'
              : 'Tambahkan minimal 1 Keterampilan di Profil Magang terlebih dahulu.';
            const targetUrl = hasInternProfile
              ? '/intern/profile/intern#skills'
              : '/intern/profile/intern';

            return (
              <li key={item.name} className="flex-1">
                <button
                  type="button"
                  onClick={() => {
                    ns.alert.toast({
                      title: 'Pengajuan Terkunci',
                      message: lockHint,
                      icon: 'warning',
                    });
                    ns.router.push(targetUrl);
                  }}
                  className="flex w-full cursor-pointer flex-col items-center gap-1 py-2.5 text-[10px] font-medium text-muted-foreground/60 transition-colors hover:text-muted-foreground"
                >
                  <span className="relative">
                    <Icon className="size-5" strokeWidth={1.8} />
                    <Lock className="absolute -right-1.5 -top-1 size-3 text-amber-500" />
                  </span>
                  <span className="truncate max-w-[56px] text-center">{item.name}</span>
                </button>
              </li>
            );
          }

          if (isPendingStartLocked) {
            const startLabel = internshipStartDate ? formatDate(internshipStartDate) : null;
            const pendingHint = startLabel
              ? `Status magang Anda masih PENDING. Anda akan otomatis bisa mengakses ${item.name.toLowerCase()} mulai tanggal masuk ${startLabel}.`
              : `Status magang Anda masih PENDING. Anda akan otomatis bisa mengakses ${item.name.toLowerCase()} pada tanggal masuk yang telah ditentukan.`;

            return (
              <li key={item.name} className="flex-1">
                <button
                  type="button"
                  onClick={() => {
                    ns.alert.toast({
                      title: `${item.name} Belum Dibuka`,
                      message: pendingHint,
                      icon: 'info',
                    });
                  }}
                  className="flex w-full cursor-pointer flex-col items-center gap-1 py-2.5 text-[10px] font-medium text-muted-foreground/60 transition-colors hover:text-muted-foreground"
                >
                  <span className="relative">
                    <Icon className="size-5" strokeWidth={1.8} />
                    <Lock className="absolute -right-1.5 -top-1 size-3 text-amber-500" />
                  </span>
                  <span className="truncate max-w-[56px] text-center">{item.name}</span>
                </button>
              </li>
            );
          }

          return (
            <li key={item.name} className="flex-1">
              <Link
                href={item.url}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'flex flex-col items-center gap-1 py-2.5 text-[10px] font-medium transition-colors',
                  isActive ? 'text-primary' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <span className="relative">
                  <Icon className="size-5" strokeWidth={isActive ? 2.2 : 1.8} />
                  {showProgressBadge && (
                    <span className="absolute -right-2.5 -top-1.5 rounded-full bg-amber-500 px-1 text-[9px] font-bold leading-tight text-white">
                      {completedPrerequisites}/2
                    </span>
                  )}
                </span>
                <span className="truncate max-w-[56px] text-center">{item.name}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
