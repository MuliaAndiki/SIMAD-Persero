'use client';

import { cn } from '@/utils/classname';
import { resolveSkillIconPreviewSrc } from '@/utils/image-compress';
import { Sparkles } from 'lucide-react';
import { useState } from 'react';

export type SkillIconSize = 'xs' | 'sm' | 'md' | 'lg';

const SIZE_CONFIG: Record<
  SkillIconSize,
  { box: string; glyph: string; px: number; radius: string; pad: string }
> = {
  xs: { box: 'size-4', glyph: 'size-2.5', px: 16, radius: 'rounded-sm', pad: 'p-0' },
  sm: { box: 'size-7', glyph: 'size-3.5', px: 28, radius: 'rounded-md', pad: 'p-0.5' },
  md: { box: 'size-10', glyph: 'size-5', px: 40, radius: 'rounded-lg', pad: 'p-1' },
  lg: { box: 'size-14', glyph: 'size-6', px: 56, radius: 'rounded-lg', pad: 'p-1.5' },
};

export interface SkillIconProps {
  icon?: string | null;
  name?: string | null;
  size?: SkillIconSize;
  decorative?: boolean;
  className?: string;
}

/**
 * Menampilkan icon keterampilan (.webp R2 via proxy /preview) beserta fallback aksesibel
 * jika icon belum diunggah atau gagal dimuat.
 */
export function SkillIcon({
  icon,
  name,
  size = 'md',
  decorative = false,
  className,
}: SkillIconProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const cfg = SIZE_CONFIG[size];
  const resolvedSrc = resolveSkillIconPreviewSrc(icon);
  const canRenderImg = Boolean(resolvedSrc) && failedSrc !== resolvedSrc;
  const altText = decorative ? '' : name ? `Icon ${name}` : 'Icon keterampilan';

  if (canRenderImg) {
    return (
      <div
        className={cn(
          'flex shrink-0 items-center justify-center overflow-hidden border border-border bg-muted/20',
          cfg.box,
          cfg.radius,
          cfg.pad,
          className,
        )}
      >
        <img
          src={resolvedSrc}
          alt={altText}
          width={cfg.px}
          height={cfg.px}
          loading="lazy"
          decoding="async"
          onError={() => setFailedSrc(resolvedSrc)}
          className="size-full object-contain"
        />
      </div>
    );
  }

  return (
    <div
      className={cn(
        'flex shrink-0 items-center justify-center border border-border bg-primary/10 text-primary',
        cfg.box,
        cfg.radius,
        className,
      )}
      aria-hidden={decorative || undefined}
    >
      <Sparkles className={cfg.glyph} aria-hidden="true" />
    </div>
  );
}
