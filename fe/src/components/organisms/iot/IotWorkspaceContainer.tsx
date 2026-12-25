'use client';

import { Button } from '@/components/atoms/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/atoms/tabs';
import { IotApiKeyDialog } from '@/components/organisms/iot/IotApiKeyDialog';
import { IotClaimDeviceDialog } from '@/components/organisms/iot/IotClaimDeviceDialog';
import { IotCreateEditDeviceDialog } from '@/components/organisms/iot/IotCreateEditDeviceDialog';
import { IotDevicesTab } from '@/components/organisms/iot/IotDevicesTab';
import { IotLogsTab } from '@/components/organisms/iot/IotLogsTab';
import { IotRegisterCardDialog } from '@/components/organisms/iot/IotRegisterCardDialog';
import { IotRevokeCardDialog } from '@/components/organisms/iot/IotRevokeCardDialog';
import { IotRfidCardsTab } from '@/components/organisms/iot/IotRfidCardsTab';
import { useAppNameSpace } from '@/hooks/useAppNameSpace';
import { useDebounce } from '@/hooks/useDebounce';
import { useApi } from '@/hooks/useService/useApi';
import {
  type ClaimIotDeviceBody,
  type CreateIotDeviceBody,
  type CreateRfidCardBody,
  type IotDeviceDto,
  IotDeviceMode,
  IotProvisioningStatus,
  type IotReliabilitySummary,
  type RevokeRfidCardBody,
  type RfidCardDto,
  type UpdateIotDeviceBody,
  type UpdateRfidCardBody,
} from '@/types/api/iot.types';
import { AlertCircle, Cpu, CreditCard, Radio, ScrollText } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';

export interface IotWorkspaceContainerProps {
  roleScope: 'hr_admin' | 'receptionist';
}

interface PaginationMeta {
  page?: number;
  limit?: number;
  total?: number;
  totalPages?: number;
  summary?: IotReliabilitySummary;
}

/**
 * Container bersama halaman Manajemen IoT RFID untuk HR Admin (/hr_admin/iot)
 * dan Resepsionis unit kantor (/receptionist/iot).
 */
