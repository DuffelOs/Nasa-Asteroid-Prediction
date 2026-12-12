import { describe, expect, it } from 'vitest';
import {
  SCENE_SCALE,
  eclipticToScene,
  orbitPath,
  positionAt,
  positionInto,
  solveKepler,
} from './kepler.js';
import { dateToJd, jdToDate } from './time.js';

const DEG = Math.PI / 180;
const norm = ({ x, y, z }) => Math.hypot(x, y, z);

const sample = {
  a_au: 1.55,
  e: 0.4,
  i_deg: 12.5,
  om_deg: 80,
  w_deg: 200,
  ma_deg: 0,
  epoch_jd: 2461000.5,
  period_days: 365.25 * 1.55 ** 1.5,
};

describe('time', () => {
  it('J2000 epoch is JD 2451545.0', () => {
    expect(dateToJd(new Date(Date.UTC(2000, 0, 1, 12)))).toBe(2451545.0);
  });
  it('round-trips', () => {
    const d = new Date(Date.UTC(2026, 11, 12, 4, 55));
    expect(jdToDate(dateToJd(d)).getTime()).toBe(d.getTime());
  });
});

describe('solveKepler', () => {
  it('e=0 returns M', () => {
    expect(solveKepler(1.234, 0)).toBeCloseTo(1.234, 12);
  });

  it('converges for e=0.97', () => {
    const e = 0.97;
    for (const M of [1e-6, 0.1, Math.PI, 6.2]) {
      const E = solveKepler(M, e);
      expect(Number.isNaN(E)).toBe(false);
      expect(Math.abs(E - e * Math.sin(E) - M)).toBeLessThan(1e-9);
    }
  });
});

describe('positionAt', () => {
  it('at epoch with M=0 is at perihelion', () => {
    const p = positionAt(sample, sample.epoch_jd);
    expect(norm(p)).toBeCloseTo(sample.a_au * (1 - sample.e), 9);
  });

  it('distance at M=180° equals a(1+e)', () => {
    const p = positionAt({ ...sample, ma_deg: 180 }, sample.epoch_jd);
    expect(norm(p)).toBeCloseTo(sample.a_au * (1 + sample.e), 9);
  });

  it('position is periodic', () => {
    const jd = sample.epoch_jd + 123.4;
    const a = positionAt(sample, jd);
    const b = positionAt(sample, jd + sample.period_days);
    expect(norm({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z })).toBeLessThan(1e-6);
  });

  it('inclination tilts the orbit out of the ecliptic', () => {
    const quarter = positionAt({ ...sample, ma_deg: 90 }, sample.epoch_jd);
    expect(Math.abs(quarter.z)).toBeGreaterThan(0.01);
    const flat = positionAt({ ...sample, i_deg: 0, ma_deg: 90 }, sample.epoch_jd);
    expect(flat.z).toBeCloseTo(0, 12);
  });

  it('perihelion direction follows Ω and ω (i=0)', () => {
    const p = positionAt({ ...sample, i_deg: 0, om_deg: 30, w_deg: 60 }, sample.epoch_jd);
    expect(Math.atan2(p.y, p.x) / DEG).toBeCloseTo(90, 9);
  });
});

describe('scene mapping', () => {
  it('maps the ecliptic plane to XZ with Y up', () => {
    expect(eclipticToScene({ x: 1, y: 2, z: 3 })).toEqual([
      1 * SCENE_SCALE,
      3 * SCENE_SCALE,
      -2 * SCENE_SCALE,
    ]);
  });

  it('positionInto writes the same point as positionAt, in scene units', () => {
    const out = new Float32Array(6);
    const jd = sample.epoch_jd + 50;
    positionInto(sample, jd, out, 3);
    const expected = eclipticToScene(positionAt(sample, jd));
    expected.forEach((v, k) => expect(out[3 + k]).toBeCloseTo(v, 4));
  });

  it('orbitPath returns a closed ring of points at the right distances', () => {
    const path = orbitPath(sample, 64);
    expect(path.length).toBe(64 * 3);
    let min = Infinity;
    let max = 0;
    for (let k = 0; k < path.length; k += 3) {
      const r = Math.hypot(path[k], path[k + 1], path[k + 2]) / SCENE_SCALE;
      min = Math.min(min, r);
      max = Math.max(max, r);
    }
    expect(min).toBeCloseTo(sample.a_au * (1 - sample.e), 2);
    expect(max).toBeCloseTo(sample.a_au * (1 + sample.e), 2);
  });
});
