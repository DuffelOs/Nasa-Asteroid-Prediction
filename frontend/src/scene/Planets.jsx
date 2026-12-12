import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { positionInto } from '../orbit/kepler.js';
import { PLANETS } from '../orbit/planets.js';
import { useSimStore } from '../store.js';
import OrbitLine from './OrbitLine.jsx';

const scratch = new Float32Array(3);

function Planet({ planet }) {
  const ref = useRef();
  useFrame(() => {
    positionInto(planet.orbit, useSimStore.getState().simJd, scratch, 0);
    ref.current.position.set(scratch[0], scratch[1], scratch[2]);
  });
  const isEarth = planet.name === 'Earth';
  return (
    <>
      <OrbitLine orbit={planet.orbit} color={planet.color} opacity={isEarth ? 0.55 : 0.22} />
      <group ref={ref}>
        <mesh>
          <sphereGeometry args={[planet.radius, 24, 24]} />
          <meshStandardMaterial color={planet.color} roughness={0.8} />
        </mesh>
        <Html center className={isEarth ? 'planet-label planet-label--earth' : 'planet-label'}>
          {planet.name}
        </Html>
      </group>
    </>
  );
}

export default function Planets() {
  return PLANETS.map((planet) => <Planet key={planet.name} planet={planet} />);
}
