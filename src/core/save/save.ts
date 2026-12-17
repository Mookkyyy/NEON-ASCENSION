// Sauvegarde : sérialisation JSON, encodage base64 et stockage local.

import { GameState } from '../state';
import { migrate } from './migrations';

export const SAVE_KEY = 'neon-ascension/save';

/** Encode en base64 en gardant les accents (UTF-8). */
export function toBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin);
}

export function fromBase64(b64: string): string {
  const bin = atob(b64.trim());
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

/** JSON ne connaît pas Infinity : -Infinity (règle jamais déclenchée) est écrit comme null puis restauré. */
export function serialize(state: GameState): string {
  return JSON.stringify(state, (_k, v) => (v === -Infinity ? null : v));
}

export function deserialize(json: string): GameState {
  const raw = JSON.parse(json);
  if (typeof raw !== 'object' || raw === null) throw new Error('Sauvegarde invalide.');
  return migrate(raw);
}

export function exportSave(state: GameState): string {
  return toBase64(serialize(state));
}

export function importSave(code: string): GameState {
  let json: string;
  try {
    json = fromBase64(code);
  } catch {
    throw new Error('Code de sauvegarde illisible.');
  }
  return deserialize(json);
}

export interface Storage {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

/** Stockage de secours si localStorage est indisponible (navigation privée stricte, tests). */
export class MemoryStorage implements Storage {
  private data = new Map<string, string>();
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, v);
  }
  removeItem(k: string) {
    this.data.delete(k);
  }
}

export function defaultStorage(): Storage {
  try {
    const ls = globalThis.localStorage;
    const probe = '__neon_probe__';
    ls.setItem(probe, '1');
    ls.removeItem(probe);
    return ls;
  } catch {
    return new MemoryStorage();
  }
}

export function writeSave(storage: Storage, state: GameState, now = Date.now()): void {
  state.savedAt = now;
  storage.setItem(SAVE_KEY, serialize(state));
}

/** Lit la sauvegarde locale. Renvoie null s'il n'y en a pas ; lève une erreur si elle est corrompue. */
export function readSave(storage: Storage): GameState | null {
  const json = storage.getItem(SAVE_KEY);
  if (!json) return null;
  return deserialize(json);
}
