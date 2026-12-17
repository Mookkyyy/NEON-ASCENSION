// Succès : chacun donne un petit bonus de production globale.

import { GENERATORS } from './generators';

export type AchievementCond =
  | { type: 'totalFlux'; value: number }
  | { type: 'manualClicks'; value: number }
  | { type: 'owned'; gen: number; value: number }
  | { type: 'ais'; value: number }
  | { type: 'prestiges'; value: number }
  | { type: 'fragments'; value: number }
  | { type: 'ruleFires'; value: number }
  | { type: 'stat'; key: 'titleClicks' | 'longestOffline' | 'frugalPrestiges'; value: number };

export interface AchievementDef {
  id: string;
  name: string;
  desc: string;
  /** Bonus de production globale (0,01 = +1 %). */
  bonus: number;
  cond: AchievementCond;
  /** Les succès secrets restent masqués tant qu'ils ne sont pas obtenus. */
  secret?: boolean;
}

const FLUX_STEPS: [number, string][] = [
  [1e3, 'Premier courant'],
  [1e6, 'Millionnaire en volts'],
  [1e9, 'Milliard d\'étincelles'],
  [1e12, 'Billion de bonnes raisons'],
  [1e15, 'Pétaflux'],
  [1e18, 'Exaflux'],
  [1e21, 'Le Soleil est jaloux'],
  [1e24, 'Plus de Flux que d\'étoiles'],
];

function build(): AchievementDef[] {
  const list: AchievementDef[] = [];
  FLUX_STEPS.forEach(([v, name], k) => {
    list.push({ id: `flux_${k}`, name, desc: `Gagner ${v.toExponential(0)} ⚡ au total.`, bonus: 0.01, cond: { type: 'totalFlux', value: v } });
  });
  [
    [100, 'Échauffement'],
    [1_000, 'Tendinite en approche'],
    [10_000, 'L\'index d\'acier'],
  ].forEach(([v, name], k) => {
    list.push({ id: `clicks_${k}`, name: name as string, desc: `Cliquer ${v} fois à la main.`, bonus: 0.01, cond: { type: 'manualClicks', value: v as number } });
  });
  GENERATORS.forEach((g, gen) => {
    list.push({ id: `own1_${gen}`, name: `Mise en service : ${g.name}`, desc: `Posséder 1 ${g.name}.`, bonus: 0.01, cond: { type: 'owned', gen, value: 1 } });
  });
  GENERATORS.forEach((g, gen) => {
    list.push({ id: `own100_${gen}`, name: `Flotte : ${g.name}`, desc: `Posséder 100 ${g.name}.`, bonus: 0.02, cond: { type: 'owned', gen, value: 100 } });
  });
  [
    [1, 'Premier collègue artificiel'],
    [5, 'Conseil d\'administration'],
    [10, 'Plus personne ne vous écoute'],
  ].forEach(([v, name], k) => {
    list.push({ id: `ai_${k}`, name: name as string, desc: `Assigner ${v} IA gestionnaire(s) en même temps.`, bonus: 0.02, cond: { type: 'ais', value: v as number } });
  });
  [
    [1, 'Horizon des événements'],
    [5, 'Habitué des trous noirs'],
    [10, 'L\'éternel retour'],
    [25, 'Le temps est un cercle plat'],
  ].forEach(([v, name], k) => {
    list.push({ id: `prestige_${k}`, name: name as string, desc: `Déclencher ${v} Singularité(s).`, bonus: 0.02, cond: { type: 'prestiges', value: v as number } });
  });
  [
    [10, 'Éclat'],
    [100, 'Constellation'],
    [1_000, 'Galaxie de poche'],
  ].forEach(([v, name], k) => {
    list.push({ id: `frag_${k}`, name: name as string, desc: `Gagner ${v} Fragments au total.`, bonus: 0.02, cond: { type: 'fragments', value: v as number } });
  });
  list.push({ id: 'rules_0', name: 'Hello, world', desc: 'Faire déclencher une règle du Noyau de scripts.', bonus: 0.02, cond: { type: 'ruleFires', value: 1 } });
  list.push({ id: 'rules_1', name: 'Le script joue mieux que vous', desc: 'Faire déclencher 1 000 règles.', bonus: 0.03, cond: { type: 'ruleFires', value: 1_000 } });
  // Secrets
  list.push({ id: 'secret_title', name: 'Lecteur assidu', desc: 'Cliquer 25 fois sur le titre. Il ne se passe rien. Enfin, presque.', bonus: 0.03, secret: true, cond: { type: 'stat', key: 'titleClicks', value: 25 } });
  list.push({ id: 'secret_sleep', name: 'Insomniaque inversé', desc: 'Revenir après au moins 8 h d\'absence.', bonus: 0.03, secret: true, cond: { type: 'stat', key: 'longestOffline', value: 8 * 3600 } });
  list.push({ id: 'secret_frugal', name: 'Ascète numérique', desc: 'Déclencher une Singularité d\'au moins 5 ✦ sans acheter une seule amélioration.', bonus: 0.03, secret: true, cond: { type: 'stat', key: 'frugalPrestiges', value: 1 } });
  return list;
}

export const ACHIEVEMENTS: AchievementDef[] = build();
