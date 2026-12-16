'use client';

import { Input } from '@/components/atoms/input';
import { useEffect, useState } from 'react';

export interface NumericFieldInputProps {
  id?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  decimals?: number;
  className?: string;
  ariaLabel?: string;
  onChangeValue: (next: number) => void;
}

function formatNum(value: number, decimals: number): string {
  if (!Number.isFinite(value)) return '0';
  return Number(value.toFixed(decimals)).toString();
}

/**
 * Input angka presisi yang menyimpan draft string lokal saat fokus sehingga
 * backspace, hapus angka, dan ketik desimal tidak melompat ke nilai fallback/min.
 */
export function NumericFieldInput({
  id,
  value,
  min,
  max,
  step = 0.5,
  decimals = 2,
  className,
  ariaLabel,
  onChangeValue,
}: NumericFieldInputProps) {
  const [draft, setDraft] = useState<string>(() => formatNum(value, decimals));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setDraft(formatNum(value, decimals));
    }
  }, [value, decimals, focused]);

  const commitValue = (raw: string) => {
    const normalized = raw.replace(',', '.').trim();
    const parsed = Number(normalized);
    if (!normalized || !Number.isFinite(parsed)) {
      setDraft(formatNum(value, decimals));
      return;
    }
    const clamped = Number(Math.max(min, Math.min(max, parsed)).toFixed(decimals));
    setDraft(formatNum(clamped, decimals));
    if (clamped !== value) {
      onChangeValue(clamped);
    }
  };

  return (
    <Input
      id={id}
      type="text"
      inputMode="decimal"
      aria-label={ariaLabel}
      className={className}
      value={draft}
      onFocus={() => setFocused(true)}
      onChange={(e) => {
        const nextRaw = e.target.value;
        // Izinkan karakter angka, minus (bila min < 0), titik, atau koma saat mengetik
        if (nextRaw !== '' && !/^-?\d*[.,]?\d*$/.test(nextRaw)) return;
        setDraft(nextRaw);

        const normalized = nextRaw.replace(',', '.').trim();
        if (normalized === '' || normalized === '-' || normalized.endsWith('.')) return;
        const parsed = Number(normalized);
        if (Number.isFinite(parsed) && parsed >= min && parsed <= max) {
          onChangeValue(Number(parsed.toFixed(decimals)));
        }
      }}
      onBlur={() => {
        setFocused(false);
        commitValue(draft);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          commitValue(draft);
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          const next = Number(Math.min(max, value + step).toFixed(decimals));
          setDraft(formatNum(next, decimals));
          onChangeValue(next);
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          const next = Number(Math.max(min, value - step).toFixed(decimals));
          setDraft(formatNum(next, decimals));
          onChangeValue(next);
        }
      }}
    />
  );
}
