'use client';

import { Button } from '@/components/atoms/button';
import { appConfig } from '@/configs/app.config';
import ThemeToggle from '@/core/components/theme-toggle';
import { cn } from '@/utils/classname';
import { getAuthenticatedDashboardPath } from '@/utils/session-cookie';
import { useLenis } from 'lenis/react';
import { BookOpen, ChevronRight, LayoutDashboard, Menu, ShieldCheck, X } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type React from 'react';
import { useEffect, useState } from 'react';

const NAV_ITEMS = [
  { label: 'Tentang', href: '#about' },
  { label: 'Alur Magang', href: '#lifecycle' },
  { label: 'Cara Daftar', href: '#guide' },
  { label: 'Persyaratan', href: '#requirements' },
  { label: 'Lokasi', href: '#locations' },
  { label: 'Fitur', href: '#features' },
  { label: 'FAQ', href: '#faq' },
];

export function LandingNavbar() {
  const pathname = usePathname();
  const isHomeRoute =
    pathname === '/' || pathname === '/home' || Boolean(pathname?.startsWith('/home/'));
  const isVerifyRoute = Boolean(pathname?.startsWith('/verify'));
  const isPanduanRoute = Boolean(pathname?.startsWith('/panduan'));
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeHash, setActiveHash] = useState('');
  const [dashboardHref, setDashboardHref] = useState<string | null>(null);
  const lenis = useLenis();

  useEffect(() => {
    const syncDashboardHref = () => {
      setDashboardHref(getAuthenticatedDashboardPath());
    };
    syncDashboardHref();
    window.addEventListener('focus', syncDashboardHref);
    return () => {
      window.removeEventListener('focus', syncDashboardHref);
    };
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);

      if (!isHomeRoute) {
        setActiveHash('');
        return;
      }

      // Determine active section based on scroll position
      const sections = NAV_ITEMS.map((item) => item.href.slice(1));
      let currentActive = '';
      for (const sectionId of sections) {
        const el = document.getElementById(sectionId);
        if (el) {
          const rect = el.getBoundingClientRect();
          if (rect.top <= 160 && rect.bottom >= 160) {
            currentActive = `#${sectionId}`;
            break;
          }
        }
      }
      if (currentActive) {
        setActiveHash(currentActive);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, [isHomeRoute]);

  // Lock background scroll (including Lenis) and close mobile menu on Escape or lg+ resize
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    const handleResize = () => {
      if (window.innerWidth >= 1024) setMobileMenuOpen(false);
    };
    if (mobileMenuOpen) {
      document.body.style.overflow = 'hidden';
      lenis?.stop();
      window.addEventListener('keydown', handleKeyDown);
      window.addEventListener('resize', handleResize);
    } else {
      document.body.style.overflow = '';
      lenis?.start();
    }
    return () => {
      document.body.style.overflow = '';
      lenis?.start();
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleResize);
    };
  }, [mobileMenuOpen, lenis]);

  const scrollToHash = (hash: string) => {
    setMobileMenuOpen(false);
    document.body.style.overflow = '';
    lenis?.start();
    const target = document.querySelector(hash) as HTMLElement | null;
    if (target) {
      if (lenis) {
        lenis.scrollTo(target, { offset: -90, duration: 1.2 });
      } else {
        target.scrollIntoView({ behavior: 'smooth' });
      }
    }
  };

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (href.startsWith('#')) {
      e.preventDefault();
      scrollToHash(href);
    }
  };

  return (
    <>
      <header
        className={cn(
          'fixed top-0 left-0 right-0 z-50 transition-all duration-300 print:hidden',
          mobileMenuOpen
            ? 'bg-background border-b border-border shadow-xs py-3'
            : isScrolled || !isHomeRoute
              ? 'bg-background/90 backdrop-blur-md border-b border-border shadow-xs py-3'
              : 'bg-transparent border-b border-transparent py-4 md:py-5',
        )}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between">
            {/* Logo & PLN Identity */}
            <Link
              href={isVerifyRoute && dashboardHref ? dashboardHref : '/home'}
              className="flex items-center gap-3 group focus-visible:outline-ring rounded-lg"
            >
              <div className="relative w-9 h-9 sm:w-10 sm:h-10 shrink-0">
                <Image
                  src={appConfig.logo}
                  alt="Logo SIMAD PLN"
                  width={40}
                  height={40}
                  priority
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="flex flex-col leading-none">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-lg tracking-tight text-foreground group-hover:text-primary transition-colors">
                    SIMAD
                  </span>
                </div>
                <span className="text-[11px] text-muted-foreground font-medium tracking-tight">
                  PT PLN (Persero)
                </span>
              </div>
            </Link>

            {/* Desktop Nav Items */}
            <nav
              aria-label="Navigasi Utama SIMAD"
              className="hidden lg:flex items-center gap-0.5 xl:gap-1.5"
            >
              {NAV_ITEMS.map((item) => {
                const isActive = isHomeRoute && activeHash === item.href;
                if (!isHomeRoute) {
                  return (
                    <Link
                      key={item.href}
                      href={`/home${item.href}`}
                      className="whitespace-nowrap px-2 xl:px-3 py-1.5 text-xs xl:text-sm font-medium rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/70 transition-colors"
                    >
                      {item.label}
                    </Link>
                  );
                }
                return (
                  <a
                    key={item.href}
                    href={item.href}
                    onClick={(e) => handleNavClick(e, item.href)}
                    className={cn(
                      'whitespace-nowrap px-2 xl:px-3 py-1.5 text-xs xl:text-sm font-medium rounded-md transition-colors',
                      isActive
                        ? 'text-primary font-semibold bg-primary/10'
                        : 'text-muted-foreground hover:text-foreground hover:bg-muted/70',
                    )}
                  >
                    {item.label}
                  </a>
                );
              })}

              <Link
                href="/panduan"
                aria-current={isPanduanRoute ? 'page' : undefined}
                className={cn(
                  'inline-flex items-center gap-1.5 whitespace-nowrap px-2 xl:px-3 py-1.5 text-xs xl:text-sm font-medium rounded-md transition-colors',
                  isPanduanRoute
                    ? 'text-primary font-semibold bg-primary/10'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted/70',
                )}
              >
                <span>Panduan</span>
              </Link>

              <Link
                href="/verify"
                aria-current={isVerifyRoute ? 'page' : undefined}
                className={cn(
                  'inline-flex items-center gap-1.5 whitespace-nowrap px-2 xl:px-3 py-1.5 text-xs xl:text-sm font-medium rounded-md transition-colors',
                  isVerifyRoute
                    ? 'text-primary font-semibold bg-primary/10'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted/70',
                )}
              >
                <span>Verifikasi</span>
              </Link>
            </nav>

            {/* Actions: Verify Sertifikat, Theme, Login, Register / Dashboard */}
            <div className="hidden lg:flex items-center gap-2.5">
              <div className="w-px h-5 bg-border mx-0.5" />

              <ThemeToggle />

              {dashboardHref ? (
                <Button
                  asChild
                  size="sm"
                  className="text-xs font-semibold px-4 h-9 shadow-xs gap-1.5"
                >
                  <Link href={dashboardHref}>
                    <LayoutDashboard className="size-3.5 shrink-0" aria-hidden="true" />
                    <span>Dashboard</span>
                  </Link>
                </Button>
              ) : (
                <>
                  <Link href="/login">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-xs font-semibold px-4 h-9 text-foreground hover:text-primary"
                    >
                      Masuk
                    </Button>
                  </Link>

                  <Link href="/register">
                    <Button size="sm" className="text-xs font-semibold px-4 h-9 shadow-xs">
                      Daftar Magang
                    </Button>
                  </Link>
                </>
              )}
            </div>

            {/* Mobile & Tablet Actions & Menu Button (<1024px) */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 lg:hidden">
              {!mobileMenuOpen && (
                <Link
                  href={dashboardHref ?? '/register'}
                  className="inline-flex min-h-11 items-center shrink-0"
                >
                  <span className="inline-flex h-8 sm:h-9 items-center justify-center rounded-lg bg-primary px-3.5 text-xs sm:text-sm font-semibold text-primary-foreground shadow-xs hover:bg-primary/90 transition-colors">
                    {dashboardHref ? 'Dashboard' : 'Daftar'}
                  </span>
                </Link>
              )}
              <div className={cn(mobileMenuOpen ? 'flex' : 'hidden min-[360px]:flex')}>
                <ThemeToggle />
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                className="flex size-11 items-center justify-center rounded-md text-foreground hover:bg-muted transition-colors cursor-pointer"
                aria-label={mobileMenuOpen ? 'Tutup menu' : 'Buka menu'}
                aria-expanded={mobileMenuOpen}
                aria-controls="landing-mobile-drawer"
              >
                {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile & Tablet Drawer (<1024px) rendered as sibling so header backdrop-blur never traps fixed positioning */}
      {mobileMenuOpen && (
        <aside
          id="landing-mobile-drawer"
          aria-label="Menu Navigasi SIMAD"
          data-lenis-prevent
          className="fixed inset-0 z-40 bg-background pt-[72px] pb-8 lg:hidden overflow-y-auto overscroll-contain print:hidden"
        >
          <div className="mx-auto max-w-lg px-5 py-4 flex flex-col gap-5">
            <nav aria-label="Navigasi Bagian Halaman" className="flex flex-col gap-1">
              {NAV_ITEMS.map((item) => {
                const isActive = isHomeRoute && activeHash === item.href;
                if (!isHomeRoute) {
                  return (
                    <Link
                      key={item.href}
                      href={`/home${item.href}`}
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex min-h-11 items-center justify-between px-3 rounded-lg text-sm font-medium text-foreground hover:bg-muted/70 hover:text-primary transition-colors"
                    >
                      <span>{item.label}</span>
                      <ChevronRight
                        className="w-4 h-4 text-muted-foreground shrink-0"
                        aria-hidden="true"
                      />
                    </Link>
                  );
                }
                return (
                  <a
                    key={item.href}
                    href={item.href}
                    onClick={(e) => handleNavClick(e, item.href)}
                    className={cn(
                      'flex min-h-11 items-center justify-between px-3 rounded-lg text-sm font-medium transition-colors',
                      isActive
                        ? 'bg-primary/10 text-primary font-semibold'
                        : 'text-foreground hover:bg-muted/70 hover:text-primary',
                    )}
                  >
                    <span>{item.label}</span>
                    <ChevronRight
                      className="w-4 h-4 text-muted-foreground shrink-0"
                      aria-hidden="true"
                    />
                  </a>
                );
              })}

              <Link
                href="/panduan"
                aria-current={isPanduanRoute ? 'page' : undefined}
                onClick={() => setMobileMenuOpen(false)}
                className={cn(
                  'mt-1 flex min-h-11 items-center justify-between px-3 rounded-lg text-sm font-medium transition-colors',
                  isPanduanRoute
                    ? 'bg-primary/10 text-primary font-semibold'
                    : 'text-foreground hover:bg-muted/70 hover:text-primary',
                )}
              >
                <span className="inline-flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                  <span>Panduan Online</span>
                </span>
                <ChevronRight
                  className="w-4 h-4 text-muted-foreground shrink-0"
                  aria-hidden="true"
                />
              </Link>

              <Link
                href="/verify"
                aria-current={isVerifyRoute ? 'page' : undefined}
                onClick={() => setMobileMenuOpen(false)}
                className={cn(
                  'mt-1 flex min-h-11 items-center justify-between px-3 rounded-lg text-sm font-medium transition-colors',
                  isVerifyRoute
                    ? 'bg-primary/10 text-primary font-semibold'
                    : 'text-foreground hover:bg-muted/70 hover:text-primary',
                )}
              >
                <span className="inline-flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                  <span>Verifikasi Sertifikat</span>
                </span>
                <ChevronRight
                  className="w-4 h-4 text-muted-foreground shrink-0"
                  aria-hidden="true"
                />
              </Link>
            </nav>

            <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2.5 pt-4 border-t border-border">
              {dashboardHref ? (
                <Link
                  href={dashboardHref}
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full min-[360px]:col-span-2"
                >
                  <Button className="min-h-11 w-full gap-2 text-sm font-semibold shadow-xs">
                    <LayoutDashboard className="size-4 shrink-0" aria-hidden="true" />
                    <span>Kembali ke Dashboard</span>
                  </Button>
                </Link>
              ) : (
                <>
                  <Link href="/login" onClick={() => setMobileMenuOpen(false)} className="w-full">
                    <Button variant="outline" className="min-h-11 w-full text-sm font-medium">
                      Masuk
                    </Button>
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-full"
                  >
                    <Button className="min-h-11 w-full text-sm font-semibold shadow-xs">
                      Daftar Magang
                    </Button>
                  </Link>
                </>
              )}
            </div>
          </div>
        </aside>
      )}
    </>
  );
}
