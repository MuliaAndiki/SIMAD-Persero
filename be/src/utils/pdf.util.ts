/**
 * Pembuat PDF sertifikat — merender layout Layout Builder (posisi % kanvas)
 * lengkap dengan gambar latar template & tanda tangan, sehingga hasil export
 * identik dengan preview. Tanpa library PDF eksternal; gambar diproses `sharp`.
 *
 * Font: Helvetica standar PDF (tidak di-embed), WinAnsi/Latin1.
 */

import fs from 'node:fs';
import path from 'node:path';
import { deflateSync } from 'node:zlib';
import sharp from 'sharp';
import { CERTIFICATE_CONFIG } from '@/config/certificate.template.config';
import { DEFAULT_CERTIFICATE_LAYOUT, type CertificateLayoutField } from '@/config/certificate.layout';

const PAGE_W = CERTIFICATE_CONFIG.page.width;
const PAGE_H = CERTIFICATE_CONFIG.page.height;
/** 1em kanvas editor = 1.75% lebar kanvas (lihat CertificateDragEditor). */
const EM_PT = PAGE_W * 0.0175;
const LINE_HEIGHT = 1.3;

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

function escapePdfText(text: string): string {
  let out = '';
  for (const ch of text) {
    const c = ch.charCodeAt(0);
    if (c > 255) out += '?';
    else if (ch === '\\') out += '\\\\';
    else if (ch === '(') out += '\\(';
    else if (ch === ')') out += '\\)';
    else out += ch;
  }
  return out;
}

function hexToRgb(hex: string | undefined): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex ?? '');
  if (!m) return '0 0 0';
  const n = parseInt(m[1] as string, 16);
  const f = (v: number) => (v / 255).toFixed(3);
  return `${f((n >> 16) & 255)} ${f((n >> 8) & 255)} ${f(n & 255)}`;
}

function parseSpacing(ls: string | undefined, size: number): number {
  const m = /^(-?\d*\.?\d+)(em|px)$/.exec(ls ?? '');
  if (!m) return 0;
  const v = Number(m[1]);
  return m[2] === 'em' ? v * size : v * 0.75;
}

/** Bungkus kata dengan lebar maksimum (pt). */
function wrapWords(text: string, maxW: number, size: number, bold: boolean, sp: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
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
  return lines;
}

// ─── Gambar ───────────────────────────────────────────────────────────────

async function loadImageBytes(source: string | undefined, fallbackFile?: string): Promise<Buffer | null> {
  try {
    if (source && /^https?:\/\//i.test(source)) {
      const res = await fetch(source);
      if (res.ok) return Buffer.from(await res.arrayBuffer());
    }
  } catch {
    // jatuh ke fallback
  }
  if (fallbackFile) {
    try {
      return fs.readFileSync(path.join(ASSET_DIR, fallbackFile));
    } catch {
      return null;
    }
  }
  return null;
}

