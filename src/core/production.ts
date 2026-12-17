// Calcul des taux de production (Flux/s, Cycles/s, valeur du clic).
//
// production du générateur i = prodBase_i × quantité_i × palier^paliersAtteints
//                              × améliorations_i × IA_i × multiplicateurGlobal
// multiplicateurGlobal = améliorations globales × (1 + 0,02 × Fragments gagnés)
//                        × (1 + bonus des succès) × (1 + 0,25 × Rétro-ingénierie)
// clic = (1 + bonus fixes) × multiplicateurs de clic + %clic × Flux/s

import { ACHIEVEMENTS } from '../data/achievements';
import { AI_MANAGER, CLICKER } from '../data/automations';
import { GENERATORS } from '../data/generators';
import { TECH_VALUES } from '../data/tech';
import { UPGRADES_BY_ID } from '../data/upgrades';
import { milestonesReached } from './formulas';
import { GameState, techLevel } from './state';

/** Bonus de production par Fragment gagné. */
export const FRAGMENT_BONUS = 0.02;

export interface Rates {
  /** Production totale par générateur (Flux/s). */
  genProd: number[];
  /** Multiplicateur appliqué à une unité de chaque générateur (pour l'affichage « par unité »). */
  genMult: number[];
  flux: number;
  cycles: number;
  clickValue: number;
  /** Clics par seconde du Drone-cliqueur (0 s'il est inactif). */
  clickerSpeed: number;
  /** Flux/s effectif, Drone-cliqueur compris : sert aux comparaisons de rentabilité. */
  effective: number;
  globalMult: number;
  fragmentMult: number;
  achievementMult: number;
}

export function achievementBonus(state: GameState): number {
  let b = 0;
  for (const a of ACHIEVEMENTS) if (state.achievements[a.id]) b += a.bonus;
  return b;
}

export function milestoneBase(state: GameState): number {
  return techLevel(state, 'milestone') > 0 ? TECH_VALUES.milestoneMult : 2;
}

export function clickerSpeed(state: GameState): number {
  const c = state.automation.clicker;
  if (!c.unlocked || !c.enabled) return 0;
  return CLICKER.speeds[Math.min(c.level, CLICKER.speeds.length - 1)] + techLevel(state, 'overclock') * TECH_VALUES.overclockPerLevel;
}

export function computeRates(state: GameState): Rates {
  let upgradeGlobal = 1;
  let clickAdd = 0;
  let clickMult = 1;
  let clickPct = techLevel(state, 'click_echo') * TECH_VALUES.clickEchoPerLevel;
  let cycleMult = Math.pow(2, techLevel(state, 'cycle_boost'));
  const genUpgrade = GENERATORS.map(() => 1);

  for (const id in state.upgrades) {
    if (!state.upgrades[id]) continue;
    const u = UPGRADES_BY_ID[id];
    if (!u) continue;
    const e = u.effect;
    switch (e.type) {
      case 'genMult':
        genUpgrade[e.gen] *= e.mult;
        break;
      case 'globalMult':
        upgradeGlobal *= e.mult;
        break;
      case 'clickAdd':
        clickAdd += e.value;
        break;
      case 'clickMult':
        clickMult *= e.mult;
        break;
      case 'clickPct':
        clickPct += e.value;
        break;
      case 'cycleMult':
        cycleMult *= e.mult;
        break;
    }
  }

  const fragmentMult = 1 + FRAGMENT_BONUS * state.fragmentsEarned;
  const achievementMult = 1 + achievementBonus(state);
  const techMult = 1 + TECH_VALUES.prodBoostPerLevel * techLevel(state, 'prod_boost');
  const globalMult = upgradeGlobal * fragmentMult * achievementMult * techMult;
  const mBase = milestoneBase(state);

  const genProd: number[] = [];
  const genMult: number[] = [];
  let flux = 0;
  let cycles = 0;
  GENERATORS.forEach((g, i) => {
    const s = state.generators[i];
    const mult =
      Math.pow(mBase, milestonesReached(s.owned)) * genUpgrade[i] * (s.ai ? AI_MANAGER.prodMult : 1) * globalMult;
    genMult.push(mult);
    const p = g.baseProd * s.owned * mult;
    genProd.push(p);
    flux += p;
    if (s.ai) cycles += AI_MANAGER.cyclesPerTier * (i + 1);
  });
  cycles *= cycleMult;

  const clickValue = (1 + clickAdd) * clickMult + clickPct * flux;
  const speed = clickerSpeed(state);
  return {
    genProd,
    genMult,
    flux,
    cycles,
    clickValue,
    clickerSpeed: speed,
    effective: flux + clickValue * speed,
    globalMult,
    fragmentMult,
    achievementMult,
  };
}
