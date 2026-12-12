import { useFrame, useThree } from '@react-three/fiber';
import { useSimStore } from '../store.js';
import { selectedPosition } from './shared.js';

/** Eases the orbit-controls target toward the selected asteroid so it stays centred. */
export default function CameraRig() {
  const controls = useThree((state) => state.controls);
  useFrame((_, delta) => {
    if (!controls || useSimStore.getState().selectedId === null) return;
    controls.target.lerp(selectedPosition, 1 - Math.exp(-delta * 3));
    controls.update();
  });
  return null;
}
