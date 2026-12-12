import { useMemo } from 'react';
import { orbitPath } from '../orbit/kepler.js';

/** A closed ellipse for one orbit. The geometry is computed once per orbit. */
export default function OrbitLine({ orbit, color, opacity = 0.35, segments = 256 }) {
  const positions = useMemo(() => orbitPath(orbit, segments), [orbit, segments]);
  return (
    <lineLoop>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          array={positions}
          count={positions.length / 3}
          itemSize={3}
        />
      </bufferGeometry>
      <lineBasicMaterial color={color} transparent opacity={opacity} depthWrite={false} />
    </lineLoop>
  );
}
