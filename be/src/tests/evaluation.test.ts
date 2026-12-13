import { afterEach, describe, expect, it, mock, spyOn } from 'bun:test';
import evaluationService from '@/services/evaluation.service';
import notificationService from '@/services/notification.service';
import prisma from '../../prisma/client';

describe('Evaluation Service & Scoring Formula (TASK-4.6 / TASK-5.1)', () => {
  it('should accurately calculate grade A for high performers (>= 85)', () => {
    const result = evaluationService.calculateScoreAndGrade({
      disciplineScore: 90,
      responsibilityScore: 95,
      teamworkScore: 88,
      communicationScore: 92,
      technicalScore: 90,
      initiativeScore: 85,
    });
    expect(result.finalScore).toBe(90);
    expect(result.grade).toBe('A');
    expect(result.gradePredicate).toBe('SANGAT KOMPETEN');
  });

  it('should accurately calculate grade B for scores between 75 and 84.99', () => {
    const result = evaluationService.calculateScoreAndGrade({
      disciplineScore: 80,
      responsibilityScore: 75,
      teamworkScore: 78,
      communicationScore: 82,
      technicalScore: 76,
      initiativeScore: 77,
    });
    expect(result.finalScore).toBe(78);
    expect(result.grade).toBe('B');
    expect(result.gradePredicate).toBe('KOMPETEN');
  });

  it('should accurately calculate grade C for scores between 60 and 74.99', () => {
    const result = evaluationService.calculateScoreAndGrade({
      disciplineScore: 70,
      responsibilityScore: 65,
      teamworkScore: 60,
      communicationScore: 66,
      technicalScore: 61,
      initiativeScore: 62,
    });
    expect(result.finalScore).toBe(64);
    expect(result.grade).toBe('C');
    expect(result.gradePredicate).toBe('CUKUP KOMPETEN');
  });

  it('should accurately calculate grade D for scores between 50 and 59.99', () => {
    const result = evaluationService.calculateScoreAndGrade({
      disciplineScore: 55,
      responsibilityScore: 50,
      teamworkScore: 58,
      communicationScore: 59,
      technicalScore: 52,
      initiativeScore: 56,
    });
    expect(result.finalScore).toBe(55);
    expect(result.grade).toBe('D');
    expect(result.gradePredicate).toBe('KURANG KOMPETEN');
  });

  it('should accurately calculate grade E for scores below 50', () => {
    const result = evaluationService.calculateScoreAndGrade({
      disciplineScore: 40,
      responsibilityScore: 45,
      teamworkScore: 30,
      communicationScore: 40,
      technicalScore: 42,
      initiativeScore: 35,
    });
    expect(result.finalScore).toBe(38.67);
    expect(result.grade).toBe('E');
    expect(result.gradePredicate).toBe('TIDAK KOMPETEN');
  });

  it('should handle exact production grade boundaries properly', () => {
    const uniform = (score: number) =>
      evaluationService.calculateScoreAndGrade({
        disciplineScore: score,
        responsibilityScore: score,
        teamworkScore: score,
        communicationScore: score,
        technicalScore: score,
        initiativeScore: score,
      }).grade;

    expect(uniform(85.0)).toBe('A');
    expect(uniform(84.99)).toBe('B');
    expect(uniform(75.0)).toBe('B');
    expect(uniform(74.99)).toBe('C');
    expect(uniform(60.0)).toBe('C');
    expect(uniform(59.99)).toBe('D');
    expect(uniform(50.0)).toBe('D');
    expect(uniform(49.99)).toBe('E');
  });
});

