/// <reference types="bun-types" />
import { describe, expect, it } from 'bun:test';
import {
  DEFAULT_ID_CARD_BACK_FIELDS,
  DEFAULT_ID_CARD_FRONT_FIELDS,
  SAMPLE_ID_CARD_DATA,
  getInitials,
  resolveIdCardFieldText,
  resolveIdCardMediaUrl,
} from './id-card-layout';

describe('id-card-layout helpers', () => {
  it('resolves dynamic system fields and placeholder templates from intern profile data', () => {
    const nameField = DEFAULT_ID_CARD_FRONT_FIELDS.find((f) => f.id === 'fullName')!;
    const npmField = DEFAULT_ID_CARD_FRONT_FIELDS.find((f) => f.id === 'studentNumber')!;

    expect(resolveIdCardFieldText(nameField, SAMPLE_ID_CARD_DATA)).toBe('Alya Israj Fatin');
    expect(resolveIdCardFieldText(npmField, SAMPLE_ID_CARD_DATA)).toBe('NPM: 230401039');
    expect(
      resolveIdCardFieldText(
        { ...npmField, text: 'NIM {studentNumber} - {institutionName}' },
        SAMPLE_ID_CARD_DATA,
      ),
    ).toBe('NIM 230401039 - Universitas Syiah Kuala');
  });

  it('includes photo, name, studentNumber, and institutionLogo enabled by default on front side and keeps back side clean', () => {
    const activeFrontIds = DEFAULT_ID_CARD_FRONT_FIELDS.filter((f) => f.visible !== false).map(
      (f) => f.id,
    );
    expect(activeFrontIds).toEqual(['photo', 'fullName', 'studentNumber', 'institutionLogo']);

    const activeBackIds = DEFAULT_ID_CARD_BACK_FIELDS.filter((f) => f.visible !== false);
    expect(activeBackIds.length).toBe(0);
  });

  it('routes R2 id-card-templates and avatar URLs through internal preview proxy while preserving fallback paths', () => {
    expect(
      resolveIdCardMediaUrl(
        'https://pub-2f811af54c344a96ad45cb28d7493156.r2.dev/id-card-templates/front.webp',
      ),
    ).toBe('/api/files/preview?key=id-card-templates%2Ffront.webp');
    expect(resolveIdCardMediaUrl(null, '/images/id-card-front.png')).toBe(
      '/images/id-card-front.png',
    );
  });

  it('generates clean initials fallback for profile photo placeholder', () => {
    expect(getInitials('Mulia Andiki Pratama')).toBe('MP');
    expect(getInitials('Andi')).toBe('AN');
    expect(getInitials('')).toBe('PM');
  });
});
