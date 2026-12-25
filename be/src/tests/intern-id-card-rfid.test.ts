import { describe, expect, it } from 'bun:test';
import { runWithPrisma } from '@/../prisma/client';
import idCardService from '@/services/id-card.service';
import type { PrismaClient } from '@prisma/client';

function buildMockPrisma(overrides: {
  internshipStatus: string | null;
  rfidCards?: Array<Record<string, unknown>>;
  iotDevices?: Array<Record<string, unknown>>;
  lastTap?: Record<string, unknown> | null;
  onRfidQuery?: () => void;
}): PrismaClient {
  const internshipObj = overrides.internshipStatus
    ? {
        id: 'intern-1',
        status: overrides.internshipStatus,
        officeLocationId: 'office-1',
        actualStartDate: new Date('2026-12-01T00:00:00.000Z'),
        actualEndDate: new Date('2027-02-28T00:00:00.000Z'),
        department: { id: 'dept-1', code: 'STI', name: 'STI' },
        officeLocation: { id: 'office-1', name: 'PLN UID Aceh', address: null },
        supervisorAssignments: [],
        internProfile: {
          id: 'prof-1',
          studentNumber: '2208107010001',
          institution: { id: 'inst-1', name: 'USK', shortName: 'USK', logo: null },
          major: { id: 'maj-1', name: 'Informatika' },
          user: {
            id: 'user-1',
            fullName: 'Budi Santoso',
            email: 'budi@example.ac.id',
            avatarFile: { id: 'file-1', url: 'https://cdn.test/avatar.webp' },
          },
        },
      }
    : null;

  return {
    user: {
      findUnique: async () => ({
        id: 'user-1',
        fullName: 'Budi Santoso',
        email: 'budi@example.ac.id',
        avatarFile: { id: 'file-1', url: 'https://cdn.test/avatar.webp' },
        internProfile: {
          id: 'prof-1',
          studentNumber: '2208107010001',
          institution: { id: 'inst-1', name: 'USK', shortName: 'USK', logo: null },
          major: { id: 'maj-1', name: 'Informatika' },
          applications: [
            {
              id: 'app-1',
              status: overrides.internshipStatus ? 'APPROVED' : 'UNDER_REVIEW',
              officeLocationId: 'office-1',
              requestedStartDate: new Date('2026-12-01T00:00:00.000Z'),
              requestedEndDate: new Date('2027-02-28T00:00:00.000Z'),
              officeLocation: { id: 'office-1', name: 'PLN UID Aceh' },
            },
          ],
          internships: internshipObj ? [internshipObj] : [],
        },
      }),
    },
    idCardSetting: {
      findUnique: async () => null,
      findFirst: async () => null,
    },
    officeLocation: {
      findUnique: async () => ({
        id: 'office-1',
        name: 'PLN UID Aceh',
        address: null,
      }),
    },
    rfidCard: {
      findMany: async () => {
        overrides.onRfidQuery?.();
        return overrides.rfidCards ?? [];
      },
    },
    iotDevice: {
      findMany: async () => overrides.iotDevices ?? [],
    },
    iotAttendanceLog: {
      findFirst: async () => overrides.lastTap ?? null,
    },
  } as unknown as PrismaClient;
}

describe('IdCardService.getMyIdCard() RFID Connection Status', () => {
  it('mengembalikan rfidConnection null bagi calon peserta (eligible = false)', async () => {
    let queriedRfid = false;
    const mockClient = buildMockPrisma({
      internshipStatus: null,
      onRfidQuery: () => {
        queriedRfid = true;
      },
    });

    const res = await runWithPrisma(
      () => mockClient,
      () => idCardService.getMyIdCard('user-1'),
    );
    expect(res.eligible).toBe(false);
    expect(res.rfidConnection).toBeNull();
    expect(queriedRfid).toBe(false);
  });

  it('mengembalikan status belum terhubung dan daftar reader kantor untuk peserta ACTIVE', async () => {
    const recentBeat = new Date(Date.now() - 30_000);
    const staleBeat = new Date(Date.now() - 10 * 60_000);
    const mockClient = buildMockPrisma({
      internshipStatus: 'ACTIVE',
      rfidCards: [],
      iotDevices: [
        {
          id: 'dev-1',
          name: 'Reader Lobi Utama',
          mode: 'ATTENDANCE',
          provisioningStatus: 'ACTIVE',
          isActive: true,
          lastSeenAt: recentBeat,
        },
        {
          id: 'dev-2',
          name: 'Reader Lantai 2',
          mode: 'ENROLLMENT',
          provisioningStatus: 'ACTIVE',
          isActive: true,
          lastSeenAt: staleBeat,
        },
      ],
      lastTap: null,
    });

    const res = await runWithPrisma(
      () => mockClient,
      () => idCardService.getMyIdCard('user-1'),
    );
    expect(res.eligible).toBe(true);
    expect(res.rfidConnection?.isBound).toBe(false);
    expect(res.rfidConnection?.card).toBeNull();
    expect(res.rfidConnection?.readersTotal).toBe(2);
    expect(res.rfidConnection?.readersOnline).toBe(1);
    expect(res.rfidConnection?.lastTap).toBeNull();
  });

  it('mengembalikan detail kartu ACTIVE beserta tap terakhir peserta', async () => {
    const issuedAt = new Date('2026-12-24T01:00:00.000Z');
    const tappedAt = new Date('2026-12-25T00:55:00.000Z');
    const mockClient = buildMockPrisma({
      internshipStatus: 'ACTIVE',
      rfidCards: [
        {
          id: 'card-active',
          uid: '04A1B2C3',
          label: 'Kartu Lobi #01',
          status: 'ACTIVE',
          issuedAt,
          revokedAt: null,
          revokeReason: null,
        },
      ],
      lastTap: {
        id: 'log-99',
        action: 'CHECK_IN',
        result: 'SUCCESS',
        reasonCode: 'OK_CHECK_IN',
        createdAt: tappedAt,
        device: { name: 'Reader Lobi Utama' },
      },
    });

    const res = await runWithPrisma(
      () => mockClient,
      () => idCardService.getMyIdCard('user-1'),
    );
    expect(res.rfidConnection?.isBound).toBe(true);
    expect(res.rfidConnection?.card?.uid).toBe('04A1B2C3');
    expect(res.rfidConnection?.card?.status).toBe('ACTIVE');
    expect(res.rfidConnection?.lastTap).toEqual({
      id: 'log-99',
      action: 'CHECK_IN',
      result: 'SUCCESS',
      reasonCode: 'OK_CHECK_IN',
      deviceName: 'Reader Lobi Utama',
      tappedAt,
    });
  });

  it('menampilkan status & alasan ketika kartu peserta berstatus LOST/REVOKED', async () => {
    const mockClient = buildMockPrisma({
      internshipStatus: 'ACTIVE',
      rfidCards: [
        {
          id: 'card-lost',
          uid: '04FFEEDD',
          label: 'Kartu Lama',
          status: 'LOST',
          issuedAt: new Date('2026-12-20T01:00:00.000Z'),
          revokedAt: new Date('2026-12-24T04:00:00.000Z'),
          revokeReason: 'Kartu dilaporkan tertinggal di luar kantor',
        },
      ],
    });

    const res = await runWithPrisma(
      () => mockClient,
      () => idCardService.getMyIdCard('user-1'),
    );
    expect(res.rfidConnection?.isBound).toBe(false);
    expect(res.rfidConnection?.card?.status).toBe('LOST');
    expect(res.rfidConnection?.card?.revokeReason).toBe(
      'Kartu dilaporkan tertinggal di luar kantor',
    );
  });
});
