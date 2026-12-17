import { Button } from "@/components/atoms/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/atoms/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/atoms/popover";
import type { InstitutionResponse } from "@/types/api/institution.types";
import { Building2, ChevronsUpDown } from "lucide-react";
import Image from "next/image";
import { useState } from "react";

export function InstitutionCombobox({
  institutions,
  value,
  onChange,
}: {
  institutions: InstitutionResponse[];
  value: string;
  onChange: (institutionId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const selected = institutions.find((item) => item.id === value) ?? null;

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
              <Image
                alt="logo"
                src={selected.logo ?? "/images/logo.png"}
                height={28}
                width={28}
                className="size-7 shrink-0 rounded-full object-cover"
              />
              <span className="min-w-0 truncate">
                {selected.name}
                {selected.city ? (
                  <span className="text-muted-foreground">
                    {" "}
                    - {selected.city}
                  </span>
                ) : null}
              </span>
            </span>
          ) : (
            <span className="truncate text-muted-foreground">
              Cari & pilih institusi…
            </span>
          )}
          <ChevronsUpDown className="size-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-[min(28rem,calc(100vw-2rem))] p-0"
      >
        <Command>
          <CommandInput placeholder="Cari nama institusi…" />
          <CommandList>
            <CommandEmpty>Institusi tidak ditemukan.</CommandEmpty>
            <CommandGroup>
              {institutions.map((institution) => (
                <CommandItem
                  key={institution.id}
                  value={institution.name ?? institution.id}
                  onSelect={() => {
                    onChange(institution.id);
                    setOpen(false);
                  }}
                  className="cursor-pointer gap-2 py-2.5"
                >
                  <Image
                    alt="logo"
                    src={institution.logo ?? "/images/logo.png"}
                    height={28}
                    width={28}
                    className="size-7 shrink-0 rounded-full object-cover"
                  />
                  <span className="min-w-0 flex-1 break-words text-foreground">
                    {institution.name}
                    {institution.province ? (
                      <span className="text-muted-foreground">
                        {" "}
                        - {institution.province}
                        {institution.city ? `, ${institution.city}` : ""}
                      </span>
                    ) : null}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
