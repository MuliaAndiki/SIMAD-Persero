"use client";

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
} from "@/components/atoms/alert-dialog";
import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button";
import { Input } from "@/components/atoms/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/atoms/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/atoms/sheet";
import { NumericFieldInput } from "@/components/organisms/builder/NumericFieldInput";
import { clampPct } from "@/components/organisms/builder/canvas-math";
import { useBuilderKeyboard } from "@/components/organisms/builder/useBuilderKeyboard";
import { useCanvasDrag } from "@/components/organisms/builder/useCanvasDrag";
import {
  useUndoHistory,
  useUnsavedChangesWarning,
} from "@/components/organisms/builder/useUndoHistory";
import { IdCardCanvas } from "@/components/organisms/id-card/IdCardCanvas";
import type {
  IdCardLayoutField,
  IdCardPhotoShape,
  IdCardSide,
} from "@/types/api/id-card.types";
import {
  DEFAULT_ID_CARD_BACK_FIELDS,
  DEFAULT_ID_CARD_FRONT_FIELDS,
  ID_CARD_CANVAS_FONT_FAMILY,
  ID_CARD_DEFAULT_TEMPLATE_URLS,
  ID_CARD_EM_RATIO,
  ID_CARD_MAX_FIELDS,
  type IdCardPreviewData,
  SAMPLE_ID_CARD_DATA,
  computeIdCardFieldFontSizeEm,
  computeIdCardPhotoBox,
  getInitials,
  resolveIdCardFieldText,
  resolveIdCardMediaUrl,
} from "@/utils/id-card-layout";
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
  Redo2,
  RefreshCw,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Trash2,
  Type,
  Undo2,
  User,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";

const COLOR_PRESETS = [
  { label: "PLN Navy", value: "#0b2d4d" },
  { label: "PLN Biru", value: "#0077b6" },
  { label: "PLN Emas", value: "#fdb913" },
  { label: "Hitam", value: "#000000" },
  { label: "Slate", value: "#334155" },
  { label: "Abu-abu", value: "#64748b" },
  { label: "Putih", value: "#ffffff" },
  { label: "Putih Lembut", value: "#e2f1f8" },
] as const;

const LETTER_SPACING_OPTIONS = [
  { label: "Normal (0em)", value: "normal" },
  { label: "Halus (0.02em)", value: "0.02em" },
  { label: "Sedang (0.04em)", value: "0.04em" },
  { label: "Lebar (0.08em)", value: "0.08em" },
  { label: "Ekstra (0.12em)", value: "0.12em" },
] as const;

// Contoh foto avatar SVG inline ringan agar admin dapat menguji bingkai foto tanpa request eksternal
const SAMPLE_AVATAR_DATA_URI = `data:image/svg+xml;utf8,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 300">' +
    '<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">' +
    '<stop offset="0%" stop-color="#e0f2fe"/><stop offset="100%" stop-color="#bae6fd"/></linearGradient></defs>' +
    '<rect width="240" height="300" fill="url(#bg)"/>' +
    '<circle cx="120" cy="108" r="46" fill="#0b2d4d"/>' +
    '<path d="M40 286c10-58 46-88 80-88s70 30 80 88z" fill="#0077b6"/>' +
    "</svg>",
)}`;

interface DualSideLayout {
  front: IdCardLayoutField[];
  back: IdCardLayoutField[];
}

export interface IdCardDragEditorProps {
  scopeKey?: string;
  backHref?: string;
  officeName?: string;
  isLayoutInherited?: boolean;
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

function generateCustomFieldId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return `custom_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `custom_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

// ─── Editor Canvas Element Content ───────────────────────────────────────────

function EditorCardElementContent({
  field,
  canvasWidth,
  sampleData,
}: {
  field: IdCardLayoutField;
  canvasWidth: number;
  sampleData: IdCardPreviewData;
}) {
  const [photoErr, setPhotoErr] = useState(false);
  const [logoErr, setLogoErr] = useState(false);

  // biome-ignore lint/correctness/useExhaustiveDependencies: reset error state on URL change
  useEffect(() => {
    setPhotoErr(false);
  }, [sampleData.photoUrl]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: reset error state on URL change
  useEffect(() => {
    setLogoErr(false);
  }, [sampleData.institutionLogoUrl]);

  const photoSrc = photoErr ? "" : resolveIdCardMediaUrl(sampleData.photoUrl);
  const logoSrc = logoErr
    ? ""
    : resolveIdCardMediaUrl(sampleData.institutionLogoUrl);

  if (field.type === "photo") {
    const box = computeIdCardPhotoBox(field, canvasWidth);
    return (
      <div
        className="overflow-hidden flex items-center justify-center bg-sky-50 pointer-events-none"
        style={{
          width: `${box.drawW}px`,
          height: `${box.drawH}px`,
          borderRadius: `${box.borderRadiusPx}px`,
          border:
            box.strokePx > 0
              ? `${Math.max(1, box.strokePx)}px solid ${box.borderColor}`
              : "none",
        }}
      >
        {photoSrc ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={photoSrc}
            alt={sampleData.fullName}
            className="h-full w-full object-cover"
            draggable={false}
            onError={() => setPhotoErr(true)}
          />
        ) : (
          <div className="flex flex-col items-center justify-center gap-1 text-primary/70">
            <User className="size-7" />
            <span className="text-[0.65em] font-bold">
              {getInitials(sampleData.fullName)}
            </span>
          </div>
        )}
      </div>
    );
  }

  if (field.type === "logo") {
    const widthPx = ((field.widthPct ?? 26) / 100) * canvasWidth * field.scale;
    const canvasHeight = canvasWidth * (85 / 55);
    const heightPx =
      ((field.heightPct ?? 11.5) / 100) * canvasHeight * field.scale;

    return (
      <div
        className="flex items-center justify-center pointer-events-none"
        style={{ width: `${widthPx}px`, height: `${heightPx}px` }}
      >
        {logoSrc ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={logoSrc}
            alt="Logo Kampus"
            className="max-h-full max-w-full object-contain"
            draggable={false}
            onError={() => setLogoErr(true)}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center rounded border border-dashed border-slate-400 bg-white/70 text-slate-500">
            <Building2 className="size-5" />
          </div>
        )}
      </div>
    );
  }

