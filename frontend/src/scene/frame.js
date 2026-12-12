// The per-frame hot path, kept out of React components so it can be tested without a browser.
import { Object3D } from 'three';
import { positionInto } from '../orbit/kepler.js';
import { selectedPosition } from './shared.js';

/** Propagate every asteroid to the current simulated time (allocation-free). */
export function writePositions(orbits, jd, out) {
  for (let k = 0; k < orbits.length; k += 1) {
    positionInto(orbits[k], jd, out, k * 3);
  }
}

/** Marker size from estimated diameter: a few metres to ~1 km, on a log scale. */
export const markerScale = (diameterM) => 0.05 + 0.05 * Math.log10(Math.max(diameterM, 1));

/** Whether the selected asteroid is currently drawn (the camera only follows it if so). */
export const selection = { visible: false };

const dummy = new Object3D();

/** Write each asteroid's position and size into the InstancedMesh. */
export function updateInstances(mesh, items, positions, selectedIndex) {
  for (let k = 0; k < items.length; k += 1) {
    const scale = markerScale(items[k].diameter_m_max) * (k === selectedIndex ? 1.8 : 1);
    dummy.position.set(positions[k * 3], positions[k * 3 + 1], positions[k * 3 + 2]);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    mesh.setMatrixAt(k, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  // three.js caches the bounds used for click hit-testing and frustum culling;
  // the asteroids move every frame, so recompute them (cheap for a few dozen instances).
  mesh.computeBoundingSphere();

  selection.visible = selectedIndex >= 0;
  if (selection.visible) {
    const o = selectedIndex * 3;
    selectedPosition.set(positions[o], positions[o + 1], positions[o + 2]);
  }
}
