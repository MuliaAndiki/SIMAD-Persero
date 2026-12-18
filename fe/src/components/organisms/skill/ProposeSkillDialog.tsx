'use client';

import { Input } from '@/components/atoms/input';
import { Label } from '@/components/atoms/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/atoms/select';
import type { ProficiencyValue } from '@/components/page/profile/ProfileSkillsSection';
import { FormDialogShell } from '@/components/wrapper/FormDialogShell';
import { Info } from 'lucide-react';
import { useEffect, useState } from 'react';

const SKILL_CATEGORIES = [
  'Programming',
  'Frontend',
  'Backend',
  'Database',
  'Design',
  'Office',
  'Data',
  'Jaringan & Kelistrikan',
  'Soft Skill',
  'Lainnya',
] as const;

const PROFICIENCY_CHOICES: Array<{ value: ProficiencyValue; label: string }> = [
  { value: 'BEGINNER', label: 'Pemula' },
  { value: 'INTERMEDIATE', label: 'Menengah' },
  { value: 'ADVANCED', label: 'Mahir' },
];

export interface ProposeSkillDialogProps {
  open: boolean;
  initialName?: string;
  initialProficiency?: ProficiencyValue;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (data: {
    name: string;
    category: string;
    proficiency: ProficiencyValue;
  }) => void | Promise<void>;
}

/** Dialog usulan keterampilan baru oleh peserta magang saat skill belum ada di katalog. */
export function ProposeSkillDialog({
  open,
  initialName = '',
  initialProficiency = 'BEGINNER',
  isSubmitting,
  onClose,
  onSubmit,
}: ProposeSkillDialogProps) {
  const [name, setName] = useState(initialName);
  const [category, setCategory] = useState<string>('Lainnya');
  const [proficiency, setProficiency] = useState<ProficiencyValue>(initialProficiency);

  useEffect(() => {
    if (open) {
      setName(initialName);
      setProficiency(initialProficiency);
    }
  }, [open, initialName, initialProficiency]);

  const trimmedName = name.trim();
  const canSubmit = trimmedName.length >= 2 && Boolean(category.trim());

  const handleConfirm = async () => {
    if (!canSubmit) return;
    await onSubmit({
      name: trimmedName,
      category,
      proficiency,
    });
  };

  return (
    <FormDialogShell
      open={open}
      title="Usulkan Keterampilan Baru"
      description="Tambahkan keterampilan yang belum tersedia di daftar agar dapat langsung dicantumkan di profil magang Anda."
      isSaving={isSubmitting}
      canSubmit={canSubmit}
      submitLabel="Tambahkan & Gunakan"
      onClose={onClose}
      onSubmit={handleConfirm}
    >
      <div className="flex items-start gap-2.5 rounded-lg border border-primary/20 bg-primary/5 p-3 text-xs text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
        <span>
          Keterampilan baru langsung tersimpan di profil Anda dengan label{' '}
          <strong className="text-foreground">Menunggu Verifikasi</strong> sampai ditinjau oleh
          admin.
        </span>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="propose-skill-name">
          Nama Keterampilan <span className="text-destructive">*</span>
        </Label>
        <Input
          id="propose-skill-name"
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Contoh: AutoCAD Electrical"
          className="h-9 pointer-coarse:h-11 text-base md:text-sm"
          required
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="propose-skill-category">
            Kategori <span className="text-destructive">*</span>
          </Label>
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger id="propose-skill-category" className="w-full h-9 pointer-coarse:h-11">
              <SelectValue placeholder="Pilih kategori" />
            </SelectTrigger>
            <SelectContent>
              {SKILL_CATEGORIES.map((cat) => (
                <SelectItem key={cat} value={cat}>
                  {cat}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="propose-skill-proficiency">Tingkat Keahlian</Label>
          <Select
            value={proficiency}
            onValueChange={(val) => setProficiency(val as ProficiencyValue)}
          >
            <SelectTrigger
              id="propose-skill-proficiency"
              className="w-full h-9 pointer-coarse:h-11"
            >
              <SelectValue placeholder="Pilih tingkat keahlian" />
            </SelectTrigger>
            <SelectContent>
              {PROFICIENCY_CHOICES.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
    </FormDialogShell>
  );
}
