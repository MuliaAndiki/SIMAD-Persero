/**
 * Pembuat PDF sertifikat — merender layout Layout Builder (posisi % kanvas)
 * lengkap dengan gambar latar template (via R2 S3 API + fallback FORMAT.png)
 * & QR Code verifikasi vektor (tanpa gambar tanda tangan), sehingga hasil
 * export identik 1:1 dengan pratinjau Layout Builder.
 *
 * Font: Helvetica standar PDF (tidak di-embed), WinAnsiEncoding.
 */

import fs from 'node:fs';
import path from 'node:path';
import { deflateSync } from 'node:zlib';
import {
  type CertificateLayoutField,
  DEFAULT_CERTIFICATE_LAYOUT,
} from '@/config/certificate.layout';
import { CERTIFICATE_CONFIG } from '@/config/certificate.template.config';
import {
  decodePngToRgba,
  flattenRgbaOnWhiteToRgb,
  isSharpAvailable,
  parseJpegDimensions,
} from '@/utils/image-codec.util';
import { encodeQrMatrix } from '@/utils/qr.util';
import { getR2Object, isAllowedR2Key } from '@/utils/r2-utils';
import sharp from 'sharp';

const PAGE_W = CERTIFICATE_CONFIG.page.width;
const PAGE_H = CERTIFICATE_CONFIG.page.height;
/** 1em kanvas editor = 1.75% lebar kanvas (sinkron dengan CertificateDragEditor). */
const EM_PT = PAGE_W * 0.0175;
const LINE_HEIGHT = 1.3;
const MAX_BG_JPEG_BYTES = 850 * 1024; // Pastikan total PDF tetap aman di bawah batas 1 MB FileService
const MAX_BG_DIMENSION = 2480;

const ASSET_DIR = path.resolve(__dirname, '../assets/certificate');

// Lebar glyph Helvetica (AFM) untuk ASCII 32..126, per 1000 unit.
const W_REG = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556,
  556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667,
  611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667,
  667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500,
  222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
];
const W_BOLD = [
  278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556,
  556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667,
  611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667,
  667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556,
  278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584,
];

function charWidth(ch: string, bold: boolean): number {
  const code = ch.charCodeAt(0);
  if (code >= 32 && code <= 126) return (bold ? W_BOLD : W_REG)[code - 32] ?? 556;
  return 556;
}

function textWidth(text: string, size: number, bold: boolean, spacing: number): number {
  let w = 0;
  for (const ch of text) w += (charWidth(ch, bold) / 1000) * size + spacing;
  return w;
}

/** Normalisasi tanda baca Unicode & CRLF agar aman pada WinAnsiEncoding Type1 Helvetica. */
export function normalizePdfTypography(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    .replace(/[\u2018\u2019\u201A\u2032]/g, "'")
    .replace(/[\u201C\u201D\u201E\u2033]/g, '"')
    .replace(/[\u2013\u2014\u2212]/g, '-')
    .replace(/[\u2022\u00B7]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u00A0/g, ' ');
}

function escapePdfText(text: string): string {
  const normalized = normalizePdfTypography(text);
  let out = '';
  for (const ch of normalized) {
    const c = ch.charCodeAt(0);
    if (c < 32 || c > 255 || (c >= 128 && c <= 159)) out += c === 10 ? '' : '?';
    else if (ch === '\\') out += '\\\\';
    else if (ch === '(') out += '\\(';
    else if (ch === ')') out += '\\)';
    else out += ch;
  }
  return out;
}

function hexToRgb(hex: string | undefined): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex ?? '');
  if (!m) return '0.043 0.176 0.302';
  const n = Number.parseInt(m[1] as string, 16);
  const f = (v: number) => (v / 255).toFixed(3);
  return `${f((n >> 16) & 255)} ${f((n >> 8) & 255)} ${f(n & 255)}`;
}

function parseSpacing(ls: string | undefined, size: number): number {
  const m = /^(-?\d*\.?\d+)(em|px)$/.exec(ls ?? '');
  if (!m) return 0;
  const v = Number(m[1]);
  return m[2] === 'em' ? v * size : v * 0.75;
}

/** Pecah satu kata yang lebih lebar dari maxW (meniru CSS `word-break: break-word`). */
function splitLongWord(
  word: string,
  maxW: number,
  size: number,
  bold: boolean,
  sp: number,
): string[] {
  if (textWidth(word, size, bold, sp) <= maxW || word.length <= 1) return [word];
  const parts: string[] = [];
  let chunk = '';
  for (const ch of word) {
    const candidate = chunk + ch;
    if (chunk && textWidth(candidate, size, bold, sp) > maxW) {
      parts.push(chunk);
      chunk = ch;
    } else {
      chunk = candidate;
    }
  }
  if (chunk) parts.push(chunk);
  return parts;
}

