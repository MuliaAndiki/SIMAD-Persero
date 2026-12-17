"use client";

import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from "@/components/atoms";
import {
  DASHBOARD_ROLE_LABELS,
  ROLE_SIDEBAR_MENU,
  SIDEBAR_MENU,
  getRoleDashboardPath,
  isItemActive,
  isMenuActive,
} from "@/configs/app.config";
import { useAppNameSpace } from "@/hooks/useAppNameSpace";
import { useInternAccess } from "@/hooks/useInternAccess";
import { useApi } from "@/hooks/useService/useApi";
import { cn } from "@/utils/classname";
import { formatDate } from "@/utils/string.format";
import { ChevronRight, ChevronsUpDown, Lock, LogOut, User } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * Sidebar desktop (md+) & mobile — menampilkan navigasi modul SIMAD.
 *
 * Menu dipilih berdasarkan role akun yang sedang login
 * (`ROLE_SIDEBAR_MENU` di app.config) sehingga INTERN, HR_ADMIN,
 * dan SUPERVISOR mendapat navigasi yang sesuai perannya.
 *
 * Mendukung expandable dropdown (subMenu) dengan auto-expand & active state tracking.
 */
export function AppSidebar() {
  const pathname = usePathname();
  const { state } = useSidebar();
  const api = useApi();
  const ns = useAppNameSpace();
  const {
    isIntern,
    isArchived,
    hasActiveInternship,
    isInternshipPending,
    internshipStartDate,
    hasInternProfile,
    canApply,
    completedPrerequisites,
    isChecking,
    isProfileChecking,
  } = useInternAccess();
  const isCollapsed = state === "collapsed";

  const profileQuery = api.user.query.profile();
  const user = profileQuery.data;
  const role = user?.role?.toUpperCase();
  const logoutMutation = api.auth.mutate.logout();

  const roleMenus =
    (role === "INTERN" ||
    role === "HR_ADMIN" ||
    role === "SUPERVISOR" ||
    role === "RECEPTIONIST"
      ? ROLE_SIDEBAR_MENU[role]
      : null) ?? SIDEBAR_MENU;

  // Sembunyikan menu yang menuntut magang aktif (Absensi/Riwayat) bila belum ada,
  // serta menu operasional bila akun sudah masuk mode Arsip Alumni read-only.
  const menus = roleMenus.filter(
    (item) =>
      (!item.requiresInternship || hasActiveInternship) &&
      (!item.hideWhenArchived || !isArchived),
  );

  return (
    <Sidebar collapsible="icon" className="border-r">
      <SidebarHeader className="flex h-20 justify-center border-b p-4">
        {isCollapsed ? (
          <Image src="/images/logo.png" alt="SIMAD" width={40} height={40} />
        ) : (
          <Link href="/dashboard" className="flex items-center gap-3">
            <Image src="/images/logo.png" alt="SIMAD" width={40} height={40} />
            <div className="flex flex-col">
              <span className="text-lg font-bold leading-tight text-sidebar-foreground">
                SIMAD
              </span>
              <span className="text-[11px] leading-tight text-sidebar-foreground/60">
                PLN Persero
              </span>
            </div>
          </Link>
        )}
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Menu Utama</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {menus.map((item) => {
                const hasSubMenu = Boolean(
                  item.subMenu && item.subMenu.length > 0,
                );
                const isGroupActive = isItemActive(item, pathname);
                const Icon = item.icon;

                // Item dengan SubMenu (Dropdown Group)
                if (hasSubMenu && item.subMenu) {
                  return (
                    <Collapsible
                      key={item.name}
                      asChild
                      defaultOpen={isGroupActive}
                      className="group/collapsible"
                    >
                      <SidebarMenuItem>
                        <CollapsibleTrigger asChild>
                          <SidebarMenuButton
                            tooltip={isCollapsed ? item.name : undefined}
                            isActive={isGroupActive}
                            className="h-10 px-3 cursor-pointer"
                          >
                            <Icon className="size-5 shrink-0 text-sidebar-foreground/80" />
                            <span className="text-sm font-medium text-sidebar-foreground">
                              {!isCollapsed && item.name}
                            </span>
                            {!isCollapsed && (
                              <ChevronRight className="ml-auto size-4 shrink-0 transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90 text-sidebar-foreground/60" />
                            )}
                          </SidebarMenuButton>
                        </CollapsibleTrigger>
                        <CollapsibleContent>
                          <SidebarMenuSub className="my-1 flex flex-col gap-0.5 border-l border-sidebar-border/70 pl-3">
                            {item.subMenu.map((subItem) => {
                              const isSubActive = isMenuActive(
                                subItem.url,
                                pathname,
                              );
                              const SubIcon = subItem.icon;

                              return (
                                <SidebarMenuSubItem key={subItem.url}>
                                  <SidebarMenuSubButton
                                    asChild
                                    isActive={isSubActive}
                                  >
                                    <Link
                                      href={subItem.url}
                                      className={cn(
                                        "flex h-9 items-center gap-2.5 rounded-lg px-3 text-xs transition-colors",
                                        isSubActive
                                          ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground"
                                          : "text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground",
                                      )}
                                    >
                                      {SubIcon && (
                                        <SubIcon className="size-4 shrink-0" />
                                      )}
                                      <span>{subItem.name}</span>
                                    </Link>
                                  </SidebarMenuSubButton>
                                </SidebarMenuSubItem>
                              );
                            })}
                          </SidebarMenuSub>
                        </CollapsibleContent>
                      </SidebarMenuItem>
                    </Collapsible>
                  );
                }

                // Item Tunggal (Top-level Single Item)
                const isActive = isMenuActive(item.url, pathname);
                const isProfileLocked = Boolean(
                  item.requiresProfileComplete &&
                  isIntern &&
                  !isProfileChecking &&
                  !canApply &&
                  !hasActiveInternship,
                );
                const isPendingStartLocked = Boolean(
                  item.requiresStartedInternship &&
                  isIntern &&
                  !isChecking &&
                  isInternshipPending,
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
                    ? "Lengkapi Profil Magang dan minimal 1 Keterampilan terlebih dahulu."
                    : "Tambahkan minimal 1 Keterampilan di Profil Magang terlebih dahulu.";
                  const targetUrl = hasInternProfile
                    ? "/intern/profile/intern#skills"
                    : "/intern/profile/intern";

                  return (
                    <SidebarMenuItem key={item.url}>
                      <SidebarMenuButton
                        type="button"
                        tooltip={
                          isCollapsed ? `${item.name} (Terkunci)` : lockHint
                        }
                        isActive={isActive}
                        onClick={() => {
                          ns.alert.toast({
                            title: "Pengajuan Terkunci",
                            message: lockHint,
                            icon: "warning",
                          });
                          ns.router.push(targetUrl);
                        }}
                        className="h-10 px-3 cursor-pointer opacity-60 hover:opacity-85"
                      >
                        <Icon className="size-5 shrink-0" />
                        {!isCollapsed && (
                          <span className="text-sm">{item.name}</span>
                        )}
                        {!isCollapsed && (
                          <Lock
                            className="ml-auto size-3.5 shrink-0 text-amber-500"
                            aria-label="Terkunci"
                          />
                        )}
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                }

                if (isPendingStartLocked) {
                  const startLabel = internshipStartDate
                    ? formatDate(internshipStartDate)
                    : null;
                  const pendingHint = startLabel
                    ? `Status magang Anda masih PENDING. Anda akan otomatis bisa mengakses ${item.name.toLowerCase()} mulai tanggal masuk ${startLabel}.`
                    : `Status magang Anda masih PENDING. Anda akan otomatis bisa mengakses ${item.name.toLowerCase()} pada tanggal masuk yang telah ditentukan.`;

                  return (
                    <SidebarMenuItem key={item.url}>
                      <SidebarMenuButton
                        type="button"
                        tooltip={
                          isCollapsed
                            ? `${item.name} (Menunggu Tanggal Masuk)`
                            : pendingHint
                        }
                        isActive={isActive}
                        onClick={() => {
                          ns.alert.toast({
                            title: `${item.name} Belum Dibuka`,
                            message: pendingHint,
                            icon: "info",
                          });
                        }}
                        className="h-10 px-3 cursor-pointer opacity-60 hover:opacity-85"
                      >
                        <Icon className="size-5 shrink-0" />
                        {!isCollapsed && (
                          <span className="text-sm">{item.name}</span>
                        )}
                        {!isCollapsed && (
                          <Lock
                            className="ml-auto size-3.5 shrink-0 text-amber-500"
                            aria-label="Menunggu Tanggal Masuk"
                          />
                        )}
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                }

                return (
                  <SidebarMenuItem key={item.url}>
                    <SidebarMenuButton
                      asChild
                      tooltip={isCollapsed ? item.name : undefined}
                      isActive={isActive}
                      className="h-10 px-3"
                    >
                      <Link
                        href={item.url}
                        className={cn(
                          "flex h-10 items-center gap-3 rounded-lg px-3 transition-colors",
                          isActive
                            ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground"
                            : "text-sidebar-foreground/70 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
                        )}
                      >
                        <Icon className="size-5 shrink-0" />
                        {!isCollapsed && (
                          <span className="text-sm">{item.name}</span>
                        )}
                        {!isCollapsed && showProgressBadge && (
                          <span className="ml-auto rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                            {completedPrerequisites}/2
                          </span>
                        )}
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton
                  size="lg"
                  className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
                >
                  <Avatar className="h-8 w-8 rounded-lg">
                    <AvatarImage
                      key={user?.profilePhoto ?? "sidebar"}
                      src={user?.profilePhoto ?? ""}
                      alt={user?.fullName ?? ""}
                    />
                    <AvatarFallback className="rounded-lg">
                      {user?.fullName?.charAt(0).toUpperCase() ?? "U"}
                    </AvatarFallback>
                  </Avatar>
                  <div className="grid flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-semibold">
                      {user?.fullName ?? "Pengguna"}
                    </span>
                    <span className="truncate text-xs text-muted-foreground capitalize">
                      {user?.role
                        ? (DASHBOARD_ROLE_LABELS[
                            user.role as keyof typeof DASHBOARD_ROLE_LABELS
                          ] ?? user.role.replace("_", " "))
                        : "Peran"}
                    </span>
                  </div>
                  <ChevronsUpDown className="ml-auto size-4" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                className="w-[--radix-dropdown-menu-trigger-width] min-w-56 rounded-lg"
                side="bottom"
                align="end"
                sideOffset={4}
              >
                <DropdownMenuLabel className="p-0 font-normal">
                  <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
                    <Avatar className="h-8 w-8 rounded-lg">
                      <AvatarImage
                        key={user?.profilePhoto ?? "dropdown"}
                        src={user?.profilePhoto ?? ""}
                        alt={user?.fullName ?? ""}
                      />
                      <AvatarFallback className="rounded-lg">
                        {user?.fullName?.charAt(0).toUpperCase() ?? "U"}
                      </AvatarFallback>
                    </Avatar>
                    <div className="grid flex-1 text-left text-sm leading-tight">
                      <span className="truncate font-semibold">
                        {user?.fullName ?? "Pengguna"}
                      </span>
                      <span className="truncate text-xs text-muted-foreground capitalize">
                        {user?.role
                          ? (DASHBOARD_ROLE_LABELS[
                              user.role as keyof typeof DASHBOARD_ROLE_LABELS
                            ] ?? user.role.replace("_", " "))
                          : "Peran"}
                      </span>
                    </div>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link
                    href={`/${role?.toLowerCase()}/profile`}
                    className="cursor-pointer"
                  >
                    <User className="mr-2 size-4" />
                    Profil
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => logoutMutation.mutate({})}
                  className="cursor-pointer text-destructive focus:text-destructive"
                >
                  <LogOut className="mr-2 size-4" />
                  Keluar
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
