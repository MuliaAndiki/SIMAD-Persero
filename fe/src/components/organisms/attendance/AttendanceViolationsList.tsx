'use client';

import { Badge } from '@/components/atoms/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/atoms/card';
import { formatDateTime } from '@/components/organisms/attendance/attendance-format';
import type { IAttendanceViolation } from '@/types/api/model.type';
import { ShieldAlert } from 'lucide-react';

export type AttendanceViolationItem = Pick<
  IAttendanceViolation,
  'id' | 'severity' | 'description' | 'createdAt'
> & {
  type: string | null;
};

export interface AttendanceViolationsListProps {
  violations: AttendanceViolationItem[];
}

const VIOLATION_TYPE_LABELS: Record<string, string> = {
  OUTSIDE_GEOFENCE: 'Di Luar Geofence',
  FAKE_GPS: 'Indikasi Fake GPS',
  LATE_CHECK_IN: 'Terlambat Masuk',
  EARLY_CHECK_OUT: 'Pulang Lebih Awal',
  MISSING_CHECK_OUT: 'Belum Absen Pulang',
  LOW_GPS_ACCURACY: 'Akurasi GPS Rendah',
};

const VIOLATION_SEVERITY_LABELS: Record<string, string> = {
  HIGH: 'Tinggi',
  MEDIUM: 'Sedang',
  LOW: 'Rendah',
  CRITICAL: 'Kritis',
};

function formatViolationType(value: string | null): string {
  if (!value) return '-';
  return VIOLATION_TYPE_LABELS[value] ?? value.replaceAll('_', ' ');
}

function formatSeverity(value: string | null | undefined): string {
  if (!value) return '-';
  return VIOLATION_SEVERITY_LABELS[value.toUpperCase()] ?? value;
}

/**
 * AttendanceViolationsList — organism daftar pelanggaran absensi peserta.
 */
export function AttendanceViolationsList({ violations }: AttendanceViolationsListProps) {
  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle className="flex items-center gap-2">
          <ShieldAlert className="size-4" />
          Pelanggaran
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 pt-6">
        {violations.map((violation) => (
          <div key={violation.id} className="flex flex-col gap-1.5 rounded-lg border p-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="destructive">{formatViolationType(violation.type)}</Badge>
                <Badge variant="outline">Tingkat: {formatSeverity(violation.severity)}</Badge>
              </div>
              <span className="text-xs text-muted-foreground">
                {formatDateTime(violation.createdAt)}
              </span>
            </div>
            <p className="min-w-0 break-words text-muted-foreground">{violation.description}</p>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
