// Conditions de déblocage des onglets. Un onglet bloqué affiche « ACCÈS REFUSÉ » et sa condition.

import { GameState } from './state';

export type TabId = 'production' | 'upgrades' | 'control' | 'singularity' | 'tech' | 'achievements' | 'stats' | 'options';

export interface TabDef {
  id: TabId;
  label: string;
  /** Texte de la condition affiché tant que l'onglet est bloqué. */
  condition: string;
  isUnlocked: (s: GameState) => boolean;
}

export const TABS: TabDef[] = [
  { id: 'production', label: 'Production', condition: '', isUnlocked: () => true },
  {
    id: 'upgrades',
    label: 'Améliorations',
    condition: 'Gagner 100 ⚡ au total.',
    isUnlocked: (s) => s.stats.totalFlux >= 100,
  },
  {
    id: 'control',
    label: 'Centre IA',
    condition: 'Gagner 2 000 ⚡ au total.',
    isUnlocked: (s) => s.stats.totalFlux >= 2_000,
  },
  {
    id: 'singularity',
    label: 'Singularité',
    condition: 'Accumuler 100 B ⚡ en une seule run.',
    isUnlocked: (s) => s.stats.runFlux >= 1e11 || s.stats.prestiges > 0,
  },
  {
    id: 'tech',
    label: 'Technologies',
    condition: 'Déclencher une première Singularité.',
    isUnlocked: (s) => s.stats.prestiges > 0,
  },
  {
    id: 'achievements',
    label: 'Succès',
    condition: 'Obtenir un premier succès.',
    isUnlocked: (s) => Object.keys(s.achievements).length > 0,
  },
  { id: 'stats', label: 'Statistiques', condition: '', isUnlocked: () => true },
  { id: 'options', label: 'Options', condition: '', isUnlocked: () => true },
];
