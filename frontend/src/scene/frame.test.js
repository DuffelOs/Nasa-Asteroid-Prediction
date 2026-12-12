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

describe('updateInstances', async () => {
  const { InstancedMesh, IcosahedronGeometry, MeshBasicMaterial, Raycaster, Vector3 } = await import('three');
  const { updateInstances, selection } = await import('./frame.js');
  const { selectedPosition } = await import('./shared.js');

  const items = [{ diameter_m_max: 100 }, { diameter_m_max: 300 }];
  const makeMesh = () => new InstancedMesh(new IcosahedronGeometry(1, 1), new MeshBasicMaterial(), 2);

  it('keeps the bounding sphere around asteroids as they move, so they stay clickable', () => {
    const mesh = makeMesh();
    updateInstances(mesh, items, new Float32Array([1, 0, 0, -1, 0, 0]), -1);
    mesh.computeBoundingSphere(); // three caches this on first raycast/cull

    updateInstances(mesh, items, new Float32Array([40, 0, 0, -1, 0, 0]), -1);

    const ray = new Raycaster(new Vector3(40, 10, 0), new Vector3(0, -1, 0));
    const hits = ray.intersectObject(mesh);
    expect(hits.map((h) => h.instanceId)).toContain(0);
  });

  it('reports the selected asteroid position and visibility for the camera', () => {
    const mesh = makeMesh();
    updateInstances(mesh, items, new Float32Array([1, 2, 3, 4, 5, 6]), 1);
    expect(selection.visible).toBe(true);
    expect(selectedPosition.toArray()).toEqual([4, 5, 6]);

    updateInstances(mesh, items, new Float32Array([1, 2, 3, 4, 5, 6]), -1);
    expect(selection.visible).toBe(false);
  });
});
