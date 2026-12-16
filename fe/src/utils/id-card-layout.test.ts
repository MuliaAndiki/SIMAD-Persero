import { describe, expect, it } from 'bun:test';
import {
  DEFAULT_ID_CARD_FRONT_FIELDS,
  SAMPLE_ID_CARD_DATA,
  computeIdCardFieldFontSizeEm,
  computeIdCardPhotoBox,
  resolveIdCardFieldText,
} from './id-card-layout';

describe('ID Card Layout Utilities', () => {
  it('returns empty string for blank custom text fields instead of printing field label', () => {
    expect(
      resolveIdCardFieldText(
        {
          id: 'custom_1',
          label: 'Teks Depan 1',
          type: 'custom',
          xPct: 50,
          yPct: 50,
          scale: 1,
          text: '   ',
        },
        SAMPLE_ID_CARD_DATA,
      ),
    ).toBe('');

    expect(
      resolveIdCardFieldText(
        {
          id: 'custom_2',
          label: 'Teks Depan 2',
          type: 'custom',
          xPct: 50,
          yPct: 50,
          scale: 1,
          text: 'Unit: {officeName}',
        },
        SAMPLE_ID_CARD_DATA,
      ),
    ).toBe('Unit: PLN UID Aceh');
  });

  it('computes identical pixel photo dimensions and circular/rounded radii matching backend PDF', () => {
    const basePhoto = DEFAULT_ID_CARD_FRONT_FIELDS.find((f) => f.id === 'photo')!;

    // Circle uses Math.min(widthPx, rawHeightPx) for both width & height
    const circleBox = computeIdCardPhotoBox({ ...basePhoto, shape: 'circle' }, 330);
    expect(circleBox.drawW).toBe(circleBox.drawH);
    expect(circleBox.borderRadiusPx).toBeCloseTo(circleBox.drawW / 2, 5);

    // Rounded uses minSide * (borderRadiusPct / 100) in px (circular corners, not elliptical %)
    const roundedBox = computeIdCardPhotoBox(
      { ...basePhoto, shape: 'rounded', borderRadiusPct: 12 },
      330,
    );
    expect(roundedBox.borderRadiusPx).toBeCloseTo(
      Math.min(roundedBox.drawW, roundedBox.drawH) * 0.12,
      5,
    );

    // Square has 0px border radius
    const squareBox = computeIdCardPhotoBox({ ...basePhoto, shape: 'square' }, 330);
    expect(squareBox.borderRadiusPx).toBe(0);
  });

  it('auto-shrinks long fullName text exceeding 2 lines while preserving short names', () => {
    const nameField = DEFAULT_ID_CARD_FRONT_FIELDS.find((f) => f.id === 'fullName')!;
    const shortEm = computeIdCardFieldFontSizeEm(nameField, 'Alya Fatin');
    const longEm = computeIdCardFieldFontSizeEm(
      nameField,
      'Muhammad Iskandar Zulkarnain Al-Munawwarah Syahputra',
    );

    expect(shortEm).toBeCloseTo((nameField.baseEm ?? 1.18) * nameField.scale, 3);
    expect(longEm).toBeLessThan(shortEm);
    expect(longEm).toBeGreaterThanOrEqual(0.76);
  });
});
