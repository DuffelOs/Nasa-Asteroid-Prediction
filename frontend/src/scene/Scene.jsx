import { Canvas } from '@react-three/fiber';
import { OrbitControls, Stars } from '@react-three/drei';
import { useSimStore } from '../store.js';
import Asteroids from './Asteroids.jsx';
import CameraRig, { HOME, INTRO_START } from './CameraRig.jsx';
import Effects from './Effects.jsx';
import { prefersReducedMotion } from './motion.js';
import Planets from './Planets.jsx';
import SimClock from './SimClock.jsx';
import Sun from './Sun.jsx';

const startPosition = (prefersReducedMotion() ? HOME : INTRO_START).toArray();

export default function Scene() {
  const select = useSimStore((s) => s.select);
  return (
    <Canvas
      className="scene"
      camera={{ position: startPosition, fov: 42, near: 0.05, far: 2000 }}
      dpr={[1, 2]}
      onPointerMissed={() => select(null)}
      aria-label="3D view of the inner solar system with this week's near-Earth asteroids"
    >
      <color attach="background" args={['#03050a']} />
      <ambientLight intensity={0.22} />
      <Stars radius={300} depth={90} count={3200} factor={2.6} saturation={0} fade speed={0} />
      <SimClock />
      <Sun />
      <Planets />
      <Asteroids />
      <OrbitControls makeDefault enableDamping minDistance={2} maxDistance={140} />
      <CameraRig />
      <Effects />
    </Canvas>
  );
}
