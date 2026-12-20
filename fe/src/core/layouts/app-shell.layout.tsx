'use client';

import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/components/atoms';
import { ContextualHelpButton } from '@/components/docs/ContextualHelpButton';
import { AppSidebar } from '@/core/components/app-sidebar';
import { BottomNav } from '@/core/components/bottom-nav';
import { MobileAccountMenu } from '@/core/components/mobile-account-menu';
import NotificationDropdownContainer from '@/core/containers/notification.dropdown.container';
import { useApi } from '@/hooks/useService/useApi';
import Image from 'next/image';
import { useCallback, useEffect, useRef, useState } from 'react';

function InternContextualHelp() {
  const api = useApi();
  const { data: myInternship } = api.internship.query.my();
  const hasInternship = Boolean(
    Array.isArray(myInternship)
      ? myInternship.length > 0
      : (myInternship as { id?: string } | null | undefined)?.id,
  );
  return <ContextualHelpButton userRole="intern" hasInternship={hasInternship} />;
}

function HeaderContextualHelp({ role }: { role?: string | null }) {
  if (!role) return null;
  if (role === 'intern') return <InternContextualHelp />;
  return <ContextualHelpButton userRole={role} />;
}

interface AppShellProps {
  children: React.ReactNode;
}

/**
 * Mengelola state sidebar: otomatis menciut (mode ikon 48px) pada iPad Portrait
 * (768-1023px), terbuka penuh pada >=1024px, dan menghormati toggle manual user.
 */
function useShellSidebar() {
  const [open, setOpen] = useState(true);
  const manual = useRef(false);

  useEffect(() => {
    const mql = window.matchMedia('(min-width: 1024px)');
    const sync = () => {
      if (!manual.current) {
        setOpen(mql.matches);
      }
    };
    sync();
    mql.addEventListener('change', sync);
    return () => mql.removeEventListener('change', sync);
  }, []);

  const onOpenChange = useCallback((next: boolean) => {
    manual.current = true;
    setOpen(next);
  }, []);

  return { open, onOpenChange };
}

/**
 * AppShell — layout utama area privat SIMAD.
 *
 * Responsif untuk Desktop, iPad, dan Mobile:
 * - >=1024px: sidebar terbuka penuh secara default.
 * - 768-1023px: sidebar otomatis masuk mode ikon (48px) untuk menjaga lebar kanvas.
 * - <768px: sidebar disembunyikan, diganti BottomNav + header mobile.
 */
export function AppShell({ children }: AppShellProps) {
  const { open, onOpenChange } = useShellSidebar();
  const api = useApi();

  const { data: profile } = api.user.query.profile();
  const logoutMutation = api.auth.mutate.logout();

  return (
    <SidebarProvider open={open} onOpenChange={onOpenChange}>
      {/* Sidebar hanya tampil di tablet & desktop (md+); mobile memakai BottomNav */}
      <div className="hidden md:block">
        <AppSidebar />
      </div>

      <SidebarInset className="min-h-screen min-w-0">
        {/* Header sticky */}
        <header className="sticky top-0 z-40 flex h-14 items-center gap-2 sm:gap-3 border-b border-border/50 bg-background/85 px-3 sm:px-4 backdrop-blur-md md:h-20 md:px-6">
          {/* Logo mobile (md:hidden) */}
          <div className="flex items-center gap-2 md:hidden">
            <Image
              src="/images/logo.png"
              alt="SIMAD"
              width={32}
              height={32}
              className="h-8 w-8 object-contain"
            />
            <span className="text-base font-bold leading-tight text-foreground">SIMAD</span>
          </div>

          <SidebarTrigger className="hidden md:inline-flex" />

          {/* Aksi header */}
          <div className="ml-auto flex items-center gap-1.5 sm:gap-3">
            <HeaderContextualHelp role={profile?.role} />
            <NotificationDropdownContainer />
            <MobileAccountMenu
              fullName={profile?.fullName}
              email={profile?.email}
              role={profile?.role}
              profilePhoto={profile?.profilePhoto}
              onLogout={() => logoutMutation.mutate({})}
              isLoggingOut={logoutMutation.isPending}
            />
          </div>
        </header>

        {/* Konten halaman terikat container query @container/main (overflow-x-clip menjaga position: sticky tetap mengikuti viewport) */}
        <div className="flex-1 overflow-x-clip pb-[calc(5.25rem+env(safe-area-inset-bottom))] md:pb-6">
          <div className="@container/main mx-auto w-full max-w-full p-3 sm:p-4 lg:p-6 xl:p-8">
            {children}
          </div>
        </div>
      </SidebarInset>

      {/* Bottom navigation mobile */}
      <BottomNav />
    </SidebarProvider>
  );
}
