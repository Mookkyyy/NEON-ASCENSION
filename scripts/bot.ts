// Bot d'équilibrage : joue sans affichage avec une stratégie gloutonne raisonnable
// et mesure les jalons de temps (premier générateur, Drone-cliqueur, IA, Singularité…).
// Utilisé par tests/balance.test.ts et `npm run balance`.

import { CLICKER } from '../src/data/automations';
import { GENERATORS } from '../src/data/generators';
import {
  aiCost,
  assignAI,
  availableUpgrades,
  buyGenerator,
  buyTech,
  buyUpgrade,
  canAssignAI,
  canUnlockClicker,
  canUnlockUpgradeBuyer,
  click,
  isGeneratorVisible,
  prestige,
  techCost,
  techStatus,
  unlockBuyer,
  unlockClicker,
  unlockUpgradeBuyer,
  upgradeBuyerSpeed,
  upgradeClicker,
} from '../src/core/actions';
import { createContext } from '../src/core/context';
import { bulkCost, nextMilestone, unitCost } from '../src/core/formulas';
import { prestigeGain } from '../src/core/prestige';
import { computeRates } from '../src/core/production';
import { aiCount, createInitialState, GameState } from '../src/core/state';
import { tick, TICK } from '../src/core/tick';
import { upgradePayback } from '../src/core/automation/upgradeBuyer';

export interface BotOptions {
  /** Clics manuels par seconde pendant les premières minutes, puis le joueur clique moins. */
  activeClicks: number;
  activeMinutes: number;
  idleClicks: number;
}

export const DEFAULT_BOT: BotOptions = { activeClicks: 5, activeMinutes: 15, idleClicks: 1 };

export interface Milestones {
  firstGenerator?: number;
  clicker?: number;
  firstAI?: number;
  firstBuyer?: number;
  fragments1?: number;
  fragments10?: number;
  fragments15?: number;
}

type Candidate = { score: number; cost: number; buy: () => boolean };

/** Liste toutes les dépenses en Flux possibles, avec un score « temps de rentabilité + temps d'attente ». */
function fluxCandidates(state: GameState): Candidate[] {
  const rates = computeRates(state);
  const eff = Math.max(rates.effective, 0.1);
  const out: Candidate[] = [];
  const score = (cost: number, delta: number) =>
    delta > 0 ? cost / delta + Math.max(0, cost - state.flux) / eff : Infinity;

  GENERATORS.forEach((g, i) => {
    if (!isGeneratorVisible(state, i)) return;
    const cost = unitCost(g.baseCost, state.generators[i].owned);
    state.generators[i].owned++;
    const delta = computeRates(state).effective - rates.effective;
    state.generators[i].owned--;
    out.push({ score: score(cost, delta), cost, buy: () => buyGenerator(state, i, 1) > 0 });
    // Option « jusqu'au prochain palier » : le bonus ×2 rend souvent le lot plus rentable.
    const owned = state.generators[i].owned;
    const n = nextMilestone(owned) - owned;
    if (n > 1 && n <= 25) {
      const lot = bulkCost(g.baseCost, owned, n);
      state.generators[i].owned += n;
      const d = computeRates(state).effective - rates.effective;
      state.generators[i].owned -= n;
      out.push({ score: score(lot, d), cost: lot, buy: () => buyGenerator(state, i, n) > 0 });
    }
  });
  for (const u of availableUpgrades(state)) {
    const pb = upgradePayback(state, u, rates.effective);
    const delta = pb === Infinity ? 0 : u.cost / pb;
    // Améliorations de Cycles : utiles mais invisibles dans le Flux/s, on les prend quand elles sont bon marché.
    const s = delta > 0 ? score(u.cost, delta) : u.effect.type === 'cycleMult' && u.cost < state.flux * 0.05 ? 0 : Infinity;
    out.push({ score: s, cost: u.cost, buy: () => buyUpgrade(state, u.id) });
  }
  GENERATORS.forEach((_, i) => {
    if (!canAssignAI(state, i)) return;
    const cost = aiCost(i);
    state.generators[i].ai = true;
    const delta = computeRates(state).effective - rates.effective;
    state.generators[i].ai = false;
    // Les IA rapportent aussi des Cycles (automatisation) : léger bonus de priorité.
    out.push({ score: score(cost, delta) * 0.3, cost, buy: () => assignAI(state, i) });
  });
  if (canUnlockClicker(state)) {
    out.push({ score: 0, cost: CLICKER.unlockCost, buy: () => unlockClicker(state) });
  }
  return out;
}

/** Dépenses en Cycles : le bot prend tout ce qui est abordable, dans un ordre fixe. */
function spendCycles(state: GameState): void {
  for (let guard = 0; guard < 50; guard++) {
    let did = false;
    for (let i = 0; i < GENERATORS.length; i++) {
      if (state.generators[i].ai && !state.automation.buyers[i].unlocked && unlockBuyer(state, i)) {
        state.automation.buyers[i].mode = 'x10';
        did = true;
      }
    }
    if (canUnlockUpgradeBuyer(state) && unlockUpgradeBuyer(state)) {
      state.automation.upgradeBuyer.mode = 'roi';
      did = true;
    }
    if (upgradeClicker(state)) did = true;
    if (upgradeBuyerSpeed(state)) did = true;
    if (!did) return;
  }
}

