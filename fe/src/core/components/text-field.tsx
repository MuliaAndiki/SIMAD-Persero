import { PasswordToggleButton } from '@/components/atoms/PasswordToggleButton';
import { cn } from '@/utils/classname';
import Link from 'next/link';
import type React from 'react';
import { forwardRef, useState } from 'react';

type InputBaseProps = {
  placeholder?: string;
  type?: 'text' | 'email' | 'password' | 'number' | 'file' | 'textarea';
  startIcon?: React.ReactNode;
  endIcon?: React.ReactNode;
  baseClassName?: string;
  inputClassName?: string;
  labelClassName?: string;
  onChange?: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
  disabled?: boolean;
  label?: string;
  id?: string;
  value?: string;
  defaultValue?: string;
  rows?: number;
  accept?: string;
  name?: string;
  error?: string;
  forgotPassword?: boolean;
  register?: boolean;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size'>;

const TextField = forwardRef<HTMLInputElement, InputBaseProps>(
  (
    {
      placeholder,
      type = 'text',
      startIcon,
      endIcon,
      baseClassName,
      inputClassName,
      onChange,
      disabled,
      label,
      id,
      value,
      defaultValue,
      rows,
      labelClassName,
      accept,
      error,
      name,
      forgotPassword,
      register,
      ...props
    },
    ref,
  ) => {
    const [file, setFile] = useState<File | null>(null);
    const [showPassword, setShowPassword] = useState(false);

    const renderInput = () => {
      if (type === 'file') {
        return (
          <>
            <button
              className={cn(
                'w-full py-3 pr-4 rounded-lg border-2 transition-colors duration-300 bg-white text-gray-950 dark:bg-input/30 dark:text-foreground max-h-[48px] text-start',
                !startIcon ? 'pl-4' : endIcon && !startIcon ? 'pl-4' : 'pl-10',
                error ? 'border-destructive' : 'border-input focus:border-primary',
                inputClassName,
                file
                  ? 'text-gray-950 dark:text-foreground'
                  : 'text-gray-500 dark:text-muted-foreground',
              )}
              disabled={disabled}
              onClick={() => document.getElementById(id || 'file')?.click()}
              type="button"
            >
              {file?.name || placeholder || 'Pilih Berkas'}
            </button>
            <input
              type="file"
              className="hidden"
              id={id || 'file'}
              onChange={(e) => {
                const selectedFile = e.target.files?.[0];
                if (selectedFile) {
                  setFile(selectedFile);
                  onChange?.(e as React.ChangeEvent<HTMLInputElement>);
                }
              }}
              accept={accept}
              name={name}
              ref={ref}
              {...props}
            />
          </>
        );
      }

      if (type === 'textarea') {
        return (
          <textarea
            className={cn(
              'w-full py-3 pr-4 rounded-lg focus:outline-none border-2 transition-colors duration-300 bg-white text-gray-950 placeholder:text-gray-500 dark:bg-input/30 dark:text-foreground dark:placeholder:text-muted-foreground text-base md:text-sm',
              !startIcon ? 'pl-4' : endIcon && !startIcon ? 'pl-4' : 'pl-10',
              error ? 'border-destructive' : 'border-input focus:border-primary',
              inputClassName,
              'max-h-none',
            )}
            placeholder={placeholder}
            onChange={onChange}
            disabled={disabled}
            id={id}
            value={value}
            defaultValue={defaultValue}
            rows={rows}
            name={name}
          />
        );
      }

      const inputType = type === 'password' ? (showPassword ? 'text' : 'password') : type;

      return (
        <input
          type={inputType}
          className={cn(
            'w-full py-3 rounded-lg focus:outline-none border-2 transition-colors duration-300 bg-white text-gray-950 placeholder:text-gray-500 dark:bg-input/30 dark:text-foreground dark:placeholder:text-muted-foreground min-h-[44px] text-base md:text-sm',
            !startIcon ? 'pl-4' : endIcon && !startIcon ? 'pl-4' : 'pl-10',
            type === 'password' ? 'pr-12' : 'pr-4',
            error ? 'border-destructive' : 'border-input focus:border-primary',
            inputClassName,
          )}
          placeholder={placeholder}
          onChange={onChange}
          disabled={disabled}
          id={id}
          value={value}
          defaultValue={defaultValue}
          name={name}
          ref={ref}
          {...props}
        />
      );
    };

    return (
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          {label && (
            <label
              className={cn('text-foreground text-sm font-medium', labelClassName)}
              htmlFor={id}
            >
              {label}
            </label>
          )}
          {forgotPassword && type === 'password' && (
            <Link href="/forgot-password" className="text-blue-500 text-sm font-normal">
              Lupa Kata Sandi ?
            </Link>
          )}
        </div>
        <div className={cn('relative w-full', baseClassName)}>
          {renderInput()}
          {startIcon && (
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              {startIcon}
            </div>
          )}
          {type === 'password' && (
            <PasswordToggleButton
              visible={showPassword}
              onToggle={() => setShowPassword((prev) => !prev)}
              variant="inset"
              iconClassName="size-5"
            />
          )}
          {endIcon && type !== 'password' && (
            <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
              {endIcon}
            </div>
          )}
        </div>
        <div className="w-full flex justify-between items-center">
          {forgotPassword && type === 'password' && (
            <Link href="/register" className="text-blue-500 text-sm font-normal ">
              Daftar Peserta Magang ?
            </Link>
          )}
          {forgotPassword && type === 'password' && (
            <Link href="/" className="text-blue-500 text-sm font-normal ">
              Kembali
            </Link>
          )}
        </div>

        {error && <p className="text-red-500 text-sm">{error}</p>}
      </div>
    );
  },
);

TextField.displayName = 'TextField';

export default TextField;
