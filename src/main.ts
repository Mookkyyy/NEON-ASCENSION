// Point d'entrée : charge la partie, applique les gains hors ligne et lance les boucles.
// - Logique : ticks fixes de 0,1 s (Game.advance), rattrapage si l'onglet a été mis en arrière-plan.
// - Affichage : requestAnimationFrame, seuls les éléments modifiés sont réécrits.

import '@fontsource/orbitron/latin-700.css';
import '@fontsource/orbitron/latin-900.css';
import '@fontsource/rajdhani/latin-500.css';
import '@fontsource/rajdhani/latin-700.css';
import '@fontsource/jetbrains-mono/latin-400.css';
import '@fontsource/jetbrains-mono/latin-700.css';
import './styles/theme.css';
import './styles/base.css';
import './styles/components.css';
import './styles/effects.css';

import { App } from './ui/app';
import { isDebug, mountDebug } from './ui/debug';
import { h } from './ui/dom';
import { GridBackground } from './ui/fx/grid';
import { Game } from './ui/game';
import { UI } from './ui/ui';

const game = new Game();
const ui = new UI(game);

const bg = h('canvas#bg', { 'aria-hidden': 'true' });
document.body.append(bg, h('div.vignette'), h('div.scanlines'));
const grid = new GridBackground(bg, () => ui.reduced);

const app = new App(ui);
document.body.append(app.el);

if (game.loadError) {
  ui.modal('Sauvegarde illisible', [h('p', null, `La sauvegarde locale n'a pas pu être chargée (${game.loadError}). Une nouvelle partie a été créée ; l'ancienne sauvegarde sera écrasée à la prochaine sauvegarde automatique.`)], [{ label: 'Compris' }]);
}
if (game.pendingReport) {
  app.showOfflineReport(game.pendingReport);
  game.pendingReport = null;
}
if (isDebug()) mountDebug(ui, app);

let last = performance.now();
function frame(now: number): void {
  const dt = Math.max(0, (now - last) / 1000);
  last = now;
  game.advance(dt);
  app.render(Math.min(dt, 0.1));
  // La grille défile un peu plus vite quand la production augmente.
  grid.draw(now, 0.15 + Math.min(0.6, Math.log10(game.rates.effective + 1) * 0.03));
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Onglet en arrière-plan : requestAnimationFrame est suspendu, le rattrapage se fait au retour.
// On sauvegarde quand l'onglet est masqué ou fermé.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') game.save();
});
window.addEventListener('pagehide', () => game.save());
window.addEventListener('beforeunload', () => game.save());