  const displayText = resolveIdCardFieldText(field, sampleData);
  const isEmptyCustom = field.type === "custom" && !displayText.trim();
  const widthPx = ((field.maxWidthPct ?? 86) / 100) * canvasWidth;
  const fontSizeEm = computeIdCardFieldFontSizeEm(field, displayText);

  return (
    <span
      className="block pointer-events-none"
      style={{
        width: `${widthPx}px`,
        fontFamily: ID_CARD_CANVAS_FONT_FAMILY,
        fontSize: `${fontSizeEm}em`,
        fontWeight: field.bold ? 700 : 400,
        fontStyle: field.italic ? "italic" : "normal",
        textTransform: field.uppercase ? "uppercase" : "none",
        letterSpacing: field.letterSpacing || "normal",
        color: isEmptyCustom ? "#94a3b8" : field.color || "#0b2d4d",
        textAlign: field.align || "center",
        lineHeight: 1.26,
        whiteSpace: "pre-wrap",
        wordBreak: "break-word",
        opacity: isEmptyCustom ? 0.65 : 1,
      }}
    >
      {isEmptyCustom ? `[${field.label}]` : displayText || `[${field.label}]`}
    </span>
  );
}

// ─── Property Inspector Sidebar ─────────────────────────────────────────────

interface InspectorProps {
  activeSide: IdCardSide;
  activeTab: "editor" | "preview";
  fields: IdCardLayoutField[];
  selectedField: IdCardLayoutField | null;
  sampleData: IdCardPreviewData;
  onSelectField: (id: string | null) => void;
  onUpdateFieldLive: (updated: IdCardLayoutField) => void;
  onCommitLive: () => void;
  onUpdateField: (updated: IdCardLayoutField) => void;
  onToggleVisibility: (id: string) => void;
  onAddCustomText: () => void;
  onDeleteField: (id: string) => void;
  onUpdateSampleData: (next: IdCardPreviewData) => void;
  onBackToEditor: () => void;
  inSheet?: boolean;
}

