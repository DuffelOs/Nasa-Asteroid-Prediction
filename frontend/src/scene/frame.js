// The per-frame hot path: propagate every asteroid to the current simulated time.
// Writes into a preallocated Float32Array so the render loop allocates nothing.
import { positionInto } from '../orbit/kepler.js';

export function writePositions(orbits, jd, out) {
  for (let k = 0; k < orbits.length; k += 1) {
    positionInto(orbits[k], jd, out, k * 3);
  }
}
