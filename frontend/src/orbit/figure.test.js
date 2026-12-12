import { describe, expect, it } from 'vitest';
import { aphelion, orbitOutline } from './figure.js';

const circle = { a_au: 1, e: 0, i_deg: 0, om_deg: 0, w_deg: 0, ma_deg: 0, epoch_jd: 2451545, period_days: 365.25 };

describe('orbitOutline', () => {
  it('draws a closed path whose points lie on the orbit', () => {
    const d = orbitOutline(circle, 8);
    expect(d.startsWith('M1.0000 0.0000')).toBe(true);
    expect(d.endsWith('Z')).toBe(true);
    const points = [...d.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => Math.hypot(+x, +y));
    expect(points).toHaveLength(8);
    points.forEach((r) => expect(r).toBeCloseTo(1, 3));
  });

  it('measures aphelion from a and e', () => {
    expect(aphelion({ a_au: 2, e: 0.5 })).toBe(3);
  });
});
