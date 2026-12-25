import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test';
import { randomUUID } from 'node:crypto';
import { runWithPrisma } from '@/../prisma/client';
import app from '@/app';
import { invalidateAuthUserCache } from '@/middlewares/auth';
import { clearRateLimitBuckets } from '@/middlewares/rateLimit';
import attendanceService from '@/services/attendance.service';
import calendarService from '@/services/calendar.service';
import iotAttendanceService from '@/services/iot-attendance.service';
import { IotAudioTrack, IotReasonCode } from '@/types/iot.types';
import { signAccessToken } from '@/utils/auth.util';
import { generateIotApiKey } from '@/utils/iot.util';
import type { PrismaClient } from '@prisma/client';

const OFFICE_A_ID = '11111111-1111-4111-8111-111111111111';
const OFFICE_B_ID = '22222222-2222-4222-8222-222222222222';
const DEPT_TI_ID = '33333333-3333-4333-8333-333333333333';

const HR_USER_ID = 'aaaa1111-1111-4111-8111-111111111111';
const RECEPT_A_USER_ID = 'aaaa2222-2222-4222-8222-222222222222';
const SUPERVISOR_A_USER_ID = 'aaaa3333-3333-4333-8333-333333333333';
const INTERN_USER_ID = 'aaaa4444-4444-4444-8444-444444444444';

const INTERN_A_PROFILE_ID = 'bbbb1111-1111-4111-8111-111111111111';
const INTERN_B_PROFILE_ID = 'bbbb2222-2222-4222-8222-222222222222';
const INTERN_C_PROFILE_ID = 'bbbb3333-3333-4333-8333-333333333333';
const INTERN_D_PROFILE_ID = 'bbbb4444-4444-4444-8444-444444444444';
const INTERN_E_PROFILE_ID = 'bbbb5555-5555-4555-8555-555555555555';

const INTERNSHIP_A_ID = 'cccc1111-1111-4111-8111-111111111111';
const INTERNSHIP_B_ID = 'cccc2222-2222-4222-8222-222222222222';
const INTERNSHIP_C_ID = 'cccc3333-3333-4333-8333-333333333333';
const INTERNSHIP_D_ID = 'cccc4444-4444-4444-8444-444444444444';
const INTERNSHIP_E_ID = 'cccc5555-5555-4555-8555-555555555555';

const INTERNAL_SECRET = process.env.INTERNAL_API_SECRET || 'test-internal-secret';

interface MockDbState {
  offices: Map<string, any>;
  users: Map<string, any>;
  internProfiles: Map<string, any>;
  internships: Map<string, any>;
  attendanceSettings: Map<string, any>;
  iotDevices: Map<string, any>;
  rfidCards: Map<string, any>;
  attendances: Map<string, any>;
  attendanceViolations: any[];
  iotAttendanceLogs: any[];
  auditLogs: any[];
  advisoryLockCalls: number;
}

