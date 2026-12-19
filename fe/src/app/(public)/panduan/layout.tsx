import { LandingFooter } from '@/components/page/landing/LandingFooter';
import { LandingNavbar } from '@/components/page/landing/LandingNavbar';
import type { ReactNode } from 'react';

export default function PanduanLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <LandingNavbar />
      <div className="flex-1">{children}</div>
      <LandingFooter />
    </div>
  );
}
