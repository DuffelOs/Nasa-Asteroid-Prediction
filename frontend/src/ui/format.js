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
