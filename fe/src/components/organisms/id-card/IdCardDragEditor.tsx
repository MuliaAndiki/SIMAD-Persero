'use client';

import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import { Input } from '@/components/atoms/input';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/atoms/sheet';
import { IdCardCanvas } from '@/components/organisms/id-card/IdCardCanvas';
import type { IdCardLayoutField, IdCardPhotoShape, IdCardSide } from '@/types/api/id-card.types';
import {
  DEFAULT_ID_CARD_BACK_FIELDS,
  DEFAULT_ID_CARD_FRONT_FIELDS,
  ID_CARD_DEFAULT_TEMPLATE_URLS,
  ID_CARD_EM_RATIO,
  type IdCardPreviewData,
  SAMPLE_ID_CARD_DATA,
  getInitials,
  resolveIdCardFieldText,
  resolveIdCardMediaUrl,
} from '@/utils/id-card-layout';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bold,
  Building2,
  Check,
  Eye,
  EyeOff,
  FlipHorizontal2,
  GripVertical,
  ImageIcon,
  Italic,
  Maximize2,
  Minimize2,
  Palette,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Trash2,
  Type,
  Undo2,
  User,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import Draggable, { type DraggableData, type DraggableEvent } from 'react-draggable';
import { toast } from 'sonner';

const COLOR_PRESETS = [
  { label: 'PLN Navy', value: '#0b2d4d' },
  { label: 'PLN Biru', value: '#0077b6' },
  { label: 'PLN Cyan', value: '#0ba1b9' },
  { label: 'PLN Kuning', value: '#fdb913' },
  { label: 'Hitam', value: '#000000' },
  { label: 'Slate', value: '#334155' },
  { label: 'Putih', value: '#ffffff' },
  { label: 'Putih Lembut', value: '#e2f1f8' },
];

export interface IdCardDragEditorProps {
  officeName?: string;
  frontTemplateUrl?: string | null;
  backTemplateUrl?: string | null;
  initialFrontLayout: IdCardLayoutField[];
  initialBackLayout: IdCardLayoutField[];
  isSaving?: boolean;
  onSaveLayout: (payload: {
    frontLayout: IdCardLayoutField[];
    backLayout: IdCardLayoutField[];
  }) => Promise<void> | void;
}

// ─── Draggable Element on Portrait Card Canvas ──────────────────────────────

interface DraggableCardFieldProps {
  field: IdCardLayoutField;
  canvasRef: React.RefObject<HTMLDivElement | null>;
  canvasWidth: number;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onPositionChange: (id: string, xPct: number, yPct: number) => void;
  sampleData: IdCardPreviewData;
}

