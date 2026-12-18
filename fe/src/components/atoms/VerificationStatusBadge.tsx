import { Badge } from '@/components/atoms/badge';
import { cn } from '@/utils/classname';
import { Clock } from 'lucide-react';

export function VerificationStatusBadge({
  status,
  className,
}: {
  status?: string | null;
  className?: string;
}) {
  if (status !== 'PENDING') return null;

  return (
    <Badge
      variant="outline"
      className={cn(
        'gap-1 border-amber-500/40 bg-amber-500/15 text-[11px] font-medium text-amber-800 dark:bg-amber-500/20 dark:text-amber-300',
        className,
      )}
    >
      <Clock className="size-3 shrink-0" aria-hidden="true" />
      <span>Menunggu Verifikasi</span>
    </Badge>
  );
}
