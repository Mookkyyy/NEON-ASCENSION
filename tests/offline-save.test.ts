import { describe, expect, it } from 'vitest';
import { createContext } from '../src/core/context';
import { offlineCapSeconds, OFFLINE_MAX_STEPS, simulateOffline } from '../src/core/offline';
import { computeRates } from '../src/core/production';
import { migrate } from '../src/core/save/migrations';
import {
  deserialize,
  exportSave,
  fromBase64,
  importSave,
  MemoryStorage,
  readSave,
  serialize,
  toBase64,
  writeSave,
} from '../src/core/save/save';
import { createInitialState, SAVE_VERSION } from '../src/core/state';

describe('gains hors ligne', () => {
  it('rendement de 50 % sans automatisation', () => {
    const s = createInitialState(0);
    s.generators[1].owned = 10;
    const rate = computeRates(s).flux;
    const rep = simulateOffline(s, 3600, createContext());
    expect(rep.efficiency).toBe(0.5);
    // Les succès débloqués pendant l'absence ajoutent quelques % de production.
    expect(rep.flux).toBeGreaterThanOrEqual(rate * 3600 * 0.5 * 0.999);
    expect(rep.flux).toBeLessThan(rate * 3600 * 0.5 * 1.05);
  });

  it('plafond de 8 h, améliorable', () => {
    const s = createInitialState(0);
    s.generators[0].owned = 1;
    const rep = simulateOffline(s, 20 * 3600, createContext());
    expect(rep.away).toBe(20 * 3600);
    expect(rep.simulated).toBe(8 * 3600);
    s.tech['offline_cap'] = 2;
    expect(offlineCapSeconds(s)).toBe(24 * 3600);
  });

  it('les automatisations tournent pendant l\'absence', () => {
    const s = createInitialState(0);
    s.generators[0] = { owned: 30, ai: true };
    s.automation.buyers[0].unlocked = true;
    s.automation.upgradeBuyer.unlocked = true;
    const rep = simulateOffline(s, 2 * 3600, createContext());
    expect(rep.generators).toBeGreaterThan(0);
    expect(rep.upgrades).toBeGreaterThan(0);
    expect(s.generators[0].owned).toBeGreaterThan(30);
  });

  it('l\'Auto-Singularité peut se déclencher hors ligne', () => {
    const s = createInitialState(0);
    s.tech['auto_prestige'] = 1;
    s.automation.autoPrestige = { enabled: true, mode: 'gain', value: 1 };
    s.generators[9].owned = 100;
    const rep = simulateOffline(s, 3600, createContext());
    expect(rep.prestiges).toBeGreaterThanOrEqual(1);
    expect(rep.fragments).toBeGreaterThanOrEqual(1);
  });

  it('reste rapide : 8 h simulées en moins d\'une seconde, pas plafonnés', () => {
    const s = createInitialState(0);
    s.generators.forEach((g, i) => {
      g.owned = 120;
      g.ai = true;
      s.automation.buyers[i].unlocked = true;
    });
    s.automation.upgradeBuyer.unlocked = true;
    s.automation.upgradeBuyer.mode = 'roi';
    s.automation.clicker.unlocked = true;
    const t0 = performance.now();
    const rep = simulateOffline(s, 8 * 3600, createContext());
    expect(performance.now() - t0).toBeLessThan(1000);
    expect(rep.steps).toBeLessThanOrEqual(OFFLINE_MAX_STEPS);
  });
});

describe('sauvegarde', () => {
  it('aller-retour JSON, y compris -Infinity des règles', () => {
    const s = createInitialState(123);
    s.flux = 42.5;
    s.generators[3].owned = 7;
    s.automation.scripts.rules.push({
      id: 'r1',
      enabled: true,
      cond: { type: 'flux', gen: 0, value: 5 },
      action: { type: 'prestige' },
      fires: 0,
      lastFired: -Infinity,
    });
    const back = deserialize(serialize(s));
    expect(back.flux).toBe(42.5);
    expect(back.generators[3].owned).toBe(7);
    expect(back.automation.scripts.rules[0].lastFired).toBe(-Infinity);
  });

  it('export / import base64 avec accents', () => {
    const s = createInitialState(0);
    s.stats.totalFlux = 1e20;
    const code = exportSave(s);
    expect(code).toMatch(/^[A-Za-z0-9+/=]+$/);
    expect(importSave(code).stats.totalFlux).toBe(1e20);
    expect(fromBase64(toBase64('Singularité ✦ ⚡'))).toBe('Singularité ✦ ⚡');
    expect(() => importSave('%%%')).toThrow();
  });

  it('stockage local', () => {
    const store = new MemoryStorage();
    expect(readSave(store)).toBeNull();
    const s = createInitialState(0);
    s.flux = 99;
    writeSave(store, s, 5000);
    const back = readSave(store)!;
    expect(back.flux).toBe(99);
    expect(back.savedAt).toBe(5000);
  });

  it('migration depuis la version 0 (sans champ version)', () => {
    const old = {
      flux: 10,
      shards: 7,
      upgrades: ['gen0_0', 'click_0'],
      generators: [{ owned: 3 }],
    };
    const s = migrate(old);
    expect(s.version).toBe(SAVE_VERSION);
    expect(s.fragments).toBe(7);
    expect(s.fragmentsEarned).toBe(7);
    expect(s.upgrades).toEqual({ gen0_0: true, click_0: true });
    // Champs manquants complétés par défaut.
    expect(s.generators[0]).toEqual({ owned: 3, ai: false });
    expect(s.generators).toHaveLength(10);
    expect(s.automation.buyers[5].priority).toBe(6);
    expect(s.options.notation).toBe('suffix');
  });

  it('valeurs corrompues remplacées par défaut, version future refusée', () => {
    const s = migrate({ version: 1, flux: 'beaucoup', cycles: NaN, options: { sound: 'oui' } });
    expect(s.flux).toBe(0);
    expect(s.cycles).toBe(0);
    expect(s.options.sound).toBe(false);
    expect(() => migrate({ version: SAVE_VERSION + 1 })).toThrow();
  });
});
