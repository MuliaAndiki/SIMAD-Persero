import { describe, expect, it } from 'bun:test';
import {
  CERTIFICATE_DEFAULT_TEMPLATE_URL,
  DEFAULT_CERTIFICATE_FIELDS,
  resolveCertificateFieldText,
  resolveCertificateTemplateUrl,
  resolveSafeCertificateTemplateHref,
  sanitizeCertificateFields,
} from './certificate-layout';

describe('Certificate Layout Utilities', () => {
  it('syncs default fields with QR-only policy, certificateNumber, dynamic signerUnit, and SIMAD palette', () => {
    const ids = DEFAULT_CERTIFICATE_FIELDS.map((f) => f.id);
    expect(ids).toContain('certificateNumber');
    expect(ids).toContain('qrCode');
    expect(ids).toContain('verificationCode');
    expect(ids).not.toContain('signature');

    const signerUnit = DEFAULT_CERTIFICATE_FIELDS.find((f) => f.id === 'signerUnit');
    expect(signerUnit?.text).toBe('');

    // No legacy #0ba1b9 cyan token left in defaults
    expect(DEFAULT_CERTIFICATE_FIELDS.some((f) => f.color === '#0ba1b9')).toBe(false);
  });

  it('migrates legacy signature items to single qrCode, deduplicates IDs, and sanitizes corrupt values', () => {
    const sanitized = sanitizeCertificateFields([
      {
        id: 'signature',
        label: 'Tanda Tangan',
        type: 'signature',
        xPct: 120,
        yPct: -5,
        scale: 9,
      },
      {
        id: 'qrCode',
        label: 'Duplikat QR',
        type: 'qr',
        xPct: 50,
        yPct: 50,
        scale: 1,
      },
      {
        id: 'title',
        label: 'Judul',
        type: 'system',
        xPct: 'not-a-number',
        yPct: 25,
        scale: 0.1,
        maxWidthPct: 500,
        visible: false,
        color: 'red',
      },
    ]);

    const qrFields = sanitized.filter((f) => f.type === 'qr');
    expect(qrFields.length).toBe(1);
    expect(qrFields[0]?.xPct).toBe(100);
    expect(qrFields[0]?.yPct).toBe(0);
    expect(qrFields[0]?.scale).toBe(2.5);

    const titleField = sanitized.find((f) => f.id === 'title');
    expect(titleField?.xPct).toBe(50);
    expect(titleField?.scale).toBe(0.4);
    expect(titleField?.maxWidthPct).toBe(96);
    expect(titleField?.visible).toBe(false);
    expect(titleField?.color).toBe('#0b2d4d');

    // Auto-adds missing verificationCode
    expect(sanitized.some((f) => f.id === 'verificationCode')).toBe(true);
  });

  it('blocks unsafe schemes and .pdf in template URL resolvers while proxying R2 images', () => {
    expect(resolveCertificateTemplateUrl('javascript:alert(1)')).toBe(
      CERTIFICATE_DEFAULT_TEMPLATE_URL,
    );
    expect(
      resolveCertificateTemplateUrl('https://pub-123.r2.dev/certificate-templates/a.pdf'),
    ).toBe(CERTIFICATE_DEFAULT_TEMPLATE_URL);
    expect(
      resolveCertificateTemplateUrl('https://pub-123.r2.dev/certificate-templates/bg.webp'),
    ).toContain('/api/files/preview?key=');

    expect(resolveSafeCertificateTemplateHref('javascript:alert(1)')).toBeNull();
    expect(
      resolveSafeCertificateTemplateHref('https://pub-123.r2.dev/certificate-templates/bg.webp'),
    ).toContain('/api/files/preview?key=');
  });

  it('interpolates dynamic placeholders and returns empty string for blank custom text', () => {
    const sample = {
      certificateNumber: 'SIMAD/UID/2026/0010',
      internName: 'Alya Israj Fatin',
      internNim: '230401039',
      institutionName: 'USK',
      departmentName: 'Teknologi Informasi',
      unitName: 'PLN UP3 Lhokseumawe',
      cityName: 'Lhokseumawe',
      periodText: '1 Jul - 31 Agu 2026',
      issueDateText: '31 Agustus 2026',
      gradeText: 'SANGAT KOMPETEN',
      signerName: 'NURLANA',
      signerRole: 'Senior Manager',
      verificationCode: 'SIMAD-AB12-CD34',
      verificationUrl: 'https://simad.pln.co.id/verify/SIMAD-AB12-CD34',
    };

    expect(
      resolveCertificateFieldText(
        {
          id: 'custom_1',
          label: 'Catatan',
          type: 'custom',
          xPct: 50,
          yPct: 50,
          scale: 1,
          text: 'Nomor: {certificateNumber} - {unitName}',
        },
        sample,
      ),
    ).toBe('Nomor: SIMAD/UID/2026/0010 - PLN UP3 Lhokseumawe');

    expect(
      resolveCertificateFieldText(
        {
          id: 'custom_empty',
          label: 'Label Rahasia',
          type: 'custom',
          xPct: 50,
          yPct: 50,
          scale: 1,
          text: '   ',
        },
        sample,
      ),
    ).toBe('');

    const signerUnit = DEFAULT_CERTIFICATE_FIELDS.find((f) => f.id === 'signerUnit')!;
    expect(resolveCertificateFieldText(signerUnit, sample)).toBe('PLN UP3 Lhokseumawe');
  });
});
