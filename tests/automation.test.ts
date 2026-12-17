import { describe, expect, it } from 'vitest';
import { autoPrestigeReady, runAutoPrestige } from '../src/core/automation/autoPrestige';
import { buyerBudget, buyerOrder, runBuyersOnce, runGeneratorBuyers } from '../src/core/automation/generatorBuyers';
import { Journal } from '../src/core/automation/log';
import { pickUpgrade } from '../src/core/automation/upgradeBuyer';
import { createContext } from '../src/core/context';
import { bulkCost } from '../src/core/formulas';
import { computeRates } from '../src/core/production';
import { createInitialState, GameState } from '../src/core/state';
import { tick } from '../src/core/tick';
import { GENERATORS } from '../src/data/generators';

/** État avec les auto-acheteurs des générateurs donnés débloqués et leurs IA assignées. */
function withBuyers(gens: number[]): GameState {
  const s = createInitialState(0);
  for (const g of gens) {
    s.generators[g].ai = true;
    s.automation.buyers[g].unlocked = true;
    if (g > 0) s.generators[g - 1].owned = Math.max(1, s.generators[g - 1].owned);
  }
  return s;
}

describe('auto-acheteurs de générateurs', () => {
  it('mode x1 : une unité par passage', () => {
    const s = withBuyers([0]);
    s.flux = 1000;
    expect(runBuyersOnce(s)).toBe(1);
    expect(s.generators[0].owned).toBe(1);
  });

  it('mode x10 : tout ou rien', () => {
    const s = withBuyers([0]);
    s.automation.buyers[0].mode = 'x10';
    s.flux = bulkCost(15, 0, 10) - 1;
    expect(runBuyersOnce(s)).toBe(0);
    s.flux += 1;
    expect(runBuyersOnce(s)).toBe(10);
  });

  it('mode « prochain palier » : complète jusqu\'à 25, 50, 100…', () => {
    const s = withBuyers([0]);
    s.automation.buyers[0].mode = 'milestone';
    s.generators[0].owned = 18;
    s.flux = 1e9;
    expect(runBuyersOnce(s)).toBe(7);
    expect(s.generators[0].owned).toBe(25);
    expect(runBuyersOnce(s)).toBe(25);
    expect(s.generators[0].owned).toBe(50);
  });

  it('réserve : ne descend jamais sous X % du Flux', () => {
    const s = withBuyers([0]);
    s.automation.buyers[0].reserve = 0.9;
    s.flux = 100; // budget 10 ⚡ < 15 ⚡
    expect(buyerBudget(s, s.automation.buyers[0])).toBeCloseTo(10);
    expect(runBuyersOnce(s)).toBe(0);
    s.flux = 200; // budget 20 ⚡ ≥ 15
    expect(runBuyersOnce(s)).toBe(1);
    expect(s.flux).toBeGreaterThanOrEqual(200 * 0.9);
  });

  it('priorité : le plus petit numéro passe en premier', () => {
    const s = withBuyers([0, 1]);
    s.automation.buyers[0].priority = 5;
    s.automation.buyers[1].priority = 1;
    const order = buyerOrder(s);
    expect(order[0]).toBe(1);
    expect(order.indexOf(1)).toBeLessThan(order.indexOf(0));
    // Juste assez pour UN robot (165) : il passe avant le nano-drone.
    s.flux = 170;
    runBuyersOnce(s);
    expect(s.generators[1].owned).toBe(1);
    expect(s.generators[0].owned).toBe(1); // inchangé (1 posé par withBuyers), plus assez de Flux
  });

  it('sans IA ou désactivé : aucun achat', () => {
    const s = withBuyers([0]);
    s.flux = 1000;
    s.automation.buyers[0].enabled = false;
    expect(runBuyersOnce(s)).toBe(0);
    s.automation.buyers[0].enabled = true;
    s.generators[0].ai = false;
    expect(runBuyersOnce(s)).toBe(0);
  });

  it('intervalle : un passage toutes les 2 s au niveau 0', () => {
    const s = withBuyers([0]);
    s.flux = 1e6;
    runGeneratorBuyers(s, 1.9);
    expect(s.generators[0].owned).toBe(0);
    runGeneratorBuyers(s, 0.1);
    expect(s.generators[0].owned).toBe(1);
  });

  it('le journal liste les achats', () => {
    const s = withBuyers([0]);
    s.flux = 1000;
    const j = new Journal();
    runBuyersOnce(s, j);
    expect(j.entries[0].source).toBe('buyer');
    expect(j.entries[0].text).toContain(GENERATORS[0].name);
  });
});

