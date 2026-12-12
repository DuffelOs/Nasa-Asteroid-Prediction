import { Canvas } from '@react-three/fiber';
import { OrbitControls, Stars } from '@react-three/drei';
import { useSimStore } from '../store.js';
import Asteroids from './Asteroids.jsx';
import CameraRig from './CameraRig.jsx';
import Planets from './Planets.jsx';
import SimClock from './SimClock.jsx';
import Sun from './Sun.jsx';

export default function Scene() {
  const select = useSimStore((s) => s.select);
  return (
    <Canvas
      className="scene"
      camera={{ position: [0, 13, 20], fov: 45, near: 0.05, far: 2000 }}
      dpr={[1, 2]}
      onPointerMissed={() => select(null)}
      aria-label="3D view of the inner solar system with this week's near-Earth asteroids"
    >
      <color attach="background" args={['#070b14']} />
      <ambientLight intensity={0.25} />
      <Stars radius={300} depth={80} count={2500} factor={3} fade speed={0} />
      <SimClock />
      <Sun />
      <Planets />
      <Asteroids />
      <OrbitControls makeDefault enableDamping minDistance={2} maxDistance={120} />
      <CameraRig />
    </Canvas>
  );
}
