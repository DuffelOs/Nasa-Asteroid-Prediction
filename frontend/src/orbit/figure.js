// Top-down (ecliptic-plane) outline of an orbit, as an SVG path in AU, for the details figure.
import { orbitPath, SCENE_SCALE } from './kepler.js';

/**
 * SVG path data for an orbit seen from ecliptic north, in AU (Sun at 0,0).
 * Scene X is ecliptic x and scene Z is −ecliptic y, so (x, z) maps straight to SVG (x, y).
 */
export function orbitOutline(orbit, segments = 128) {
  const points = orbitPath(orbit, segments);
  let d = '';
  for (let k = 0; k < segments; k += 1) {
    const x = points[k * 3] / SCENE_SCALE;
    const y = points[k * 3 + 2] / SCENE_SCALE;
    d += `${k === 0 ? 'M' : 'L'}${x.toFixed(4)} ${y.toFixed(4)}`;
  }
  return `${d}Z`;
}

/** Aphelion distance in AU: how far out the orbit reaches, for sizing the figure. */
export const aphelion = (orbit) => orbit.a_au * (1 + orbit.e);
