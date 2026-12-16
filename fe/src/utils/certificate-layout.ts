import type { CertificateLayoutField } from '@/types/api/certificate.types';
import { resolveSkillIconPreviewSrc } from '@/utils/image-compress';

export const CERTIFICATE_EM_RATIO = 0.0175;
export const CERTIFICATE_ASPECT_RATIO = 297 / 210;
export const CERTIFICATE_DEFAULT_TEMPLATE_URL = '/images/FORMAT.png';
export const CERTIFICATE_MAX_FIELDS = 60;

export type CertificateFieldItem = CertificateLayoutField;

export interface CertificateSampleData {
  certificateNumber: string;
  internName: string;
  internNim: string;
  institutionName: string;
  departmentName: string;
  unitName: string;
  cityName: string;
  periodText: string;
  issueDateText: string;
  gradeText: string;
  signerName: string;
  signerRole: string;
  verificationCode: string;
  verificationUrl: string;
}

export const CERTIFICATE_COLOR_PRESETS = [
  { label: 'PLN Biru', value: '#0077b6' },
  { label: 'PLN Navy', value: '#0b2d4d' },
  { label: 'PLN Emas', value: '#fdb913' },
  { label: 'Hitam', value: '#000000' },
  { label: 'Slate Gelap', value: '#1e293b' },
  { label: 'Abu-abu', value: '#475569' },
  { label: 'Merah', value: '#dc2626' },
  { label: 'Putih', value: '#ffffff' },
] as const;

/** Harus sinkron 100% dengan DEFAULT_CERTIFICATE_LAYOUT di be/src/config/certificate.layout.ts */
export const DEFAULT_CERTIFICATE_FIELDS: CertificateFieldItem[] = [
  {
    id: 'title',
    label: 'Judul Sertifikat',
    type: 'system',
    xPct: 50,
    yPct: 25.5,
    scale: 1,
    baseEm: 1.55,
    maxWidthPct: 84,
    visible: true,
    text: '',
    color: '#0077b6',
    bold: true,
    italic: false,
    uppercase: true,
    letterSpacing: '0.22em',
    align: 'center',
  },
  {
    id: 'certificateNumber',
    label: 'Nomor Sertifikat',
    type: 'system',
    xPct: 50,
    yPct: 30.2,
    scale: 1,
    baseEm: 0.56,
    maxWidthPct: 84,
    visible: true,
    text: '',
    color: '#475569',
    bold: true,
    italic: false,
    uppercase: false,
    letterSpacing: '0.04em',
    align: 'center',
  },
  {
    id: 'subtitle',
    label: 'Teks "diberikan kepada"',
    type: 'system',
    xPct: 50,
    yPct: 34.2,
    scale: 1,
    baseEm: 0.75,
    maxWidthPct: 84,
    visible: true,
    text: '',
    color: '#334155',
    bold: false,
    italic: false,
    uppercase: false,
    align: 'center',
  },
  {
    id: 'name',
    label: 'Nama Penerima',
    type: 'system',
    xPct: 50,
    yPct: 40.2,
    scale: 1,
    baseEm: 1.25,
    maxWidthPct: 84,
    visible: true,
    text: '',
    color: '#0b2d4d',
    bold: true,
    italic: false,
    uppercase: true,
    align: 'center',
  },
  {
    id: 'nim',
    label: 'NIM / NPM',
    type: 'system',
    xPct: 50,
    yPct: 46,
    scale: 1,
    baseEm: 0.72,
    maxWidthPct: 84,
    visible: true,
    text: '',
    color: '#0b2d4d',
    bold: true,
    italic: false,
    uppercase: false,
    align: 'center',
  },
  {
    id: 'body',
    label: 'Paragraf Deskripsi',
    type: 'system',
    xPct: 50,
    yPct: 53,
    scale: 1,
    baseEm: 0.62,
    maxWidthPct: 68,
    visible: true,
    text: '',
    color: '#1e293b',
    bold: false,
    italic: false,
    uppercase: false,
    align: 'center',
  },
  {
    id: 'grade',
    label: 'Nilai / Predikat',
    type: 'system',
    xPct: 50,
    yPct: 60.5,
    scale: 1,
    baseEm: 1.1,
    maxWidthPct: 84,
    visible: true,
    text: '',
    color: '#0077b6',
    bold: true,
    italic: false,
    uppercase: true,
    letterSpacing: '0.16em',
    align: 'center',
  },
  {
    id: 'cityDate',
    label: 'Kota & Tanggal',
    type: 'system',
    xPct: 50,
    yPct: 67.5,
    scale: 1,
    baseEm: 0.62,
    maxWidthPct: 84,
    visible: true,
    text: '',
    color: '#334155',
    bold: false,
    italic: false,
    uppercase: false,
    align: 'center',
  },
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
  {
    id: 'verificationCode',
    label: 'Kode Verifikasi Pribadi',
    type: 'system',
    xPct: 50,
    yPct: 83.2,
    scale: 1,
    baseEm: 0.54,
    maxWidthPct: 84,
    visible: true,
    text: '',
    color: '#0f172a',
    bold: true,
    italic: false,
    uppercase: false,
    letterSpacing: '0.06em',
    align: 'center',
  },
  {
    id: 'signerName',
    label: 'Nama Pejabat Pengesahan',
    type: 'system',
    xPct: 50,
    yPct: 88,
    scale: 1,
    baseEm: 0.72,
    maxWidthPct: 84,
    visible: true,
    text: '',
    color: '#0b2d4d',
    bold: true,
    italic: false,
    uppercase: true,
    align: 'center',
  },
  {
    id: 'signerRole',
    label: 'Jabatan Pejabat',
    type: 'system',
    xPct: 50,
    yPct: 91.5,
    scale: 1,
    baseEm: 0.6,
    maxWidthPct: 84,
    visible: true,
    text: '',
    color: '#475569',
    bold: false,
    italic: false,
    uppercase: false,
    align: 'center',
  },
  {
    id: 'signerUnit',
    label: 'Unit PLN',
    type: 'system',
    xPct: 50,
    yPct: 94.8,
    scale: 1,
    baseEm: 0.6,
    maxWidthPct: 84,
    visible: true,
    text: '',
    color: '#475569',
    bold: false,
    italic: false,
    uppercase: false,
    align: 'center',
  },
];

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const LETTER_SPACING_RE = /^-?\d*\.?\d+(em|px)$/;

