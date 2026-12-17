// Journal système : tampon circulaire des actions faites par les automatisations.

export type LogSource = 'player' | 'clicker' | 'buyer' | 'upgradeBuyer' | 'script' | 'autoPrestige' | 'system';

export const LOG_SOURCES: { id: LogSource; label: string }[] = [
  { id: 'system', label: 'SYS' },
  { id: 'buyer', label: 'ACHAT' },
  { id: 'upgradeBuyer', label: 'AMÉLIO' },
  { id: 'script', label: 'SCRIPT' },
  { id: 'autoPrestige', label: 'SINGUL' },
  { id: 'player', label: 'VOUS' },
];

export interface LogEntry {
  id: number;
  /** Temps de jeu (secondes). */
  t: number;
  source: LogSource;
  text: string;
}

export class Journal {
  entries: LogEntry[] = [];
  private nextId = 1;

  constructor(private capacity = 200) {}

  push(t: number, source: LogSource, text: string): void {
    this.entries.push({ id: this.nextId++, t, source, text });
    if (this.entries.length > this.capacity) this.entries.splice(0, this.entries.length - this.capacity);
  }

  /** Identifiant de la dernière entrée (0 si vide), pour un rendu incrémental. */
  get lastId(): number {
    return this.nextId - 1;
  }

  clear(): void {
    this.entries = [];
  }
}
