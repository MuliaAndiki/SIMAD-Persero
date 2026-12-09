import prisma from '../../prisma/client';
import { BadRequestError, NotFoundError } from '@/http/error';
import type {
  CreateQuotaBody,
  DepartmentAvailabilityInfo,
  QuotaAvailabilityQuery,
  QuotaAvailabilityResult,
  QuotaOccupantItem,
  QuotaQuery,
  UpdateQuotaBody,
} from '@/types/quota.types';
import {
  addDaysUtc,
  calculateLockedEndDate,
  diffDaysUtc,
  formatIsoDateUtc,
  nextWorkdayUtc,
  parseIsoDateUtc,
} from '@/utils/duration.util';

interface OccupantInterval {
  departmentId: string | null;
  start: Date;
  end: Date;
}

/**
 * Mencari tanggal mulai hari kerja terdekat yang aman (bebas bentrok kuota kantor
 * dan alokasi departemen bila ditentukan) untuk durasi [reqStart, reqEnd].
 */
function findNextAvailableStartDate(params: {
  reqStart: Date;
  reqEnd: Date;
  officeCapacity: number;
  deptCapacity: number | null;
  departmentId: string | null;
  intervals: OccupantInterval[];
}): string | null {
  const { reqStart, reqEnd, officeCapacity, deptCapacity, departmentId, intervals } = params;
  if (officeCapacity <= 0) return null;
  if (deptCapacity !== null && deptCapacity <= 0) return null;

  const fallbackDays = Math.max(1, diffDaysUtc(reqStart, reqEnd));
  let candidateStart = nextWorkdayUtc(reqStart);
  const maxIterations = intervals.length + 10;

  for (let i = 0; i < maxIterations; i += 1) {
    const candidateEnd =
      calculateLockedEndDate(candidateStart, reqStart, reqEnd) ??
      addDaysUtc(candidateStart, fallbackDays);

    const officeOverlaps = intervals.filter(
      (item) => item.start <= candidateEnd && item.end >= candidateStart,
    );
    const deptOverlaps =
      deptCapacity !== null && departmentId
        ? officeOverlaps.filter((item) => item.departmentId === departmentId)
        : [];

    const officeFull = officeOverlaps.length >= officeCapacity;
    const deptFull = deptCapacity !== null && deptOverlaps.length >= deptCapacity;

    if (!officeFull && !deptFull) {
      return formatIsoDateUtc(candidateStart);
    }

    const blocking = deptFull && !officeFull ? deptOverlaps : officeOverlaps;
    let earliestEnd: Date | null = null;
    for (const item of blocking) {
      if (item.end >= candidateStart && (!earliestEnd || item.end < earliestEnd)) {
        earliestEnd = item.end;
      }
    }

    if (!earliestEnd) return null;
    const nextCandidate = nextWorkdayUtc(addDaysUtc(earliestEnd, 1));
    if (nextCandidate <= candidateStart) return null;
    candidateStart = nextCandidate;
  }

  return null;
}

