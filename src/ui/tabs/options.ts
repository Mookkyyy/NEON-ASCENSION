// Onglet Options : affichage, effets, son, sauvegarde (export / import / réinitialisation).

import { hardReset } from '../../core/prestige';
import { exportSave, importSave } from '../../core/save/save';
import { h, setInputValue, setText, View } from '../dom';
import { toggle, UI } from '../ui';

export function createOptionsTab(ui: UI): View {
  const o = () => ui.state.options;

  const notation = h('select', { 'aria-label': 'Notation des nombres' }, h('option', { value: 'suffix' }, 'Suffixes (K, M, B…)'), h('option', { value: 'scientific' }, 'Scientifique (1.23e15)'));
  notation.addEventListener('change', () => (o().notation = notation.value as 'suffix' | 'scientific'));
  const reduced = toggle('', () => o().reducedEffects, (v) => {
    o().reducedEffects = v;
    ui.applyReduced();
  });
  const sound = toggle('', () => o().sound, (v) => {
    o().sound = v;
    if (v) ui.sfx.play('unlock');
  });
  const volume = h('input', { type: 'range', min: 0, max: 100, step: 5, 'aria-label': 'Volume' });
  volume.addEventListener('input', () => (o().volume = Number(volume.value) / 100));
  const journal = toggle('', () => o().journalVisible, (v) => (o().journalVisible = v));
  const motionNote = h('p.faint', { style: 'font-size:0.75rem' });

  const lastSave = h('span.kv');
  const saveBtn = h('button.btn.small', {
    onclick: () => {
      ui.game.save();
      ui.toast('SAUVEGARDE', 'Partie sauvegardée.');
    },
  }, 'Sauvegarder');
  const exportBtn = h('button.btn.small', {
    onclick: () => {
      const ta = h('textarea', { readonly: true, 'aria-label': 'Code de sauvegarde' });
      ta.value = exportSave(ui.state);
      ui.modal('Exporter la sauvegarde', [h('p.dim', null, 'Gardez ce code en lieu sûr : il contient toute votre progression.'), ta], [
        {
          label: 'Copier',
          cls: 'primary',
          onClick: () => {
            void navigator.clipboard?.writeText(ta.value);
            ui.toast('SAUVEGARDE', 'Code copié dans le presse-papiers.');
          },
        },
        { label: 'Fermer' },
      ]);
      ta.select();
    },
  }, 'Exporter');
  const importBtn = h('button.btn.small', {
    onclick: () => {
      const ta = h('textarea', { 'aria-label': 'Code à importer', placeholder: 'Collez votre code de sauvegarde…' });
      const err = h('p.red');
      ui.modal('Importer une sauvegarde', [h('p.dim', null, 'La partie actuelle sera remplacée.'), ta, err], [
        { label: 'Annuler' },
        {
          label: 'Importer',
          cls: 'warn',
          onClick: () => {
            try {
              const st = importSave(ta.value);
              st.savedAt = Date.now();
              ui.game.replaceState(st);
              ui.applyReduced();
              ui.toast('SAUVEGARDE', 'Sauvegarde importée.');
              return true;
            } catch (e) {
              err.textContent = (e as Error).message;
              return false;
            }
          },
        },
      ]);
    },
  }, 'Importer');
  const resetBtn = h('button.btn.danger.small', {
    onclick: () => {
      const input = h('input', { type: 'text', 'aria-label': 'Confirmation', placeholder: 'EFFACER' });
      const err = h('p.red');
      ui.modal('Réinitialiser la partie', [h('p', null, 'Tout sera effacé : Fragments, technologies, succès, automatisations. Tapez EFFACER pour confirmer.'), input, err], [
        { label: 'Annuler' },
        {
          label: 'Tout effacer',
          cls: 'danger',
          onClick: () => {
            if (input.value.trim().toUpperCase() !== 'EFFACER') {
              err.textContent = 'Tapez EFFACER pour confirmer.';
              return false;
            }
            ui.game.replaceState(hardReset(ui.state));
            ui.toast('SYSTÈME', 'Mémoire effacée. Bienvenue à nouveau dans les bas-fonds.');
            return true;
          },
        },
      ]);
    },
  }, 'Réinitialiser');

  const row = (label: string, ctrl: Node) => h('div.opt-row', null, h('span', null, label), ctrl);
  const el = h(
    'div',
    null,
    h('div.tab-head', null, h('h2', null, 'Options')),
    h(
      'div.opt-grid',
      null,
      h('section.section', null, h('h3', null, 'Affichage'), row('Notation', notation), row('Effets réduits', reduced.el), motionNote, row('Journal système', journal.el)),
      h('section.section', null, h('h3', null, 'Son'), row('Sons (Web Audio)', sound.el), row('Volume', volume)),
      h(
        'section.section',
        null,
        h('h3', null, 'Sauvegarde'),
        h('p.dim', { style: 'font-size:0.82rem' }, 'Sauvegarde automatique toutes les 30 s et à la fermeture de l\'onglet.'),
        lastSave,
        h('div.row-inline', { style: 'margin-top:8px' }, saveBtn, exportBtn, importBtn, resetBtn),
      ),
    ),
  );

  return {
    el,
    update() {
      setInputValue(notation, o().notation);
      reduced.sync();
      sound.sync();
      journal.sync();
      setInputValue(volume, String(Math.round(o().volume * 100)));
      setText(motionNote, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'Votre système demande moins d\'animations : les effets sont réduits automatiquement.' : '');
      const ago = Math.max(0, Math.round((Date.now() - ui.state.savedAt) / 1000));
      setText(lastSave, `Dernière sauvegarde : il y a ${ago} s`);
    },
  };
}