function clampNumber(value: unknown, fallback: number, min: number, max: number): number {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}

/**
 * Sanitasi defensif array layout sertifikat dari API/state agar tidak pernah crash
 * saat merender `.toFixed()`, migrasi `signature` lama -> `qrCode`, dan memastikan
 * elemen QR & kode verifikasi selalu tersedia.
 */
export function sanitizeCertificateFields(input: unknown): CertificateFieldItem[] {
  if (!Array.isArray(input) || input.length === 0) {
    return DEFAULT_CERTIFICATE_FIELDS.map((f) => ({ ...f }));
  }

  const mapped: CertificateFieldItem[] = [];
  const seen = new Set<string>();
  let hasQr = false;
  let hasVerificationCode = false;

  for (const raw of input) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Record<string, unknown>;
    const rawId = typeof item.id === 'string' ? item.id.trim() : '';
    if (!rawId) continue;

    const rawType = typeof item.type === 'string' ? item.type : 'custom';
    const isLegacySignature = rawId === 'signature' || rawType === 'signature';
    const isQr = isLegacySignature || rawId === 'qrCode' || rawType === 'qr';

    if (isQr) {
      if (hasQr) continue;
      hasQr = true;
      seen.add('qrCode');
      mapped.push({
        id: 'qrCode',
        label: isLegacySignature
          ? 'QR Verifikasi Resmi'
          : typeof item.label === 'string' && item.label.trim()
            ? item.label.trim().slice(0, 100)
            : 'QR Verifikasi Resmi',
        type: 'qr',
        xPct: clampNumber(item.xPct, 50, 0, 100),
        yPct: clampNumber(item.yPct, 76, 0, 100),
        scale: clampNumber(item.scale, 1, 0.4, 2.5),
        baseEm: clampNumber(item.baseEm, 1, 0.3, 4),
        visible: item.visible === undefined ? true : Boolean(item.visible),
        text: '',
        align: 'center',
      });
      continue;
    }

    const id = rawId.slice(0, 60);
    if (seen.has(id)) continue;
    seen.add(id);

    if (id === 'verificationCode') hasVerificationCode = true;

    const type: 'system' | 'custom' = rawType === 'system' ? 'system' : 'custom';
    const align: 'center' | 'left' | 'right' =
      item.align === 'left' || item.align === 'right' ? item.align : 'center';

    mapped.push({
      id,
      label:
        typeof item.label === 'string' && item.label.trim() ? item.label.trim().slice(0, 100) : id,
      type,
      xPct: clampNumber(item.xPct, 50, 0, 100),
      yPct: clampNumber(item.yPct, 50, 0, 100),
      scale: clampNumber(item.scale, 1, 0.4, 2.5),
      baseEm: clampNumber(item.baseEm, 0.85, 0.3, 4),
      maxWidthPct: clampNumber(item.maxWidthPct, id === 'body' ? 68 : 84, 15, 96),
      visible: item.visible === undefined ? true : Boolean(item.visible),
      text: typeof item.text === 'string' ? item.text.slice(0, 1000) : '',
      color:
        typeof item.color === 'string' && HEX_COLOR_RE.test(item.color) ? item.color : '#0b2d4d',
      bold: Boolean(item.bold),
      italic: Boolean(item.italic),
      uppercase: Boolean(item.uppercase),
      align,
      letterSpacing:
        typeof item.letterSpacing === 'string' && LETTER_SPACING_RE.test(item.letterSpacing)
          ? item.letterSpacing
          : undefined,
    });
  }

  if (!hasQr) {
    const defaultQr = DEFAULT_CERTIFICATE_FIELDS.find((f) => f.id === 'qrCode');
    if (defaultQr) mapped.push({ ...defaultQr });
  }
  if (!hasVerificationCode) {
    const defaultCode = DEFAULT_CERTIFICATE_FIELDS.find((f) => f.id === 'verificationCode');
    if (defaultCode) mapped.push({ ...defaultCode });
  }

  return mapped.length > 0 ? mapped : DEFAULT_CERTIFICATE_FIELDS.map((f) => ({ ...f }));
}