class QuotaService {
  /**
   * Menambahkan kuota magang baru untuk Kantor dengan alokasi terbagi ke Departemen.
   */
  public async create(userId: string | undefined, payload: CreateQuotaBody) {
    const { officeLocationId, totalCapacity, notes, isActive, allocations = [] } = payload;

    const totalCap = Number(totalCapacity);
    if (totalCap <= 0) {
      throw new BadRequestError('Total kapasitas kuota kantor harus lebih dari 0');
    }

    // Validasi keberadaan kantor
    const office = await prisma.officeLocation.findUnique({
      where: { id: officeLocationId },
    });
    if (!office) {
      throw new NotFoundError('Lokasi kantor tidak ditemukan');
    }

    // Validasi kuota kantor belum ada
    const existing = await prisma.internshipQuota.findUnique({
      where: { officeLocationId },
    });
    if (existing) {
      throw new BadRequestError('Kuota untuk lokasi kantor ini sudah terdaftar. Silakan lakukan perubahan (edit).');
    }

    // Validasi alokasi departemen jika ada
    let totalAllocated = 0;
    const seenDeptIds = new Set<string>();

    for (const alloc of allocations) {
      if (seenDeptIds.has(alloc.departmentId)) {
        throw new BadRequestError('Terdapat departemen ganda dalam daftar alokasi kuota');
      }
      seenDeptIds.add(alloc.departmentId);

      const allocCap = Number(alloc.capacity);
      if (allocCap < 0) {
        throw new BadRequestError('Kapasitas alokasi departemen tidak boleh negatif');
      }
      totalAllocated += allocCap;
    }

    if (totalAllocated > totalCap) {
      throw new BadRequestError(
        `Total alokasi kuota departemen (${totalAllocated}) melebihi total kapasitas kuota kantor (${totalCap})`,
      );
    }

    // Validasi ID departemen ada di database
    if (allocations.length > 0) {
      const deptCount = await prisma.department.count({
        where: { id: { in: Array.from(seenDeptIds) } },
      });
      if (deptCount !== seenDeptIds.size) {
        throw new BadRequestError('Satu atau lebih departemen tidak ditemukan dalam sistem');
      }
    }

    const quota = await prisma.internshipQuota.create({
      data: {
        officeLocationId,
        totalCapacity: totalCap,
        notes: notes ?? null,
        isActive: isActive ?? true,
        createdBy: userId ?? null,
        departmentAllocations: {
          create: allocations.map((a) => ({
            departmentId: a.departmentId,
            capacity: Number(a.capacity),
            notes: a.notes ?? null,
          })),
        },
      },
      include: {
        officeLocation: { select: { id: true, name: true } },
        departmentAllocations: {
          include: {
            department: { select: { id: true, name: true, code: true } },
          },
        },
      },
    });

    return quota;
  }