function createInitialDbState(): {
  db: MockDbState;
  deviceAKey: string;
  deviceAId: string;
  deviceBId: string;
} {
  const offices = new Map<string, any>([
    [OFFICE_A_ID, { id: OFFICE_A_ID, name: 'PLN UID Aceh' }],
    [OFFICE_B_ID, { id: OFFICE_B_ID, name: 'PLN UP3 Banda Aceh' }],
  ]);

  const users = new Map<string, any>([
    [
      HR_USER_ID,
      {
        id: HR_USER_ID,
        email: 'hr@pln.co.id',
        fullName: 'HR Admin Aceh',
        emailVerified: true,
        isActive: true,
        deletedAt: null,
        archivedAt: null,
        officeId: OFFICE_A_ID,
        departmentId: null,
        avatarFile: null,
        officeLocation: offices.get(OFFICE_A_ID),
        department: null,
        userRoles: [{ role: { code: 'hr_admin' } }],
      },
    ],
    [
      RECEPT_A_USER_ID,
      {
        id: RECEPT_A_USER_ID,
        email: 'resepsionis.uid@pln.co.id',
        fullName: 'Resepsionis UID Aceh',
        emailVerified: true,
        isActive: true,
        deletedAt: null,
        archivedAt: null,
        officeId: OFFICE_A_ID,
        departmentId: null,
        avatarFile: null,
        officeLocation: offices.get(OFFICE_A_ID),
        department: null,
        userRoles: [{ role: { code: 'receptionist' } }],
      },
    ],
    [
      SUPERVISOR_A_USER_ID,
      {
        id: SUPERVISOR_A_USER_ID,
        email: 'mentor@pln.co.id',
        fullName: 'Mentor TI PLN',
        emailVerified: true,
        isActive: true,
        deletedAt: null,
        archivedAt: null,
        officeId: OFFICE_A_ID,
        departmentId: DEPT_TI_ID,
        avatarFile: null,
        officeLocation: offices.get(OFFICE_A_ID),
        department: { id: DEPT_TI_ID, name: 'Teknologi Informasi' },
        userRoles: [{ role: { code: 'supervisor' } }],
      },
    ],
    [
      INTERN_USER_ID,
      {
        id: INTERN_USER_ID,
        email: 'intern@usk.ac.id',
        fullName: 'Mulia Andiki Pratama',
        emailVerified: true,
        isActive: true,
        deletedAt: null,
        archivedAt: null,
        officeId: null,
        departmentId: null,
        avatarFile: null,
        officeLocation: null,
        department: null,
        userRoles: [{ role: { code: 'intern' } }],
      },
    ],
  ]);

  const internships = new Map<string, any>([
    [
      INTERNSHIP_A_ID,
      {
        id: INTERNSHIP_A_ID,
        internProfileId: INTERN_A_PROFILE_ID,
        officeLocationId: OFFICE_A_ID,
        departmentId: DEPT_TI_ID,
        status: 'ACTIVE',
        onboardingCompleted: true,
        createdAt: new Date('2026-12-01T00:00:00Z'),
        officeLocation: offices.get(OFFICE_A_ID),
        department: { id: DEPT_TI_ID, name: 'Teknologi Informasi' },
        supervisorAssignments: [{ supervisorId: SUPERVISOR_A_USER_ID, isActive: true }],
      },
    ],
    [
      INTERNSHIP_B_ID,
      {
        id: INTERNSHIP_B_ID,
        internProfileId: INTERN_B_PROFILE_ID,
        officeLocationId: OFFICE_B_ID,
        departmentId: DEPT_TI_ID,
        status: 'ACTIVE',
        onboardingCompleted: true,
        createdAt: new Date('2026-12-01T00:00:00Z'),
        officeLocation: offices.get(OFFICE_B_ID),
        department: { id: DEPT_TI_ID, name: 'Teknologi Informasi' },
        supervisorAssignments: [],
      },
    ],
    [
      INTERNSHIP_C_ID,
      {
        id: INTERNSHIP_C_ID,
        internProfileId: INTERN_C_PROFILE_ID,
        officeLocationId: OFFICE_A_ID,
        departmentId: DEPT_TI_ID,
        status: 'COMPLETED',
        onboardingCompleted: true,
        createdAt: new Date('2026-10-01T00:00:00Z'),
        officeLocation: offices.get(OFFICE_A_ID),
        department: { id: DEPT_TI_ID, name: 'Teknologi Informasi' },
        supervisorAssignments: [],
      },
    ],
    [
      INTERNSHIP_D_ID,
      {
        id: INTERNSHIP_D_ID,
        internProfileId: INTERN_D_PROFILE_ID,
        officeLocationId: OFFICE_A_ID,
        departmentId: DEPT_TI_ID,
        status: 'ACTIVE',
        onboardingCompleted: false,
        createdAt: new Date('2026-12-01T00:00:00Z'),
        officeLocation: offices.get(OFFICE_A_ID),
        department: { id: DEPT_TI_ID, name: 'Teknologi Informasi' },
        supervisorAssignments: [],
      },
    ],
    [
      INTERNSHIP_E_ID,
      {
        id: INTERNSHIP_E_ID,
        internProfileId: INTERN_E_PROFILE_ID,
        officeLocationId: OFFICE_A_ID,
        departmentId: DEPT_TI_ID,
        status: 'ACTIVE',
        onboardingCompleted: true,
        createdAt: new Date('2026-12-01T00:00:00Z'),
        officeLocation: offices.get(OFFICE_A_ID),
        department: { id: DEPT_TI_ID, name: 'Teknologi Informasi' },
        supervisorAssignments: [{ supervisorId: SUPERVISOR_A_USER_ID, isActive: true }],
      },
    ],
  ]);

  const internProfiles = new Map<string, any>([
    [
      INTERN_A_PROFILE_ID,
      {
        id: INTERN_A_PROFILE_ID,
        userId: INTERN_USER_ID,
        studentNumber: '2208107010042',
        deletedAt: null,
        user: { id: INTERN_USER_ID, fullName: 'Mulia Andiki Pratama', email: 'intern@usk.ac.id' },
      },
    ],
    [
      INTERN_B_PROFILE_ID,
      {
        id: INTERN_B_PROFILE_ID,
        userId: 'aaaa5555-5555-4555-8555-555555555555',
        studentNumber: '2208107010099',
        deletedAt: null,
        user: {
          id: 'aaaa5555-5555-4555-8555-555555555555',
          fullName: 'Peserta Kantor UP3',
          email: 'up3@usk.ac.id',
        },
      },
    ],
    [
      INTERN_C_PROFILE_ID,
      {
        id: INTERN_C_PROFILE_ID,
        userId: 'aaaa6666-6666-4666-8666-666666666666',
        studentNumber: '2208107010011',
        deletedAt: null,
        user: {
          id: 'aaaa6666-6666-4666-8666-666666666666',
          fullName: 'Alumni Magang',
          email: 'alumni@usk.ac.id',
        },
      },
    ],
    [
      INTERN_D_PROFILE_ID,
      {
        id: INTERN_D_PROFILE_ID,
        userId: 'aaaa7777-7777-4777-8777-777777777777',
        studentNumber: '2208107010012',
        deletedAt: null,
        user: {
          id: 'aaaa7777-7777-4777-8777-777777777777',
          fullName: 'Peserta Belum Onboarding',
          email: 'onboard@usk.ac.id',
        },
      },
    ],
    [
      INTERN_E_PROFILE_ID,
      {
        id: INTERN_E_PROFILE_ID,
        userId: 'aaaa8888-8888-4888-8888-888888888888',
        studentNumber: '2208107010013',
        deletedAt: null,
        user: {
          id: 'aaaa8888-8888-4888-8888-888888888888',
          fullName: 'Alya Israj Fatin',
          email: 'alya@usk.ac.id',
        },
      },
    ],
  ]);

  const deviceAKeyObj = generateIotApiKey();
  const deviceBKeyObj = generateIotApiKey();
  const deviceAId = 'dddd1111-1111-4111-8111-111111111111';
  const deviceBId = 'dddd2222-2222-4222-8222-222222222222';

  const iotDevices = new Map<string, any>([
    [
      deviceAId,
      {
        id: deviceAId,
        deviceCode: 'IOT-UID-001',
        chipId: 'ESP32S3-AABBCC01',
        claimCode: null,
        provisioningStatus: 'ACTIVE',
        mode: 'ATTENDANCE',
        name: 'Lobi Utama PLN UID Aceh',
        officeLocationId: OFFICE_A_ID,
        apiKeyHash: deviceAKeyObj.hash,
        apiKeyPrefix: deviceAKeyObj.prefix,
        pendingApiKeyToken: null,
        pendingApiKeyExpiresAt: null,
        isActive: true,
        firmwareVersion: '1.0.0',
        ipAddress: '10.10.1.50',
        lastSeenAt: new Date(),
        registeredById: HR_USER_ID,
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      },
    ],
    [
      deviceBId,
      {
        id: deviceBId,
        deviceCode: 'IOT-UP3-001',
        chipId: 'ESP32S3-AABBCC02',
        claimCode: null,
        provisioningStatus: 'ACTIVE',
        mode: 'ATTENDANCE',
        name: 'Lobi PLN UP3 Banda Aceh',
        officeLocationId: OFFICE_B_ID,
        apiKeyHash: deviceBKeyObj.hash,
        apiKeyPrefix: deviceBKeyObj.prefix,
        pendingApiKeyToken: null,
        pendingApiKeyExpiresAt: null,
        isActive: true,
        firmwareVersion: '1.0.0',
        ipAddress: '10.10.2.50',
        lastSeenAt: new Date(),
        registeredById: HR_USER_ID,
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      },
    ],
  ]);

  const rfidCards = new Map<string, any>([
    [
      'eeee1111-1111-4111-8111-111111111111',
      {
        id: 'eeee1111-1111-4111-8111-111111111111',
        uid: 'A1B2C3D4',
        internProfileId: INTERN_A_PROFILE_ID,
        label: 'Kartu Mulia',
        status: 'ACTIVE',
        issuedAt: new Date(),
        revokedAt: null,
        revokeReason: null,
        issuedById: HR_USER_ID,
        revokedById: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      },
    ],
    [
      'eeee2222-2222-4222-8222-222222222222',
      {
        id: 'eeee2222-2222-4222-8222-222222222222',
        uid: 'B1B2C3D4',
        internProfileId: INTERN_B_PROFILE_ID,
        label: 'Kartu UP3',
        status: 'ACTIVE',
        issuedAt: new Date(),
        revokedAt: null,
        revokeReason: null,
        issuedById: HR_USER_ID,
        revokedById: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      },
    ],
    [
      'eeee3333-3333-4333-8333-333333333333',
      {
        id: 'eeee3333-3333-4333-8333-333333333333',
        uid: 'C1B2C3D4',
        internProfileId: INTERN_C_PROFILE_ID,
        label: 'Kartu Alumni',
        status: 'ACTIVE',
        issuedAt: new Date(),
        revokedAt: null,
        revokeReason: null,
        issuedById: HR_USER_ID,
        revokedById: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      },
    ],
    [
      'eeee4444-4444-4444-8444-444444444444',
      {
        id: 'eeee4444-4444-4444-8444-444444444444',
        uid: 'D1B2C3D4',
        internProfileId: INTERN_D_PROFILE_ID,
        label: 'Kartu Belum Onboarding',
        status: 'ACTIVE',
        issuedAt: new Date(),
        revokedAt: null,
        revokeReason: null,
        issuedById: HR_USER_ID,
        revokedById: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      },
    ],
    [
      'eeee5555-5555-4555-8555-555555555555',
      {
        id: 'eeee5555-5555-4555-8555-555555555555',
        uid: 'E1B2C3D4',
        internProfileId: INTERN_E_PROFILE_ID,
        label: 'Kartu Alya',
        status: 'ACTIVE',
        issuedAt: new Date(),
        revokedAt: null,
        revokeReason: null,
        issuedById: HR_USER_ID,
        revokedById: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      },
    ],
    [
      'eeee6666-6666-4666-8666-666666666666',
      {
        id: 'eeee6666-6666-4666-8666-666666666666',
        uid: 'F1B2C3D4',
        internProfileId: INTERN_A_PROFILE_ID,
        label: 'Kartu Hilang',
        status: 'REVOKED',
        issuedAt: new Date(),
        revokedAt: new Date(),
        revokeReason: 'Hilang',
        issuedById: HR_USER_ID,
        revokedById: HR_USER_ID,
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      },
    ],
    [
      'eeee7777-7777-4777-8777-777777777777',
      {
        id: 'eeee7777-7777-4777-8777-777777777777',
        uid: 'AA11BB22',
        internProfileId: null,
        label: 'Stok Kosong',
        status: 'ACTIVE',
        issuedAt: new Date(),
        revokedAt: null,
        revokeReason: null,
        issuedById: HR_USER_ID,
        revokedById: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      },
    ],
  ]);

  const attendanceSettings = new Map<string, any>([
    [
      OFFICE_A_ID,
      {
        id: 'ffff1111-1111-4111-8111-111111111111',
        officeLocationId: OFFICE_A_ID,
        checkInStart: new Date('1970-01-01T06:00:00.000Z'),
        checkInEnd: new Date('1970-01-01T10:00:00.000Z'),
        lateAfter: new Date('1970-01-01T08:00:00.000Z'),
        checkOutStart: new Date('1970-01-01T16:00:00.000Z'),
        checkOutEnd: new Date('1970-01-01T20:00:00.000Z'),
        allowWeekend: false,
      },
    ],
  ]);

  return {
    db: {
      offices,
      users,
      internProfiles,
      internships,
      attendanceSettings,
      iotDevices,
      rfidCards,
      attendances: new Map(),
      attendanceViolations: [],
      iotAttendanceLogs: [],
      auditLogs: [],
      advisoryLockCalls: 0,
    },
    deviceAKey: deviceAKeyObj.rawKey,
    deviceAId,
    deviceBId,
  };
}