describe('Attendance-Derived Discipline Score Formula', () => {
  it('scores 100 when all workdays are on time and ignores weekends/holidays', () => {
    const breakdown = evaluationService.computeDisciplineScoreFromAttendances([
      { attendanceDate: '2026-11-02T00:00:00.000Z', attendanceStatus: 'COMPLETED', checkInStatus: 'PRESENT' },
      { attendanceDate: '2026-11-03T00:00:00.000Z', attendanceStatus: 'PRESENT', checkInStatus: 'PRESENT' },
      { attendanceDate: '2026-11-07T00:00:00.000Z', attendanceStatus: 'WEEKEND', checkInStatus: null },
      { attendanceDate: '2026-11-10T00:00:00.000Z', attendanceStatus: 'HOLIDAY', checkInStatus: null },
    ]);

    expect(breakdown.disciplineScore).toBe(100);
    expect(breakdown.totalWorkdays).toBe(2);
    expect(breakdown.onTimeCount).toBe(2);
    expect(breakdown.lateCount).toBe(0);
    expect(breakdown.absentCount).toBe(0);
    expect(breakdown.isLocked).toBe(true);
  });

  it('weights on-time 100%, late 75% (including COMPLETED with LATE check-in), and absent/invalid/pending 0%', () => {
    const breakdown = evaluationService.computeDisciplineScoreFromAttendances([
      // 2 on-time -> 2.0
      { attendanceDate: '2026-11-02T00:00:00.000Z', attendanceStatus: 'COMPLETED', checkInStatus: 'PRESENT' },
      { attendanceDate: '2026-11-03T00:00:00.000Z', attendanceStatus: 'PRESENT', checkInStatus: 'PRESENT' },
      // 2 late -> 1.5
      { attendanceDate: '2026-11-04T00:00:00.000Z', attendanceStatus: 'LATE', checkInStatus: 'LATE' },
      { attendanceDate: '2026-11-05T00:00:00.000Z', attendanceStatus: 'COMPLETED', checkInStatus: 'LATE' },
      // 3 zero-weight (absent, invalid, pending review) -> 0
      { attendanceDate: '2026-11-06T00:00:00.000Z', attendanceStatus: 'ABSENT', checkInStatus: null },
      { attendanceDate: '2026-11-09T00:00:00.000Z', attendanceStatus: 'INVALID', checkInStatus: 'INVALID' },
      { attendanceDate: '2026-11-10T00:00:00.000Z', attendanceStatus: 'PENDING_REVIEW', checkInStatus: 'PENDING_REVIEW' },
    ]);

    // (2 * 1.0 + 2 * 0.75) / 7 * 100 = 3.5 / 7 * 100 = 50
    expect(breakdown.totalWorkdays).toBe(7);
    expect(breakdown.onTimeCount).toBe(2);
    expect(breakdown.lateCount).toBe(2);
    expect(breakdown.absentCount).toBe(1);
    expect(breakdown.invalidCount).toBe(1);
    expect(breakdown.pendingReviewCount).toBe(1);
    expect(breakdown.disciplineScore).toBe(50);
  });

  it('excludes future pre-generated attendance rows when cutoffDate is provided', () => {
    const cutoffDate = new Date('2026-11-04T00:00:00.000Z');
    const breakdown = evaluationService.computeDisciplineScoreFromAttendances(
      [
        { attendanceDate: '2026-11-02T00:00:00.000Z', attendanceStatus: 'COMPLETED', checkInStatus: 'PRESENT' },
        { attendanceDate: '2026-11-03T00:00:00.000Z', attendanceStatus: 'LATE', checkInStatus: 'LATE' },
        // Future rows that must be excluded
        { attendanceDate: '2026-11-05T00:00:00.000Z', attendanceStatus: 'ABSENT', checkInStatus: null },
        { attendanceDate: '2026-11-06T00:00:00.000Z', attendanceStatus: 'ABSENT', checkInStatus: null },
      ],
      { cutoffDate },
    );

    // (1 + 0.75) / 2 * 100 = 87.5
    expect(breakdown.totalWorkdays).toBe(2);
    expect(breakdown.disciplineScore).toBe(87.5);
  });

  it('returns 0 when there are no workday attendance records', () => {
    const breakdown = evaluationService.computeDisciplineScoreFromAttendances([
      { attendanceDate: '2026-11-07T00:00:00.000Z', attendanceStatus: 'WEEKEND', checkInStatus: null },
    ]);

    expect(breakdown.totalWorkdays).toBe(0);
    expect(breakdown.disciplineScore).toBe(0);
  });
});

function stubPrismaProp(
  prop: 'internship' | 'attendance' | 'internshipEvaluation' | '$transaction',
  value: unknown,
  restorers: Array<() => void>,
) {
  const prismaRecord = prisma as unknown as Record<string, unknown>;
  const hasOwn = Object.prototype.hasOwnProperty.call(prismaRecord, prop);
  const original = prismaRecord[prop];
  Object.defineProperty(prismaRecord, prop, {
    value,
    configurable: true,
    writable: true,
  });
  restorers.push(() => {
    if (hasOwn) {
      Object.defineProperty(prismaRecord, prop, {
        value: original,
        configurable: true,
        writable: true,
      });
    } else {
      delete prismaRecord[prop];
    }
  });
}

