// Gains hors ligne : l'absence est rejouée par pas (et non via un simple multiplicateur),
// pour que les automatisations continuent d'acheter, de scripter et de déclencher des Singularités.

import { TECH_VALUES } from '../data/tech';
import { TickContext } from './context';
import { GameState, techLevel } from './state';
import { tick } from './tick';

/** Pas de simulation minimal (secondes). */
export const OFFLINE_STEP = 10;
/** Nombre maximal de pas : au-delà, les pas s'allongent pour rester rapide. */
export const OFFLINE_MAX_STEPS = 3000;

export function offlineEfficiency(state: GameState): number {
  return TECH_VALUES.offlineRates[Math.min(techLevel(state, 'offline_rate'), TECH_VALUES.offlineRates.length - 1)];
}

export function offlineCapSeconds(state: GameState): number {
  const h = TECH_VALUES.offlineCapsHours[Math.min(techLevel(state, 'offline_cap'), TECH_VALUES.offlineCapsHours.length - 1)];
  return h * 3600;
}

export interface OfflineReport {
  /** Durée réelle d'absence. */
  away: number;
  /** Durée effectivement simulée (plafonnée). */
  simulated: number;
  steps: number;
  efficiency: number;
  flux: number;
  cycles: number;
  generators: number;
  upgrades: number;
  prestiges: number;
  fragments: number;
}

/**
 * Simule `seconds` d'absence. `efficiency` vaut le rendement hors ligne (onglet fermé)
 * ou 1 (onglet resté ouvert en arrière-plan). Le plafond de durée s'applique dans les deux cas.
 */
export function simulateOffline(
  state: GameState,
  seconds: number,
  ctx: TickContext,
  efficiency = offlineEfficiency(state),
): OfflineReport {
  const simulated = Math.max(0, Math.min(seconds, offlineCapSeconds(state)));
  const steps = Math.min(OFFLINE_MAX_STEPS, Math.ceil(simulated / OFFLINE_STEP));
  const step = steps > 0 ? simulated / steps : 0;

  const before = {
    totalFlux: state.stats.totalFlux,
    gens: state.stats.generatorsBought,
    prestiges: state.stats.prestiges,
    fragments: state.fragmentsEarned,
    upgrades: Object.keys(state.upgrades).length,
    cycles: state.cycles,
  };
  let upgradesBought = 0;

  const prevEff = ctx.efficiency;
  ctx.efficiency = efficiency;
  for (let i = 0; i < steps; i++) {
    const upBefore = Object.keys(state.upgrades).length;
    const prestBefore = state.stats.prestiges;
    tick(state, step, ctx);
    // Une Singularité remet les améliorations à zéro : on compte les achats pas à pas.
    if (state.stats.prestiges === prestBefore) upgradesBought += Math.max(0, Object.keys(state.upgrades).length - upBefore);
  }
  ctx.efficiency = prevEff;

  state.stats.longestOffline = Math.max(state.stats.longestOffline, seconds);
  return {
    away: seconds,
    simulated,
    steps,
    efficiency,
    flux: state.stats.totalFlux - before.totalFlux,
    cycles: Math.max(0, state.cycles - before.cycles),
    generators: state.stats.generatorsBought - before.gens,
    upgrades: upgradesBought,
    prestiges: state.stats.prestiges - before.prestiges,
    fragments: state.fragmentsEarned - before.fragments,
  };
}
