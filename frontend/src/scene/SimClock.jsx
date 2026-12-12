import { useFrame } from '@react-three/fiber';
import { useSimStore } from '../store.js';

/** Advances simulated time once per rendered frame. The only caller of tick(). */
export default function SimClock() {
  // Clamp so a backgrounded tab doesn't jump months ahead when it comes back.
  useFrame((_, delta) => useSimStore.getState().tick(Math.min(delta, 0.1)));
  return null;
}
