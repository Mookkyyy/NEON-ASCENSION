// Contexte partagé par toutes les vues : jeu, formatage, effets, notifications, fenêtres.

import { formatNumber } from '../core/format';
import { Sfx } from './audio';
import { h } from './dom';
import { Game } from './game';

export class UI {
  readonly sfx: Sfx;
  private toastBox: HTMLElement;
  private motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  constructor(public game: Game) {
    this.sfx = new Sfx(
      () => this.game.state.options.sound,
      () => this.game.state.options.volume,
    );
    this.toastBox = h('div.toasts', { 'aria-live': 'polite' });
    document.body.append(this.toastBox);
    this.motionQuery.addEventListener?.('change', () => this.applyReduced());
    this.applyReduced();
  }

  get state() {
    return this.game.state;
  }

  /** Effets réduits : option du joueur OU préférence système. */
  get reduced(): boolean {
    return this.game.state.options.reducedEffects || this.motionQuery.matches;
  }

  applyReduced(): void {
    document.body.classList.toggle('reduced', this.reduced);
  }

  fmt(n: number, decimals = 1): string {
    return formatNumber(n, this.game.state.options.notation, decimals);
  }

  /** Après une action du joueur : met à jour les taux et joue un son. */
  acted(ok: boolean, sound: 'buy' | 'unlock' = 'buy'): void {
    this.game.refresh();
    this.sfx.play(ok ? sound : 'deny');
  }

  toast(kind: string, text: string, variant: '' | 'magenta' = ''): void {
    const t = h('div.toast', { class: variant || undefined }, h('span.k', null, kind), text);
    this.toastBox.prepend(t);
    while (this.toastBox.children.length > 5) this.toastBox.lastElementChild?.remove();
    setTimeout(() => {
      t.classList.add('out');
      setTimeout(() => t.remove(), 350);
    }, 3800);
  }

  /** Fenêtre modale simple. Renvoie une fonction de fermeture. */
  modal(title: string, body: Node | Node[], actions: { label: string; cls?: string; onClick?: () => boolean | void }[]): () => void {
    const close = () => {
      backdrop.remove();
      document.removeEventListener('keydown', onKey);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    const box = h(
      'div.modal.panel',
      { role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
      h('h2', null, title),
      ...(Array.isArray(body) ? body : [body]),
      h(
        'div.actions',
        null,
        actions.map((a) =>
          h(
            'button.btn',
            {
              class: a.cls,
              onclick: () => {
                if (a.onClick?.() !== false) close();
              },
            },
            a.label,
          ),
        ),
      ),
    );
    const backdrop = h('div.modal-backdrop', {
      onclick: (e: Event) => {
        if (e.target === backdrop) close();
      },
    }, box);
    document.body.append(backdrop);
    document.addEventListener('keydown', onKey);
    (box.querySelector('textarea, input, button') as HTMLElement | null)?.focus();
    return close;
  }

  confirm(title: string, text: string, okLabel: string, onOk: () => void, cls = 'magenta'): void {
    this.modal(title, h('p', null, text), [
      { label: 'Annuler' },
      { label: okLabel, cls, onClick: onOk },
    ]);
  }
}

/** Bouton avec un libellé et une ligne de coût. */
export function costButton(cls: string, onClick: () => void): { btn: HTMLButtonElement; label: HTMLSpanElement; cost: HTMLSpanElement } {
  const label = h('span');
  const cost = h('span.cost');
  const btn = h('button.btn', { class: cls || undefined, onclick: onClick }, label, cost);
  return { btn, label, cost };
}

/** Interrupteur on/off. */
export function toggle(text: string, get: () => boolean, set: (v: boolean) => void): { el: HTMLLabelElement; sync: () => void } {
  const input = h('input', { type: 'checkbox' });
  input.addEventListener('change', () => set(input.checked));
  const el = h('label.switch', null, input, h('span.track'), text ? h('span', null, text) : null);
  return {
    el,
    sync: () => {
      const v = get();
      if (input.checked !== v) input.checked = v;
    },
  };
}
