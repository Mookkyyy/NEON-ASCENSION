// Vérification des succès.

import { ACHIEVEMENTS, AchievementCond } from '../data/achievements';
import { aiCount, GameState } from './state';

export function condMet(state: GameState, c: AchievementCond): boolean {
  switch (c.type) {
    case 'totalFlux':
      return state.stats.totalFlux >= c.value;
    case 'manualClicks':
      return state.stats.manualClicks >= c.value;
    case 'owned':
      return state.generators[c.gen].owned >= c.value;
    case 'ais':
      return aiCount(state) >= c.value;
    case 'prestiges':
      return state.stats.prestiges >= c.value;
    case 'fragments':
      return state.fragmentsEarned >= c.value;
    case 'ruleFires':
      return state.stats.ruleFires >= c.value;
    case 'stat':
      return state.stats[c.key] >= c.value;
  }
}

/** Débloque les succès nouvellement remplis et renvoie leurs identifiants. */
export function checkAchievements(state: GameState): string[] {
  const unlocked: string[] = [];
  for (const a of ACHIEVEMENTS) {
    if (state.achievements[a.id]) continue;
    if (condMet(state, a.cond)) {
      state.achievements[a.id] = true;
      unlocked.push(a.id);
    }
  }
  return unlocked;
}
