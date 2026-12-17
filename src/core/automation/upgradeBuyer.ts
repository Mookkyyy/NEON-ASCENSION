// Auto-acheteur d'améliorations : la moins chère d'abord, ou la plus rentable.

import { UPGRADE_BUYER } from '../../data/automations';
import { UpgradeDef } from '../../data/upgrades';
import { availableUpgrades, buyUpgrade } from '../actions';
import { computeRates } from '../production';
import { GameState } from '../state';
import { Journal } from './log';

/**
 * Rentabilité d'une amélioration : coût / gain de Flux/s effectif (Drone-cliqueur compris).
 * Plus c'est petit, mieux c'est. Infinity si elle n'augmente pas la production (ex. Cycles).
 */
export function upgradePayback(state: GameState, u: UpgradeDef, baseEffective?: number): number {
  const before = baseEffective ?? computeRates(state).effective;
  state.upgrades[u.id] = true;
  const after = computeRates(state).effective;
  delete state.upgrades[u.id];
  const delta = after - before;
  return delta > 0 ? u.cost / delta : Infinity;
}

/** Choisit la prochaine amélioration à acheter selon le mode (null si aucune n'est disponible). */
export function pickUpgrade(state: GameState, mode: 'cheapest' | 'roi'): UpgradeDef | null {
  const list = availableUpgrades(state);
  if (list.length === 0) return null;
  if (mode === 'cheapest') return list[0];
  const base = computeRates(state).effective;
  let best: UpgradeDef | null = null;
  let bestScore = Infinity;
  for (const u of list) {
    const score = upgradePayback(state, u, base);
    if (score < bestScore) {
      best = u;
      bestScore = score;
    }
  }
  // Aucune n'augmente la production : on retombe sur la moins chère.
  return best ?? list[0];
}

export function runUpgradeBuyer(state: GameState, dt: number, journal?: Journal): void {
  const ub = state.automation.upgradeBuyer;
  if (!ub.unlocked || !ub.enabled) return;
  ub.acc += dt;
  if (ub.acc < UPGRADE_BUYER.interval) return;
  ub.acc = 0;
  for (let k = 0; k < UPGRADE_BUYER.perPass; k++) {
    const u = pickUpgrade(state, ub.mode);
    // On attend la meilleure : pas d'achat d'une autre à la place.
    if (!u || state.flux < u.cost) break;
    if (!buyUpgrade(state, u.id)) break;
    journal?.push(state.time, 'upgradeBuyer', `Amélioration : ${u.name}`);
  }
}
