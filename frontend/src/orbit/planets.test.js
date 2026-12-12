import { describe, expect, it } from 'vitest';
import { positionAt } from './kepler.js';
import { PLANETS } from './planets.js';
import { dateToJd } from './time.js';

const earth = PLANETS.find((p) => p.name === 'Earth').orbit;
const distance = ({ x, y, z }) => Math.hypot(x, y, z);

describe('planets', () => {
  it('includes the four inner planets', () => {
    expect(PLANETS.map((p) => p.name)).toEqual(['Mercury', 'Venus', 'Earth', 'Mars']);
  });

  it('Earth distance from Sun is 0.983..1.017 AU across a year', () => {
    const start = dateToJd(new Date(Date.UTC(2026, 0, 1)));
    for (let day = 0; day < 366; day += 5) {
      const r = distance(positionAt(earth, start + day));
      expect(r).toBeGreaterThan(0.983);
      expect(r).toBeLessThan(1.017);
    }
  });

  it('Earth at 2000-01-01 is near x≈-0.18, y≈0.97', () => {
    const p = positionAt(earth, dateToJd(new Date(Date.UTC(2000, 0, 1, 12))));
    expect(p.x).toBeCloseTo(-0.18, 1);
    expect(Math.abs(p.x + 0.18)).toBeLessThan(0.02);
    expect(Math.abs(p.y - 0.97)).toBeLessThan(0.02);
  });

  it('Mars has its ~687-day period', () => {
    const mars = PLANETS.find((p) => p.name === 'Mars').orbit;
    expect(mars.period_days).toBeGreaterThan(680);
    expect(mars.period_days).toBeLessThan(690);
  });
});
