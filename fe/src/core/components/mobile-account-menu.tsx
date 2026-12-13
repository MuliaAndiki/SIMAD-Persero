'use client';

import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/atoms';
import { DASHBOARD_ROLE_LABELS } from '@/configs/app.config';
import { profileBasePath } from '@/utils/profile-path';
import { KeyRound, LogOut, ShieldCheck, User } from 'lucide-react';
import Link from 'next/link';

export interface MobileAccountMenuProps {
  fullName?: string | null;
  email?: string | null;
  role?: string | null;
  profilePhoto?: string | null;
  onLogout: () => void;
  isLoggingOut?: boolean;
}

/**
 * Menu akun & keluar khusus mobile (<768px / md:hidden) di header AppShell.
 * Memberikan akses langsung ke Profil, Ganti Kata Sandi, Sesi Aktif, dan Keluar untuk semua role.
 */
export function MobileAccountMenu({
  fullName,
  email,
  role,
  profilePhoto,
  onLogout,
  isLoggingOut = false,
}: MobileAccountMenuProps) {
  const baseProfileUrl = profileBasePath(role);
  const roleUpper = role?.toUpperCase() as keyof typeof DASHBOARD_ROLE_LABELS | undefined;
  const roleLabel =
    (roleUpper && DASHBOARD_ROLE_LABELS[roleUpper]) ?? (role ? role.replace('_', ' ') : 'Pengguna');
  const initial = fullName?.trim().charAt(0).toUpperCase() || 'U';

  return (
    <div className="md:hidden">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Menu akun dan keluar"
            className="size-11 rounded-full p-0"
          >
            <Avatar className="size-9 border border-border">
              <AvatarImage
                key={profilePhoto ?? 'mobile-menu'}
                src={profilePhoto ?? ''}
                alt={fullName ?? 'Akun'}
              />
              <AvatarFallback className="text-xs font-semibold">{initial}</AvatarFallback>
            </Avatar>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" sideOffset={8} className="w-60 rounded-xl p-1.5">
          <DropdownMenuLabel className="px-2 py-2">
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="truncate text-sm font-semibold text-foreground">
                {fullName ?? 'Pengguna'}
              </span>
              {email ? (
                <span className="truncate text-xs font-normal text-muted-foreground">{email}</span>
              ) : null}
              <span className="text-[11px] font-medium text-primary">{roleLabel}</span>
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <Link href={baseProfileUrl} className="cursor-pointer">
              <User className="size-4 shrink-0" />
              <span>Profil Saya</span>
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href={`${baseProfileUrl}/password`} className="cursor-pointer">
              <KeyRound className="size-4 shrink-0" />
              <span>Ganti Kata Sandi</span>
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href={`${baseProfileUrl}/sessions`} className="cursor-pointer">
              <ShieldCheck className="size-4 shrink-0" />
              <span>Perangkat & Sesi</span>
            </Link>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            variant="destructive"
            disabled={isLoggingOut}
            onClick={onLogout}
            className="cursor-pointer"
          >
            <LogOut className="size-4 shrink-0" />
            <span>{isLoggingOut ? 'Sedang keluar...' : 'Keluar'}</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
