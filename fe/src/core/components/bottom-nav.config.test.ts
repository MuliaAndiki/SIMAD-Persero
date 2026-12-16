import { describe, expect, it } from 'bun:test';
import { ROLE_SIDEBAR_MENU } from '@/configs/app.config';

describe('BottomNav mobile label & icon standards', () => {
  it('ensures every role menu mobile label stays concise (<= 10 chars) to prevent ellipsis clipping on 360px screens', () => {
    for (const [role, items] of Object.entries(ROLE_SIDEBAR_MENU)) {
      for (const item of items) {
        const label = item.mobileLabel ?? item.name;
        expect(label.length, `${role}: "${label}" too long`).toBeLessThanOrEqual(10);
      }
    }
  });

  it('uses distinct icons for sibling items within the same role navigation bar', () => {
    for (const [role, items] of Object.entries(ROLE_SIDEBAR_MENU)) {
      const icons = items.map((item) => item.icon);
      const uniqueIcons = new Set(icons);
      expect(uniqueIcons.size, `${role} has duplicate icons in bottom nav`).toBe(icons.length);
    }
  });
});
