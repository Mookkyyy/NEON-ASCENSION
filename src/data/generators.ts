// Les 10 paliers de générateurs.
// Chaque palier coûte ~12× plus et produit ~11× plus que le précédent :
// la rentabilité (coût / production) s'allonge doucement, ce qui garde les choix intéressants.

export interface GeneratorDef {
  id: string;
  name: string;
  /** Description courte et décalée affichée sous le nom. */
  desc: string;
  /** Glyphe affiché dans l'icône. */
  glyph: string;
  baseCost: number;
  /** Production d'une unité, en Flux par seconde, avant tout multiplicateur. */
  baseProd: number;
}

export const GENERATORS: GeneratorDef[] = [
  {
    id: 'nanodrone',
    name: 'Nano-drone de récupération',
    desc: 'Récupère le Flux que les autres jettent. Ne pose pas de questions.',
    glyph: '◇',
    baseCost: 15,
    baseProd: 0.25,
  },
  {
    id: 'worker',
    name: 'Robot ouvrier recyclé',
    desc: 'Trois anciens propriétaires, zéro plainte. Le rêve de tout DRH.',
    glyph: '⚙',
    baseCost: 165,
    baseProd: 2.5,
  },
  {
    id: 'servers',
    name: 'Ferme de serveurs quantiques',
    desc: 'Calcule tous les résultats possibles. Garde les rentables.',
    glyph: '▦',
    baseCost: 1_900,
    baseProd: 28,
  },
  {
    id: 'fusion',
    name: 'Réacteur à fusion compact',
    desc: 'Tient dans un placard. Ne pas ouvrir le placard.',
    glyph: '☢',
    baseCost: 22_000,
    baseProd: 300,
  },
  {
    id: 'orbital',
    name: 'Usine orbitale',
    desc: 'Aucune norme d\'urbanisme ne s\'applique en orbite basse. Vérifié.',
    glyph: '⬡',
    baseCost: 260_000,
    baseProd: 2_800,
  },
  {
    id: 'elevator',
    name: 'Ascenseur spatial',
    desc: '36 000 km de câble. La musique d\'attente dure tout le trajet.',
    glyph: '⇡',
    baseCost: 3_100_000,
    baseProd: 24_000,
  },
  {
    id: 'lunar',
    name: 'Colonie minière lunaire',
    desc: 'Les mineurs ont voté pour une pause café. Le café est à 384 000 km.',
    glyph: '☾',
    baseCost: 38_000_000,
    baseProd: 200_000,
  },
  {
    id: 'dyson',
    name: 'Sphère de Dyson',
    desc: 'Le Soleil n\'a pas signé les conditions d\'utilisation. Il les a lues, au moins ?',
    glyph: '◎',
    baseCost: 460_000_000,
    baseProd: 1_700_000,
  },
  {
    id: 'portal',
    name: 'Portail dimensionnel',
    desc: 'Importe du Flux d\'univers où vous avez fait de meilleurs choix.',
    glyph: '⧖',
    baseCost: 5_600_000_000,
    baseProd: 13_000_000,
  },
  {
    id: 'singularity',
    name: 'Moteur à singularité',
    desc: 'Plie l\'espace-temps pour livrer le Flux avant qu\'on le commande.',
    glyph: '✺',
    baseCost: 70_000_000_000,
    baseProd: 110_000_000,
  },
];

/** Facteur de croissance du coût : coût = coûtBase × GROWTH^quantité. */
export const COST_GROWTH = 1.15;

/** Quantités qui déclenchent un bonus de palier (×2, ou plus avec les technologies). */
export const FIRST_MILESTONES = [25, 50, 100];
/** Au-delà de 100 : un palier tous les 100 (200, 300, 400…). */
export const MILESTONE_STEP = 100;
