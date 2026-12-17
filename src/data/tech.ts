// Arbre de technologies, payé en Fragments de Singularité. Bonus permanents.

export type TechBranch = 'prod' | 'auto' | 'veille';

export interface TechDef {
  id: string;
  branch: TechBranch;
  name: string;
  desc: string;
  /** Coût de chaque niveau (sa longueur donne le niveau maximal). */
  costs: number[];
  /** Technologies à posséder (niveau ≥ 1) avant de pouvoir acheter celle-ci. */
  requires?: string[];
  /** Nombre minimal de Singularités déjà faites. */
  minPrestiges?: number;
}

export const BRANCH_NAMES: Record<TechBranch, string> = {
  prod: 'Production',
  auto: 'Automatisation',
  veille: 'Veille',
};

export const TECH: TechDef[] = [
  // --- Production ---
  {
    id: 'prod_boost',
    branch: 'prod',
    name: 'Rétro-ingénierie',
    desc: '+25 % de production globale par niveau.',
    costs: [1, 2, 4, 8, 16],
  },
  {
    id: 'start_kit',
    branch: 'prod',
    name: 'Kit de démarrage',
    desc: 'Chaque run commence avec 10 Nano-drones et 5 Robots ouvriers.',
    costs: [3],
    requires: ['prod_boost'],
  },
  {
    id: 'click_echo',
    branch: 'prod',
    name: 'Écho tactile',
    desc: 'Le clic rapporte +2 % de la production par seconde, par niveau.',
    costs: [2, 6],
  },
  {
    id: 'milestone',
    branch: 'prod',
    name: 'Résonance de palier',
    desc: 'Les bonus de palier passent de ×2 à ×2,5.',
    costs: [15],
    requires: ['prod_boost'],
  },
  {
    id: 'frag_boost',
    branch: 'prod',
    name: 'Singularité amplifiée',
    desc: '+25 % de Fragments gagnés par Singularité, par niveau.',
    costs: [10, 30, 90],
    requires: ['milestone'],
  },
  // --- Automatisation ---
  {
    id: 'overclock',
    branch: 'auto',
    name: 'Overclock du drone',
    desc: 'Le Drone-cliqueur fait +5 clics/s par niveau.',
    costs: [2, 6],
  },
  {
    id: 'cycle_boost',
    branch: 'auto',
    name: 'Compilation parallèle',
    desc: 'Cycles ×2 par niveau.',
    costs: [3, 9, 27],
  },
  {
    id: 'persistent_ai',
    branch: 'auto',
    name: 'Mémoire persistante',
    desc: 'Les IA gestionnaires restent assignées après une Singularité.',
    costs: [5],
  },
  {
    id: 'bootstrap',
    branch: 'auto',
    name: 'Protocole d\'amorçage',
    desc: 'L\'auto-acheteur d\'améliorations se débloque sans condition d\'IA.',
    costs: [6],
    requires: ['persistent_ai'],
  },
  {
    id: 'fast_buyers',
    branch: 'auto',
    name: 'Bus haute fréquence',
    desc: 'Les auto-acheteurs passent deux fois plus souvent.',
    costs: [4],
  },
  {
    id: 'auto_prestige',
    branch: 'auto',
    name: 'Auto-Singularité',
    desc: 'Débloque la Singularité automatique, selon une condition au choix.',
    costs: [8],
  },
  {
    id: 'script_core',
    branch: 'auto',
    name: 'Noyau de scripts',
    desc: 'Débloque l\'éditeur de règles SI… ALORS… (3 emplacements).',
    costs: [25],
    requires: ['auto_prestige'],
    minPrestiges: 3,
  },
  {
    id: 'script_slot',
    branch: 'auto',
    name: 'Mémoire de scripts',
    desc: '+1 emplacement de règle par niveau.',
    costs: [10, 20, 40, 80, 160, 320, 640],
    requires: ['script_core'],
  },
  // --- Veille ---
  {
    id: 'offline_rate',
    branch: 'veille',
    name: 'Veille active',
    desc: 'Rendement hors ligne : 50 % → 75 % → 100 %.',
    costs: [3, 12],
  },
  {
    id: 'offline_cap',
    branch: 'veille',
    name: 'Batteries profondes',
    desc: 'Durée hors ligne maximale : 8 h → 12 h → 24 h.',
    costs: [4, 16],
  },
  {
    id: 'cycle_cache',
    branch: 'veille',
    name: 'Cache de Cycles',
    desc: 'Conserve 25 % des Cycles lors d\'une Singularité.',
    costs: [6],
    requires: ['offline_rate'],
  },
];

export const TECH_BY_ID: Record<string, TechDef> = Object.fromEntries(TECH.map((t) => [t.id, t]));

/** Valeurs numériques des technologies, centralisées pour l'équilibrage. */
export const TECH_VALUES = {
  prodBoostPerLevel: 0.25,
  clickEchoPerLevel: 0.02,
  milestoneMult: 2.5,
  fragBoostPerLevel: 0.25,
  overclockPerLevel: 5,
  offlineRates: [0.5, 0.75, 1],
  offlineCapsHours: [8, 12, 24],
  cycleCacheKeep: 0.25,
  startKit: [10, 5],
};
