// Formules de coût et de paliers des générateurs.

import { COST_GROWTH, FIRST_MILESTONES, MILESTONE_STEP } from '../data/generators';

/** Coût de la prochaine unité quand on en possède déjà `owned` : base × 1,15^owned. */
export function unitCost(base: number, owned: number): number {
  return base * Math.pow(COST_GROWTH, owned);
}

/**
 * Coût cumulé exact de `count` unités à partir de `owned` (somme géométrique) :
 * base × 1,15^owned × (1,15^count − 1) / 0,15.
 */
export function bulkCost(base: number, owned: number, count: number): number {
  if (count <= 0) return 0;
  const r = COST_GROWTH;
  return (base * Math.pow(r, owned) * (Math.pow(r, count) - 1)) / (r - 1);
}

/** Nombre maximal d'unités achetables avec `budget` (inverse de la somme géométrique). */
export function maxAffordable(base: number, owned: number, budget: number): number {
  if (budget <= 0) return 0;
  const r = COST_GROWTH;
  const first = base * Math.pow(r, owned);
  if (budget < first) return 0;
  let n = Math.floor(Math.log((budget * (r - 1)) / first + 1) / Math.log(r));
  // Garde-fous contre les erreurs d'arrondi des flottants.
  while (n > 0 && bulkCost(base, owned, n) > budget) n--;
  while (bulkCost(base, owned, n + 1) <= budget) n++;
  return n;
}

/** Nombre de paliers atteints pour une quantité donnée (25, 50, 100, 200, 300…). */
export function milestonesReached(owned: number): number {
  let n = 0;
  for (const m of FIRST_MILESTONES) if (owned >= m) n++;
  const last = FIRST_MILESTONES[FIRST_MILESTONES.length - 1];
  if (owned >= last + MILESTONE_STEP) n += Math.floor((owned - last) / MILESTONE_STEP);
  return n;
}

/** Prochain palier strictement supérieur à `owned`. */
export function nextMilestone(owned: number): number {
  for (const m of FIRST_MILESTONES) if (owned < m) return m;
  const last = FIRST_MILESTONES[FIRST_MILESTONES.length - 1];
  return last + (Math.floor((owned - last) / MILESTONE_STEP) + 1) * MILESTONE_STEP;
}

/** Palier précédent (ou 0), pour les barres de progression. */
export function previousMilestone(owned: number): number {
  let prev = 0;
  for (const m of FIRST_MILESTONES) if (owned >= m) prev = m;
  const last = FIRST_MILESTONES[FIRST_MILESTONES.length - 1];
  if (owned >= last + MILESTONE_STEP) prev = last + Math.floor((owned - last) / MILESTONE_STEP) * MILESTONE_STEP;
  return prev;
}
