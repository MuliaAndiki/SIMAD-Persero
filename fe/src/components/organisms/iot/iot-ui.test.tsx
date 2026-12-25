import { describe, expect, it } from 'bun:test';
import {
  AttendanceMethodBadge,
  AttendanceMethodPair,
} from '@/components/organisms/attendance/AttendanceMethodBadge';
import { InternRfidConnectionCard } from '@/components/organisms/id-card/InternRfidConnectionCard';
import { IotDevicesTab } from '@/components/organisms/iot/IotDevicesTab';
import { IotLogsTab } from '@/components/organisms/iot/IotLogsTab';
import { IotRfidCardsTab } from '@/components/organisms/iot/IotRfidCardsTab';
import {
  IotAttendanceAction,
  type IotAttendanceLogDto,
  IotAttendanceResult,
  type IotDeviceDto,
  IotDeviceMode,
  IotProvisioningStatus,
  IotReasonCode,
  type IotReliabilitySummary,
  type RfidCardDto,
  RfidCardStatus,
} from '@/types/api/iot.types';
import { renderToStaticMarkup } from 'react-dom/server';

const SAMPLE_DEVICE: IotDeviceDto = {
  id: 'dev-1',
  deviceCode: 'DEV-ACEH-01',
  chipId: 'AA:BB:CC:DD:EE:FF',
  claimCode: null,
  provisioningStatus: IotProvisioningStatus.CLAIMED,
  mode: IotDeviceMode.ATTENDANCE,
  name: 'Reader Lobi Utama',
  officeLocationId: 'off-1',
  officeLocation: { id: 'off-1', name: 'Kantor Induk Banda Aceh' },
  apiKeyPrefix: 'simad_iot_ab',
  isActive: true,
  isOnline: true,
  firmwareVersion: '1.0.0',
  ipAddress: '192.168.1.50',
  lastSeenAt: '2026-12-25T07:00:00.000Z',
  registeredById: 'usr-hr',
  registeredBy: { id: 'usr-hr', fullName: 'Admin HR' },
  createdAt: '2026-12-25T06:00:00.000Z',
  updatedAt: '2026-12-25T07:00:00.000Z',
};

const SAMPLE_CARD: RfidCardDto = {
  id: 'card-1',
  uid: '04:A1:B2:C3',
  internProfileId: 'prof-1',
  label: 'Kartu Magang #01',
  status: RfidCardStatus.ACTIVE,
  issuedAt: '2026-12-25T06:30:00.000Z',
  revokedAt: null,
  revokeReason: null,
  issuedBy: { id: 'usr-hr', fullName: 'Admin HR' },
  revokedBy: null,
  intern: {
    internProfileId: 'prof-1',
    studentNumber: '2208107010001',
    userId: 'usr-int-1',
    fullName: 'Budi Santoso',
    email: 'budi@example.ac.id',
    activeInternship: {
      id: 'int-1',
      status: 'ACTIVE',
      officeLocationId: 'off-1',
      officeLocation: { id: 'off-1', name: 'Kantor Induk Banda Aceh' },
      department: { id: 'dept-1', name: 'STI' },
    },
  },
  createdAt: '2026-12-25T06:30:00.000Z',
  updatedAt: '2026-12-25T06:30:00.000Z',
};

const SAMPLE_SUMMARY: IotReliabilitySummary = {
  total: 25,
  successCount: 24,
  rejectedCount: 1,
  errorCount: 0,
  successRatePct: 96,
  avgResponseTimeMs: 42,
};

const SAMPLE_LOG: IotAttendanceLogDto = {
  id: 'log-1',
  deviceId: 'dev-1',
  deviceCodeRaw: 'DEV-ACEH-01',
  rfidCardId: 'card-1',
  internshipId: 'int-1',
  attendanceId: 'att-1',
  scannedUid: '04:A1:B2:C3',
  action: IotAttendanceAction.CHECK_IN,
  result: IotAttendanceResult.SUCCESS,
  reasonCode: IotReasonCode.OK_CHECK_IN,
  httpStatus: 200,
  responseTimeMs: 42,
  ipAddress: '192.168.1.50',
  message: 'Selamat datang, Budi Santoso',
  createdAt: '2026-12-25T07:45:00.000Z',
  device: {
    id: 'dev-1',
    deviceCode: 'DEV-ACEH-01',
    name: 'Reader Lobi Utama',
    officeLocation: { id: 'off-1', name: 'Kantor Induk Banda Aceh' },
  },
  rfidCard: {
    id: 'card-1',
    uid: '04:A1:B2:C3',
    label: 'Kartu Magang #01',
    status: RfidCardStatus.ACTIVE,
  },
  internship: {
    id: 'int-1',
    internProfile: {
      id: 'prof-1',
      studentNumber: '2208107010001',
      user: { id: 'usr-int-1', fullName: 'Budi Santoso' },
    },
    officeLocation: { id: 'off-1', name: 'Kantor Induk Banda Aceh' },
  },
};

