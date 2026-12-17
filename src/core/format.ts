// Formatage des grands nombres et des durées.

const SUFFIXES = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc', 'UDc', 'DDc', 'TDc', 'QaDc', 'QiDc', 'SxDc', 'SpDc', 'OcDc', 'NoDc', 'Vg'];

export type Notation = 'suffix' | 'scientific';

/**
 * 1 234 → « 1.23 K », 5e40 → « 50.0 NoDc » ; au-delà des suffixes, notation scientifique (« 1.23e70 »).
 * En notation scientifique, tout ce qui dépasse 1 000 000 s'écrit « 1.23e6 ».
 */
export function formatNumber(n: number, notation: Notation = 'suffix', smallDecimals = 1): string {
  if (!isFinite(n)) return n > 0 ? '∞' : '-∞';
  if (n < 0) return '-' + formatNumber(-n, notation, smallDecimals);
  if (n < 1000) {
    if (n === 0) return '0';
    if (Number.isInteger(n)) return String(n);
    // Petits nombres : jusqu'à 2 décimales sous 10, 1 sous 100, sans zéros inutiles (0.25, 8.1, 42.5).
    const d = n < 10 ? Math.max(smallDecimals, 2) : n < 100 ? smallDecimals : 0;
    return String(Number(n.toFixed(d)));
  }
  if (notation === 'scientific') {
    if (n < 1e6) return Math.floor(n).toLocaleString('fr-FR').replace(/\u202f|\u00a0/g, ' ');
    return sci(n);
  }
  const tier = Math.floor(Math.log10(n) / 3);
  if (tier >= SUFFIXES.length) return sci(n);
  let scaled = n / Math.pow(1000, tier);
  // 999.995 K s'arrondirait en « 1000.00 K » : on passe au suffixe suivant.
  if (scaled >= 999.995) {
    if (tier + 1 >= SUFFIXES.length) return sci(n);
    scaled /= 1000;
    return `${scaled.toFixed(2)} ${SUFFIXES[tier + 1]}`;
  }
  const decimals = scaled < 10 ? 2 : scaled < 100 ? 1 : 0;
  return `${scaled.toFixed(decimals)} ${SUFFIXES[tier]}`;
}

function sci(n: number): string {
  const exp = Math.floor(Math.log10(n));
  let mant = n / Math.pow(10, exp);
  let e = exp;
  if (mant >= 9.995) {
    mant /= 10;
    e++;
  }
  return `${mant.toFixed(2)}e${e}`;
}

/** 3 725 s → « 1 h 02 min », 42 s → « 42 s ». */
export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (d > 0) return `${d} j ${h} h`;
  if (h > 0) return `${h} h ${String(m).padStart(2, '0')} min`;
  if (m > 0) return `${m} min ${String(sec).padStart(2, '0')} s`;
  return `${sec} s`;
}
