// Noyau de scripts : règles « SI condition ALORS action », évaluées dans l'ordre à chaque tick.

import { SCRIPTS } from '../../data/automations';
import { GENERATORS } from '../../data/generators';
import { buyAllUpgrades, buyGenerator, prestige } from '../actions';
import { TickContext } from '../context';
import { prestigeGain } from '../prestige';
import { computeRates } from '../production';
import { ConditionType, GameState, Rule, RuleAction, RuleCondition, techLevel } from '../state';

export const CONDITION_LABELS: Record<ConditionType, string> = {
  flux: 'Flux ≥',
  fluxRate: 'Production/s ≥',
  genOwned: 'Quantité de',
  runTime: 'Temps depuis la Singularité (min) ≥',
  prestigeGain: 'Gain de Singularité (✦) ≥',
};

export function isScriptCoreUnlocked(state: GameState): boolean {
  return techLevel(state, 'script_core') > 0;
}

export function scriptSlots(state: GameState): number {
  if (!isScriptCoreUnlocked(state)) return 0;
  return Math.min(SCRIPTS.maxSlots, SCRIPTS.baseSlots + techLevel(state, 'script_slot'));
}

/** Valeur mesurée par une condition. */
export function measure(state: GameState, cond: RuleCondition, fluxRate?: number): number {
  switch (cond.type) {
    case 'flux':
      return state.flux;
    case 'fluxRate':
      return fluxRate ?? computeRates(state).flux;
    case 'genOwned':
      return state.generators[cond.gen]?.owned ?? 0;
    case 'runTime':
      return state.stats.runTime / 60;
    case 'prestigeGain':
      return prestigeGain(state);
  }
}

export function evalCondition(state: GameState, cond: RuleCondition, fluxRate?: number): boolean {
  return measure(state, cond, fluxRate) >= cond.value;
}

/**
 * Exécute une action. Renvoie vrai si elle a réellement changé quelque chose
 * (sinon la règle n'est pas comptée comme déclenchée, ce qui évite de spammer le journal).
 */
export function runAction(state: GameState, action: RuleAction): { done: boolean; text: string; prestiged: number } {
  switch (action.type) {
    case 'buyGen': {
      const n = buyGenerator(state, action.gen, action.amount);
      return { done: n > 0, text: `+${n} ${GENERATORS[action.gen].name}`, prestiged: 0 };
    }
    case 'buyAllUpgrades': {
      const bought = buyAllUpgrades(state);
      return { done: bought.length > 0, text: `${bought.length} amélioration(s) achetée(s)`, prestiged: 0 };
    }
    case 'toggleBuyer': {
      const b = state.automation.buyers[action.gen];
      if (!b.unlocked || b.enabled === action.on) return { done: false, text: '', prestiged: 0 };
      b.enabled = action.on;
      return {
        done: true,
        text: `Auto-acheteur ${GENERATORS[action.gen].name} ${action.on ? 'activé' : 'désactivé'}`,
        prestiged: 0,
      };
    }
    case 'prestige': {
      const gain = prestige(state);
      return { done: gain > 0, text: `Singularité : +${gain} ✦`, prestiged: gain };
    }
  }
}

/** Évalue toutes les règles actives dans l'ordre. Chaque règle se déclenche au plus une fois par tick. */
export function runScripts(state: GameState, ctx: TickContext): void {
  const sc = state.automation.scripts;
  if (!sc.enabled || !isScriptCoreUnlocked(state)) return;
  const slots = scriptSlots(state);
  const fluxRate = computeRates(state).flux;
  for (let i = 0; i < Math.min(slots, sc.rules.length); i++) {
    const rule = sc.rules[i];
    if (!rule.enabled || !evalCondition(state, rule.cond, fluxRate)) continue;
    const res = runAction(state, rule.action);
    if (!res.done) continue;
    rule.fires++;
    rule.lastFired = state.time;
    state.stats.ruleFires++;
    ctx.journal.push(state.time, 'script', `R${i + 1} → ${res.text}`);
    ctx.events.push({ type: 'ruleFired', ruleId: rule.id });
    if (res.prestiged > 0) {
      ctx.events.push({ type: 'prestige', gain: res.prestiged, auto: true });
      // La run vient de repartir de zéro : on arrête l'évaluation pour ce tick.
      break;
    }
  }
}

