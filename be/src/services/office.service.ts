import {
  DEFAULT_ATTENDANCE_HOURS,
  parseTimeStringToDate as parseTimeString,
} from '@/constants/attendance.constants';
import { AppError } from '@/http/error';
import type { CreateOfficeBody, OfficeQuery, UpdateOfficeBody } from '@/types/office.types';
import prisma from '../../prisma/client';
import attendanceService from './attendance.service';

function formatTimeString(date?: Date | null): string | null {
  if (!date) return null;
  const d = new Date(date);
  const h = String(d.getUTCHours()).padStart(2, '0');
  const m = String(d.getUTCMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

/**
 * Service layer modul Office (Office Location).
 * Seluruh logika bisnis (validasi, query DB) berada di sini.
 */
class OfficeService {
  // Proyeksi departemen yang dikembalikan bersama kantor (m2m).
  private readonly departmentSelect = {
    select: { id: true, name: true, code: true },
  } as const;

  // Konversi Decimal Prisma ke Number & AttendanceSetting format string
  private serialize(office: any) {
    const rawSetting = office.attendanceSettings?.[0] || office.attendanceSetting || null;
    return {
      ...office,
      latitude: office.latitude != null ? Number(office.latitude) : null,
      longitude: office.longitude != null ? Number(office.longitude) : null,
      attendanceSetting: rawSetting
        ? {
            id: rawSetting.id,
            officeLocationId: rawSetting.officeLocationId,
            checkInStart: formatTimeString(rawSetting.checkInStart),
            checkInEnd: formatTimeString(rawSetting.checkInEnd),
            checkOutStart: formatTimeString(rawSetting.checkOutStart),
            checkOutEnd: formatTimeString(rawSetting.checkOutEnd),
            lateAfter: formatTimeString(rawSetting.lateAfter),
            allowWeekend: Boolean(rawSetting.allowWeekend),
          }
        : null,
    };
  }

  // GET /offices
  public async list(query: OfficeQuery) {
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(100, Math.max(1, query.limit ?? 10));
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {};

    if (query.keyword) {
      where.OR = [
        { name: { contains: query.keyword, mode: 'insensitive' } },
        { address: { contains: query.keyword, mode: 'insensitive' } },
      ];
    }

    // Filter m2m: kantor yang terhubung dengan departemen tertentu.
    if (query.departmentId) {
      where.departments = { some: { id: query.departmentId } };
    }

    const [items, total] = await Promise.all([
      prisma.officeLocation.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: {
          departments: this.departmentSelect,
          attendanceSettings: true,
          internshipQuotas: {
            include: {
              departmentAllocations: {
                include: { department: { select: { id: true, name: true, code: true } } },
              },
            },
          },
        },
      }),
      prisma.officeLocation.count({ where }),
    ]);

    return {
      data: items.map((office) => this.serialize(office)),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // GET /offices/public (Daftar lokasi kantor untuk publik/landing page)
  public async listPublic() {
    const items = await prisma.officeLocation.findMany({
      orderBy: { name: 'asc' },
      include: {
        departments: this.departmentSelect,
      },
    });

    return items.map((office) => ({
      id: office.id,
      name: office.name,
      address: office.address,
      latitude: office.latitude != null ? Number(office.latitude) : null,
      longitude: office.longitude != null ? Number(office.longitude) : null,
      radiusMeter: office.radiusMeter,
      departments: office.departments,
    }));
  }

  // GET /offices/:officeId
  public async getById(id: string) {
    const office = await prisma.officeLocation.findUnique({
      where: { id },
      include: {
        departments: this.departmentSelect,
        attendanceSettings: true,
        internshipQuotas: {
          include: {
            departmentAllocations: {
              include: { department: { select: { id: true, name: true, code: true } } },
            },
          },
        },
      },
    });
    if (!office) {
      throw new AppError(404, 'Office location not found');
    }
    return this.serialize(office);
  }

  // POST /offices
  public async create(input: CreateOfficeBody) {
    const name = input.name?.trim();
    if (!name) {
      throw new AppError(400, 'Office name is required');
    }

    const departmentIds = Array.from(new Set(input.departmentIds ?? []));
    await this.ensureDepartmentsExist(departmentIds);

    const office = await prisma.officeLocation.create({
      data: {
        name,
        address: input.address?.trim() || null,
        latitude: input.latitude,
        longitude: input.longitude,
        radiusMeter: input.radiusMeter,
        departments: {
          connect: departmentIds.map((id) => ({ id })),
        },
        attendanceSettings: {
          create: {
            checkInStart: parseTimeString(
              input.attendanceSetting?.checkInStart ?? DEFAULT_ATTENDANCE_HOURS.checkInStart,
            ),
            checkInEnd: parseTimeString(
              input.attendanceSetting?.checkInEnd ?? DEFAULT_ATTENDANCE_HOURS.checkInEnd,
            ),
            checkOutStart: parseTimeString(
              input.attendanceSetting?.checkOutStart ?? DEFAULT_ATTENDANCE_HOURS.checkOutStart,
            ),
            checkOutEnd: parseTimeString(
              input.attendanceSetting?.checkOutEnd ?? DEFAULT_ATTENDANCE_HOURS.checkOutEnd,
            ),
            lateAfter: parseTimeString(
              input.attendanceSetting?.lateAfter ?? DEFAULT_ATTENDANCE_HOURS.lateAfter,
            ),
            allowWeekend: Boolean(input.attendanceSetting?.allowWeekend),
          },
        },
      },
      include: {
        departments: this.departmentSelect,
        attendanceSettings: true,
      },
    });

    attendanceService.invalidateOfficeCache();
    return this.serialize(office);
  }

  // PATCH /offices/:officeId
  public async update(id: string, input: UpdateOfficeBody) {
    const office = await prisma.officeLocation.findUnique({ where: { id } });
    if (!office) {
      throw new AppError(404, 'Office location not found');
    }

    const departmentIds =
      input.departmentIds !== undefined ? Array.from(new Set(input.departmentIds)) : undefined;
    if (departmentIds !== undefined) {
      await this.ensureDepartmentsExist(departmentIds);
    }

    const data: Record<string, unknown> = {};

    if (input.name !== undefined) {
      const name = input.name.trim();
      if (!name) {
        throw new AppError(400, 'Office name is required');
      }
      data.name = name;
    }
    if (departmentIds !== undefined) {
      data.departments = { set: departmentIds.map((deptId) => ({ id: deptId })) };
    }
    if (input.address !== undefined) data.address = input.address.trim() || null;
    if (input.latitude !== undefined) data.latitude = input.latitude;
    if (input.longitude !== undefined) data.longitude = input.longitude;
    if (input.radiusMeter !== undefined) data.radiusMeter = input.radiusMeter;

    // Handle attendance setting update / upsert
    if (input.attendanceSetting !== undefined) {
      const existingSetting = await prisma.attendanceSetting.findFirst({
        where: { officeLocationId: id },
      });

      const settingData: any = {};
      if (input.attendanceSetting.checkInStart !== undefined) {
        settingData.checkInStart = parseTimeString(input.attendanceSetting.checkInStart);
      }
      if (input.attendanceSetting.checkInEnd !== undefined) {
        settingData.checkInEnd = parseTimeString(input.attendanceSetting.checkInEnd);
      }
      if (input.attendanceSetting.checkOutStart !== undefined) {
        settingData.checkOutStart = parseTimeString(input.attendanceSetting.checkOutStart);
      }
      if (input.attendanceSetting.checkOutEnd !== undefined) {
        settingData.checkOutEnd = parseTimeString(input.attendanceSetting.checkOutEnd);
      }
      if (input.attendanceSetting.lateAfter !== undefined) {
        settingData.lateAfter = parseTimeString(input.attendanceSetting.lateAfter);
      }
      if (input.attendanceSetting.allowWeekend !== undefined) {
        settingData.allowWeekend = Boolean(input.attendanceSetting.allowWeekend);
      }

      if (existingSetting) {
        await prisma.attendanceSetting.update({
          where: { id: existingSetting.id },
          data: settingData,
        });
      } else {
        await prisma.attendanceSetting.create({
          data: {
            officeLocationId: id,
            checkInStart: parseTimeString(
              input.attendanceSetting.checkInStart ?? DEFAULT_ATTENDANCE_HOURS.checkInStart,
            ),
            checkInEnd: parseTimeString(
              input.attendanceSetting.checkInEnd ?? DEFAULT_ATTENDANCE_HOURS.checkInEnd,
            ),
            checkOutStart: parseTimeString(
              input.attendanceSetting.checkOutStart ?? DEFAULT_ATTENDANCE_HOURS.checkOutStart,
            ),
            checkOutEnd: parseTimeString(
              input.attendanceSetting.checkOutEnd ?? DEFAULT_ATTENDANCE_HOURS.checkOutEnd,
            ),
            lateAfter: parseTimeString(
              input.attendanceSetting.lateAfter ?? DEFAULT_ATTENDANCE_HOURS.lateAfter,
            ),
            allowWeekend: Boolean(input.attendanceSetting.allowWeekend),
          },
        });
      }
    }

    const updated = await prisma.officeLocation.update({
      where: { id },
      data,
      include: {
        departments: this.departmentSelect,
        attendanceSettings: true,
      },
    });

    attendanceService.invalidateOfficeCache();
    return this.serialize(updated);
  }

  // DELETE /offices/:officeId
  public async remove(id: string) {
    const office = await prisma.officeLocation.findUnique({ where: { id } });
    if (!office) {
      throw new AppError(404, 'Office location not found');
    }

    try {
      await prisma.$transaction(async (tx) => {
        // Hapus attendanceSetting dan officeLocation secara atomik dalam satu transaksi (OPT-006)
        await tx.attendanceSetting.deleteMany({ where: { officeLocationId: id } });
        await tx.officeLocation.delete({ where: { id } });
      });
      attendanceService.invalidateOfficeCache();
    } catch (error: any) {
      if (error.code === 'P2003') {
        throw new AppError(
          409,
          'Tidak dapat menghapus kantor karena masih digunakan oleh data Absensi atau Penempatan Magang',
        );
      }
      throw error;
    }
  }

  /** Validasi batch seluruh departmentId dalam 1 query (menghilangkan N+1 loop). */
  private async ensureDepartmentsExist(departmentIds: string[]) {
    if (departmentIds.length === 0) return;

    const departments = await prisma.department.findMany({
      where: { id: { in: departmentIds } },
      select: { id: true, isActive: true },
    });

    if (departments.length !== departmentIds.length) {
      throw new AppError(404, 'Department not found');
    }

    if (departments.some((d) => !d.isActive)) {
      throw new AppError(409, 'Department is inactive');
    }
  }
}

export default new OfficeService();
