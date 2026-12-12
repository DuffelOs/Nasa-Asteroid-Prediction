import { describe, expect, it } from 'vitest';
import { positionAt, eclipticToScene } from '../orbit/kepler.js';
import { writePositions } from './frame.js';

const makeOrbits = (count) =>
  Array.from({ length: count }, (_, k) => ({
    a_au: 0.6 + (k % 40) * 0.05,
    e: (k % 97) / 100,
    i_deg: k % 30,
    om_deg: (k * 37) % 360,
    w_deg: (k * 53) % 360,
    ma_deg: (k * 11) % 360,
    epoch_jd: 2461000.5,
    period_days: 365.25 * (0.6 + (k % 40) * 0.05) ** 1.5,
  }));

describe('writePositions', () => {
  it('writes each orbit position into a flat buffer', () => {
    const orbits = makeOrbits(3);
    const out = new Float32Array(9);
    writePositions(orbits, 2461100, out);
    orbits.forEach((orbit, k) => {
      eclipticToScene(positionAt(orbit, 2461100)).forEach((v, j) =>
        expect(out[k * 3 + j]).toBeCloseTo(v, 4),
      );
    });
  });

  it('propagating 500 orbits averages well under 1 ms per frame', () => {
    const orbits = makeOrbits(500);
    const out = new Float32Array(500 * 3);
    for (let f = 0; f < 50; f += 1) writePositions(orbits, 2461000 + f, out); // warm up JIT
    const frames = 200;
    const start = performance.now();
    for (let f = 0; f < frames; f += 1) writePositions(orbits, 2461100 + f * 0.1, out);
    const perFrame = (performance.now() - start) / frames;
    console.info(`frame cost for 500 asteroids: ${perFrame.toFixed(3)} ms`);
    expect(perFrame).toBeLessThan(1);
  });
});