function hydrateDevice(db: MockDbState, device: any) {
  if (!device) return null;
  return {
    ...device,
    officeLocation: device.officeLocationId
      ? (db.offices.get(device.officeLocationId) ?? null)
      : null,
    registeredBy: device.registeredById
      ? (() => {
          const u = db.users.get(device.registeredById);
          return u ? { id: u.id, fullName: u.fullName, email: u.email } : null;
        })()
      : null,
    attendanceLogs: db.iotAttendanceLogs
      .filter((l) => l.deviceId === device.id)
      .slice(-10)
      .reverse(),
  };
}

function hydrateInternProfile(db: MockDbState, profile: any) {
  if (!profile) return null;
  return {
    ...profile,
    internships: [...db.internships.values()].filter((i) => i.internProfileId === profile.id),
  };
}

function hydrateCard(db: MockDbState, card: any) {
  if (!card) return null;
  const profile = card.internProfileId ? db.internProfiles.get(card.internProfileId) : null;
  return {
    ...card,
    internProfile: profile ? hydrateInternProfile(db, profile) : null,
    issuedBy: card.issuedById
      ? (() => {
          const u = db.users.get(card.issuedById);
          return u ? { id: u.id, fullName: u.fullName, email: u.email } : null;
        })()
      : null,
    revokedBy: card.revokedById
      ? (() => {
          const u = db.users.get(card.revokedById);
          return u ? { id: u.id, fullName: u.fullName, email: u.email } : null;
        })()
      : null,
  };
}

function matchesLogWhere(db: MockDbState, log: any, where: any): boolean {
  if (!where || Object.keys(where).length === 0) return true;
  if (Array.isArray(where.AND)) {
    return where.AND.every((sub: any) => matchesLogWhere(db, log, sub));
  }
  if (Array.isArray(where.OR)) {
    return where.OR.some((sub: any) => matchesLogWhere(db, log, sub));
  }
  if (where.deviceId !== undefined && log.deviceId !== where.deviceId) return false;
  if (where.rfidCardId !== undefined && log.rfidCardId !== where.rfidCardId) return false;
  if (where.internshipId !== undefined && log.internshipId !== where.internshipId) return false;
  if (where.result !== undefined && log.result !== where.result) return false;
  if (where.reasonCode !== undefined && log.reasonCode !== where.reasonCode) return false;
  if (where.action !== undefined) {
    if (typeof where.action === 'string' && log.action !== where.action) return false;
    if (where.action?.in && !where.action.in.includes(log.action)) return false;
  }
  if (where.createdAt?.gte && new Date(log.createdAt) < new Date(where.createdAt.gte)) return false;
  if (where.createdAt?.lte && new Date(log.createdAt) > new Date(where.createdAt.lte)) return false;
  if (where.device?.officeLocationId) {
    const dev = log.deviceId ? db.iotDevices.get(log.deviceId) : null;
    if (!dev || dev.officeLocationId !== where.device.officeLocationId) return false;
  }
  if (where.internship?.officeLocationId) {
    const intn = log.internshipId ? db.internships.get(log.internshipId) : null;
    if (!intn || intn.officeLocationId !== where.internship.officeLocationId) return false;
  }
  if (where.internship?.supervisorAssignments?.some) {
    const supId = where.internship.supervisorAssignments.some.supervisorId;
    const intn = log.internshipId ? db.internships.get(log.internshipId) : null;
    const matched = intn?.supervisorAssignments?.some(
      (a: any) => a.supervisorId === supId && a.isActive,
    );
    if (!matched) return false;
  }
  return true;
}

