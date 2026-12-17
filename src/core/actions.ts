// Toutes les actions qui modifient l'état de la partie.
// Le joueur (interface) ET les automatisations passent par ces fonctions : aucune logique d'achat en double.

import { AI_MANAGER, CLICKER, GEN_BUYERS, UPGRADE_BUYER } from '../data/automations';
import { GENERATORS } from '../data/generators';
import { TECH_BY_ID } from '../data/tech';
import { UPGRADES, UPGRADES_BY_ID, UpgradeDef } from '../data/upgrades';
import { bulkCost, maxAffordable, nextMilestone } from './formulas';
import { doPrestige } from './prestige';
import { computeRates, Rates } from './production';
import { aiCount, BuyerState, GameState, techLevel } from './state';

// ---------------------------------------------------------------- Flux

/** Ajoute du Flux gagné (production ou clic) : compte aussi dans les statistiques. */
export function earnFlux(state: GameState, amount: number): void {
  if (amount <= 0) return;
  state.flux += amount;
  state.stats.runFlux += amount;
  state.stats.totalFlux += amount;
}

/** Clic sur le noyau. `count` clics d'un coup (le Drone-cliqueur clique par lots). */
export function click(state: GameState, count = 1, manual = true, rates?: Rates): number {
  const r = rates ?? computeRates(state);
  const gain = r.clickValue * count;
  earnFlux(state, gain);
  state.stats.runClicks += count;
  if (manual) state.stats.manualClicks += count;
  else state.stats.autoClicks += count;
  return gain;
}

// ---------------------------------------------------------------- Générateurs

/** Quantité réellement achetée pour un réglage d'achat (x1, x10, x100, max) et son coût. */
export function purchasePreview(state: GameState, gen: number, amount: number | 'max'): { count: number; cost: number } {
  const g = GENERATORS[gen];
  const owned = state.generators[gen].owned;
  if (amount === 'max') {
    const count = maxAffordable(g.baseCost, owned, state.flux);
    // Même à 0, on affiche le prix d'une unité.
    return { count, cost: bulkCost(g.baseCost, owned, Math.max(1, count)) };
  }
  return { count: amount, cost: bulkCost(g.baseCost, owned, amount) };
}

/**
 * Achète `amount` unités (tout ou rien) ou le maximum abordable.
 * `budget` limite la dépense (réserve des auto-acheteurs). Renvoie le nombre d'unités achetées.
 */
export function buyGenerator(state: GameState, gen: number, amount: number | 'max', budget = state.flux): number {
  if (!isGeneratorVisible(state, gen)) return 0;
  const g = GENERATORS[gen];
  const s = state.generators[gen];
  const limit = Math.min(budget, state.flux);
  const count = amount === 'max' ? maxAffordable(g.baseCost, s.owned, limit) : amount;
  if (count <= 0) return 0;
  const cost = bulkCost(g.baseCost, s.owned, count);
  if (cost > limit) return 0;
  state.flux -= cost;
  s.owned += count;
  state.stats.generatorsBought += count;
  return count;
}

/** Un générateur est visible dès que le précédent a été acheté une fois (ou qu'on en possède). */
export function isGeneratorVisible(state: GameState, gen: number): boolean {
  if (gen === 0) return true;
  return state.generators[gen].owned > 0 || state.generators[gen - 1].owned > 0;
}

/** Unités manquantes pour atteindre le prochain palier de bonus. */
export function unitsToNextMilestone(state: GameState, gen: number): number {
  const owned = state.generators[gen].owned;
  return nextMilestone(owned) - owned;
}

// ---------------------------------------------------------------- Améliorations

export function isUpgradeAvailable(state: GameState, u: UpgradeDef): boolean {
  if (state.upgrades[u.id]) return false;
  const r = u.requires;
  switch (r.type) {
    case 'owned':
      return state.generators[r.gen].owned >= r.count;
    case 'runFlux':
      return state.stats.runFlux >= r.value;
    case 'runClicks':
      return state.stats.runClicks >= r.value;
    case 'ais':
      return aiCount(state) >= r.count;
  }
}

export function availableUpgrades(state: GameState): UpgradeDef[] {
  return UPGRADES.filter((u) => isUpgradeAvailable(state, u)).sort((a, b) => a.cost - b.cost);
}

export function buyUpgrade(state: GameState, id: string): boolean {
  const u = UPGRADES_BY_ID[id];
  if (!u || !isUpgradeAvailable(state, u) || state.flux < u.cost) return false;
  state.flux -= u.cost;
  state.upgrades[id] = true;
  state.stats.upgradesBoughtRun++;
  return true;
}

