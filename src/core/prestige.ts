// Singularité (prestige) : gain de Fragments et remise à zéro de la run.

import { GENERATORS } from '../data/generators';
import { TECH_VALUES } from '../data/tech';
import { createInitialState, GameState, techLevel } from './state';

/** Flux de run nécessaire pour 1 Fragment (la racine carrée fait le reste). */
export const PRESTIGE_DIVISOR = 1e12;

function fragmentMult(state: GameState): number {
  return 1 + TECH_VALUES.fragBoostPerLevel * techLevel(state, 'frag_boost');
}

/** Fragments gagnés si l'on déclenchait une Singularité maintenant : floor(√(Flux de la run / 1e12) × bonus). */
export function prestigeGain(state: GameState): number {
  return Math.floor(Math.sqrt(state.stats.runFlux / PRESTIGE_DIVISOR) * fragmentMult(state));
}

/** Flux de run nécessaire pour atteindre le Fragment suivant (pour l'aperçu). */
export function fluxForNextFragment(state: GameState): number {
  const next = prestigeGain(state) + 1;
  const root = next / fragmentMult(state);
  return root * root * PRESTIGE_DIVISOR;
}

/**
 * Déclenche une Singularité si elle rapporte au moins 1 Fragment.
 * Conservé : Fragments, technologies, succès, déblocages et réglages des automatisations, statistiques globales.
 * Remis à zéro : Flux, Cycles, générateurs, améliorations, IA (sauf Mémoire persistante).
 */
export function doPrestige(state: GameState): number {
  const gain = prestigeGain(state);
  if (gain < 1) return 0;
  const s = state.stats;
  state.fragments += gain;
  state.fragmentsEarned += gain;
  s.prestiges++;
  s.bestPrestigeGain = Math.max(s.bestPrestigeGain, gain);
  s.fastestPrestige = s.fastestPrestige === 0 ? s.runTime : Math.min(s.fastestPrestige, s.runTime);
  if (s.upgradesBoughtRun === 0 && gain >= 5) s.frugalPrestiges++;

  const keepAI = techLevel(state, 'persistent_ai') > 0;
  const keepCycles = techLevel(state, 'cycle_cache') > 0 ? state.cycles * TECH_VALUES.cycleCacheKeep : 0;
  state.flux = 0;
  state.cycles = keepCycles;
  state.upgrades = {};
  state.generators = GENERATORS.map((_, i) => ({ owned: 0, ai: keepAI ? state.generators[i].ai : false }));
  if (techLevel(state, 'start_kit') > 0) {
    TECH_VALUES.startKit.forEach((n, i) => (state.generators[i].owned = n));
  }
  s.runFlux = 0;
  s.runTime = 0;
  s.runClicks = 0;
  s.upgradesBoughtRun = 0;
  state.automation.clicker.acc = 0;
  state.automation.buyerAcc = 0;
  state.automation.upgradeBuyer.acc = 0;
  return gain;
}

/** Remise à zéro totale (Options → Réinitialiser). Garde seulement les options d'affichage. */
export function hardReset(state: GameState): GameState {
  const fresh = createInitialState();
  fresh.options = state.options;
  return fresh;
}
