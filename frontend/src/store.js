// Global app state (Zustand).
//
// `simJd` changes every frame. Components that draw the 3D scene read it with
// useSimStore.getState() inside useFrame, so React does not re-render 60 times a second.
import { create } from 'zustand';
import { fetchApproaches } from './api.js';
import { dateToJd, epochMsToJd } from './orbit/time.js';

/** Simulation speeds in days per real second. */
export const SPEEDS = [1, 7, 30];

export const useSimStore = create((set, get) => ({
  simJd: dateToJd(new Date()),
  playing: true,
  speed: 1, // 1 day/s plays the week of data in about 7 seconds
  selectedId: null,
  hazardousOnly: false,
  sortBy: 'date',

  approaches: [],
  status: 'idle', // idle | loading | ready | error
  error: null,
  cache: null,
  orbitsMissing: 0,
  window: null,

  tick: (dtSeconds) => {
    const { playing, speed, simJd } = get();
    if (playing) set({ simJd: simJd + speed * dtSeconds });
  },
  setPlaying: (playing) => set({ playing }),
  setSpeed: (speed) => {
    if (SPEEDS.includes(speed)) set({ speed });
  },
  resetToToday: () => set({ simJd: dateToJd(new Date()) }),
  /** Dragging the week scrubber: move the clock and pause so it stays where it was dropped. */
  scrubTo: (simJd) => {
    if (Number.isFinite(simJd)) set({ simJd, playing: false });
  },
  select: (selectedId) => set({ selectedId }),
  jumpToApproach: () => {
    const { selectedId, approaches } = get();
    const item = approaches.find((a) => a.id === selectedId);
    if (item) set({ simJd: epochMsToJd(item.approach.epoch_ms), playing: false });
  },
  setHazardousOnly: (hazardousOnly) => set({ hazardousOnly }),
  setSortBy: (sortBy) => set({ sortBy }),

  load: async ({ startDate, days } = {}) => {
    set({ status: 'loading', error: null });
    try {
      const { data, cache } = await fetchApproaches({ startDate, days });
      set({
        approaches: data.items,
        orbitsMissing: data.orbits_missing,
        window: { start: data.start_date, end: data.end_date },
        cache,
        status: 'ready',
      });
    } catch (err) {
      set({ status: 'error', error: err.message });
    }
  },
}));

const SORTERS = {
  date: (a, b) => a.approach.epoch_ms - b.approach.epoch_ms,
  distance: (a, b) => a.approach.miss_distance_km - b.approach.miss_distance_km,
  size: (a, b) => b.diameter_m_max - a.diameter_m_max,
};

let memo = { approaches: null, hazardousOnly: null, sortBy: null, result: [] };

/** The list as shown in the side panel: filtered and sorted. Memoised so it's stable. */
export function visibleApproaches({ approaches, hazardousOnly, sortBy }) {
  if (
    memo.approaches === approaches &&
    memo.hazardousOnly === hazardousOnly &&
    memo.sortBy === sortBy
  ) {
    return memo.result;
  }
  const result = approaches
    .filter((a) => !hazardousOnly || a.hazardous)
    .sort(SORTERS[sortBy] ?? SORTERS.date);
  memo = { approaches, hazardousOnly, sortBy, result };
  return result;
}
