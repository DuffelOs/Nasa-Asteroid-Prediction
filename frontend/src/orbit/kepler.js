// Two-body Keplerian orbit propagation.
//
// An orbit is six numbers from NASA (a, e, i, Ω, ω, M at an epoch). To find where the
// object is at time t:
//   1. Mean anomaly grows linearly:      M = M0 + n·(t − epoch),  n = 2π / period
//   2. Solve Kepler's equation for E:    E − e·sin(E) = M          (Newton's method)
//   3. Position in the orbit's plane:    x' = a(cos E − e),  y' = a·√(1−e²)·sin E
//   4. Rotate by ω, i, Ω into heliocentric ecliptic coordinates (AU).

const DEG = Math.PI / 180;
const TWO_PI = 2 * Math.PI;

/** 1 AU = 10 scene units. */
export const SCENE_SCALE = 10;

/** Solve E − e·sin(E) = M for E (radians). */
export function solveKepler(M, e) {
  let E = e > 0.8 ? Math.PI : M;
  for (let k = 0; k < 30; k += 1) {
    const delta = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    E -= delta;
    if (Math.abs(delta) < 1e-10) break;
  }
  return E;
}

// Rotation coefficients depend only on the orbit, so compute them once per orbit object.
const coefficientCache = new WeakMap();

function coefficients(orbit) {
  let c = coefficientCache.get(orbit);
  if (!c) {
    const O = orbit.om_deg * DEG;
    const w = orbit.w_deg * DEG;
    const i = orbit.i_deg * DEG;
    const [cO, sO, cw, sw, ci, si] = [
      Math.cos(O), Math.sin(O), Math.cos(w), Math.sin(w), Math.cos(i), Math.sin(i),
    ];
    c = {
      xx: cO * cw - sO * sw * ci,
      xy: -cO * sw - sO * cw * ci,
      yx: sO * cw + cO * sw * ci,
      yy: -sO * sw + cO * cw * ci,
      zx: sw * si,
      zy: cw * si,
      b: orbit.a_au * Math.sqrt(1 - orbit.e * orbit.e),
      n: TWO_PI / orbit.period_days,
      M0: orbit.ma_deg * DEG,
    };
    coefficientCache.set(orbit, c);
  }
  return c;
}

function meanAnomaly(c, orbit, jd) {
  const M = (c.M0 + c.n * (jd - orbit.epoch_jd)) % TWO_PI;
  return M < 0 ? M + TWO_PI : M;
}

/** Heliocentric ecliptic J2000 position in AU for a given eccentric anomaly E. */
function fromEccentricAnomaly(orbit, c, E) {
  const xp = orbit.a_au * (Math.cos(E) - orbit.e);
  const yp = c.b * Math.sin(E);
  return {
    x: c.xx * xp + c.xy * yp,
    y: c.yx * xp + c.yy * yp,
    z: c.zx * xp + c.zy * yp,
  };
}

/** Position (AU, heliocentric ecliptic) at Julian Date `jd`. */
export function positionAt(orbit, jd) {
  const c = coefficients(orbit);
  return fromEccentricAnomaly(orbit, c, solveKepler(meanAnomaly(c, orbit, jd), orbit.e));
}

/** Ecliptic (x, y, z) AU -> three.js scene coordinates: ecliptic plane is XZ, north is +Y. */
export const eclipticToScene = ({ x, y, z }) => [
  x * SCENE_SCALE,
  z * SCENE_SCALE,
  -y * SCENE_SCALE,
];

/** Allocation-free version of positionAt for the render loop: writes scene coordinates. */
export function positionInto(orbit, jd, out, offset) {
  const c = coefficients(orbit);
  const E = solveKepler(meanAnomaly(c, orbit, jd), orbit.e);
  const xp = orbit.a_au * (Math.cos(E) - orbit.e);
  const yp = c.b * Math.sin(E);
  out[offset] = (c.xx * xp + c.xy * yp) * SCENE_SCALE;
  out[offset + 1] = (c.zx * xp + c.zy * yp) * SCENE_SCALE;
  out[offset + 2] = -(c.yx * xp + c.yy * yp) * SCENE_SCALE;
}

/** The whole ellipse as `segments` points (scene coordinates), for drawing the orbit line. */
export function orbitPath(orbit, segments = 256) {
  const c = coefficients(orbit);
  const points = new Float32Array(segments * 3);
  for (let k = 0; k < segments; k += 1) {
    const [x, y, z] = eclipticToScene(fromEccentricAnomaly(orbit, c, (k / segments) * TWO_PI));
    points.set([x, y, z], k * 3);
  }
  return points;
}
