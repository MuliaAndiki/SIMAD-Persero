import { VerificationStatusBadge } from '@/components/atoms/VerificationStatusBadge';
import { Button } from '@/components/atoms/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/atoms/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/atoms/popover';
import type { InstitutionResponse } from '@/types/api/institution.types';
import { resolveSkillIconPreviewSrc } from '@/utils/image-compress';
import { Building2, ChevronsUpDown, Loader2, PlusCircle } from 'lucide-react';
import { useMemo, useState } from 'react';

export interface InstitutionComboboxProps {
  institutions: InstitutionResponse[];
  value: string;
  onChange: (institutionId: string) => void;
  /** Institusi terpilih saat ini (fallback jika belum masuk halaman hasil pencarian) */
  selectedInstitution?: InstitutionResponse | null;
  /** Kata kunci & handler pencarian server-side (menghindari batas 100 data lokal) */
  searchValue?: string;
  onSearchChange?: (keyword: string) => void;
  isSearching?: boolean;
  /** Opsional: CTA mendaftarkan kampus/sekolah yang belum terdaftar */
  onProposeClick?: (prefillName: string) => void;
  placeholder?: string;
}

export function InstitutionCombobox({
  institutions,
  value,
  onChange,
  selectedInstitution = null,
  searchValue,
  onSearchChange,
  isSearching = false,
  onProposeClick,
  placeholder = 'Cari & pilih institusi…',
}: InstitutionComboboxProps) {
  const [open, setOpen] = useState(false);
  const [internalSearch, setInternalSearch] = useState('');

  const isServerSearch = Boolean(onSearchChange);
  const activeSearch = isServerSearch ? (searchValue ?? '') : internalSearch;

  const selected = useMemo(() => {
    const inList = institutions.find((item) => item.id === value);
    if (inList) return inList;
    if (selectedInstitution && selectedInstitution.id === value) return selectedInstitution;
    return null;
  }, [institutions, selectedInstitution, value]);

  const handleSearchInput = (val: string) => {
    if (onSearchChange) {
      onSearchChange(val);
    } else {
      setInternalSearch(val);
    }
  };

  const trimmedSearch = activeSearch.trim();
  const hasExactMatch = useMemo(() => {
    if (!trimmedSearch) return true;
    const lower = trimmedSearch.toLowerCase();
    return institutions.some(
      (item) =>
        (item.name ?? '').trim().toLowerCase() === lower ||
        (item.shortName ?? '').trim().toLowerCase() === lower,
    );
  }, [institutions, trimmedSearch]);

  const renderLogo = (logo: string | null | undefined, name?: string | null) => {
    const src = resolveSkillIconPreviewSrc(logo);
    if (!src) {
      return (
        <div className="flex size-7 shrink-0 items-center justify-center rounded-full border border-border bg-primary/10">
          <Building2 className="size-3.5 text-primary" aria-hidden="true" />
        </div>
      );
    }
    return (
      <img
        alt={name ? `Logo ${name}` : 'Logo institusi'}
        src={src}
        className="size-7 shrink-0 rounded-full border border-border bg-muted/20 object-contain p-0.5"
      />
    );
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          // biome-ignore lint/a11y/useSemanticElements: Using combobox role for radix popover trigger
          role="combobox"
          aria-expanded={open}
          className="min-h-11 h-auto w-full justify-between gap-2 border-input px-3 py-2 font-normal text-foreground"
        >
          {selected ? (
            <span className="flex min-w-0 flex-1 items-center gap-2 text-left text-foreground">
              {renderLogo(selected.logo, selected.name)}
              <span className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
                <span className="min-w-0 truncate">
                  {selected.name}
                  {selected.city ? (
                    <span className="text-muted-foreground"> - {selected.city}</span>
                  ) : null}
                </span>
                <VerificationStatusBadge status={selected.verificationStatus} />
              </span>
            </span>
          ) : (
            <span className="truncate text-muted-foreground">{placeholder}</span>
          )}
          <ChevronsUpDown className="size-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[min(28rem,calc(100vw-2rem))] p-0">
        <Command shouldFilter={!isServerSearch}>
          <div className="relative">
            <CommandInput
              placeholder="Ketik nama kampus / SMK / kota…"
              value={activeSearch}
              onValueChange={handleSearchInput}
              className="pr-8"
            />
            {isSearching && (
              <Loader2 className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-primary" />
            )}
          </div>
          <CommandList>
            <CommandEmpty className="px-3 py-5 text-center text-sm text-muted-foreground">
              {isSearching ? 'Mencari institusi…' : 'Institusi tidak ditemukan.'}
            </CommandEmpty>
            <CommandGroup>
              {institutions.map((institution) => {
                const showShortName = Boolean(
                  institution.shortName?.trim() &&
                    institution.shortName.trim().toLowerCase() !==
                      (institution.name ?? '').trim().toLowerCase(),
                );
                return (
                  <CommandItem
                    key={institution.id}
                    value={`${institution.name ?? ''} ${institution.shortName ?? ''} ${institution.city ?? ''} ${institution.province ?? ''} ${institution.id}`}
                    onSelect={() => {
                      onChange(institution.id);
                      setOpen(false);
                    }}
                    className="cursor-pointer gap-2 py-2.5"
                  >
                    {renderLogo(institution.logo, institution.name)}
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="flex flex-wrap items-center gap-1.5 break-words text-foreground">
                        <span>
                          {institution.name}
                          {showShortName && (
                            <span className="ml-1 text-xs font-medium text-muted-foreground">
                              ({institution.shortName})
                            </span>
                          )}
                        </span>
                        <VerificationStatusBadge status={institution.verificationStatus} />
                      </span>
                      {institution.province || institution.city ? (
                        <span className="text-xs text-muted-foreground">
                          {[institution.city, institution.province].filter(Boolean).join(', ')}
                        </span>
                      ) : null}
                    </span>
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>

          {onProposeClick && (
            <div className="border-t bg-muted/30 p-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="min-h-9 pointer-coarse:min-h-11 w-full justify-start gap-2 text-xs font-medium text-primary hover:bg-primary/10 hover:text-primary"
                onClick={() => {
                  setOpen(false);
                  onProposeClick(trimmedSearch);
                }}
              >
                <PlusCircle className="size-4 shrink-0" />
                <span className="truncate">
                  {trimmedSearch && !hasExactMatch
                    ? `Kampus belum ada? Daftarkan "${trimmedSearch}"`
                    : 'Kampus / sekolah belum ada? Daftarkan di sini'}
                </span>
              </Button>
            </div>
          )}
        </Command>
      </PopoverContent>
    </Popover>
  );
}