function DraggableCardField({
  field,
  canvasRef,
  canvasWidth,
  isSelected,
  onSelect,
  onPositionChange,
  sampleData,
}: DraggableCardFieldProps) {
  const nodeRef = useRef<HTMLDivElement>(null);

  const getPixelPos = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    return {
      x: (field.xPct / 100) * canvas.offsetWidth,
      y: (field.yPct / 100) * canvas.offsetHeight,
    };
  }, [field.xPct, field.yPct, canvasRef]);

  const handleStop = (_e: DraggableEvent, data: DraggableData) => {
    const canvas = canvasRef.current;
    if (!canvas || canvas.offsetWidth <= 0 || canvas.offsetHeight <= 0) return;
    const xPct = Math.max(
      0,
      Math.min(100, Number(((data.x / canvas.offsetWidth) * 100).toFixed(2))),
    );
    const yPct = Math.max(
      0,
      Math.min(100, Number(((data.y / canvas.offsetHeight) * 100).toFixed(2))),
    );
    onPositionChange(field.id, xPct, yPct);
  };

  if (field.visible === false) return null;

  const px = getPixelPos();
  const accent =
    field.type === 'photo'
      ? field.borderColor || '#0077b6'
      : field.color && field.color !== '#ffffff'
        ? field.color
        : '#0077b6';
  const photoSrc = resolveIdCardMediaUrl(sampleData.photoUrl);
  const logoSrc = resolveIdCardMediaUrl(sampleData.institutionLogoUrl);

  const renderContent = () => {
    if (field.type === 'photo') {
      const widthPx = ((field.widthPct ?? 38) / 100) * canvasWidth * field.scale;
      const canvasHeight = canvasWidth * (85 / 55);
      const rawHeightPx = ((field.heightPct ?? 25.5) / 100) * canvasHeight * field.scale;
      const isCircle = field.shape === 'circle';
      const drawW = isCircle ? Math.min(widthPx, rawHeightPx) : widthPx;
      const drawH = isCircle ? Math.min(widthPx, rawHeightPx) : rawHeightPx;
      const borderRadius = isCircle
        ? '9999px'
        : field.shape === 'square'
          ? '0px'
          : `${field.borderRadiusPct ?? 12}%`;
      const strokePx = ((field.borderWidth ?? 1.5) / 155.906) * canvasWidth;

      return (
        <div
          className="overflow-hidden flex items-center justify-center bg-sky-50 pointer-events-none"
          style={{
            width: `${drawW}px`,
            height: `${drawH}px`,
            borderRadius,
            border:
              strokePx > 0
                ? `${Math.max(1, strokePx)}px solid ${field.borderColor || '#0077b6'}`
                : 'none',
          }}
        >
          {photoSrc ? (
            <img src={photoSrc} alt={sampleData.fullName} className="h-full w-full object-cover" />
          ) : (
            <div className="flex flex-col items-center justify-center gap-1 text-primary/70">
              <User className="size-7" />
              <span className="text-[0.65em] font-bold">{getInitials(sampleData.fullName)}</span>
            </div>
          )}
        </div>
      );
    }

    if (field.type === 'logo') {
      const widthPx = ((field.widthPct ?? 26) / 100) * canvasWidth * field.scale;
      const canvasHeight = canvasWidth * (85 / 55);
      const heightPx = ((field.heightPct ?? 11.5) / 100) * canvasHeight * field.scale;

      return (
        <div
          className="flex items-center justify-center pointer-events-none"
          style={{ width: `${widthPx}px`, height: `${heightPx}px` }}
        >
          {logoSrc ? (
            <img src={logoSrc} alt="Logo Kampus" className="max-h-full max-w-full object-contain" />
          ) : (
            <div className="flex h-full w-full items-center justify-center rounded border border-dashed border-slate-400 bg-white/70 text-slate-500">
              <Building2 className="size-5" />
            </div>
          )}
        </div>
      );
    }

    const displayText = resolveIdCardFieldText(field, sampleData) || field.label;
    const widthPx = ((field.maxWidthPct ?? 86) / 100) * canvasWidth;

    return (
      <span
        className="block pointer-events-none"
        style={{
          width: `${widthPx}px`,
          fontSize: `${(field.baseEm ?? 0.9) * field.scale}em`,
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
      </span>
    );
  };

  return (
    <Draggable
      nodeRef={nodeRef as unknown as React.RefObject<HTMLElement>}
      position={px}
      onStop={handleStop}
      onStart={() => onSelect(field.id)}
      bounds="parent"
      handle=".drag-handle"
    >
      <div
        ref={nodeRef}
        className="absolute left-0 top-0 select-none pointer-events-auto"
        style={{ zIndex: isSelected ? 40 : 10 }}
      >
        <button
          type="button"
          className="relative flex flex-col items-center cursor-move bg-transparent border-0 p-0 m-0"
          style={{
            transform: 'translate(-50%, -50%)',
            outline: isSelected ? `2px dashed ${accent}` : '1px dashed rgba(100,116,139,0.4)',
            outlineOffset: '3px',
            borderRadius: '4px',
            fontFamily: 'inherit',
          }}
          onClick={(e) => {
            e.stopPropagation();
            onSelect(field.id);
          }}
        >
          <div
            className="drag-handle absolute -top-5 left-1/2 -translate-x-1/2 flex items-center gap-0.5 px-1.5 py-0.5 rounded-full cursor-grab active:cursor-grabbing shadow-xs"
            style={{
              background: accent,
              fontSize: '9px',
              color: '#ffffff',
              fontWeight: 600,
              lineHeight: 1,
              whiteSpace: 'nowrap',
              opacity: isSelected ? 1 : 0.72,
            }}
          >
            <GripVertical className="size-2.5" />
            <span>{field.label}</span>
          </div>
          {renderContent()}
        </button>
      </div>
    </Draggable>
  );
}

// ─── Property Inspector Sidebar ─────────────────────────────────────────────

interface InspectorProps {
  activeSide: IdCardSide;
  activeTab: 'editor' | 'preview';
  fields: IdCardLayoutField[];
  selectedField: IdCardLayoutField | null;
  sampleData: IdCardPreviewData;
  onSelectField: (id: string | null) => void;
  onUpdateField: (updated: IdCardLayoutField) => void;
  onToggleVisibility: (id: string) => void;
  onAddCustomText: () => void;
  onDeleteField: (id: string) => void;
  onUpdateSampleData: (next: IdCardPreviewData) => void;
  onBackToEditor: () => void;
}

function IdCardInspector({
  activeSide,
  activeTab,
  fields,
  selectedField,
  sampleData,
  onSelectField,
  onUpdateField,
  onToggleVisibility,
  onAddCustomText,
  onDeleteField,
  onUpdateSampleData,
  onBackToEditor,
}: InspectorProps) {
  if (activeTab === 'preview') {
    return (
      <div className="flex flex-col h-full overflow-y-auto p-4 space-y-4">
        <div className="pb-2 border-b">
          <h3 className="text-sm font-semibold text-foreground">Data Uji Pratinjau</h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Uji tata letak sisi depan dan belakang dengan contoh data profil peserta.
          </p>
        </div>

        <div className="space-y-3">
          <div className="space-y-1">
            <label htmlFor="id-sample-name" className="text-xs font-medium text-muted-foreground">
              Nama Peserta
            </label>
            <Input
              id="id-sample-name"
              className="h-9 pointer-coarse:h-11 text-base md:text-xs"
              value={sampleData.fullName}
              onChange={(e) => onUpdateSampleData({ ...sampleData, fullName: e.target.value })}
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="id-sample-npm" className="text-xs font-medium text-muted-foreground">
              NPM / NIM
            </label>
            <Input
              id="id-sample-npm"
              className="h-9 pointer-coarse:h-11 text-base md:text-xs font-mono"
              value={sampleData.studentNumber}
              onChange={(e) => onUpdateSampleData({ ...sampleData, studentNumber: e.target.value })}
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="id-sample-inst" className="text-xs font-medium text-muted-foreground">
              Nama Kampus
            </label>
            <Input
              id="id-sample-inst"
              className="h-9 pointer-coarse:h-11 text-base md:text-xs"
              value={sampleData.institutionName ?? ''}
              onChange={(e) =>
                onUpdateSampleData({ ...sampleData, institutionName: e.target.value })
              }
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="id-sample-dept" className="text-xs font-medium text-muted-foreground">
              Bidang Penempatan
            </label>
            <Input
              id="id-sample-dept"
              className="h-9 pointer-coarse:h-11 text-base md:text-xs"
              value={sampleData.departmentName ?? ''}
              onChange={(e) =>
                onUpdateSampleData({ ...sampleData, departmentName: e.target.value })
              }
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="id-sample-period" className="text-xs font-medium text-muted-foreground">
              Periode Magang
            </label>
            <Input
              id="id-sample-period"
              className="h-9 pointer-coarse:h-11 text-base md:text-xs"
              value={sampleData.periodText ?? ''}
              onChange={(e) => onUpdateSampleData({ ...sampleData, periodText: e.target.value })}
            />
          </div>
        </div>

        <div className="pt-3 border-t mt-auto">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onBackToEditor}
            className="w-full min-h-9 pointer-coarse:min-h-11 gap-1.5 text-xs"
          >
            <Pencil className="size-3.5" />
            Kembali ke Mode Sunting
          </Button>
        </div>
      </div>
    );
  }

  if (!selectedField) {
    return (
      <div className="flex flex-col h-full">
        <div className="p-3 border-b flex items-center justify-between gap-2 bg-card">
          <div className="min-w-0">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Elemen {activeSide === 'front' ? 'Sisi Depan' : 'Sisi Belakang'} ({fields.length})
            </span>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={onAddCustomText}
            className="h-8 pointer-coarse:h-11 text-xs gap-1 px-2.5 shrink-0"
          >
            <Plus className="size-3.5" />
            Tambah Teks
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {fields.length === 0 ? (
            <div className="p-4 text-center text-xs text-muted-foreground rounded-lg border border-dashed">
              Belum ada elemen pada sisi ini. Klik &ldquo;Tambah Teks&rdquo; untuk menambahkan teks
              tambahan.
            </div>
          ) : (
            fields.map((f) => {
              const isVisible = f.visible !== false;
              return (
                <div
                  key={f.id}
                  className="flex items-center gap-1 rounded-lg hover:bg-muted/70 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onSelectField(f.id)}
                    className="flex-1 min-w-0 min-h-9 pointer-coarse:min-h-11 flex items-center justify-between px-2.5 py-1.5 text-left text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {f.type === 'photo' ? (
                        <User className="size-3.5 shrink-0 text-primary" />
                      ) : f.type === 'logo' ? (
                        <ImageIcon className="size-3.5 shrink-0 text-amber-600" />
                      ) : (
                        <Type className="size-3.5 shrink-0 text-muted-foreground" />
                      )}
                      <span
                        className={`font-medium truncate ${
                          isVisible ? 'text-foreground' : 'text-muted-foreground line-through'
                        }`}
                      >
                        {f.label}
                      </span>
                    </div>
                    <span className="text-[10px] font-mono text-muted-foreground shrink-0 ml-2">
                      {(f.scale * 100).toFixed(0)}%
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleVisibility(f.id)}
                    className="size-8 pointer-coarse:size-11 flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-muted shrink-0"
                    title={isVisible ? 'Sembunyikan elemen' : 'Tampilkan elemen'}
                    aria-label={isVisible ? `Sembunyikan ${f.label}` : `Tampilkan ${f.label}`}
                  >
                    {isVisible ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    );
  }

  const isVisible = selectedField.visible !== false;
  const isMedia = selectedField.type === 'photo' || selectedField.type === 'logo';
  const nudge = (dx: number, dy: number) => {
    onUpdateField({
      ...selectedField,
      xPct: Math.max(0, Math.min(100, Number((selectedField.xPct + dx).toFixed(2)))),
      yPct: Math.max(0, Math.min(100, Number((selectedField.yPct + dy).toFixed(2)))),
    });
  };

  return (
    <div className="flex flex-col h-full overflow-y-auto p-4 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b">
        <span className="text-sm font-bold text-foreground truncate min-w-0">
          {selectedField.label}
        </span>
        <div className="flex items-center gap-1 shrink-0">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onToggleVisibility(selectedField.id)}
            className="size-8 pointer-coarse:size-11 p-0"
            title={isVisible ? 'Sembunyikan elemen' : 'Tampilkan elemen'}
          >
            {isVisible ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
          </Button>
          {selectedField.type === 'custom' && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onDeleteField(selectedField.id)}
              className="size-8 pointer-coarse:size-11 p-0 text-destructive hover:bg-destructive/10"
              title="Hapus elemen"
            >
              <Trash2 className="size-3.5" />
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onSelectField(null)}
            className="size-8 pointer-coarse:size-11 p-0 text-muted-foreground"
            title="Kembali ke daftar elemen"
          >
            <X className="size-4" />
          </Button>
        </div>
      </div>

      {/* Label */}
      <div className="space-y-1.5">
        <label htmlFor="id-field-label" className="text-xs font-semibold text-foreground">
          Nama Label
        </label>
        <Input
          id="id-field-label"
          className="h-9 pointer-coarse:h-11 text-base md:text-xs"
          value={selectedField.label}
          onChange={(e) => onUpdateField({ ...selectedField, label: e.target.value })}
        />
      </div>

      {/* Text Content for system/custom */}
      {!isMedia && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="id-field-text" className="text-xs font-semibold text-foreground">
              Teks / Format
            </label>
            {selectedField.type === 'system' && selectedField.text && (
              <button
                type="button"
                onClick={() => onUpdateField({ ...selectedField, text: '' })}
                className="text-[11px] text-primary hover:underline inline-flex items-center gap-1"
              >
                <RefreshCw className="size-3" /> Otomatis Profil
              </button>
            )}
          </div>
          <Input
            id="id-field-text"
            className="h-9 pointer-coarse:h-11 text-base md:text-xs"
            value={selectedField.text}
            onChange={(e) => onUpdateField({ ...selectedField, text: e.target.value })}
            placeholder={resolveIdCardFieldText({ ...selectedField, text: '' }, sampleData)}
          />
          {selectedField.type === 'system' && (
            <p className="text-[11px] text-muted-foreground">
              Kosongkan untuk otomatis dari profil, atau gunakan variabel seperti{' '}
              <code>{'{studentNumber}'}</code> dan <code>{'{fullName}'}</code>.
            </p>
          )}
        </div>
      )}

      {/* Photo / Logo Dimensions */}
      {isMedia && (
        <div className="space-y-3 rounded-lg border bg-muted/30 p-3">
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label htmlFor="id-field-w" className="text-[11px] font-medium text-muted-foreground">
                Lebar (%)
              </label>
              <Input
                id="id-field-w"
                type="number"
                min={8}
                max={90}
                step={0.5}
                className="h-9 pointer-coarse:h-11 text-base md:text-xs font-mono"
                value={selectedField.widthPct ?? (selectedField.type === 'photo' ? 38 : 26)}
                onChange={(e) =>
                  onUpdateField({
                    ...selectedField,
                    widthPct: Math.max(8, Math.min(90, Number(e.target.value) || 20)),
                  })
                }
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="id-field-h" className="text-[11px] font-medium text-muted-foreground">
                Tinggi (%)
              </label>
              <Input
                id="id-field-h"
                type="number"
                min={6}
                max={80}
                step={0.5}
                className="h-9 pointer-coarse:h-11 text-base md:text-xs font-mono"
                value={selectedField.heightPct ?? (selectedField.type === 'photo' ? 25.5 : 11.5)}
                onChange={(e) =>
                  onUpdateField({
                    ...selectedField,
                    heightPct: Math.max(6, Math.min(80, Number(e.target.value) || 12)),
                  })
                }
              />
            </div>
          </div>

          {selectedField.type === 'photo' && (
            <>
              <div className="space-y-1.5">
                <span className="text-[11px] font-medium text-muted-foreground">
                  Bentuk Bingkai
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { value: 'rounded', label: 'Rounded' },
                      { value: 'circle', label: 'Bulat' },
                      { value: 'square', label: 'Kotak' },
                    ] as Array<{ value: IdCardPhotoShape; label: string }>
                  ).map((opt) => (
                    <Button
                      key={opt.value}
                      type="button"
                      size="sm"
                      variant={selectedField.shape === opt.value ? 'default' : 'outline'}
                      className="h-8 pointer-coarse:h-10 text-xs"
                      onClick={() => onUpdateField({ ...selectedField, shape: opt.value })}
                    >
                      {opt.label}
                    </Button>
                  ))}
                </div>
              </div>

              {selectedField.shape === 'rounded' && (
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-muted-foreground">Radius Sudut</span>
                    <span className="font-mono">{selectedField.borderRadiusPct ?? 12}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={45}
                    value={selectedField.borderRadiusPct ?? 12}
                    onChange={(e) =>
                      onUpdateField({
                        ...selectedField,
                        borderRadiusPct: Number(e.target.value),
                      })
                    }
                    className="w-full accent-primary"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label
                    htmlFor="id-photo-bw"
                    className="text-[11px] font-medium text-muted-foreground"
                  >
                    Tebal Garis (pt)
                  </label>
                  <Input
                    id="id-photo-bw"
                    type="number"
                    min={0}
                    max={6}
                    step={0.5}
                    className="h-9 pointer-coarse:h-11 text-base md:text-xs font-mono"
                    value={selectedField.borderWidth ?? 1.5}
                    onChange={(e) =>
                      onUpdateField({
                        ...selectedField,
                        borderWidth: Math.max(0, Math.min(6, Number(e.target.value) || 0)),
                      })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="id-photo-bc"
                    className="text-[11px] font-medium text-muted-foreground"
                  >
                    Warna Garis
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      id="id-photo-bc"
                      type="color"
                      value={selectedField.borderColor || '#0077b6'}
                      onChange={(e) =>
                        onUpdateField({ ...selectedField, borderColor: e.target.value })
                      }
                      className="h-9 w-10 rounded border bg-background p-0.5 cursor-pointer"
                    />
                    <span className="text-[11px] font-mono text-muted-foreground">
                      {selectedField.borderColor || '#0077b6'}
                    </span>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Scale */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-foreground">Skala Ukuran</span>
          <span className="font-mono text-muted-foreground">
            {(selectedField.scale * 100).toFixed(0)}%
          </span>
        </div>
        <input
          type="range"
          min={0.5}
          max={2.2}
          step={0.05}
          value={selectedField.scale}
          onChange={(e) => onUpdateField({ ...selectedField, scale: Number(e.target.value) })}
          className="w-full accent-primary"
        />
      </div>

      {/* Text Style Controls */}
      {!isMedia && (
        <>
          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-foreground">Gaya & Perataan</span>
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant={selectedField.bold ? 'default' : 'outline'}
                className="h-8 pointer-coarse:h-10 px-2.5"
                onClick={() => onUpdateField({ ...selectedField, bold: !selectedField.bold })}
                title="Tebal"
              >
                <Bold className="size-3.5" />
              </Button>
              <Button
                type="button"
                size="sm"
                variant={selectedField.italic ? 'default' : 'outline'}
                className="h-8 pointer-coarse:h-10 px-2.5"
                onClick={() => onUpdateField({ ...selectedField, italic: !selectedField.italic })}
                title="Miring"
              >
                <Italic className="size-3.5" />
              </Button>
              <Button
                type="button"
                size="sm"
                variant={selectedField.uppercase ? 'default' : 'outline'}
                className="h-8 pointer-coarse:h-10 px-2.5 text-xs font-semibold"
                onClick={() =>
                  onUpdateField({ ...selectedField, uppercase: !selectedField.uppercase })
                }
                title="Huruf Kapital"
              >
                AA
              </Button>
              <div className="h-5 w-px bg-border mx-0.5" />
              {(
                [
                  { v: 'left', Icon: AlignLeft },
                  { v: 'center', Icon: AlignCenter },
                  { v: 'right', Icon: AlignRight },
                ] as const
              ).map(({ v, Icon }) => (
                <Button
                  key={v}
                  type="button"
                  size="sm"
                  variant={(selectedField.align ?? 'center') === v ? 'default' : 'outline'}
                  className="h-8 pointer-coarse:h-10 px-2.5"
                  onClick={() => onUpdateField({ ...selectedField, align: v })}
                >
                  <Icon className="size-3.5" />
                </Button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
              <Palette className="size-3.5" /> Warna Teks
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {COLOR_PRESETS.map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => onUpdateField({ ...selectedField, color: preset.value })}
                  title={preset.label}
                  className={`size-7 rounded-full border transition-transform ${
                    selectedField.color?.toLowerCase() === preset.value
                      ? 'ring-2 ring-primary ring-offset-2 scale-105'
                      : 'border-border'
                  }`}
                  style={{ background: preset.value }}
                />
              ))}
              <input
                type="color"
                value={selectedField.color || '#0b2d4d'}
                onChange={(e) => onUpdateField({ ...selectedField, color: e.target.value })}
                className="size-7 rounded border bg-background p-0.5 cursor-pointer"
                aria-label="Pilih warna kustom"
              />
            </div>
          </div>
        </>
      )}

      {/* Fine Position Controls */}
      <div className="space-y-2 pt-2 border-t">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-foreground">Posisi Presisi (%)</span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onUpdateField({ ...selectedField, xPct: 50 })}
            className="h-7 text-[11px] px-2 text-primary"
          >
            Tengah Horizontal
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label htmlFor="id-pos-x" className="text-[11px] text-muted-foreground">
              X (%)
            </label>
            <Input
              id="id-pos-x"
              type="number"
              min={0}
              max={100}
              step={0.5}
              className="h-9 pointer-coarse:h-11 text-base md:text-xs font-mono"
              value={selectedField.xPct}
              onChange={(e) =>
                onUpdateField({
                  ...selectedField,
                  xPct: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                })
              }
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="id-pos-y" className="text-[11px] text-muted-foreground">
              Y (%)
            </label>
            <Input
              id="id-pos-y"
              type="number"
              min={0}
              max={100}
              step={0.5}
              className="h-9 pointer-coarse:h-11 text-base md:text-xs font-mono"
              value={selectedField.yPct}
              onChange={(e) =>
                onUpdateField({
                  ...selectedField,
                  yPct: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                })
              }
            />
          </div>
        </div>

        <div className="flex items-center justify-center gap-1.5 pt-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="size-8 pointer-coarse:size-10 p-0"
            onClick={() => nudge(-0.5, 0)}
            aria-label="Geser kiri"
          >
            <ArrowLeft className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="size-8 pointer-coarse:size-10 p-0"
            onClick={() => nudge(0, -0.5)}
            aria-label="Geser atas"
          >
            <ArrowUp className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="size-8 pointer-coarse:size-10 p-0"
            onClick={() => nudge(0, 0.5)}
            aria-label="Geser bawah"
          >
            <ArrowDown className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="size-8 pointer-coarse:size-10 p-0"
            onClick={() => nudge(0.5, 0)}
            aria-label="Geser kanan"
          >
            <ArrowRight className="size-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}

// ─── Main ID Card Drag Editor ───────────────────────────────────────────────

export function IdCardDragEditor({
  officeName,
  frontTemplateUrl,
  backTemplateUrl,
  initialFrontLayout,
  initialBackLayout,
  isSaving = false,
  onSaveLayout,
}: IdCardDragEditorProps) {
  const canvasRef = useRef<HTMLDivElement>(null);
  const [activeSide, setActiveSide] = useState<IdCardSide>('front');
  const [activeTab, setActiveTab] = useState<'editor' | 'preview'>('editor');
  const [frontFields, setFrontFields] = useState<IdCardLayoutField[]>(initialFrontLayout);
  const [backFields, setBackFields] = useState<IdCardLayoutField[]>(initialBackLayout);
  const [savedSnapshot, setSavedSnapshot] = useState(() => ({
    front: initialFrontLayout,
    back: initialBackLayout,
  }));
  const [selectedFieldId, setSelectedFieldId] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [canvasWidth, setCanvasWidth] = useState(340);
  const [sampleData, setSampleData] = useState<IdCardPreviewData>(SAMPLE_ID_CARD_DATA);

  useEffect(() => {
    setFrontFields(initialFrontLayout);
    setBackFields(initialBackLayout);
    setSavedSnapshot({ front: initialFrontLayout, back: initialBackLayout });
  }, [initialFrontLayout, initialBackLayout]);

  useEffect(() => {
    if (activeTab !== 'editor') return;
    const el = canvasRef.current;
    if (!el) return;
    const update = () => {
      if (el.offsetWidth > 0) setCanvasWidth(el.offsetWidth);
    };
    update();
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 0) setCanvasWidth(entry.contentRect.width);
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [activeTab]);

  const currentFields = activeSide === 'front' ? frontFields : backFields;
  const setCurrentFields = useCallback(
    (updater: (prev: IdCardLayoutField[]) => IdCardLayoutField[]) => {
      if (activeSide === 'front') {
        setFrontFields(updater);
      } else {
        setBackFields(updater);
      }
      setJustSaved(false);
    },
    [activeSide],
  );

  const handlePositionChange = useCallback(
    (id: string, xPct: number, yPct: number) => {
      setCurrentFields((prev) => prev.map((f) => (f.id === id ? { ...f, xPct, yPct } : f)));
    },
    [setCurrentFields],
  );

  const handleUpdateField = useCallback(
    (updated: IdCardLayoutField) => {
      setCurrentFields((prev) => prev.map((f) => (f.id === updated.id ? updated : f)));
    },
    [setCurrentFields],
  );

  const handleToggleVisibility = useCallback(
    (id: string) => {
      setCurrentFields((prev) =>
        prev.map((f) => (f.id === id ? { ...f, visible: f.visible === false } : f)),
      );
    },
    [setCurrentFields],
  );

  const handleAddCustomText = useCallback(() => {
    const newId = `custom_${Date.now()}`;
    const customCount = currentFields.filter((f) => f.type === 'custom').length + 1;
    const newField: IdCardLayoutField = {
      id: newId,
      label: `Teks ${activeSide === 'front' ? 'Depan' : 'Belakang'} ${customCount}`,
      type: 'custom',
      xPct: 50,
      yPct: activeSide === 'front' ? 65 : 90,
      scale: 1,
      baseEm: 0.85,
      maxWidthPct: 84,
      visible: true,
      text: 'Teks Baru',
      color: activeSide === 'front' ? '#0b2d4d' : '#ffffff',
      bold: false,
      italic: false,
      uppercase: false,
      align: 'center',
    };
    setCurrentFields((prev) => [...prev, newField]);
    setSelectedFieldId(newId);
    toast.success('Elemen teks ditambahkan');
  }, [activeSide, currentFields, setCurrentFields]);

  const handleDeleteField = useCallback(
    (id: string) => {
      setCurrentFields((prev) => prev.filter((f) => f.id !== id));
      setSelectedFieldId(null);
      toast.info('Elemen dihapus');
    },
    [setCurrentFields],
  );

  const handleResetCurrentSide = () => {
    if (activeSide === 'front') {
      setFrontFields(DEFAULT_ID_CARD_FRONT_FIELDS.map((f) => ({ ...f })));
    } else {
      setBackFields(DEFAULT_ID_CARD_BACK_FIELDS.map((f) => ({ ...f })));
    }
    setSelectedFieldId(null);
    setJustSaved(false);
    toast.info(
      `Tata letak sisi ${activeSide === 'front' ? 'depan' : 'belakang'} dikembalikan ke default`,
    );
  };

  const handleUndo = () => {
    setFrontFields(savedSnapshot.front.map((f) => ({ ...f })));
    setBackFields(savedSnapshot.back.map((f) => ({ ...f })));
    setSelectedFieldId(null);
    setJustSaved(false);
  };

  const handleSave = async () => {
    try {
      await onSaveLayout({ frontLayout: frontFields, backLayout: backFields });
      setSavedSnapshot({
        front: frontFields.map((f) => ({ ...f })),
        back: backFields.map((f) => ({ ...f })),
      });
      setJustSaved(true);
      setTimeout(() => setJustSaved(false), 2500);
    } catch {
      // error ditangani oleh parent toast
    }
  };

  const selectedField = currentFields.find((f) => f.id === selectedFieldId) ?? null;
  const hasChanges =
    JSON.stringify(frontFields) !== JSON.stringify(savedSnapshot.front) ||
    JSON.stringify(backFields) !== JSON.stringify(savedSnapshot.back);

  const activeTemplateSrc = resolveIdCardMediaUrl(
    activeSide === 'front' ? frontTemplateUrl : backTemplateUrl,
    ID_CARD_DEFAULT_TEMPLATE_URLS[activeSide],
  );

  const inspectorProps: InspectorProps = {
    activeSide,
    activeTab,
    fields: currentFields,
    selectedField,
    sampleData,
    onSelectField: setSelectedFieldId,
    onUpdateField: handleUpdateField,
    onToggleVisibility: handleToggleVisibility,
    onAddCustomText: handleAddCustomText,
    onDeleteField: handleDeleteField,
    onUpdateSampleData: setSampleData,
    onBackToEditor: () => setActiveTab('editor'),
  };

  return (
    <div
      className={`flex flex-col h-full bg-background ${isFullscreen ? 'fixed inset-0 z-[49]' : ''}`}
    >
      {/* Top Toolbar */}
      <header className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2.5 border-b bg-card shrink-0">
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="ghost" size="sm" className="h-9 pointer-coarse:h-11 gap-1.5">
            <Link href="/hr_admin/id-card-setting">
              <ArrowLeft className="size-4" />
              <span className="hidden sm:inline">Kembali</span>
            </Link>
          </Button>

          <div className="h-5 w-px bg-border hidden sm:block" />

          {/* Side Switcher (Depan / Belakang) */}
          <div className="inline-flex rounded-lg border bg-muted/50 p-0.5">
            <button
              type="button"
              onClick={() => {
                setActiveSide('front');
                setSelectedFieldId(null);
              }}
              className={`min-h-8 pointer-coarse:min-h-10 px-3 rounded-md text-xs font-medium transition-colors ${
                activeSide === 'front'
                  ? 'bg-background text-foreground shadow-2xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Sisi Depan
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveSide('back');
                setSelectedFieldId(null);
              }}
              className={`min-h-8 pointer-coarse:min-h-10 px-3 rounded-md text-xs font-medium transition-colors ${
                activeSide === 'back'
                  ? 'bg-background text-foreground shadow-2xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Sisi Belakang
            </button>
          </div>

          {/* Editor / Preview Switcher */}
          <div className="inline-flex rounded-lg border bg-muted/50 p-0.5">
            <button
              type="button"
              onClick={() => setActiveTab('editor')}
              className={`min-h-8 pointer-coarse:min-h-10 px-2.5 rounded-md text-xs font-medium inline-flex items-center gap-1 transition-colors ${
                activeTab === 'editor'
                  ? 'bg-background text-foreground shadow-2xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Pencil className="size-3.5" />
              <span>Editor</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('preview')}
              className={`min-h-8 pointer-coarse:min-h-10 px-2.5 rounded-md text-xs font-medium inline-flex items-center gap-1 transition-colors ${
                activeTab === 'preview'
                  ? 'bg-background text-foreground shadow-2xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Eye className="size-3.5" />
              <span>Preview</span>
            </button>
          </div>

          {officeName && (
            <Badge variant="outline" className="hidden md:inline-flex text-xs">
              {officeName}
            </Badge>
          )}
        </div>

        {/* Right Actions */}
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setMobileInspectorOpen(true)}
            className="xl:hidden h-9 pointer-coarse:h-11 gap-1.5 text-xs"
          >
            <SlidersHorizontal className="size-3.5" />
            <span>Properti</span>
          </Button>

          {hasChanges && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleUndo}
              className="h-9 pointer-coarse:h-11 gap-1 text-xs"
              title="Batalkan perubahan"
            >
              <Undo2 className="size-3.5" />
              <span className="hidden md:inline">Batal</span>
            </Button>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleResetCurrentSide}
            className="h-9 pointer-coarse:h-11 gap-1 text-xs"
            title="Reset sisi aktif ke default"
          >
            <RotateCcw className="size-3.5" />
            <span className="hidden md:inline">Reset</span>
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setIsFullscreen((v) => !v)}
            className="hidden sm:inline-flex size-9 p-0"
            title={isFullscreen ? 'Keluar layar penuh' : 'Layar penuh'}
          >
            {isFullscreen ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
          </Button>

          <Button
            type="button"
            size="sm"
            disabled={isSaving}
            onClick={handleSave}
            className={`h-9 pointer-coarse:h-11 gap-1.5 text-xs ${
              justSaved ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : ''
            }`}
          >
            {justSaved ? <Check className="size-3.5" /> : <Save className="size-3.5" />}
            <span>{isSaving ? 'Menyimpan...' : justSaved ? 'Tersimpan' : 'Simpan Layout'}</span>
          </Button>
        </div>
      </header>

      {/* Main Workspace */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Canvas Area */}
        <div
          className="flex-1 overflow-auto bg-muted/40 p-4 sm:p-8 flex flex-col items-center justify-center"
          onClick={() => setSelectedFieldId(null)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setSelectedFieldId(null);
          }}
        >
          {activeTab === 'editor' ? (
            <div className="w-full max-w-[360px] sm:max-w-[400px] space-y-3">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span className="font-medium text-foreground inline-flex items-center gap-1.5">
                  <FlipHorizontal2 className="size-3.5 text-primary" />
                  {activeSide === 'front'
                    ? 'Sisi Depan (55 × 85 mm)'
                    : 'Sisi Belakang (55 × 85 mm)'}
                </span>
                <span className="font-mono text-[11px]">Seret handle untuk memindahkan</span>
              </div>

              <div
                ref={canvasRef}
                className="relative w-full aspect-[55/85] overflow-hidden rounded-xl border-2 border-border bg-white shadow-lg"
                style={{ fontSize: `${canvasWidth * ID_CARD_EM_RATIO}px` }}
              >
                <img
                  src={activeTemplateSrc}
                  alt={activeSide === 'front' ? 'Template Depan' : 'Template Belakang'}
                  className="absolute inset-0 h-full w-full object-cover pointer-events-none select-none"
                  draggable={false}
                />

                {/* Center Vertical Guide when an element is selected */}
                {selectedField && (
                  <div className="pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2 border-l border-dashed border-primary/40" />
                )}

                {currentFields.map((field) => (
                  <DraggableCardField
                    key={field.id}
                    field={field}
                    canvasRef={canvasRef}
                    canvasWidth={canvasWidth}
                    isSelected={field.id === selectedFieldId}
                    onSelect={(id) => setSelectedFieldId(id)}
                    onPositionChange={handlePositionChange}
                    sampleData={sampleData}
                  />
                ))}
              </div>
            </div>
          ) : (
            <div className="w-full max-w-3xl">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 items-start justify-items-center">
                <div className="w-full max-w-[300px] space-y-2">
                  <div className="text-center text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Sisi Depan (Halaman 1)
                  </div>
                  <IdCardCanvas
                    side="front"
                    templateUrl={frontTemplateUrl}
                    fields={frontFields}
                    data={sampleData}
                  />
                </div>
                <div className="w-full max-w-[300px] space-y-2">
                  <div className="text-center text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Sisi Belakang (Halaman 2)
                  </div>
                  <IdCardCanvas
                    side="back"
                    templateUrl={backTemplateUrl}
                    fields={backFields}
                    data={sampleData}
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Desktop Sidebar Inspector */}
        <aside className="hidden xl:flex w-80 shrink-0 border-l bg-card flex-col">
          <IdCardInspector {...inspectorProps} />
        </aside>
      </div>

      {/* Mobile / Tablet Inspector Sheet */}
      <Sheet open={mobileInspectorOpen} onOpenChange={setMobileInspectorOpen}>
        <SheetContent side="right" className="w-[320px] sm:w-[360px] p-0 flex flex-col">
          <SheetHeader className="sr-only">
            <SheetTitle>Inspector Properti ID Card</SheetTitle>
            <SheetDescription>Atur elemen, posisi, dan gaya ID Card</SheetDescription>
          </SheetHeader>
          <IdCardInspector {...inspectorProps} />
        </SheetContent>
      </Sheet>
    </div>
  );
}
