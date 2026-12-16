'use client';

import { Badge } from '@/components/atoms/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/atoms/card';
import { formatDateTime } from '@/components/organisms/attendance/attendance-format';
import { TableEmptyState } from '@/components/organisms/table/TableEmptyState';
import { TimelineList } from '@/components/organisms/table/TimelineList';
import type { AttendanceLog } from '@/types/api/attendance.types';
import { Clock3, LogIn, LogOut, MapPin } from 'lucide-react';

export interface AttendanceLogsTableProps {
  logs: AttendanceLog[];
}

/**
 * AttendanceLogsTable — presenter log check-in/check-out peserta.
 * Desktop (>=wide/main): tabel 7 kolom ringkas px-4.
 * Tablet & Mobile (<wide/main): timeline vertikal kronologis.
 */
export function AttendanceLogsTable({ logs }: AttendanceLogsTableProps) {
  return (
    <Card className="gap-0 overflow-hidden py-0">
      <CardHeader className="border-b py-3.5 sm:py-4">
        <CardTitle className="flex items-center gap-2">
          <Clock3 className="size-4" />
          Log Masuk / Pulang
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        {logs.length === 0 ? (
          <TableEmptyState icon={Clock3} message="Belum ada log masuk / pulang." />
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto @wide/main:block">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs uppercase text-muted-foreground">
                    <th className="px-4 py-3 font-medium">Aksi</th>
                    <th className="px-4 py-3 font-medium">Waktu</th>
                    <th className="px-4 py-3 font-medium">Lokasi</th>
                    <th className="px-4 py-3 font-medium">Jarak</th>
                    <th className="px-4 py-3 font-medium">Akurasi</th>
                    <th className="px-4 py-3 font-medium">Geofence</th>
                    <th className="px-4 py-3 font-medium">Fake GPS</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log) => (
                    <tr key={log.id} className="border-b last:border-0">
                      <td className="px-4 py-3.5">
                        <Badge variant={log.action === 'CHECK_IN' ? 'default' : 'secondary'}>
                          {log.action === 'CHECK_IN' ? 'Masuk' : 'Pulang'}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {formatDateTime(log.createdAt)}
                      </td>
                      <td className="px-4 py-3.5">
                        {log.latitude !== null && log.longitude !== null ? (
                          <span className="flex items-center gap-1 whitespace-nowrap">
                            <MapPin className="size-3.5 shrink-0 text-muted-foreground" />
                            {log.latitude.toFixed(6)}, {log.longitude.toFixed(6)}
                          </span>
                        ) : (
                          '-'
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        {log.distanceMeter !== null ? `${Math.round(log.distanceMeter)} m` : '-'}
                      </td>
                      <td className="px-4 py-3.5">
                        {log.accuracyMeter !== null ? `${Math.round(log.accuracyMeter)} m` : '-'}
                      </td>
                      <td className="px-4 py-3.5">
                        {log.insideGeofence ? (
                          <Badge className="bg-emerald-700 text-white hover:bg-emerald-800">
                            Dalam
                          </Badge>
                        ) : (
                          <Badge variant="destructive">Luar</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        {log.fakeGpsDetected ? (
                          <Badge variant="destructive">Terindikasi</Badge>
                        ) : (
                          <Badge variant="outline">Tidak</Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile & Tablet timeline */}
            <div className="p-4 @wide/main:hidden">
              <TimelineList
                ariaLabel="Log masuk dan pulang peserta"
                items={logs.map((log) => {
                  const isCheckIn = log.action === 'CHECK_IN';
                  const hasAlert = Boolean(log.fakeGpsDetected || !log.insideGeofence);
                  const coords =
                    log.latitude !== null && log.longitude !== null
                      ? `${log.latitude.toFixed(6)}, ${log.longitude.toFixed(6)}`
                      : 'Koordinat tidak tersedia';
                  const distanceText =
                    log.distanceMeter !== null ? `${Math.round(log.distanceMeter)} m` : '-';
                  const accuracyText =
                    log.accuracyMeter !== null ? `${Math.round(log.accuracyMeter)} m` : '-';

                  return {
                    id: log.id,
                    title: isCheckIn ? 'Absen Masuk' : 'Absen Pulang',
                    timestamp: formatDateTime(log.createdAt),
                    icon: isCheckIn ? LogIn : LogOut,
                    tone: log.fakeGpsDetected
                      ? 'destructive'
                      : !log.insideGeofence
                        ? 'warning'
                        : 'success',
                    badge: (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {log.insideGeofence ? (
                          <Badge className="bg-emerald-700 text-white hover:bg-emerald-800">
                            Dalam Geofence
                          </Badge>
                        ) : (
                          <Badge variant="destructive">Luar Geofence</Badge>
                        )}
                        {log.fakeGpsDetected ? (
                          <Badge variant="destructive">Fake GPS Terindikasi</Badge>
                        ) : !hasAlert ? (
                          <Badge variant="outline">Lokasi Valid</Badge>
                        ) : null}
                      </div>
                    ),
                    description: `Koordinat: ${coords}`,
                    meta: `Jarak kantor: ${distanceText} · Akurasi GPS: ${accuracyText}`,
                  };
                })}
              />
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
