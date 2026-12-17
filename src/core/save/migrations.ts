// Migrations de sauvegarde. Chaque entrée transforme une sauvegarde de la version N vers N + 1.
// Après les migrations, les champs manquants sont complétés avec les valeurs par défaut (mergeDefaults).

import { createInitialState, GameState, SAVE_VERSION } from '../state';

type RawSave = Record<string, unknown>;

/**
 * Version 0 : sauvegardes des prototypes, sans champ `version`.
 * Le solde de Fragments s'appelait `shards` et les améliorations étaient une liste d'identifiants.
 */
export const MIGRATIONS: Record<number, (raw: RawSave) => RawSave> = {
  0: (raw) => {
    const out: RawSave = { ...raw };
    if (typeof raw.shards === 'number') {
      out.fragments = raw.shards;
      out.fragmentsEarned = raw.shards;
      delete out.shards;
    }
    if (Array.isArray(raw.upgrades)) {
      out.upgrades = Object.fromEntries((raw.upgrades as string[]).map((id) => [id, true]));
    }
    out.version = 1;
    return out;
  },
};

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/**
 * Complète récursivement `value` avec `defaults` : les champs absents ou du mauvais type prennent la valeur par défaut.
 * Les dictionnaires libres (upgrades, achievements, tech…) sont gardés tels quels.
 */
export function mergeDefaults<T>(defaults: T, value: unknown): T {
  if (Array.isArray(defaults)) {
    if (!Array.isArray(value)) return defaults;
    // Tableaux de longueur fixe (générateurs, auto-acheteurs) : on fusionne élément par élément.
    if (defaults.length > 0 && isObject(defaults[0])) {
      return defaults.map((d, i) => mergeDefaults(d, value[i])) as T;
    }
    return value as T;
  }
  if (isObject(defaults)) {
    if (!isObject(value)) return defaults;
    const keys = Object.keys(defaults);
    // Objet vide par défaut = dictionnaire libre.
    if (keys.length === 0) return value as T;
    const out: Record<string, unknown> = {};
    for (const k of keys) out[k] = mergeDefaults((defaults as Record<string, unknown>)[k], value[k]);
    return out as T;
  }
  if (typeof defaults === typeof value && (typeof value !== 'number' || isFinite(value as number) || value === -Infinity)) {
    return value as T;
  }
  return defaults;
}

/** Applique les migrations nécessaires puis complète les valeurs par défaut. */
export function migrate(raw: RawSave): GameState {
  let data = raw;
  let v = typeof data.version === 'number' ? data.version : 0;
  if (v > SAVE_VERSION) throw new Error(`Sauvegarde d'une version plus récente (${v}).`);
  while (v < SAVE_VERSION) {
    const step = MIGRATIONS[v];
    if (!step) throw new Error(`Aucune migration depuis la version ${v}.`);
    data = step(data);
    v = data.version as number;
  }
  const state = mergeDefaults(createInitialState(), data);
  // Les règles de scripts sont un tableau d'objets à longueur variable : on complète chacune.
  state.automation.scripts.rules = state.automation.scripts.rules.filter((r) => r && r.cond && r.action);
  for (const r of state.automation.scripts.rules) {
    if (typeof r.fires !== 'number') r.fires = 0;
    if (typeof r.lastFired !== 'number') r.lastFired = -Infinity;
  }
  state.version = SAVE_VERSION;
  return state;
}
