// Paramètres des automatisations du Centre de contrôle IA.
// Tous les coûts et vitesses sont ici : le moteur (src/core/automation) ne contient que des règles.

export const CLICKER = {
  name: 'Drone-cliqueur',
  desc: 'Un drone qui clique à votre place. Il ne se plaint jamais du canal carpien.',
  /** Flux gagné au total (toutes runs confondues) pour pouvoir l'acheter. */
  unlockTotalFlux: 5_000,
  unlockCost: 2_500,
  /** Clics par seconde selon le niveau (index = niveau). */
  speeds: [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20],
  /** Coût en Cycles pour passer du niveau n au niveau n + 1. */
  levelCost: (level: number) => Math.ceil(10 * Math.pow(1.6, level + 1)),
};

export const AI_MANAGER = {
  name: 'IA gestionnaire',
  /** Unités du générateur à posséder avant de pouvoir lui assigner une IA. */
  ownedRequired: 25,
  /** Coût d'assignation = facteur × coût de base du générateur. */
  costFactor: 2_000,
  /** Multiplicateur de production du générateur géré. */
  prodMult: 2,
  /** Cycles produits par seconde = cyclesPerTier × palier (1 à 10). */
  cyclesPerTier: 0.1,
  names: ['K1-RA', 'B0T-H', 'Q-BIT', 'SOL-R', 'ORB-X', 'L1FT', 'SELEN', 'HELIO', 'NEXUS', 'ZÉRO'],
};

export const GEN_BUYERS = {
  name: 'Auto-acheteurs',
  /** Coût en Cycles du débloquage de l'auto-acheteur du générateur i (0 à 9). */
  unlockCost: (gen: number) => Math.ceil(25 * Math.pow(1.5, gen)),
  /** Intervalle entre deux passages (secondes) selon le niveau de vitesse. */
  intervals: [2, 1.5, 1, 0.75, 0.5, 0.3, 0.2, 0.1],
  speedCost: (level: number) => Math.ceil(50 * Math.pow(2, level)),
  maxReserve: 0.95,
};

export const UPGRADE_BUYER = {
  name: 'Auto-acheteur d\'améliorations',
  aisRequired: 5,
  unlockCost: 500,
  /** Un passage par seconde, au plus `perPass` achats. */
  interval: 1,
  perPass: 5,
};

export const AUTO_PRESTIGE = {
  name: 'Auto-Singularité',
  /** Délai minimal entre deux Singularités automatiques (secondes de jeu). */
  minRunTime: 10,
};

export const SCRIPTS = {
  name: 'Noyau de scripts',
  baseSlots: 3,
  maxSlots: 10,
};
