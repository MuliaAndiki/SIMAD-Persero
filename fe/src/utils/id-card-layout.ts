import type { IdCardLayoutField, IdCardSide } from "@/types/api/id-card.types";
import { resolveSkillIconPreviewSrc } from "@/utils/image-compress";

export const ID_CARD_EM_RATIO = 0.048;
export const ID_CARD_ASPECT_RATIO = 55 / 85;
export const ID_CARD_MAX_FIELDS = 40;
export const ID_CARD_CANVAS_FONT_FAMILY = "Helvetica, Arial, sans-serif";

export const ID_CARD_DEFAULT_TEMPLATE_URLS: Record<IdCardSide, string> = {
  front: "/images/id-card-front.png",
  back: "/images/id-card-back.png",
};

export interface IdCardPreviewData {
  fullName: string;
  studentNumber: string;
  photoUrl?: string | null;
  institutionLogoUrl?: string | null;
  institutionName?: string;
  departmentName?: string;
  officeName?: string;
  periodText?: string;
}

export const SAMPLE_ID_CARD_DATA: IdCardPreviewData = {
  fullName: "Alya Israj Fatin",
  studentNumber: "230401039",
  photoUrl: null,
  institutionLogoUrl: "/images/logo.png",
  institutionName: "Universitas Syiah Kuala",
  departmentName: "Teknologi Informasi",
  officeName: "PLN UID Aceh",
  periodText: "1 Jul 2026 - 30 Sep 2026",
};

/** Harus sinkron dengan DEFAULT_ID_CARD_FRONT_LAYOUT di be/src/config/id-card.layout.ts */
export const DEFAULT_ID_CARD_FRONT_FIELDS: IdCardLayoutField[] = [
  {
    id: "photo",
    label: "Foto Peserta",
    type: "photo",
    xPct: 50,
    yPct: 34.5,
    scale: 1,
    widthPct: 38,
    heightPct: 25.5,
    visible: true,
    text: "",
    shape: "rounded",
    borderRadiusPct: 12,
    borderColor: "#0077b6",
    borderWidth: 1.5,
    align: "center",
  },
  {
    id: "fullName",
    label: "Nama Peserta",
    type: "system",
    xPct: 50,
    yPct: 71.5,
    scale: 1,
    baseEm: 1.18,
    maxWidthPct: 86,
    visible: true,
    text: "",
    color: "#0b2d4d",
    bold: true,
    italic: false,
    uppercase: true,
    align: "center",
  },
  {
    id: "studentNumber",
    label: "NPM / NIM",
    type: "system",
    xPct: 50,
    yPct: 78,
    scale: 1,
    baseEm: 0.9,
    maxWidthPct: 86,
    visible: true,
    text: "",
    color: "#0077b6",
    bold: true,
    italic: false,
    uppercase: false,
    letterSpacing: "0.04em",
    align: "center",
  },
  {
    id: "institutionLogo",
    label: "Logo Kampus",
    type: "logo",
    xPct: 50,
    yPct: 88.5,
    scale: 1,
    widthPct: 26,
    heightPct: 11.5,
    visible: true,
    text: "",
    align: "center",
  },
  {
    id: "institutionName",
    label: "Nama Kampus",
    type: "system",
    xPct: 50,
    yPct: 82.5,
    scale: 1,
    baseEm: 0.72,
    maxWidthPct: 84,
    visible: false,
    text: "",
    color: "#334155",
    bold: false,
    italic: false,
    uppercase: false,
    align: "center",
  },
  {
    id: "departmentName",
    label: "Bidang Penempatan",
    type: "system",
    xPct: 50,
    yPct: 85.5,
    scale: 1,
    baseEm: 0.72,
    maxWidthPct: 84,
    visible: false,
    text: "",
    color: "#334155",
    bold: false,
    italic: false,
    uppercase: false,
    align: "center",
  },
  {
    id: "period",
    label: "Periode Magang",
    type: "system",
    xPct: 50,
    yPct: 95.5,
    scale: 1,
    baseEm: 0.68,
    maxWidthPct: 84,
    visible: false,
    text: "",
    color: "#475569",
    bold: false,
    italic: false,
    uppercase: false,
    align: "center",
  },
];

/** Harus sinkron dengan DEFAULT_ID_CARD_BACK_LAYOUT di be/src/config/id-card.layout.ts */
export const DEFAULT_ID_CARD_BACK_FIELDS: IdCardLayoutField[] = [
  {
    id: "departmentName",
    label: "Bidang Penempatan",
    type: "system",
    xPct: 50,
    yPct: 89.5,
    scale: 1,
    baseEm: 0.74,
    maxWidthPct: 84,
    visible: false,
    text: "",
    color: "#ffffff",
    bold: true,
    italic: false,
    uppercase: false,
    align: "center",
  },
  {
    id: "period",
    label: "Periode Magang",
    type: "system",
    xPct: 50,
    yPct: 93.5,
    scale: 1,
    baseEm: 0.68,
    maxWidthPct: 84,
    visible: false,
    text: "",
    color: "#e2f1f8",
    bold: false,
    italic: false,
    uppercase: false,
    align: "center",
  },
];