describe('Server-Side Discipline Lock, FINAL Immutability & Supervisor Authorization', () => {
  const restorers: Array<() => void> = [];

  afterEach(() => {
    while (restorers.length > 0) {
      restorers.pop()?.();
    }
    mock.restore();
  });

  it('saveDraft ignores client-supplied disciplineScore and enforces attendance-derived score', async () => {
    stubPrismaProp(
      'internship',
      {
        findUnique: async () => ({
          id: 'intern-1',
          status: 'COMPLETED',
          supervisorAssignments: [{ supervisorId: 'sup-1', isActive: true }],
          evaluation: null,
        }),
      },
      restorers,
    );

    stubPrismaProp(
      'attendance',
      {
        findMany: async () => [
          {
            internshipId: 'intern-1',
            attendanceDate: new Date('2026-11-02T00:00:00.000Z'),
            attendanceStatus: 'LATE',
            checkInStatus: 'LATE',
          },
          {
            internshipId: 'intern-1',
            attendanceDate: new Date('2026-11-03T00:00:00.000Z'),
            attendanceStatus: 'COMPLETED',
            checkInStatus: 'LATE',
          },
        ],
      },
      restorers,
    );

    let capturedData: any = null;
    stubPrismaProp(
      'internshipEvaluation',
      {
        upsert: async (args: any) => {
          capturedData = args.create;
          return { id: 'eval-1', ...args.create };
        },
      },
      restorers,
    );

    const result = await evaluationService.saveDraft('intern-1', 'sup-1', {
      disciplineScore: 100, // tampered by client; must be ignored!
      responsibilityScore: 90,
      teamworkScore: 90,
      communicationScore: 90,
      technicalScore: 90,
      initiativeScore: 90,
      comments: 'Bagus',
    });

    // Actual disciplineScore from 2 late days = 75
    // Final score = (75 + 90*5) / 6 = 525 / 6 = 87.5 (Grade A)
    expect(capturedData.disciplineScore).toBe(75);
    expect(capturedData.finalScore).toBe(87.5);
    expect(result.disciplineScore).toBe(75);
    expect(result.finalScore).toBe(87.5);
    expect(result.grade).toBe('A');
    expect(result.attendanceSummary.isLocked).toBe(true);
    expect(result.attendanceSummary.lateCount).toBe(2);
  });

  it('saveDraft rejects modifying an evaluation that is already FINAL', async () => {
    stubPrismaProp(
      'internship',
      {
        findUnique: async () => ({
          id: 'intern-1',
          status: 'COMPLETED',
          supervisorAssignments: [{ supervisorId: 'sup-1', isActive: true }],
          evaluation: { id: 'eval-1', status: 'FINAL' },
        }),
      },
      restorers,
    );

    await expect(
      evaluationService.saveDraft('intern-1', 'sup-1', {
        responsibilityScore: 80,
        teamworkScore: 80,
        communicationScore: 80,
        technicalScore: 80,
        initiativeScore: 80,
      }),
    ).rejects.toThrow('sudah difinalisasi');
  });

  it('submit enforces attendance-derived disciplineScore and does not overwrite GENERATED certificate', async () => {
    stubPrismaProp(
      'internship',
      {
        findUnique: async () => ({
          id: 'intern-2',
          status: 'COMPLETED',
          internProfile: { user: { id: 'user-intern-2', fullName: 'Budi' } },
          supervisorAssignments: [{ supervisorId: 'sup-1', isActive: true }],
          certificate: { id: 'cert-1', approvalStatus: 'GENERATED' },
          evaluation: null,
        }),
      },
      restorers,
    );

    stubPrismaProp(
      'attendance',
      {
        findMany: async () => [
          {
            internshipId: 'intern-2',
            attendanceDate: new Date('2026-11-02T00:00:00.000Z'),
            attendanceStatus: 'COMPLETED',
            checkInStatus: 'PRESENT',
          },
          {
            internshipId: 'intern-2',
            attendanceDate: new Date('2026-11-03T00:00:00.000Z'),
            attendanceStatus: 'ABSENT',
            checkInStatus: null,
          },
        ],
      },
      restorers,
    );

    let certUpdated = false;
    let submittedCreate: any = null;
    stubPrismaProp(
      '$transaction',
      async (fn: any) =>
        fn({
          internshipEvaluation: {
            upsert: async (args: any) => {
              submittedCreate = args.create;
              return { id: 'eval-2', ...args.create };
            },
          },
          certificate: {
            update: async () => {
              certUpdated = true;
            },
          },
        }),
      restorers,
    );

    spyOn(notificationService, 'send').mockResolvedValue(null as any);

    const res = await evaluationService.submit('intern-2', 'sup-1', {
      disciplineScore: 99, // tampered; actual attendance is 1 on-time + 1 absent = 50
      responsibilityScore: 80,
      teamworkScore: 80,
      communicationScore: 80,
      technicalScore: 80,
      initiativeScore: 80,
    });

    // (50 + 400) / 6 = 75 -> Grade B
    expect(submittedCreate.disciplineScore).toBe(50);
    expect(submittedCreate.finalScore).toBe(75);
    expect(submittedCreate.grade).toBe('B');
    expect(res.disciplineScore).toBe(50);
    expect(res.gradePredicate).toBe('KOMPETEN');
    expect(certUpdated).toBe(false);
  });

  it('getByInternshipId blocks an unassigned supervisor (403 Forbidden)', async () => {
    stubPrismaProp(
      'internshipEvaluation',
      {
        findUnique: async () => null,
      },
      restorers,
    );
    stubPrismaProp(
      'internship',
      {
        findUnique: async () => ({
          id: 'intern-3',
          status: 'COMPLETED',
          internProfile: { user: { id: 'user-intern-3', fullName: 'Citra', email: 'c@test.id' } },
          department: { id: 'dept-1', name: 'TI', code: 'TI' },
          officeLocation: { id: 'off-1', name: 'UID Aceh' },
          supervisorAssignments: [{ supervisorId: 'sup-owner' }],
        }),
      },
      restorers,
    );

    await expect(
      evaluationService.getByInternshipId('intern-3', 'sup-other', ['supervisor']),
    ).rejects.toThrow('bukan supervisor');
  });
});
