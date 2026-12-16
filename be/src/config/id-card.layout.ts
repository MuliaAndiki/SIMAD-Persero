/**
 * Konfigurasi dimensi dan tata letak default ID Card Peserta Magang SIMAD.
 *
 * Dimensi resmi template di SIMAD/Card:
 * - Portrait CR80 / RFID Smart Card: 55 mm x 85 mm (155.906 pt x 240.947 pt)
 * - 1em kanvas editor = 4.8% lebar kanvas (sinkron dengan IdCardCanvas.tsx di frontend)
 */

export const ID_CARD_PAGE = {
  width: 155.906,
  height: 240.947,
  widthMm: 55,
  heightMm: 85,
  emRatio: 0.048,
} as const;

export const ID_CARD_DEFAULT_ASSET_FILES = {
  front: 'ID_CARD_FRONT.png',
  back: 'ID_CARD_BACK.png',
} as const;

export type IdCardSide = 'front' | 'back';
export type IdCardFieldType = 'photo' | 'logo' | 'system' | 'custom';
export type IdCardPhotoShape = 'rounded' | 'circle' | 'square';

export interface IdCardLayoutField {
  id: string;
  label: string;
  type: IdCardFieldType;
  xPct: number;
  yPct: number;
  scale: number;
  widthPct?: number;
  heightPct?: number;
  visible?: boolean;
  text: string;
  color?: string;
  bold?: boolean;
  italic?: boolean;
  uppercase?: boolean;
  align?: 'center' | 'left' | 'right';
  letterSpacing?: string;
  baseEm?: number;
  maxWidthPct?: number;
  shape?: IdCardPhotoShape;
  borderRadiusPct?: number;
  borderColor?: string;
  borderWidth?: number;
}

/**
 * Tata letak default Sisi Depan diselaraskan pada area kosong template
 * `ID CARD BAGIAN DEPAN.pdf`:
 * - 0%-20%  : Logo Danantara Indonesia & PLN (bawaan template)
 * - 21%-48% : Area foto profil peserta
 * - 49%-65% : Teks "Peserta Magang / PT PLN (Persero) / UID Aceh" (bawaan template)
 * - 66%-96% : Nama peserta, NPM/NIM, dan logo kampus
 */
export const DEFAULT_ID_CARD_FRONT_LAYOUT: IdCardLayoutField[] = [
  {
    id: 'photo',
    label: 'Foto Peserta',
    type: 'photo',
    xPct: 50,
    yPct: 34.5,
    scale: 1,
    widthPct: 38,
    heightPct: 25.5,
    visible: true,
    text: '',
    shape: 'rounded',
    borderRadiusPct: 12,
    borderColor: '#0077b6',
    borderWidth: 1.5,
    align: 'center',
  },
  {
    id: 'fullName',
    label: 'Nama Peserta',
    type: 'system',
    xPct: 50,
    yPct: 71.5,
    scale: 1,
    baseEm: 1.18,
    maxWidthPct: 86,
    visible: true,
    text: '',
    color: '#0b2d4d',
    bold: true,
    italic: false,
    uppercase: true,
    align: 'center',
  },
  {
    id: 'studentNumber',
    label: 'NPM / NIM',
    type: 'system',
    xPct: 50,
    yPct: 78,
    scale: 1,
    baseEm: 0.9,
    maxWidthPct: 86,
    visible: true,
    text: '',
    color: '#0077b6',
    bold: true,
    italic: false,
    uppercase: false,
    letterSpacing: '0.04em',
    align: 'center',
  },
  {
    id: 'institutionLogo',
    label: 'Logo Kampus',
    type: 'logo',
    xPct: 50,
    yPct: 88.5,
    scale: 1,
    widthPct: 26,
    heightPct: 11.5,
    visible: true,
    text: '',
    align: 'center',
  },
  {
    id: 'institutionName',
    label: 'Nama Kampus',
    type: 'system',
    xPct: 50,
    yPct: 82.5,
    scale: 1,
    baseEm: 0.72,
    maxWidthPct: 84,
    visible: false,
    text: '',
    color: '#334155',
    bold: false,
    italic: false,
    uppercase: false,
    align: 'center',
  },
  {
    id: 'departmentName',
    label: 'Bidang Penempatan',
    type: 'system',
    xPct: 50,
    yPct: 85.5,
    scale: 1,
    baseEm: 0.72,
    maxWidthPct: 84,
    visible: false,
    text: '',
    color: '#334155',
    bold: false,
    italic: false,
    uppercase: false,
    align: 'center',
  },
  {
    id: 'period',
    label: 'Periode Magang',
    type: 'system',
    xPct: 50,
    yPct: 95.5,
    scale: 1,
    baseEm: 0.68,
    maxWidthPct: 84,
    visible: false,
    text: '',
    color: '#475569',
    bold: false,
    italic: false,
    uppercase: false,
    align: 'center',
  },
];

