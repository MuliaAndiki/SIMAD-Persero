'use client';

import { AvailabilitySection } from '@/components/page/receptionist/AvailabilitySection';
import { useApi } from '@/hooks/useService/useApi';
import type { QuotaAvailabilityQuery, QuotaAvailabilityResult } from '@/types/api/quota.types';
import { useCallback, useEffect, useState } from 'react';

export default function ReceptionistAvailabilityContainer() {
  const api = useApi();

  const [availabilityResult, setAvailabilityResult] = useState<QuotaAvailabilityResult | null>(
    null,
  );
  const [availabilityError, setAvailabilityError] = useState<string | null>(null);
  const [isChecking, setIsChecking] = useState(false);

  const me = api.auth.query.me();
  const offices = api.office.query.list();
  const allDepartments = api.department.query.list();
  const quotas = api.quota.query.list({ limit: 100 });

  // Ambil kantor penempatan resepsionis dari profil auth pengguna atau fallback ke kantor pertama
  const assignedOfficeId = me.data?.officeId || offices.data?.[0]?.id || '';
  const assignedOffice = offices.data?.find((o) => o.id === assignedOfficeId) || null;
  const assignedOfficeName = me.data?.officeLocation?.name || assignedOffice?.name || '';

  // Kuota khusus kantor resepsionis
  const officeQuota = quotas.data?.find((q) => q.officeLocationId === assignedOfficeId) || null;

  // Query daftar anak magang di kantor unit ini (aktif setelah assignedOfficeId tersedia)
  const internships = api.internship.query.list(
    {
      officeLocationId: assignedOfficeId || undefined,
      limit: 100,
    },
    { enabled: Boolean(assignedOfficeId) },
  );

  // Departemen yang terhubung dengan kantor resepsionis
  const officeDepartments =
    assignedOffice?.departments && assignedOffice.departments.length > 0
      ? assignedOffice.departments
      : (allDepartments.data ?? []);

  const handleCheckAvailability = useCallback(async (query: QuotaAvailabilityQuery) => {
    setIsChecking(true);
    setAvailabilityError(null);
    try {
      const res = await (await import('@/services/props.service')).default.Quota.CheckAvailability(
        query,
      );
      setAvailabilityResult(res.data);
    } catch (err) {
      setAvailabilityError(
        err instanceof Error
          ? err.message
          : 'Gagal memeriksa ketersediaan kuota kantor. Silakan coba lagi.',
      );
    } finally {
      setIsChecking(false);
    }
  }, []);

  // Otomatis muat status ketersediaan khusus kantor penempatan resepsionis saat halaman pertama kali dibuka
  useEffect(() => {
    if (assignedOfficeId) {
      handleCheckAvailability({ officeLocationId: assignedOfficeId });
    }
  }, [assignedOfficeId, handleCheckAvailability]);

  return (
    <AvailabilitySection
      assignedOffice={assignedOffice}
      assignedOfficeId={assignedOfficeId}
      assignedOfficeName={assignedOfficeName}
      departments={officeDepartments}
      officeQuota={officeQuota}
      internships={internships.data?.data ?? []}
      isInternshipsPending={internships.isPending}
      isInternshipsError={internships.isError}
      internshipsErrorMessage={internships.error?.message}
      availabilityResult={availabilityResult}
      availabilityError={availabilityError}
      isChecking={isChecking}
      onCheckAvailability={handleCheckAvailability}
      onRefreshInternships={() => {
        void internships.refetch();
      }}
    />
  );
}
