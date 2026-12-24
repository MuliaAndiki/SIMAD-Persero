/**
 * Engine generator PDF ID Card Peserta Magang SIMAD (Depan & Belakang).
 *
 * Fitur utama:
 * - Mendukung ukuran asli CR80 / RFID Smart Card portrait (55 mm x 85 mm = 155.906 x 240.947 pt)
 *   dalam format 2 halaman (Halaman 1 = Depan, Halaman 2 = Belakang), serta opsi Lembar Cetak A4
 *   (Depan & Belakang berdampingan pada skala 1:1 lengkap garis potong).
 * - Mendukung alpha transparency (/SMask + FlateDecode) untuk Logo Kampus (PNG/WebP transparan)
 *   dan Foto Peserta dengan crop proporsional (attention cover) + bingkai rounded/circle/square.
 * - Mengambil aset R2 langsung melalui S3 API (getR2Object) agar kebal terhadap blokir ISP pada
 *   domain publik `*.r2.dev`, dengan fallback ke URL HTTP dan aset default lokal 600 DPI.
 */

import fs from 'node:fs';
import path from 'node:path';
import { deflateSync } from 'node:zlib';
import {
  DEFAULT_ID_CARD_BACK_LAYOUT,
  DEFAULT_ID_CARD_FRONT_LAYOUT,
  ID_CARD_DEFAULT_ASSET_FILES,
  ID_CARD_PAGE,
  type IdCardLayoutField,
} from '@/config/id-card.layout';
import type { IdCardPrintLayoutMode } from '@/types/id-card.types';
import {
  decodePngToRgba,
  flattenRgbaOnWhiteToRgb,
  isSharpAvailable,
  parseJpegDimensions,
} from '@/utils/image-codec.util';
import { normalizePdfTypography } from '@/utils/pdf.util';
import { getR2Object, isAllowedR2Key } from '@/utils/r2-utils';
import sharp from 'sharp';

const CARD_W = ID_CARD_PAGE.width;
const CARD_H = ID_CARD_PAGE.height;
const EM_PT = CARD_W * ID_CARD_PAGE.emRatio;
const LINE_HEIGHT = 1.26;
const A4_W = 595.28;
const A4_H = 841.89;

const ID_CARD_ASSET_DIR = path.resolve(__dirname, '../assets/id-card');

// Lebar glyph Helvetica (AFM) ASCII 32..126 per 1000 unit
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

// ─── Media & XObject Helpers ──────────────────────────────────────────────

interface PdfImageResource {
  name: string;
  drawW: number;
  drawH: number;
  objectCount: number;
  build: (startObjNum: number) => Buffer[];
}

function streamObj(num: number, dict: string, data: Buffer): Buffer {
  return Buffer.concat([
    Buffer.from(`${num} 0 obj\n<< ${dict} /Length ${data.length} >>\nstream\n`, 'latin1'),
    data,
    Buffer.from('\nendstream\nendobj', 'latin1'),
  ]);
}

async function loadImageBytes(
  source: string | null | undefined,
  fallbackFile?: string,
): Promise<Buffer | null> {
  const trimmed = source?.trim();
  if (trimmed) {
    // 1. Ambil langsung dari R2 S3 API jika URL/key merupakan objek R2 yang valid
    if (isAllowedR2Key(trimmed)) {
      try {
        const res = await getR2Object(trimmed);
        if (res.Body) {
          const arr = await res.Body.transformToByteArray();
          if (arr.byteLength > 0) return Buffer.from(arr);
        }
      } catch {
        // lanjut coba HTTP / fallback
      }
    }

    // 2. Fallback HTTP(S) fetch (misal logo kampus eksternal atau URL publik non-R2)
    if (/^https?:\/\//i.test(trimmed)) {
      try {
        const res = await fetch(trimmed, { signal: AbortSignal.timeout(8000) });
        if (res.ok) {
          const buf = Buffer.from(await res.arrayBuffer());
          if (buf.length > 0) return buf;
        }
      } catch {
        // jatuh ke fallback lokal
      }
    }
  }

  if (fallbackFile) {
    try {
      return fs.readFileSync(path.join(ID_CARD_ASSET_DIR, fallbackFile));
    } catch {
      return null;
    }
  }
  return null;
}

