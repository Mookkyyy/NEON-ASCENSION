import { describe, expect, it } from 'vitest';
import {
  addRule,
  evalCondition,
  exportRules,
  importRules,
  moveRule,
  runScripts,
  scriptSlots,
} from '../src/core/automation/scripts';
import { createContext } from '../src/core/context';
import { createInitialState, GameState, Rule } from '../src/core/state';

function withScripts(): GameState {
  const s = createInitialState(0);
  s.tech['script_core'] = 1;
  return s;
}

function rule(s: GameState, patch: Partial<Rule>): Rule {
  const r = addRule(s)!;
  Object.assign(r, patch);
  return r;
}

describe('Noyau de scripts : conditions', () => {
  it('Flux, production/s, quantité, temps, gain de Singularité', () => {
    const s = withScripts();
    s.flux = 500;
    expect(evalCondition(s, { type: 'flux', gen: 0, value: 500 })).toBe(true);
    expect(evalCondition(s, { type: 'flux', gen: 0, value: 501 })).toBe(false);
    s.generators[0].owned = 40;
    expect(evalCondition(s, { type: 'fluxRate', gen: 0, value: 5 })).toBe(true);
    expect(evalCondition(s, { type: 'genOwned', gen: 0, value: 40 })).toBe(true);
    expect(evalCondition(s, { type: 'genOwned', gen: 1, value: 1 })).toBe(false);
    s.stats.runTime = 5 * 60;
    expect(evalCondition(s, { type: 'runTime', gen: 0, value: 5 })).toBe(true);
    expect(evalCondition(s, { type: 'runTime', gen: 0, value: 6 })).toBe(false);
    s.stats.runFlux = 1e14;
    expect(evalCondition(s, { type: 'prestigeGain', gen: 0, value: 10 })).toBe(true);
  });
});

describe('Noyau de scripts : évaluation', () => {
  it('bloqué sans la technologie, 3 emplacements ensuite', () => {
    const s = createInitialState(0);
    expect(scriptSlots(s)).toBe(0);
    expect(addRule(s)).toBeNull();
    s.tech['script_core'] = 1;
    expect(scriptSlots(s)).toBe(3);
    s.tech['script_slot'] = 2;
    expect(scriptSlots(s)).toBe(5);
  });

  it('SI Flux ≥ X ALORS acheter un générateur', () => {
    const s = withScripts();
    rule(s, { cond: { type: 'flux', gen: 0, value: 100 }, action: { type: 'buyGen', gen: 0, amount: 'max' } });
    s.flux = 50;
    const ctx = createContext();
    runScripts(s, ctx);
    expect(s.generators[0].owned).toBe(0);
    s.flux = 100;
    runScripts(s, ctx);
    expect(s.generators[0].owned).toBe(4);
    expect(s.stats.ruleFires).toBe(1);
    expect(ctx.events).toContainEqual({ type: 'ruleFired', ruleId: s.automation.scripts.rules[0].id });
    expect(ctx.journal.entries.at(-1)!.source).toBe('script');
  });

  it('les règles s\'évaluent dans l\'ordre (la première dépense d\'abord)', () => {
    const s = withScripts();
    rule(s, { cond: { type: 'flux', gen: 0, value: 0 }, action: { type: 'buyGen', gen: 1, amount: 1 } });
    rule(s, { cond: { type: 'flux', gen: 0, value: 0 }, action: { type: 'buyGen', gen: 0, amount: 'max' } });
    s.generators[0].owned = 1; // dévoile le Robot ouvrier
    s.flux = 200;
    runScripts(s, createContext());
    expect(s.generators[1].owned).toBe(1);
    expect(s.generators[0].owned).toBe(2); // 35 ⚡ restants : 1 nano-drone (17,25)
    // On inverse l'ordre : le nano-drone dépense tout, plus de robot.
    const t = withScripts();
    rule(t, { cond: { type: 'flux', gen: 0, value: 0 }, action: { type: 'buyGen', gen: 1, amount: 1 } });
    rule(t, { cond: { type: 'flux', gen: 0, value: 0 }, action: { type: 'buyGen', gen: 0, amount: 'max' } });
    moveRule(t, t.automation.scripts.rules[1].id, -1);
    t.generators[0].owned = 1;
    t.flux = 200;
    runScripts(t, createContext());
    expect(t.generators[1].owned).toBe(0);
  });

  it('activer / désactiver un auto-acheteur ne compte que s\'il change', () => {
    const s = withScripts();
    s.automation.buyers[2].unlocked = true;
    s.automation.buyers[2].enabled = true;
    rule(s, { cond: { type: 'flux', gen: 0, value: 0 }, action: { type: 'toggleBuyer', gen: 2, on: false } });
    runScripts(s, createContext());
    runScripts(s, createContext());
    expect(s.automation.buyers[2].enabled).toBe(false);
    expect(s.stats.ruleFires).toBe(1);
  });

  it('acheter toutes les améliorations abordables', () => {
    const s = withScripts();
    s.generators[0].owned = 10;
    s.generators[1].owned = 10;
    s.flux = 1e5;
    rule(s, { cond: { type: 'flux', gen: 0, value: 0 }, action: { type: 'buyAllUpgrades' } });
    runScripts(s, createContext());
    expect(s.upgrades['gen0_0']).toBe(true);
    expect(s.upgrades['gen1_0']).toBe(true);
  });

  it('une Singularité arrête l\'évaluation du tick', () => {
    const s = withScripts();
    s.stats.runFlux = 1e14;
    s.flux = 1e9;
    rule(s, { cond: { type: 'prestigeGain', gen: 0, value: 10 }, action: { type: 'prestige' } });
    rule(s, { cond: { type: 'flux', gen: 0, value: 0 }, action: { type: 'buyGen', gen: 0, amount: 1 } });
    const ctx = createContext();
    runScripts(s, ctx);
    expect(s.fragments).toBe(10);
    expect(s.generators[0].owned).toBe(0);
    expect(ctx.events.some((e) => e.type === 'prestige')).toBe(true);
  });

  it('les règles désactivées et hors emplacements sont ignorées', () => {
    const s = withScripts();
    s.flux = 1000;
    rule(s, { enabled: false, cond: { type: 'flux', gen: 0, value: 0 }, action: { type: 'buyGen', gen: 0, amount: 1 } });
    runScripts(s, createContext());
    expect(s.generators[0].owned).toBe(0);
  });
});

describe('Noyau de scripts : export / import', () => {
  it('aller-retour sans perte', () => {
    const s = withScripts();
    rule(s, { cond: { type: 'genOwned', gen: 3, value: 50 }, action: { type: 'toggleBuyer', gen: 3, on: false } });
    rule(s, { enabled: false, cond: { type: 'runTime', gen: 0, value: 12 }, action: { type: 'prestige' } });
    const code = exportRules(s.automation.scripts.rules);
    const t = withScripts();
    expect(importRules(t, code)).toBe(2);
    const a = t.automation.scripts.rules;
    expect(a[0].cond).toEqual({ type: 'genOwned', gen: 3, value: 50 });
    expect(a[0].action).toEqual({ type: 'toggleBuyer', gen: 3, on: false });
    expect(a[1].enabled).toBe(false);
  });

  it('refuse un code invalide et filtre les règles corrompues', () => {
    const s = withScripts();
    expect(() => importRules(s, 'pas du base64 !!')).toThrow();
    const bad = btoa(JSON.stringify({ kind: 'neon-scripts', rules: [{ enabled: true, cond: { type: 'flux', gen: 99, value: 1 }, action: { type: 'prestige' } }] }));
    expect(importRules(s, bad)).toBe(0);
  });
});