/** Bungkus kata dengan mempertahankan jeda paragraf `\n` dan memecah kata super-panjang. */
function wrapWords(text: string, maxW: number, size: number, bold: boolean, sp: number): string[] {
  const paragraphs = normalizePdfTypography(text).split('\n');
  const lines: string[] = [];
  for (const para of paragraphs) {
    const rawWords = para.split(/[ \t]+/).filter(Boolean);
    if (rawWords.length === 0) {
      lines.push('');
      continue;
    }
    const words = rawWords.flatMap((w) => splitLongWord(w, maxW, size, bold, sp));
    let cur = '';
    for (const word of words) {
      const next = cur ? `${cur} ${word}` : word;
      if (cur && textWidth(next, size, bold, sp) > maxW) {
        lines.push(cur);
        cur = word;
      } else {
        cur = next;
      }
    }
    if (cur) lines.push(cur);
  }
  return lines;
}

// ─── Gambar ───────────────────────────────────────────────────────────────

async function loadCustomTemplateBytes(source: string | undefined): Promise<Buffer | null> {
  const trimmed = source?.trim();
  if (!trimmed) return null;
  // Hanya izinkan objek dari Cloudflare R2 yang berada di prefix sah (anti-SSRF & kebal blokir *.r2.dev)
  if (!isAllowedR2Key(trimmed)) {
    return null;
  }
  try {
    const res = await getR2Object(trimmed);
    if (res.Body) {
      const arr = await res.Body.transformToByteArray();
      if (arr.byteLength > 0) return Buffer.from(arr);
    }
  } catch {
    // jatuh ke fallback default
  }
  return null;
}

function loadDefaultAssetBytes(fallbackFile: string): Buffer | null {
  try {
    return fs.readFileSync(path.join(ASSET_DIR, fallbackFile));
  } catch {
    return null;
  }
}

interface PdfImage {
  w: number;
  h: number;
  build: (objNum: number) => Buffer[];
  hasMask: boolean;
}

function streamObj(num: number, dict: string, data: Buffer): Buffer {
  return Buffer.concat([
    Buffer.from(`${num} 0 obj\n<< ${dict} /Length ${data.length} >>\nstream\n`, 'latin1'),
    data,
    Buffer.from('\nendstream\nendobj', 'latin1'),
  ]);
}

async function prepareJpeg(bytes: Buffer): Promise<PdfImage | null> {
  if (!isSharpAvailable(sharp)) {
    // Fallback pure-JS untuk Cloudflare Workers (mendukung JPEG & PNG tanpa native addon)
    const jpegDims = parseJpegDimensions(bytes);
    if (jpegDims) {
      return {
        w: jpegDims.width,
        h: jpegDims.height,
        hasMask: false,
        build: (n) => [
          streamObj(
            n,
            `/Type /XObject /Subtype /Image /Width ${jpegDims.width} /Height ${jpegDims.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`,
            bytes,
          ),
        ],
      };
    }

    const decodedPng = decodePngToRgba(bytes);
    if (decodedPng) {
      const rgb = flattenRgbaOnWhiteToRgb(decodedPng.rgba, decodedPng.width, decodedPng.height);
      const rgbDeflated = deflateSync(rgb, { level: 6 });
      return {
        w: decodedPng.width,
        h: decodedPng.height,
        hasMask: false,
        build: (n) => [
          streamObj(
            n,
            `/Type /XObject /Subtype /Image /Width ${decodedPng.width} /Height ${decodedPng.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode`,
            rgbDeflated,
          ),
        ],
      };
    }

    return null;
  }

  const qualitySteps = [90, 82, 72, 60] as const;
  let best: { data: Buffer; width: number; height: number } | null = null;

  for (const quality of qualitySteps) {
    const { data, info } = await sharp(bytes)
      .rotate()
      .resize(MAX_BG_DIMENSION, MAX_BG_DIMENSION, {
        fit: 'inside',
        withoutEnlargement: true,
      })
      .flatten({ background: '#ffffff' })
      .jpeg({ quality })
      .toBuffer({ resolveWithObject: true });

    best = { data, width: info.width, height: info.height };
    if (data.length <= MAX_BG_JPEG_BYTES) break;
  }

  const final = best!;
  return {
    w: final.width,
    h: final.height,
    hasMask: false,
    build: (n) => [
      streamObj(
        n,
        `/Type /XObject /Subtype /Image /Width ${final.width} /Height ${final.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`,
        final.data,
      ),
    ],
  };
}

