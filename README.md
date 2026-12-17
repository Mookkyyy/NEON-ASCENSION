# NEON ASCENSION

Jeu incrémental (idle / tycoon) cyberpunk jouable dans le navigateur.
Néo-Kyoto, 2187 : récupérez le **Flux** dans les bas-fonds, bâtissez un empire qui s'étend au système solaire, automatisez tout… puis provoquez la **Singularité**.

- Vite + TypeScript, sans framework (DOM vanilla), CSS natif
- Logique pure et testée (Vitest), séparée du rendu
- Aucun backend : déployé en statique sur GitHub Pages

## Lancer le projet

```bash
npm install
```

```bash
npm run dev
```

| Commande | Rôle |
|---|---|
| `npm run dev` | serveur de développement (http://localhost:5173) |
| `npm test` | tests unitaires (`tests/`) |
| `npm run balance` | rapport d'équilibrage : un bot joue et mesure les jalons de temps |
| `npm run build` | vérification TypeScript + build de production dans `dist/` |
| `npm run preview` | sert le build de production en local |

Ajoutez `?debug` à l'URL pour le mode debug : vitesse ×10 / ×100, ajout de ⚡ ◈ ✦, déblocage de toutes les automatisations, saut d'une heure hors ligne. L'objet `window.__neon` expose alors le jeu dans la console.

## Comment jouer

1. Cliquez sur le **noyau d'énergie** pour récolter du Flux (⚡).
2. Achetez des **générateurs** (x1, x10, x100 ou Max). Chaque palier de 25, 50, 100, 200, 300… unités double leur production.
3. Achetez des **améliorations** (multiplicateurs, clic plus puissant).
4. Le **Centre de contrôle IA** débloque progressivement l'automatisation :
   - Drone-cliqueur
   - IA gestionnaires, qui produisent des Cycles ◈
   - auto-acheteurs de générateurs, puis d'améliorations
   - Auto-Singularité
   - **Noyau de scripts**
5. **Singularité** : remise à zéro en échange de Fragments ✦. Chaque Fragment donne +2 % de production pour toujours, et ils se dépensent dans l'**arbre de technologies**.
6. Hors ligne, la partie continue : l'absence est rejouée pas à pas, automatisations comprises. Elle est plafonnée à 8 h, avec un rendement de 50 % ; les deux s'améliorent.

Le but final : après 3 ou 4 Singularités, écrire assez de règles dans le Noyau de scripts pour que la run se joue toute seule.

## Structure

```
src/
├─ main.ts                 amorçage, boucle requestAnimationFrame, sauvegarde à la fermeture
├─ core/                   LOGIQUE PURE (aucun accès au DOM, testée)
│  ├─ state.ts             GameState sérialisable + état initial
│  ├─ formulas.ts          coût, coût cumulé (somme géométrique), achat max, paliers
│  ├─ production.ts        Flux/s, Cycles/s, valeur du clic
│  ├─ actions.ts           TOUTES les actions qui modifient l'état (joueur et automatisations)
│  ├─ tick.ts              un tick : production → automatisation → succès
│  ├─ prestige.ts          gain de Fragments, remise à zéro
│  ├─ offline.ts           simulation de l'absence par pas
│  ├─ achievements.ts      vérification des succès
│  ├─ unlocks.ts           conditions de déblocage des onglets
│  ├─ format.ts            K, M, B, T… / notation scientifique, durées
│  ├─ context.ts           journal + événements transmis à l'interface
│  ├─ automation/
│  │  ├─ engine.ts         moteur appelé à chaque tick
│  │  ├─ generatorBuyers.ts   mode, réserve, priorité
│  │  ├─ upgradeBuyer.ts   moins chère / plus rentable
│  │  ├─ autoPrestige.ts   conditions de l'Auto-Singularité
│  │  ├─ scripts.ts        règles SI/ALORS : évaluation, édition, export
│  │  └─ log.ts            journal système (tampon circulaire)
│  └─ save/                sérialisation, base64, localStorage, migrations
├─ data/                   ÉQUILIBRAGE (aucune logique)
│  ├─ generators.ts        10 paliers : coût de base, production, textes
│  ├─ upgrades.ts          améliorations (générées depuis des tableaux)
│  ├─ automations.ts       coûts et vitesses des automatisations
│  ├─ tech.ts              arbre de technologies
│  └─ achievements.ts      succès
├─ ui/                     RENDU (DOM vanilla)
│  ├─ game.ts              contrôleur : état, ticks fixes, autosauvegarde, hors ligne
│  ├─ dom.ts               h(), setText()… : n'écrit dans le DOM que si la valeur change
│  ├─ app.ts               assemblage, onglets, ACCÈS REFUSÉ, Rapport de veille
│  ├─ header.ts, core.ts, journal.ts
│  ├─ tabs/                un fichier par onglet (+ scriptEditor.ts)
│  ├─ fx/                  grille en perspective, particules, animation de Singularité
│  ├─ audio.ts             sons Web Audio (coupés par défaut)
│  └─ debug.ts             panneau ?debug
└─ styles/                 theme.css (variables), base, components, effects
scripts/bot.ts             bot d'équilibrage (utilisé par les tests et `npm run balance`)
tests/                     Vitest
```

### Boucle de jeu

- **Logique :** ticks fixes de 0,1 s (`Game.advance`, puis `tick`). En vitesse ×100 (debug), les pas s'allongent au lieu de se multiplier.
- **Affichage :** `requestAnimationFrame`. Seuls l'en-tête, le noyau, le journal et l'onglet actif sont mis à jour, et `setText`, `setClass`… n'écrivent que les valeurs qui ont changé. Les sections dont la structure change (nouveau générateur, déblocage) sont reconstruites via `Keyed`.
- **Onglet en arrière-plan :** au retour, si l'écart dépasse 30 s, il est rattrapé par la simulation par pas, à rendement plein.
- **Moteur d'automatisation :** il appelle exactement les mêmes fonctions de `core/actions.ts` que les boutons. Ordre d'exécution à chaque tick :
  1. Drone-cliqueur
  2. scripts
  3. auto-acheteurs de générateurs
  4. auto-acheteur d'améliorations
  5. Auto-Singularité

## Formules

| Élément | Formule |
|---|---|
| Coût de la prochaine unité | `coûtBase × 1,15^quantité` |
| Coût cumulé de k unités | `coûtBase × 1,15^quantité × (1,15^k − 1) / 0,15` |
| Production d'un générateur | `prodBase × quantité × 2^paliers × améliorations × IA (×2) × global` |
| Multiplicateur global | `améliorations globales × (1 + 0,02 × ✦ gagnés) × (1 + bonus succès) × (1 + 0,25 × Rétro-ingénierie)` |
| Clic | `(1 + bonus fixes) × multiplicateurs + %clic × Flux/s` |
| Singularité | `⌊√(Flux gagné pendant la run / 10¹²)⌋` |

Le bonus de +2 % porte sur les Fragments **gagnés au total**. Les dépenser dans l'arbre de technologies ne fait jamais baisser la production.

## Équilibrage

| Jalon | Cible | Mesuré par le bot |
|---|---|---|
| Premier générateur | < 30 s | 3 s |
| Drone-cliqueur | ~5 min | 4,7 min |
| Premières IA gestionnaires | ~20 min | 15 min |
| Singularité de 10 ✦ | 1 h – 1 h 30 | 1 h 29 |
| Noyau de scripts | après 3 ou 4 Singularités | après la 4ᵉ |

Le bot (`scripts/bot.ts`) joue de façon gloutonne et raisonnable :
- il clique 5 fois par seconde pendant 15 min, puis une fois par seconde ;
- il achète ce qui a le meilleur rapport entre temps de rentabilité et temps d'attente ;
- il vise les paliers de 25, 50, 100.

`tests/balance.test.ts` échoue si un réglage de `src/data/` fait sortir un jalon de sa fourchette.

## Ajouter un générateur

1. Ajoutez une entrée à la fin de `GENERATORS` dans `src/data/generators.ts` : `id`, `name`, `desc`, `glyph`, `baseCost`, `baseProd`. Gardez un rapport d'environ ×12 sur le coût et ×10 sur la production par rapport au palier précédent.
2. Ajoutez un nom d'IA dans `AI_MANAGER.names` (`src/data/automations.ts`).
3. C'est tout. Les améliorations du générateur, son IA, son auto-acheteur, ses succès et sa ligne d'interface sont générés automatiquement. Les sauvegardes existantes reçoivent le nouveau générateur à 0 grâce à `mergeDefaults`.
4. Lancez `npm test` puis `npm run balance` pour vérifier que la courbe tient toujours.

## Ajouter une automatisation

1. **Paramètres :** coûts, vitesses et conditions vont dans `src/data/automations.ts`.
2. **État :** ajoutez son état dans `GameState.automation` (`src/core/state.ts`) et dans `createInitialState`. Les anciennes sauvegardes seront complétées automatiquement. Si vous renommez ou transformez un champ existant, augmentez `SAVE_VERSION` et ajoutez une migration dans `src/core/save/migrations.ts`.
3. **Actions :** déblocage et réglages s'écrivent dans `src/core/actions.ts`, pour que le joueur et les automatisations partagent le même code.
4. **Logique :** écrivez-la dans un nouveau fichier `src/core/automation/xxx.ts`, avec une fonction `runXxx(state, dt, journal)` qui n'appelle que des fonctions de `actions.ts`, puis branchez-la dans `engine.ts`.
5. **Interface :** ajoutez une section dans `src/ui/tabs/control.ts`, avec `section()` et `Keyed` pour reconstruire au déblocage.
6. **Tests :** ajoutez des tests dans `tests/automation.test.ts`.

Pour qu'une automatisation soit pilotable par le Noyau de scripts, ajoutez une variante à `RuleAction` (`state.ts`), puis :
- son exécution dans `runAction` (`scripts.ts`) ;
- sa validation dans `validAction` ;
- son libellé dans `scriptEditor.ts`.

## Sauvegarde

- **Stockage :** `localStorage` (clé `neon-ascension/save`).
- **Quand :** toutes les 30 s, quand l'onglet est masqué ou fermé, et après chaque Singularité.
- **Export / import :** en base64 depuis l'onglet Options.
- **Versions :** chaque sauvegarde porte un champ `version`. À la lecture, les migrations `MIGRATIONS[n]` s'enchaînent, puis `mergeDefaults` complète les champs manquants et remplace les valeurs corrompues.
- **Réinitialisation :** il faut taper `EFFACER` pour confirmer.

## Accessibilité

- **Effets réduits :** une option les coupe, et `prefers-reduced-motion` est respecté automatiquement (plus de grille animée, de glitch, de scanlines ni d'implosion).
- **Son :** coupé par défaut.
- **Clavier :** le noyau se déclenche avec Entrée ou Espace, et les fenêtres se ferment avec Échap.
- **Mobile :** mise en page responsive, jouable au doigt.

## Déploiement

Chaque push sur `main` lance `.github/workflows/deploy.yml` : tests, build, puis publication de `dist/` sur GitHub Pages. Le build utilise `base: './'`, donc il fonctionne dans le sous-dossier du dépôt.