function IdCardInspector({
  activeSide,
  activeTab,
  fields,
  selectedField,
  sampleData,
  onSelectField,
  onUpdateFieldLive,
  onCommitLive,
  onUpdateField,
  onToggleVisibility,
  onAddCustomText,
  onDeleteField,
  onUpdateSampleData,
  onBackToEditor,
  inSheet = false,
}: InspectorProps) {
  const uid = useId();

  if (activeTab === "preview") {
    const hasSamplePhoto = Boolean(sampleData.photoUrl);
    return (
      <div className="flex flex-col h-full overflow-y-auto p-4 space-y-4">
        <div className={`pb-2 border-b ${inSheet ? "pr-10" : ""}`}>
          <h3 className="text-sm font-semibold text-foreground">
            Data Uji Pratinjau
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Uji tata letak sisi depan dan belakang dengan contoh data profil
            peserta.
          </p>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 rounded-lg border bg-muted/30 p-2.5">
            <span className="text-xs font-medium text-foreground">
              Contoh Foto Profil
            </span>
            <Button
              type="button"
              variant={hasSamplePhoto ? "secondary" : "outline"}
              size="sm"
              onClick={() =>
                onUpdateSampleData({
                  ...sampleData,
                  photoUrl: hasSamplePhoto ? null : SAMPLE_AVATAR_DATA_URI,
                })
              }
              className="h-7 text-[11px] px-2.5"
            >
              {hasSamplePhoto ? "Pakai Inisial" : "Pakai Contoh Foto"}
            </Button>
          </div>

          <div className="space-y-1">
            <label
              htmlFor={`${uid}-sname`}
              className="text-xs font-medium text-muted-foreground"
            >
              Nama Peserta
            </label>
            <Input
              id={`${uid}-sname`}
              className="h-9 pointer-coarse:h-11 text-base md:text-xs"
              value={sampleData.fullName}
              onChange={(e) =>
                onUpdateSampleData({ ...sampleData, fullName: e.target.value })
              }
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor={`${uid}-snpm`}
              className="text-xs font-medium text-muted-foreground"
            >
              NPM / NIM
            </label>
            <Input
              id={`${uid}-snpm`}
              className="h-9 pointer-coarse:h-11 text-base md:text-xs font-mono"
              value={sampleData.studentNumber}
              onChange={(e) =>
                onUpdateSampleData({
                  ...sampleData,
                  studentNumber: e.target.value,
                })
              }
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor={`${uid}-sinst`}
              className="text-xs font-medium text-muted-foreground"
            >
              Nama Kampus
            </label>
            <Input
              id={`${uid}-sinst`}
              className="h-9 pointer-coarse:h-11 text-base md:text-xs"
              value={sampleData.institutionName ?? ""}
              onChange={(e) =>
                onUpdateSampleData({
                  ...sampleData,
                  institutionName: e.target.value,
                })
              }
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor={`${uid}-sdept`}
              className="text-xs font-medium text-muted-foreground"
            >
              Bidang Penempatan
            </label>
            <Input
              id={`${uid}-sdept`}
              className="h-9 pointer-coarse:h-11 text-base md:text-xs"
              value={sampleData.departmentName ?? ""}
              onChange={(e) =>
                onUpdateSampleData({
                  ...sampleData,
                  departmentName: e.target.value,
                })
              }
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor={`${uid}-soff`}
              className="text-xs font-medium text-muted-foreground"
            >
              Unit Kantor PLN
            </label>
            <Input
              id={`${uid}-soff`}
              className="h-9 pointer-coarse:h-11 text-base md:text-xs"
              value={sampleData.officeName ?? ""}
              onChange={(e) =>
                onUpdateSampleData({
                  ...sampleData,
                  officeName: e.target.value,
                })
              }
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor={`${uid}-sper`}
              className="text-xs font-medium text-muted-foreground"
            >
              Periode Magang
            </label>
            <Input
              id={`${uid}-sper`}
              className="h-9 pointer-coarse:h-11 text-base md:text-xs"
              value={sampleData.periodText ?? ""}
              onChange={(e) =>
                onUpdateSampleData({
                  ...sampleData,
                  periodText: e.target.value,
                })
              }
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
        <div
          className={`p-3 border-b flex items-center justify-between gap-2 bg-card ${
            inSheet ? "pr-12" : ""
          }`}
        >
          <div className="min-w-0">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Elemen {activeSide === "front" ? "Depan" : "Belakang"} (
              {fields.length}/{ID_CARD_MAX_FIELDS})
            </span>
          </div>
          <Button
            type="button"
            size="sm"
            disabled={fields.length >= ID_CARD_MAX_FIELDS}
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
              Belum ada elemen pada sisi ini. Klik &ldquo;Tambah Teks&rdquo;
              untuk menambahkan teks tambahan.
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
                      {f.type === "photo" ? (
                        <User className="size-3.5 shrink-0 text-primary" />
                      ) : f.type === "logo" ? (
                        <ImageIcon className="size-3.5 shrink-0 text-amber-600" />
                      ) : (
                        <Type className="size-3.5 shrink-0 text-muted-foreground" />
                      )}
                      <span
                        className={`font-medium truncate ${
                          isVisible
                            ? "text-foreground"
                            : "text-muted-foreground line-through"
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
                    title={
                      isVisible ? "Sembunyikan elemen" : "Tampilkan elemen"
                    }
                    aria-label={
                      isVisible
                        ? `Sembunyikan ${f.label}`
                        : `Tampilkan ${f.label}`
                    }
                  >
                    {isVisible ? (
                      <Eye className="size-3.5" />
                    ) : (
                      <EyeOff className="size-3.5" />
                    )}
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
  const isMedia =
    selectedField.type === "photo" || selectedField.type === "logo";
  const activeShape: IdCardPhotoShape = selectedField.shape ?? "rounded";

  const nudge = (dx: number, dy: number) => {
    onUpdateField({
      ...selectedField,
      xPct: clampPct(selectedField.xPct + dx),
      yPct: clampPct(selectedField.yPct + dy),
    });
  };

  return (
    <div className="flex flex-col h-full overflow-y-auto p-4 space-y-4">
      {/* Header */}
      <div
        className={`flex items-center justify-between gap-2 pb-2 border-b ${
          inSheet ? "pr-10" : ""
        }`}
      >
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
            title={isVisible ? "Sembunyikan elemen" : "Tampilkan elemen"}
          >
            {isVisible ? (
              <Eye className="size-3.5" />
            ) : (
              <EyeOff className="size-3.5" />
            )}
          </Button>
          {selectedField.type === "custom" && (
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
        <label
          htmlFor={`${uid}-label`}
          className="text-xs font-semibold text-foreground"
        >
          Nama Label
        </label>
        <Input
          id={`${uid}-label`}
          className="h-9 pointer-coarse:h-11 text-base md:text-xs"
          value={selectedField.label}
          onChange={(e) =>
            onUpdateField({ ...selectedField, label: e.target.value })
          }
        />
      </div>

      {/* Text Content for system/custom */}
      {!isMedia && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor={`${uid}-text`}
              className="text-xs font-semibold text-foreground"
            >
              Teks / Format
            </label>
            {selectedField.type === "system" && selectedField.text && (
              <button
                type="button"
                onClick={() => onUpdateField({ ...selectedField, text: "" })}
                className="text-[11px] text-primary hover:underline inline-flex items-center gap-1"
              >
                <RefreshCw className="size-3" /> Otomatis Profil
              </button>
            )}
          </div>
          {selectedField.type === "custom" ? (
            <textarea
              id={`${uid}-text`}
              className="w-full rounded-md border border-input bg-background p-2 text-base md:text-xs min-h-[68px] resize-y focus:outline-none focus:ring-1 focus:ring-ring"
              value={selectedField.text}
              onChange={(e) =>
                onUpdateField({ ...selectedField, text: e.target.value })
              }
              placeholder="Ketik teks di sini..."
            />
          ) : (
            <Input
              id={`${uid}-text`}
              className="h-9 pointer-coarse:h-11 text-base md:text-xs"
              value={selectedField.text}
              onChange={(e) =>
                onUpdateField({ ...selectedField, text: e.target.value })
              }
              placeholder={resolveIdCardFieldText(
                { ...selectedField, text: "" },
                sampleData,
              )}
            />
          )}
          <p className="text-[11px] text-muted-foreground">
            Placeholder: <code>{"{fullName}"}</code>,{" "}
            <code>{"{studentNumber}"}</code>, <code>{"{institutionName}"}</code>
            , <code>{"{departmentName}"}</code>, <code>{"{officeName}"}</code>,{" "}
            <code>{"{period}"}</code>.
          </p>
        </div>
      )}

      {/* Photo / Logo Dimensions */}
      {isMedia && (
        <div className="space-y-3 rounded-lg border bg-muted/30 p-3">
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label
                htmlFor={`${uid}-w`}
                className="text-[11px] font-medium text-muted-foreground"
              >
                Lebar (%)
              </label>
              <NumericFieldInput
                id={`${uid}-w`}
                min={8}
                max={90}
                step={0.5}
                decimals={1}
                className="h-9 pointer-coarse:h-11 text-base md:text-xs font-mono"
                value={
                  selectedField.widthPct ??
                  (selectedField.type === "photo" ? 38 : 26)
                }
                onChangeValue={(nextW) =>
                  onUpdateField({ ...selectedField, widthPct: nextW })
                }
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor={`${uid}-h`}
                className="text-[11px] font-medium text-muted-foreground"
              >
                Tinggi (%)
              </label>
              <NumericFieldInput
                id={`${uid}-h`}
                min={6}
                max={80}
                step={0.5}
                decimals={1}
                className="h-9 pointer-coarse:h-11 text-base md:text-xs font-mono"
                value={
                  selectedField.heightPct ??
                  (selectedField.type === "photo" ? 25.5 : 11.5)
                }
                onChangeValue={(nextH) =>
                  onUpdateField({ ...selectedField, heightPct: nextH })
                }
              />
            </div>
          </div>

          {selectedField.type === "photo" && (
            <>
              <div className="space-y-1.5">
                <span className="text-[11px] font-medium text-muted-foreground">
                  Bentuk Bingkai
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { value: "rounded", label: "Rounded" },
                      { value: "circle", label: "Bulat" },
                      { value: "square", label: "Kotak" },
                    ] as Array<{ value: IdCardPhotoShape; label: string }>
                  ).map((opt) => (
                    <Button
                      key={opt.value}
                      type="button"
                      size="sm"
                      variant={
                        activeShape === opt.value ? "default" : "outline"
                      }
                      className="h-8 pointer-coarse:h-10 text-xs"
                      onClick={() =>
                        onUpdateField({ ...selectedField, shape: opt.value })
                      }
                    >
                      {opt.label}
                    </Button>
                  ))}
                </div>
              </div>

              {activeShape === "rounded" && (
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-muted-foreground">Radius Sudut</span>
                    <span className="font-mono">
                      {selectedField.borderRadiusPct ?? 12}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={45}
                    value={selectedField.borderRadiusPct ?? 12}
                    onChange={(e) =>
                      onUpdateFieldLive({
                        ...selectedField,
                        borderRadiusPct: Number(e.target.value),
                      })
                    }
                    onPointerUp={onCommitLive}
                    onBlur={onCommitLive}
                    className="w-full accent-primary cursor-pointer"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label
                    htmlFor={`${uid}-bw`}
                    className="text-[11px] font-medium text-muted-foreground"
                  >
                    Tebal Garis (pt)
                  </label>
                  <NumericFieldInput
                    id={`${uid}-bw`}
                    min={0}
                    max={6}
                    step={0.5}
                    decimals={1}
                    className="h-9 pointer-coarse:h-11 text-base md:text-xs font-mono"
                    value={selectedField.borderWidth ?? 1.5}
                    onChangeValue={(nextBw) =>
                      onUpdateField({ ...selectedField, borderWidth: nextBw })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor={`${uid}-bc`}
                    className="text-[11px] font-medium text-muted-foreground"
                  >
                    Warna Garis
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      id={`${uid}-bc`}
                      type="color"
                      value={selectedField.borderColor || "#0077b6"}
                      onChange={(e) =>
                        onUpdateFieldLive({
                          ...selectedField,
                          borderColor: e.target.value,
                        })
                      }
                      onBlur={onCommitLive}
                      className="h-9 w-10 rounded border bg-background p-0.5 cursor-pointer"
                    />
                    <span className="text-[11px] font-mono text-muted-foreground uppercase">
                      {selectedField.borderColor || "#0077b6"}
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
          onChange={(e) =>
            onUpdateFieldLive({
              ...selectedField,
              scale: Number(e.target.value),
            })
          }
          onPointerUp={onCommitLive}
          onBlur={onCommitLive}
          className="w-full accent-primary cursor-pointer"
        />
      </div>

      {/* Text Style Controls */}
      {!isMedia && (
        <>
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label
                htmlFor={`${uid}-maxw`}
                className="font-semibold text-foreground"
              >
                Lebar Area Teks (%)
              </label>
              <span className="font-mono text-muted-foreground">
                {Math.round(selectedField.maxWidthPct ?? 86)}%
              </span>
            </div>
            <input
              id={`${uid}-maxw`}
              type="range"
              min={20}
              max={96}
              step={1}
              value={selectedField.maxWidthPct ?? 86}
              onChange={(e) =>
                onUpdateFieldLive({
                  ...selectedField,
                  maxWidthPct: Number.parseInt(e.target.value, 10),
                })
              }
              onPointerUp={onCommitLive}
              onBlur={onCommitLive}
              className="w-full accent-primary cursor-pointer"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor={`${uid}-ls`}
              className="text-xs font-semibold text-foreground"
            >
              Spasi Antarhuruf
            </label>
            <Select
              value={selectedField.letterSpacing || "normal"}
              onValueChange={(val) =>
                onUpdateField({
                  ...selectedField,
                  letterSpacing: val === "normal" ? undefined : val,
                })
              }
            >
              <SelectTrigger
                id={`${uid}-ls`}
                className="h-9 pointer-coarse:h-11 text-xs"
              >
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

          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-foreground">
              Gaya &amp; Perataan
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant={selectedField.bold ? "default" : "outline"}
                className="h-8 pointer-coarse:h-10 px-2.5"
                onClick={() =>
                  onUpdateField({ ...selectedField, bold: !selectedField.bold })
                }
                title="Tebal"
              >
                <Bold className="size-3.5" />
              </Button>
              <Button
                type="button"
                size="sm"
                variant={selectedField.italic ? "default" : "outline"}
                className="h-8 pointer-coarse:h-10 px-2.5"
                onClick={() =>
                  onUpdateField({
                    ...selectedField,
                    italic: !selectedField.italic,
                  })
                }
                title="Miring"
              >
                <Italic className="size-3.5" />
              </Button>
              <Button
                type="button"
                size="sm"
                variant={selectedField.uppercase ? "default" : "outline"}
                className="h-8 pointer-coarse:h-10 px-2.5 text-xs font-semibold"
                onClick={() =>
                  onUpdateField({
                    ...selectedField,
                    uppercase: !selectedField.uppercase,
                  })
                }
                title="Huruf Kapital"
              >
                AA
              </Button>
              <div className="h-5 w-px bg-border mx-0.5" />
              {(
                [
                  { v: "left", Icon: AlignLeft },
                  { v: "center", Icon: AlignCenter },
                  { v: "right", Icon: AlignRight },
                ] as const
              ).map(({ v, Icon }) => (
                <Button
                  key={v}
                  type="button"
                  size="sm"
                  variant={
                    (selectedField.align ?? "center") === v
                      ? "default"
                      : "outline"
                  }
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
                  onClick={() =>
                    onUpdateField({ ...selectedField, color: preset.value })
                  }
                  title={preset.label}
                  className={`size-7 rounded-full border transition-transform ${
                    selectedField.color?.toLowerCase() === preset.value
                      ? "ring-2 ring-primary ring-offset-2 scale-105"
                      : "border-border"
                  }`}
                  style={{ background: preset.value }}
                />
              ))}
              <input
                type="color"
                value={selectedField.color || "#0b2d4d"}
                onChange={(e) =>
                  onUpdateFieldLive({ ...selectedField, color: e.target.value })
                }
                onBlur={onCommitLive}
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
          <span className="text-xs font-semibold text-foreground">
            Posisi Presisi (%)
          </span>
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
            <label
              htmlFor={`${uid}-x`}
              className="text-[11px] text-muted-foreground font-mono"
            >
              X (%)
            </label>
            <NumericFieldInput
              id={`${uid}-x`}
              min={0}
              max={100}
              step={0.5}
              decimals={1}
              className="h-9 pointer-coarse:h-11 text-base md:text-xs font-mono"
              value={selectedField.xPct}
              onChangeValue={(nextX) =>
                onUpdateField({ ...selectedField, xPct: nextX })
              }
            />
          </div>
          <div className="space-y-1">
            <label
              htmlFor={`${uid}-y`}
              className="text-[11px] text-muted-foreground font-mono"
            >
              Y (%)
            </label>
            <NumericFieldInput
              id={`${uid}-y`}
              min={0}
              max={100}
              step={0.5}
              decimals={1}
              className="h-9 pointer-coarse:h-11 text-base md:text-xs font-mono"
              value={selectedField.yPct}
              onChangeValue={(nextY) =>
                onUpdateField({ ...selectedField, yPct: nextY })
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
        <p className="text-[10px] text-muted-foreground text-center">
          Tip: tombol Panah keyboard (Shift+Panah = 2%) atau tahan Alt saat drag
          untuk bebas snap.
        </p>
      </div>
    </div>
  );
}

// ─── Main ID Card Drag Editor ───────────────────────────────────────────────

export function IdCardDragEditor({
  scopeKey = "ALL",
  backHref = "/hr_admin/id-card-setting",
  officeName,
  isLayoutInherited = false,
  frontTemplateUrl,
  backTemplateUrl,
  initialFrontLayout,
  initialBackLayout,
  isSaving = false,
  onSaveLayout,
}: IdCardDragEditorProps) {
  const router = useRouter();
  const initialSnapshot = useMemo<DualSideLayout>(
    () => ({
      front: initialFrontLayout.map((f) => ({ ...f })),
      back: initialBackLayout.map((f) => ({ ...f })),
    }),
    [initialFrontLayout, initialBackLayout],
  );

  const history = useUndoHistory<DualSideLayout>(initialSnapshot, 30);
  const frontFields = history.present.front;
  const backFields = history.present.back;

  const lastScopeKeyRef = useRef(scopeKey);
  const savedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [activeSide, setActiveSide] = useState<IdCardSide>("front");
  const [activeTab, setActiveTab] = useState<"editor" | "preview">("editor");
  const [selectedFieldId, setSelectedFieldId] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [leaveDialogOpen, setLeaveDialogOpen] = useState(false);
  const [bgImgError, setBgImgError] = useState(false);
  const [sampleData, setSampleData] =
    useState<IdCardPreviewData>(SAMPLE_ID_CARD_DATA);

  useUnsavedChangesWarning(history.hasChanges);

  // Hanya sinkronkan dari server bila scope berubah atau tidak ada perubahan lokal (anti-overwrite)
  useEffect(() => {
    const scopeChanged = lastScopeKeyRef.current !== scopeKey;
    if (scopeChanged || !history.hasChanges) {
      lastScopeKeyRef.current = scopeKey;
      history.replaceFromServer(initialSnapshot);
      if (scopeChanged) {
        setSelectedFieldId(null);
      }
    }
  }, [
    scopeKey,
    initialSnapshot,
    history.hasChanges,
    history.replaceFromServer,
  ]);

  useEffect(() => {
    return () => {
      if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
    };
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: reset error state when template/side changes
  useEffect(() => {
    setBgImgError(false);
  }, [frontTemplateUrl, backTemplateUrl, activeSide]);

  const currentFields = activeSide === "front" ? frontFields : backFields;

  const updateActiveSideLive = useCallback(
    (updater: (prev: IdCardLayoutField[]) => IdCardLayoutField[]) => {
      history.setLive((prev) =>
        activeSide === "front"
          ? { ...prev, front: updater(prev.front) }
          : { ...prev, back: updater(prev.back) },
      );
      setJustSaved(false);
    },
    [activeSide, history.setLive],
  );

  const commitActiveSide = useCallback(
    (updater: (prev: IdCardLayoutField[]) => IdCardLayoutField[]) => {
      history.commit((prev) =>
        activeSide === "front"
          ? { ...prev, front: updater(prev.front) }
          : { ...prev, back: updater(prev.back) },
      );
      setJustSaved(false);
    },
    [activeSide, history.commit],
  );

  const handleDragMove = useCallback(
    (id: string, xPct: number, yPct: number) => {
      updateActiveSideLive((prev) =>
        prev.map((f) => (f.id === id ? { ...f, xPct, yPct } : f)),
      );
    },
    [updateActiveSideLive],
  );

  const handleDragEnd = useCallback(
    (id: string, xPct: number, yPct: number) => {
      updateActiveSideLive((prev) =>
        prev.map((f) => (f.id === id ? { ...f, xPct, yPct } : f)),
      );
      history.commitLive();
    },
    [updateActiveSideLive, history.commitLive],
  );

  const {
    canvasRef,
    canvasSize,
    activeDragId,
    snapGuides,
    handleElementPointerDown,
    shouldSuppressCanvasClick,
  } = useCanvasDrag({
    mountKey: `${activeTab}-${activeSide}`,
    aspectHeightOverWidth: 85 / 55,
    onDragMove: handleDragMove,
    onDragEnd: handleDragEnd,
    onSelect: setSelectedFieldId,
  });

  const effectiveCanvasWidth = canvasSize.width > 0 ? canvasSize.width : 340;

  const handleUpdateFieldLive = useCallback(
    (updated: IdCardLayoutField) => {
      updateActiveSideLive((prev) =>
        prev.map((f) => (f.id === updated.id ? updated : f)),
      );
    },
    [updateActiveSideLive],
  );

  const handleUpdateField = useCallback(
    (updated: IdCardLayoutField) => {
      commitActiveSide((prev) =>
        prev.map((f) => (f.id === updated.id ? updated : f)),
      );
    },
    [commitActiveSide],
  );

  const handleToggleVisibility = useCallback(
    (id: string) => {
      commitActiveSide((prev) =>
        prev.map((f) =>
          f.id === id ? { ...f, visible: f.visible === false } : f,
        ),
      );
    },
    [commitActiveSide],
  );

  const handleAddCustomText = useCallback(() => {
    if (currentFields.length >= ID_CARD_MAX_FIELDS) {
      toast.warning(
        `Maksimal ${ID_CARD_MAX_FIELDS} elemen pada satu sisi ID Card.`,
      );
      return;
    }
    const newId = generateCustomFieldId();
    const customCount =
      currentFields.filter((f) => f.type === "custom").length + 1;
    const newField: IdCardLayoutField = {
      id: newId,
      label: `Teks ${activeSide === "front" ? "Depan" : "Belakang"} ${customCount}`,
      type: "custom",
      xPct: 50,
      yPct: activeSide === "front" ? 65 : 90,
      scale: 1,
      baseEm: 0.85,
      maxWidthPct: 84,
      visible: true,
      text: "Teks Baru",
      color: activeSide === "front" ? "#0b2d4d" : "#ffffff",
      bold: false,
      italic: false,
      uppercase: false,
      align: "center",
    };
    commitActiveSide((prev) => [...prev, newField]);
    setSelectedFieldId(newId);
    if (typeof window !== "undefined" && window.innerWidth < 1280) {
      setMobileInspectorOpen(true);
    }
    toast.success("Elemen teks ditambahkan");
  }, [activeSide, currentFields, commitActiveSide]);

  const handleDeleteField = useCallback(
    (id: string) => {
      commitActiveSide((prev) => prev.filter((f) => f.id !== id));
      setSelectedFieldId(null);
      toast.info("Elemen dihapus");
    },
    [commitActiveSide],
  );

  const handleNudgeSelected = useCallback(
    (dx: number, dy: number) => {
      if (!selectedFieldId) return;
      commitActiveSide((prev) =>
        prev.map((f) =>
          f.id === selectedFieldId
            ? {
                ...f,
                xPct: clampPct(f.xPct + dx),
                yPct: clampPct(f.yPct + dy),
              }
            : f,
        ),
      );
    },
    [selectedFieldId, commitActiveSide],
  );

  const selectedField =
    currentFields.find((f) => f.id === selectedFieldId) ?? null;

  useBuilderKeyboard({
    enabled: activeTab === "editor",
    hasSelected: Boolean(selectedField),
    canDeleteSelected: selectedField?.type === "custom",
    onDeselect: () => setSelectedFieldId(null),
    onNudge: handleNudgeSelected,
    onDeleteSelected: () => {
      if (selectedField?.type === "custom") {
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

  const handleResetCurrentSide = () => {
    commitActiveSide(() =>
      activeSide === "front"
        ? DEFAULT_ID_CARD_FRONT_FIELDS.map((f) => ({ ...f }))
        : DEFAULT_ID_CARD_BACK_FIELDS.map((f) => ({ ...f })),
    );
    setSelectedFieldId(null);
    toast.info(
      `Tata letak sisi ${activeSide === "front" ? "depan" : "belakang"} dikembalikan ke default. Tekan Simpan untuk menerapkan.`,
    );
  };

  const handleSave = async () => {
    if (isSaving) return;
    try {
      await onSaveLayout({ frontLayout: frontFields, backLayout: backFields });
      history.markSaved({
        front: frontFields.map((f) => ({ ...f })),
        back: backFields.map((f) => ({ ...f })),
      });
      setJustSaved(true);
      if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
      savedTimerRef.current = setTimeout(() => setJustSaved(false), 2500);
    } catch {
      setJustSaved(false);
    }
  };

  const handleBackClick = () => {
    if (history.hasChanges) {
      setLeaveDialogOpen(true);
    } else {
      router.push(backHref);
    }
  };

  const resolvedActiveTemplateSrc = resolveIdCardMediaUrl(
    activeSide === "front" ? frontTemplateUrl : backTemplateUrl,
    ID_CARD_DEFAULT_TEMPLATE_URLS[activeSide],
  );
  const activeTemplateSrc = bgImgError
    ? ID_CARD_DEFAULT_TEMPLATE_URLS[activeSide]
    : resolvedActiveTemplateSrc;

  const inspectorProps: InspectorProps = {
    activeSide,
    activeTab,
    fields: currentFields,
    selectedField,
    sampleData,
    onSelectField: setSelectedFieldId,
    onUpdateFieldLive: handleUpdateFieldLive,
    onCommitLive: history.commitLive,
    onUpdateField: handleUpdateField,
    onToggleVisibility: handleToggleVisibility,
    onAddCustomText: handleAddCustomText,
    onDeleteField: handleDeleteField,
    onUpdateSampleData: setSampleData,
    onBackToEditor: () => setActiveTab("editor"),
  };

  return (
    <div
      className={`flex flex-col h-full bg-background ${isFullscreen ? "fixed inset-0 z-[49]" : ""}`}
    >
      {/* Top Toolbar */}
      <header className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2.5 border-b bg-card shrink-0">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleBackClick}
            className="h-9 pointer-coarse:h-11 gap-1.5"
          >
            <ArrowLeft className="size-4" />
            <span className="hidden sm:inline">Kembali</span>
          </Button>

          <div className="h-5 w-px bg-border hidden sm:block" />

          {/* Side Switcher (Only relevant in Editor mode; Preview shows both sides) */}
          {activeTab === "editor" && (
            <div className="inline-flex rounded-lg border bg-muted/50 p-0.5">
              <button
                type="button"
                onClick={() => {
                  setActiveSide("front");
                  setSelectedFieldId(null);
                }}
                className={`min-h-8 pointer-coarse:min-h-10 px-3 rounded-md text-xs font-medium transition-colors ${
                  activeSide === "front"
                    ? "bg-background text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Sisi Depan
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveSide("back");
                  setSelectedFieldId(null);
                }}
                className={`min-h-8 pointer-coarse:min-h-10 px-3 rounded-md text-xs font-medium transition-colors ${
                  activeSide === "back"
                    ? "bg-background text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Sisi Belakang
              </button>
            </div>
          )}

          {/* Editor / Preview Switcher */}
          <div className="inline-flex rounded-lg border bg-muted/50 p-0.5">
            <button
              type="button"
              onClick={() => setActiveTab("editor")}
              className={`min-h-8 pointer-coarse:min-h-10 px-2.5 rounded-md text-xs font-medium inline-flex items-center gap-1 transition-colors ${
                activeTab === "editor"
                  ? "bg-background text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Pencil className="size-3.5" />
              <span>Editor</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab("preview");
                setSelectedFieldId(null);
              }}
              className={`min-h-8 pointer-coarse:min-h-10 px-2.5 rounded-md text-xs font-medium inline-flex items-center gap-1 transition-colors ${
                activeTab === "preview"
                  ? "bg-background text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Eye className="size-3.5" />
              <span>Preview</span>
            </button>
          </div>

          {officeName && (
            <div className="hidden md:flex items-center gap-1.5">
              <Badge variant="outline" className="text-xs">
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
            <span>{activeTab === "preview" ? "Data Uji" : "Properti"}</span>
          </Button>

          {activeTab === "editor" && (
            <>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={!history.canUndo}
                onClick={history.undo}
                className="h-9 pointer-coarse:h-11 px-2 gap-1 text-xs"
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
                className="h-9 pointer-coarse:h-11 px-2 gap-1 text-xs"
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
                    className="h-9 pointer-coarse:h-11 gap-1 text-xs"
                    title="Reset sisi aktif ke default"
                  >
                    <RotateCcw className="size-3.5" />
                    <span className="hidden md:inline">Reset</span>
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>
                      Reset Sisi {activeSide === "front" ? "Depan" : "Belakang"}{" "}
                      ke Default?
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                      Posisi dan gaya elemen pada sisi{" "}
                      {activeSide === "front" ? "depan" : "belakang"} akan
                      dikembalikan ke bawaan PLN. Anda tetap dapat menekan Undo
                      sebelum menyimpan.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Batal</AlertDialogCancel>
                    <AlertDialogAction onClick={handleResetCurrentSide}>
                      Ya, Reset
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </>
          )}

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setIsFullscreen((v) => !v)}
            className="hidden sm:inline-flex size-9 p-0"
            title={isFullscreen ? "Keluar layar penuh" : "Layar penuh"}
          >
            {isFullscreen ? (
              <Minimize2 className="size-4" />
            ) : (
              <Maximize2 className="size-4" />
            )}
          </Button>

          <Button
            type="button"
            size="sm"
            disabled={isSaving}
            onClick={() => void handleSave()}
            className={`h-9 pointer-coarse:h-11 gap-1.5 text-xs ${
              justSaved ? "bg-emerald-600 hover:bg-emerald-700 text-white" : ""
            }`}
          >
            {justSaved ? (
              <Check className="size-3.5" />
            ) : (
              <Save className="size-3.5" />
            )}
            <span>
              {isSaving
                ? "Menyimpan..."
                : justSaved
                  ? "Tersimpan"
                  : "Simpan Layout"}
            </span>
          </Button>
        </div>
      </header>

      {/* Main Workspace */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Canvas Area (my-auto avoids top clipping on short screens) */}
        {/* biome-ignore lint/a11y/useKeyWithClickEvents: keyboard Escape handled globally by useBuilderKeyboard */}
        <div
          className="flex-1 overflow-auto bg-muted/40 p-4 sm:p-8 flex flex-col items-center"
          onClick={() => {
            if (activeTab === "editor" && !shouldSuppressCanvasClick()) {
              setSelectedFieldId(null);
            }
          }}
          role="presentation"
        >
          {activeTab === "editor" ? (
            <div className="my-auto w-full max-w-[360px] sm:max-w-[400px] space-y-3">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span className="font-medium text-foreground inline-flex items-center gap-1.5">
                  <FlipHorizontal2 className="size-3.5 text-primary" />
                  {activeSide === "front"
                    ? "Sisi Depan (55 x 85 mm)"
                    : "Sisi Belakang (55 x 85 mm)"}
                </span>
                <span className="font-mono text-[11px]">
                  Seret langsung pada elemen
                </span>
              </div>

              <div
                ref={canvasRef}
                className="relative w-full aspect-[55/85] overflow-hidden rounded-xl border-2 border-border bg-white shadow-lg select-none"
                style={{
                  fontSize: `${effectiveCanvasWidth * ID_CARD_EM_RATIO}px`,
                  fontFamily: ID_CARD_CANVAS_FONT_FAMILY,
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={activeTemplateSrc}
                  alt={
                    activeSide === "front"
                      ? "Template Depan"
                      : "Template Belakang"
                  }
                  className="absolute inset-0 h-full w-full object-cover pointer-events-none select-none"
                  draggable={false}
                  onError={() => {
                    if (
                      !bgImgError &&
                      activeTemplateSrc !==
                        ID_CARD_DEFAULT_TEMPLATE_URLS[activeSide]
                    ) {
                      setBgImgError(true);
                    }
                  }}
                />

                {/* Center Vertical & Horizontal Snap Guides */}
                {(selectedField || snapGuides.x) && (
                  <div
                    className={`pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2 z-30 ${
                      snapGuides.x
                        ? "bg-[#0077b6]"
                        : "border-l border-dashed border-primary/35"
                    }`}
                  />
                )}
                {snapGuides.y && (
                  <div className="pointer-events-none absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-[#0077b6] z-30" />
                )}

                {currentFields.map((field) => {
                  if (field.visible === false) return null;
                  const isSelected = field.id === selectedFieldId;
                  const isDragging = activeDragId === field.id;
                  const accent =
                    field.type === "photo"
                      ? field.borderColor || "#0077b6"
                      : field.color && field.color.toLowerCase() !== "#ffffff"
                        ? field.color
                        : "#0077b6";
                  const flipBadgeBelow = field.yPct < 12;

                  return (
                    <div
                      key={`${activeSide}-${field.id}`}
                      // biome-ignore lint/a11y/useSemanticElements: draggable canvas node wraps positioned block content and cannot be a native button
                      role="button"
                      aria-roledescription="elemen yang dapat diseret"
                      tabIndex={0}
                      aria-label={`Elemen ${field.label}`}
                      onPointerDown={handleElementPointerDown(
                        field.id,
                        field.xPct,
                        field.yPct,
                      )}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedFieldId(field.id);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedFieldId(field.id);
                        }
                      }}
                      className="absolute select-none touch-none cursor-grab active:cursor-grabbing focus:outline-none"
                      style={{
                        left: `${field.xPct}%`,
                        top: `${field.yPct}%`,
                        transform: "translate(-50%, -50%)",
                        zIndex: isDragging ? 50 : isSelected ? 40 : 10,
                        outline: isSelected
                          ? `2px dashed ${accent}`
                          : "1px dashed rgba(100, 116, 139, 0.4)",
                        outlineOffset: "3px",
                        borderRadius: "4px",
                      }}
                    >
                      <span
                        className={`absolute left-1/2 -translate-x-1/2 flex items-center gap-0.5 px-1.5 py-0.5 rounded-full shadow-xs pointer-events-none ${
                          flipBadgeBelow
                            ? "top-full mt-1.5"
                            : "bottom-full mb-1.5"
                        }`}
                        style={{
                          background: accent,
                          fontSize: "9px",
                          fontFamily: "system-ui, sans-serif",
                          color: "#ffffff",
                          fontWeight: 600,
                          lineHeight: 1.1,
                          whiteSpace: "nowrap",
                          opacity: isSelected || isDragging ? 1 : 0.72,
                        }}
                      >
                        <GripVertical className="size-2.5" />
                        <span>{field.label}</span>
                      </span>

                      <EditorCardElementContent
                        field={field}
                        canvasWidth={effectiveCanvasWidth}
                        sampleData={sampleData}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="my-auto w-full max-w-3xl">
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
                    showEmptyLogoPlaceholder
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
                    showEmptyLogoPlaceholder
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Desktop Sidebar Inspector */}
        <aside className="hidden xl:flex w-80 shrink-0 border-l bg-card flex-col overflow-hidden">
          <IdCardInspector {...inspectorProps} />
        </aside>
      </div>

      {/* Mobile / Tablet Inspector Sheet */}
      <Sheet open={mobileInspectorOpen} onOpenChange={setMobileInspectorOpen}>
        <SheetContent
          side="right"
          className="w-[320px] sm:w-[360px] p-0 flex flex-col"
        >
          <SheetHeader className="sr-only">
            <SheetTitle>Inspector Properti ID Card</SheetTitle>
            <SheetDescription>
              Atur elemen, posisi, dan gaya ID Card
            </SheetDescription>
          </SheetHeader>
          <IdCardInspector {...inspectorProps} inSheet />
        </SheetContent>
      </Sheet>

      {/* Unsaved Changes Leave Confirmation */}
      <AlertDialog open={leaveDialogOpen} onOpenChange={setLeaveDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Keluar Tanpa Menyimpan Perubahan?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Anda memiliki perubahan tata letak ID Card yang belum disimpan.
              Jika keluar sekarang, perubahan tersebut akan hilang.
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
