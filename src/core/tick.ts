// Un tick de logique : production, automatisation, succès.
// La boucle principale appelle tick(state, 0,1) dix fois par seconde ; la simulation hors ligne l'appelle par pas plus longs.

import { ACHIEVEMENTS } from '../data/achievements';
import { earnFlux } from './actions';
import { runAutomation } from './automation/engine';
import { checkAchievements } from './achievements';
import { TickContext } from './context';
import { computeRates } from './production';
import { GameState } from './state';

/** Durée d'un tick en jeu normal (secondes) : 10 ticks par seconde. */
export const TICK = 0.1;

export function tick(state: GameState, dt: number, ctx: TickContext): void {
  state.time += dt;
  state.stats.runTime += dt;
  state.stats.totalTime += dt;

  const rates = computeRates(state);
  earnFlux(state, rates.flux * dt * ctx.efficiency);
  state.cycles += rates.cycles * dt * ctx.efficiency;

  runAutomation(state, dt, rates, ctx);

  for (const id of checkAchievements(state)) {
    ctx.events.push({ type: 'achievement', id });
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (def) ctx.journal.push(state.time, 'system', `Succès débloqué : ${def.name}`);
  }
}
