import { describe, expect, it } from 'bun:test';
import {
  DEFAULT_ID_CARD_BACK_LAYOUT,
  DEFAULT_ID_CARD_FRONT_LAYOUT,
  ID_CARD_PAGE,
  sanitizeIdCardLayout,
} from '@/config/id-card.layout';
import { IdCardDownloadQuery } from '@/dtos/id-card.dto';
import { ELIGIBLE_ID_CARD_STATUSES } from '@/services/id-card.service';
import { generateIdCardPdf } from '@/utils/id-card-pdf.util';
import { isAllowedR2Key } from '@/utils/r2-utils';
import { Value } from '@sinclair/typebox/value';
import sharp from 'sharp';

async function createSamplePhotoPng(): Promise<Buffer> {
  return sharp({
    create: {
      width: 240,
      height: 300,
      channels: 3,
      background: { r: 22, g: 120, b: 196 },
    },
  })
    .png()
    .toBuffer();
}

async function createSampleTransparentLogoPng(): Promise<Buffer> {
  const svg = `<svg width="160" height="160" xmlns="http://www.w3.org/2000/svg">
    <circle cx="80" cy="80" r="64" fill="#fdb913" />
    <circle cx="80" cy="80" r="32" fill="#0b2d4d" />
  </svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

describe('ID Card Layout & Eligibility Rules', () => {
  it('sanitizes layout fields, clamps out-of-range coordinates, and preserves photo/logo attributes', () => {
    const result = sanitizeIdCardLayout([
      {
        id: 'photo',
        label: 'Foto Peserta',
        type: 'photo',
        xPct: 140,
        yPct: -10,
        scale: 10,
        widthPct: 38,
        heightPct: 25.5,
        shape: 'circle',
        borderColor: '#0077b6',
        borderWidth: 2,
      },
      {
        id: 'fullName',
        label: 'Nama Peserta',
        type: 'system',
        xPct: 50,
        yPct: 72,
        scale: 1.1,
        color: 'invalid-color',
        bold: true,
        uppercase: true,
      },
      {
        id: 'photo', // duplikat harus diabaikan
        label: 'Duplikat',
        type: 'photo',
        xPct: 10,
        yPct: 10,
        scale: 1,
      },
    ]);

    expect(result).not.toBeNull();
    expect(result?.length).toBe(2);
    expect(result?.[0]?.xPct).toBe(100);
    expect(result?.[0]?.yPct).toBe(0);
    expect(result?.[0]?.scale).toBe(4);
    expect(result?.[0]?.shape).toBe('circle');
    expect(result?.[1]?.color).toBe('#0b2d4d');
  });

  it('allows empty array only when allowEmpty=true (for clean back layout)', () => {
    expect(sanitizeIdCardLayout([])).toBeNull();
    expect(sanitizeIdCardLayout([], { allowEmpty: true })).toEqual([]);
  });

  it('recognizes id-card-templates/ as an allowed R2 folder key', () => {
    expect(isAllowedR2Key('id-card-templates/front-pln.webp')).toBe(true);
    expect(isAllowedR2Key('https://pub-xxx.r2.dev/id-card-templates/back.webp')).toBe(true);
    expect(isAllowedR2Key('id-card-templates/../secret.env')).toBe(false);
  });

  it('grants ID Card eligibility from PENDING through COMPLETED/CERTIFICATE_GENERATED and excludes ARCHIVED', () => {
    expect(ELIGIBLE_ID_CARD_STATUSES.has('PENDING')).toBe(true);
    expect(ELIGIBLE_ID_CARD_STATUSES.has('ACTIVE')).toBe(true);
    expect(ELIGIBLE_ID_CARD_STATUSES.has('COMPLETED')).toBe(true);
    expect(ELIGIBLE_ID_CARD_STATUSES.has('CERTIFICATE_GENERATED')).toBe(true);
    expect(ELIGIBLE_ID_CARD_STATUSES.has('ARCHIVED')).toBe(false);
  });

  it('accepts inline and attachment disposition options on IdCardDownloadQuery DTO', () => {
    expect(Value.Check(IdCardDownloadQuery, { layout: 'card', disposition: 'inline' })).toBe(true);
    expect(Value.Check(IdCardDownloadQuery, { layout: 'a4', disposition: 'attachment' })).toBe(
      true,
    );
    expect(Value.Check(IdCardDownloadQuery, { layout: 'card', disposition: 'invalid' })).toBe(
      false,
    );
  });
});

describe('ID Card PDF Generator (55x85 mm 2-page & A4 print sheet)', () => {
  it('generates valid 2-page CR80 PDF embedding default front/back assets, rounded photo SMask, transparent logo SMask, name, and NPM', async () => {
    const [photoBuffer, logoBuffer] = await Promise.all([
      createSamplePhotoPng(),
      createSampleTransparentLogoPng(),
    ]);

    const pdfBuffer = await generateIdCardPdf({
      fullName: 'Mulia Andiki Pratama',
      studentNumber: '2208107010042',
      institutionName: 'Universitas Syiah Kuala',
      departmentName: 'Teknologi Informasi',
      officeName: 'PLN UID Aceh',
      periodText: '1 Jul 2026 - 30 Sep 2026',
      frontLayout: DEFAULT_ID_CARD_FRONT_LAYOUT,
      backLayout: DEFAULT_ID_CARD_BACK_LAYOUT,
      photoBuffer,
      institutionLogoBuffer: logoBuffer,
      printMode: 'card',
    });

    const pdfLatin1 = pdfBuffer.toString('latin1');
    expect(pdfLatin1.startsWith('%PDF-1.4')).toBe(true);
    expect(pdfLatin1).toContain('/Count 2');
    expect(pdfLatin1).toContain(`/MediaBox [0 0 ${ID_CARD_PAGE.width} ${ID_CARD_PAGE.height}]`);
    expect(pdfLatin1).toContain('/ImBgF');
    expect(pdfLatin1).toContain('/ImBgB');
    expect(pdfLatin1).toContain('/SMask');
    expect(pdfLatin1).toContain('MULIA ANDIKI PRATAMA');
    expect(pdfLatin1).toContain('NPM: 2208107010042');
    expect(pdfLatin1.trimEnd().endsWith('%%EOF')).toBe(true);
  });

  it('generates valid 1-page A4 print sheet with both front and back sides and crop marks', async () => {
    const [photoBuffer, logoBuffer] = await Promise.all([
      createSamplePhotoPng(),
      createSampleTransparentLogoPng(),
    ]);

    const pdfBuffer = await generateIdCardPdf({
      fullName: 'Alya Israj Fatin',
      studentNumber: '230401039',
      institutionName: 'Universitas Syiah Kuala',
      departmentName: 'Keuangan, Komunikasi & Umum',
      officeName: 'PLN UID Aceh',
      periodText: '1 Jul 2026 - 31 Agu 2026',
      frontLayout: DEFAULT_ID_CARD_FRONT_LAYOUT,
      backLayout: DEFAULT_ID_CARD_BACK_LAYOUT.map((f) => ({ ...f, visible: true })),
      photoBuffer,
      institutionLogoBuffer: logoBuffer,
      printMode: 'a4',
    });

    const pdfLatin1 = pdfBuffer.toString('latin1');
    expect(pdfLatin1.startsWith('%PDF-1.4')).toBe(true);
    expect(pdfLatin1).toContain('/Count 1');
    expect(pdfLatin1).toContain('/MediaBox [0 0 595.28 841.89]');
    expect(pdfLatin1).toContain('(SISI DEPAN)');
    expect(pdfLatin1).toContain('(SISI BELAKANG)');
    expect(pdfLatin1).toContain('ALYA ISRAJ FATIN');
    expect(pdfLatin1).toContain('NPM: 230401039');
  });
});
