'use client';

import { Button } from '@/components/atoms/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/atoms/dialog';
import { Input } from '@/components/atoms/input';
import { Switch } from '@/components/atoms/switch';
import { PasswordStrengthField } from '@/components/organisms/form/PasswordStrengthField';
import type { OfficeResponse } from '@/types/api/office.types';
import { validatePasswordPolicy } from '@/utils/password-validation';
import { MailCheck, ShieldCheck } from 'lucide-react';
import type { FormEvent } from 'react';
import { useState } from 'react';

export type ReceptionistFormType = {
  fullName: string;
  email: string;
  officeId: string;
  password?: string;
  isActive?: boolean;
  bypassEmailVerification?: boolean;
  emailVerified?: boolean;
};

export interface ReceptionistFormDialogProps {
  open: boolean;
  isEditing: boolean;
  onClose: () => void;
  offices: OfficeResponse[];
  formData: ReceptionistFormType;
  onChange: (data: Partial<ReceptionistFormType>) => void;
  onSubmit: () => void | Promise<void>;
  isPending: boolean;
  showPassword: boolean;
  setShowPassword: React.Dispatch<React.SetStateAction<boolean>>;
}

export function ReceptionistFormDialog({
  open,
  isEditing,
  onClose,
  offices,
  formData,
  onChange,
  onSubmit,
  isPending,
  setShowPassword,
  showPassword,
}: ReceptionistFormDialogProps) {
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const shouldValidatePassword = !isEditing || Boolean(formData.password);
    if (shouldValidatePassword) {
      const policyErr = validatePasswordPolicy(formData.password);
      if (policyErr) {
        setPasswordError(policyErr);
        return;
      }
    }
    setPasswordError(null);
    await onSubmit();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(val) => {
        if (!val) {
          setPasswordError(null);
          onClose();
        }
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>{isEditing ? 'Edit Resepsionis' : 'Buat Resepsionis'}</DialogTitle>
            <DialogDescription>
              {isEditing
                ? 'Ubah detail data akun resepsionis.'
                : 'Tambahkan akun resepsionis baru ke dalam sistem.'}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4 py-2">
            <div className="flex flex-col gap-2">
              <label htmlFor="fullName" className="text-sm font-medium">
                Nama Lengkap
              </label>
              <Input
                id="fullName"
                value={formData.fullName}
                onChange={(e) => onChange({ fullName: e.target.value })}
                placeholder="Nama Resepsionis"
                required
              />
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="email" className="text-sm font-medium">
                Email
              </label>
              <Input
                id="email"
                type="email"
                value={formData.email}
                onChange={(e) => onChange({ email: e.target.value })}
                placeholder="resepsionis@pln.co.id"
                required
              />
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="officeId" className="text-sm font-medium">
                Kantor Penugasan
              </label>
              <select
                id="officeId"
                value={formData.officeId ?? ''}
                onChange={(e) => onChange({ officeId: e.target.value })}
                required
                className="flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <option value="" disabled>
                  Pilih kantor...
                </option>
                {offices.map((office) => (
                  <option key={office.id} value={office.id}>
                    {office.name}
                  </option>
                ))}
              </select>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Resepsionis bertugas dan memiliki akses untuk seluruh departemen di lokasi kantor
                ini.
              </p>
            </div>

            <PasswordStrengthField
              id="receptionist-password"
              label={isEditing ? 'Kata Sandi (Opsional)' : 'Kata Sandi'}
              value={formData.password || ''}
              onChange={(val) => {
                onChange({ password: val });
                if (passwordError) setPasswordError(null);
              }}
              showPassword={showPassword}
              onToggleShowPassword={() => setShowPassword((prev) => !prev)}
              placeholder={isEditing ? 'Kosongkan jika tidak ingin diubah' : 'Minimal 8 karakter kuat'}
              required={!isEditing}
              errorMessage={passwordError}
            />

            {!isEditing ? (
              <div className="flex items-start justify-between gap-3 rounded-lg border bg-muted/40 p-3.5">
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="receptionist-bypass-email"
                    className="flex cursor-pointer items-center gap-1.5 text-sm font-medium text-foreground"
                  >
                    <ShieldCheck className="size-4 text-primary" />
                    Bypass Verifikasi Email
                  </label>
                  <p className="text-xs text-muted-foreground">
                    {formData.bypassEmailVerification
                      ? 'Email langsung ditandai terverifikasi tanpa kirim tautan. Cocok untuk email dummy atau akun internal agar bisa langsung login.'
                      : 'Tautan verifikasi akan dikirim ke email di atas. Akun baru bisa login setelah email diverifikasi.'}
                  </p>
                </div>
                <Switch
                  id="receptionist-bypass-email"
                  checked={Boolean(formData.bypassEmailVerification)}
                  onCheckedChange={(checked) => onChange({ bypassEmailVerification: checked })}
                />
              </div>
            ) : (
              <>
                <div className="flex items-start justify-between gap-3 rounded-lg border bg-muted/40 p-3.5">
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="receptionist-email-verified"
                      className="flex cursor-pointer items-center gap-1.5 text-sm font-medium text-foreground"
                    >
                      <MailCheck className="size-4 text-primary" />
                      Email Terverifikasi
                    </label>
                    <p className="text-xs text-muted-foreground">
                      {formData.emailVerified
                        ? 'Email akun sudah terverifikasi dan dapat langsung login.'
                        : 'Email belum terverifikasi. Aktifkan untuk mem-bypass verifikasi agar akun bisa login.'}
                    </p>
                  </div>
                  <Switch
                    id="receptionist-email-verified"
                    checked={Boolean(formData.emailVerified)}
                    onCheckedChange={(checked) => onChange({ emailVerified: checked })}
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <label htmlFor="isActive" className="text-sm font-medium">
                    Status Akun
                  </label>
                  <select
                    id="isActive"
                    value={formData.isActive ? 'true' : 'false'}
                    onChange={(e) => onChange({ isActive: e.target.value === 'true' })}
                    className="flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
                  >
                    <option value="true">Aktif</option>
                    <option value="false">Nonaktif</option>
                  </select>
                </div>
              </>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>
              Batal
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? 'Menyimpan...' : 'Simpan'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
