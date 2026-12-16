'use client';

import type { IdCardLayoutField, IdCardSide } from '@/types/api/id-card.types';
import {
  ID_CARD_CANVAS_FONT_FAMILY,
  ID_CARD_DEFAULT_TEMPLATE_URLS,
  ID_CARD_EM_RATIO,
  type IdCardPreviewData,
  computeIdCardFieldFontSizeEm,
  computeIdCardPhotoBox,
  getInitials,
  resolveIdCardFieldText,
  resolveIdCardMediaUrl,
} from '@/utils/id-card-layout';
import { Building2, User } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

export interface IdCardCanvasProps {
  side: IdCardSide;
  templateUrl?: string | null;
  fields: IdCardLayoutField[];
  data: IdCardPreviewData;
  className?: string;
  /** Hanya tampilkan kotak placeholder logo saat sedang mengedit di builder. */
  showEmptyLogoPlaceholder?: boolean;
}

/**
 * Renderer WYSIWYG ID Card berasio persis 55 mm x 85 mm (`aspect-[55/85]`).
 * Proporsi font (`canvasWidth * 0.048`), bentuk/radius foto, dan posisi persentase
 * disamakan 1:1 dengan generator PDF backend (`be/src/utils/id-card-pdf.util.ts`).
 */
export function IdCardCanvas({
  side,
  templateUrl,
  fields,
  data,
  className = '',
  showEmptyLogoPlaceholder = false,
}: IdCardCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [canvasWidth, setCanvasWidth] = useState(280);
  const [bgError, setBgError] = useState(false);
  const [photoError, setPhotoError] = useState(false);
  const [logoError, setLogoError] = useState(false);

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      if (el.clientWidth > 0) setCanvasWidth(el.clientWidth);
    };
    update();
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 0) setCanvasWidth(entry.contentRect.width);
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Reset status error gambar bila URL sumber berubah
  // biome-ignore lint/correctness/useExhaustiveDependencies: reset error state on URL change
  useEffect(() => {
    setBgError(false);
  }, [templateUrl, side]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: reset error state on URL change
  useEffect(() => {
    setPhotoError(false);
  }, [data.photoUrl]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: reset error state on URL change
  useEffect(() => {
    setLogoError(false);
  }, [data.institutionLogoUrl]);

  const resolvedBg = resolveIdCardMediaUrl(templateUrl, ID_CARD_DEFAULT_TEMPLATE_URLS[side]);
  const bgSrc = bgError ? ID_CARD_DEFAULT_TEMPLATE_URLS[side] : resolvedBg;
  const photoSrc = photoError ? '' : resolveIdCardMediaUrl(data.photoUrl);
  const logoSrc = logoError ? '' : resolveIdCardMediaUrl(data.institutionLogoUrl);
  const visibleFields = fields.filter((f) => f.visible !== false);

  return (
    <div
      ref={containerRef}
      className={`relative w-full aspect-[55/85] overflow-hidden rounded-xl border border-border bg-white shadow-md select-none ${className}`}
      style={{
        fontSize: `${canvasWidth * ID_CARD_EM_RATIO}px`,
        fontFamily: ID_CARD_CANVAS_FONT_FAMILY,
      }}
    >
      {/* Background Template */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={bgSrc}
        alt={side === 'front' ? 'Template ID Card Sisi Depan' : 'Template ID Card Sisi Belakang'}
        className="absolute inset-0 h-full w-full object-cover pointer-events-none"
        draggable={false}
        onError={() => {
          if (!bgError && bgSrc !== ID_CARD_DEFAULT_TEMPLATE_URLS[side]) {
            setBgError(true);
          }
        }}
      />

      {/* Dynamic Elements */}
      {visibleFields.map((field) => {
        if (field.type === 'photo') {
          const box = computeIdCardPhotoBox(field, canvasWidth);

          return (
            <div
              key={field.id}
              className="absolute overflow-hidden flex items-center justify-center bg-sky-50"
              style={{
                left: `${field.xPct}%`,
                top: `${field.yPct}%`,
                width: `${box.drawW}px`,
                height: `${box.drawH}px`,
                transform: 'translate(-50%, -50%)',
                borderRadius: `${box.borderRadiusPx}px`,
                border:
                  box.strokePx > 0
                    ? `${Math.max(1, box.strokePx)}px solid ${box.borderColor}`
                    : 'none',
              }}
            >
              {photoSrc ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={photoSrc}
                  alt={data.fullName}
                  className="h-full w-full object-cover pointer-events-none"
                  draggable={false}
                  onError={() => setPhotoError(true)}
                />
              ) : (
                <div className="flex flex-col items-center justify-center gap-1 text-primary/70">
                  <User className="size-7" />
                  <span className="text-[0.65em] font-bold tracking-wide">
                    {getInitials(data.fullName)}
                  </span>
                </div>
              )}
            </div>
          );
        }

        if (field.type === 'logo') {
          const widthPct = (field.widthPct ?? 26) * field.scale;
          const heightPct = (field.heightPct ?? 11.5) * field.scale;
          if (!logoSrc) {
            if (!showEmptyLogoPlaceholder) return null;
            return (
              <div
                key={field.id}
                className="absolute flex items-center justify-center rounded-md border border-dashed border-slate-300/80 bg-white/60 text-slate-400"
                style={{
                  left: `${field.xPct}%`,
                  top: `${field.yPct}%`,
                  width: `${widthPct}%`,
                  height: `${heightPct}%`,
                  transform: 'translate(-50%, -50%)',
                }}
              >
                <Building2 className="size-4" />
              </div>
            );
          }

          return (
            <div
              key={field.id}
              className="absolute flex items-center justify-center"
              style={{
                left: `${field.xPct}%`,
                top: `${field.yPct}%`,
                width: `${widthPct}%`,
                height: `${heightPct}%`,
                transform: 'translate(-50%, -50%)',
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={logoSrc}
                alt={data.institutionName || 'Logo Kampus'}
                className="max-h-full max-w-full object-contain pointer-events-none"
                draggable={false}
                onError={() => setLogoError(true)}
              />
            </div>
          );
        }

        const displayText = resolveIdCardFieldText(field, data).trim();
        if (!displayText) return null;
        const fontSizeEm = computeIdCardFieldFontSizeEm(field, displayText);

        return (
          <div
            key={field.id}
            className="absolute pointer-events-none"
            style={{
              left: `${field.xPct}%`,
              top: `${field.yPct}%`,
              width: `${field.maxWidthPct ?? 86}%`,
              transform: 'translate(-50%, -50%)',
              fontFamily: ID_CARD_CANVAS_FONT_FAMILY,
              fontSize: `${fontSizeEm}em`,
              fontWeight: field.bold ? 700 : 400,
              fontStyle: field.italic ? 'italic' : 'normal',
              textTransform: field.uppercase ? 'uppercase' : 'none',
              letterSpacing: field.letterSpacing || 'normal',
              color: field.color || '#0b2d4d',
              textAlign: field.align || 'center',
              lineHeight: 1.26,
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
            }}
          >
            {displayText}
          </div>
        );
      })}
    </div>
  );
}
