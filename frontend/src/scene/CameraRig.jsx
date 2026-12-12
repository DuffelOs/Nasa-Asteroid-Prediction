import { useFrame, useThree } from '@react-three/fiber';
import { selection } from './frame.js';
import { selectedPosition } from './shared.js';

/**
 * Eases the orbit-controls target toward the selected asteroid so it stays centred.
 * Only while that asteroid is actually drawn (it may have no orbit, or be filtered out).
 */
export default function CameraRig() {
  const controls = useThree((state) => state.controls);
  useFrame((_, delta) => {
    if (!controls || !selection.visible) return;
    controls.target.lerp(selectedPosition, 1 - Math.exp(-delta * 3));
    controls.update();
  });
  return null;
}
