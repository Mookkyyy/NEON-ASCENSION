// Moteur d'automatisation : appelé à chaque tick, dans un ordre fixe.
// 1. Drone-cliqueur  2. Noyau de scripts  3. Auto-acheteurs de générateurs
// 4. Auto-acheteur d'améliorations  5. Auto-Singularité
// Les scripts passent avant les auto-acheteurs : une règle peut ainsi couper un acheteur avant qu'il dépense.

import { click } from '../actions';
import { TickContext } from '../context';
import { Rates } from '../production';
import { GameState } from '../state';
import { runAutoPrestige } from './autoPrestige';
import { runGeneratorBuyers } from './generatorBuyers';
import { runScripts } from './scripts';
import { runUpgradeBuyer } from './upgradeBuyer';

export function runClicker(state: GameState, dt: number, rates: Rates, efficiency: number): void {
  const c = state.automation.clicker;
  if (rates.clickerSpeed <= 0) return;
  c.acc += dt * rates.clickerSpeed;
  const n = Math.floor(c.acc);
  if (n <= 0) return;
  c.acc -= n;
  // Le rendement hors ligne s'applique aussi aux clics du drone.
  click(state, n * efficiency, false, rates);
}

export function runAutomation(state: GameState, dt: number, rates: Rates, ctx: TickContext): void {
  runClicker(state, dt, rates, ctx.efficiency);
  runScripts(state, ctx);
  runGeneratorBuyers(state, dt, ctx.journal);
  runUpgradeBuyer(state, dt, ctx.journal);
  runAutoPrestige(state, ctx);
}