export function IotWorkspaceContainer({ roleScope }: IotWorkspaceContainerProps) {
  const api = useApi();
  const ns = useAppNameSpace();
  const isHrAdmin = roleScope === 'hr_admin';

  const me = api.auth.query.me();
  const userRole = me.data?.role?.toLowerCase();
  const isAuthorized = isHrAdmin
    ? userRole === 'hr_admin'
    : userRole === 'receptionist' || userRole === 'hr_admin';

  const officesQuery = api.office.query.list({ limit: 100 });
  const offices = officesQuery.data ?? [];
  const lockedOfficeId = !isHrAdmin ? me.data?.officeId || offices[0]?.id || '' : '';
  const lockedOfficeName =
    me.data?.officeLocation?.name ||
    offices.find((o) => o.id === lockedOfficeId)?.name ||
    'Unit Kantor Penempatan';

  const scopeReady = Boolean(me.data) && isAuthorized && (isHrAdmin || Boolean(lockedOfficeId));

  const [activeTab, setActiveTab] = useState<'devices' | 'cards' | 'logs'>(
    isHrAdmin ? 'devices' : 'cards',
  );

  // Filter Devices
  const [deviceSearch, setDeviceSearch] = useState('');
  const debouncedDeviceSearch = useDebounce(deviceSearch, 350);
  const [deviceOfficeFilter, setDeviceOfficeFilter] = useState('');
  const [deviceStatusFilter, setDeviceStatusFilter] = useState('');
  const [devicePage, setDevicePage] = useState(1);

  // Filter Cards
  const [cardSearch, setCardSearch] = useState('');
  const debouncedCardSearch = useDebounce(cardSearch, 350);
  const [cardStatusFilter, setCardStatusFilter] = useState('');
  const [cardOfficeFilter, setCardOfficeFilter] = useState('');
  const [cardPage, setCardPage] = useState(1);

  // Filter Logs
  const [logSearch, setLogSearch] = useState('');
  const debouncedLogSearch = useDebounce(logSearch, 350);
  const [logDeviceFilter, setLogDeviceFilter] = useState('');
  const [logActionFilter, setLogActionFilter] = useState('');
  const [logResultFilter, setLogResultFilter] = useState('');
  const [logStartDate, setLogStartDate] = useState('');
  const [logEndDate, setLogEndDate] = useState('');
  const [logPage, setLogPage] = useState(1);

  const effectiveDeviceOffice = isHrAdmin ? deviceOfficeFilter : lockedOfficeId;
  const effectiveCardOffice = isHrAdmin ? cardOfficeFilter : lockedOfficeId;

  // Queries utama
  const devicesQuery = api.iot.query.devices(
    {
      page: devicePage,
      limit: 15,
      ...(debouncedDeviceSearch ? { search: debouncedDeviceSearch } : {}),
      ...(effectiveDeviceOffice ? { officeLocationId: effectiveDeviceOffice } : {}),
      ...(deviceStatusFilter ? { provisioningStatus: deviceStatusFilter } : {}),
    },
    { enabled: scopeReady },
  );

  // Katalog perangkat unit (untuk dropdown Quick-Scan, Claim PENDING, dan filter Log)
  const deviceCatalogQuery = api.iot.query.devices(
    {
      limit: 100,
      ...(lockedOfficeId ? { officeLocationId: lockedOfficeId } : {}),
    },
    { enabled: scopeReady },
  );

  const cardsQuery = api.iot.query.cards(
    {
      page: cardPage,
      limit: 15,
      ...(debouncedCardSearch ? { search: debouncedCardSearch } : {}),
      ...(cardStatusFilter ? { status: cardStatusFilter } : {}),
      ...(effectiveCardOffice ? { officeLocationId: effectiveCardOffice } : {}),
    },
    { enabled: scopeReady },
  );

  const logsQuery = api.iot.query.logs(
    {
      page: logPage,
      limit: 15,
      ...(debouncedLogSearch ? { search: debouncedLogSearch } : {}),
      ...(logDeviceFilter ? { deviceId: logDeviceFilter } : {}),
      ...(logActionFilter ? { action: logActionFilter } : {}),
      ...(logResultFilter ? { result: logResultFilter } : {}),
      ...(logStartDate ? { startDate: logStartDate } : {}),
      ...(logEndDate ? { endDate: logEndDate } : {}),
      ...(lockedOfficeId ? { officeLocationId: lockedOfficeId } : {}),
    },
    { enabled: scopeReady },
  );

  const activeInternshipsQuery = api.internship.query.list(
    {
      status: 'ACTIVE',
      ...(lockedOfficeId ? { officeLocationId: lockedOfficeId } : {}),
      limit: 100,
    },
    { enabled: scopeReady },
  );

  // Mutations
  const createDevice = api.iot.mutate.createDevice();
  const claimDevice = api.iot.mutate.claimDevice();
  const updateDevice = api.iot.mutate.updateDevice();
  const toggleDeviceMode = api.iot.mutate.toggleDeviceMode();
  const rotateDeviceKey = api.iot.mutate.rotateDeviceKey();
  const deleteDevice = api.iot.mutate.deleteDevice();
  const createCard = api.iot.mutate.createCard();
  const updateCard = api.iot.mutate.updateCard();
  const revokeCard = api.iot.mutate.revokeCard();
  const deleteCard = api.iot.mutate.deleteCard();

  // Modal states
  const [deviceModalOpen, setDeviceModalOpen] = useState(false);
  const [editingDevice, setEditingDevice] = useState<IotDeviceDto | null>(null);
  const [claimModalOpen, setClaimModalOpen] = useState(false);
  const [claimingDevice, setClaimingDevice] = useState<IotDeviceDto | null>(null);
  const [apiKeyDialog, setApiKeyDialog] = useState<{
    open: boolean;
    mode: 'create' | 'rotate';
    deviceName: string;
    deviceCode: string | null;
    apiKey: string | null;
  }>({
    open: false,
    mode: 'create',
    deviceName: '',
    deviceCode: null,
    apiKey: null,
  });

  const [cardModalOpen, setCardModalOpen] = useState(false);
  const [editingCard, setEditingCard] = useState<RfidCardDto | null>(null);
  const [revokeModalOpen, setRevokeModalOpen] = useState(false);
  const [revokingCard, setRevokingCard] = useState<RfidCardDto | null>(null);

  // Data derived
  const devices = devicesQuery.data?.data ?? [];
  const devicesMeta = (devicesQuery.data?.meta ?? {}) as PaginationMeta;
  const catalogDevices = deviceCatalogQuery.data?.data ?? devices;
  const pendingDevices = useMemo(
    () => catalogDevices.filter((d) => d.provisioningStatus === IotProvisioningStatus.PENDING),
    [catalogDevices],
  );

  const cards = cardsQuery.data?.data ?? [];
  const cardsMeta = (cardsQuery.data?.meta ?? {}) as PaginationMeta;

  const logs = logsQuery.data?.data ?? [];
  const logsMeta = (logsQuery.data?.meta ?? {}) as PaginationMeta;

  const activeInternships = useMemo(() => {
    const raw = activeInternshipsQuery.data?.data ?? [];
    if (isHrAdmin && effectiveCardOffice) {
      return raw.filter((item) => item.officeLocationId === effectiveCardOffice);
    }
    return raw;
  }, [activeInternshipsQuery.data, effectiveCardOffice, isHrAdmin]);

  // Handlers Device
  const handleCreateDevice = async (body: CreateIotDeviceBody) => {
    const res = await createDevice.mutateAsync(body);
    setDeviceModalOpen(false);
    if (res.data) {
      setApiKeyDialog({
        open: true,
        mode: 'create',
        deviceName: res.data.device.name,
        deviceCode: res.data.device.deviceCode,
        apiKey: res.data.apiKey,
      });
    }
  };

  const handleUpdateDevice = async (deviceId: string, body: UpdateIotDeviceBody) => {
    await updateDevice.mutateAsync({ params: { deviceId }, body });
    setDeviceModalOpen(false);
    setEditingDevice(null);
  };

  const handleClaimDevice = async (deviceId: string, body: ClaimIotDeviceBody) => {
    const res = await claimDevice.mutateAsync({ params: { deviceId }, body });
    return res.data;
  };

  const handleToggleMode = async (device: IotDeviceDto) => {
    const nextMode =
      device.mode === IotDeviceMode.ENROLLMENT
        ? IotDeviceMode.ATTENDANCE
        : IotDeviceMode.ENROLLMENT;
    await toggleDeviceMode.mutateAsync({
      params: { deviceId: device.id },
      body: { mode: nextMode },
    });
  };

  const handleRotateKey = async (device: IotDeviceDto) => {
    const confirmed = await ns.alert.confirm({
      title: 'Rotasi X-API-Key Perangkat?',
      deskripsi: `Kunci lama milik "${device.name}" akan langsung dicabut. Pastikan Anda segera memperbarui API Key baru ke perangkat ESP32-S3.`,
      confirmButtonText: 'Ya, Rotasi Kunci',
      icon: 'warning',
    });
    if (!confirmed) return;

    const res = await rotateDeviceKey.mutateAsync({ deviceId: device.id });
    if (res.data) {
      setApiKeyDialog({
        open: true,
        mode: 'rotate',
        deviceName: res.data.device.name,
        deviceCode: res.data.device.deviceCode,
        apiKey: res.data.apiKey,
      });
    }
  };

  const handleDeleteDevice = async (device: IotDeviceDto) => {
    const confirmed = await ns.alert.confirm({
      title: 'Hapus Perangkat IoT?',
      deskripsi: `Perangkat "${device.name}" (${device.deviceCode || device.chipId || '-'}) akan dihapus dari sistem.`,
      confirmButtonText: 'Ya, Hapus Perangkat',
      icon: 'warning',
    });
    if (!confirmed) return;

    await deleteDevice.mutateAsync({ deviceId: device.id });
  };

  // Handlers Kartu RFID
  const handleCreateCard = async (body: CreateRfidCardBody) => {
    await createCard.mutateAsync(body);
  };

  const handleUpdateCard = async (cardId: string, body: UpdateRfidCardBody) => {
    await updateCard.mutateAsync({ params: { cardId }, body });
    setEditingCard(null);
  };

  const handleRevokeCard = async (cardId: string, body: RevokeRfidCardBody) => {
    await revokeCard.mutateAsync({ params: { cardId }, body });
    setRevokeModalOpen(false);
    setRevokingCard(null);
  };

  const handleDeleteCard = async (card: RfidCardDto) => {
    const confirmed = await ns.alert.confirm({
      title: 'Hapus Data Kartu RFID?',
      deskripsi: `Kartu dengan UID ${card.uid} akan dihapus permanen. Untuk kartu hilang atau riwayat blokir, disarankan memakai aksi Cabut/Blokir.`,
      confirmButtonText: 'Ya, Hapus Kartu',
      icon: 'warning',
    });
    if (!confirmed) return;

    await deleteCard.mutateAsync({ cardId: card.id });
  };

  if (!me.isPending && me.data && !isAuthorized) {
    return (
      <section className="flex flex-col gap-4 rounded-xl border border-destructive/30 bg-destructive/5 p-6">
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden="true" />
          <div className="flex flex-col gap-1">
            <h1 className="text-lg font-semibold text-foreground">Akses Halaman Tidak Tersedia</h1>
            <p className="text-sm text-muted-foreground">
              Akun Anda tidak memiliki otorisasi untuk membuka halaman manajemen IoT ini.
            </p>
          </div>
        </div>
        <div>
          <Button asChild variant="outline" className="min-h-10 pointer-coarse:min-h-11">
            <Link href="/dashboard">Kembali ke Beranda</Link>
          </Button>
        </div>
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-4 sm:gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="flex items-start gap-2 text-xl font-bold text-foreground sm:items-center sm:text-2xl">
          <Radio
            className="mt-0.5 size-5 shrink-0 text-primary sm:mt-0 sm:size-6"
            aria-hidden="true"
          />
          <span>
            {isHrAdmin
              ? 'Pusat Perangkat IoT & Kartu RFID'
              : `Manajemen Kartu & Alat RFID (${lockedOfficeName})`}
          </span>
        </h1>
        <p className="text-xs text-muted-foreground sm:text-sm">
          {isHrAdmin
            ? 'Kelola perangkat pembaca RFID per kantor PLN, klaim alat baru, pindai & tautkan kartu peserta magang, serta pantau keandalan presensi.'
            : 'Daftarkan dan tautkan kartu RFID peserta magang di unit kantor Anda melalui Quick-Scan maupun input manual, serta pantau aktivitas tap lobi.'}
        </p>
      </header>

      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as 'devices' | 'cards' | 'logs')}
      >
        <TabsList aria-label="Menu bagian manajemen IoT RFID">
          <TabsTrigger value="devices" className="gap-1.5">
            <Cpu className="size-3.5" aria-hidden="true" />
            <span>{isHrAdmin ? 'Perangkat IoT' : 'Alat RFID Unit'}</span>
          </TabsTrigger>
          <TabsTrigger value="cards" className="gap-1.5">
            <CreditCard className="size-3.5" aria-hidden="true" />
            <span>Kartu RFID &amp; Quick-Scan</span>
          </TabsTrigger>
          <TabsTrigger value="logs" className="gap-1.5">
            <ScrollText className="size-3.5" aria-hidden="true" />
            <span>Log &amp; Keandalan</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="devices">
          <IotDevicesTab
            roleScope={roleScope}
            devices={devices}
            offices={offices}
            isPending={devicesQuery.isPending || me.isPending}
            isFetching={devicesQuery.isFetching || deviceSearch !== debouncedDeviceSearch}
            isError={devicesQuery.isError}
            errorMessage={devicesQuery.error?.message}
            search={deviceSearch}
            officeFilter={deviceOfficeFilter}
            statusFilter={deviceStatusFilter}
            page={devicesMeta.page ?? devicePage}
            totalPages={devicesMeta.totalPages ?? 1}
            totalItems={devicesMeta.total ?? devices.length}
            onSearchChange={(val) => {
              setDeviceSearch(val);
              setDevicePage(1);
            }}
            onOfficeFilterChange={(val) => {
              setDeviceOfficeFilter(val);
              setDevicePage(1);
            }}
            onStatusFilterChange={(val) => {
              setDeviceStatusFilter(val);
              setDevicePage(1);
            }}
            onPageChange={setDevicePage}
            onResetFilters={() => {
              setDeviceSearch('');
              setDeviceOfficeFilter('');
              setDeviceStatusFilter('');
              setDevicePage(1);
            }}
            onRetry={() => void devicesQuery.refetch()}
            onOpenCreate={() => {
              setEditingDevice(null);
              setDeviceModalOpen(true);
            }}
            onOpenClaim={(target) => {
              setClaimingDevice(target ?? null);
              setClaimModalOpen(true);
            }}
            onOpenEdit={(target) => {
              setEditingDevice(target);
              setDeviceModalOpen(true);
            }}
            onToggleMode={(target) => void handleToggleMode(target)}
            onRotateKey={(target) => void handleRotateKey(target)}
            onDelete={(target) => void handleDeleteDevice(target)}
          />
        </TabsContent>

        <TabsContent value="cards">
          <IotRfidCardsTab
            roleScope={roleScope}
            cards={cards}
            offices={offices}
            isPending={cardsQuery.isPending || me.isPending}
            isFetching={cardsQuery.isFetching || cardSearch !== debouncedCardSearch}
            isError={cardsQuery.isError}
            errorMessage={cardsQuery.error?.message}
            search={cardSearch}
            statusFilter={cardStatusFilter}
            officeFilter={cardOfficeFilter}
            page={cardsMeta.page ?? cardPage}
            totalPages={cardsMeta.totalPages ?? 1}
            totalItems={cardsMeta.total ?? cards.length}
            onSearchChange={(val) => {
              setCardSearch(val);
              setCardPage(1);
            }}
            onStatusFilterChange={(val) => {
              setCardStatusFilter(val);
              setCardPage(1);
            }}
            onOfficeFilterChange={(val) => {
              setCardOfficeFilter(val);
              setCardPage(1);
            }}
            onPageChange={setCardPage}
            onResetFilters={() => {
              setCardSearch('');
              setCardStatusFilter('');
              setCardOfficeFilter('');
              setCardPage(1);
            }}
            onRetry={() => void cardsQuery.refetch()}
            onOpenRegister={() => {
              setEditingCard(null);
              setCardModalOpen(true);
            }}
            onOpenEdit={(target) => {
              setEditingCard(target);
              setCardModalOpen(true);
            }}
            onOpenRevoke={(target) => {
              setRevokingCard(target);
              setRevokeModalOpen(true);
            }}
            onDelete={(target) => void handleDeleteCard(target)}
          />
        </TabsContent>

        <TabsContent value="logs">
          <IotLogsTab
            logs={logs}
            summary={logsMeta.summary ?? null}
            devices={catalogDevices}
            isPending={logsQuery.isPending || me.isPending}
            isFetching={logsQuery.isFetching || logSearch !== debouncedLogSearch}
            isError={logsQuery.isError}
            errorMessage={logsQuery.error?.message}
            search={logSearch}
            deviceFilter={logDeviceFilter}
            actionFilter={logActionFilter}
            resultFilter={logResultFilter}
            startDate={logStartDate}
            endDate={logEndDate}
            page={logsMeta.page ?? logPage}
            totalPages={logsMeta.totalPages ?? 1}
            totalItems={logsMeta.total ?? logs.length}
            onSearchChange={(val) => {
              setLogSearch(val);
              setLogPage(1);
            }}
            onDeviceFilterChange={(val) => {
              setLogDeviceFilter(val);
              setLogPage(1);
            }}
            onActionFilterChange={(val) => {
              setLogActionFilter(val);
              setLogPage(1);
            }}
            onResultFilterChange={(val) => {
              setLogResultFilter(val);
              setLogPage(1);
            }}
            onStartDateChange={(val) => {
              setLogStartDate(val);
              setLogPage(1);
            }}
            onEndDateChange={(val) => {
              setLogEndDate(val);
              setLogPage(1);
            }}
            onPageChange={setLogPage}
            onResetFilters={() => {
              setLogSearch('');
              setLogDeviceFilter('');
              setLogActionFilter('');
              setLogResultFilter('');
              setLogStartDate('');
              setLogEndDate('');
              setLogPage(1);
            }}
            onRetry={() => void logsQuery.refetch()}
            onRefresh={() => void logsQuery.refetch()}
          />
        </TabsContent>
      </Tabs>

      {/* Dialog HR Admin */}
      {isHrAdmin ? (
        <>
          <IotCreateEditDeviceDialog
            open={deviceModalOpen}
            onOpenChange={(open) => {
              setDeviceModalOpen(open);
              if (!open) setEditingDevice(null);
            }}
            device={editingDevice}
            offices={offices}
            isSubmitting={createDevice.isPending || updateDevice.isPending}
            onCreate={handleCreateDevice}
            onUpdate={handleUpdateDevice}
          />

          <IotClaimDeviceDialog
            open={claimModalOpen}
            onOpenChange={(open) => {
              setClaimModalOpen(open);
              if (!open) setClaimingDevice(null);
            }}
            device={claimingDevice}
            pendingDevices={pendingDevices}
            offices={offices}
            isSubmitting={claimDevice.isPending}
            onSubmit={handleClaimDevice}
          />

          <IotApiKeyDialog
            open={apiKeyDialog.open}
            onOpenChange={(open) => setApiKeyDialog((prev) => ({ ...prev, open }))}
            mode={apiKeyDialog.mode}
            deviceName={apiKeyDialog.deviceName}
            deviceCode={apiKeyDialog.deviceCode}
            apiKey={apiKeyDialog.apiKey}
          />
        </>
      ) : null}

      {/* Dialog Kartu RFID (HR Admin & Resepsionis) */}
      <IotRegisterCardDialog
        open={cardModalOpen}
        onOpenChange={(open) => {
          setCardModalOpen(open);
          if (!open) setEditingCard(null);
        }}
        card={editingCard}
        devices={catalogDevices}
        internships={activeInternships}
        isSubmitting={createCard.isPending || updateCard.isPending}
        onCreate={handleCreateCard}
        onUpdate={handleUpdateCard}
      />

      <IotRevokeCardDialog
        open={revokeModalOpen}
        onOpenChange={(open) => {
          setRevokeModalOpen(open);
          if (!open) setRevokingCard(null);
        }}
        card={revokingCard}
        isSubmitting={revokeCard.isPending}
        onSubmit={handleRevokeCard}
      />
    </section>
  );
}
