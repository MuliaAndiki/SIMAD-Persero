'use client';

import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/atoms/card';
import type { InternRfidConnectionInfo } from '@/types/api/id-card.types';
import {
  formatRfidUidInput,
  getCardStatusMeta,
  getDeviceModeMeta,
  getIotActionLabel,
  getIotReasonLabel,
  getIotResultMeta,
} from '@/utils/iot-labels';
import { formatDateTime } from '@/utils/string.format';
import {
  Check,
  Clock,
  Copy,
  CreditCard,
  MapPin,
  Radio,
  RefreshCw,
  ShieldAlert,
  Wifi,
  WifiOff,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

export interface InternRfidConnectionCardProps {
  connection: InternRfidConnectionInfo | null | undefined;
  officeName?: string | null;
  canUseGpsAttendance?: boolean;
  isRefreshing?: boolean;
  onRefresh?: () => void;
}

/**
 * InternRfidConnectionCard: section status koneksi kartu RFID fisik peserta di /intern/id-card.
 * Memperlihatkan apakah akun sudah tertaut kartu RFID aktif, status reader lobi kantor,
 * serta catatan tap kartu terakhir.
 */
export function InternRfidConnectionCard({
  connection,
  officeName,
  canUseGpsAttendance = false,
  isRefreshing = false,
  onRefresh,
}: InternRfidConnectionCardProps) {
  const [copiedUid, setCopiedUid] = useState(false);

  const card = connection?.card ?? null;
  const formattedUid = card?.uid ? formatRfidUidInput(card.uid) : '';
  const cardStatusMeta = card ? getCardStatusMeta(card.status) : null;
  const isActiveBound = Boolean(connection?.isBound && card?.status === 'ACTIVE');
  const isRevokedOrLost = Boolean(card && !isActiveBound);

  const handleCopyUid = async () => {
    if (!formattedUid || typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(formattedUid);
      setCopiedUid(true);
      setTimeout(() => setCopiedUid(false), 2500);
    } catch {
      setCopiedUid(false);
    }
  };

  const readersTotal = connection?.readersTotal ?? 0;
  const readersOnline = connection?.readersOnline ?? 0;
  const lastTap = connection?.lastTap ?? null;
  const lastTapResultMeta = lastTap ? getIotResultMeta(lastTap.result) : null;

  return (
    <Card>
      <CardHeader className="flex flex-wrap items-start justify-between gap-3 border-b">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <CardTitle className="flex items-center gap-2 text-base">
            <Radio className="size-4 shrink-0 text-primary" aria-hidden="true" />
            <span>Koneksi Kartu RFID &amp; Presensi Lobi</span>
          </CardTitle>
          <CardDescription>
            Status penautan kartu RFID fisik Anda serta kesiapan mesin pembaca di{' '}
            <span className="font-medium text-foreground">
              {officeName || 'unit kantor penempatan'}
            </span>
            .
          </CardDescription>
        </div>

        {onRefresh ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isRefreshing}
            onClick={onRefresh}
            className="min-h-9 pointer-coarse:min-h-11 shrink-0 gap-1.5"
          >
            <RefreshCw
              className={`size-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Perbarui Status</span>
          </Button>
        ) : null}
      </CardHeader>

      <CardContent className="grid grid-cols-1 gap-4 pt-4 @3xl/main:grid-cols-12">
        {/* Blok Utama Kiri: Status Koneksi Kartu RFID Pribadi */}
        <div className="flex flex-col gap-3 rounded-xl border border-border/80 bg-muted/20 p-4 @3xl/main:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <CreditCard className="size-4 text-primary" aria-hidden="true" />
              Status Kartu RFID Akun
            </span>

            {isActiveBound && cardStatusMeta ? (
              <Badge variant="outline" className={cardStatusMeta.toneClass}>
                Terhubung ({cardStatusMeta.label})
              </Badge>
            ) : isRevokedOrLost && cardStatusMeta ? (
              <Badge variant="outline" className={cardStatusMeta.toneClass}>
                {cardStatusMeta.label}
              </Badge>
            ) : (
              <Badge variant="outline" className="border-border bg-background text-foreground">
                Belum Terhubung
              </Badge>
            )}
          </div>

          {isActiveBound && card ? (
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5 rounded-lg border bg-background p-3">
                <span className="text-xs text-muted-foreground">Nomor Seri Kartu (UID)</span>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <code className="font-mono text-base font-bold tracking-wider text-foreground select-all">
                    {formattedUid}
                  </code>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void handleCopyUid()}
                    aria-label="Salin UID kartu RFID"
                    className="min-h-8 pointer-coarse:min-h-11 gap-1.5 text-xs"
                  >
                    {copiedUid ? (
                      <>
                        <Check className="size-3.5 text-emerald-700" aria-hidden="true" />
                        <span>Tersalin</span>
                      </>
                    ) : (
                      <>
                        <Copy className="size-3.5" aria-hidden="true" />
                        <span>Salin UID</span>
                      </>
                    )}
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                <div className="flex flex-col gap-0.5 rounded-lg border border-border/60 bg-background px-3 py-2">
                  <span className="text-muted-foreground">Label Kartu</span>
                  <span className="font-medium text-foreground">{card.label || '-'}</span>
                </div>
                <div className="flex flex-col gap-0.5 rounded-lg border border-border/60 bg-background px-3 py-2">
                  <span className="text-muted-foreground">Tanggal Ditautkan</span>
                  <span className="font-medium text-foreground">
                    {card.issuedAt ? formatDateTime(card.issuedAt) : '-'}
                  </span>
                </div>
              </div>

              <p className="text-xs leading-relaxed text-muted-foreground">
                Kartu siap digunakan untuk absen masuk dan pulang pada mesin pembaca RFID di lobi
                kantor penempatan Anda.
              </p>
            </div>
          ) : isRevokedOrLost && card ? (
            <div className="flex flex-col gap-3">
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-xs text-foreground"
              >
                <ShieldAlert
                  className="mt-0.5 size-4 shrink-0 text-destructive"
                  aria-hidden="true"
                />
                <div className="flex flex-col gap-1">
                  <p className="font-semibold text-destructive">
                    Kartu RFID Tidak Lagi Aktif (<span className="font-mono">{formattedUid}</span>)
                  </p>
                  <p className="leading-relaxed text-muted-foreground">
                    {card.revokeReason ||
                      'Kartu sebelumnya telah dicabut atau dilaporkan hilang sehingga tidak dapat dipakai untuk absensi.'}
                  </p>
                </div>
              </div>

              <p className="text-xs leading-relaxed text-muted-foreground">
                Hubungi Resepsionis kantor atau Admin HR untuk menautkan kartu pengganti. Selama
                belum ada kartu aktif, Anda tetap dapat mencatat kehadiran lewat GPS di aplikasi.
              </p>

              {canUseGpsAttendance ? (
                <div>
                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="min-h-9 pointer-coarse:min-h-11 gap-1.5"
                  >
                    <Link href="/intern/attendance">
                      <MapPin className="size-3.5" aria-hidden="true" />
                      <span>Buka Menu Absensi (GPS)</span>
                    </Link>
                  </Button>
                </div>
              ) : null}
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <p className="text-xs leading-relaxed text-muted-foreground">
                Akun Anda belum ditautkan dengan kartu RFID fisik di SIMAD. Jika kantor penempatan
                menyediakan absensi kartu, kunjungi meja Resepsionis atau Admin HR dengan membawa
                kartu untuk dipindai, lalu tekan <strong>Perbarui Status</strong>.
              </p>

              {canUseGpsAttendance ? (
                <div>
                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="min-h-9 pointer-coarse:min-h-11 gap-1.5"
                  >
                    <Link href="/intern/attendance">
                      <MapPin className="size-3.5" aria-hidden="true" />
                      <span>Buka Menu Absensi (GPS)</span>
                    </Link>
                  </Button>
                </div>
              ) : null}
            </div>
          )}
        </div>

        {/* Blok Kanan: Kesiapan Reader Unit Kantor & Log Tap Terakhir */}
        <div className="flex flex-col gap-3 @3xl/main:col-span-5">
          {/* Mesin Pembaca Kantor */}
          <div className="flex flex-col gap-2.5 rounded-xl border border-border/80 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-foreground">Mesin Pembaca Lobi Unit</span>
              {readersTotal > 0 ? (
                <Badge
                  variant="outline"
                  className={
                    readersOnline > 0
                      ? 'gap-1 border-emerald-700 bg-emerald-700 text-white'
                      : 'gap-1 border-border bg-muted text-foreground'
                  }
                >
                  {readersOnline > 0 ? (
                    <Wifi className="size-3" aria-hidden="true" />
                  ) : (
                    <WifiOff className="size-3" aria-hidden="true" />
                  )}
                  <span>
                    {readersOnline}/{readersTotal} Online
                  </span>
                </Badge>
              ) : (
                <Badge variant="outline" className="text-muted-foreground">
                  Belum Terpasang
                </Badge>
              )}
            </div>

            {readersTotal > 0 && connection?.readers ? (
              <ul className="flex flex-col gap-1.5">
                {connection.readers.map((reader) => {
                  const modeMeta = getDeviceModeMeta(reader.mode);
                  return (
                    <li
                      key={reader.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/60 bg-muted/20 px-2.5 py-2 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-1.5">
                        {reader.isOnline ? (
                          <Wifi
                            className="size-3.5 shrink-0 text-emerald-700 dark:text-emerald-400"
                            aria-hidden="true"
                          />
                        ) : (
                          <WifiOff
                            className="size-3.5 shrink-0 text-muted-foreground"
                            aria-hidden="true"
                          />
                        )}
                        <span className="truncate font-medium text-foreground">{reader.name}</span>
                      </div>
                      <span className="text-[11px] text-muted-foreground">
                        {reader.isOnline ? modeMeta.label : 'Offline'}
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-xs text-muted-foreground">
                Belum ada perangkat pembaca RFID aktif pada unit kantor penempatan Anda.
              </p>
            )}
          </div>

          {/* Tap Kartu Terakhir */}
          <div className="flex flex-col gap-2 rounded-xl border border-border/80 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <Clock className="size-3.5 text-primary" aria-hidden="true" />
                Tap Kartu Terakhir
              </span>
              {lastTapResultMeta ? (
                <Badge variant="outline" className={lastTapResultMeta.toneClass}>
                  {lastTapResultMeta.label}
                </Badge>
              ) : null}
            </div>

            {lastTap ? (
              <div className="flex flex-col gap-1 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium text-foreground">
                    {getIotActionLabel(lastTap.action)}
                  </span>
                  <span className="text-muted-foreground">{formatDateTime(lastTap.tappedAt)}</span>
                </div>
                <span className="text-muted-foreground">
                  {lastTap.deviceName ? `Alat: ${lastTap.deviceName}` : 'Reader unit kantor'}
                </span>
                {lastTap.reasonCode ? (
                  <span className="text-muted-foreground">
                    {getIotReasonLabel(lastTap.reasonCode)}
                  </span>
                ) : null}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                Belum ada riwayat tap kartu RFID yang tercatat untuk program magang Anda.
              </p>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
