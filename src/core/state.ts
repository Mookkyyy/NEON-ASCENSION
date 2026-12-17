// État complet de la partie. Uniquement des données sérialisables (JSON) : aucune classe, aucun DOM.

import { GENERATORS } from '../data/generators';

export const SAVE_VERSION = 1;

export type BuyMode = 'x1' | 'x10' | 'milestone';
export type BuyAmount = 1 | 10 | 100 | 'max';

export interface GeneratorState {
  owned: number;
  /** IA gestionnaire assignée à ce générateur. */
  ai: boolean;
}

export interface BuyerState {
  /** Débloqué en Cycles : reste acquis après une Singularité. */
  unlocked: boolean;
  enabled: boolean;
  mode: BuyMode;
  /** Part du Flux à ne jamais dépenser (0 à 0,95). */
  reserve: number;
  /** Ordre de passage : le plus petit passe en premier. */
  priority: number;
}

export type ConditionType = 'flux' | 'fluxRate' | 'genOwned' | 'runTime' | 'prestigeGain';

export interface RuleCondition {
  type: ConditionType;
  /** Générateur visé (pour genOwned). */
  gen: number;
  /** Seuil : la condition est vraie si la valeur mesurée est ≥ value. runTime est en minutes. */
  value: number;
}

export type RuleAction =
  | { type: 'buyGen'; gen: number; amount: 1 | 10 | 'max' }
  | { type: 'buyAllUpgrades' }
  | { type: 'toggleBuyer'; gen: number; on: boolean }
  | { type: 'prestige' };

export interface Rule {
  id: string;
  enabled: boolean;
  cond: RuleCondition;
  action: RuleAction;
  /** Nombre de déclenchements (statistique et indicateur). */
  fires: number;
  /** Instant de jeu du dernier déclenchement (pour le clignotement de l'éditeur). */
  lastFired: number;
}

export type AutoPrestigeMode = 'gain' | 'percent' | 'time';

export interface Options {
  notation: 'suffix' | 'scientific';
  reducedEffects: boolean;
  sound: boolean;
  volume: number;
  journalVisible: boolean;
  journalFilter: Record<string, boolean>;
  buyAmount: BuyAmount;
}

export interface Stats {
  /** Flux gagné depuis le tout début (toutes runs). */
  totalFlux: number;
  /** Flux gagné pendant la run en cours (sert au calcul de la Singularité). */
  runFlux: number;
  runTime: number;
  totalTime: number;
  manualClicks: number;
  /** Clics de la run (manuels + drone), pour les améliorations de clic. */
  runClicks: number;
  autoClicks: number;
  prestiges: number;
  bestPrestigeGain: number;
  fastestPrestige: number;
  upgradesBoughtRun: number;
  ruleFires: number;
  titleClicks: number;
  longestOffline: number;
  frugalPrestiges: number;
  generatorsBought: number;
}

export interface GameState {
  version: number;
  flux: number;
  cycles: number;
  /** Solde de Fragments, dépensé dans l'arbre de technologies. */
  fragments: number;
  /** Fragments gagnés au total : base du bonus de +2 % par Fragment. */
  fragmentsEarned: number;
  generators: GeneratorState[];
  upgrades: Record<string, boolean>;
  achievements: Record<string, boolean>;
  tech: Record<string, number>;
  automation: {
    clicker: { unlocked: boolean; enabled: boolean; level: number; acc: number };
    buyers: BuyerState[];
    buyerSpeed: number;
    buyerAcc: number;
    upgradeBuyer: { unlocked: boolean; enabled: boolean; mode: 'cheapest' | 'roi'; acc: number };
    autoPrestige: { enabled: boolean; mode: AutoPrestigeMode; value: number };
    scripts: { enabled: boolean; rules: Rule[]; nextId: number };
  };
  stats: Stats;
  /** Temps de jeu écoulé (secondes), sert d'horloge interne. */
  time: number;
  /** Instant réel (ms) de la dernière sauvegarde, pour les gains hors ligne. */
  savedAt: number;
  options: Options;
}

export function createInitialState(now = Date.now()): GameState {
  return {
    version: SAVE_VERSION,
    flux: 0,
    cycles: 0,
    fragments: 0,
    fragmentsEarned: 0,
    generators: GENERATORS.map(() => ({ owned: 0, ai: false })),
    upgrades: {},
    achievements: {},
    tech: {},
    automation: {
      clicker: { unlocked: false, enabled: true, level: 0, acc: 0 },
      buyers: GENERATORS.map((_, i) => ({
        unlocked: false,
        enabled: true,
        mode: 'x1' as BuyMode,
        reserve: 0,
        priority: i + 1,
      })),
      buyerSpeed: 0,
      buyerAcc: 0,
      upgradeBuyer: { unlocked: false, enabled: true, mode: 'cheapest', acc: 0 },
      autoPrestige: { enabled: false, mode: 'gain', value: 10 },
      scripts: { enabled: true, rules: [], nextId: 1 },
    },
    stats: {
      totalFlux: 0,
      runFlux: 0,
      runTime: 0,
      totalTime: 0,
      manualClicks: 0,
      runClicks: 0,
      autoClicks: 0,
      prestiges: 0,
      bestPrestigeGain: 0,
      fastestPrestige: 0,
      upgradesBoughtRun: 0,
      ruleFires: 0,
      titleClicks: 0,
      longestOffline: 0,
      frugalPrestiges: 0,
      generatorsBought: 0,
    },
    time: 0,
    savedAt: now,
    options: {
      notation: 'suffix',
      reducedEffects: false,
      sound: false,
      volume: 0.5,
      journalVisible: true,
      journalFilter: {},
      buyAmount: 1,
    },
  };
}

export function techLevel(state: GameState, id: string): number {
  return state.tech[id] ?? 0;
}

export function aiCount(state: GameState): number {
  return state.generators.filter((g) => g.ai).length;
}
