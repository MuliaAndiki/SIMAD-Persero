'use client';

import { Input } from '@/components/atoms/input';
import { FormDialogShell } from '@/components/wrapper/FormDialogShell';
import { cn } from '@/utils/classname';
import { AlertTriangle, Check, GitMerge, Loader2, Search } from 'lucide-react';

export interface MergeTargetOption {
  id: string;
  label: string;
  subLabel?: string | null;
}

export interface MergeMasterDataDialogProps {
  open: boolean;
  title: string;
  description: string;
  sourceName: string;
  sourceUsageLabel?: string;
  searchPlaceholder?: string;
  searchValue: string;
  isSearching?: boolean;
  options: MergeTargetOption[];
  selectedTargetId: string;
  isSubmitting: boolean;
  onSearchChange: (value: string) => void;
  onSelectTarget: (targetId: string) => void;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
}

/**
 * Dialog reusable untuk menggabungkan entri usulan duplikat (Institusi/Skill)
 * ke entri resmi terverifikasi tanpa memutus relasi profil peserta magang.
 */
export function MergeMasterDataDialog({
  open,
  title,
  description,
  sourceName,
  sourceUsageLabel,
  searchPlaceholder = 'Cari target resmi terverifikasi…',
  searchValue,
  isSearching = false,
  options,
  selectedTargetId,
  isSubmitting,
  onSearchChange,
  onSelectTarget,
  onClose,
  onConfirm,
}: MergeMasterDataDialogProps) {
  return (
    <FormDialogShell
      open={open}
      title={title}
      description={description}
      isSaving={isSubmitting}
      canSubmit={Boolean(selectedTargetId)}
      submitLabel="Gabungkan Data"
      onClose={onClose}
      onSubmit={onConfirm}
      maxWidthClass="sm:max-w-lg"
    >
      <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs">
        <AlertTriangle
          className="mt-0.5 size-4 shrink-0 text-amber-700 dark:text-amber-300"
          aria-hidden="true"
        />
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="font-semibold text-foreground">
            Entri usulan yang akan digabungkan: &ldquo;{sourceName}&rdquo;
          </span>
          <span className="text-muted-foreground">
            {sourceUsageLabel ? `${sourceUsageLabel} ` : 'Seluruh profil peserta terkait '}
            otomatis dialihkan ke target terpilih, lalu entri sementara ini akan dihapus.
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchValue}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            className="h-9 pl-9 pr-9 pointer-coarse:h-11 text-base md:text-sm"
          />
          {isSearching && (
            <Loader2 className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-primary" />
          )}
        </div>

        <div className="max-h-60 divide-y overflow-y-auto rounded-lg border">
          {options.length === 0 ? (
            <div className="p-4 text-center text-xs text-muted-foreground">
              {isSearching
                ? 'Memuat daftar target terverifikasi…'
                : 'Tidak ada data terverifikasi yang cocok.'}
            </div>
          ) : (
            options.map((opt) => {
              const selected = selectedTargetId === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSelectTarget(opt.id)}
                  className={cn(
                    'flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2.5 text-left transition-colors min-h-11',
                    selected ? 'bg-primary/10 text-foreground' : 'hover:bg-muted/50',
                  )}
                >
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-sm font-medium text-foreground">
                      {opt.label}
                    </span>
                    {opt.subLabel ? (
                      <span className="truncate text-xs text-muted-foreground">{opt.subLabel}</span>
                    ) : null}
                  </div>
                  {selected ? (
                    <Check className="size-4 shrink-0 text-primary" aria-hidden="true" />
                  ) : (
                    <GitMerge
                      className="size-4 shrink-0 text-muted-foreground/50"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </FormDialogShell>
  );
}