export function resolveIdCardMediaUrl(
  url?: string | null,
  fallback?: string,
): string {
  const resolved = resolveSkillIconPreviewSrc(url);
  if (resolved) return resolved;
  return fallback ?? "";
}

export function resolveIdCardFieldText(
  field: IdCardLayoutField,
  data: IdCardPreviewData,
): string {
  if (field.text?.trim()) {
    return field.text
      .replace(/\{fullName\}/g, data.fullName)
      .replace(/\{studentNumber\}/g, data.studentNumber)
      .replace(/\{institutionName\}/g, data.institutionName ?? "")
      .replace(/\{departmentName\}/g, data.departmentName ?? "")
      .replace(/\{officeName\}/g, data.officeName ?? "")
      .replace(/\{period\}/g, data.periodText ?? "");
  }

  if (field.type === "custom") {
    return "";
  }

  switch (field.id) {
    case "fullName":
      return data.fullName;
    case "studentNumber":
      return data.studentNumber ? `NPM: ${data.studentNumber}` : "";
    case "institutionName":
      return data.institutionName ?? "";
    case "departmentName":
      return data.departmentName ?? "";
    case "officeName":
      return data.officeName ?? "";
    case "period":
      return data.periodText ?? "";
    default:
      return "";
  }
}

export interface ComputedIdCardPhotoBox {
  drawW: number;
  drawH: number;
  borderRadiusPx: number;
  strokePx: number;
  borderColor: string;
}

/**
 * Menghitung dimensi bingkai foto & radius sudut dalam piksel agar 100% identik
 * antara IdCardCanvas, IdCardDragEditor, dan generator PDF backend (`id-card-pdf.util.ts`).
 */
export function computeIdCardPhotoBox(
  field: IdCardLayoutField,
  canvasWidth: number,
): ComputedIdCardPhotoBox {
  const safeWidth = Math.max(100, canvasWidth);
  const canvasHeight = safeWidth / ID_CARD_ASPECT_RATIO;
  const widthPx = ((field.widthPct ?? 38) / 100) * safeWidth * field.scale;
  const rawHeightPx =
    ((field.heightPct ?? 25.5) / 100) * canvasHeight * field.scale;
  const shape = field.shape ?? "rounded";

  const drawW = shape === "circle" ? Math.min(widthPx, rawHeightPx) : widthPx;
  const drawH =
    shape === "circle" ? Math.min(widthPx, rawHeightPx) : rawHeightPx;
  const minSide = Math.min(drawW, drawH);

  const borderRadiusPx =
    shape === "circle"
      ? minSide / 2
      : shape === "square"
        ? 0
        : minSide * ((field.borderRadiusPct ?? 12) / 100);

  const strokePx = ((field.borderWidth ?? 1.5) / 155.906) * safeWidth;
  return {
    drawW,
    drawH,
    borderRadiusPx,
    strokePx,
    borderColor: field.borderColor || "#0077b6",
  };
}

/**
 * Memperkirakan auto-shrink ukuran huruf `fullName` agar pratinjau kanvas
 * mencerminkan perilaku backend (`id-card-pdf.util.ts`) saat nama peserta sangat panjang (>2 baris).
 */
export function computeIdCardFieldFontSizeEm(
  field: IdCardLayoutField,
  text: string,
): number {
  const initialEm = (field.baseEm ?? 0.9) * field.scale;
  if (field.id !== "fullName" || !text.trim()) return initialEm;

  const maxWidthInEm = (field.maxWidthPct ?? 86) / (100 * ID_CARD_EM_RATIO);
  const avgCharFactor = field.uppercase ? 0.68 : 0.56;
  const boldFactor = field.bold ? 1.06 : 1;
  const minEm = Math.max(0.76, initialEm * 0.72);

  let currentEm = initialEm;
  const words = text.trim().split(/\s+/);

  for (let iter = 0; iter < 5; iter++) {
    const charWidthEm = currentEm * avgCharFactor * boldFactor;
    const spaceWidthEm = currentEm * 0.28;
    let lines = 1;
    let lineW = 0;

    for (const word of words) {
      const wordW = word.length * charWidthEm;
      if (lineW === 0) {
        lineW = wordW;
      } else if (lineW + spaceWidthEm + wordW <= maxWidthInEm) {
        lineW += spaceWidthEm + wordW;
      } else {
        lines += 1;
        lineW = wordW;
      }
    }

    if (lines <= 2 || currentEm <= minEm) break;
    currentEm = Math.max(minEm, Number((currentEm * 0.9).toFixed(3)));
  }

  return currentEm;
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "PM";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}