function buyTechs(state: GameState): void {
  // Priorités simples : production, IA persistantes, automatisation, puis le reste.
  const order = ['prod_boost', 'persistent_ai', 'auto_prestige', 'script_core', 'click_echo', 'cycle_boost', 'start_kit', 'overclock', 'fast_buyers', 'bootstrap', 'milestone', 'offline_rate', 'offline_cap', 'frag_boost', 'cycle_cache', 'script_slot'];
  for (let guard = 0; guard < 100; guard++) {
    let did = false;
    for (const id of order) {
      const c = techCost(state, id);
      if (c !== null && techStatus(state, id) === 'available' && state.fragments >= c && buyTech(state, id)) did = true;
    }
    if (!did) return;
  }
}

export interface RunResult {
  milestones: Milestones;
  state: GameState;
}

/** Joue `seconds` de jeu à partir de `state` (nouvel état par défaut). */
export function playRun(seconds: number, opts: BotOptions = DEFAULT_BOT, start?: GameState): RunResult {
  const state = start ?? createInitialState(0);
  const ctx = createContext();
  const m: Milestones = {};
  const t0 = state.stats.runTime;
  const ticksPerSecond = Math.round(1 / TICK);

  for (let sec = 0; sec < seconds; sec++) {
    const minutes = sec / 60;
    const cps = minutes < opts.activeMinutes ? opts.activeClicks : opts.idleClicks;
    if (cps > 0) click(state, cps, true);
    // Décisions d'achat (plusieurs achats possibles par seconde).
    for (let k = 0; k < 40; k++) {
      const cands = fluxCandidates(state).filter((c) => isFinite(c.score));
      if (cands.length === 0) break;
      cands.sort((a, b) => a.score - b.score);
      const best = cands[0];
      if (state.flux < best.cost || !best.buy()) break;
    }
    spendCycles(state);
    for (let t = 0; t < ticksPerSecond; t++) tick(state, TICK, ctx);

    const rt = state.stats.runTime - t0;
    if (m.firstGenerator === undefined && state.generators[0].owned > 0) m.firstGenerator = rt;
    if (m.clicker === undefined && state.automation.clicker.unlocked) m.clicker = rt;
    if (m.firstAI === undefined && aiCount(state) > 0) m.firstAI = rt;
    if (m.firstBuyer === undefined && state.automation.buyers.some((b) => b.unlocked)) m.firstBuyer = rt;
    const g = prestigeGain(state);
    if (m.fragments1 === undefined && g >= 1) m.fragments1 = rt;
    if (m.fragments10 === undefined && g >= 10) m.fragments10 = rt;
    if (m.fragments15 === undefined && g >= 15) m.fragments15 = rt;
  }
  return { milestones: m, state };
}

/**
 * Enchaîne plusieurs runs : Singularité quand le gain atteint `targetGain(n)`,
 * puis achats de technologies. Renvoie la durée de chaque run et le moment où le Noyau de scripts est débloqué.
 */
export function playCampaign(runs: number, maxRunSeconds = 4 * 3600) {
  const state = createInitialState(0);
  const durations: number[] = [];
  const gains: number[] = [];
  let scriptCoreAfter: number | null = null;
  for (let r = 0; r < runs; r++) {
    const ctx = createContext();
    const target = Math.max(10, Math.ceil(state.fragmentsEarned * 1.0));
    let sec = 0;
    for (; sec < maxRunSeconds; sec++) {
      const minutes = sec / 60;
      const cps = minutes < 10 ? 5 : 1;
      click(state, cps, true);
      for (let k = 0; k < 40; k++) {
        const cands = fluxCandidates(state).filter((c) => isFinite(c.score));
        if (cands.length === 0) break;
        cands.sort((a, b) => a.score - b.score);
        if (state.flux < cands[0].cost || !cands[0].buy()) break;
      }
      spendCycles(state);
      for (let t = 0; t < 10; t++) tick(state, TICK, ctx);
      if (prestigeGain(state) >= target) break;
    }
    durations.push(sec);
    const gain = prestigeGain(state);
    gains.push(gain);
    if (gain < 1) break;
    // Singularité du bot : même fonction que le bouton du joueur.
    prestige(state);
    buyTechs(state);
    if (scriptCoreAfter === null && (state.tech['script_core'] ?? 0) > 0) scriptCoreAfter = r + 1;
  }
  return { durations, gains, scriptCoreAfter, state };
}


/** Petit résumé lisible (minutes). */
export function describe(m: Milestones): string {
  const f = (v?: number) => (v === undefined ? '—' : `${(v / 60).toFixed(1)} min`);
  return [
    `premier générateur : ${m.firstGenerator === undefined ? '—' : m.firstGenerator + ' s'}`,
    `Drone-cliqueur : ${f(m.clicker)}`,
    `première IA : ${f(m.firstAI)}`,
    `premier auto-acheteur : ${f(m.firstBuyer)}`,
    `1 ✦ : ${f(m.fragments1)}`,
    `10 ✦ : ${f(m.fragments10)}`,
    `15 ✦ : ${f(m.fragments15)}`,
  ].join('\n');
}
