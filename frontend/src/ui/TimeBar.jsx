import { useEffect, useMemo, useRef, useState } from 'react';
import { SPEEDS, useSimStore } from '../store.js';
import { dateToJd, epochMsToJd, jdToDate } from '../orbit/time.js';
import { formatUtc } from './format.js';

const SPEED_LABELS = { 1: '1 day/s', 7: '1 week/s', 30: '1 month/s' };

const dateOnly = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const timeOnly = new Intl.DateTimeFormat('en-US', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'UTC' });

/** Reads the fast-changing simulated date 4× a second instead of re-rendering every frame. */
function useThrottledSimDate() {
  const [jd, setJd] = useState(() => useSimStore.getState().simJd);
  useEffect(() => {
    const id = setInterval(() => setJd(useSimStore.getState().simJd), 250);
    return () => clearInterval(id);
  }, []);
  return jdToDate(jd);
}

/**
 * The data window as a draggable track: a tick at each closest approach, the day
 * boundaries underneath, and a thumb that follows the simulation clock every frame.
 */
function WeekScrubber({ range }) {
  const approaches = useSimStore((s) => s.approaches);
  const selectedId = useSimStore((s) => s.selectedId);
  const scrubTo = useSimStore((s) => s.scrubTo);
  const inputRef = useRef(null);
  const date = useThrottledSimDate();

  const start = dateToJd(new Date(`${range.start}T00:00Z`));
  const end = dateToJd(new Date(`${range.end}T00:00Z`)) + 1;
  const span = end - start;

  const days = useMemo(
    () => Array.from({ length: Math.round(span) }, (_, k) => jdToDate(start + k)),
    [start, span],
  );

  // Move the thumb with the clock without re-rendering React every frame.
  useEffect(() => {
    let raf;
    const loop = () => {
      const input = inputRef.current;
      if (input) {
        const jd = useSimStore.getState().simJd;
        const inside = jd >= start && jd <= end;
        const clamped = Math.min(Math.max(jd, start), end);
        // Leave the thumb alone while it's being dragged.
        if (!input.matches(':active')) input.value = String(clamped);
        input.style.setProperty('--progress', `${((clamped - start) / span) * 100}%`);
        input.toggleAttribute('data-outside', !inside);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [start, end, span]);

  return (
    <div className="scrubber">
      <div className="scrubber__ticks" aria-hidden="true">
        {approaches.map((a) => {
          const at = (epochMsToJd(a.approach.epoch_ms) - start) / span;
          if (at < 0 || at > 1) return null;
          let cls = 'tick';
          if (a.hazardous) cls += ' tick--hazardous';
          if (a.id === selectedId) cls += ' tick--selected';
          return <span key={a.id} className={cls} style={{ '--at': at }} />;
        })}
      </div>
      <input
        ref={inputRef}
        className="scrubber__input"
        type="range"
        min={start}
        max={end}
        step={1 / 96}
        defaultValue={start}
        aria-label="Simulation date within this week"
        aria-valuetext={formatUtc(date)}
        onInput={(e) => scrubTo(Number(e.currentTarget.value))}
      />
      <ol className="scrubber__days" aria-hidden="true">
        {days.map((d) => (
          <li key={d.getTime()}>{d.getUTCDate()}</li>
        ))}
      </ol>
    </div>
  );
}

export default function TimeBar() {
  const playing = useSimStore((s) => s.playing);
  const speed = useSimStore((s) => s.speed);
  const range = useSimStore((s) => s.window);
  const { setPlaying, setSpeed, resetToToday } = useSimStore.getState();
  const date = useThrottledSimDate();

  return (
    <nav className="timebar" aria-label="Simulation time">
      <button
        type="button"
        className="play"
        onClick={() => setPlaying(!playing)}
        aria-label={playing ? 'Pause simulation' : 'Play simulation'}
      >
        {playing ? (
          <svg viewBox="0 0 16 16" aria-hidden="true"><rect x="4" y="3" width="2.5" height="10" /><rect x="9.5" y="3" width="2.5" height="10" /></svg>
        ) : (
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3l8 5-8 5z" /></svg>
        )}
      </button>

      <output className="clock" aria-live="off">
        <span className="clock__date">{dateOnly.format(date)}</span>
        <span className="clock__time">{timeOnly.format(date)} UTC</span>
      </output>

      {range ? <WeekScrubber range={range} /> : <span className="scrubber" />}

      <div className="timebar__controls">
        <div className="tabs" role="group" aria-label="Simulation speed">
          {SPEEDS.map((s) => (
            <button key={s} type="button" aria-pressed={speed === s} onClick={() => setSpeed(s)}>
              {SPEED_LABELS[s]}
            </button>
          ))}
        </div>
        <button type="button" className="action action--quiet" onClick={resetToToday}>
          Back to today
        </button>
      </div>
    </nav>
  );
}
