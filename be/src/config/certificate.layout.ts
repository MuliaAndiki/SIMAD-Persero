/**
 * Layout sertifikat (posisi dalam persen kanvas) — HARUS sama dengan
 * DEFAULT_CERTIFICATE_FIELDS di fe/src/utils/certificate-layout.ts
 * agar hasil PDF identik 1:1 dengan pratinjau Layout Builder.
 */

export interface CertificateLayoutField {
  id: string;
  label: string;
  type: 'system' | 'custom' | 'qr' | 'signature';
  xPct: number;
  yPct: number;
  scale: number;
  text: string;
  visible?: boolean;
  maxWidthPct?: number;
  color?: string;
  bold?: boolean;
  italic?: boolean;
  uppercase?: boolean;
  align?: 'center' | 'left' | 'right';
  letterSpacing?: string;
  baseEm?: number;
}

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const LETTER_SPACING_RE = /^-?\d*\.?\d+(em|px)$/;

const sys = (
  id: string,
  label: string,
  yPct: number,
  baseEm: number,
  o: Partial<CertificateLayoutField> = {},
): CertificateLayoutField => ({
  id,
  label,
  type: 'system',
  xPct: 50,
  yPct,
  scale: 1,
  baseEm,
  maxWidthPct: id === 'body' ? 68 : 84,
  visible: true,
  text: '',
  color: '#0b2d4d',
  bold: false,
  italic: false,
  uppercase: false,
  align: 'center',
  ...o,
});

export const DEFAULT_CERTIFICATE_LAYOUT: CertificateLayoutField[] = [
  sys('title', 'Judul Sertifikat', 25.5, 1.55, {
    color: '#0077b6',
    bold: true,
    uppercase: true,
    letterSpacing: '0.22em',
  }),
  sys('certificateNumber', 'Nomor Sertifikat', 30.2, 0.56, {
    color: '#475569',
    bold: true,
    letterSpacing: '0.04em',
  }),
  sys('subtitle', 'Teks "diberikan kepada"', 34.2, 0.75, { color: '#334155' }),
  sys('name', 'Nama Penerima', 40.2, 1.25, { bold: true, uppercase: true }),
  sys('nim', 'NIM / NPM', 46, 0.72, { bold: true }),
  sys('body', 'Paragraf Deskripsi', 53, 0.62, { color: '#1e293b', maxWidthPct: 68 }),
  sys('grade', 'Nilai / Predikat', 60.5, 1.1, {
    color: '#0077b6',
    bold: true,
    uppercase: true,
    letterSpacing: '0.16em',
  }),
  sys('cityDate', 'Kota & Tanggal', 67.5, 0.62, { color: '#334155' }),
  {
    id: 'qrCode',
    label: 'QR Verifikasi Resmi',
    type: 'qr',
    xPct: 50,
    yPct: 76,
    scale: 1,
    baseEm: 1,
    visible: true,
    text: '',
    align: 'center',
  },
  sys('verificationCode', 'Kode Verifikasi Pribadi', 83.2, 0.54, {
    color: '#0f172a',
    bold: true,
    letterSpacing: '0.06em',
  }),
  sys('signerName', 'Nama Pejabat Pengesahan', 88, 0.72, { bold: true, uppercase: true }),
  sys('signerRole', 'Jabatan Pejabat', 91.5, 0.6, { color: '#475569' }),
  sys('signerUnit', 'Unit PLN', 94.8, 0.6, { color: '#475569', text: '' }),
];

/**
 * Validasi & normalisasi layout dari klien atau database:
 * - Otomatis migrasi elemen `signature` lama menjadi `qrCode`
 * - Deduplikasi `id` dan memastikan maksimal satu elemen QR
 * - Menjaga batas skala, lebar maksimum teks, visibilitas, dan warna hex valid
 */
export function sanitizeLayout(input: unknown): CertificateLayoutField[] | null {
  if (!Array.isArray(input) || input.length === 0 || input.length > 60) return null;
  const out: CertificateLayoutField[] = [];
  const seen = new Set<string>();
  let hasQr = false;

  const num = (v: unknown, d: number, min: number, max: number) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d;
  };

  for (const raw of input) {
    if (!raw || typeof raw !== 'object') return null;
    const f = raw as Record<string, unknown>;
    if (typeof f.id !== 'string' || !f.id.trim()) return null;

    const rawId = f.id.trim();
    const isLegacySignature = f.type === 'signature' || rawId === 'signature';
    const isQr = isLegacySignature || f.type === 'qr' || rawId === 'qrCode';

    if (isQr) {
      if (hasQr) continue;
      hasQr = true;
    }

    const type: CertificateLayoutField['type'] = isQr
      ? 'qr'
      : f.type === 'custom'
        ? 'custom'
        : 'system';
    const id = isQr ? 'qrCode' : rawId.slice(0, 60);
    if (seen.has(id)) continue;
    seen.add(id);

    const label = isLegacySignature
      ? 'QR Verifikasi Resmi'
      : typeof f.label === 'string' && f.label.trim()
        ? f.label.trim().slice(0, 100)
        : id;
    const align: 'center' | 'left' | 'right' =
      f.align === 'left' || f.align === 'right' ? f.align : 'center';

    out.push({
      id,
      label,
      type,
      xPct: num(f.xPct, 50, 0, 100),
      yPct: num(f.yPct, 50, 0, 100),
      scale: num(f.scale, 1, 0.4, 2.5),
      baseEm: num(f.baseEm, 0.85, 0.3, 4),
      maxWidthPct: type === 'qr' ? undefined : num(f.maxWidthPct, id === 'body' ? 68 : 84, 15, 96),
      visible: f.visible === undefined ? true : Boolean(f.visible),
      text: type === 'qr' ? '' : typeof f.text === 'string' ? f.text.slice(0, 1000) : '',
      color:
        type === 'qr'
          ? undefined
          : typeof f.color === 'string' && HEX_COLOR_RE.test(f.color)
            ? f.color
            : '#0b2d4d',
      bold: type === 'qr' ? undefined : Boolean(f.bold),
      italic: type === 'qr' ? undefined : Boolean(f.italic),
      uppercase: type === 'qr' ? undefined : Boolean(f.uppercase),
      align,
      letterSpacing:
        type === 'qr'
          ? undefined
          : typeof f.letterSpacing === 'string' && LETTER_SPACING_RE.test(f.letterSpacing)
            ? f.letterSpacing
            : undefined,
    });
  }

  return out.length > 0 ? out : null;
}
