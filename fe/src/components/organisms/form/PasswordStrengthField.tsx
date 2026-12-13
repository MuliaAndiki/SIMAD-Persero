'use client';

import { Button } from '@/components/atoms/button';
import { DecoratedInput } from '@/components/wrapper';
import { cn } from '@/utils/classname';
import { checkPasswordCriteria } from '@/utils/password-validation';
import { Check, Circle, Eye, EyeOff, Wand2 } from 'lucide-react';

export interface PasswordStrengthFieldProps {
  id?: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  showPassword: boolean;
  onToggleShowPassword: () => void;
  placeholder?: string;
  required?: boolean;
  errorMessage?: string | null;
  allowGenerate?: boolean;
}

const STRENGTH_META = [
  { label: 'Belum diisi', barClass: 'bg-muted', textClass: 'text-muted-foreground' },
  { label: 'Sangat Lemah', barClass: 'bg-red-500', textClass: 'text-red-600 dark:text-red-400' },
  { label: 'Lemah', barClass: 'bg-orange-500', textClass: 'text-orange-600 dark:text-orange-400' },
  { label: 'Cukup', barClass: 'bg-amber-500', textClass: 'text-amber-600 dark:text-amber-400' },
  { label: 'Kuat', barClass: 'bg-lime-500', textClass: 'text-lime-600 dark:text-lime-400' },
  {
    label: 'Sangat Kuat',
    barClass: 'bg-emerald-500',
    textClass: 'text-emerald-600 dark:text-emerald-400',
  },
] as const;

function pickRandomChar(charset: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return charset[buf[0] % charset.length];
  }
  return charset[Math.floor(Math.random() * charset.length)];
}

/** Menghasilkan kata sandi acak 12 karakter yang otomatis memenuhi 5/5 kebijakan keamanan. */
export function generateStrongPassword(length = 12): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '!@#$%^&*';
  const all = upper + lower + digits + symbols;

  const chars = [
    pickRandomChar(upper),
    pickRandomChar(lower),
    pickRandomChar(digits),
    pickRandomChar(symbols),
  ];

  while (chars.length < length) {
    chars.push(pickRandomChar(all));
  }

  for (let i = chars.length - 1; i > 0; i--) {
    const buf =
      typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function'
        ? crypto.getRandomValues(new Uint32Array(1))[0]
        : Math.floor(Math.random() * (i + 1));
    const j = buf % (i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }

  return chars.join('');
}

export interface PasswordStrengthMeterProps {
  value: string;
  className?: string;
}

export function PasswordStrengthMeter({ value, className }: PasswordStrengthMeterProps) {
  const criteria = checkPasswordCriteria(value);
  const score = [
    criteria.minLength,
    criteria.hasUpper,
    criteria.hasLower,
    criteria.hasNumber,
    criteria.hasSpecial,
  ].filter(Boolean).length;
  const strength = STRENGTH_META[value.length === 0 ? 0 : score];

  const criteriaItems = [
    { key: 'len', label: 'Min. 8 karakter', met: criteria.minLength },
    { key: 'upper', label: 'Huruf besar (A-Z)', met: criteria.hasUpper },
    { key: 'lower', label: 'Huruf kecil (a-z)', met: criteria.hasLower },
    { key: 'num', label: 'Angka (0-9)', met: criteria.hasNumber },
    { key: 'sym', label: 'Simbol (!@#$…)', met: criteria.hasSpecial },
  ];

  return (
    <div className={cn('flex flex-col gap-2 rounded-lg border bg-muted/30 p-3', className)}>
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground">Kekuatan Kata Sandi</span>
        <span className={cn('font-semibold', strength.textClass)}>{strength.label}</span>
      </div>

      <div className="grid grid-cols-5 gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((segment) => (
          <div
            key={segment}
            className={cn(
              'h-1.5 rounded-full transition-colors',
              value.length > 0 && segment <= score ? strength.barClass : 'bg-muted',
            )}
          />
        ))}
      </div>

      <ul className="grid grid-cols-1 gap-x-3 gap-y-1 pt-0.5 text-[11px] sm:grid-cols-2">
        {criteriaItems.map((item) => (
          <li
            key={item.key}
            className={cn(
              'flex items-center gap-1.5',
              item.met
                ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                : 'text-muted-foreground',
            )}
          >
            {item.met ? (
              <Check className="size-3 shrink-0" />
            ) : (
              <Circle className="size-2.5 shrink-0 opacity-60" />
            )}
            <span>{item.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function PasswordStrengthField({
  id = 'password',
  label,
  value,
  onChange,
  showPassword,
  onToggleShowPassword,
  placeholder = '••••••••',
  required = false,
  errorMessage,
  allowGenerate = true,
}: PasswordStrengthFieldProps) {
  const showIndicator = required || value.length > 0;

  const handleGenerate = () => {
    const generated = generateStrongPassword(12);
    onChange(generated);
    if (!showPassword) {
      onToggleShowPassword();
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        {allowGenerate && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleGenerate}
            className="h-9 pointer-coarse:h-10 px-2 text-xs text-primary hover:text-primary"
          >
            <Wand2 className="mr-1 size-3.5" />
            Generate Kuat
          </Button>
        )}
      </div>

      <DecoratedInput
        id={id}
        type={showPassword ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        required={required}
        iconRight={
          <button
            type="button"
            onClick={onToggleShowPassword}
            aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
            className="-mr-2 flex size-9 pointer-coarse:size-11 items-center justify-center rounded-md text-muted-foreground hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        }
      />

      {showIndicator && <PasswordStrengthMeter value={value} />}

      {errorMessage && <p className="text-xs font-medium text-destructive">{errorMessage}</p>}
    </div>
  );
}