/**
 * Tata letak default Sisi Belakang:
 * Template `ID CARD BAGIAN BELAKANG.pdf` sudah memuat ketentuan resmi PLN UID Aceh.
 * Field sistem disediakan dalam kondisi nonaktif (`visible: false`) agar admin dapat
 * mengaktifkannya atau menambah teks kustom kapan saja pada sisi belakang.
 */
export const DEFAULT_ID_CARD_BACK_LAYOUT: IdCardLayoutField[] = [
  {
    id: 'departmentName',
    label: 'Bidang Penempatan',
    type: 'system',
    xPct: 50,
    yPct: 89.5,
    scale: 1,
    baseEm: 0.74,
    maxWidthPct: 84,
    visible: false,
    text: '',
    color: '#ffffff',
    bold: true,
    italic: false,
    uppercase: false,
    align: 'center',
  },
  {
    id: 'period',
    label: 'Periode Magang',
    type: 'system',
    xPct: 50,
    yPct: 93.5,
    scale: 1,
    baseEm: 0.68,
    maxWidthPct: 84,
    visible: false,
    text: '',
    color: '#e2f1f8',
    bold: false,
    italic: false,
    uppercase: false,
    align: 'center',
  },
];

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const LETTER_SPACING_RE = /^-?\d*\.?\d+(em|px)$/;

function clampNum(value: unknown, fallback: number, min: number, max: number): number {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}

/**
 * Validasi & sanitasi array layout ID Card dari klien maupun database.
 */
export function sanitizeIdCardLayout(
  input: unknown,
  options: { allowEmpty?: boolean } = {},
): IdCardLayoutField[] | null {
  if (!Array.isArray(input) || input.length > 40) return null;
  if (!options.allowEmpty && input.length === 0) return null;

  const out: IdCardLayoutField[] = [];
  const seen = new Set<string>();

  for (const raw of input) {
    if (!raw || typeof raw !== 'object') return null;
    const f = raw as Record<string, unknown>;
    if (typeof f.id !== 'string' || !f.id.trim()) return null;

    const id = f.id.trim().slice(0, 60);
    if (seen.has(id)) continue;
    seen.add(id);

    const type: IdCardFieldType =
      f.type === 'photo' || f.type === 'logo' || f.type === 'custom' ? f.type : 'system';
    const label = typeof f.label === 'string' && f.label.trim() ? f.label.trim().slice(0, 100) : id;
    const align: 'center' | 'left' | 'right' =
      f.align === 'left' || f.align === 'right' ? f.align : 'center';
    const shape: IdCardPhotoShape =
      f.shape === 'circle' || f.shape === 'square' ? f.shape : 'rounded';

    out.push({
      id,
      label,
      type,
      xPct: clampNum(f.xPct, 50, 0, 100),
      yPct: clampNum(f.yPct, 50, 0, 100),
      scale: clampNum(f.scale, 1, 0.25, 4),
      widthPct:
        type === 'photo' || type === 'logo'
          ? clampNum(f.widthPct, type === 'photo' ? 38 : 26, 5, 95)
          : undefined,
      heightPct:
        type === 'photo' || type === 'logo'
          ? clampNum(f.heightPct, type === 'photo' ? 25.5 : 11.5, 5, 95)
          : undefined,
      visible: f.visible === undefined ? true : Boolean(f.visible),
      text: typeof f.text === 'string' ? f.text.slice(0, 500) : '',
      color: typeof f.color === 'string' && HEX_COLOR_RE.test(f.color) ? f.color : '#0b2d4d',
      bold: Boolean(f.bold),
      italic: Boolean(f.italic),
      uppercase: Boolean(f.uppercase),
      align,
      letterSpacing:
        typeof f.letterSpacing === 'string' && LETTER_SPACING_RE.test(f.letterSpacing)
          ? f.letterSpacing
          : undefined,
      baseEm: clampNum(f.baseEm, 0.9, 0.3, 4),
      maxWidthPct: clampNum(f.maxWidthPct, 86, 15, 98),
      shape: type === 'photo' ? shape : undefined,
      borderRadiusPct: type === 'photo' ? clampNum(f.borderRadiusPct, 12, 0, 50) : undefined,
      borderColor:
        type === 'photo' && typeof f.borderColor === 'string' && HEX_COLOR_RE.test(f.borderColor)
          ? f.borderColor
          : type === 'photo'
            ? '#0077b6'
            : undefined,
      borderWidth: type === 'photo' ? clampNum(f.borderWidth, 1.5, 0, 8) : undefined,
    });
  }

  return out;
}