/**
 * Menyelesaikan URL gambar template sertifikat lewat internal proxy `/api/files/preview`
 * agar aman dari blokir ISP `*.r2.dev`, CORS, maupun protokol berbahaya (`javascript:`).
 */
export function resolveCertificateTemplateUrl(
  url?: string | null,
  fallback = CERTIFICATE_DEFAULT_TEMPLATE_URL,
): string {
  if (!url) return fallback;
  const trimmed = url.trim();
  if (!trimmed) return fallback;
  // Tolak skema berbahaya (XSS guard) dan file .pdf yang tidak bisa dirender <img>
  if (/^(javascript|vbscript|data:text):/i.test(trimmed)) return fallback;
  if (/\.pdf(\?.*)?$/i.test(trimmed)) return fallback;

  const resolved = resolveSkillIconPreviewSrc(trimmed);
  return resolved || fallback;
}

/** Menyelesaikan tautan aman untuk membuka file template R2 di tab baru (hanya proxy `/api/files/preview`). */
export function resolveSafeCertificateTemplateHref(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed || /^(javascript|vbscript|data):/i.test(trimmed)) return null;
  const resolved = resolveSkillIconPreviewSrc(trimmed);
  if (resolved.startsWith('/api/files/preview') || resolved.startsWith('/images/')) {
    return resolved;
  }
  return null;
}

/**
 * Menyelesaikan teks tampilan sertifikat identik dengan `resolveCertificateText` di backend `pdf.util.ts`.
 */
export function resolveCertificateFieldText(
  field: CertificateFieldItem,
  sample: CertificateSampleData,
): string {
  if (field.text && field.text.trim().length > 0) {
    return field.text
      .replace(/\{certificateNumber\}/g, sample.certificateNumber)
      .replace(/\{internName\}/g, sample.internName)
      .replace(/\{studentNumber\}/g, sample.internNim)
      .replace(/\{institutionName\}/g, sample.institutionName)
      .replace(/\{departmentName\}/g, sample.departmentName)
      .replace(/\{unitName\}/g, sample.unitName)
      .replace(/\{cityName\}/g, sample.cityName)
      .replace(/\{period\}/g, sample.periodText)
      .replace(/\{issueDate\}/g, sample.issueDateText)
      .replace(/\{grade\}/g, sample.gradeText)
      .replace(/\{verificationCode\}/g, sample.verificationCode)
      .replace(/\{signerName\}/g, sample.signerName)
      .replace(/\{signerRole\}/g, sample.signerRole);
  }

  if (field.type === 'custom') {
    return '';
  }

  switch (field.id) {
    case 'title':
      return 'SERTIFIKAT';
    case 'certificateNumber':
      return sample.certificateNumber ? `Nomor: ${sample.certificateNumber}` : '';
    case 'subtitle':
      return 'diberikan kepada';
    case 'name':
      return sample.internName;
    case 'nim':
      return `NIM: ${sample.internNim}`;
    case 'body':
      return `Telah menyelesaikan program magang di PT PLN (Persero) ${sample.unitName} pada bidang ${sample.departmentName} dari tanggal ${sample.periodText} dengan hasil :`;
    case 'grade':
      return sample.gradeText;
    case 'cityDate':
      return `${sample.cityName}, ${sample.issueDateText}`;
    case 'verificationCode':
      return `Kode Verifikasi: ${sample.verificationCode}`;
    case 'signerName':
      return sample.signerName;
    case 'signerRole':
      return sample.signerRole;
    case 'signerUnit':
      return sample.unitName || 'PLN UID Aceh';
    default:
      return '';
  }
}