describe('auto-acheteur d\'améliorations', () => {
  it('moins chère ou plus rentable', () => {
    const s = createInitialState(0);
    s.generators[0].owned = 10;
    s.generators[1].owned = 100;
    s.flux = 1e9;
    // gen0_0 (150 ⚡) est la moins chère, gen1_0 (1650 ⚡) double une production 800 fois plus forte.
    expect(pickUpgrade(s, 'cheapest')!.id).toBe('gen0_0');
    expect(pickUpgrade(s, 'roi')!.id).toBe('gen1_0');
  });

  it('achète pendant le tick quand il est débloqué', () => {
    const s = createInitialState(0);
    s.generators[0].owned = 10;
    s.flux = 1e6;
    s.automation.upgradeBuyer.unlocked = true;
    const ctx = createContext();
    tick(s, 1, ctx);
    expect(s.upgrades['gen0_0']).toBe(true);
  });
});

describe('Drone-cliqueur', () => {
  it('clique selon sa vitesse', () => {
    const s = createInitialState(0);
    s.automation.clicker.unlocked = true;
    s.automation.clicker.level = 2; // 3 clics/s
    const ctx = createContext();
    for (let i = 0; i < 10; i++) tick(s, 0.1, ctx);
    expect(s.stats.autoClicks).toBe(3);
    expect(s.flux).toBeCloseTo(3);
  });
});

describe('Auto-Singularité', () => {
  function ready(): GameState {
    const s = createInitialState(0);
    s.tech['auto_prestige'] = 1;
    s.automation.autoPrestige.enabled = true;
    s.stats.runTime = 600;
    return s;
  }

  it('condition « gain ≥ X »', () => {
    const s = ready();
    s.automation.autoPrestige = { enabled: true, mode: 'gain', value: 10 };
    s.stats.runFlux = 8.1e13; // 9 ✦
    expect(autoPrestigeReady(s)).toBe(false);
    s.stats.runFlux = 1e14; // 10 ✦
    expect(autoPrestigeReady(s)).toBe(true);
  });

  it('condition « gain ≥ X % des Fragments gagnés »', () => {
    const s = ready();
    s.automation.autoPrestige = { enabled: true, mode: 'percent', value: 50 };
    s.fragmentsEarned = 40;
    s.stats.runFlux = 3.61e14; // 19 ✦ < 20
    expect(autoPrestigeReady(s)).toBe(false);
    s.stats.runFlux = 4e14; // 20 ✦
    expect(autoPrestigeReady(s)).toBe(true);
  });

  it('condition « temps ≥ X min », et jamais à 0 Fragment', () => {
    const s = ready();
    s.automation.autoPrestige = { enabled: true, mode: 'time', value: 15 };
    s.stats.runFlux = 1e12;
    s.stats.runTime = 14 * 60;
    expect(autoPrestigeReady(s)).toBe(false);
    s.stats.runTime = 15 * 60;
    expect(autoPrestigeReady(s)).toBe(true);
    s.stats.runFlux = 1e11;
    expect(autoPrestigeReady(s)).toBe(false);
  });

  it('déclenche la Singularité et l\'annonce', () => {
    const s = ready();
    s.automation.autoPrestige = { enabled: true, mode: 'gain', value: 1 };
    s.stats.runFlux = 1e12;
    const ctx = createContext();
    expect(runAutoPrestige(s, ctx)).toBe(true);
    expect(s.fragments).toBe(1);
    expect(ctx.events).toContainEqual({ type: 'prestige', gain: 1, auto: true });
  });

  it('bloquée sans la technologie', () => {
    const s = ready();
    delete s.tech['auto_prestige'];
    s.stats.runFlux = 1e14;
    expect(runAutoPrestige(s, createContext())).toBe(false);
  });
});

describe('tick', () => {
  it('produit du Flux et des Cycles proportionnellement au temps', () => {
    const s = createInitialState(0);
    s.generators[1].owned = 10;
    s.generators[1].ai = true;
    const r = computeRates(s);
    const ctx = createContext();
    for (let i = 0; i < 100; i++) tick(s, 0.1, ctx);
    // Les succès débloqués en cours de route ajoutent quelques % : on tolère jusqu'à +5 %.
    expect(s.stats.runFlux).toBeGreaterThanOrEqual(r.flux * 10 * 0.999);
    expect(s.stats.runFlux).toBeLessThan(r.flux * 10 * 1.05);
    expect(s.cycles).toBeCloseTo(r.cycles * 10, 6);
  });
});
