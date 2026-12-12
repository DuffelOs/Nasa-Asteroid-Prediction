// Mutable values shared between scene components without going through React state.
import { Vector3 } from 'three';

/** Scene position of the selected asteroid, updated every frame by <Asteroids>. */
export const selectedPosition = new Vector3();

export const COLORS = {
  asteroid: '#b9b3a5',
  hazardous: '#ffae3b',
  selected: '#ffffff',
  selectedOrbit: '#ece6d8',
  orbit: '#5b5850',
};