// ─── Data & API ───────────────────────────────────────────────────────────

export interface CertificatePdfData {
  certificateNumber: string;
  internName: string;
  studentNumber: string;
  institutionName: string;
  departmentName: string;
  startDate: string;
  endDate: string;
  verificationToken: string;
  /** URL lengkap halaman verifikasi publik yang di-encode ke QR Code. */
  verificationUrl?: string;
  /** Kota untuk baris "Kota, tanggal" */
  cityName?: string;
  /** Teks unit pada paragraf & blok pejabat, mis. "Unit Induk Distribusi Aceh" */
  unitName?: string;
  issueDate?: string;
  signerName?: string;
  signerRole?: string;
  templateUrl?: string;
  /** Override buffer latar opsional untuk unit testing tanpa R2. */
  templateBuffer?: Buffer | null;
  layout?: CertificateLayoutField[];
  /** Predikat nilai dari evaluasi mentor (mis. SANGAT KOMPETEN, KOMPETEN, CUKUP KOMPETEN). */
  gradeLabel?: string;
  /** Tampilkan footer bawaan PLN (default: otomatis tampil hanya saat memakai template default FORMAT.png). */
  showDefaultFooter?: boolean;
}

function interpolatePlaceholders(template: string, d: CertificatePdfData): string {
  const cfg = CERTIFICATE_CONFIG;
  const city = d.cityName ?? cfg.official.city;
  const unit = d.unitName ?? 'Unit Induk Distribusi Aceh';
  const issueDate = d.issueDate ?? d.endDate;
  const period = `${d.startDate} hingga ${d.endDate}`;
  const grade = d.gradeLabel || cfg.text.grade;
  const signerName = d.signerName || cfg.official.name;
  const signerRole = d.signerRole || cfg.official.position;

  return template
    .replace(/\{certificateNumber\}/g, d.certificateNumber)
    .replace(/\{internName\}/g, d.internName)
    .replace(/\{studentNumber\}/g, d.studentNumber)
    .replace(/\{institutionName\}/g, d.institutionName)
    .replace(/\{departmentName\}/g, d.departmentName)
    .replace(/\{unitName\}/g, unit)
    .replace(/\{cityName\}/g, city)
    .replace(/\{startDate\}/g, d.startDate)
    .replace(/\{endDate\}/g, d.endDate)
    .replace(/\{period\}/g, period)
    .replace(/\{issueDate\}/g, issueDate)
    .replace(/\{grade\}/g, grade)
    .replace(/\{verificationCode\}/g, d.verificationToken)
    .replace(/\{signerName\}/g, signerName)
    .replace(/\{signerRole\}/g, signerRole);
}

export function resolveCertificateText(f: CertificateLayoutField, d: CertificatePdfData): string {
  if (f.text?.trim()) {
    return interpolatePlaceholders(f.text, d);
  }
  if (f.type === 'custom') {
    return '';
  }

  const cfg = CERTIFICATE_CONFIG;
  const city = d.cityName ?? cfg.official.city;
  const unit = d.unitName ?? 'Unit Induk Distribusi Aceh';
  switch (f.id) {
    case 'title':
      return cfg.text.title;
    case 'certificateNumber':
      return d.certificateNumber ? `Nomor: ${d.certificateNumber}` : '';
    case 'subtitle':
      return cfg.text.givenTo;
    case 'name':
      return d.internName;
    case 'nim':
      return `${cfg.text.studentNumberPrefix} ${d.studentNumber}`;
    case 'body':
      return `Telah menyelesaikan program magang di PT PLN (Persero) ${unit} pada bidang ${d.departmentName} dari tanggal ${d.startDate} hingga ${d.endDate} dengan hasil :`;
    case 'grade':
      return d.gradeLabel || cfg.text.grade;
    case 'cityDate':
      return `${city}, ${d.issueDate ?? d.endDate}`;
    case 'verificationCode':
      return `Kode Verifikasi: ${d.verificationToken}`;
    case 'signerName':
      return d.signerName || cfg.official.name;
    case 'signerRole':
      return d.signerRole || cfg.official.position;
    case 'signerUnit':
      return d.unitName || cfg.official.unit;
    default:
      return '';
  }
}

