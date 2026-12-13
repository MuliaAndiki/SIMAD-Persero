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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/atoms/select';
import type { DepartmentResponse } from '@/types/api/department.types';
import type { InternshipResponse } from '@/types/api/internship.types';
import type { OfficeResponse } from '@/types/api/office.types';
import type { SupervisorResponse } from '@/types/api/supervisor.types';
import { Building2, Calendar, Loader2, UserCheck } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

// ---------- 1. Extend Modal Props & Component ----------

export interface ExtendModalProps {
  open: boolean;
  isPending: boolean;
  internship: InternshipResponse | null;
  onClose: () => void;
  onSubmit: (data: { newEndDate: string; reason: string }) => Promise<void>;
}

export function ExtendInternshipModal({
  open,
  isPending,
  internship,
  onClose,
  onSubmit,
}: ExtendModalProps) {
  const [newEndDate, setNewEndDate] = useState('');
  const [reason, setReason] = useState('');

  const minDate = useMemo(() => {
    if (!internship?.actualEndDate) return '';
    const curr = new Date(internship.actualEndDate);
    curr.setDate(curr.getDate() + 1);
    return curr.toISOString().split('T')[0] ?? '';
  }, [internship?.actualEndDate]);

  useEffect(() => {
    if (internship?.actualEndDate) {
      setNewEndDate(internship.actualEndDate.split('T')[0] ?? '');
    } else {
      setNewEndDate('');
    }
    setReason('');
  }, [internship]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEndDate || !reason.trim()) return;
    await onSubmit({ newEndDate, reason: reason.trim() });
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(val) => !val && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Calendar className="size-5 text-primary" />
            Perpanjang Masa Magang
          </DialogTitle>
          <DialogDescription>
            Tentukan tanggal berakhir baru dan alasan perpanjangan untuk peserta{' '}
            <span className="font-semibold text-foreground">
              {internship?.internProfile?.user.fullName}
            </span>
            .
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 py-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="extend-new-end-date" className="text-xs font-medium text-foreground">
              Tanggal Berakhir Baru
            </label>
            <Input
              id="extend-new-end-date"
              type="date"
              min={minDate}
              value={newEndDate}
              onChange={(e) => setNewEndDate(e.target.value)}
              required
            />
            <p className="text-[11px] text-muted-foreground">
              Jadwal absensi akan otomatis dibuat bertambah hingga tanggal baru ini, dan periode
              pada e-sertifikat langsung diperbarui otomatis.
            </p>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="extend-reason" className="text-xs font-medium text-foreground">
              Alasan Perpanjangan
            </label>
            <Input
              id="extend-reason"
              type="text"
              placeholder="Contoh: Penambahan target proyek final..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required
            />
          </div>

          <DialogFooter className="sticky bottom-0 z-10 -mx-4 -mb-4 mt-2 border-t bg-background px-4 py-3 sm:-mx-6 sm:-mb-6 sm:px-6 sm:py-4">
            <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>
              Batal
            </Button>
            <Button type="submit" disabled={isPending || !newEndDate || !reason.trim()}>
              {isPending && <Loader2 className="mr-1.5 size-4 animate-spin" />}
              Simpan Perpanjangan
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ---------- 2. Change Department & Office Modal Props & Component ----------

export interface ChangeDepartmentModalProps {
  open: boolean;
  isPending: boolean;
  internship: InternshipResponse | null;
  departments: DepartmentResponse[];
  offices: OfficeResponse[];
  supervisors: SupervisorResponse[];
  onClose: () => void;
  onSubmit: (data: {
    departmentId: string;
    officeLocationId: string;
    supervisorId: string;
  }) => Promise<void>;
}

export function ChangeDepartmentModal({
  open,
  isPending,
  internship,
  departments,
  offices,
  supervisors,
  onClose,
  onSubmit,
}: ChangeDepartmentModalProps) {
  const [departmentId, setDepartmentId] = useState('');
  const [officeLocationId, setOfficeLocationId] = useState('');
  const [supervisorId, setSupervisorId] = useState('');

  useEffect(() => {
    if (internship) {
      setDepartmentId(internship.departmentId ?? '');
      setOfficeLocationId(internship.officeLocationId ?? '');
      setSupervisorId('');
    }
  }, [internship]);

  // Mentor harus berasal dari departemen tujuan
  const deptSupervisors = useMemo(
    () => supervisors.filter((s) => s.departmentId === departmentId),
    [supervisors, departmentId],
  );

  const handleDepartmentChange = (val: string) => {
    setDepartmentId(val);
    setSupervisorId('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!departmentId || !officeLocationId || !supervisorId) return;
    await onSubmit({ departmentId, officeLocationId, supervisorId });
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(val) => !val && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Building2 className="size-5 text-primary" />
            Pindahkan Departemen & Tugaskan Mentor
          </DialogTitle>
          <DialogDescription>
            Pilih departemen, lokasi kantor, dan mentor pembimbing baru untuk peserta{' '}
            <span className="font-semibold text-foreground">
              {internship?.internProfile?.user.fullName}
            </span>
            .
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 py-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="change-dept-select" className="text-xs font-medium text-foreground">
              Departemen Baru
            </label>
            <Select value={departmentId} onValueChange={handleDepartmentChange}>
              <SelectTrigger id="change-dept-select" className="w-full">
                <SelectValue placeholder="Pilih Departemen" />
              </SelectTrigger>
              <SelectContent>
                {departments.map((dept) => (
                  <SelectItem key={dept.id} value={dept.id}>
                    {dept.name} ({dept.code})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="change-office-select" className="text-xs font-medium text-foreground">
              Lokasi Kantor Baru
            </label>
            <Select value={officeLocationId} onValueChange={setOfficeLocationId}>
              <SelectTrigger id="change-office-select" className="w-full">
                <SelectValue placeholder="Pilih Lokasi Kantor" />
              </SelectTrigger>
              <SelectContent>
                {offices.map((office) => (
                  <SelectItem key={office.id} value={office.id}>
                    {office.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="change-mentor-select" className="text-xs font-medium text-foreground">
              Mentor Pembimbing
            </label>
            <Select
              value={supervisorId}
              onValueChange={setSupervisorId}
              disabled={!departmentId || deptSupervisors.length === 0}
            >
              <SelectTrigger id="change-mentor-select" className="w-full">
                <SelectValue
                  placeholder={
                    departmentId && deptSupervisors.length === 0
                      ? 'Tidak ada mentor di departemen ini'
                      : 'Pilih Mentor'
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {deptSupervisors.map((superv) => (
                  <SelectItem key={superv.id} value={superv.id}>
                    {superv.fullName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <DialogFooter className="sticky bottom-0 z-10 -mx-4 -mb-4 mt-2 border-t bg-background px-4 py-3 sm:-mx-6 sm:-mb-6 sm:px-6 sm:py-4">
            <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>
              Batal
            </Button>
            <Button
              type="submit"
              disabled={isPending || !departmentId || !officeLocationId || !supervisorId}
            >
              {isPending && <Loader2 className="mr-1.5 size-4 animate-spin" />}
              Simpan Perubahan
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ---------- 3. Reschedule Start Date Modal Props & Component ----------

export interface RescheduleStartDateModalProps {
  open: boolean;
  isPending: boolean;
  internship: InternshipResponse | null;
  onClose: () => void;
  onSubmit: (data: { newStartDate: string; reason?: string }) => Promise<void>;
}

export function RescheduleStartDateModal({
  open,
  isPending,
  internship,
  onClose,
  onSubmit,
}: RescheduleStartDateModalProps) {
  const [newStartDate, setNewStartDate] = useState('');
  const [reason, setReason] = useState('');

  const maxDate = useMemo(() => {
    if (!internship?.actualEndDate) return '';
    return internship.actualEndDate.split('T')[0] ?? '';
  }, [internship?.actualEndDate]);

  useEffect(() => {
    if (internship?.actualStartDate) {
      setNewStartDate(internship.actualStartDate.split('T')[0] ?? '');
    } else {
      setNewStartDate('');
    }
    setReason('');
  }, [internship]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStartDate) return;
    await onSubmit({ newStartDate, reason: reason.trim() || undefined });
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(val) => !val && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Calendar className="size-5 text-primary" />
            Ubah Tanggal Masuk
          </DialogTitle>
          <DialogDescription>
            Tentukan tanggal masuk baru untuk peserta{' '}
            <span className="font-semibold text-foreground">
              {internship?.internProfile?.user.fullName}
            </span>
            . Peserta akan menerima email pemberitahuan perubahan tanggal masuk.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 py-2">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="reschedule-new-start-date"
              className="text-xs font-medium text-foreground"
            >
              Tanggal Masuk Baru
            </label>
            <Input
              id="reschedule-new-start-date"
              type="date"
              max={maxDate || undefined}
              value={newStartDate}
              onChange={(e) => setNewStartDate(e.target.value)}
              required
            />
            <p className="text-[11px] text-muted-foreground">
              Kuota akan divalidasi ulang untuk periode baru, dan peserta menerima email
              pemberitahuan (periksa folder spam bila tidak ada di kotak masuk).
            </p>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="reschedule-reason" className="text-xs font-medium text-foreground">
              Alasan Perubahan <span className="text-muted-foreground">(opsional)</span>
            </label>
            <Input
              id="reschedule-reason"
              type="text"
              placeholder="Contoh: Penyesuaian slot kuota kantor..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>

          <DialogFooter className="sticky bottom-0 z-10 -mx-4 -mb-4 mt-2 border-t bg-background px-4 py-3 sm:-mx-6 sm:-mb-6 sm:px-6 sm:py-4">
            <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>
              Batal
            </Button>
            <Button type="submit" disabled={isPending || !newStartDate}>
              {isPending && <Loader2 className="mr-1.5 size-4 animate-spin" />}
              Simpan Tanggal Masuk
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ---------- 4. Assign Supervisor Modal Props & Component ----------

export interface AssignSupervisorModalProps {
  open: boolean;
  isPending: boolean;
  internship: InternshipResponse | null;
  supervisors: SupervisorResponse[];
  onClose: () => void;
  onSubmit: (data: { supervisorId: string }) => Promise<void>;
}

export function AssignSupervisorModal({
  open,
  isPending,
  internship,
  supervisors,
  onClose,
  onSubmit,
}: AssignSupervisorModalProps) {
  const [supervisorId, setSupervisorId] = useState('');

  useEffect(() => {
    if (internship?.supervisorAssignments?.[0]?.id) {
      setSupervisorId(internship.supervisorAssignments[0].id);
    } else {
      setSupervisorId('');
    }
  }, [internship]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supervisorId) return;
    await onSubmit({ supervisorId });
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(val) => !val && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserCheck className="size-5 text-primary" />
            Tugaskan Supervisor
          </DialogTitle>
          <DialogDescription>
            Pilih supervisor pembimbing untuk peserta{' '}
            <span className="font-semibold text-foreground">
              {internship?.internProfile?.user.fullName}
            </span>
            .
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 py-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="assign-super-select" className="text-xs font-medium text-foreground">
              Supervisor Pembimbing
            </label>
            <Select value={supervisorId} onValueChange={setSupervisorId}>
              <SelectTrigger id="assign-super-select" className="w-full">
                <SelectValue placeholder="Pilih Supervisor" />
              </SelectTrigger>
              <SelectContent>
                {supervisors.map((superv) => (
                  <SelectItem key={superv.id} value={superv.id}>
                    {superv.fullName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <DialogFooter className="sticky bottom-0 z-10 -mx-4 -mb-4 mt-2 border-t bg-background px-4 py-3 sm:-mx-6 sm:-mb-6 sm:px-6 sm:py-4">
            <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>
              Batal
            </Button>
            <Button type="submit" disabled={isPending || !supervisorId}>
              {isPending && <Loader2 className="mr-1.5 size-4 animate-spin" />}
              Simpan Penugasan
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
