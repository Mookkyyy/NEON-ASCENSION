// Améliorations à achat unique (payées en Flux, remises à zéro à chaque Singularité).
// La liste est générée à partir de tableaux simples pour rester facile à équilibrer.

import { GENERATORS } from './generators';

export type UpgradeRequirement =
  | { type: 'owned'; gen: number; count: number }
  | { type: 'runFlux'; value: number }
  | { type: 'runClicks'; value: number }
  | { type: 'ais'; count: number };

export type UpgradeEffect =
  | { type: 'genMult'; gen: number; mult: number }
  | { type: 'globalMult'; mult: number }
  | { type: 'clickAdd'; value: number }
  | { type: 'clickMult'; mult: number }
  | { type: 'clickPct'; value: number }
  | { type: 'cycleMult'; mult: number };

export interface UpgradeDef {
  id: string;
  name: string;
  desc: string;
  cost: number;
  requires: UpgradeRequirement;
  effect: UpgradeEffect;
}

/** Paliers de quantité et facteurs de coût (× coût de base) des améliorations de générateur. */
const GEN_TIERS: { count: number; costFactor: number; prefix: string }[] = [
  { count: 10, costFactor: 10, prefix: 'Firmware' },
  { count: 25, costFactor: 200, prefix: 'Overclock' },
  { count: 50, costFactor: 5e4, prefix: 'Refroidissement' },
  { count: 100, costFactor: 1e7, prefix: 'Optimisation' },
  { count: 200, costFactor: 1e15, prefix: 'Transcendance' },
];

const GEN_JOKES = [
  'Mise à jour obligatoire. Redémarrage dans 3… 2…',
  'Le manuel disait « ne pas dépasser ». Le manuel est vieux.',
  'Un ventilateur de plus. Un problème de moins.',
  'Un consultant a supprimé une ligne de code. Production doublée.',
  'Personne ne sait comment ça marche. Ça marche.',
];

function generatorUpgrades(): UpgradeDef[] {
  const list: UpgradeDef[] = [];
  GENERATORS.forEach((g, gen) => {
    GEN_TIERS.forEach((t, k) => {
      list.push({
        id: `gen${gen}_${k}`,
        name: `${t.prefix} : ${g.name}`,
        desc: GEN_JOKES[k],
        cost: g.baseCost * t.costFactor,
        requires: { type: 'owned', gen, count: t.count },
        effect: { type: 'genMult', gen, mult: 2 },
      });
    });
  });
  return list;
}

const GLOBAL: { value: number; name: string; desc: string }[] = [
  { value: 1e4, name: 'Câblage propre', desc: 'Quelqu\'un a enfin rangé les câbles. Gain de rendement : énorme.' },
  { value: 1e6, name: 'Réseau maillé', desc: 'Chaque appareil parle à tous les autres. Surtout de vous.' },
  { value: 1e9, name: 'Contrat de lobbying', desc: 'Les lois de la thermodynamique ont été « assouplies ».' },
  { value: 1e12, name: 'Supraconducteurs tièdes', desc: 'Fonctionne à température ambiante. Ambiance : volcan.' },
  { value: 1e15, name: 'Cartel du Flux', desc: 'Vous fixez le prix. Vous fixez aussi les règles.' },
  { value: 1e18, name: 'Fiscalité orbitale', desc: 'Les impôts ne montent pas au-delà de la stratosphère.' },
];

function globalUpgrades(): UpgradeDef[] {
  return GLOBAL.map((g, k) => ({
    id: `global_${k}`,
    name: g.name,
    desc: `${g.desc} (+50 % de production)`,
    cost: g.value * 10,
    requires: { type: 'runFlux', value: g.value },
    effect: { type: 'globalMult', mult: 1.5 },
  }));
}

function clickUpgrades(): UpgradeDef[] {
  const list: UpgradeDef[] = [
    {
      id: 'click_0',
      name: 'Gants conducteurs',
      desc: 'Moins d\'électrocutions, plus de Flux. +1 par clic.',
      cost: 100,
      requires: { type: 'runClicks', value: 50 },
      effect: { type: 'clickAdd', value: 1 },
    },
    {
      id: 'click_1',
      name: 'Doigts myoélectriques',
      desc: 'Remboursés par la mutuelle. Partiellement. Clic ×2.',
      cost: 10_000,
      requires: { type: 'runClicks', value: 500 },
      effect: { type: 'clickMult', mult: 2 },
    },
    {
      id: 'click_2',
      name: 'Réflexes neuraux',
      desc: 'Vous cliquez avant d\'y penser. Parfois avant de vous réveiller. Clic ×2.',
      cost: 1_000_000,
      requires: { type: 'runClicks', value: 5_000 },
      effect: { type: 'clickMult', mult: 2 },
    },
  ];
  // Le clic rapporte un pourcentage de la production par seconde.
  const pctNames = ['Siphon tactile', 'Dérivation de bus', 'Pic de tension', 'Court-circuit volontaire', 'Main du marché'];
  [1, 3, 5, 7, 9].forEach((gen, k) => {
    list.push({
      id: `clickpct_${k}`,
      name: pctNames[k],
      desc: `Chaque clic détourne +1 % de la production par seconde.`,
      cost: GENERATORS[gen].baseCost * 20,
      requires: { type: 'owned', gen, count: 1 },
      effect: { type: 'clickPct', value: 0.01 },
    });
  });
  return list;
}

function cycleUpgrades(): UpgradeDef[] {
  const defs = [
    { count: 2, cost: 1e6, name: 'Threads parallèles' },
    { count: 5, cost: 1e10, name: 'Hyperthreading éthique' },
    { count: 10, cost: 1e15, name: 'Conscience distribuée' },
  ];
  return defs.map((d, k) => ({
    id: `cycles_${k}`,
    name: d.name,
    desc: 'Les IA travaillent 50 % plus vite. Elles demandent déjà une augmentation.',
    cost: d.cost,
    requires: { type: 'ais', count: d.count },
    effect: { type: 'cycleMult', mult: 1.5 },
  }));
}

export const UPGRADES: UpgradeDef[] = [
  ...clickUpgrades(),
  ...generatorUpgrades(),
  ...globalUpgrades(),
  ...cycleUpgrades(),
];

export const UPGRADES_BY_ID: Record<string, UpgradeDef> = Object.fromEntries(UPGRADES.map((u) => [u.id, u]));