function buildMockPrismaClient(db: MockDbState) {
  const spies: Array<{ mockRestore: () => void }> = [];

  const mockUser = {
    findUnique: async ({ where }: any) => db.users.get(where.id) ?? null,
    update: async ({ where, data }: any) => {
      const u = db.users.get(where.id);
      if (u) Object.assign(u, data);
      return u ?? null;
    },
  };

  const mockOfficeLocation = {
    findUnique: async ({ where }: any) => db.offices.get(where.id) ?? null,
  };

  const mockInternProfile = {
    findFirst: async ({ where }: any) => {
      const p = db.internProfiles.get(where.id);
      if (!p || (where.deletedAt === null && p.deletedAt !== null)) return null;
      return hydrateInternProfile(db, p);
    },
  };

  const mockInternship = {
    findFirst: async ({ where }: any) => {
      const list = [...db.internships.values()].filter((item) => {
        if (where.internProfileId && item.internProfileId !== where.internProfileId) return false;
        if (where.status && item.status !== where.status) return false;
        return true;
      });
      return list[0] ?? null;
    },
  };

  const mockAttendanceSetting = {
    findFirst: async ({ where }: any) => db.attendanceSettings.get(where.officeLocationId) ?? null,
  };

  const mockIotDevice = {
    findFirst: async ({ where }: any) => {
      for (const dev of db.iotDevices.values()) {
        if (where.deletedAt === null && dev.deletedAt !== null) continue;
        if (where.id !== undefined) {
          if (typeof where.id === 'string' && dev.id !== where.id) continue;
          if (where.id?.not && dev.id === where.id.not) continue;
        }
        if (where.apiKeyHash !== undefined && dev.apiKeyHash !== where.apiKeyHash) continue;
        if (where.chipId !== undefined && dev.chipId !== where.chipId) continue;
        if (where.deviceCode !== undefined && dev.deviceCode !== where.deviceCode) continue;
        return hydrateDevice(db, dev);
      }
      return null;
    },
    findMany: async ({ where = {}, skip = 0, take = 50 }: any) => {
      const items = [...db.iotDevices.values()].filter((dev) => {
        if (where.deletedAt === null && dev.deletedAt !== null) return false;
        if (where.officeLocationId && dev.officeLocationId !== where.officeLocationId) return false;
        if (where.provisioningStatus && dev.provisioningStatus !== where.provisioningStatus)
          return false;
        if (where.mode && dev.mode !== where.mode) return false;
        if (where.isActive !== undefined && dev.isActive !== where.isActive) return false;
        return true;
      });
      return items.slice(skip, skip + take).map((d) => hydrateDevice(db, d));
    },
    count: async ({ where = {} }: any = {}) => {
      return [...db.iotDevices.values()].filter((dev) => {
        if (where.deletedAt === null && dev.deletedAt !== null) return false;
        if (where.officeLocationId && dev.officeLocationId !== where.officeLocationId) return false;
        return true;
      }).length;
    },
    create: async ({ data }: any) => {
      const now = new Date();
      const record = {
        id: randomUUID(),
        deviceCode: null,
        chipId: null,
        claimCode: null,
        provisioningStatus: 'ACTIVE',
        mode: 'ATTENDANCE',
        officeLocationId: null,
        apiKeyHash: null,
        apiKeyPrefix: null,
        pendingApiKeyToken: null,
        pendingApiKeyExpiresAt: null,
        isActive: true,
        firmwareVersion: null,
        ipAddress: null,
        lastSeenAt: null,
        registeredById: null,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
        ...data,
      };
      db.iotDevices.set(record.id, record);
      return hydrateDevice(db, record);
    },
    update: async ({ where, data }: any) => {
      const existing = db.iotDevices.get(where.id);
      if (!existing) throw new Error('Device not found');
      Object.assign(existing, data, { updatedAt: new Date() });
      return hydrateDevice(db, existing);
    },
    updateMany: async ({ where, data }: any) => {
      let count = 0;
      for (const dev of db.iotDevices.values()) {
        if (where.id && dev.id !== where.id) continue;
        if (where.provisioningStatus && dev.provisioningStatus !== where.provisioningStatus)
          continue;
        if (
          where.pendingApiKeyToken !== undefined &&
          dev.pendingApiKeyToken !== where.pendingApiKeyToken
        )
          continue;
        Object.assign(dev, data, { updatedAt: new Date() });
        count += 1;
      }
      return { count };
    },
  };

  const mockRfidCard = {
    findFirst: async ({ where }: any) => {
      for (const card of db.rfidCards.values()) {
        if (where.deletedAt === null && card.deletedAt !== null) continue;
        if (where.id !== undefined) {
          if (typeof where.id === 'string' && card.id !== where.id) continue;
          if (where.id?.not && card.id === where.id.not) continue;
        }
        if (where.uid !== undefined && card.uid !== where.uid) continue;
        if (where.internProfileId !== undefined && card.internProfileId !== where.internProfileId)
          continue;
        if (where.status !== undefined && card.status !== where.status) continue;
        return hydrateCard(db, card);
      }
      return null;
    },
    findMany: async ({ skip = 0, take = 50 }: any) => {
      const items = [...db.rfidCards.values()].filter((c) => c.deletedAt === null);
      return items.slice(skip, skip + take).map((c) => hydrateCard(db, c));
    },
    count: async () => [...db.rfidCards.values()].filter((c) => c.deletedAt === null).length,
    create: async ({ data }: any) => {
      const now = new Date();
      const record = {
        id: randomUUID(),
        internProfileId: null,
        label: null,
        status: 'ACTIVE',
        issuedAt: now,
        revokedAt: null,
        revokeReason: null,
        issuedById: null,
        revokedById: null,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
        ...data,
      };
      db.rfidCards.set(record.id, record);
      return hydrateCard(db, record);
    },
    update: async ({ where, data }: any) => {
      const existing = db.rfidCards.get(where.id);
      if (!existing) throw new Error('Card not found');
      Object.assign(existing, data, { updatedAt: new Date() });
      return hydrateCard(db, existing);
    },
    updateMany: async ({ where, data }: any) => {
      let count = 0;
      for (const card of db.rfidCards.values()) {
        if (where.deletedAt === null && card.deletedAt !== null) continue;
        if (where.internProfileId && card.internProfileId !== where.internProfileId) continue;
        if (where.status && card.status !== where.status) continue;
        if (where.id?.not && card.id === where.id.not) continue;
        Object.assign(card, data, { updatedAt: new Date() });
        count += 1;
      }
      return { count };
    },
  };

  const attKey = (internshipId: string, attendanceDate: Date) =>
    `${internshipId}__${attendanceDate.toISOString().slice(0, 10)}`;

  const mockAttendance = {
    findUnique: async ({ where }: any) => {
      if (where.internshipId_attendanceDate) {
        const key = attKey(
          where.internshipId_attendanceDate.internshipId,
          where.internshipId_attendanceDate.attendanceDate,
        );
        return db.attendances.get(key) ?? null;
      }
      for (const att of db.attendances.values()) {
        if (att.id === where.id) return att;
      }
      return null;
    },
    create: async ({ data }: any) => {
      const record = {
        id: randomUUID(),
        checkInAt: null,
        checkOutAt: null,
        checkInStatus: null,
        checkOutStatus: null,
        checkInMethod: null,
        checkOutMethod: null,
        checkInDeviceId: null,
        checkOutDeviceId: null,
        attendanceStatus: null,
        totalWorkMinutes: null,
        ...data,
      };
      db.attendances.set(attKey(record.internshipId, record.attendanceDate), record);
      return record;
    },
    update: async ({ where, data }: any) => {
      for (const att of db.attendances.values()) {
        if (att.id === where.id) {
          Object.assign(att, data);
          return att;
        }
      }
      throw new Error('Attendance not found');
    },
  };

  const mockAttendanceViolation = {
    create: async ({ data }: any) => {
      const record = { id: randomUUID(), ...data };
      db.attendanceViolations.push(record);
      return record;
    },
  };

  const mockIotAttendanceLog = {
    create: async ({ data }: any) => {
      const record = {
        id: randomUUID(),
        createdAt: iotAttendanceService.nowProvider(),
        ...data,
      };
      db.iotAttendanceLogs.push(record);
      return record;
    },
    findFirst: async ({ where }: any) => {
      const matched = db.iotAttendanceLogs
        .filter((log) => matchesLogWhere(db, log, where))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      return matched[0] ?? null;
    },
    findMany: async ({ where = {}, skip = 0, take = 50 }: any) => {
      return db.iotAttendanceLogs
        .filter((log) => matchesLogWhere(db, log, where))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(skip, skip + take);
    },
    count: async ({ where = {} }: any = {}) =>
      db.iotAttendanceLogs.filter((log) => matchesLogWhere(db, log, where)).length,
    aggregate: async ({ where = {} }: any = {}) => {
      const matched = db.iotAttendanceLogs.filter((log) => matchesLogWhere(db, log, where));
      const vals = matched
        .map((l) => l.responseTimeMs)
        .filter((v): v is number => typeof v === 'number');
      const avg = vals.length > 0 ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
      return { _avg: { responseTimeMs: avg } };
    },
  };

  const mockAuditLog = {
    create: async ({ data }: any) => {
      const record = { id: randomUUID(), createdAt: new Date(), ...data };
      db.auditLogs.push(record);
      return record;
    },
  };

  const txClient: any = {
    iotDevice: mockIotDevice,
    rfidCard: mockRfidCard,
    attendance: mockAttendance,
    attendanceViolation: mockAttendanceViolation,
    iotAttendanceLog: mockIotAttendanceLog,
    auditLog: mockAuditLog,
    $executeRaw: async () => {
      db.advisoryLockCalls += 1;
      return 1;
    },
  };

  const mockClient = {
    user: mockUser,
    officeLocation: mockOfficeLocation,
    internProfile: mockInternProfile,
    internship: mockInternship,
    attendanceSetting: mockAttendanceSetting,
    iotDevice: mockIotDevice,
    rfidCard: mockRfidCard,
    attendance: mockAttendance,
    attendanceViolation: mockAttendanceViolation,
    iotAttendanceLog: mockIotAttendanceLog,
    auditLog: mockAuditLog,
    $transaction: async (fn: (tx: typeof txClient) => Promise<unknown>) => fn(txClient),
  } as unknown as PrismaClient;

  spies.push(
    spyOn(calendarService, 'getDayStatus').mockResolvedValue({
      date: '2026-12-23',
      status: 'WORKING_DAY',
      title: null,
    }),
  );
  spies.push(spyOn(attendanceService, 'startInternshipIfDue').mockResolvedValue(false));

  return {
    mockClient,
    restore: () => {
      for (const s of spies) s.mockRestore();
    },
  };
}

