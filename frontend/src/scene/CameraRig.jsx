import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Vector3 } from 'three';
import { useSimStore } from '../store.js';
import { selection } from './frame.js';
import { prefersReducedMotion } from './motion.js';
import { selectedPosition } from './shared.js';

/** Where the camera rests: the inner solar system, seen from above and slightly behind. */
export const HOME = new Vector3(0, 13, 20);
/** Where the opening sweep starts: far out, looking down on the ecliptic. */
export const INTRO_START = new Vector3(6, 74, 82);

/** Viewing distance a selection zooms in to, if the camera is farther (scene units, 10 = 1 AU). */
const SELECT_DISTANCE = 16;

const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const lastSelected = new Vector3();
const moved = new Vector3();
const offset = new Vector3();

/**
 * Camera choreography on top of OrbitControls:
 *  - the opening sweep from INTRO_START to HOME once the data has loaded;
 *  - following the selected asteroid: the camera travels with it, so the visitor can
 *    still orbit and zoom around it while it moves;
 *  - easing in to SELECT_DISTANCE when an asteroid is selected from far away.
 * Any drag, zoom or pan by the visitor cancels a flight in progress.
 */
export default function CameraRig() {
  const controls = useThree((state) => state.controls);
  const camera = useThree((state) => state.camera);
  const status = useSimStore((s) => s.status);
  const selectedId = useSimStore((s) => s.selectedId);
  const flight = useRef(null);
  const introPlayed = useRef(false);

  useEffect(() => {
    if (introPlayed.current || status === 'idle' || status === 'loading') return;
    introPlayed.current = true;
    if (prefersReducedMotion()) {
      camera.position.copy(HOME);
      return;
    }
    flight.current = { kind: 'intro', t: 0, duration: 3.4, from: null };
  }, [status, camera]);

  useEffect(() => {
    if (!selectedId || !introPlayed.current || prefersReducedMotion()) return;
    flight.current = { kind: 'zoom', t: 0, duration: 1.8, from: null };
  }, [selectedId]);

  // Start following from wherever the newly selected asteroid is, without a jump.
  const following = useRef(false);
  useEffect(() => {
    following.current = false;
  }, [selectedId]);

  useEffect(() => {
    if (!controls) return undefined;
    const cancel = () => {
      flight.current = null;
    };
    controls.addEventListener('start', cancel);
    return () => controls.removeEventListener('start', cancel);
  }, [controls]);

  useFrame((_, delta) => {
    if (!controls) return;

    if (selection.visible) {
      // Carry the camera and target along with the asteroid's motion since last frame...
      if (following.current) {
        moved.subVectors(selectedPosition, lastSelected);
        camera.position.add(moved);
        controls.target.add(moved);
      }
      lastSelected.copy(selectedPosition);
      following.current = true;
      // ...and ease the target onto it, so it drifts to the centre of the view.
      controls.target.lerp(selectedPosition, 1 - Math.exp(-delta * 3));
    } else {
      following.current = false;
    }

    const f = flight.current;
    if (f?.kind === 'intro') {
      f.from ??= camera.position.clone();
      f.t = Math.min(f.t + delta / f.duration, 1);
      camera.position.lerpVectors(f.from, HOME, easeInOutCubic(f.t));
      if (f.t >= 1) flight.current = null;
    } else if (f?.kind === 'zoom') {
      if (!selection.visible) {
        flight.current = null;
      } else {
        // Keep the viewing direction; only close the distance to the asteroid itself
        // (not to the orbit target, which is still sliding towards it).
        offset.subVectors(camera.position, selectedPosition);
        f.from ??= offset.length();
        const to = Math.min(f.from, SELECT_DISTANCE);
        f.t = Math.min(f.t + delta / f.duration, 1);
        offset.setLength(f.from + (to - f.from) * easeInOutCubic(f.t));
        camera.position.addVectors(selectedPosition, offset);
        if (f.t >= 1) flight.current = null;
      }
    }
    controls.update();
  });
  return null;
}