/**
 * Render sertifikat A4 landscape. Posisi elemen = pusat elemen pada (xPct, yPct)
 * kanvas, ukuran font = baseEm × scale × 1.75% lebar kanvas — sinkron dengan editor.
 * Pengesahan menggunakan QR Code vektor tanpa gambar tanda tangan.
 */
export async function generateCertificatePdf(data: CertificatePdfData): Promise<Buffer> {
  const layout = data.layout?.length ? data.layout : DEFAULT_CERTIFICATE_LAYOUT;

  // Muat template kustom (R2 S3 API / buffer override); bila gagal decode (mis. PDF lama / file korup), fallback ke FORMAT.png
  let bg: PdfImage | null = null;
  let usedCustomBg = false;

  const customBytes =
    data.templateBuffer !== undefined
      ? data.templateBuffer
      : await loadCustomTemplateBytes(data.templateUrl);

  if (customBytes) {
    bg = await prepareJpeg(customBytes).catch(() => null);
    usedCustomBg = Boolean(bg);
  }

  if (!bg) {
    const defaultBytes = loadDefaultAssetBytes('FORMAT.png');
    if (defaultBytes) {
      bg = await prepareJpeg(defaultBytes).catch(() => null);
    }
  }

  const qrContent = (
    data.verificationUrl ||
    data.verificationToken ||
    data.certificateNumber
  ).trim();
  const qr = encodeQrMatrix(qrContent);

  const fontKey = (bold: boolean, italic: boolean) =>
    bold ? (italic ? 'F4' : 'F2') : italic ? 'F3' : 'F1';

  const bgObj = bg ? 9 : 0;
  const cmds: string[] = [];

  if (bg && bgObj) {
    const scale = Math.max(PAGE_W / bg.w, PAGE_H / bg.h);
    const dw = bg.w * scale;
    const dh = bg.h * scale;
    cmds.push(
      `q ${dw.toFixed(2)} 0 0 ${dh.toFixed(2)} ${((PAGE_W - dw) / 2).toFixed(2)} ${((PAGE_H - dh) / 2).toFixed(2)} cm /ImBg Do Q`,
    );
  }

  for (const f of layout) {
    if (f.visible === false) continue;

    const cx = (f.xPct / 100) * PAGE_W;
    const cy = PAGE_H - (f.yPct / 100) * PAGE_H;
    const size = (f.baseEm ?? 0.85) * f.scale * EM_PT;

    if (f.type === 'qr' || f.type === 'signature') {
      const qrSide = 5 * f.scale * EM_PT;
      const x0 = cx - qrSide / 2;
      const y0 = cy - qrSide / 2;
      const quietModules = 4; // Standar ISO/IEC 18004
      const cell = qrSide / (qr.size + quietModules * 2);
      const cellDraw = cell + 0.06; // Overlap tipis mencegah garis anti-alias putih

      // Latar putih + border slate-200 tipis agar identik dengan pratinjau kanvas
      cmds.push(
        `q 1 1 1 rg 0.886 0.910 0.941 RG 0.5 w ${x0.toFixed(2)} ${y0.toFixed(2)} ${qrSide.toFixed(2)} ${qrSide.toFixed(2)} re B Q`,
      );
      const rects: string[] = ['q 0.059 0.090 0.165 rg'];
      for (let r = 0; r < qr.size; r += 1) {
        for (let c = 0; c < qr.size; c += 1) {
          if (!qr.modules[r]?.[c]) continue;
          const rx = x0 + (quietModules + c) * cell;
          const ry = y0 + qrSide - (quietModules + r + 1) * cell;
          rects.push(
            `${rx.toFixed(2)} ${ry.toFixed(2)} ${cellDraw.toFixed(2)} ${cellDraw.toFixed(2)} re f`,
          );
        }
      }
      rects.push('Q');
      cmds.push(rects.join('\n'));
      continue;
    }

    let text = resolveCertificateText(f, data).trim();
    if (!text) continue;
    if (f.uppercase) text = text.toUpperCase();

    const bold = Boolean(f.bold);
    const sp = parseSpacing(f.letterSpacing, size);
    const maxW = ((f.maxWidthPct ?? (f.id === 'body' ? 68 : 84)) / 100) * PAGE_W;
    const lines = wrapWords(text, maxW, size, bold, sp);

    const lh = LINE_HEIGHT * size;
    const widths = lines.map((l) => textWidth(l, size, bold, sp));
    const boxTop = cy + (lines.length * lh) / 2;
    const color = hexToRgb(f.color);
    const font = fontKey(bold, Boolean(f.italic));

    lines.forEach((line, i) => {
      if (!line) return;
      // Metrik AFM Helvetica sejati: ascender 0.718, descender -0.207 (total 0.925)
      const baseline = boxTop - i * lh - (lh - 0.925 * size) / 2 - 0.718 * size;
      const w = widths[i] ?? 0;
      const align = f.align ?? 'center';
      const x =
        align === 'left' ? cx - maxW / 2 : align === 'right' ? cx + maxW / 2 - w : cx - w / 2;
      cmds.push(
        `q ${color} rg BT /${font} ${size.toFixed(2)} Tf ${sp.toFixed(3)} Tc ${x.toFixed(2)} ${baseline.toFixed(2)} Td (${escapePdfText(line)}) Tj ET Q`,
      );
    });
  }

  // Footer branding PLN hanya dicetak otomatis pada template bawaan (tidak menumpuk di template kustom)
  const shouldRenderFooter =
    data.showDefaultFooter !== undefined ? data.showDefaultFooter : !usedCustomBg;
  if (shouldRenderFooter) {
    const padX = PAGE_W * 0.05;
    const padB = PAGE_W * 0.03;
    const lineH = (sz: number) => 1.149 * sz;
    const baseOff = (sz: number) => 0.228 * sz;
    const put = (
      font: string,
      sz: number,
      rgb: string,
      sp: number,
      x: number,
      y: number,
      txt: string,
    ) =>
      cmds.push(
        `q ${rgb} rg BT /${font} ${sz.toFixed(2)} Tf ${sp.toFixed(3)} Tc ${x.toFixed(2)} ${y.toFixed(2)} Td (${escapePdfText(txt)}) Tj ET Q`,
      );

    const sAk = 0.6 * EM_PT;
    const sSub = 0.42 * EM_PT;
    const sCore = 0.45 * EM_PT;
    const rowH = Math.max(lineH(sAk), lineH(sSub));
    const yRow = padB + baseOff(sAk);
    put(
      'F2',
      sCore,
      '0.043 0.176 0.302',
      0.05 * sCore,
      padX,
      padB + rowH + baseOff(sCore),
      'CORE VALUES PLN',
    );
    put('F2', sAk, '0.000 0.467 0.714', -0.025 * sAk, padX, yRow, 'AKHLAK');
    const akW = textWidth('AKHLAK', sAk, true, -0.025 * sAk);
    put(
      'F1',
      sSub,
      '0.278 0.333 0.412',
      0,
      padX + akW + 3,
      yRow,
      '| Amanah Kompeten Harmonis Loyal Adaptif Kolaboratif',
    );
    const sWww = 0.5 * EM_PT;
    const www = 'www.pln.co.id';
    put(
      'F2',
      sWww,
      '1 1 1',
      0.05 * sWww,
      PAGE_W - padX - textWidth(www, sWww, true, 0.05 * sWww),
      padB + baseOff(sWww),
      www,
    );
  }

  const content = Buffer.from(cmds.join('\n'), 'latin1');
  const xobjects = bg ? `/ImBg ${bgObj} 0 R` : '';

  const objects: Buffer[] = [
    Buffer.from('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj', 'latin1'),
    Buffer.from('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj', 'latin1'),
    Buffer.from(
      `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 5 0 R /F2 6 0 R /F3 7 0 R /F4 8 0 R >> /XObject << ${xobjects} >> >> /Contents 4 0 R >>\nendobj`,
      'latin1',
    ),
    streamObj(4, '', content),
    ...['Helvetica', 'Helvetica-Bold', 'Helvetica-Oblique', 'Helvetica-BoldOblique'].map((n, i) =>
      Buffer.from(
        `${5 + i} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /${n} /Encoding /WinAnsiEncoding >>\nendobj`,
        'latin1',
      ),
    ),
  ];
  if (bg) objects.push(...bg.build(bgObj));

  const header = Buffer.from('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n', 'latin1');
  const parts: Buffer[] = [header];
  const offsets: number[] = [];
  let pos = header.length;
  for (const obj of objects) {
    offsets.push(pos);
    const chunk = Buffer.concat([obj, Buffer.from('\n', 'latin1')]);
    parts.push(chunk);
    pos += chunk.length;
  }
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const o of offsets) xref += `${String(o).padStart(10, '0')} 00000 n \n`;
  xref += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${pos}\n%%EOF`;
  parts.push(Buffer.from(xref, 'latin1'));
  return Buffer.concat(parts);
}
