import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { Color } from 'three';
import { useSimStore, visibleApproaches } from '../store.js';
import { selection, updateInstances, writePositions } from './frame.js';
import OrbitLine from './OrbitLine.jsx';
import { COLORS, selectedPosition } from './shared.js';
import { cleanName } from '../ui/format.js';

const color = new Color();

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
    if (!mesh || drawn.length === 0) {
      selection.visible = false;
      return;
    }
    writePositions(orbits, useSimStore.getState().simJd, positions);
    updateInstances(mesh, drawn, positions, selectedIndex);
    if (selection.visible) reticleRef.current?.position.copy(selectedPosition);
  });

  return (
    <>
      {drawn.map((a) => (
        <OrbitLine
          key={a.id}
          orbit={a.orbit}
          segments={192}
          color={a.id === selectedId ? COLORS.selectedOrbit : a.hazardous ? COLORS.hazardous : COLORS.orbit}
          opacity={a.id === selectedId ? 0.85 : a.hazardous ? 0.3 : 0.16}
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
          <meshStandardMaterial roughness={0.85} />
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