async function prepareOpaqueBackground(
  bytes: Buffer,
  name: string,
): Promise<(PdfImageResource & { imgW: number; imgH: number }) | null> {
  if (!isSharpAvailable(sharp)) {
    const jpegDims = parseJpegDimensions(bytes);
    if (jpegDims) {
      return {
        name,
        imgW: jpegDims.width,
        imgH: jpegDims.height,
        drawW: CARD_W,
        drawH: CARD_H,
        objectCount: 1,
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
        name,
        imgW: decodedPng.width,
        imgH: decodedPng.height,
        drawW: CARD_W,
        drawH: CARD_H,
        objectCount: 1,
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

  const { data, info } = await sharp(bytes)
    .rotate()
    .flatten({ background: '#ffffff' })
    .jpeg({ quality: 94 })
    .toBuffer({ resolveWithObject: true });

  return {
    name,
    imgW: info.width,
    imgH: info.height,
    drawW: CARD_W,
    drawH: CARD_H,
    objectCount: 1,
    build: (n) => [
      streamObj(
        n,
        `/Type /XObject /Subtype /Image /Width ${info.width} /Height ${info.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`,
        data,
      ),
    ],
  };
}

function buildFlateRgbaResource(
  name: string,
  rgba: Buffer,
  pxW: number,
  pxH: number,
  drawW: number,
  drawH: number,
): PdfImageResource {
  const pixelCount = pxW * pxH;
  const rgb = Buffer.allocUnsafe(pixelCount * 3);
  const alpha = Buffer.allocUnsafe(pixelCount);
  let hasAlpha = false;

  for (let i = 0; i < pixelCount; i += 1) {
    const srcIdx = i * 4;
    const dstIdx = i * 3;
    const a = rgba[srcIdx + 3] ?? 255;
    rgb[dstIdx] = rgba[srcIdx] ?? 0;
    rgb[dstIdx + 1] = rgba[srcIdx + 1] ?? 0;
    rgb[dstIdx + 2] = rgba[srcIdx + 2] ?? 0;
    alpha[i] = a;
    if (a < 255) hasAlpha = true;
  }

  const rgbDeflated = deflateSync(rgb, { level: 6 });

  if (!hasAlpha) {
    return {
      name,
      drawW,
      drawH,
      objectCount: 1,
      build: (n) => [
        streamObj(
          n,
          `/Type /XObject /Subtype /Image /Width ${pxW} /Height ${pxH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode`,
          rgbDeflated,
        ),
      ],
    };
  }

  const alphaDeflated = deflateSync(alpha, { level: 6 });
  return {
    name,
    drawW,
    drawH,
    objectCount: 2,
    build: (n) => [
      streamObj(
        n,
        `/Type /XObject /Subtype /Image /Width ${pxW} /Height ${pxH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /SMask ${n + 1} 0 R`,
        rgbDeflated,
      ),
      streamObj(
        n + 1,
        `/Type /XObject /Subtype /Image /Width ${pxW} /Height ${pxH} /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode`,
        alphaDeflated,
      ),
    ],
  };
}

async function preparePhotoResource(
  bytes: Buffer,
  name: string,
  field: IdCardLayoutField,
): Promise<PdfImageResource | null> {
  const rawW = ((field.widthPct ?? 38) / 100) * CARD_W * field.scale;
  const rawH = ((field.heightPct ?? 25.5) / 100) * CARD_H * field.scale;
  const isCircle = field.shape === 'circle';
  const drawW = isCircle ? Math.min(rawW, rawH) : rawW;
  const drawH = isCircle ? Math.min(rawW, rawH) : rawH;

  if (!isSharpAvailable(sharp)) {
    const jpegDims = parseJpegDimensions(bytes);
    if (jpegDims) {
      return {
        name,
        drawW,
        drawH,
        objectCount: 1,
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
      return buildFlateRgbaResource(
        name,
        decodedPng.rgba,
        decodedPng.width,
        decodedPng.height,
        drawW,
        drawH,
      );
    }
    return null;
  }

  const pxScale = 5; // ~360 DPI pada ukuran 55x85mm
  const pxW = Math.max(48, Math.round(drawW * pxScale));
  const pxH = Math.max(48, Math.round(drawH * pxScale));

  let baseBuf = await sharp(bytes)
    .rotate()
    .resize(pxW, pxH, { fit: 'cover', position: 'centre' })
    .ensureAlpha()
    .png()
    .toBuffer();

  const radiusPx = isCircle
    ? Math.floor(Math.min(pxW, pxH) / 2)
    : field.shape === 'square'
      ? 0
      : Math.round(((field.borderRadiusPct ?? 12) / 100) * Math.min(pxW, pxH));

  if (radiusPx > 0) {
    const maskSvg = isCircle
      ? `<svg width="${pxW}" height="${pxH}" xmlns="http://www.w3.org/2000/svg"><circle cx="${pxW / 2}" cy="${pxH / 2}" r="${Math.min(pxW, pxH) / 2}" fill="#ffffff"/></svg>`
      : `<svg width="${pxW}" height="${pxH}" xmlns="http://www.w3.org/2000/svg"><rect x="0" y="0" width="${pxW}" height="${pxH}" rx="${radiusPx}" ry="${radiusPx}" fill="#ffffff"/></svg>`;
    baseBuf = await sharp(baseBuf)
      .composite([{ input: Buffer.from(maskSvg), blend: 'dest-in' }])
      .png()
      .toBuffer();
  }

  const strokePt = field.borderWidth ?? 1.5;
  if (strokePt > 0) {
    const strokePx = Math.max(2, Math.round(strokePt * pxScale));
    const half = strokePx / 2;
    const strokeColor = field.borderColor || '#0077b6';
    const borderSvg = isCircle
      ? `<svg width="${pxW}" height="${pxH}" xmlns="http://www.w3.org/2000/svg"><circle cx="${pxW / 2}" cy="${pxH / 2}" r="${Math.max(1, Math.min(pxW, pxH) / 2 - half)}" fill="none" stroke="${strokeColor}" stroke-width="${strokePx}"/></svg>`
      : `<svg width="${pxW}" height="${pxH}" xmlns="http://www.w3.org/2000/svg"><rect x="${half}" y="${half}" width="${Math.max(1, pxW - strokePx)}" height="${Math.max(1, pxH - strokePx)}" rx="${Math.max(0, radiusPx - half)}" ry="${Math.max(0, radiusPx - half)}" fill="none" stroke="${strokeColor}" stroke-width="${strokePx}"/></svg>`;
    baseBuf = await sharp(baseBuf)
      .composite([{ input: Buffer.from(borderSvg), blend: 'over' }])
      .png()
      .toBuffer();
  }

  const { data, info } = await sharp(baseBuf)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return buildFlateRgbaResource(name, data, info.width, info.height, drawW, drawH);
}

async function prepareLogoResource(
  bytes: Buffer,
  name: string,
  field: IdCardLayoutField,
): Promise<PdfImageResource | null> {
  const boxW = ((field.widthPct ?? 26) / 100) * CARD_W * field.scale;
  const boxH = ((field.heightPct ?? 11.5) / 100) * CARD_H * field.scale;

  if (!isSharpAvailable(sharp)) {
    const fitBox = (imgW: number, imgH: number) => {
      const aspect = imgW / Math.max(1, imgH);
      let drawW = boxW;
      let drawH = boxW / aspect;
      if (drawH > boxH) {
        drawH = boxH;
        drawW = boxH * aspect;
      }
      return { drawW, drawH };
    };

    const jpegDims = parseJpegDimensions(bytes);
    if (jpegDims) {
      const { drawW, drawH } = fitBox(jpegDims.width, jpegDims.height);
      return {
        name,
        drawW,
        drawH,
        objectCount: 1,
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
      const { drawW, drawH } = fitBox(decodedPng.width, decodedPng.height);
      return buildFlateRgbaResource(
        name,
        decodedPng.rgba,
        decodedPng.width,
        decodedPng.height,
        drawW,
        drawH,
      );
    }
    return null;
  }

  const pxScale = 5;
  const maxPxW = Math.max(32, Math.round(boxW * pxScale));
  const maxPxH = Math.max(32, Math.round(boxH * pxScale));

  const { data, info } = await sharp(bytes, { density: 300 })
    .rotate()
    .resize(maxPxW, maxPxH, { fit: 'inside', withoutEnlargement: false })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const aspect = info.width / Math.max(1, info.height);
  let drawW = boxW;
  let drawH = boxW / aspect;
  if (drawH > boxH) {
    drawH = boxH;
    drawW = boxH * aspect;
  }

  return buildFlateRgbaResource(name, data, info.width, info.height, drawW, drawH);
}

// ─── Data & Text Resolution ───────────────────────────────────────────────

export interface IdCardPdfData {
  fullName: string;
  studentNumber: string;
  photoUrl?: string | null;
  institutionLogoUrl?: string | null;
  institutionName?: string;
  departmentName?: string;
  officeName?: string;
  periodText?: string;
  frontTemplateUrl?: string | null;
  backTemplateUrl?: string | null;
  frontLayout?: IdCardLayoutField[];
  backLayout?: IdCardLayoutField[];
  printMode?: IdCardPrintLayoutMode;
  /** Override buffer opsional untuk pengujian unit tanpa koneksi jaringan/R2. */
  photoBuffer?: Buffer | null;
  institutionLogoBuffer?: Buffer | null;
  frontTemplateBuffer?: Buffer | null;
  backTemplateBuffer?: Buffer | null;
}

function resolveFieldText(f: IdCardLayoutField, d: IdCardPdfData): string {
  if (f.text?.trim()) {
    return f.text
      .replace(/\{fullName\}/g, d.fullName)
      .replace(/\{studentNumber\}/g, d.studentNumber)
      .replace(/\{institutionName\}/g, d.institutionName ?? '')
      .replace(/\{departmentName\}/g, d.departmentName ?? '')
      .replace(/\{officeName\}/g, d.officeName ?? '')
      .replace(/\{period\}/g, d.periodText ?? '');
  }

  if (f.type === 'custom') {
    return '';
  }

  switch (f.id) {
    case 'fullName':
      return d.fullName;
    case 'studentNumber':
      return d.studentNumber ? `NPM: ${d.studentNumber}` : '';
    case 'institutionName':
      return d.institutionName ?? '';
    case 'departmentName':
      return d.departmentName ?? '';
    case 'officeName':
      return d.officeName ?? '';
    case 'period':
      return d.periodText ?? '';
    default:
      return '';
  }
}

function fontKey(bold: boolean, italic: boolean): string {
  return bold ? (italic ? 'F4' : 'F2') : italic ? 'F3' : 'F1';
}

interface PreparedSide {
  bg: (PdfImageResource & { imgW: number; imgH: number }) | null;
  mediaByFieldId: Map<string, PdfImageResource>;
  fields: IdCardLayoutField[];
}

async function prepareSide(
  sidePrefix: 'F' | 'B',
  layout: IdCardLayoutField[],
  templateUrl: string | null | undefined,
  templateBuffer: Buffer | null | undefined,
  fallbackAsset: string,
  photoBytes: Buffer | null,
  logoBytes: Buffer | null,
): Promise<PreparedSide> {
  const bgBytes = templateBuffer ?? (await loadImageBytes(templateUrl, fallbackAsset));
  const bg = bgBytes
    ? await prepareOpaqueBackground(bgBytes, `ImBg${sidePrefix}`).catch(() => null)
    : null;

  const mediaByFieldId = new Map<string, PdfImageResource>();
  let mediaIdx = 0;

  for (const f of layout) {
    if (f.visible === false) continue;
    if (f.type === 'photo' && photoBytes) {
      mediaIdx += 1;
      const res = await preparePhotoResource(photoBytes, `Im${sidePrefix}P${mediaIdx}`, f).catch(
        () => null,
      );
      if (res) mediaByFieldId.set(f.id, res);
    } else if (f.type === 'logo' && logoBytes) {
      mediaIdx += 1;
      const res = await prepareLogoResource(logoBytes, `Im${sidePrefix}L${mediaIdx}`, f).catch(
        () => null,
      );
      if (res) mediaByFieldId.set(f.id, res);
    }
  }

  return { bg, mediaByFieldId, fields: layout };
}

function renderCardCommands(
  prepared: PreparedSide,
  data: IdCardPdfData,
  offsetX: number,
  offsetY: number,
): string {
  const cmds: string[] = [];
  cmds.push(`q 1 0 0 1 ${offsetX.toFixed(3)} ${offsetY.toFixed(3)} cm`);
  // Klip ke batas persis kartu 55x85 mm
  cmds.push(`0 0 ${CARD_W.toFixed(3)} ${CARD_H.toFixed(3)} re W n`);

  // Latar putih dasar
  cmds.push(`1 1 1 rg 0 0 ${CARD_W.toFixed(3)} ${CARD_H.toFixed(3)} re f`);

  if (prepared.bg) {
    const scale = Math.max(CARD_W / prepared.bg.imgW, CARD_H / prepared.bg.imgH);
    const dw = prepared.bg.imgW * scale;
    const dh = prepared.bg.imgH * scale;
    cmds.push(
      `q ${dw.toFixed(3)} 0 0 ${dh.toFixed(3)} ${((CARD_W - dw) / 2).toFixed(3)} ${((CARD_H - dh) / 2).toFixed(3)} cm /${prepared.bg.name} Do Q`,
    );
  }

  for (const f of prepared.fields) {
    if (f.visible === false) continue;
    const cx = (f.xPct / 100) * CARD_W;
    const cy = CARD_H - (f.yPct / 100) * CARD_H;

    if (f.type === 'photo' || f.type === 'logo') {
      const media = prepared.mediaByFieldId.get(f.id);
      if (!media) {
        // Placeholder halus khusus bila foto belum tersedia pada mode pratinjau admin
        if (f.type === 'photo') {
          const rawW = ((f.widthPct ?? 38) / 100) * CARD_W * f.scale;
          const rawH = ((f.heightPct ?? 25.5) / 100) * CARD_H * f.scale;
          const isCircle = f.shape === 'circle';
          const boxW = isCircle ? Math.min(rawW, rawH) : rawW;
          const boxH = isCircle ? Math.min(rawW, rawH) : rawH;
          const x0 = cx - boxW / 2;
          const y0 = cy - boxH / 2;
          const strokeRgb = hexToRgb(f.borderColor || '#0077b6');
          const strokeW = Math.max(0, f.borderWidth ?? 1.5);
          if (isCircle) {
            const r = boxW / 2;
            const k = r * 0.5522847498;
            const pathCmd = [
              `${(cx + r).toFixed(2)} ${cy.toFixed(2)} m`,
              `${(cx + r).toFixed(2)} ${(cy + k).toFixed(2)} ${(cx + k).toFixed(2)} ${(cy + r).toFixed(2)} ${cx.toFixed(2)} ${(cy + r).toFixed(2)} c`,
              `${(cx - k).toFixed(2)} ${(cy + r).toFixed(2)} ${(cx - r).toFixed(2)} ${(cy + k).toFixed(2)} ${(cx - r).toFixed(2)} ${cy.toFixed(2)} c`,
              `${(cx - r).toFixed(2)} ${(cy - k).toFixed(2)} ${(cx - k).toFixed(2)} ${(cy - r).toFixed(2)} ${cx.toFixed(2)} ${(cy - r).toFixed(2)} c`,
              `${(cx + k).toFixed(2)} ${(cy - r).toFixed(2)} ${(cx + r).toFixed(2)} ${(cy - k).toFixed(2)} ${(cx + r).toFixed(2)} ${cy.toFixed(2)} c`,
              strokeW > 0 ? 'B' : 'f',
            ].join(' ');
            cmds.push(`q 0.94 0.97 1.00 rg ${strokeRgb} RG ${strokeW.toFixed(2)} w ${pathCmd} Q`);
          } else {
            cmds.push(
              `q 0.94 0.97 1.00 rg ${strokeRgb} RG ${strokeW.toFixed(2)} w ${x0.toFixed(2)} ${y0.toFixed(2)} ${boxW.toFixed(2)} ${boxH.toFixed(2)} re ${strokeW > 0 ? 'B' : 'f'} Q`,
            );
          }
          const parts = data.fullName.trim().split(/\s+/).filter(Boolean);
          const initials =
            parts.length === 0
              ? 'PM'
              : parts.length === 1
                ? parts[0]!.slice(0, 2).toUpperCase()
                : `${parts[0]![0] ?? ''}${parts[parts.length - 1]![0] ?? ''}`.toUpperCase();
          const initSize = Math.max(8, Math.min(18, Math.min(boxW, boxH) * 0.28));
          const initW = textWidth(initials, initSize, true, 0);
          cmds.push(
            `q ${strokeRgb} rg BT /F2 ${initSize.toFixed(2)} Tf ${(cx - initW / 2).toFixed(2)} ${(cy - initSize * 0.32).toFixed(2)} Td (${escapePdfText(initials)}) Tj ET Q`,
          );
        }
        continue;
      }
      const x0 = cx - media.drawW / 2;
      const y0 = cy - media.drawH / 2;
      cmds.push(
        `q ${media.drawW.toFixed(3)} 0 0 ${media.drawH.toFixed(3)} ${x0.toFixed(3)} ${y0.toFixed(3)} cm /${media.name} Do Q`,
      );
      continue;
    }

    let text = resolveFieldText(f, data).trim();
    if (!text) continue;
    if (f.uppercase) text = text.toUpperCase();

    const bold = Boolean(f.bold);
    let size = (f.baseEm ?? 0.9) * f.scale * EM_PT;
    const maxW = ((f.maxWidthPct ?? 86) / 100) * CARD_W;
    let sp = parseSpacing(f.letterSpacing, size);
    let lines = wrapWords(text, maxW, size, bold, sp);

    // Auto-shrink ringan untuk nama yang sangat panjang agar tetap rapi maks 2 baris
    if (f.id === 'fullName' && lines.length > 2) {
      size *= 0.82;
      sp = parseSpacing(f.letterSpacing, size);
      lines = wrapWords(text, maxW, size, bold, sp);
    }

    const lh = LINE_HEIGHT * size;
    const widths = lines.map((l) => textWidth(l, size, bold, sp));
    const boxTop = cy + (lines.length * lh) / 2;
    const color = hexToRgb(f.color);
    const font = fontKey(bold, Boolean(f.italic));

    lines.forEach((line, i) => {
      if (!line) return;
      // Metrik AFM Helvetica: ascender 0.718, descender -0.207 (total 0.925)
      const baseline = boxTop - i * lh - (lh - 0.925 * size) / 2 - 0.718 * size;
      const w = widths[i] ?? 0;
      const align = f.align ?? 'center';
      // Selaraskan di dalam kotak maxW agar identik dengan CSS width: maxWidthPct% di IdCardCanvas
      const x =
        align === 'left' ? cx - maxW / 2 : align === 'right' ? cx + maxW / 2 - w : cx - w / 2;
      cmds.push(
        `q ${color} rg BT /${font} ${size.toFixed(2)} Tf ${sp.toFixed(3)} Tc ${x.toFixed(2)} ${baseline.toFixed(2)} Td (${escapePdfText(line)}) Tj ET Q`,
      );
    });
  }

  cmds.push('Q');
  return cmds.join('\n');
}

function renderCropMarks(x: number, y: number, w: number, h: number): string {
  const gap = 3;
  const len = 7;
  const x2 = x + w;
  const y2 = y + h;
  return [
    'q 0.55 0.55 0.55 RG 0.4 w',
    // Kiri-bawah
    `${(x - gap - len).toFixed(2)} ${y.toFixed(2)} m ${(x - gap).toFixed(2)} ${y.toFixed(2)} l S`,
    `${x.toFixed(2)} ${(y - gap - len).toFixed(2)} m ${x.toFixed(2)} ${(y - gap).toFixed(2)} l S`,
    // Kanan-bawah
    `${(x2 + gap).toFixed(2)} ${y.toFixed(2)} m ${(x2 + gap + len).toFixed(2)} ${y.toFixed(2)} l S`,
    `${x2.toFixed(2)} ${(y - gap - len).toFixed(2)} m ${x2.toFixed(2)} ${(y - gap).toFixed(2)} l S`,
    // Kiri-atas
    `${(x - gap - len).toFixed(2)} ${y2.toFixed(2)} m ${(x - gap).toFixed(2)} ${y2.toFixed(2)} l S`,
    `${x.toFixed(2)} ${(y2 + gap).toFixed(2)} m ${x.toFixed(2)} ${(y2 + gap + len).toFixed(2)} l S`,
    // Kanan-atas
    `${(x2 + gap).toFixed(2)} ${y2.toFixed(2)} m ${(x2 + gap + len).toFixed(2)} ${y2.toFixed(2)} l S`,
    `${x2.toFixed(2)} ${(y2 + gap).toFixed(2)} m ${x2.toFixed(2)} ${(y2 + gap + len).toFixed(2)} l S`,
    // Bingkai tipis bantu potong
    `0.82 0.85 0.88 RG 0.25 w ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`,
    'Q',
  ].join('\n');
}

function collectResources(prepared: PreparedSide): PdfImageResource[] {
  const list: PdfImageResource[] = [];
  if (prepared.bg) list.push(prepared.bg);
  for (const res of prepared.mediaByFieldId.values()) list.push(res);
  return list;
}

/**
 * Membangun buffer PDF ID Card siap cetak:
 * - `printMode: 'card'` (default): PDF 2 halaman (Halaman 1 = Depan, Halaman 2 = Belakang), 55 x 85 mm.
 * - `printMode: 'a4'`: PDF 1 halaman A4 dengan sisi Depan & Belakang berdampingan skala asli 55 x 85 mm + crop marks.
 */
export async function generateIdCardPdf(data: IdCardPdfData): Promise<Buffer> {
  const frontLayout = data.frontLayout?.length ? data.frontLayout : DEFAULT_ID_CARD_FRONT_LAYOUT;
  const backLayout = data.backLayout !== undefined ? data.backLayout : DEFAULT_ID_CARD_BACK_LAYOUT;
  const printMode: IdCardPrintLayoutMode = data.printMode === 'a4' ? 'a4' : 'card';

  const [photoBytes, logoBytes] = await Promise.all([
    data.photoBuffer !== undefined
      ? Promise.resolve(data.photoBuffer)
      : loadImageBytes(data.photoUrl),
    data.institutionLogoBuffer !== undefined
      ? Promise.resolve(data.institutionLogoBuffer)
      : loadImageBytes(data.institutionLogoUrl),
  ]);

  const [frontSide, backSide] = await Promise.all([
    prepareSide(
      'F',
      frontLayout,
      data.frontTemplateUrl,
      data.frontTemplateBuffer,
      ID_CARD_DEFAULT_ASSET_FILES.front,
      photoBytes,
      logoBytes,
    ),
    prepareSide(
      'B',
      backLayout,
      data.backTemplateUrl,
      data.backTemplateBuffer,
      ID_CARD_DEFAULT_ASSET_FILES.back,
      photoBytes,
      logoBytes,
    ),
  ]);

  // Alokasi nomor objek:
  // 1 = Catalog, 2 = Pages, 3..6 = Fonts (F1..F4), lalu Page + Content, lalu XObjects
  const objects: Buffer[] = [];
  const pushObj = (buf: Buffer): number => {
    objects.push(buf);
    return objects.length;
  };

  // Placeholder slots 1..2 (Catalog & Pages) diisi setelah kita tahu nomor objek halaman
  objects.push(Buffer.alloc(0)); // 1: Catalog
  objects.push(Buffer.alloc(0)); // 2: Pages

  // 3..6: Standard PDF Fonts
  const fontNames = ['Helvetica', 'Helvetica-Bold', 'Helvetica-Oblique', 'Helvetica-BoldOblique'];
  const fontObjNums: number[] = [];
  for (const baseFont of fontNames) {
    const num = objects.length + 1;
    fontObjNums.push(
      pushObj(
        Buffer.from(
          `${num} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /${baseFont} /Encoding /WinAnsiEncoding >>\nendobj`,
          'latin1',
        ),
      ),
    );
  }
  const fontResourceDict = `/Font << /F1 ${fontObjNums[0]} 0 R /F2 ${fontObjNums[1]} 0 R /F3 ${fontObjNums[2]} 0 R /F4 ${fontObjNums[3]} 0 R >>`;

  const registerImages = (resources: PdfImageResource[]): string => {
    const entries: string[] = [];
    for (const res of resources) {
      const startNum = objects.length + 1;
      const built = res.build(startNum);
      for (const b of built) objects.push(b);
      entries.push(`/${res.name} ${startNum} 0 R`);
    }
    return entries.join(' ');
  };

  const pageObjNums: number[] = [];

  if (printMode === 'a4') {
    const xobjects = registerImages([
      ...collectResources(frontSide),
      ...collectResources(backSide),
    ]);
    const gap = 28.35; // 10 mm
    const totalW = CARD_W * 2 + gap;
    const leftX = (A4_W - totalW) / 2;
    const rightX = leftX + CARD_W + gap;
    const cardY = A4_H - 110 - CARD_H;

    const title = 'ID CARD PESERTA MAGANG PT PLN (PERSERO) - SIMAD';
    let subtitle = `Nama: ${data.fullName} | NPM/NIM: ${data.studentNumber} | Skala Cetak Asli 100% (55 mm x 85 mm)`;
    const maxSubW = A4_W - 60;
    let subSize = 8.5;
    while (subSize > 6.5 && textWidth(subtitle, subSize, false, 0) > maxSubW) {
      subSize -= 0.5;
    }
    if (textWidth(subtitle, subSize, false, 0) > maxSubW) {
      while (subtitle.length > 24 && textWidth(`${subtitle}...`, subSize, false, 0) > maxSubW) {
        subtitle = subtitle.slice(0, -1);
      }
      subtitle = `${subtitle.trimEnd()}...`;
    }
    const titleX = (A4_W - textWidth(title, 12, true, 0.3)) / 2;
    const subX = (A4_W - textWidth(subtitle, subSize, false, 0)) / 2;
    const frontLabel = 'SISI DEPAN';
    const backLabel = 'SISI BELAKANG';
    const frontLblX = leftX + (CARD_W - textWidth(frontLabel, 8, true, 0.4)) / 2;
    const backLblX = rightX + (CARD_W - textWidth(backLabel, 8, true, 0.4)) / 2;

    const pageStream = [
      `q 0.043 0.176 0.302 rg BT /F2 12 Tf 0.3 Tc ${titleX.toFixed(2)} ${(A4_H - 58).toFixed(2)} Td (${escapePdfText(title)}) Tj ET Q`,
      `q 0.278 0.333 0.412 rg BT /F1 ${subSize.toFixed(1)} Tf 0 Tc ${subX.toFixed(2)} ${(A4_H - 74).toFixed(2)} Td (${escapePdfText(subtitle)}) Tj ET Q`,
      renderCardCommands(frontSide, data, leftX, cardY),
      renderCardCommands(backSide, data, rightX, cardY),
      renderCropMarks(leftX, cardY, CARD_W, CARD_H),
      renderCropMarks(rightX, cardY, CARD_W, CARD_H),
      `q 0.278 0.333 0.412 rg BT /F2 8 Tf 0.4 Tc ${frontLblX.toFixed(2)} ${(cardY - 22).toFixed(2)} Td (${frontLabel}) Tj ET Q`,
      `q 0.278 0.333 0.412 rg BT /F2 8 Tf 0.4 Tc ${backLblX.toFixed(2)} ${(cardY - 22).toFixed(2)} Td (${backLabel}) Tj ET Q`,
    ].join('\n');

    const contentNum = objects.length + 1;
    pushObj(streamObj(contentNum, '', Buffer.from(pageStream, 'latin1')));

    const pageNum = objects.length + 1;
    pushObj(
      Buffer.from(
        `${pageNum} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4_W} ${A4_H}] /Resources << ${fontResourceDict} /XObject << ${xobjects} >> >> /Contents ${contentNum} 0 R >>\nendobj`,
        'latin1',
      ),
    );
    pageObjNums.push(pageNum);
  } else {
    // Mode kartu standar 2 halaman (Halaman 1 = Depan, Halaman 2 = Belakang)
    for (const side of [frontSide, backSide]) {
      const xobjects = registerImages(collectResources(side));
      const pageStream = renderCardCommands(side, data, 0, 0);

      const contentNum = objects.length + 1;
      pushObj(streamObj(contentNum, '', Buffer.from(pageStream, 'latin1')));

      const pageNum = objects.length + 1;
      pushObj(
        Buffer.from(
          `${pageNum} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${CARD_W} ${CARD_H}] /Resources << ${fontResourceDict} /XObject << ${xobjects} >> >> /Contents ${contentNum} 0 R >>\nendobj`,
          'latin1',
        ),
      );
      pageObjNums.push(pageNum);
    }
  }

  objects[0] = Buffer.from('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj', 'latin1');
  const kids = pageObjNums.map((n) => `${n} 0 R`).join(' ');
  objects[1] = Buffer.from(
    `2 0 obj\n<< /Type /Pages /Kids [${kids}] /Count ${pageObjNums.length} >>\nendobj`,
    'latin1',
  );

  // Rakit file PDF + xref table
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
  for (const o of offsets) {
    xref += `${String(o).padStart(10, '0')} 00000 n \n`;
  }
  xref += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${pos}\n%%EOF`;
  parts.push(Buffer.from(xref, 'latin1'));

  return Buffer.concat(parts);
}