interface PdfImage {
  w: number;
  h: number;
  /** objek utama (+ SMask opsional) */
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

async function prepareJpeg(bytes: Buffer): Promise<PdfImage> {
  const img = sharp(bytes).flatten({ background: '#ffffff' }).jpeg({ quality: 92 });
  const { data, info } = await img.toBuffer({ resolveWithObject: true });
  return {
    w: info.width,
    h: info.height,
    hasMask: false,
    build: (n) => [
      streamObj(
        n,
        `/Type /XObject /Subtype /Image /Width ${info.width} /Height ${info.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`,
        data,
      ),
    ],
  };
}

async function prepareRgba(bytes: Buffer): Promise<PdfImage> {
  const { data, info } = await sharp(bytes)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const px = info.width * info.height;
  const rgb = Buffer.alloc(px * 3);
  const alpha = Buffer.alloc(px);
  for (let i = 0; i < px; i++) {
    rgb[i * 3] = data[i * 4] as number;
    rgb[i * 3 + 1] = data[i * 4 + 1] as number;
    rgb[i * 3 + 2] = data[i * 4 + 2] as number;
    alpha[i] = data[i * 4 + 3] as number;
  }
  const base = `/Type /XObject /Subtype /Image /Width ${info.width} /Height ${info.height} /BitsPerComponent 8 /Filter /FlateDecode`;
  return {
    w: info.width,
    h: info.height,
    hasMask: true,
    // objek warna = n, SMask = n + 1
    build: (n) => [
      streamObj(n, `${base} /ColorSpace /DeviceRGB /SMask ${n + 1} 0 R`, deflateSync(rgb)),
      streamObj(n + 1, `${base} /ColorSpace /DeviceGray`, deflateSync(alpha)),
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
  /** Kota untuk baris "Kota, tanggal" */
  cityName?: string;
  /** Teks unit pada paragraf, mis. "Unit Induk Distribusi Aceh" */
  unitName?: string;
  issueDate?: string;
  signerName?: string;
  signerRole?: string;
  signatureUrl?: string;
  templateUrl?: string;
  layout?: CertificateLayoutField[];
  /** Predikat nilai dari evaluasi mentor (mis. SANGAT KOMPETEN, KOMPETEN, CUKUP KOMPETEN). */
  gradeLabel?: string;
}

function resolveText(f: CertificateLayoutField, d: CertificatePdfData): string {
  if (f.text && f.text.trim()) return f.text;
  const cfg = CERTIFICATE_CONFIG;
  const city = d.cityName ?? cfg.official.city;
  const unit = d.unitName ?? 'Unit Induk Distribusi Aceh';
  switch (f.id) {
    case 'title':
      return cfg.text.title;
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
    case 'signerName':
      return d.signerName || cfg.official.name;
    case 'signerRole':
      return d.signerRole || cfg.official.position;
    case 'signerUnit':
      return cfg.official.unit;
    default:
      return f.label;
  }
}

/**
 * Render sertifikat A4 landscape. Posisi elemen = pusat elemen pada (xPct, yPct)
 * kanvas, ukuran font = baseEm × scale × 1.75% lebar kanvas — sama dengan editor.
 */
export async function generateCertificatePdf(data: CertificatePdfData): Promise<Buffer> {
  const layout = data.layout?.length ? data.layout : DEFAULT_CERTIFICATE_LAYOUT;

  // Latar & tanda tangan
  const bgBytes = await loadImageBytes(data.templateUrl, 'FORMAT.png');
  const sigBytes = await loadImageBytes(data.signatureUrl, 'sample-signature.png');
  const bg = bgBytes ? await prepareJpeg(bgBytes).catch(() => null) : null;
  const sig = sigBytes ? await prepareRgba(sigBytes).catch(() => null) : null;

  // Nomor objek: 1 catalog, 2 pages, 3 page, 4 content, 5-8 font, lalu gambar
  const fontKey = (bold: boolean, italic: boolean) =>
    bold ? (italic ? 'F4' : 'F2') : italic ? 'F3' : 'F1';

  let nextObj = 9;
  const bgObj = bg ? nextObj : 0;
  if (bg) nextObj += 1;
  const sigObj = sig ? nextObj : 0;

  const cmds: string[] = [];

  if (bg && bgObj) {
    // object-fit: cover
    const scale = Math.max(PAGE_W / bg.w, PAGE_H / bg.h);
    const dw = bg.w * scale;
    const dh = bg.h * scale;
    cmds.push(
      `q ${dw.toFixed(2)} 0 0 ${dh.toFixed(2)} ${((PAGE_W - dw) / 2).toFixed(2)} ${((PAGE_H - dh) / 2).toFixed(2)} cm /ImBg Do Q`,
    );
  }

  for (const f of layout) {
    const cx = (f.xPct / 100) * PAGE_W;
    const cy = PAGE_H - (f.yPct / 100) * PAGE_H; // PDF: origin kiri-bawah
    const size = (f.baseEm ?? 0.85) * f.scale * EM_PT;

    if (f.type === 'signature') {
      if (!sig) continue;
      const h = 5 * f.scale * EM_PT;
      const w = (sig.w / sig.h) * h;
      cmds.push(
        `q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${(cx - w / 2).toFixed(2)} ${(cy - h / 2).toFixed(2)} cm /ImSig Do Q`,
      );
      continue;
    }

    let text = resolveText(f, data);
    if (f.uppercase) text = text.toUpperCase();
    const bold = Boolean(f.bold);
    const sp = parseSpacing(f.letterSpacing, size);
    // Paragraf deskripsi dibatasi 54ch (lebar '0' = 0.556em), seperti di editor
    const lines =
      f.id === 'body'
        ? wrapWords(text, 54 * 0.556 * size, size, bold, sp)
        : text.split('\n');

    const lh = LINE_HEIGHT * size;
    const widths = lines.map((l) => textWidth(l, size, bold, sp));
    const boxW = Math.max(0, ...widths);
    const boxTop = cy + (lines.length * lh) / 2; // y atas box (koordinat PDF)
    const color = hexToRgb(f.color);
    const font = fontKey(bold, Boolean(f.italic));

    lines.forEach((line, i) => {
      if (!line) return;
      // Metrik Arial: ascent .905, descent .212 → baseline di dalam line box
      const baseline = boxTop - i * lh - (lh - 1.117 * size) / 2 - 0.905 * size;
      const w = widths[i] as number;
      const align = f.align ?? 'center';
      const x =
        align === 'left' ? cx - boxW / 2 : align === 'right' ? cx + boxW / 2 - w : cx - w / 2;
      cmds.push(
        `q ${color} rg BT /${font} ${size.toFixed(2)} Tf ${sp.toFixed(3)} Tc ${x.toFixed(2)} ${baseline.toFixed(2)} Td (${escapePdfText(line)}) Tj ET Q`,
      );
    });
  }

  // Footer branding PLN (sama dengan overlay di editor: AKHLAK & website)
  {
    const padX = PAGE_W * 0.05;
    const padB = PAGE_W * 0.03; // padding % mengacu ke lebar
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
    put('F2', sCore, '0.118 0.161 0.231', 0.05 * sCore, padX, padB + rowH + baseOff(sCore), 'CORE VALUES PLN');
    put('F2', sAk, '0.043 0.631 0.725', -0.025 * sAk, padX, yRow, 'AKHLAK');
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
  const xobjects = [bg ? `/ImBg ${bgObj} 0 R` : '', sig ? `/ImSig ${sigObj} 0 R` : '']
    .filter(Boolean)
    .join(' ');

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
  if (sig) objects.push(...sig.build(sigObj));

  // Rakit file + xref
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