/** Achète toutes les améliorations abordables, de la moins chère à la plus chère. */
export function buyAllUpgrades(state: GameState): string[] {
  const bought: string[] = [];
  for (const u of availableUpgrades(state)) {
    if (state.flux < u.cost) break;
    if (buyUpgrade(state, u.id)) bought.push(u.id);
  }
  return bought;
}

// ---------------------------------------------------------------- Drone-cliqueur

export function canUnlockClicker(state: GameState): boolean {
  return !state.automation.clicker.unlocked && state.stats.totalFlux >= CLICKER.unlockTotalFlux;
}

export function unlockClicker(state: GameState): boolean {
  if (!canUnlockClicker(state) || state.flux < CLICKER.unlockCost) return false;
  state.flux -= CLICKER.unlockCost;
  state.automation.clicker.unlocked = true;
  return true;
}

export function clickerLevelCost(state: GameState): number | null {
  const lvl = state.automation.clicker.level;
  return lvl >= CLICKER.speeds.length - 1 ? null : CLICKER.levelCost(lvl);
}

export function upgradeClicker(state: GameState): boolean {
  const c = state.automation.clicker;
  const cost = clickerLevelCost(state);
  if (!c.unlocked || cost === null || state.cycles < cost) return false;
  state.cycles -= cost;
  c.level++;
  return true;
}

// ---------------------------------------------------------------- IA gestionnaires

export function aiCost(gen: number): number {
  return GENERATORS[gen].baseCost * AI_MANAGER.costFactor;
}

export function canAssignAI(state: GameState, gen: number): boolean {
  const s = state.generators[gen];
  return !s.ai && s.owned >= AI_MANAGER.ownedRequired;
}

export function assignAI(state: GameState, gen: number): boolean {
  if (!canAssignAI(state, gen) || state.flux < aiCost(gen)) return false;
  state.flux -= aiCost(gen);
  state.generators[gen].ai = true;
  return true;
}

// ---------------------------------------------------------------- Auto-acheteurs

export function unlockBuyer(state: GameState, gen: number): boolean {
  const b = state.automation.buyers[gen];
  const cost = GEN_BUYERS.unlockCost(gen);
  if (b.unlocked || !state.generators[gen].ai || state.cycles < cost) return false;
  state.cycles -= cost;
  b.unlocked = true;
  return true;
}

export function buyerSpeedCost(state: GameState): number | null {
  const lvl = state.automation.buyerSpeed;
  return lvl >= GEN_BUYERS.intervals.length - 1 ? null : GEN_BUYERS.speedCost(lvl);
}

export function upgradeBuyerSpeed(state: GameState): boolean {
  const cost = buyerSpeedCost(state);
  if (cost === null || state.cycles < cost || !state.automation.buyers.some((b) => b.unlocked)) return false;
  state.cycles -= cost;
  state.automation.buyerSpeed++;
  return true;
}

export function setBuyer(state: GameState, gen: number, patch: Partial<Omit<BuyerState, 'unlocked'>>): void {
  const b = state.automation.buyers[gen];
  Object.assign(b, patch);
  b.reserve = Math.min(GEN_BUYERS.maxReserve, Math.max(0, b.reserve));
  b.priority = Math.max(1, Math.min(99, Math.round(b.priority)));
}

export function canUnlockUpgradeBuyer(state: GameState): boolean {
  const ub = state.automation.upgradeBuyer;
  return !ub.unlocked && (aiCount(state) >= UPGRADE_BUYER.aisRequired || techLevel(state, 'bootstrap') > 0);
}

export function unlockUpgradeBuyer(state: GameState): boolean {
  if (!canUnlockUpgradeBuyer(state) || state.cycles < UPGRADE_BUYER.unlockCost) return false;
  state.cycles -= UPGRADE_BUYER.unlockCost;
  state.automation.upgradeBuyer.unlocked = true;
  return true;
}

// ---------------------------------------------------------------- Singularité et technologies

export function prestige(state: GameState): number {
  return doPrestige(state);
}

export type TechStatus = 'maxed' | 'locked' | 'available';

export function techStatus(state: GameState, id: string): TechStatus {
  const t = TECH_BY_ID[id];
  const lvl = techLevel(state, id);
  if (lvl >= t.costs.length) return 'maxed';
  if (t.requires?.some((r) => techLevel(state, r) < 1)) return 'locked';
  if ((t.minPrestiges ?? 0) > state.stats.prestiges) return 'locked';
  return 'available';
}

export function techCost(state: GameState, id: string): number | null {
  const t = TECH_BY_ID[id];
  const lvl = techLevel(state, id);
  return lvl >= t.costs.length ? null : t.costs[lvl];
}

export function buyTech(state: GameState, id: string): boolean {
  const cost = techCost(state, id);
  if (cost === null || techStatus(state, id) !== 'available' || state.fragments < cost) return false;
  state.fragments -= cost;
  state.tech[id] = techLevel(state, id) + 1;
  return true;
}
