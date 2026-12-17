// Auto-Singularité : déclenche le prestige quand la condition choisie est remplie.

import { AUTO_PRESTIGE } from '../../data/automations';
import { prestige } from '../actions';
import { TickContext } from '../context';
import { prestigeGain } from '../prestige';
import { GameState, techLevel } from '../state';

export function isAutoPrestigeUnlocked(state: GameState): boolean {
  return techLevel(state, 'auto_prestige') > 0;
}

/**
 * Condition de l'Auto-Singularité :
 * - gain    : gain ≥ X Fragments
 * - percent : gain ≥ X % des Fragments gagnés au total (vrai dès 1 Fragment s'il n'y en a aucun)
 * - time    : durée de la run ≥ X minutes (et au moins 1 Fragment)
 */
export function autoPrestigeReady(state: GameState): boolean {
  const ap = state.automation.autoPrestige;
  const gain = prestigeGain(state);
  if (gain < 1 || state.stats.runTime < AUTO_PRESTIGE.minRunTime) return false;
  switch (ap.mode) {
    case 'gain':
      return gain >= ap.value;
    case 'percent':
      return state.fragmentsEarned === 0 || gain >= (state.fragmentsEarned * ap.value) / 100;
    case 'time':
      return state.stats.runTime >= ap.value * 60;
  }
}

export function runAutoPrestige(state: GameState, ctx: TickContext): boolean {
  const ap = state.automation.autoPrestige;
  if (!ap.enabled || !isAutoPrestigeUnlocked(state) || !autoPrestigeReady(state)) return false;
  const gain = prestige(state);
  if (gain <= 0) return false;
  ctx.journal.push(state.time, 'autoPrestige', `Singularité automatique : +${gain} ✦`);
  ctx.events.push({ type: 'prestige', gain, auto: true });
  return true;
}
