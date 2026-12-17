// Contexte d'exécution passé au tick : journal et événements destinés à l'interface.
// Il ne fait pas partie de la sauvegarde.

import { Journal } from './automation/log';

export type GameEvent =
  | { type: 'achievement'; id: string }
  | { type: 'prestige'; gain: number; auto: boolean }
  | { type: 'ruleFired'; ruleId: string }
  | { type: 'unlock'; text: string };

export interface TickContext {
  journal: Journal;
  events: GameEvent[];
  /** Rendement appliqué à la production (1 en jeu, < 1 pendant la simulation hors ligne). */
  efficiency: number;
}

export function createContext(journal = new Journal()): TickContext {
  return { journal, events: [], efficiency: 1 };
}
