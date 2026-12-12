import { useEffect, useState } from 'react';
import { SPEEDS, useSimStore } from '../store.js';
import { jdToDate } from '../orbit/time.js';
import { formatUtc } from './format.js';

const SPEED_LABELS = { 1: '1 day/s', 7: '1 week/s', 30: '1 month/s' };

/** Reads the fast-changing simulated date 4× a second instead of re-rendering every frame. */
function useThrottledSimDate() {
  const [jd, setJd] = useState(() => useSimStore.getState().simJd);
  useEffect(() => {
    const id = setInterval(() => setJd(useSimStore.getState().simJd), 250);
    return () => clearInterval(id);
  }, []);
  return jdToDate(jd);
}

export default function TimeBar() {
  const playing = useSimStore((s) => s.playing);
  const speed = useSimStore((s) => s.speed);
  const { setPlaying, setSpeed, resetToToday } = useSimStore.getState();
  const date = useThrottledSimDate();

  return (
    <nav className="panel timebar" aria-label="Simulation time">
      <button
        type="button"
        className="button button--icon"
        onClick={() => setPlaying(!playing)}
        aria-label={playing ? 'Pause simulation' : 'Play simulation'}
      >
        {playing ? (
          <svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="2" width="3.5" height="12" /><rect x="9.5" y="2" width="3.5" height="12" /></svg>
        ) : (
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2l10 6-10 6z" /></svg>
        )}
      </button>

      <div className="segmented" role="group" aria-label="Simulation speed">
        {SPEEDS.map((s) => (
          <button key={s} type="button" aria-pressed={speed === s} onClick={() => setSpeed(s)}>
            {SPEED_LABELS[s]}
          </button>
        ))}
      </div>

      <output className="timebar__date" aria-live="off">
        {formatUtc(date)}
      </output>

      <button type="button" className="button" onClick={resetToToday}>
        Back to today
      </button>
    </nav>
  );
}
