/**
 * Layout sertifikat (posisi dalam persen kanvas) — HARUS sama dengan
 * DEFAULT_FIELDS di fe/src/components/organisms/certificate/CertificateDragEditor.tsx
 * agar hasil PDF identik dengan preview Layout Builder.
 */

export interface CertificateLayoutField {
  id: string;
  label: string;
  type: 'system' | 'custom' | 'qr' | 'signature';
  xPct: number;
  yPct: number;
  scale: number;
  text: string;
  color?: string;
  bold?: boolean;
  italic?: boolean;
  uppercase?: boolean;
  align?: 'center' | 'left' | 'right';
  letterSpacing?: string;
  baseEm?: number;
}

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
  text: '',
  color: '#000000',
  bold: false,
  italic: false,
  uppercase: false,
  align: 'center',
  ...o,
});

export const DEFAULT_CERTIFICATE_LAYOUT: CertificateLayoutField[] = [
  sys('title', 'Judul Sertifikat', 27, 1.55, {
    color: '#0ba1b9',
    bold: true,
    uppercase: true,
    letterSpacing: '0.22em',
  }),
  sys('subtitle', 'Teks "diberikan kepada"', 33.5, 0.75, { color: '#334155' }),
  sys('name', 'Nama Penerima', 40, 1.25, { bold: true, uppercase: true }),
  sys('nim', 'NIM', 46, 0.72, { bold: true }),
  sys('body', 'Paragraf Deskripsi', 53, 0.62, { color: '#1e293b' }),
  sys('grade', 'Nilai / Predikat', 60.5, 1.1, {
    color: '#0ba1b9',
    bold: true,
    uppercase: true,
    letterSpacing: '0.16em',
  }),
  sys('cityDate', 'Kota & Tanggal', 67.5, 0.62, { color: '#334155' }),
  {
    id: 'qrCode',
    label: 'QR Code Verifikasi',
    type: 'qr',
    xPct: 50,
    yPct: 76.5,
    scale: 1,
    baseEm: 1,
    text: '',
    align: 'center',
  },
  sys('verificationCode', 'Kode Verifikasi Pribadi', 83.2, 0.52, { color: '#475569' }),
  sys('signerName', 'Nama Pejabat Pengesahan', 87.5, 0.72, { bold: true, uppercase: true }),
  sys('signerRole', 'Jabatan Pejabat', 91, 0.6, { color: '#475569' }),
  sys('signerUnit', 'Unit PLN', 94.5, 0.6, { color: '#475569', text: 'PLN UID Aceh' }),
];

/** Validasi & normalisasi layout dari klien (otomatis migrasi elemen signature lama -> QR). */
export function sanitizeLayout(input: unknown): CertificateLayoutField[] | null {
  if (!Array.isArray(input) || input.length === 0 || input.length > 60) return null;
  const out: CertificateLayoutField[] = [];
  const num = (v: unknown, d: number, min: number, max: number) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d;
  };
  for (const raw of input) {
    if (!raw || typeof raw !== 'object') return null;
    const f = raw as Record<string, unknown>;
    if (typeof f.id !== 'string' || !f.id) return null;
    const isLegacySignature = f.type === 'signature' || f.id === 'signature';
    const type: CertificateLayoutField['type'] = isLegacySignature
      ? 'qr'
      : f.type === 'custom' || f.type === 'qr'
        ? f.type
        : 'system';
    const id = isLegacySignature ? 'qrCode' : f.id.slice(0, 60);
    const label = isLegacySignature
      ? 'QR Code Verifikasi'
      : typeof f.label === 'string'
        ? f.label.slice(0, 100)
        : id;
    const align = f.align === 'left' || f.align === 'right' ? f.align : 'center';
    out.push({
      id,
      label,
      type,
      xPct: num(f.xPct, 50, 0, 100),
      yPct: num(f.yPct, 50, 0, 100),
      scale: num(f.scale, 1, 0.1, 10),
      baseEm: num(f.baseEm, 0.85, 0.1, 10),
      text: typeof f.text === 'string' ? f.text.slice(0, 1000) : '',
      color: typeof f.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(f.color) ? f.color : '#000000',
      bold: Boolean(f.bold),
      italic: Boolean(f.italic),
      uppercase: Boolean(f.uppercase),
      align,
      letterSpacing:
        typeof f.letterSpacing === 'string' && /^-?\d*\.?\d+(em|px)$/.test(f.letterSpacing)
          ? f.letterSpacing
          : undefined,
    });
  }
  return out;
}
