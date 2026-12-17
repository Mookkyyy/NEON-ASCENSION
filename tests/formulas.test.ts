import { describe, expect, it } from 'vitest';
import { bulkCost, maxAffordable, milestonesReached, nextMilestone, previousMilestone, unitCost } from '../src/core/formulas';
import { formatDuration, formatNumber } from '../src/core/format';

describe('coût des générateurs', () => {
  it('coût unitaire = base × 1,15^quantité', () => {
    expect(unitCost(15, 0)).toBe(15);
    expect(unitCost(15, 1)).toBeCloseTo(17.25);
    expect(unitCost(100, 10)).toBeCloseTo(100 * Math.pow(1.15, 10));
  });

  it('le coût cumulé est la somme exacte des coûts unitaires', () => {
    for (const owned of [0, 3, 27, 150]) {
      for (const count of [1, 10, 100]) {
        let sum = 0;
        for (let k = 0; k < count; k++) sum += unitCost(15, owned + k);
        expect(bulkCost(15, owned, count)).toBeCloseTo(sum, 6 - Math.log10(sum));
        expect(Math.abs(bulkCost(15, owned, count) - sum) / sum).toBeLessThan(1e-9);
      }
    }
    expect(bulkCost(15, 5, 0)).toBe(0);
  });

  it('achat max : le plus grand n abordable, jamais trop', () => {
    for (const budget of [0, 14, 15, 100, 1e4, 1e9, 1e30]) {
      for (const owned of [0, 12, 99]) {
        const n = maxAffordable(15, owned, budget);
        expect(bulkCost(15, owned, n)).toBeLessThanOrEqual(budget);
        expect(bulkCost(15, owned, n + 1)).toBeGreaterThan(budget);
      }
    }
  });

  it('budget exactement égal au coût cumulé', () => {
    const cost = bulkCost(165, 7, 10);
    expect(maxAffordable(165, 7, cost)).toBe(10);
  });
});

describe('paliers de bonus', () => {
  it('25, 50, 100 puis tous les 100', () => {
    expect(milestonesReached(0)).toBe(0);
    expect(milestonesReached(24)).toBe(0);
    expect(milestonesReached(25)).toBe(1);
    expect(milestonesReached(50)).toBe(2);
    expect(milestonesReached(100)).toBe(3);
    expect(milestonesReached(199)).toBe(3);
    expect(milestonesReached(200)).toBe(4);
    expect(milestonesReached(300)).toBe(5);
    expect(milestonesReached(450)).toBe(6);
  });

  it('prochain et précédent palier', () => {
    expect(nextMilestone(0)).toBe(25);
    expect(nextMilestone(25)).toBe(50);
    expect(nextMilestone(99)).toBe(100);
    expect(nextMilestone(100)).toBe(200);
    expect(nextMilestone(250)).toBe(300);
    expect(previousMilestone(10)).toBe(0);
    expect(previousMilestone(60)).toBe(50);
    expect(previousMilestone(250)).toBe(200);
  });
});

describe('formatage', () => {
  it('suffixes', () => {
    expect(formatNumber(0)).toBe('0');
    expect(formatNumber(12)).toBe('12');
    expect(formatNumber(0.25)).toBe('0.25');
    expect(formatNumber(8.1)).toBe('8.1');
    expect(formatNumber(42.56)).toBe('42.6');
    expect(formatNumber(512.7)).toBe('513');
    expect(formatNumber(1234)).toBe('1.23 K');
    expect(formatNumber(999_999)).toBe('1.00 M');
    expect(formatNumber(5.6e9)).toBe('5.60 B');
    expect(formatNumber(1e12)).toBe('1.00 T');
  });

  it('notation scientifique au-delà des suffixes ou sur option', () => {
    expect(formatNumber(1.5e70)).toBe('1.50e70');
    expect(formatNumber(123456789, 'scientific')).toBe('1.23e8');
    expect(formatNumber(9.999e8, 'scientific')).toBe('1.00e9');
  });

  it('durées', () => {
    expect(formatDuration(42)).toBe('42 s');
    expect(formatDuration(125)).toBe('2 min 05 s');
    expect(formatDuration(3725)).toBe('1 h 02 min');
    expect(formatDuration(90000)).toBe('1 j 1 h');
  });
});