const NOOP = () => {};

describe('AttendanceMethodBadge & AttendanceMethodPair', () => {
  it('merender badge metode GPS, RFID, Koreksi tanpa kehilangan teks label', () => {
    const htmlGps = renderToStaticMarkup(<AttendanceMethodBadge method="GPS" />);
    const htmlRfid = renderToStaticMarkup(<AttendanceMethodBadge method="RFID" />);
    const htmlCorr = renderToStaticMarkup(<AttendanceMethodBadge method="CORRECTION" />);

    expect(htmlGps).toContain('GPS');
    expect(htmlRfid).toContain('RFID');
    expect(htmlCorr).toContain('Koreksi');
  });

  it('menggabungkan badge identik dan memisahkan kanal masuk/pulang berbeda', () => {
    const sameHtml = renderToStaticMarkup(
      <AttendanceMethodPair checkInMethod="RFID" checkOutMethod="RFID" />,
    );
    expect(sameHtml.match(/RFID/g)?.length).toBe(1);

    const mixedHtml = renderToStaticMarkup(
      <AttendanceMethodPair checkInMethod="RFID" checkOutMethod="GPS" />,
    );
    expect(mixedHtml).toContain('Masuk: RFID');
    expect(mixedHtml).toContain('Pulang: GPS');
  });
});

describe('IotDevicesTab, IotRfidCardsTab & IotLogsTab (States & RBAC)', () => {
  it('menampilkan state loading, error dengan Coba Lagi, empty, dan data perangkat tanpa em dash', () => {
    const baseProps = {
      roleScope: 'hr_admin' as const,
      devices: [],
      offices: [{ id: 'off-1', name: 'Kantor Induk Banda Aceh' }] as any[],
      isPending: false,
      isFetching: false,
      isError: false,
      search: '',
      officeFilter: '',
      statusFilter: '',
      page: 1,
      totalPages: 1,
      totalItems: 0,
      onSearchChange: NOOP,
      onOfficeFilterChange: NOOP,
      onStatusFilterChange: NOOP,
      onPageChange: NOOP,
      onResetFilters: NOOP,
      onRetry: NOOP,
      onOpenCreate: NOOP,
      onOpenClaim: NOOP,
      onOpenEdit: NOOP,
      onToggleMode: NOOP,
      onRotateKey: NOOP,
      onDelete: NOOP,
    };

    const loadingHtml = renderToStaticMarkup(<IotDevicesTab {...baseProps} isPending />);
    expect(loadingHtml).toContain('Memuat daftar perangkat IoT');

    const errorHtml = renderToStaticMarkup(
      <IotDevicesTab {...baseProps} isError errorMessage="Jaringan terputus" />,
    );
    expect(errorHtml).toContain('Coba Lagi');
    expect(errorHtml).toContain('Jaringan terputus');

    const emptyHtml = renderToStaticMarkup(<IotDevicesTab {...baseProps} />);
    expect(emptyHtml).toContain('Tambah Perangkat Manual');
    expect(emptyHtml).not.toContain('—');

    const hrDataHtml = renderToStaticMarkup(
      <IotDevicesTab {...baseProps} devices={[SAMPLE_DEVICE]} totalItems={1} />,
    );
    expect(hrDataHtml).toContain('Reader Lobi Utama');
    expect(hrDataHtml).toContain('Online');
    expect(hrDataHtml).toContain('Tambah Perangkat');

    const rcpDataHtml = renderToStaticMarkup(
      <IotDevicesTab
        {...baseProps}
        roleScope="receptionist"
        devices={[SAMPLE_DEVICE]}
        totalItems={1}
      />,
    );
    expect(rcpDataHtml).toContain('Reader Lobi Utama');
    expect(rcpDataHtml).not.toContain('Tambah Perangkat');
  });

  it('menampilkan daftar kartu RFID dan empty state resepsionis', () => {
    const html = renderToStaticMarkup(
      <IotRfidCardsTab
        roleScope="receptionist"
        cards={[SAMPLE_CARD]}
        offices={[]}
        isPending={false}
        isFetching={false}
        isError={false}
        search=""
        statusFilter=""
        officeFilter=""
        page={1}
        totalPages={1}
        totalItems={1}
        onSearchChange={NOOP}
        onStatusFilterChange={NOOP}
        onOfficeFilterChange={NOOP}
        onPageChange={NOOP}
        onResetFilters={NOOP}
        onRetry={NOOP}
        onOpenRegister={NOOP}
        onOpenEdit={NOOP}
        onOpenRevoke={NOOP}
        onDelete={NOOP}
      />,
    );
    expect(html).toContain('04:A1:B2:C3');
    expect(html).toContain('Budi Santoso');
    expect(html).not.toContain('—');
  });

  it('menampilkan metrik keandalan Tabel 3.8 dan log tap RFID', () => {
    const html = renderToStaticMarkup(
      <IotLogsTab
        logs={[SAMPLE_LOG]}
        summary={SAMPLE_SUMMARY}
        devices={[SAMPLE_DEVICE]}
        isPending={false}
        isFetching={false}
        isError={false}
        search=""
        deviceFilter=""
        actionFilter=""
        resultFilter=""
        startDate=""
        endDate=""
        page={1}
        totalPages={1}
        totalItems={25}
        onSearchChange={NOOP}
        onDeviceFilterChange={NOOP}
        onActionFilterChange={NOOP}
        onResultFilterChange={NOOP}
        onStartDateChange={NOOP}
        onEndDateChange={NOOP}
        onPageChange={NOOP}
        onResetFilters={NOOP}
        onRetry={NOOP}
        onRefresh={NOOP}
      />,
    );

    expect(html).toContain('Total Tap Tercatat');
    expect(html).toContain('96.0%');
    expect(html).toContain('42 ms');
    expect(html).toContain('Selamat datang, Budi Santoso');
    expect(html).not.toContain('—');
  });
});

