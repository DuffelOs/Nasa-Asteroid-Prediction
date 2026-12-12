const km = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

const metresOrKm = (m) => (m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`);

export function formatDiameter(minM, maxM) {
  if (maxM < 1000) return `${Math.round(minM)}–${Math.round(maxM)} m`;
  if (minM >= 1000) return `${(minM / 1000).toFixed(1)}–${(maxM / 1000).toFixed(1)} km`;
  return `${metresOrKm(minM)}–${metresOrKm(maxM)}`;
}

export function formatDistance(lunar, kilometres) {
  const kmText =
    kilometres >= 1e6 ? `${(kilometres / 1e6).toFixed(2)} million km` : `${km.format(kilometres)} km`;
  return `${lunar.toFixed(2)} LD (${kmText})`;
}

const utc = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'UTC',
});

export const formatUtc = (date) => `${utc.format(date)} UTC`;

const day = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

export const formatDay = (date) => day.format(date);

/** NASA wraps provisional designations in parentheses: "(2010 VQ)" -> "2010 VQ". */
export const cleanName = (name) => name.replace(/^\((.*)\)$/, '$1');

/**
 * Splits a NASA name into its parts for display:
 *   "481457 (2006 XD2)"  -> { number: '481457', title: '2006 XD2', alt: null }
 *   "433 Eros (A898 PA)" -> { number: '433', title: 'Eros', alt: 'A898 PA' }
 *   "(2010 VQ)"          -> { number: null, title: '2010 VQ', alt: null }
 */
export function splitName(name) {
  const numbered = name.match(/^(\d+)\s+(.+)$/);
  if (!numbered) return { number: null, title: cleanName(name), alt: null };
  const [, number, rest] = numbered;
  const provisional = rest.match(/^\((.*)\)$/);
  if (provisional) return { number, title: provisional[1], alt: null };
  const named = rest.match(/^(.*?)\s+\((.*)\)$/);
  return named ? { number, title: named[1], alt: named[2] } : { number, title: rest, alt: null };
}

/** The miss-distance ruler runs from 0.1 to 300 lunar distances on a log scale. */
export const RULER = { min: 0.1, max: 300 };

/** Where a distance in LD sits on the ruler, from 0 (closest) to 1 (farthest). */
export function rulerPosition(ld) {
  const clamped = Math.min(Math.max(ld, RULER.min), RULER.max);
  return Math.log10(clamped / RULER.min) / Math.log10(RULER.max / RULER.min);
}
