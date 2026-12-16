'use client';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/atoms/alert-dialog';
import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import { Input } from '@/components/atoms/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/atoms/select';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/atoms/sheet';
import { NumericFieldInput } from '@/components/organisms/builder/NumericFieldInput';
import { clampPct } from '@/components/organisms/builder/canvas-math';
import { useBuilderKeyboard } from '@/components/organisms/builder/useBuilderKeyboard';
import { useCanvasDrag } from '@/components/organisms/builder/useCanvasDrag';
import {
  useUndoHistory,
  useUnsavedChangesWarning,
} from '@/components/organisms/builder/useUndoHistory';
import {
  CERTIFICATE_COLOR_PRESETS,
  CERTIFICATE_DEFAULT_TEMPLATE_URL,
  CERTIFICATE_EM_RATIO,
  CERTIFICATE_MAX_FIELDS,
  type CertificateFieldItem,
  type CertificateSampleData,
  DEFAULT_CERTIFICATE_FIELDS,
  resolveCertificateFieldText,
  resolveCertificateTemplateUrl,
  sanitizeCertificateFields,
} from '@/utils/certificate-layout';
import {
  AlertTriangle,
  AlignHorizontalJustifyCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bold,
  Check,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  FileCheck,
  GripVertical,
  Italic,
  Maximize2,
  Minimize2,
  Palette,
  Pencil,
  Plus,
  Redo2,
  RefreshCw,
  Save,
  SlidersHorizontal,
  Trash2,
  Type,
  Undo2,
  X,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { QRCodeSVG } from 'qrcode.react';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';

// Re-export kompatibel untuk pemanggil lama
export type FieldItem = CertificateFieldItem;
export type SampleData = CertificateSampleData;
export const DEFAULT_FIELDS = DEFAULT_CERTIFICATE_FIELDS;

const CANVAS_FONT_FAMILY = 'Helvetica, Arial, sans-serif';
const LETTER_SPACING_OPTIONS = [
  { label: 'Normal (0em)', value: 'normal' },
  { label: 'Halus (0.04em)', value: '0.04em' },
  { label: 'Sedang (0.08em)', value: '0.08em' },
  { label: 'Lebar (0.16em)', value: '0.16em' },
  { label: 'Judul (0.22em)', value: '0.22em' },
] as const;

export interface CertificateDragEditorProps {
  scopeKey?: string;
  backHref?: string;
  officeName?: string;
  isLayoutInherited?: boolean;
  templateUrl?: string;
  templateFileName?: string;
  initialFields?: CertificateFieldItem[];
  signerName?: string;
  signerRole?: string;
  certificateNumber?: string;
  internName?: string;
  internNim?: string;
  institutionName?: string;
  departmentName?: string;
  unitName?: string;
  cityName?: string;
  periodText?: string;
  issueDateText?: string;
  gradeText?: string;
  verificationCode?: string;
  isSaving?: boolean;
  onLayoutSaved?: (fields: CertificateFieldItem[]) => Promise<void> | void;
}

function generateCustomFieldId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `custom_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `custom_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

// ─── Canvas Element Content (Shared 100% between Editor & Preview) ────────────

function CertificateElementVisual({
  field,
  sampleData,
  isEditor,
}: {
  field: CertificateFieldItem;
  sampleData: CertificateSampleData;
  isEditor: boolean;
}) {
  if (field.type === 'qr') {
    const boxEm = 5 * field.scale;
    const padEm = 0.42 * field.scale;
    return (
      <div
        className="mx-auto rounded-[0.25em] border border-slate-200 bg-white shadow-2xs pointer-events-none"
        style={{
          width: `${boxEm}em`,
          height: `${boxEm}em`,
          padding: `${padEm}em`,
        }}
      >
        <QRCodeSVG
          value={sampleData.verificationUrl}
          className="size-full block"
          level="M"
          fgColor="#0f172a"
          bgColor="#ffffff"
        />
      </div>
    );
  }

  const displayText = resolveCertificateFieldText(field, sampleData);
  const baseEm = field.baseEm ?? 0.85;
  const isEmptyCustom = field.type === 'custom' && !displayText.trim();

  if (isEmptyCustom && !isEditor) {
    return null;
  }

  return (
    <span
      className="block pointer-events-none"
      style={{
        fontFamily: CANVAS_FONT_FAMILY,
        fontSize: `${baseEm * field.scale}em`,
        fontWeight: field.bold ? 700 : 400,
        fontStyle: field.italic ? 'italic' : 'normal',
        textTransform: field.uppercase ? 'uppercase' : 'none',
        letterSpacing: field.letterSpacing || 'normal',
        color: isEmptyCustom ? '#94a3b8' : field.color || '#0b2d4d',
        textAlign: field.align || 'center',
        lineHeight: 1.3,
        whiteSpace: 'pre-wrap',
        wordBreak: 'break-word',
        opacity: isEmptyCustom ? 0.65 : 1,
      }}
    >
      {isEmptyCustom ? `[${field.label}]` : displayText}
    </span>
  );
}

// ─── Sidebar Property Editor (Mode Editor) ────────────────────────────────────

interface FieldSidebarProps {
  field: CertificateFieldItem | null;
  fields: CertificateFieldItem[];
  sampleData: CertificateSampleData;
  onUpdateFieldLive: (updated: CertificateFieldItem) => void;
  onCommitLive: () => void;
  onUpdateField: (updated: CertificateFieldItem) => void;
  onToggleVisibility: (id: string) => void;
  onAddField: () => void;
  onDeleteField: (id: string) => void;
  onSelectField: (id: string) => void;
  onClose: () => void;
  inSheet?: boolean;
}

function FieldSidebar({
  field,
  fields,
  sampleData,
  onUpdateFieldLive,
  onCommitLive,
  onUpdateField,
  onToggleVisibility,
  onAddField,
  onDeleteField,
  onSelectField,
  onClose,
  inSheet = false,
}: FieldSidebarProps) {
  const uid = useId();

  if (!field) {
    return (
      <div className="flex flex-col h-full">
        <div
          className={`p-3 border-b flex items-center justify-between gap-2 bg-card ${
            inSheet ? 'pr-12' : ''
          }`}
        >
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Daftar Elemen ({fields.length}/{CERTIFICATE_MAX_FIELDS})
          </span>
          <Button
            type="button"
            size="sm"
            onClick={onAddField}
            disabled={fields.length >= CERTIFICATE_MAX_FIELDS}
            className="h-8 pointer-coarse:h-11 text-xs gap-1 px-2.5"
          >
            <Plus className="size-3.5" />
            Tambah Teks
          </Button>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {fields.map((f) => {
            const isHidden = f.visible === false;
            return (
              <div
                key={f.id}
                className="flex items-center gap-1 rounded-lg hover:bg-muted transition-colors pr-1"
              >
                <button
                  type="button"
                  onClick={() => onSelectField(f.id)}
                  className="flex-1 min-w-0 min-h-9 pointer-coarse:min-h-11 flex items-center justify-between p-2 text-left text-xs"
                >
                  <div className="flex items-center gap-2 truncate">
                    <div
                      className="size-2.5 rounded-full shrink-0"
                      style={{
                        background: f.type === 'qr' ? '#0b2d4d' : f.color || '#0077b6',
                        opacity: isHidden ? 0.35 : 1,
                      }}
                    />
                    <span
                      className={`font-medium truncate ${
                        isHidden ? 'text-muted-foreground line-through' : 'text-foreground'
                      }`}
                    >
                      {f.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 text-muted-foreground font-mono text-[10px]">
                    {f.type === 'custom' && (
                      <span className="bg-primary/10 text-primary px-1.5 py-0.5 rounded text-[9px] font-sans">
                        Kustom
                      </span>
                    )}
                    <span>{(f.scale * 100).toFixed(0)}%</span>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleVisibility(f.id)}
                  className="size-8 pointer-coarse:size-10 flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-background shrink-0"
                  title={isHidden ? 'Tampilkan elemen' : 'Sembunyikan elemen'}
                  aria-label={isHidden ? `Tampilkan ${f.label}` : `Sembunyikan ${f.label}`}
                >
                  {isHidden ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  const isCustom = field.type === 'custom';
  const isHidden = field.visible === false;
  const defaultText = resolveCertificateFieldText({ ...field, text: '' }, sampleData);
  const maxWidthValue = field.maxWidthPct ?? (field.id === 'body' ? 68 : 84);

  return (
    <div className="flex flex-col h-full overflow-y-auto p-4 space-y-5">
      {/* Header */}
      <div
        className={`flex items-center justify-between gap-2 pb-2 border-b ${inSheet ? 'pr-8' : ''}`}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <div
            className="size-3 rounded-full shrink-0"
            style={{ background: field.type === 'qr' ? '#0b2d4d' : field.color || '#0077b6' }}
          />
          <span className="text-sm font-bold text-foreground truncate min-w-0">{field.label}</span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onToggleVisibility(field.id)}
            className="size-8 pointer-coarse:size-11 p-0 text-muted-foreground hover:text-foreground"
            title={isHidden ? 'Tampilkan Elemen' : 'Sembunyikan Elemen'}
          >
            {isHidden ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
          </Button>
          {isCustom && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onDeleteField(field.id)}
              className="size-8 pointer-coarse:size-11 p-0 text-destructive hover:bg-destructive/10"
              title="Hapus Elemen"
            >
              <Trash2 className="size-3.5" />
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="size-8 pointer-coarse:size-11 p-0 text-muted-foreground"
            title="Kembali ke Daftar Elemen"
          >
            <X className="size-4" />
          </Button>
        </div>
      </div>

      {isHidden && (
        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-2.5 text-[11px] text-amber-800 dark:text-amber-200 flex items-center justify-between gap-2">
          <span>Elemen ini sedang disembunyikan dari cetakan PDF.</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onToggleVisibility(field.id)}
            className="h-7 text-[11px] px-2 shrink-0"
          >
            Tampilkan
          </Button>
        </div>
      )}

      {/* Edit Label Name */}
      <div className="space-y-1.5">
        <label htmlFor={`${uid}-label`} className="text-xs font-semibold text-foreground">
          Nama Label Elemen
        </label>
        <Input
          id={`${uid}-label`}
          className="h-9 pointer-coarse:h-11 text-base md:text-xs"
          value={field.label}
          onChange={(e) => onUpdateField({ ...field, label: e.target.value })}
          placeholder="Nama label"
        />
      </div>

      {/* Edit Text Content (if not QR) */}
      {field.type !== 'qr' && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor={`${uid}-text`} className="text-xs font-semibold text-foreground">
              Isi Teks
            </label>
            {field.text && field.type === 'system' && (
              <button
                type="button"
                onClick={() => onUpdateField({ ...field, text: '' })}
                className="text-[10px] text-primary hover:underline flex items-center gap-0.5"
              >
                <RefreshCw className="size-2.5" /> Pakai Data Dinamis
              </button>
            )}
          </div>
          {field.id === 'body' || field.type === 'custom' ? (
            <textarea
              id={`${uid}-text`}
              className="w-full rounded-md border border-input bg-background p-2 text-base md:text-xs min-h-[76px] resize-y focus:outline-none focus:ring-1 focus:ring-ring"
              value={field.text}
              onChange={(e) => onUpdateField({ ...field, text: e.target.value })}
              placeholder={defaultText || 'Ketik teks di sini (mendukung baris baru)...'}
            />
          ) : (
            <Input
              id={`${uid}-text`}
              className="h-9 pointer-coarse:h-11 text-base md:text-xs"
              value={field.text}
              onChange={(e) => onUpdateField({ ...field, text: e.target.value })}
              placeholder={defaultText}
            />
          )}
          {field.type === 'system' && !field.text && (
            <p className="text-[10px] text-muted-foreground italic break-words">
              Data otomatis: &quot;{defaultText}&quot;
            </p>
          )}
          <p className="text-[10px] text-muted-foreground leading-relaxed">
            Placeholder: <code>{'{internName}'}</code>, <code>{'{studentNumber}'}</code>,{' '}
            <code>{'{certificateNumber}'}</code>, <code>{'{departmentName}'}</code>,{' '}
            <code>{'{unitName}'}</code>, <code>{'{period}'}</code>, <code>{'{grade}'}</code>.
          </p>
        </div>
      )}

      {/* Color Picker & Presets (if not QR) */}
      {field.type !== 'qr' && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label
              htmlFor={`${uid}-color`}
              className="text-xs font-semibold text-foreground flex items-center gap-1.5"
            >
              <Palette className="size-3.5 text-primary" />
              Warna Teks
            </label>
            <div className="flex items-center gap-1.5">
              <input
                id={`${uid}-color`}
                type="color"
                value={field.color || '#0b2d4d'}
                onChange={(e) => onUpdateFieldLive({ ...field, color: e.target.value })}
                onBlur={onCommitLive}
                className="size-7 rounded border border-border cursor-pointer p-0 bg-transparent"
                title="Pilih warna kustom"
              />
              <span className="font-mono text-[10px] text-muted-foreground uppercase">
                {field.color || '#0b2d4d'}
              </span>
            </div>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {CERTIFICATE_COLOR_PRESETS.map((preset) => (
              <button
                key={preset.value}
                type="button"
                onClick={() => onUpdateField({ ...field, color: preset.value })}
                className={`flex items-center gap-1 p-1.5 rounded border text-[10px] transition-all ${
                  field.color?.toLowerCase() === preset.value
                    ? 'border-primary ring-1 ring-primary bg-primary/5 font-semibold'
                    : 'border-border hover:bg-muted'
                }`}
              >
                <div
                  className="size-3 rounded-full border border-black/20 shrink-0"
                  style={{ background: preset.value }}
                />
                <span className="truncate">{preset.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Scale Control */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label
            htmlFor={`${uid}-scale`}
            className="text-xs font-semibold text-foreground flex items-center gap-1.5"
          >
            <Type className="size-3.5 text-primary" />
            {field.type === 'qr' ? 'Skala Ukuran QR' : 'Ukuran Huruf'}
          </label>
          <span className="font-mono text-xs font-bold text-primary">
            {(field.scale * 100).toFixed(0)}%
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              onUpdateField({
                ...field,
                scale: Math.max(0.4, Number((field.scale - 0.05).toFixed(2))),
              })
            }
            className="size-8 pointer-coarse:size-11 p-0"
            title="Perkecil"
          >
            <ChevronDown className="size-3.5" />
          </Button>
          <input
            id={`${uid}-scale`}
            type="range"
            min={0.4}
            max={2.5}
            step={0.05}
            value={field.scale}
            onChange={(e) =>
              onUpdateFieldLive({ ...field, scale: Number.parseFloat(e.target.value) })
            }
            onPointerUp={onCommitLive}
            onBlur={onCommitLive}
            className="flex-1 h-1.5 accent-primary cursor-pointer"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              onUpdateField({
                ...field,
                scale: Math.min(2.5, Number((field.scale + 0.05).toFixed(2))),
              })
            }
            className="size-8 pointer-coarse:size-11 p-0"
            title="Perbesar"
          >
            <ChevronUp className="size-3.5" />
          </Button>
        </div>
      </div>

      {/* Text Max Width & Letter Spacing */}
      {field.type !== 'qr' && (
        <div className="space-y-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor={`${uid}-maxw`} className="text-xs font-semibold text-foreground">
                Lebar Area Teks (%)
              </label>
              <span className="font-mono text-xs font-semibold text-muted-foreground">
                {Math.round(maxWidthValue)}%
              </span>
            </div>
            <input
              id={`${uid}-maxw`}
              type="range"
              min={15}
              max={96}
              step={1}
              value={maxWidthValue}
              onChange={(e) =>
                onUpdateFieldLive({ ...field, maxWidthPct: Number.parseInt(e.target.value, 10) })
              }
              onPointerUp={onCommitLive}
              onBlur={onCommitLive}
              className="w-full h-1.5 accent-primary cursor-pointer"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor={`${uid}-tracking`} className="text-xs font-semibold text-foreground">
              Spasi Antarhuruf
            </label>
            <Select
              value={field.letterSpacing || 'normal'}
              onValueChange={(val) =>
                onUpdateField({
                  ...field,
                  letterSpacing: val === 'normal' ? undefined : val,
                })
              }
            >
              <SelectTrigger id={`${uid}-tracking`} className="h-9 pointer-coarse:h-11 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {LETTER_SPACING_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      )}

      {/* Font Style: Bold, Italic, Uppercase, Align */}
      {field.type !== 'qr' && (
        <div className="space-y-1.5">
          <span className="text-xs font-semibold text-foreground">Gaya &amp; Format Teks</span>
          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              type="button"
              variant={field.bold ? 'default' : 'outline'}
              size="sm"
              onClick={() => onUpdateField({ ...field, bold: !field.bold })}
              className="h-8 pointer-coarse:h-11 px-2.5 text-xs gap-1"
              title="Tebal"
            >
              <Bold className="size-3.5" />
              <span>Tebal</span>
            </Button>

            <Button
              type="button"
              variant={field.italic ? 'default' : 'outline'}
              size="sm"
              onClick={() => onUpdateField({ ...field, italic: !field.italic })}
              className="h-8 pointer-coarse:h-11 px-2.5 text-xs gap-1"
              title="Miring"
            >
              <Italic className="size-3.5" />
              <span>Miring</span>
            </Button>

            <Button
              type="button"
              variant={field.uppercase ? 'default' : 'outline'}
              size="sm"
              onClick={() => onUpdateField({ ...field, uppercase: !field.uppercase })}
              className="h-8 pointer-coarse:h-11 px-2.5 text-xs gap-1 font-mono font-bold"
              title="Huruf Besar (UPPERCASE)"
            >
              TT
            </Button>

            <div className="flex items-center rounded-md border border-input p-0.5 ml-auto">
              <button
                type="button"
                onClick={() => onUpdateField({ ...field, align: 'left' })}
                className={`p-1.5 pointer-coarse:p-2.5 rounded ${
                  field.align === 'left'
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
                title="Rata Kiri"
              >
                <AlignLeft className="size-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onUpdateField({ ...field, align: 'center' })}
                className={`p-1.5 pointer-coarse:p-2.5 rounded ${
                  !field.align || field.align === 'center'
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
                title="Rata Tengah"
              >
                <AlignHorizontalJustifyCenter className="size-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onUpdateField({ ...field, align: 'right' })}
                className={`p-1.5 pointer-coarse:p-2.5 rounded ${
                  field.align === 'right'
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
                title="Rata Kanan"
              >
                <AlignRight className="size-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Position & Fine-Tuning */}
      <div className="space-y-3 rounded-lg bg-muted/30 border p-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-foreground">Posisi Koordinat (%)</span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onUpdateField({ ...field, xPct: 50 })}
            className="h-6 px-2 text-[10px] text-primary"
          >
            Tengah X (50%)
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label htmlFor={`${uid}-x`} className="text-[11px] text-muted-foreground font-mono">
              X (%)
            </label>
            <NumericFieldInput
              id={`${uid}-x`}
              value={field.xPct}
              min={0}
              max={100}
              step={0.5}
              decimals={1}
              className="h-8 pointer-coarse:h-10 text-xs font-mono"
              onChangeValue={(nextX) => onUpdateField({ ...field, xPct: nextX })}
            />
          </div>
          <div className="space-y-1">
            <label htmlFor={`${uid}-y`} className="text-[11px] text-muted-foreground font-mono">
              Y (%)
            </label>
            <NumericFieldInput
              id={`${uid}-y`}
              value={field.yPct}
              min={0}
              max={100}
              step={0.5}
              decimals={1}
              className="h-8 pointer-coarse:h-10 text-xs font-mono"
              onChangeValue={(nextY) => onUpdateField({ ...field, yPct: nextY })}
            />
          </div>
        </div>

        <div className="flex items-center justify-center gap-1.5 pt-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onUpdateField({ ...field, xPct: clampPct(field.xPct - 0.5) })}
            className="size-8 pointer-coarse:size-11 p-0"
            title="Geser Kiri (0.5%)"
          >
            <ArrowLeft className="size-3.5" />
          </Button>
          <div className="flex flex-col gap-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onUpdateField({ ...field, yPct: clampPct(field.yPct - 0.5) })}
              className="size-8 pointer-coarse:size-11 p-0"
              title="Geser Atas (0.5%)"
            >
              <ArrowUp className="size-3.5" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onUpdateField({ ...field, yPct: clampPct(field.yPct + 0.5) })}
              className="size-8 pointer-coarse:size-11 p-0"
              title="Geser Bawah (0.5%)"
            >
              <ArrowDown className="size-3.5" />
            </Button>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onUpdateField({ ...field, xPct: clampPct(field.xPct + 0.5) })}
            className="size-8 pointer-coarse:size-11 p-0"
            title="Geser Kanan (0.5%)"
          >
            <ArrowRight className="size-3.5" />
          </Button>
        </div>
        <p className="text-[10px] text-muted-foreground text-center">
          Tip: gunakan tombol Panah di keyboard (Shift + Panah = 2%) atau tahan Alt saat drag untuk
          menonaktifkan snap tengah.
        </p>
      </div>
    </div>
  );
}

// ─── Sidebar Mode Pratinjau ───────────────────────────────────────────────────

interface PreviewSidebarProps {
  sampleData: CertificateSampleData;
  onUpdateSampleData: (data: CertificateSampleData) => void;
  onBackToEditor: () => void;
  onSave: () => void;
  isSaving: boolean;
  isSaved: boolean;
  templateFileName?: string;
}

function PreviewSidebar({
  sampleData,
  onUpdateSampleData,
  onBackToEditor,
  onSave,
  isSaving,
  isSaved,
  templateFileName,
}: PreviewSidebarProps) {
  const uid = useId();

  return (
    <div className="flex flex-col h-full overflow-y-auto p-4 space-y-5 bg-card">
      <div className="pb-2 border-b">
        <div className="flex items-center gap-2">
          <Eye className="size-4 text-primary" />
          <span className="text-sm font-bold text-foreground">Pratinjau Cetak Akhir</span>
        </div>
        <p className="text-[11px] text-muted-foreground mt-0.5">
          Tampilan selaras dengan metrik font Helvetica pada PDF sertifikat yang diterbitkan.
        </p>
      </div>

      <div className="rounded-lg border bg-muted/20 p-3 space-y-2">
        <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
          <FileCheck className="size-3.5 text-emerald-500" />
          Dimensi &amp; Format
        </span>
        <div className="flex flex-wrap gap-1.5">
          <Badge variant="outline" className="text-[10px] font-mono border-primary/30 text-primary">
            A4 Landscape
          </Badge>
          <Badge variant="secondary" className="text-[10px] font-mono">
            29,7 cm x 21,0 cm
          </Badge>
        </div>
        <p className="text-[10px] text-muted-foreground truncate">
          Templat: {templateFileName || 'Templat Resmi PT PLN (Persero)'}
        </p>
      </div>

      <div className="space-y-3">
        <span className="text-xs font-semibold text-foreground block">
          Uji Coba Data Penerima (Simulasi)
        </span>

        <div className="space-y-1">
          <label
            htmlFor={`${uid}-cert-num`}
            className="text-[11px] font-medium text-muted-foreground"
          >
            Nomor Sertifikat
          </label>
          <Input
            id={`${uid}-cert-num`}
            className="h-9 pointer-coarse:h-11 text-base md:text-xs font-mono"
            value={sampleData.certificateNumber}
            onChange={(e) =>
              onUpdateSampleData({ ...sampleData, certificateNumber: e.target.value })
            }
          />
        </div>

        <div className="space-y-1">
          <label htmlFor={`${uid}-name`} className="text-[11px] font-medium text-muted-foreground">
            Nama Mahasiswa
          </label>
          <Input
            id={`${uid}-name`}
            className="h-9 pointer-coarse:h-11 text-base md:text-xs font-medium"
            value={sampleData.internName}
            onChange={(e) => onUpdateSampleData({ ...sampleData, internName: e.target.value })}
          />
        </div>

        <div className="space-y-1">
          <label htmlFor={`${uid}-nim`} className="text-[11px] font-medium text-muted-foreground">
            NIM / NPM
          </label>
          <Input
            id={`${uid}-nim`}
            className="h-9 pointer-coarse:h-11 text-base md:text-xs font-medium"
            value={sampleData.internNim}
            onChange={(e) => onUpdateSampleData({ ...sampleData, internNim: e.target.value })}
          />
        </div>

        <div className="space-y-1">
          <label htmlFor={`${uid}-grade`} className="text-[11px] font-medium text-muted-foreground">
            Predikat / Hasil
          </label>
          <Input
            id={`${uid}-grade`}
            className="h-9 pointer-coarse:h-11 text-base md:text-xs font-medium text-[#0077b6]"
            value={sampleData.gradeText}
            onChange={(e) => onUpdateSampleData({ ...sampleData, gradeText: e.target.value })}
          />
        </div>

        <div className="space-y-1">
          <label htmlFor={`${uid}-dept`} className="text-[11px] font-medium text-muted-foreground">
            Bidang / Departemen
          </label>
          <Input
            id={`${uid}-dept`}
            className="h-9 pointer-coarse:h-11 text-base md:text-xs font-medium"
            value={sampleData.departmentName}
            onChange={(e) => onUpdateSampleData({ ...sampleData, departmentName: e.target.value })}
          />
        </div>

        <div className="space-y-1">
          <label htmlFor={`${uid}-unit`} className="text-[11px] font-medium text-muted-foreground">
            Unit Kantor PLN
          </label>
          <Input
            id={`${uid}-unit`}
            className="h-9 pointer-coarse:h-11 text-base md:text-xs font-medium"
            value={sampleData.unitName}
            onChange={(e) => onUpdateSampleData({ ...sampleData, unitName: e.target.value })}
          />
        </div>
      </div>

      <div className="pt-2 border-t space-y-2 mt-auto">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onBackToEditor}
          className="w-full min-h-9 pointer-coarse:min-h-11 text-xs gap-1.5"
        >
          <Pencil className="size-3.5 text-primary" />
          <span>Kembali ke Mode Sunting</span>
        </Button>
        <Button
          type="button"
          size="sm"
          disabled={isSaving}
          onClick={onSave}
          className={`w-full min-h-9 pointer-coarse:min-h-11 text-xs gap-1.5 transition-all ${
            isSaved ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : ''
          }`}
        >
          {isSaved ? <Check className="size-3.5" /> : <Save className="size-3.5" />}
          <span>{isSaving ? 'Menyimpan...' : isSaved ? 'Tersimpan' : 'Simpan Layout'}</span>
        </Button>
      </div>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export function CertificateDragEditor({
  scopeKey = 'ALL',
  backHref = '/hr_admin/certificate-setting',
  officeName,
  isLayoutInherited = false,
  templateUrl,
  templateFileName,
  initialFields,
  signerName = 'NURLANA',
  signerRole = 'Senior Manager Keuangan, Komunikasi & Umum',
  certificateNumber = 'SIMAD/UIDACEH/2026/0001',
  internName = 'ALYA ISRAJ FATIN',
  internNim = '230401039',
  institutionName = 'Universitas Syiah Kuala',
  departmentName = 'Keuangan, Komunikasi & Umum',
  unitName = 'Unit Induk Distribusi Aceh',
  cityName = 'Banda Aceh',
  periodText = '1 Juli hingga 31 Agustus 2026',
  issueDateText = '31 Agustus 2026',
  gradeText = 'SANGAT KOMPETEN',
  verificationCode = 'SIMAD-AB23-CD45',
  isSaving = false,
  onLayoutSaved,
}: CertificateDragEditorProps) {
  const router = useRouter();
  const sanitizedInitial = useMemo(
    () => sanitizeCertificateFields(initialFields ?? DEFAULT_CERTIFICATE_FIELDS),
    [initialFields],
  );

  const history = useUndoHistory<CertificateFieldItem[]>(sanitizedInitial, 30);
  const fields = history.present;
  const lastScopeKeyRef = useRef(scopeKey);
  const savedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [activeTab, setActiveTab] = useState<'editor' | 'preview'>('editor');
  const [selectedFieldId, setSelectedFieldId] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [leaveDialogOpen, setLeaveDialogOpen] = useState(false);
  const [bgImgError, setBgImgError] = useState(false);

  useUnsavedChangesWarning(history.hasChanges);

  // Sinkronkan dari server hanya saat scope berubah atau belum ada draft lokal yang diubah
  useEffect(() => {
    const scopeChanged = lastScopeKeyRef.current !== scopeKey;
    if (scopeChanged || !history.hasChanges) {
      lastScopeKeyRef.current = scopeKey;
      history.replaceFromServer(sanitizedInitial);
      if (scopeChanged) {
        setSelectedFieldId(null);
      }
    }
  }, [scopeKey, sanitizedInitial, history.hasChanges, history.replaceFromServer]);

  // Bersihkan timer badge tersimpan saat unmount
  useEffect(() => {
    return () => {
      if (savedTimerRef.current) {
        clearTimeout(savedTimerRef.current);
      }
    };
  }, []);

  // Reset fallback gambar saat URL template berubah
  // biome-ignore lint/correctness/useExhaustiveDependencies: reset error on template URL switch
  useEffect(() => {
    setBgImgError(false);
  }, [templateUrl]);

  const [sampleData, setSampleData] = useState<CertificateSampleData>({
    certificateNumber,
    internName,
    internNim,
    institutionName,
    departmentName,
    unitName,
    cityName,
    periodText,
    issueDateText,
    gradeText,
    signerName,
    signerRole,
    verificationCode,
    verificationUrl: `https://simad.pln.co.id/verify/${verificationCode}`,
  });

  useEffect(() => {
    setSampleData((prev) => ({
      ...prev,
      signerName: signerName || prev.signerName,
      signerRole: signerRole || prev.signerRole,
      unitName: unitName || prev.unitName,
      verificationCode: verificationCode || prev.verificationCode,
      verificationUrl: `https://simad.pln.co.id/verify/${verificationCode || prev.verificationCode}`,
    }));
  }, [signerName, signerRole, unitName, verificationCode]);

  const handleDragMove = useCallback(
    (id: string, xPct: number, yPct: number) => {
      history.setLive((prev) => prev.map((f) => (f.id === id ? { ...f, xPct, yPct } : f)));
      setIsSaved(false);
    },
    [history.setLive],
  );

  const handleDragEnd = useCallback(
    (id: string, xPct: number, yPct: number) => {
      history.setLive((prev) => prev.map((f) => (f.id === id ? { ...f, xPct, yPct } : f)));
      history.commitLive();
    },
    [history.setLive, history.commitLive],
  );

  const {
    canvasRef,
    canvasSize,
    activeDragId,
    snapGuides,
    handleElementPointerDown,
    shouldSuppressCanvasClick,
  } = useCanvasDrag({
    mountKey: activeTab,
    aspectHeightOverWidth: 210 / 297,
    onDragMove: handleDragMove,
    onDragEnd: handleDragEnd,
    onSelect: setSelectedFieldId,
  });

  const effectiveCanvasWidth = canvasSize.width > 0 ? canvasSize.width : 850;
  const resolvedTemplateSrc = useMemo(
    () => resolveCertificateTemplateUrl(templateUrl),
    [templateUrl],
  );
  const isCustomBackground =
    Boolean(templateUrl) && !bgImgError && resolvedTemplateSrc !== CERTIFICATE_DEFAULT_TEMPLATE_URL;

  const handleUpdateFieldLive = useCallback(
    (updated: CertificateFieldItem) => {
      history.setLive((prev) => prev.map((f) => (f.id === updated.id ? updated : f)));
      setIsSaved(false);
    },
    [history.setLive],
  );

  const handleUpdateField = useCallback(
    (updated: CertificateFieldItem) => {
      history.commit((prev) => prev.map((f) => (f.id === updated.id ? updated : f)));
      setIsSaved(false);
    },
    [history.commit],
  );

  const handleToggleVisibility = useCallback(
    (id: string) => {
      history.commit((prev) =>
        prev.map((f) => (f.id === id ? { ...f, visible: f.visible === false } : f)),
      );
      setIsSaved(false);
    },
    [history.commit],
  );

  const handleAddField = useCallback(() => {
    if (fields.length >= CERTIFICATE_MAX_FIELDS) {
      toast.warning(`Maksimal ${CERTIFICATE_MAX_FIELDS} elemen pada satu sertifikat.`);
      return;
    }
    const newId = generateCustomFieldId();
    const customCount = fields.filter((f) => f.type === 'custom').length + 1;
    const newField: CertificateFieldItem = {
      id: newId,
      label: `Teks Tambahan ${customCount}`,
      type: 'custom',
      xPct: 50,
      yPct: 50,
      scale: 1,
      baseEm: 0.85,
      maxWidthPct: 80,
      visible: true,
      text: 'Teks Baru',
      color: '#0b2d4d',
      bold: false,
      italic: false,
      uppercase: false,
      align: 'center',
    };
    history.commit((prev) => [...prev, newField]);
    setSelectedFieldId(newId);
    setIsSaved(false);
    if (typeof window !== 'undefined' && window.innerWidth < 1280) {
      setMobileInspectorOpen(true);
    }
    toast.success('Elemen teks baru berhasil ditambahkan');
  }, [fields, history.commit]);

  const handleDeleteField = useCallback(
    (id: string) => {
      history.commit((prev) => prev.filter((f) => f.id !== id));
      setSelectedFieldId(null);
      setIsSaved(false);
      toast.info('Elemen berhasil dihapus');
    },
    [history.commit],
  );

  const handleNudgeSelected = useCallback(
    (dxPct: number, dyPct: number) => {
      if (!selectedFieldId) return;
      history.commit((prev) =>
        prev.map((f) =>
          f.id === selectedFieldId
            ? {
                ...f,
                xPct: clampPct(f.xPct + dxPct),
                yPct: clampPct(f.yPct + dyPct),
              }
            : f,
        ),
      );
      setIsSaved(false);
    },
    [selectedFieldId, history.commit],
  );

  const selectedField = fields.find((f) => f.id === selectedFieldId) || null;

  useBuilderKeyboard({
    enabled: activeTab === 'editor',
    hasSelected: Boolean(selectedField),
    canDeleteSelected: selectedField?.type === 'custom',
    onDeselect: () => setSelectedFieldId(null),
    onNudge: handleNudgeSelected,
    onDeleteSelected: () => {
      if (selectedField?.type === 'custom') {
        handleDeleteField(selectedField.id);
      }
    },
    onUndo: () => {
      if (history.canUndo) history.undo();
    },
    onRedo: () => {
      if (history.canRedo) history.redo();
    },
  });

  const handleSave = async () => {
    if (isSaving) return;
    try {
      await onLayoutSaved?.(fields);
      history.markSaved(fields);
      setIsSaved(true);
      if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
      savedTimerRef.current = setTimeout(() => setIsSaved(false), 2500);
    } catch {
      setIsSaved(false);
    }
  };

  const handleReset = () => {
    history.commit(() => DEFAULT_CERTIFICATE_FIELDS.map((f) => ({ ...f })));
    setSelectedFieldId(null);
    setIsSaved(false);
    toast.info('Tata letak dikembalikan ke pengaturan default. Tekan Simpan untuk menerapkan.');
  };

  const handleBackClick = () => {
    if (history.hasChanges) {
      setLeaveDialogOpen(true);
    } else {
      router.push(backHref);
    }
  };

  return (
    <div
      className={`flex flex-col h-full bg-background ${isFullscreen ? 'fixed inset-0 z-[49]' : ''}`}
    >
      {/* ── Top Toolbar ── */}
      <header className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2.5 border-b bg-card shrink-0">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleBackClick}
            className="h-8 pointer-coarse:h-11 px-2.5 text-xs gap-1.5"
          >
            <ArrowLeft className="size-3.5" />
            <span>Kembali</span>
          </Button>

          <div className="hidden sm:block h-4 w-px bg-border" />

          {/* Mode Switcher Tabs */}
          <div className="flex items-center rounded-lg bg-muted p-1">
            <button
              type="button"
              onClick={() => setActiveTab('editor')}
              className={`min-h-7 pointer-coarse:min-h-10 flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-md text-xs font-medium transition-all ${
                activeTab === 'editor'
                  ? 'bg-background text-foreground shadow-xs font-semibold'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Pencil className="size-3.5 text-primary" />
              <span>Editor Tata Letak</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('preview');
                setSelectedFieldId(null);
              }}
              className={`min-h-7 pointer-coarse:min-h-10 flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-md text-xs font-medium transition-all ${
                activeTab === 'preview'
                  ? 'bg-background text-foreground shadow-xs font-semibold'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Eye className="size-3.5 text-primary" />
              <span>Pratinjau Hasil</span>
            </button>
          </div>

          {officeName && (
            <div className="hidden md:flex items-center gap-1.5">
              <Badge variant="outline" className="text-[11px] font-medium">
                {officeName}
              </Badge>
              {isLayoutInherited && (
                <Badge variant="secondary" className="text-[10px]">
                  Warisan Global
                </Badge>
              )}
            </div>
          )}
        </div>

        {/* Right: Actions */}
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setMobileInspectorOpen(true)}
            className="h-8 pointer-coarse:h-11 gap-1.5 text-xs xl:hidden"
          >
            <SlidersHorizontal className="size-3.5 text-primary" />
            <span>
              {activeTab === 'preview'
                ? 'Data Uji'
                : selectedField
                  ? `Properti: ${selectedField.label}`
                  : 'Daftar Elemen'}
            </span>
          </Button>

          {activeTab === 'editor' && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={fields.length >= CERTIFICATE_MAX_FIELDS}
              onClick={handleAddField}
              className="h-8 pointer-coarse:h-11 gap-1.5 text-xs border-dashed"
            >
              <Plus className="size-3.5 text-primary" />
              <span>Tambah Teks</span>
            </Button>
          )}

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setIsFullscreen((f) => !f)}
            className="h-8 pointer-coarse:h-11 gap-1 text-xs"
          >
            {isFullscreen ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}
            <span className="hidden sm:inline">
              {isFullscreen ? 'Keluar Layar Penuh' : 'Layar Penuh'}
            </span>
          </Button>

          {activeTab === 'editor' && (
            <>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={!history.canUndo}
                onClick={history.undo}
                className="h-8 pointer-coarse:h-11 px-2 gap-1 text-xs"
                title="Undo (Ctrl+Z)"
              >
                <Undo2 className="size-3.5" />
                <span className="hidden lg:inline">Undo</span>
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={!history.canRedo}
                onClick={history.redo}
                className="h-8 pointer-coarse:h-11 px-2 gap-1 text-xs"
                title="Redo (Ctrl+Y)"
              >
                <Redo2 className="size-3.5" />
                <span className="hidden lg:inline">Redo</span>
              </Button>

              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 pointer-coarse:h-11 gap-1 text-xs"
                  >
                    <RefreshCw className="size-3.5" />
                    <span className="hidden sm:inline">Reset Bawaan</span>
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Kembalikan Tata Letak ke Bawaan?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Seluruh posisi, ukuran, gaya teks, dan elemen kustom pada kanvas akan
                      dikembalikan ke tata letak standar PLN. Anda masih dapat menekan Undo sebelum
                      menyimpan.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Batal</AlertDialogCancel>
                    <AlertDialogAction onClick={handleReset}>Ya, Reset</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </>
          )}

          <Button
            type="button"
            size="sm"
            disabled={isSaving}
            onClick={() => void handleSave()}
            className={`h-8 pointer-coarse:h-11 gap-1.5 text-xs transition-all ${
              isSaved ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : ''
            }`}
          >
            {isSaved ? <Check className="size-3.5" /> : <Save className="size-3.5" />}
            <span>{isSaving ? 'Menyimpan...' : isSaved ? 'Tersimpan' : 'Simpan Tata Letak'}</span>
          </Button>
        </div>
      </header>

      {/* ── Main Workspace ── */}
      <div className="flex flex-1 flex-col xl:flex-row xl:overflow-hidden min-h-0">
        {/* Canvas Area */}
        <div className="flex-1 overflow-auto p-3 sm:p-6 bg-slate-100 dark:bg-slate-900/60 flex flex-col items-center">
          {/* Top Info Banner */}
          {activeTab === 'editor' ? (
            <div className="w-full max-w-4xl mb-3 flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-muted/80 border text-xs text-muted-foreground">
              <div className="flex items-start sm:items-center gap-1.5 min-w-0 flex-1">
                <GripVertical className="size-3.5 shrink-0 mt-0.5 sm:mt-0 text-primary" />
                <span className="break-words">
                  Seret langsung pada elemen untuk mengubah posisi. Gunakan tombol panah keyboard
                  untuk pergeseran presisi.
                </span>
              </div>
              <span className="font-mono text-[11px] hidden sm:inline shrink-0">
                A4 (29,7 cm x 21 cm)
              </span>
            </div>
          ) : (
            <div className="w-full max-w-4xl mb-3 flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-primary/10 border border-primary/20 text-xs text-primary">
              <div className="flex items-start sm:items-center gap-1.5 font-medium min-w-0 flex-1">
                <Eye className="size-3.5 shrink-0 mt-0.5 sm:mt-0" />
                <span className="break-words">
                  Mode Pratinjau Bersih: menampilkan posisi, lebar teks, dan proporsi QR sesuai PDF
                  final.
                </span>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setActiveTab('editor')}
                className="h-7 pointer-coarse:h-10 text-xs text-primary hover:text-primary px-2 shrink-0"
              >
                <Pencil className="size-3 mr-1" />
                Kembali ke Editor
              </Button>
            </div>
          )}

          {bgImgError && (
            <div className="w-full max-w-4xl mb-3 flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
              <AlertTriangle className="size-4 shrink-0 text-amber-600" />
              <span>
                Gambar template kustom gagal dimuat di browser. Menampilkan latar bawaan PLN sebagai
                fallback sementara.
              </span>
            </div>
          )}

          {/* A4 Landscape Canvas */}
          <div className="w-full max-w-4xl overflow-x-auto pb-2">
            {/* biome-ignore lint/a11y/useKeyWithClickEvents: keyboard Escape handled globally by useBuilderKeyboard */}
            <div
              ref={canvasRef}
              className="relative min-w-[560px] sm:min-w-0 w-full overflow-hidden rounded-xl border border-slate-300 dark:border-slate-700 shadow-2xl bg-white select-none"
              style={{
                aspectRatio: '297 / 210',
                fontSize: `${Math.max(6, effectiveCanvasWidth * CERTIFICATE_EM_RATIO)}px`,
                fontFamily: CANVAS_FONT_FAMILY,
              }}
              onClick={() => {
                if (activeTab === 'editor' && !shouldSuppressCanvasClick()) {
                  setSelectedFieldId(null);
                }
              }}
              role="presentation"
            >
              {/* Background Template */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={bgImgError ? CERTIFICATE_DEFAULT_TEMPLATE_URL : resolvedTemplateSrc}
                alt="Templat Sertifikat"
                className="absolute inset-0 size-full object-cover pointer-events-none"
                draggable={false}
                onError={() => {
                  if (!bgImgError && resolvedTemplateSrc !== CERTIFICATE_DEFAULT_TEMPLATE_URL) {
                    setBgImgError(true);
                  }
                }}
              />

              {/* Center Snap Guides during Drag */}
              {activeTab === 'editor' && snapGuides.x && (
                <div
                  className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-px bg-[#0077b6]/75 pointer-events-none z-40"
                  aria-hidden="true"
                />
              )}
              {activeTab === 'editor' && snapGuides.y && (
                <div
                  className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-px bg-[#0077b6]/75 pointer-events-none z-40"
                  aria-hidden="true"
                />
              )}

              {/* ── MODE 1: Interactive Pointer-Events Editor ── */}
              {activeTab === 'editor' &&
                fields.map((f) => {
                  if (f.visible === false) return null;
                  const isSelected = selectedFieldId === f.id;
                  const isDragging = activeDragId === f.id;
                  const badgeColor =
                    f.type === 'qr'
                      ? '#0b2d4d'
                      : f.color && f.color.toLowerCase() !== '#ffffff'
                        ? f.color
                        : '#0077b6';
                  const flipBadgeBelow = f.yPct < 10;
                  const boxWidthPct =
                    f.type === 'qr' ? undefined : (f.maxWidthPct ?? (f.id === 'body' ? 68 : 84));

                  return (
                    <div
                      key={f.id}
                      // biome-ignore lint/a11y/useSemanticElements: draggable canvas node wraps positioned block content and cannot be a native button
                      role="button"
                      aria-roledescription="elemen yang dapat diseret"
                      tabIndex={0}
                      aria-label={`Elemen ${f.label}`}
                      onPointerDown={handleElementPointerDown(f.id, f.xPct, f.yPct)}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedFieldId(f.id);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedFieldId(f.id);
                        }
                      }}
                      className="absolute select-none touch-none cursor-grab active:cursor-grabbing focus:outline-none"
                      style={{
                        left: `${f.xPct}%`,
                        top: `${f.yPct}%`,
                        width: boxWidthPct ? `${boxWidthPct}%` : 'auto',
                        transform: 'translate(-50%, -50%)',
                        zIndex: isDragging ? 60 : isSelected ? 50 : 10,
                        outline: isSelected
                          ? `2px dashed ${badgeColor}`
                          : '1px dashed rgba(100, 116, 139, 0.35)',
                        outlineOffset: '2px',
                        borderRadius: '3px',
                        background: isSelected ? 'rgba(255, 255, 255, 0.42)' : 'transparent',
                      }}
                    >
                      {/* Floating label pill (flips below when near top edge) */}
                      <span
                        className={`absolute left-1/2 -translate-x-1/2 flex items-center gap-0.5 px-1.5 py-0.5 rounded-full select-none shadow-xs pointer-events-none ${
                          flipBadgeBelow ? 'top-full mt-1' : 'bottom-full mb-1'
                        }`}
                        style={{
                          background: badgeColor,
                          fontSize: '9px',
                          fontFamily: 'system-ui, sans-serif',
                          color: '#ffffff',
                          fontWeight: 600,
                          lineHeight: 1.1,
                          whiteSpace: 'nowrap',
                          opacity: isSelected || isDragging ? 1 : 0.72,
                        }}
                      >
                        <GripVertical size={9} />
                        <span>{f.label}</span>
                      </span>

                      <CertificateElementVisual field={f} sampleData={sampleData} isEditor />
                    </div>
                  );
                })}

              {/* ── MODE 2: Clean WYSIWYG Preview (Identical Widths & Coordinates) ── */}
              {activeTab === 'preview' &&
                fields.map((f) => {
                  if (f.visible === false) return null;
                  const boxWidthPct =
                    f.type === 'qr' ? undefined : (f.maxWidthPct ?? (f.id === 'body' ? 68 : 84));

                  return (
                    <div
                      key={f.id}
                      className="absolute select-none pointer-events-none"
                      style={{
                        left: `${f.xPct}%`,
                        top: `${f.yPct}%`,
                        width: boxWidthPct ? `${boxWidthPct}%` : 'auto',
                        transform: 'translate(-50%, -50%)',
                        textAlign: f.align || 'center',
                      }}
                    >
                      <CertificateElementVisual
                        field={f}
                        sampleData={sampleData}
                        isEditor={false}
                      />
                    </div>
                  );
                })}

              {/* Footer PLN Branding (Only rendered for default template, matching PDF engine) */}
              {!isCustomBackground && (
                <div className="absolute inset-x-0 bottom-0 pointer-events-none flex items-end justify-between px-[5%] pb-[3%]">
                  <div className="text-left flex flex-col">
                    <span className="text-[0.45em] font-bold text-slate-800 tracking-wider">
                      CORE VALUES PLN
                    </span>
                    <div className="flex items-center gap-1">
                      <span className="text-[0.6em] font-black text-[#0077b6] tracking-tight">
                        AKHLAK
                      </span>
                      <span className="text-[0.42em] text-slate-600 font-medium">
                        | Amanah Kompeten Harmonis Loyal Adaptif Kolaboratif
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-[0.5em] font-semibold text-white tracking-wider">
                      www.pln.co.id
                    </span>
                  </div>
                </div>
              )}
            </div>

            <p className="text-center text-xs text-muted-foreground mt-2.5">
              Standar Dimensi Resmi A4 Landscape: 29,7 cm x 21,0 cm (Rasio 297:210)
            </p>
            <p className="text-center text-xs text-muted-foreground mt-1 sm:hidden">
              Geser kanvas secara horizontal bila perlu, lalu pilih elemen di bawah untuk disunting.
            </p>
          </div>

          {/* Mobile & Tablet (<xl) Quick Element Switcher + Inspector Trigger */}
          <div className="w-full max-w-4xl mt-3 xl:hidden rounded-lg border bg-card p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-foreground">
                {activeTab === 'editor'
                  ? `Elemen Kanvas (${fields.length})`
                  : 'Pengaturan Data Simulasi Pratinjau'}
              </span>
              <Button
                type="button"
                size="sm"
                onClick={() => setMobileInspectorOpen(true)}
                className="min-h-9 pointer-coarse:min-h-11 gap-1.5 text-xs"
              >
                <SlidersHorizontal className="size-3.5" />
                <span>
                  {activeTab === 'preview'
                    ? 'Ubah Data Uji'
                    : selectedField
                      ? `Atur: ${selectedField.label}`
                      : 'Buka Panel Properti'}
                </span>
              </Button>
            </div>

            {activeTab === 'editor' && (
              <div className="flex flex-wrap gap-1.5">
                {fields.map((f) => {
                  const isActive = selectedFieldId === f.id;
                  const isHidden = f.visible === false;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        setSelectedFieldId(f.id);
                        if (isActive) {
                          setMobileInspectorOpen(true);
                        }
                      }}
                      className={`min-h-8 pointer-coarse:min-h-11 flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs transition-colors ${
                        isActive
                          ? 'border-primary bg-primary/10 text-primary font-semibold'
                          : 'border-border bg-background hover:bg-muted text-foreground'
                      } ${isHidden ? 'opacity-60 line-through' : ''}`}
                    >
                      <span
                        className="size-2 rounded-full shrink-0"
                        style={{ background: f.type === 'qr' ? '#0b2d4d' : f.color || '#0077b6' }}
                      />
                      <span>{f.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* ── Right Sidebar (Desktop xl+) ── */}
        <aside className="hidden xl:flex xl:w-80 shrink-0 border-l bg-card flex-col overflow-hidden">
          {activeTab === 'editor' ? (
            <FieldSidebar
              field={selectedField}
              fields={fields}
              sampleData={sampleData}
              onUpdateFieldLive={handleUpdateFieldLive}
              onCommitLive={history.commitLive}
              onUpdateField={handleUpdateField}
              onToggleVisibility={handleToggleVisibility}
              onAddField={handleAddField}
              onDeleteField={handleDeleteField}
              onSelectField={setSelectedFieldId}
              onClose={() => setSelectedFieldId(null)}
            />
          ) : (
            <PreviewSidebar
              sampleData={sampleData}
              onUpdateSampleData={setSampleData}
              onBackToEditor={() => setActiveTab('editor')}
              onSave={() => void handleSave()}
              isSaving={isSaving}
              isSaved={isSaved}
              templateFileName={templateFileName}
            />
          )}
        </aside>
      </div>

      {/* ── Bottom Sheet Inspector for Mobile & Tablet (<xl) ── */}
      <Sheet open={mobileInspectorOpen} onOpenChange={setMobileInspectorOpen}>
        <SheetContent
          side="bottom"
          className="h-[82dvh] max-h-[85dvh] rounded-t-2xl p-0 flex flex-col xl:hidden"
        >
          <SheetHeader className="border-b px-4 py-3 pr-12 text-left shrink-0">
            <SheetTitle className="text-sm">
              {activeTab === 'preview'
                ? 'Uji Coba Data Penerima'
                : selectedField
                  ? `Properti Elemen: ${selectedField.label}`
                  : `Daftar Elemen Kanvas (${fields.length})`}
            </SheetTitle>
            <SheetDescription className="text-xs">
              {activeTab === 'preview'
                ? 'Ubah data simulasi untuk melihat tampilan sertifikat final.'
                : 'Atur isi teks, warna, skala huruf, lebar teks, dan posisi koordinat.'}
            </SheetDescription>
          </SheetHeader>
          <div className="flex-1 min-h-0 overflow-hidden">
            {activeTab === 'editor' ? (
              <FieldSidebar
                field={selectedField}
                fields={fields}
                sampleData={sampleData}
                onUpdateFieldLive={handleUpdateFieldLive}
                onCommitLive={history.commitLive}
                onUpdateField={handleUpdateField}
                onToggleVisibility={handleToggleVisibility}
                onAddField={handleAddField}
                onDeleteField={handleDeleteField}
                onSelectField={setSelectedFieldId}
                onClose={() => setSelectedFieldId(null)}
                inSheet
              />
            ) : (
              <PreviewSidebar
                sampleData={sampleData}
                onUpdateSampleData={setSampleData}
                onBackToEditor={() => {
                  setActiveTab('editor');
                  setMobileInspectorOpen(false);
                }}
                onSave={() => void handleSave()}
                isSaving={isSaving}
                isSaved={isSaved}
                templateFileName={templateFileName}
              />
            )}
          </div>
        </SheetContent>
      </Sheet>

      {/* ── Unsaved Changes Leave Confirmation ── */}
      <AlertDialog open={leaveDialogOpen} onOpenChange={setLeaveDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Keluar Tanpa Menyimpan Perubahan?</AlertDialogTitle>
            <AlertDialogDescription>
              Anda memiliki perubahan tata letak sertifikat yang belum disimpan ke server. Jika
              keluar sekarang, perubahan tersebut akan hilang.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Tetap di Editor</AlertDialogCancel>
            <AlertDialogAction onClick={() => router.push(backHref)}>
              Keluar Tanpa Simpan
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