describe('InternRfidConnectionCard (/intern/id-card)', () => {
  it('merender status Terhubung, Belum Terhubung, dan Kartu Hilang/Dicabut tanpa em dash', () => {
    const boundHtml = renderToStaticMarkup(
      <InternRfidConnectionCard
        officeName="PLN UID Aceh"
        canUseGpsAttendance
        onRefresh={NOOP}
        connection={{
          isBound: true,
          card: {
            id: 'card-1',
            uid: '04A1B2C3',
            label: 'Kartu Magang #01',
            status: 'ACTIVE',
            issuedAt: '2026-12-25T06:00:00.000Z',
            revokedAt: null,
            revokeReason: null,
          },
          readersTotal: 1,
          readersOnline: 1,
          readers: [
            {
              id: 'dev-1',
              name: 'Reader Lobi Utama',
              isOnline: true,
              mode: 'ATTENDANCE',
              lastSeenAt: '2026-12-25T08:00:00.000Z',
            },
          ],
          lastTap: {
            id: 'log-1',
            action: 'CHECK_IN',
            result: 'SUCCESS',
            reasonCode: 'OK_CHECK_IN',
            deviceName: 'Reader Lobi Utama',
            tappedAt: '2026-12-25T01:00:00.000Z',
          },
        }}
      />,
    );
    expect(boundHtml).toContain('Terhubung (Aktif)');
    expect(boundHtml).toContain('04:A1:B2:C3');
    expect(boundHtml).toContain('1/1 Online');
    expect(boundHtml).toContain('Absen Masuk');
    expect(boundHtml).not.toContain('—');

    const unboundHtml = renderToStaticMarkup(
      <InternRfidConnectionCard
        officeName="PLN UID Aceh"
        canUseGpsAttendance
        onRefresh={NOOP}
        connection={{
          isBound: false,
          card: null,
          readersTotal: 0,
          readersOnline: 0,
          readers: [],
          lastTap: null,
        }}
      />,
    );
    expect(unboundHtml).toContain('Belum Terhubung');
    expect(unboundHtml).toContain('Buka Menu Absensi (GPS)');
    expect(unboundHtml).not.toContain('—');

    const lostHtml = renderToStaticMarkup(
      <InternRfidConnectionCard
        officeName="PLN UID Aceh"
        canUseGpsAttendance
        connection={{
          isBound: false,
          card: {
            id: 'card-old',
            uid: '04FFEEDD',
            label: 'Kartu Lama',
            status: 'LOST',
            issuedAt: '2026-12-20T06:00:00.000Z',
            revokedAt: '2026-12-24T06:00:00.000Z',
            revokeReason: 'Kartu hilang di parkir',
          },
          readersTotal: 1,
          readersOnline: 0,
          readers: [
            {
              id: 'dev-1',
              name: 'Reader Lobi Utama',
              isOnline: false,
              mode: 'ATTENDANCE',
              lastSeenAt: null,
            },
          ],
          lastTap: null,
        }}
      />,
    );
    expect(lostHtml).toContain('04:FF:EE:DD');
    expect(lostHtml).toContain('Kartu hilang di parkir');
    expect(lostHtml).toContain('0/1 Online');
    expect(lostHtml).not.toContain('—');
  });
});
