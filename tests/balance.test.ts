// Jalons d'équilibrage mesurés par le bot (scripts/bot.ts).
import { describe as suite, expect, it } from 'vitest';
import { playCampaign, playRun } from '../scripts/bot';

suite('équilibrage (bot)', () => {
  it('respecte les jalons de la première run', () => {
    const { milestones: m } = playRun(100 * 60);
    expect(m.firstGenerator!).toBeLessThan(30);
    expect(m.clicker!).toBeGreaterThan(3 * 60);
    expect(m.clicker!).toBeLessThan(8 * 60);
    expect(m.firstAI!).toBeGreaterThan(12 * 60);
    expect(m.firstAI!).toBeLessThan(28 * 60);
    expect(m.fragments10!).toBeGreaterThan(55 * 60);
    expect(m.fragments10!).toBeLessThan(95 * 60);
  }, 120_000);

  it('débloque le Noyau de scripts après 3 ou 4 Singularités', () => {
    const c = playCampaign(6);
    expect(c.scriptCoreAfter).not.toBeNull();
    expect(c.scriptCoreAfter!).toBeGreaterThanOrEqual(3);
    expect(c.scriptCoreAfter!).toBeLessThanOrEqual(4);
  }, 300_000);
});
