// Journal système : console défilante façon terminal, filtrable et repliable.

import { LOG_SOURCES, LogEntry } from '../core/automation/log';
import { h, setClass, setText, View } from './dom';
import { UI } from './ui';

const MAX_LINES = 120;

function stamp(t: number): string {
  const s = Math.floor(t);
  const hh = String(Math.floor(s / 3600) % 100).padStart(2, '0');
  const mm = String(Math.floor(s / 60) % 60).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

export function createJournal(ui: UI): View {
  const lines = h('div.journal-lines', { role: 'log', 'aria-label': 'Journal système' });
  const filters = h('div.journal-filters');
  const toggleBtn = h('button.btn.small', {
    onclick: () => {
      ui.state.options.journalVisible = !ui.state.options.journalVisible;
    },
  });
  const el = h('section.journal.panel', null, h('div.journal-head', null, h('h2', null, '> Journal système'), toggleBtn), filters, lines);

  const isShown = (src: string) => ui.state.options.journalFilter[src] !== false;
  const filterBtns = LOG_SOURCES.map((s) => {
    const b = h('button', {
      onclick: () => {
        ui.state.options.journalFilter[s.id] = !isShown(s.id);
        rebuild();
      },
    }, s.label);
    filters.append(b);
    return { b, id: s.id };
  });

  const label = Object.fromEntries(LOG_SOURCES.map((s) => [s.id, s.label]));
  let lastId = 0;

  const line = (e: LogEntry) =>
    h('div.jl', { class: `src-${e.source}`, title: e.text }, h('span.t', null, stamp(e.t) + ' '), h('span.s', null, `[${label[e.source] ?? e.source}]`), ' ', e.text);

  const rebuild = () => {
    lines.replaceChildren();
    lastId = 0;
    append();
  };

  const append = () => {
    const j = ui.game.ctx.journal;
    if (j.lastId === lastId) return;
    // Le journal a été vidé (import, réinitialisation) : on repart de zéro.
    if (j.lastId < lastId) {
      lines.replaceChildren();
      lastId = 0;
    }
    const atBottom = lines.scrollHeight - lines.scrollTop - lines.clientHeight < 30;
    for (const e of j.entries) {
      if (e.id <= lastId) continue;
      if (isShown(e.source)) lines.append(line(e));
    }
    lastId = j.lastId;
    while (lines.childElementCount > MAX_LINES) lines.firstElementChild?.remove();
    lines.querySelector('.cursor-line')?.classList.remove('cursor-line');
    lines.lastElementChild?.classList.add('cursor-line');
    if (atBottom) lines.scrollTop = lines.scrollHeight;
  };

  return {
    el,
    update() {
      const visible = ui.state.options.journalVisible;
      setClass(el, 'collapsed', !visible);
      setText(toggleBtn, visible ? 'Masquer' : 'Afficher');
      for (const f of filterBtns) setClass(f.b, 'on', isShown(f.id));
      if (visible) append();
    },
  };
}
