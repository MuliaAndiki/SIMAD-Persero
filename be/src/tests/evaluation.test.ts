import { describe, expect, it } from 'bun:test';
import evaluationService from '@/services/evaluation.service';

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