  /**
   * Mengambil daftar alokasi kuota kantor dengan pagination, filter, dan data alokasi departemen.
   */
  public async list(query: QuotaQuery) {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 10;
    const skip = (page - 1) * limit;

    const where: any = {};

    if (query.officeLocationId) {
      where.officeLocationId = query.officeLocationId;
    }

    if (query.departmentId) {
      where.departmentAllocations = {
        some: { departmentId: query.departmentId },
      };
    }

    if (query.isActive !== undefined) {
      where.isActive = String(query.isActive) === 'true';
    }

    const [total, items] = await Promise.all([
      prisma.internshipQuota.count({ where }),
      prisma.internshipQuota.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ createdAt: 'desc' }],
        include: {
          officeLocation: { select: { id: true, name: true, address: true } },
          departmentAllocations: {
            include: {
              department: { select: { id: true, name: true, code: true } },
            },
          },
        },
      }),
    ]);

    return {
      data: items,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Mengambil detail alokasi kuota berdasarkan ID.
   */
  public async getById(id: string) {
    const quota = await prisma.internshipQuota.findUnique({
      where: { id },
      include: {
        officeLocation: { select: { id: true, name: true, address: true } },
        departmentAllocations: {
          include: {
            department: { select: { id: true, name: true, code: true } },
          },
        },
      },
    });

    if (!quota) {
      throw new NotFoundError('Data kuota magang tidak ditemukan');
    }

    return quota;
  }

  /**
   * Memperbarui data kuota kantor dan alokasi departemen di dalamnya.
   */
  public async update(id: string, payload: UpdateQuotaBody) {
    const existing = await this.getById(id);

    const updateData: any = {};
    const newTotalCap =
      payload.totalCapacity !== undefined ? Number(payload.totalCapacity) : existing.totalCapacity;

    if (newTotalCap <= 0) {
      throw new BadRequestError('Total kapasitas kuota kantor harus lebih dari 0');
    }
    updateData.totalCapacity = newTotalCap;

    if (payload.notes !== undefined) {
      updateData.notes = payload.notes;
    }

    if (payload.isActive !== undefined) {
      updateData.isActive = Boolean(payload.isActive);
    }

    // Jika ada pembaruan alokasi departemen
    if (payload.allocations !== undefined) {
      let totalAllocated = 0;
      const seenDeptIds = new Set<string>();

      for (const alloc of payload.allocations) {
        if (seenDeptIds.has(alloc.departmentId)) {
          throw new BadRequestError('Terdapat departemen ganda dalam daftar alokasi kuota');
        }
        seenDeptIds.add(alloc.departmentId);
        const allocCap = Number(alloc.capacity);
        if (allocCap < 0) {
          throw new BadRequestError('Kapasitas alokasi departemen tidak boleh negatif');
        }
        totalAllocated += allocCap;
      }

      if (totalAllocated > newTotalCap) {
        throw new BadRequestError(
          `Total alokasi kuota departemen (${totalAllocated}) melebihi total kapasitas kuota kantor (${newTotalCap})`,
        );
      }

    }

    // Satukan pembaruan kuota & alokasi departemen dalam 1 transaksi dengan advisory lock
    // yang sama dengan ApplicationService.approve() agar bebas race condition.
    const updated = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`quota_${existing.officeLocationId}`}))`;

      if (payload.allocations !== undefined) {
        await tx.quotaDepartmentAllocation.deleteMany({ where: { quotaId: id } });
        if (payload.allocations.length > 0) {
          await tx.quotaDepartmentAllocation.createMany({
            data: payload.allocations.map((a) => ({
              quotaId: id,
              departmentId: a.departmentId,
              capacity: Number(a.capacity),
              notes: a.notes ?? null,
            })),
          });
        }
      }

      return tx.internshipQuota.update({
        where: { id },
        data: updateData,
        include: {
          officeLocation: { select: { id: true, name: true, address: true } },
          departmentAllocations: {
            include: {
              department: { select: { id: true, name: true, code: true } },
            },
          },
        },
      });
    });

    return updated;
  }

  /**
   * Menghapus kuota kantor.
   */
  public async remove(id: string) {
    await this.getById(id);

    const count = await prisma.internship.count({
      where: { quotaId: id },
    });

    if (count > 0) {
      return prisma.internshipQuota.update({
        where: { id },
        data: { isActive: false },
      });
    }

    return prisma.internshipQuota.delete({
      where: { id },
    });
  }

  /**
   * Memeriksa ketersediaan slot magang kantor dan alokasi departemen.
   * Mendukung pengecekan untuk satu kantor spesifik atau seluruh kantor se-PLN.
   * Slot dihitung secara dinamis dari kapasitas tetap dikurangi peserta magang yang sedang aktif / masuk.
   */
  public async checkAvailability(params: QuotaAvailabilityQuery): Promise<QuotaAvailabilityResult> {
    const { officeLocationId, departmentId, startDate, endDate, includeOccupants } = params;
    const shouldIncludeOccupants =
      includeOccupants === true || String(includeOccupants) === 'true';

    let reqStart: Date | undefined;
    let reqEnd: Date | undefined;

    if (startDate && endDate) {
      reqStart = parseIsoDateUtc(startDate) ?? undefined;
      reqEnd = parseIsoDateUtc(endDate) ?? undefined;
      if (!reqStart || !reqEnd || reqStart >= reqEnd) {
        throw new BadRequestError('Tanggal mulai magang harus sebelum tanggal selesai');
      }
    }

    // Kasus 1: Pengecekan seluruh kantor jika officeLocationId tidak dispesifikasikan
    if (!officeLocationId || officeLocationId === 'ALL') {
      const activeQuotas = await prisma.internshipQuota.findMany({
        where: { isActive: true },
        include: {
          officeLocation: { select: { id: true, name: true } },
          departmentAllocations: {
            include: {
              department: { select: { id: true, name: true, code: true } },
            },
          },
        },
      });

      const officeIds = activeQuotas.map((q) => q.officeLocationId);
      const internshipWhere: any = {
        officeLocationId: { in: officeIds },
        status: { in: ['PENDING', 'ACTIVE'] },
      };
      if (reqStart && reqEnd) {
        internshipWhere.actualStartDate = { lte: reqEnd };
        internshipWhere.actualEndDate = { gte: reqStart };
      }

      // Single grouped count + earliest actualEndDate across all offices & departments (OPT-008)
      const groupedCounts = officeIds.length > 0
        ? await prisma.internship.groupBy({
            by: ['officeLocationId', 'departmentId'],
            where: internshipWhere,
            _count: { _all: true },
            _min: { actualEndDate: true },
          })
        : [];

      const officeOccupancyMap = new Map<string, number>();
      const officeEarliestEndMap = new Map<string, Date>();
      const deptOccupancyMap = new Map<string, number>();
      const deptEarliestEndMap = new Map<string, Date>();

      for (const row of groupedCounts) {
        const offId = row.officeLocationId;
        const count = row._count._all;
        const minEnd = row._min?.actualEndDate ?? null;
        if (offId) {
          officeOccupancyMap.set(offId, (officeOccupancyMap.get(offId) ?? 0) + count);
          if (minEnd) {
            const cur = officeEarliestEndMap.get(offId);
            if (!cur || minEnd < cur) officeEarliestEndMap.set(offId, minEnd);
          }
          if (row.departmentId) {
            const deptKey = `${offId}:${row.departmentId}`;
            deptOccupancyMap.set(deptKey, count);
            if (minEnd) deptEarliestEndMap.set(deptKey, minEnd);
          }
        }
      }

      let globalCapacity = 0;
      let globalOccupied = 0;
      let globalAvailable = 0;

      const officeResults = activeQuotas.map((quota) => {
        const officeOccupied = officeOccupancyMap.get(quota.officeLocationId) ?? 0;
        const officeAvailable = Math.max(0, quota.totalCapacity - officeOccupied);

        globalCapacity += quota.totalCapacity;
        globalOccupied += officeOccupied;
        globalAvailable += officeAvailable;

        const departmentBreakdown: DepartmentAvailabilityInfo[] = quota.departmentAllocations.map((alloc) => {
          const deptKey = `${quota.officeLocationId}:${alloc.departmentId}`;
          const deptOccupied = deptOccupancyMap.get(deptKey) ?? 0;
          const deptAvailable = Math.max(0, alloc.capacity - deptOccupied);
          const deptMinEnd = deptEarliestEndMap.get(deptKey);

          return {
            departmentId: alloc.departmentId,
            departmentName: alloc.department.name ?? 'Departemen',
            departmentCode: alloc.department.code,
            allocatedCapacity: alloc.capacity,
            occupied: deptOccupied,
            available: Math.min(deptAvailable, officeAvailable),
            ...(shouldIncludeOccupants
              ? { earliestEndDate: deptMinEnd ? formatIsoDateUtc(deptMinEnd) : null }
              : {}),
          };
        });

        const officeMinEnd = officeEarliestEndMap.get(quota.officeLocationId);

        return {
          officeLocationId: quota.officeLocationId,
          officeName: quota.officeLocation?.name ?? 'Kantor PLN',
          totalCapacity: quota.totalCapacity,
          totalOccupied: officeOccupied,
          totalAvailable: officeAvailable,
          isAvailable: officeAvailable > 0,
          ...(shouldIncludeOccupants
            ? { earliestEndDate: officeMinEnd ? formatIsoDateUtc(officeMinEnd) : null }
            : {}),
          departments: departmentBreakdown,
        };
      });

      return {
        totalCapacity: globalCapacity,
        totalOccupied: globalOccupied,
        totalAvailable: globalAvailable,
        isAvailable: globalAvailable > 0,
        offices: officeResults,
      };
    }

    // Kasus 2: Pengecekan kantor spesifik
    const quota = await prisma.internshipQuota.findUnique({
      where: {
        officeLocationId,
      },
      include: {
        officeLocation: { select: { id: true, name: true } },
        departmentAllocations: {
          include: {
            department: { select: { id: true, name: true, code: true } },
          },
        },
      },
    });

    if (!quota || !quota.isActive) {
      return {
        officeLocationId,
        totalCapacity: 0,
        totalOccupied: 0,
        totalAvailable: 0,
        isAvailable: false,
        departments: [],
      };
    }

    const internshipWhere: any = {
      officeLocationId,
      status: { in: ['PENDING', 'ACTIVE'] },
    };

    if (reqStart && reqEnd) {
      internshipWhere.actualStartDate = { lte: reqEnd };
      internshipWhere.actualEndDate = { gte: reqStart };
    }

    // Single grouped count by departmentId for this office (OPT-008)
    const groupedCounts = await prisma.internship.groupBy({
      by: ['departmentId'],
      where: internshipWhere,
      _count: { _all: true },
    });

    let totalOfficeOccupied = 0;
    const deptOccupancyMap = new Map<string, number>();

    for (const row of groupedCounts) {
      const count = row._count._all;
      totalOfficeOccupied += count;
      if (row.departmentId) {
        deptOccupancyMap.set(row.departmentId, count);
      }
    }

    const totalAvailable = Math.max(0, quota.totalCapacity - totalOfficeOccupied);

    // Hitung okupansi & ketersediaan per departemen yang dialokasikan
    const departmentBreakdown: DepartmentAvailabilityInfo[] = quota.departmentAllocations.map((alloc) => {
      const deptOccupied = deptOccupancyMap.get(alloc.departmentId) ?? 0;
      const deptAvailable = Math.max(0, alloc.capacity - deptOccupied);

      return {
        departmentId: alloc.departmentId,
        departmentName: alloc.department.name ?? 'Departemen',
        departmentCode: alloc.department.code,
        allocatedCapacity: alloc.capacity,
        occupied: deptOccupied,
        available: Math.min(deptAvailable, totalAvailable),
      };
    });

    // 3. Jika meminta department spesifik
    let hasDepartmentAllocation: boolean | undefined;
    let specificDeptCap: number | undefined;
    let specificDeptOcc: number | undefined;
    let specificDeptAvail: number | undefined;

    if (departmentId) {
      const match = departmentBreakdown.find((d) => d.departmentId === departmentId);
      if (match) {
        hasDepartmentAllocation = true;
        specificDeptCap = match.allocatedCapacity;
        specificDeptOcc = match.occupied;
        specificDeptAvail = match.available;
      } else {
        hasDepartmentAllocation = false;
        specificDeptCap = 0;
        specificDeptOcc = deptOccupancyMap.get(departmentId) ?? 0;
        specificDeptAvail = 0;
      }
    }

    const isAvailable = departmentId
      ? hasDepartmentAllocation
        ? (specificDeptAvail ?? 0) > 0
        : totalAvailable > 0
      : totalAvailable > 0;

    // 4. Opsional: muat daftar peserta magang aktif/terjadwal beserta tanggal keluar & saran tanggal aman
    let occupants: QuotaOccupantItem[] | undefined;
    let earliestEndDate: string | null | undefined;
    let nextAvailableDate: string | null | undefined;
    let departmentEarliestEndDate: string | null | undefined;
    let departmentNextAvailableDate: string | null | undefined;

    if (shouldIncludeOccupants) {
      const activeInternships = await prisma.internship.findMany({
        where: {
          officeLocationId,
          status: { in: ['PENDING', 'ACTIVE'] },
          actualStartDate: { not: null },
          actualEndDate: { not: null },
        },
        orderBy: [{ actualEndDate: 'asc' }, { actualStartDate: 'asc' }],
        select: {
          id: true,
          status: true,
          departmentId: true,
          actualStartDate: true,
          actualEndDate: true,
          department: { select: { id: true, name: true, code: true } },
          internProfile: {
            select: {
              studentNumber: true,
              user: { select: { fullName: true } },
            },
          },
        },
      });

      const intervals: OccupantInterval[] = [];
      occupants = [];

      for (const row of activeInternships) {
        const start = parseIsoDateUtc(row.actualStartDate);
        const end = parseIsoDateUtc(row.actualEndDate);
        if (!start || !end) continue;

        intervals.push({ departmentId: row.departmentId, start, end });
        const overlapsRequestedPeriod =
          reqStart && reqEnd ? start <= reqEnd && end >= reqStart : true;

        occupants.push({
          internshipId: row.id,
          internName: row.internProfile?.user?.fullName ?? 'Peserta Magang',
          studentNumber: row.internProfile?.studentNumber ?? null,
          departmentId: row.departmentId ?? null,
          departmentName: row.department?.name ?? 'Tanpa Departemen',
          departmentCode: row.department?.code ?? null,
          status: row.status === 'ACTIVE' ? 'ACTIVE' : 'PENDING',
          actualStartDate: formatIsoDateUtc(start),
          actualEndDate: formatIsoDateUtc(end),
          overlapsRequestedPeriod,
        });
      }

      const overlappingAll = occupants.filter((o) => o.overlapsRequestedPeriod);
      earliestEndDate = overlappingAll[0]?.actualEndDate ?? null;

      if (reqStart && reqEnd) {
        nextAvailableDate =
          totalAvailable > 0
            ? formatIsoDateUtc(reqStart)
            : findNextAvailableStartDate({
                reqStart,
                reqEnd,
                officeCapacity: quota.totalCapacity,
                deptCapacity: null,
                departmentId: null,
                intervals,
              });

        // Lengkapi earliestEndDate & nextAvailableDate per departemen
        for (const deptInfo of departmentBreakdown) {
          const deptOverlaps = overlappingAll.filter((o) => o.departmentId === deptInfo.departmentId);
          deptInfo.earliestEndDate = deptOverlaps[0]?.actualEndDate ?? null;
          deptInfo.nextAvailableDate =
            deptInfo.available > 0
              ? formatIsoDateUtc(reqStart)
              : findNextAvailableStartDate({
                  reqStart,
                  reqEnd,
                  officeCapacity: quota.totalCapacity,
                  deptCapacity: deptInfo.allocatedCapacity,
                  departmentId: deptInfo.departmentId,
                  intervals,
                });
        }

        if (departmentId) {
          const selectedDeptInfo = departmentBreakdown.find((d) => d.departmentId === departmentId);
          if (selectedDeptInfo) {
            departmentEarliestEndDate = selectedDeptInfo.earliestEndDate ?? null;
            departmentNextAvailableDate = selectedDeptInfo.nextAvailableDate ?? null;
          } else {
            departmentEarliestEndDate = earliestEndDate;
            departmentNextAvailableDate = nextAvailableDate;
          }
        }
      }
    }

    return {
      officeLocationId,
      officeName: quota.officeLocation?.name ?? undefined,
      totalCapacity: quota.totalCapacity,
      totalOccupied: totalOfficeOccupied,
      totalAvailable,
      isAvailable,
      quotaId: quota.id,
      departmentId,
      hasDepartmentAllocation,
      departmentCapacity: specificDeptCap,
      departmentOccupied: specificDeptOcc,
      departmentAvailable: specificDeptAvail,
      ...(shouldIncludeOccupants
        ? {
            earliestEndDate,
            nextAvailableDate,
            departmentEarliestEndDate,
            departmentNextAvailableDate,
            occupants,
          }
        : {}),
      departments: departmentBreakdown,
    };
  }
}

export default new QuotaService();
