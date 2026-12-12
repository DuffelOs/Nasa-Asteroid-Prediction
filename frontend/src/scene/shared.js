// Mutable values shared between scene components without going through React state.
import { Vector3 } from 'three';

/** Scene position of the selected asteroid, updated every frame by <Asteroids>. */
export const selectedPosition = new Vector3();

export const COLORS = {
  asteroid: '#aab4c6',
  hazardous: '#f5a524',
  selected: '#8fb8ff',
  orbit: '#3a4a6b',
};
