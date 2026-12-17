// Contrôleur de partie : possède l'état, la boucle de logique, la sauvegarde et le hors ligne.
// L'interface lit `game.state` et appelle les actions du cœur, puis `game.after(…)` pour les effets.

import { Journal } from '../core/automation/log';
import { createContext, GameEvent, TickContext } from '../core/context';
import { OfflineReport, simulateOffline } from '../core/offline';
import { computeRates, Rates } from '../core/production';
import { defaultStorage, readSave, Storage, writeSave } from '../core/save/save';
import { createInitialState, GameState } from '../core/state';
import { tick, TICK } from '../core/tick';

/** Au-delà de cet écart entre deux images (onglet en arrière-plan), on passe par la simulation par pas. */
const CATCHUP_THRESHOLD = 30;
/** Nombre maximal de ticks traités par image (au-delà, les pas s'allongent). */
const MAX_TICKS_PER_FRAME = 60;
export const AUTOSAVE_INTERVAL = 30;

export class Game {
  state: GameState;
  ctx: TickContext;
  storage: Storage;
  /** Multiplicateur de vitesse (mode debug). */
  speed = 1;
  rates: Rates;
  /** Rapport hors ligne en attente d'affichage. */
  pendingReport: OfflineReport | null = null;
  loadError: string | null = null;
  private acc = 0;
  private sinceSave = 0;
  private eventHandlers: ((e: GameEvent) => void)[] = [];

  constructor(storage: Storage = defaultStorage()) {
    this.storage = storage;
    this.ctx = createContext(new Journal(250));
    let loaded: GameState | null = null;
    try {
      loaded = readSave(storage);
    } catch (e) {
      this.loadError = (e as Error).message;
    }
    this.state = loaded ?? createInitialState();
    this.rates = computeRates(this.state);
    if (loaded) {
      const away = (Date.now() - loaded.savedAt) / 1000;
      if (away > 60) {
        this.pendingReport = simulateOffline(this.state, away, this.ctx);
        this.ctx.journal.push(this.state.time, 'system', `Retour après ${Math.round(away / 60)} min d'absence.`);
      }
    } else {
      this.ctx.journal.push(0, 'system', 'Connexion établie. Bienvenue dans les bas-fonds, technicien.');
    }
    this.flushEvents();
  }

  onEvent(fn: (e: GameEvent) => void): void {
    this.eventHandlers.push(fn);
  }

  /** Transmet les événements accumulés par la logique (succès, Singularités…) à l'interface. */
  flushEvents(): void {
    const evs = this.ctx.events.splice(0);
    for (const e of evs) for (const fn of this.eventHandlers) fn(e);
  }

  /** Avance la logique de `realDt` secondes réelles (appelé à chaque image). */
  advance(realDt: number): void {
    if (realDt <= 0) return;
    if (realDt > CATCHUP_THRESHOLD) {
      // Onglet resté ouvert en arrière-plan : rattrapage à rendement plein.
      const rep = simulateOffline(this.state, realDt * this.speed, this.ctx, 1);
      this.ctx.journal.push(this.state.time, 'system', `Rattrapage : ${Math.round(rep.simulated)} s simulées.`);
      this.acc = 0;
    } else {
      this.acc += realDt * this.speed;
      const n = Math.min(MAX_TICKS_PER_FRAME, Math.floor(this.acc / TICK));
      if (n > 0) {
        // En vitesse ×100, les pas s'allongent plutôt que de multiplier les ticks.
        const step = this.acc / n >= TICK * 2 ? this.acc / n : TICK;
        for (let i = 0; i < n; i++) tick(this.state, step, this.ctx);
        this.acc -= step * n;
        if (this.acc > TICK * MAX_TICKS_PER_FRAME) this.acc = 0;
      }
    }
    this.rates = computeRates(this.state);
    this.sinceSave += realDt;
    if (this.sinceSave >= AUTOSAVE_INTERVAL) this.save();
    this.flushEvents();
  }

  /** À appeler après une action du joueur pour rafraîchir les taux tout de suite. */
  refresh(): void {
    this.rates = computeRates(this.state);
    this.flushEvents();
  }

  save(): void {
    this.sinceSave = 0;
    try {
      writeSave(this.storage, this.state);
    } catch {
      // Stockage plein ou indisponible : on réessaiera à la prochaine sauvegarde.
    }
  }

  replaceState(state: GameState): void {
    this.state = state;
    this.ctx.journal.clear();
    this.acc = 0;
    this.refresh();
    this.save();
  }
}
