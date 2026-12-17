import { describe, expect, it } from 'vitest';
import { assignAI, buyGenerator, buyUpgrade, click, isGeneratorVisible } from '../src/core/actions';
import { prestigeGain, doPrestige, fluxForNextFragment } from '../src/core/prestige';
import { computeRates } from '../src/core/production';
import { createInitialState } from '../src/core/state';
import { GENERATORS } from '../src/data/generators';

describe('production', () => {
  it('rien au départ, 1 ⚡ par clic', () => {
    const s = createInitialState(0);
    const r = computeRates(s);
    expect(r.flux).toBe(0);
    expect(r.clickValue).toBe(1);
    expect(click(s)).toBe(1);
    expect(s.flux).toBe(1);
    expect(s.stats.manualClicks).toBe(1);
  });

  it('production = base × quantité × paliers × améliorations × IA', () => {
    const s = createInitialState(0);
    s.generators[0].owned = 10;
    expect(computeRates(s).flux).toBeCloseTo(GENERATORS[0].baseProd * 10);
    s.generators[0].owned = 25; // 1 palier : ×2
    expect(computeRates(s).flux).toBeCloseTo(GENERATORS[0].baseProd * 25 * 2);
    s.upgrades['gen0_0'] = true; // ×2
    expect(computeRates(s).flux).toBeCloseTo(GENERATORS[0].baseProd * 25 * 4);
    s.generators[0].ai = true; // ×2
    expect(computeRates(s).flux).toBeCloseTo(GENERATORS[0].baseProd * 25 * 8);
  });

  it('chaque Fragment gagné donne +2 %', () => {
    const s = createInitialState(0);
    s.generators[1].owned = 10;
    const base = computeRates(s).flux;
    s.fragmentsEarned = 50;
    expect(computeRates(s).flux).toBeCloseTo(base * 2);
    // Le solde dépensé ne compte pas : seuls les Fragments gagnés.
    s.fragments = 0;
    expect(computeRates(s).flux).toBeCloseTo(base * 2);
  });

  it('le clic peut rapporter un % de la production', () => {
    const s = createInitialState(0);
    s.generators[1].owned = 10;
    s.upgrades['clickpct_0'] = true;
    const r = computeRates(s);
    expect(r.clickValue).toBeCloseTo(1 + 0.01 * r.flux);
  });

  it('chaque palier coûte et produit environ 10 à 12 fois plus que le précédent', () => {
    for (let i = 1; i < GENERATORS.length; i++) {
      const costRatio = GENERATORS[i].baseCost / GENERATORS[i - 1].baseCost;
      expect(costRatio).toBeGreaterThan(10);
      expect(costRatio).toBeLessThan(13.5);
    }
  });

  it('un générateur se dévoile quand le précédent est acheté', () => {
    const s = createInitialState(0);
    expect(isGeneratorVisible(s, 0)).toBe(true);
    expect(isGeneratorVisible(s, 1)).toBe(false);
    s.flux = 15;
    expect(buyGenerator(s, 0, 1)).toBe(1);
    expect(isGeneratorVisible(s, 1)).toBe(true);
  });

  it('achats x10 tout ou rien, max, et améliorations', () => {
    const s = createInitialState(0);
    s.flux = 100;
    expect(buyGenerator(s, 0, 10)).toBe(0); // 10 unités coûtent ~305 ⚡
    expect(buyGenerator(s, 0, 'max')).toBe(4); // 15 + 17,25 + 19,84 + 22,81 = 74,9 ⚡ ; la 5e porterait le total à 101 ⚡
    expect(s.flux).toBeGreaterThanOrEqual(0);
    s.flux = 1e9;
    s.generators[0].owned = 10;
    expect(buyUpgrade(s, 'gen0_0')).toBe(true);
    expect(buyUpgrade(s, 'gen0_0')).toBe(false);
    expect(buyUpgrade(s, 'gen0_1')).toBe(false); // requiert 25 unités
  });

  it('IA : 25 unités requises, production de Cycles', () => {
    const s = createInitialState(0);
    s.flux = 1e12;
    s.generators[2].owned = 24;
    expect(assignAI(s, 2)).toBe(false);
    s.generators[2].owned = 25;
    expect(assignAI(s, 2)).toBe(true);
    expect(computeRates(s).cycles).toBeCloseTo(0.3);
  });
});

describe('Singularité', () => {
  it('gain = floor(sqrt(Flux de la run / 1e12))', () => {
    const s = createInitialState(0);
    s.stats.runFlux = 9.99e11;
    expect(prestigeGain(s)).toBe(0);
    s.stats.runFlux = 1e12;
    expect(prestigeGain(s)).toBe(1);
    s.stats.runFlux = 1e14;
    expect(prestigeGain(s)).toBe(10);
    s.stats.runFlux = 3.9e14;
    expect(prestigeGain(s)).toBe(19);
    expect(fluxForNextFragment(s)).toBeCloseTo(4e14, -10);
  });

  it('remise à zéro : garde Fragments, technologies, succès et déblocages', () => {
    const s = createInitialState(0);
    s.stats.runFlux = 4e14;
    s.stats.totalFlux = 5e14;
    s.flux = 1e13;
    s.cycles = 500;
    s.generators[0] = { owned: 120, ai: true };
    s.upgrades['gen0_0'] = true;
    s.achievements['flux_0'] = true;
    s.tech['prod_boost'] = 2;
    s.automation.clicker.unlocked = true;
    s.automation.buyers[0].unlocked = true;
    expect(doPrestige(s)).toBe(20);
    expect(s.fragments).toBe(20);
    expect(s.fragmentsEarned).toBe(20);
    expect(s.flux).toBe(0);
    expect(s.cycles).toBe(0);
    expect(s.generators[0]).toEqual({ owned: 0, ai: false });
    expect(s.upgrades).toEqual({});
    expect(s.stats.runFlux).toBe(0);
    expect(s.stats.totalFlux).toBe(5e14);
    expect(s.stats.prestiges).toBe(1);
    expect(s.achievements['flux_0']).toBe(true);
    expect(s.tech['prod_boost']).toBe(2);
    expect(s.automation.clicker.unlocked).toBe(true);
    expect(s.automation.buyers[0].unlocked).toBe(true);
    // Pas de Singularité à 0 Fragment.
    expect(doPrestige(s)).toBe(0);
    expect(s.stats.prestiges).toBe(1);
  });

  it('technologies : IA persistantes, kit de démarrage, cache de Cycles', () => {
    const s = createInitialState(0);
    s.stats.runFlux = 1e12;
    s.cycles = 400;
    s.generators[3].ai = true;
    s.tech = { persistent_ai: 1, start_kit: 1, cycle_cache: 1 };
    doPrestige(s);
    expect(s.generators[3].ai).toBe(true);
    expect(s.generators[0].owned).toBe(10);
    expect(s.generators[1].owned).toBe(5);
    expect(s.cycles).toBe(100);
  });
});
