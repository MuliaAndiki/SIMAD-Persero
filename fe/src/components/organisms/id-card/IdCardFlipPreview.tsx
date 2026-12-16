'use client';

import { Button } from '@/components/atoms/button';
import { IdCardCanvas } from '@/components/organisms/id-card/IdCardCanvas';
import type { IdCardLayoutField, IdCardSide } from '@/types/api/id-card.types';
import type { IdCardPreviewData } from '@/utils/id-card-layout';
import { Repeat2 } from 'lucide-react';
import { useState } from 'react';

export interface IdCardFlipPreviewProps {
  frontTemplateUrl?: string | null;
  backTemplateUrl?: string | null;
  frontLayout: IdCardLayoutField[];
  backLayout: IdCardLayoutField[];
  data: IdCardPreviewData;
  initialSide?: IdCardSide;
  maxWidthClassName?: string;
}

/**
 * Pratinjau 1 kartu ID Card dengan tombol switch Sisi Depan <-> Sisi Belakang
 * serta transisi flip 3D halus (menghormati prefers-reduced-motion).
 */
export function IdCardFlipPreview({
  frontTemplateUrl,
  backTemplateUrl,
  frontLayout,
  backLayout,
  data,
  initialSide = 'front',
  maxWidthClassName = 'max-w-[300px] sm:max-w-[320px]',
}: IdCardFlipPreviewProps) {
  const [activeSide, setActiveSide] = useState<IdCardSide>(initialSide);
  const isBack = activeSide === 'back';

  const handleToggleSide = () => {
    setActiveSide((prev) => (prev === 'front' ? 'back' : 'front'));
  };

  return (
    <div className="flex flex-col items-center gap-4 w-full">
      {/* Button Switch: Sisi Depan <-> Sisi Belakang */}
      <fieldset
        aria-label="Pilih sisi kartu ID Card"
        className="inline-flex items-center rounded-full border border-border bg-muted/70 p-1 shadow-2xs m-0"
      >
        <button
          type="button"
          aria-pressed={!isBack}
          onClick={() => setActiveSide('front')}
          className={`min-h-9 pointer-coarse:min-h-11 rounded-full px-4 text-xs font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 ${
            !isBack
              ? 'bg-primary text-primary-foreground shadow-xs'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          Sisi Depan
        </button>
        <button
          type="button"
          aria-pressed={isBack}
          onClick={() => setActiveSide('back')}
          className={`min-h-9 pointer-coarse:min-h-11 rounded-full px-4 text-xs font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 ${
            isBack
              ? 'bg-primary text-primary-foreground shadow-xs'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          Sisi Belakang
        </button>
      </fieldset>

      {/* Single 3D Flipping Card */}
      <div className={`w-full ${maxWidthClassName}`} style={{ perspective: '1200px' }}>
        <div
          className="relative w-full aspect-[55/85] transition-transform duration-500 ease-out motion-reduce:duration-0"
          style={{
            transformStyle: 'preserve-3d',
            transform: isBack ? 'rotateY(180deg)' : 'rotateY(0deg)',
          }}
        >
          {/* Front Face */}
          <div
            aria-hidden={isBack}
            className="absolute inset-0"
            style={{
              backfaceVisibility: 'hidden',
              WebkitBackfaceVisibility: 'hidden',
              transform: 'translateZ(1px)',
            }}
          >
            <IdCardCanvas
              side="front"
              templateUrl={frontTemplateUrl}
              fields={frontLayout}
              data={data}
            />
          </div>

          {/* Back Face */}
          <div
            aria-hidden={!isBack}
            className="absolute inset-0"
            style={{
              backfaceVisibility: 'hidden',
              WebkitBackfaceVisibility: 'hidden',
              transform: 'rotateY(180deg) translateZ(1px)',
            }}
          >
            <IdCardCanvas
              side="back"
              templateUrl={backTemplateUrl}
              fields={backLayout}
              data={data}
            />
          </div>
        </div>
      </div>

      {/* Quick Flip Action */}
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={handleToggleSide}
        className="min-h-9 pointer-coarse:min-h-11 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
      >
        <Repeat2 className="size-3.5" />
        <span>{isBack ? 'Balik ke Sisi Depan' : 'Balik ke Sisi Belakang'}</span>
      </Button>
    </div>
  );
}
