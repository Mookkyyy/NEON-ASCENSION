// Petits utilitaires DOM. Règle d'or : on n'écrit dans le DOM que si la valeur a changé.

type Attrs = Record<string, string | number | boolean | undefined | null | EventListener>;
type Child = Node | string | number | null | undefined | false;

/** Crée un élément : h('div.panel#id', { onclick: … }, enfants…). */
export function h<K extends keyof HTMLElementTagNameMap>(
  tagSpec: K | `${K}${'.' | '#'}${string}`,
  attrs: Attrs | null = null,
  ...children: (Child | Child[])[]
): HTMLElementTagNameMap[K] {
  const m = /^([a-z0-9]+)((?:[.#][\w-]+)*)$/i.exec(tagSpec);
  const tag = (m ? m[1] : tagSpec) as K;
  const el = document.createElement(tag);
  if (m && m[2]) {
    for (const part of m[2].match(/[.#][\w-]+/g) ?? []) {
      if (part[0] === '.') el.classList.add(part.slice(1));
      else el.id = part.slice(1);
    }
  }
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null || v === false) continue;
      if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v as EventListener);
      else if (k === 'class') el.className += (el.className ? ' ' : '') + String(v);
      else if (k === 'html') el.innerHTML = String(v);
      else if (v === true) el.setAttribute(k, '');
      else el.setAttribute(k, String(v));
    }
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : String(c));
  }
  return el;
}

const textCache = new WeakMap<Node, string>();
const attrCache = new WeakMap<Element, Map<string, string>>();

/** Met à jour le texte d'un élément seulement s'il a changé. */
export function setText(el: Node, text: string | number): void {
  const t = String(text);
  if (textCache.get(el) === t) return;
  textCache.set(el, t);
  el.textContent = t;
}

export function setAttr(el: Element, name: string, value: string | null): void {
  let m = attrCache.get(el);
  if (!m) attrCache.set(el, (m = new Map()));
  const key = value ?? '\u0000';
  if (m.get(name) === key) return;
  m.set(name, key);
  if (value === null) el.removeAttribute(name);
  else el.setAttribute(name, value);
}

export function setClass(el: Element, name: string, on: boolean): void {
  if (el.classList.contains(name) !== on) el.classList.toggle(name, on);
}

export function setDisabled(el: HTMLButtonElement | HTMLInputElement | HTMLSelectElement, disabled: boolean): void {
  if (el.disabled !== disabled) el.disabled = disabled;
}

export function setStyle(el: HTMLElement, prop: string, value: string): void {
  if (el.style.getPropertyValue(prop) !== value) el.style.setProperty(prop, value);
}

/** Valeur d'un champ, sans l'écraser pendant que le joueur le modifie. */
export function setInputValue(el: HTMLInputElement | HTMLSelectElement, value: string): void {
  if (document.activeElement === el) return;
  if (el.value !== value) el.value = value;
}

/** Composant rendu : un élément racine et une mise à jour appelée à chaque image. */
export interface View {
  el: HTMLElement;
  update(): void;
}

/**
 * Section dont la structure (nombre de lignes, déblocages…) change rarement :
 * on reconstruit le DOM quand la « clé » change, sinon on se contente de mettre à jour les valeurs.
 */
export class Keyed {
  private key = '\u0000';
  private updater: (() => void) | null = null;

  constructor(
    public el: HTMLElement,
    private keyOf: () => string,
    private build: (el: HTMLElement) => (() => void) | void,
  ) {}

  update(): void {
    const k = this.keyOf();
    if (k !== this.key) {
      this.key = k;
      this.el.replaceChildren();
      this.updater = this.build(this.el) ?? null;
    }
    this.updater?.();
  }

  /** Force une reconstruction à la prochaine mise à jour. */
  invalidate(): void {
    this.key = '\u0000';
  }
}