// ---------------------------------------------------------------- Édition des règles

export function newRule(state: GameState): Rule {
  const id = `r${state.automation.scripts.nextId++}`;
  return {
    id,
    enabled: true,
    cond: { type: 'flux', gen: 0, value: 1000 },
    action: { type: 'buyGen', gen: 0, amount: 1 },
    fires: 0,
    lastFired: -Infinity,
  };
}

export function addRule(state: GameState): Rule | null {
  const sc = state.automation.scripts;
  if (sc.rules.length >= scriptSlots(state)) return null;
  const r = newRule(state);
  sc.rules.push(r);
  return r;
}

export function removeRule(state: GameState, id: string): void {
  const sc = state.automation.scripts;
  sc.rules = sc.rules.filter((r) => r.id !== id);
}

export function moveRule(state: GameState, id: string, delta: -1 | 1): void {
  const rules = state.automation.scripts.rules;
  const i = rules.findIndex((r) => r.id === id);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= rules.length) return;
  [rules[i], rules[j]] = [rules[j], rules[i]];
}

// ---------------------------------------------------------------- Export / import des règles

interface ExportedRule {
  enabled: boolean;
  cond: RuleCondition;
  action: RuleAction;
}

export function exportRules(rules: Rule[]): string {
  const data: ExportedRule[] = rules.map((r) => ({ enabled: r.enabled, cond: r.cond, action: r.action }));
  return btoa(unescape(encodeURIComponent(JSON.stringify({ kind: 'neon-scripts', rules: data }))));
}

const CONDITION_TYPES: ConditionType[] = ['flux', 'fluxRate', 'genOwned', 'runTime', 'prestigeGain'];

function validCond(c: unknown): c is RuleCondition {
  const x = c as RuleCondition;
  return (
    !!x &&
    CONDITION_TYPES.includes(x.type) &&
    Number.isInteger(x.gen) &&
    x.gen >= 0 &&
    x.gen < GENERATORS.length &&
    typeof x.value === 'number' &&
    isFinite(x.value)
  );
}

function validAction(a: unknown): a is RuleAction {
  const x = a as RuleAction;
  if (!x) return false;
  const genOk = (g: unknown) => Number.isInteger(g) && (g as number) >= 0 && (g as number) < GENERATORS.length;
  switch (x.type) {
    case 'buyGen':
      return genOk(x.gen) && (x.amount === 1 || x.amount === 10 || x.amount === 'max');
    case 'toggleBuyer':
      return genOk(x.gen) && typeof x.on === 'boolean';
    case 'buyAllUpgrades':
    case 'prestige':
      return true;
    default:
      return false;
  }
}

/** Importe des règles (remplace les existantes, dans la limite des emplacements). Lève une erreur si invalide. */
export function importRules(state: GameState, text: string): number {
  let parsed: { kind?: string; rules?: unknown[] };
  try {
    parsed = JSON.parse(decodeURIComponent(escape(atob(text.trim()))));
  } catch {
    throw new Error('Code illisible.');
  }
  if (parsed.kind !== 'neon-scripts' || !Array.isArray(parsed.rules)) throw new Error('Ce code ne contient pas de règles.');
  const valid = parsed.rules.filter(
    (r): r is ExportedRule => !!r && validCond((r as ExportedRule).cond) && validAction((r as ExportedRule).action),
  );
  const slots = scriptSlots(state);
  state.automation.scripts.rules = valid.slice(0, slots).map((r) => ({
    ...newRule(state),
    enabled: !!r.enabled,
    cond: { ...r.cond },
    action: { ...r.action },
  }));
  return state.automation.scripts.rules.length;
}
