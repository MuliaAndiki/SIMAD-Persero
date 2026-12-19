'use client';

import { resolveHelpTarget } from '@/configs/help-map';
import { HelpCircle } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

interface ContextualHelpButtonProps {
  userRole?: string | null;
  hasInternship?: boolean;
  authenticated?: boolean;
  compact?: boolean;
}

export function ContextualHelpButton({
  userRole,
  hasInternship = false,
  authenticated = true,
  compact = false,
}: ContextualHelpButtonProps) {
  const pathname = usePathname();
  const target = resolveHelpTarget(pathname, { role: userRole, hasInternship, authenticated });

  if (!target) return null;

  const className = compact
    ? 'inline-flex size-10 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-primary'
    : 'inline-flex min-h-10 sm:min-h-9 items-center gap-1.5 rounded-lg border border-border/80 bg-card px-2.5 sm:px-3 text-xs font-semibold text-foreground transition-colors hover:border-primary/50 hover:text-primary';

  if (target.externalTab) {
    return (
      <a
        href={target.href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={target.label}
        title={target.label}
        className={className}
      >
        <HelpCircle className="size-4 shrink-0 text-primary" aria-hidden="true" />
        {!compact && <span className="hidden sm:inline">{target.label}</span>}
      </a>
    );
  }

  return (
    <Link href={target.href} aria-label={target.label} title={target.label} className={className}>
      <HelpCircle className="size-4 shrink-0 text-primary" aria-hidden="true" />
      {!compact && <span className="hidden sm:inline">{target.label}</span>}
    </Link>
  );
}
