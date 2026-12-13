/// <reference types="bun-types" />
import { describe, expect, it } from 'bun:test';
import { cn } from './classname';

describe('cn utility (clsx + tailwind-merge)', () => {
  it('merges conflicting padding classes instead of leaving both', () => {
    expect(cn('py-6', 'p-0')).toBe('p-0');
    expect(cn('bg-card gap-6 py-6', 'p-5')).toBe('bg-card gap-6 p-5');
    expect(cn('px-6', 'pt-4')).toBe('px-6 pt-4');
  });

  it('resolves conflicting sizing and text classes cleanly', () => {
    expect(cn('h-9 px-4 text-sm', 'h-11 text-base')).toBe('px-4 h-11 text-base');
    expect(cn('w-fit', 'w-full')).toBe('w-full');
  });

  it('supports conditional objects, arrays, and falsy inputs like clsx', () => {
    expect(cn('base', false && 'hidden', { active: true, disabled: false }, ['px-2', null])).toBe(
      'base active px-2',
    );
  });
});