function bearerFor(userId: string, email: string, fullName: string): string {
  return `Bearer ${signAccessToken({ id: userId, email, fullName })}`;
}

function adminHeaders(token: string): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    'x-internal-api-key': INTERNAL_SECRET,
    Authorization: token,
  };
}

describe('Tahap 2 IoT Backend API — Tabel 3.7 (TC-01 s/d TC-16) & Pengujian Keamanan', () => {
  let db: MockDbState;
  let deviceAKey: string;
  let deviceAId: string;
  let deviceBId: string;
  let mockClient: PrismaClient;
  let restoreMocks: () => void;

  const requestApp = (req: Request): Promise<Response> =>
    runWithPrisma(
      () => mockClient,
      () => Promise.resolve(app.handle(req)),
    );

  const hrToken = bearerFor(HR_USER_ID, 'hr@pln.co.id', 'HR Admin Aceh');
  const receptToken = bearerFor(
    RECEPT_A_USER_ID,
    'resepsionis.uid@pln.co.id',
    'Resepsionis UID Aceh',
  );
  const supervisorToken = bearerFor(SUPERVISOR_A_USER_ID, 'mentor@pln.co.id', 'Mentor TI PLN');
  const internToken = bearerFor(INTERN_USER_ID, 'intern@usk.ac.id', 'Mulia Andiki Pratama');

  beforeEach(() => {
    invalidateAuthUserCache();
    clearRateLimitBuckets();
    iotAttendanceService.nowProvider = () => new Date('2026-12-23T00:30:00.000Z'); // 07:30 WIB (Rabu)
    const init = createInitialDbState();
    db = init.db;
    deviceAKey = init.deviceAKey;
    deviceAId = init.deviceAId;
    deviceBId = init.deviceBId;
    const mocked = buildMockPrismaClient(db);
    mockClient = mocked.mockClient;
    restoreMocks = mocked.restore;
  });

  afterEach(() => {
    restoreMocks();
    iotAttendanceService.nowProvider = () => new Date();
    invalidateAuthUserCache();
    clearRateLimitBuckets();
  });

  // ── Pemisahan Gateway ESP32-S3 vs Web Admin ───────────────────────────────

  it('memisahkan gateway ESP32-S3 (tanpa x-internal-api-key) dari rute admin web (wajib x-internal-api-key)', async () => {
    // 1. ESP32-S3 hit /heartbeat tanpa x-internal-api-key -> masuk verifyIotDevice (MISSING_API_KEY)
    const espRes = await requestApp(
      new Request('http://localhost/api/v1/iot/heartbeat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ firmwareVersion: '1.0.0' }),
      }),
    );
    expect(espRes.status).toBe(401);
    const espJson = (await espRes.json()) as any;
    expect(espJson.reasonCode).toBe(IotReasonCode.MISSING_API_KEY);
    expect(espJson.feedback.audioTrack).toBe(IotAudioTrack.REJECTED_GENERAL);

    // 2. Web admin hit /devices tanpa x-internal-api-key -> ditolak InternalApiKey
    const adminRes = await requestApp(
      new Request('http://localhost/api/v1/iot/devices', {
        method: 'GET',
        headers: { Authorization: hrToken },
      }),
    );
    expect(adminRes.status).toBe(401);
    const adminJson = (await adminRes.json()) as any;
    expect(adminJson.message).toContain('Kunci API internal');
  });

  // ── TC-01: Registrasi Perangkat Manual & Self-Provisioning Claim ──────────

  it('TC-01: registrasi perangkat manual (HR Admin only) & alur Self-Provisioning Claim satu kali ambil (Gambar 3.8A)', async () => {
    // Receptionist tidak boleh mendaftarkan perangkat baru
    const forbiddenRes = await requestApp(
      new Request('http://localhost/api/v1/iot/devices', {
        method: 'POST',
        headers: adminHeaders(receptToken),
        body: JSON.stringify({ name: 'Alat Baru', officeLocationId: OFFICE_A_ID }),
      }),
    );
    expect(forbiddenRes.status).toBe(403);

    // HR Admin registrasi manual -> dapat X-API-Key 1x, hash tidak pernah bocor
    const createRes = await requestApp(
      new Request('http://localhost/api/v1/iot/devices', {
        method: 'POST',
        headers: adminHeaders(hrToken),
        body: JSON.stringify({
          name: 'Reader Pos Satpam',
          officeLocationId: OFFICE_A_ID,
          deviceCode: 'IOT-UID-009',
        }),
      }),
    );
    expect(createRes.status).toBe(201);
    const createJson = (await createRes.json()) as any;
    expect(createJson.data.apiKey.startsWith('simad_iot_')).toBe(true);
    expect(createJson.data.device.apiKeyHash).toBeUndefined();
    expect(db.auditLogs.some((a) => a.module === 'IOT_DEVICE' && a.action === 'CREATE')).toBe(true);

    // Alur Self-Provisioning Gambar 3.8A:
    // 1) ESP32 baru poll -> PENDING + 6-char claimCode
    const poll1 = await requestApp(
      new Request('http://localhost/api/v1/iot/provision/poll', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chipId: 'ESP32S3-NEW9988', firmwareVersion: '1.1.0' }),
      }),
    );
    expect(poll1.status).toBe(200);
    const poll1Json = (await poll1.json()) as any;
    expect(poll1Json.data.status).toBe('PENDING');
    expect(poll1Json.data.claimCode).toHaveLength(6);
    const pendingId = poll1Json.data.deviceId;
    const claimCode = poll1Json.data.claimCode;

    // 2) Klaim dengan kode salah -> 400
    const badClaim = await requestApp(
      new Request(`http://localhost/api/v1/iot/devices/${pendingId}/claim`, {
        method: 'POST',
        headers: adminHeaders(hrToken),
        body: JSON.stringify({
          claimCode: 'WRONG1',
          name: 'Lobi Baru',
          officeLocationId: OFFICE_A_ID,
        }),
      }),
    );
    expect(badClaim.status).toBe(400);

    // 3) Klaim oleh HR Admin dengan kode valid (case-insensitive) -> CLAIMED
    const claimOk = await requestApp(
      new Request(`http://localhost/api/v1/iot/devices/${pendingId}/claim`, {
        method: 'POST',
        headers: adminHeaders(hrToken),
        body: JSON.stringify({
          claimCode: claimCode.toLowerCase(),
          name: 'Lobi Gedung B',
          officeLocationId: OFFICE_A_ID,
        }),
      }),
    );
    expect(claimOk.status).toBe(200);
    const claimJson = (await claimOk.json()) as any;
    expect(claimJson.data.device.provisioningStatus).toBe('CLAIMED');

    // 4) ESP32 poll ulang -> menerima X-API-Key satu kali lalu transisi ACTIVE
    const poll2 = await requestApp(
      new Request('http://localhost/api/v1/iot/provision/poll', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chipId: 'ESP32S3-NEW9988' }),
      }),
    );
    expect(poll2.status).toBe(200);
    const poll2Json = (await poll2.json()) as any;
    expect(poll2Json.data.status).toBe('CLAIMED');
    expect(poll2Json.data.apiKey.startsWith('simad_iot_')).toBe(true);

    // 5) Replay poll -> ALREADY_ACTIVE dan apiKey TIDAK dikirim ulang
    const poll3 = await requestApp(
      new Request('http://localhost/api/v1/iot/provision/poll', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chipId: 'ESP32S3-NEW9988' }),
      }),
    );
    expect(poll3.status).toBe(200);
    const poll3Json = (await poll3.json()) as any;
    expect(poll3Json.data.status).toBe('ALREADY_ACTIVE');
    expect(poll3Json.data.apiKey).toBeUndefined();

    // 6) Rotasi X-API-Key -> kunci lama ditolak, kunci baru diterima
    const oldClaimedKey = poll2Json.data.apiKey as string;
    const rotateRes = await requestApp(
      new Request(`http://localhost/api/v1/iot/devices/${pendingId}/rotate-key`, {
        method: 'POST',
        headers: adminHeaders(hrToken),
      }),
    );
    expect(rotateRes.status).toBe(200);
    const rotateJson = (await rotateRes.json()) as any;
    const rotatedKey = rotateJson.data.apiKey as string;
    expect(rotatedKey).not.toBe(oldClaimedKey);

    const oldKeyHb = await requestApp(
      new Request('http://localhost/api/v1/iot/heartbeat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-API-Key': oldClaimedKey },
        body: JSON.stringify({}),
      }),
    );
    expect(oldKeyHb.status).toBe(401);

    const newKeyHb = await requestApp(
      new Request('http://localhost/api/v1/iot/heartbeat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-API-Key': rotatedKey },
        body: JSON.stringify({}),
      }),
    );
    expect(newKeyHb.status).toBe(200);

    // 7) Soft delete perangkat -> 200 & tidak dapat heartbeat lagi
    const deleteRes = await requestApp(
      new Request(`http://localhost/api/v1/iot/devices/${pendingId}`, {
        method: 'DELETE',
        headers: adminHeaders(hrToken),
      }),
    );
    expect(deleteRes.status).toBe(200);
    const deletedKeyHb = await requestApp(
      new Request('http://localhost/api/v1/iot/heartbeat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-API-Key': rotatedKey },
        body: JSON.stringify({}),
      }),
    );
    expect(deletedKeyHb.status).toBe(401);
  });

  // ── TC-02: Manajemen Kartu RFID, Aturan 1-Aktif, Office-Scope & Quick-Scan ─

  it('TC-02: binding kartu RFID (maks 1 ACTIVE + replaceExisting), office-scope resepsionis, & Quick-Scan ENROLLMENT', async () => {
    // 1) Resepsionis Office A tidak boleh mendaftarkan kartu untuk peserta Office B -> 403
    const crossOfficeCard = await requestApp(
      new Request('http://localhost/api/v1/iot/cards', {
        method: 'POST',
        headers: adminHeaders(receptToken),
        body: JSON.stringify({ uid: '12:34:56:78', internProfileId: INTERN_B_PROFILE_ID }),
      }),
    );
    expect(crossOfficeCard.status).toBe(403);

    // 2) Intern A sudah punya kartu aktif A1B2C3D4 -> tanpa replaceExisting ditolak 409
    const secondCardConflict = await requestApp(
      new Request('http://localhost/api/v1/iot/cards', {
        method: 'POST',
        headers: adminHeaders(receptToken),
        body: JSON.stringify({ uid: '99:88:77:66', internProfileId: INTERN_A_PROFILE_ID }),
      }),
    );
    expect(secondCardConflict.status).toBe(409);

    // 3) Dengan replaceExisting=true -> kartu lama dicabut otomatis, kartu baru ACTIVE
    const secondCardReplace = await requestApp(
      new Request('http://localhost/api/v1/iot/cards', {
        method: 'POST',
        headers: adminHeaders(receptToken),
        body: JSON.stringify({
          uid: '99:88:77:66',
          internProfileId: INTERN_A_PROFILE_ID,
          label: 'Kartu Pengganti',
          replaceExisting: true,
        }),
      }),
    );
    expect(secondCardReplace.status).toBe(201);
    const replacedJson = (await secondCardReplace.json()) as any;
    expect(replacedJson.data.uid).toBe('99887766');
    const oldCard = db.rfidCards.get('eeee1111-1111-4111-8111-111111111111');
    expect(oldCard.status).toBe('REVOKED');

    // 4) Resepsionis Office A tidak boleh ubah mode perangkat Office B -> 403
    const crossOfficeMode = await requestApp(
      new Request(`http://localhost/api/v1/iot/devices/${deviceBId}/mode`, {
        method: 'PATCH',
        headers: adminHeaders(receptToken),
        body: JSON.stringify({ mode: 'ENROLLMENT' }),
      }),
    );
    expect(crossOfficeMode.status).toBe(403);

    // 5) Resepsionis Office A aktifkan mode Quick-Scan ENROLLMENT pada perangkat Office A
    const modeOk = await requestApp(
      new Request(`http://localhost/api/v1/iot/devices/${deviceAId}/mode`, {
        method: 'PATCH',
        headers: adminHeaders(receptToken),
        body: JSON.stringify({ mode: 'ENROLLMENT' }),
      }),
    );
    expect(modeOk.status).toBe(200);

    // 6) ESP32 tap kartu baru dalam mode ENROLLMENT -> ENROLL_SCAN
    // Gunakan waktu sekarang agar jendela 60 detik pada getLatestEnrollmentScan selaras
    iotAttendanceService.nowProvider = () => new Date();
    const enrollTap = await requestApp(
      new Request('http://localhost/api/v1/iot/attendance/tap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-API-Key': deviceAKey },
        body: JSON.stringify({ uid: 'de:ad:be:ef' }),
      }),
    );
    expect(enrollTap.status).toBe(200);
    const enrollJson = (await enrollTap.json()) as any;
    expect(enrollJson.action).toBe('ENROLL_SCAN');
    expect(enrollJson.reasonCode).toBe(IotReasonCode.OK_ENROLL_SCAN);
    expect(enrollJson.enrollment.uid).toBe('DEADBEEF');
    expect(enrollJson.enrollment.alreadyRegistered).toBe(false);

    // 7) Web Admin/Resepsionis polling GET /latest-scan menerima UID tersebut
    const latestRes = await requestApp(
      new Request(`http://localhost/api/v1/iot/devices/${deviceAId}/latest-scan?windowSeconds=60`, {
        method: 'GET',
        headers: adminHeaders(receptToken),
      }),
    );
    expect(latestRes.status).toBe(200);
    const latestJson = (await latestRes.json()) as any;
    expect(latestJson.data.scan.uid).toBe('DEADBEEF');
    expect(latestJson.data.scan.alreadyRegistered).toBe(false);

    // 8) Revoke kartu baru -> status berubah ke LOST
    const newCardId = replacedJson.data.id as string;
    const revokeRes = await requestApp(
      new Request(`http://localhost/api/v1/iot/cards/${newCardId}/revoke`, {
        method: 'POST',
        headers: adminHeaders(receptToken),
        body: JSON.stringify({ status: 'LOST', reason: 'Kartu hilang di perjalanan' }),
      }),
    );
    expect(revokeRes.status).toBe(200);
    const revokeJson = (await revokeRes.json()) as any;
    expect(revokeJson.data.status).toBe('LOST');
  });

  // ── TC-03, TC-04 & Pengujian Keamanan Pak Imam ────────────────────────────

  it('TC-03/04 & Keamanan: heartbeat valid, invalid API key, spoofing deviceCode, & perangkat nonaktif', async () => {
    // Heartbeat valid
    const hbOk = await requestApp(
      new Request('http://localhost/api/v1/iot/heartbeat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-API-Key': deviceAKey,
          'X-Device-Code': 'IOT-UID-001',
        },
        body: JSON.stringify({ firmwareVersion: '1.2.3', wifiRssi: -58 }),
      }),
    );
    expect(hbOk.status).toBe(200);
    const hbJson = (await hbOk.json()) as any;
    expect(hbJson.data.mode).toBe('ATTENDANCE');
    expect(hbJson.data.serverTimeWib).toContain('+07:00');

    // Invalid X-API-Key -> 401 + tercatat di IotAttendanceLog
    const badKeyRes = await requestApp(
      new Request('http://localhost/api/v1/iot/attendance/tap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-API-Key': 'simad_iot_wrong_key' },
        body: JSON.stringify({ uid: 'A1B2C3D4' }),
      }),
    );
    expect(badKeyRes.status).toBe(401);
    expect(((await badKeyRes.json()) as any).reasonCode).toBe(IotReasonCode.INVALID_API_KEY);

    // Spoofing X-Device-Code dengan API key sah -> 401 INVALID_API_KEY
    const spoofRes = await requestApp(
      new Request('http://localhost/api/v1/iot/attendance/tap', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-API-Key': deviceAKey,
          'X-Device-Code': 'IOT-SPOOF-999',
        },
        body: JSON.stringify({ uid: 'A1B2C3D4' }),
      }),
    );
    expect(spoofRes.status).toBe(401);
    expect(((await spoofRes.json()) as any).reasonCode).toBe(IotReasonCode.INVALID_API_KEY);

    // Perangkat dinonaktifkan -> 403 DEVICE_INACTIVE
    db.iotDevices.get(deviceAId).isActive = false;
    const inactiveRes = await requestApp(
      new Request('http://localhost/api/v1/iot/attendance/tap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-API-Key': deviceAKey },
        body: JSON.stringify({ uid: 'A1B2C3D4' }),
      }),
    );
    expect(inactiveRes.status).toBe(403);
    expect(((await inactiveRes.json()) as any).reasonCode).toBe(IotReasonCode.DEVICE_INACTIVE);

    // Semua 3 percobaan keamanan terekam di iot_attendance_logs dengan responseTimeMs
    expect(db.iotAttendanceLogs.length).toBe(3);
    expect(db.iotAttendanceLogs.every((l) => l.responseTimeMs >= 1)).toBe(true);
  });

  // ── TC-05..TC-12: Validasi Berjenjang Tabel 3.6 ───────────────────────────

  it('TC-05..TC-12: validasi UID, kartu tidak terdaftar/dicabut/unassigned, magang nonaktif, onboarding, kantor beda, & hari libur/di luar jam', async () => {
    const tap = (uid: string) =>
      requestApp(
        new Request('http://localhost/api/v1/iot/attendance/tap', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-API-Key': deviceAKey },
          body: JSON.stringify({ uid }),
        }),
      );

    // Format UID tidak valid -> 400 INVALID_UID
    const invalidUid = await tap('BAD');
    expect(invalidUid.status).toBe(400);
    expect(((await invalidUid.json()) as any).reasonCode).toBe(IotReasonCode.INVALID_UID);

    // TC-06: Kartu tidak terdaftar -> 404 CARD_NOT_REGISTERED (track 4)
    const unknownCard = await tap('11223344');
    expect(unknownCard.status).toBe(404);
    const unknownJson = (await unknownCard.json()) as any;
    expect(unknownJson.reasonCode).toBe(IotReasonCode.CARD_NOT_REGISTERED);
    expect(unknownJson.feedback.audioTrack).toBe(IotAudioTrack.CARD_UNREGISTERED);

    // Kartu REVOKED -> 403 CARD_INACTIVE
    const revokedCard = await tap('F1B2C3D4');
    expect(revokedCard.status).toBe(403);
    expect(((await revokedCard.json()) as any).reasonCode).toBe(IotReasonCode.CARD_INACTIVE);

    // Kartu belum terikat peserta -> 403 CARD_UNASSIGNED
    const unassignedCard = await tap('AA11BB22');
    expect(unassignedCard.status).toBe(403);
    expect(((await unassignedCard.json()) as any).reasonCode).toBe(IotReasonCode.CARD_UNASSIGNED);

    // TC-08: Peserta tidak memiliki magang ACTIVE -> 403 NO_ACTIVE_INTERNSHIP
    const noActive = await tap('C1B2C3D4');
    expect(noActive.status).toBe(403);
    expect(((await noActive.json()) as any).reasonCode).toBe(IotReasonCode.NO_ACTIVE_INTERNSHIP);

    // Onboarding belum selesai -> 403 ONBOARDING_INCOMPLETE
    const noOnboarding = await tap('D1B2C3D4');
    expect(noOnboarding.status).toBe(403);
    expect(((await noOnboarding.json()) as any).reasonCode).toBe(
      IotReasonCode.ONBOARDING_INCOMPLETE,
    );

    // TC-10: Peserta Office B tap di perangkat Office A -> 403 OFFICE_MISMATCH
    const wrongOffice = await tap('B1B2C3D4');
    expect(wrongOffice.status).toBe(403);
    const wrongOfficeJson = (await wrongOffice.json()) as any;
    expect(wrongOfficeJson.reasonCode).toBe(IotReasonCode.OFFICE_MISMATCH);
    expect(wrongOfficeJson.feedback.oledLine1).toBe('KANTOR BERBEDA');

    // TC-12a: Di luar jendela check-in (11:30 WIB) -> 400 OUTSIDE_CHECK_IN_WINDOW
    iotAttendanceService.nowProvider = () => new Date('2026-12-23T04:30:00.000Z'); // 11:30 WIB
    const outsideWindow = await tap('A1B2C3D4');
    expect(outsideWindow.status).toBe(400);
    expect(((await outsideWindow.json()) as any).reasonCode).toBe(
      IotReasonCode.OUTSIDE_CHECK_IN_WINDOW,
    );

    // TC-12b: Hari libur nasional -> 400 NON_WORKING_DAY
    iotAttendanceService.nowProvider = () => new Date('2026-12-25T00:30:00.000Z'); // 07:30 WIB
    spyOn(calendarService, 'getDayStatus').mockResolvedValueOnce({
      date: '2026-12-25',
      status: 'HOLIDAY',
      title: 'Hari Raya Natal',
    });
    const holidayTap = await tap('A1B2C3D4');
    expect(holidayTap.status).toBe(400);
    expect(((await holidayTap.json()) as any).reasonCode).toBe(IotReasonCode.NON_WORKING_DAY);
  });

  // ── TC-13, TC-14, TC-15 & Catatan Revisi Pak Imam ─────────────────────────

  it('TC-13/14/15 & Catatan Pak Imam: Server-Authoritative Timestamp, tepat waktu vs terlambat, cooldown 60s, tap ganda, check-out, & tap ke-3', async () => {
    const tap = (uid: string, extra: Record<string, unknown> = {}) =>
      requestApp(
        new Request('http://localhost/api/v1/iot/attendance/tap', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-API-Key': deviceAKey },
          body: JSON.stringify({ uid, ...extra }),
        }),
      );

    // TC-13 + Anti Timestamp Spoofing: Jam server 07:30 WIB, payload mengirim timestamp palsu tahun 2020
    const serverCheckInTime = new Date('2026-12-23T00:30:00.000Z'); // 07:30 WIB
    iotAttendanceService.nowProvider = () => serverCheckInTime;
    const checkInRes = await tap('a1:b2:c3:d4', { timestamp: '2020-01-01T00:00:00.000Z' });
    expect(checkInRes.status).toBe(200);
    const checkInJson = (await checkInRes.json()) as any;
    expect(checkInJson.action).toBe('CHECK_IN');
    expect(checkInJson.reasonCode).toBe(IotReasonCode.OK_CHECK_IN);
    expect(checkInJson.attendance.checkInStatus).toBe('PRESENT');
    expect(checkInJson.attendance.checkInMethod).toBe('RFID');
    expect(new Date(checkInJson.attendance.checkInAt).toISOString()).toBe(
      serverCheckInTime.toISOString(),
    );
    expect(checkInJson.feedback.audioTrack).toBe(IotAudioTrack.CHECK_IN_SUCCESS);
    expect(checkInJson.feedback.oledLine1).toBe('MASUK BERHASIL');
    expect(db.advisoryLockCalls).toBeGreaterThanOrEqual(1);

    // Cooldown tap ganda (< 60 detik: 07:30:20 WIB) -> 409 DUPLICATE_COOLDOWN, checkInAt awal utuh!
    iotAttendanceService.nowProvider = () => new Date('2026-12-23T00:30:20.000Z');
    const cooldownRes = await tap('A1B2C3D4');
    expect(cooldownRes.status).toBe(409);
    const cooldownJson = (await cooldownRes.json()) as any;
    expect(cooldownJson.reasonCode).toBe(IotReasonCode.DUPLICATE_COOLDOWN);
    expect(cooldownJson.feedback.audioTrack).toBe(IotAudioTrack.DUPLICATE_OR_ALREADY_DONE);

    // Tap ke-2 di jendela masuk (> 60 detik: 07:45 WIB) -> 409 ALREADY_CHECKED_IN, checkInAt awal utuh!
    iotAttendanceService.nowProvider = () => new Date('2026-12-23T00:45:00.000Z');
    const doubleCheckIn = await tap('A1B2C3D4');
    expect(doubleCheckIn.status).toBe(409);
    const doubleJson = (await doubleCheckIn.json()) as any;
    expect(doubleJson.reasonCode).toBe(IotReasonCode.ALREADY_CHECKED_IN);
    expect(new Date(doubleJson.attendance.checkInAt).toISOString()).toBe(
      serverCheckInTime.toISOString(),
    );

    // TC-14: Check-in terlambat (> 08:00 WIB: 08:15 WIB) -> OK_CHECK_IN_LATE + violation LATE_ATTENDANCE
    iotAttendanceService.nowProvider = () => new Date('2026-12-23T01:15:00.000Z'); // 08:15 WIB
    const lateRes = await tap('E1B2C3D4');
    expect(lateRes.status).toBe(200);
    const lateJson = (await lateRes.json()) as any;
    expect(lateJson.reasonCode).toBe(IotReasonCode.OK_CHECK_IN_LATE);
    expect(lateJson.attendance.checkInStatus).toBe('LATE');
    expect(lateJson.feedback.audioTrack).toBe(IotAudioTrack.CHECK_IN_LATE);
    expect(db.attendanceViolations.some((v) => v.violationType === 'LATE_ATTENDANCE')).toBe(true);

    // TC-15: Check-out pada jendela pulang (16:30 WIB) -> OK_CHECK_OUT, totalWorkMinutes = 540
    iotAttendanceService.nowProvider = () => new Date('2026-12-23T09:30:00.000Z'); // 16:30 WIB
    const checkOutRes = await tap('A1B2C3D4');
    expect(checkOutRes.status).toBe(200);
    const checkOutJson = (await checkOutRes.json()) as any;
    expect(checkOutJson.action).toBe('CHECK_OUT');
    expect(checkOutJson.reasonCode).toBe(IotReasonCode.OK_CHECK_OUT);
    expect(checkOutJson.attendance.checkOutMethod).toBe('RFID');
    expect(checkOutJson.attendance.attendanceStatus).toBe('COMPLETED');
    expect(checkOutJson.attendance.totalWorkMinutes).toBe(540);
    expect(checkOutJson.feedback.audioTrack).toBe(IotAudioTrack.CHECK_OUT_SUCCESS);

    // Tap ke-3 setelah selesai (> 60 detik: 16:35 WIB) -> 409 ALREADY_COMPLETED_TODAY
    iotAttendanceService.nowProvider = () => new Date('2026-12-23T09:35:00.000Z');
    const thirdTap = await tap('A1B2C3D4');
    expect(thirdTap.status).toBe(409);
    expect(((await thirdTap.json()) as any).reasonCode).toBe(IotReasonCode.ALREADY_COMPLETED_TODAY);

    // Outside check-out window (20:30 WIB) untuk Intern E yang sudah check-in
    iotAttendanceService.nowProvider = () => new Date('2026-12-23T13:30:00.000Z'); // 20:30 WIB
    const lateOut = await tap('E1B2C3D4');
    expect(lateOut.status).toBe(400);
    expect(((await lateOut.json()) as any).reasonCode).toBe(IotReasonCode.OUTSIDE_CHECK_OUT_WINDOW);
  });

  // ── TC-16: Audit Logs, Metrik Keandalan Tabel 3.8 & RBAC ──────────────────

  it('TC-16: GET /api/v1/iot/logs mengembalikan log + metrik keandalan (successRatePct, avgResponseTimeMs) & mematuhi RBAC', async () => {
    // Bangkitkan 1 log sukses dan 1 log ditolak
    await requestApp(
      new Request('http://localhost/api/v1/iot/attendance/tap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-API-Key': deviceAKey },
        body: JSON.stringify({ uid: 'A1B2C3D4' }),
      }),
    );
    await requestApp(
      new Request('http://localhost/api/v1/iot/attendance/tap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-API-Key': deviceAKey },
        body: JSON.stringify({ uid: '11223344' }),
      }),
    );

    // HR Admin melihat seluruh log + ringkasan metrik keandalan
    const hrLogs = await requestApp(
      new Request('http://localhost/api/v1/iot/logs?page=1&limit=10', {
        method: 'GET',
        headers: adminHeaders(hrToken),
      }),
    );
    expect(hrLogs.status).toBe(200);
    const hrLogsJson = (await hrLogs.json()) as any;
    expect(hrLogsJson.data).toHaveLength(2);
    expect(hrLogsJson.meta.summary.total).toBe(2);
    expect(hrLogsJson.meta.summary.successCount).toBe(1);
    expect(hrLogsJson.meta.summary.rejectedCount).toBe(1);
    expect(hrLogsJson.meta.summary.successRatePct).toBe(50);
    expect(hrLogsJson.meta.summary.avgResponseTimeMs).toBeGreaterThanOrEqual(1);

    // Supervisor diizinkan read-only log binaan/kantornya
    const supLogs = await requestApp(
      new Request('http://localhost/api/v1/iot/logs', {
        method: 'GET',
        headers: adminHeaders(supervisorToken),
      }),
    );
    expect(supLogs.status).toBe(200);

    // Intern ditolak 403
    const internLogs = await requestApp(
      new Request('http://localhost/api/v1/iot/logs', {
        method: 'GET',
        headers: adminHeaders(internToken),
      }),
    );
    expect(internLogs.status).toBe(403);
  });
});
