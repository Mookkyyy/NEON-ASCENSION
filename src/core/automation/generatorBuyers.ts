// Auto-acheteurs de générateurs : mode d'achat, réserve minimale et priorité.

import { GEN_BUYERS } from '../../data/automations';
import { GENERATORS } from '../../data/generators';
import { buyGenerator, unitsToNextMilestone } from '../actions';
import { BuyerState, GameState, techLevel } from '../state';
import { Journal } from './log';

/** Intervalle effectif (secondes) entre deux passages des auto-acheteurs. */
export function buyerInterval(state: GameState): number {
  const base = GEN_BUYERS.intervals[Math.min(state.automation.buyerSpeed, GEN_BUYERS.intervals.length - 1)];
  return techLevel(state, 'fast_buyers') > 0 ? base / 2 : base;
}

/** Un auto-acheteur fonctionne s'il est débloqué, activé et si l'IA du générateur est assignée. */
export function isBuyerActive(state: GameState, gen: number): boolean {
  const b = state.automation.buyers[gen];
  return b.unlocked && b.enabled && state.generators[gen].ai;
}

/** Ordre de passage : priorité croissante, puis palier croissant en cas d'égalité. */
export function buyerOrder(state: GameState): number[] {
  return state.automation.buyers
    .map((b, gen) => ({ b, gen }))
    .sort((x, y) => x.b.priority - y.b.priority || x.gen - y.gen)
    .map((x) => x.gen);
}

/** Quantité visée par un auto-acheteur selon son mode. */
export function buyerAmount(state: GameState, gen: number, b: BuyerState): number {
  switch (b.mode) {
    case 'x1':
      return 1;
    case 'x10':
      return 10;
    case 'milestone':
      return unitsToNextMilestone(state, gen);
  }
}

/** Budget autorisé : on ne descend jamais sous `reserve` × Flux actuel. */
export function buyerBudget(state: GameState, b: BuyerState): number {
  return state.flux * (1 - b.reserve);
}

/** Un passage de tous les auto-acheteurs, dans l'ordre de priorité. Renvoie le nombre d'unités achetées. */
export function runBuyersOnce(state: GameState, journal?: Journal): number {
  let total = 0;
  for (const gen of buyerOrder(state)) {
    if (!isBuyerActive(state, gen)) continue;
    const b = state.automation.buyers[gen];
    const n = buyGenerator(state, gen, buyerAmount(state, gen, b), buyerBudget(state, b));
    if (n > 0) {
      total += n;
      journal?.push(state.time, 'buyer', `+${n} ${GENERATORS[gen].name}`);
    }
  }
  return total;
}

/** Appelé à chaque tick : accumule le temps et fait autant de passages que nécessaire (plafonné). */
export function runGeneratorBuyers(state: GameState, dt: number, journal?: Journal): void {
  if (!state.automation.buyers.some((b) => b.unlocked)) return;
  const a = state.automation;
  const interval = buyerInterval(state);
  a.buyerAcc += dt;
  let passes = 0;
  while (a.buyerAcc >= interval && passes < 20) {
    a.buyerAcc -= interval;
    passes++;
    if (runBuyersOnce(state, journal) === 0) break;
  }
  // Pas d'accumulation infinie quand rien n'est achetable.
  if (a.buyerAcc > interval) a.buyerAcc = interval;
}
