import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { Color, Object3D } from 'three';
import { useSimStore, visibleApproaches } from '../store.js';
import { writePositions } from './frame.js';
import OrbitLine from './OrbitLine.jsx';
import { COLORS, selectedPosition } from './shared.js';
import { cleanName } from '../ui/format.js';

const dummy = new Object3D();
const color = new Color();

/** Marker size from estimated diameter: a few metres to ~1 km, on a log scale. */
const markerScale = (diameterM) => 0.05 + 0.05 * Math.log10(Math.max(diameterM, 1));

/**
 * Every asteroid with a known orbit, drawn as one InstancedMesh (a single draw call).
 * Positions are recomputed every frame from the orbital elements.
 */
export default function Asteroids() {
  const visible = useSimStore(visibleApproaches);
  const selectedId = useSimStore((s) => s.selectedId);
  const select = useSimStore((s) => s.select);

  const drawn = useMemo(() => visible.filter((a) => a.orbit), [visible]);
  const orbits = useMemo(() => drawn.map((a) => a.orbit), [drawn]);
  const positions = useMemo(() => new Float32Array(Math.max(drawn.length, 1) * 3), [drawn]);
  const selectedIndex = drawn.findIndex((a) => a.id === selectedId);
  const selected = drawn[selectedIndex];

  const meshRef = useRef();
  const reticleRef = useRef();

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    drawn.forEach((a, k) => {
      const hex = k === selectedIndex ? COLORS.selected : a.hazardous ? COLORS.hazardous : COLORS.asteroid;
      mesh.setColorAt(k, color.set(hex));
    });
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [drawn, selectedIndex]);

  useFrame(() => {
    const mesh = meshRef.current;
    if (!mesh || drawn.length === 0) return;
    writePositions(orbits, useSimStore.getState().simJd, positions);
    for (let k = 0; k < drawn.length; k += 1) {
      const s = markerScale(drawn[k].diameter_m_max) * (k === selectedIndex ? 1.8 : 1);
      dummy.position.set(positions[k * 3], positions[k * 3 + 1], positions[k * 3 + 2]);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      mesh.setMatrixAt(k, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;

    if (selectedIndex >= 0) {
      const o = selectedIndex * 3;
      selectedPosition.set(positions[o], positions[o + 1], positions[o + 2]);
      reticleRef.current?.position.copy(selectedPosition);
    }
  });

  return (
    <>
      {drawn.map((a) => (
        <OrbitLine
          key={a.id}
          orbit={a.orbit}
          segments={192}
          color={a.id === selectedId ? COLORS.selected : a.hazardous ? COLORS.hazardous : COLORS.orbit}
          opacity={a.id === selectedId ? 0.9 : a.hazardous ? 0.28 : 0.18}
        />
      ))}

      {drawn.length > 0 && (
        <instancedMesh
          key={drawn.length}
          ref={meshRef}
          args={[undefined, undefined, drawn.length]}
          onClick={(e) => {
            e.stopPropagation();
            select(drawn[e.instanceId]?.id ?? null);
          }}
          onPointerOver={() => (document.body.style.cursor = 'pointer')}
          onPointerOut={() => (document.body.style.cursor = '')}
        >
          <icosahedronGeometry args={[1, 1]} />
          <meshStandardMaterial roughness={0.9} />
        </instancedMesh>
      )}

      {selected && (
        <group ref={reticleRef}>
          <Html center className="reticle" zIndexRange={[10, 0]}>
            <span className="reticle__corners" aria-hidden="true" />
            <span className="reticle__name">{cleanName(selected.name)}</span>
          </Html>
        </group>
      )}
    </>
  );
}
