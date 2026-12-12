import { useEffect, useRef } from 'react';
import { useSimStore, visibleApproaches } from '../store.js';
import { cleanName, formatDay, rulerPosition } from './format.js';

const SORT_OPTIONS = [
  ['date', 'Date'],
  ['distance', 'Closest'],
  ['size', 'Largest'],
];

const MOON = rulerPosition(1);

/**
 * Marks the list with data-overflow while it has more rows than fit. The scroll fades
 * only apply then: when nothing scrolls, Chrome resolves the scroll-driven fade to its
 * end state and would leave the first row faded.
 */
function useOverflowFlag(ref, itemCount) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const update = () => el.toggleAttribute('data-overflow', el.scrollHeight > el.clientHeight + 1);
    const observer = new ResizeObserver(update);
    observer.observe(el);
    update();
    return () => observer.disconnect();
  }, [ref, itemCount]);
}

/** Miss distance on a log ruler; the vertical line is the Moon's distance (1 LD). */
function Ruler({ ld, hazardous }) {
  return (
    <span className="ruler" style={{ '--at': rulerPosition(ld), '--moon': MOON }} aria-hidden="true">
      <span className={hazardous ? 'ruler__mark ruler__mark--hazardous' : 'ruler__mark'} />
    </span>
  );
}

export default function ApproachList() {
  const items = useSimStore(visibleApproaches);
  const total = useSimStore((s) => s.approaches.length);
  const status = useSimStore((s) => s.status);
  const error = useSimStore((s) => s.error);
  const selectedId = useSimStore((s) => s.selectedId);
  const sortBy = useSimStore((s) => s.sortBy);
  const hazardousOnly = useSimStore((s) => s.hazardousOnly);
  const { select, setSortBy, setHazardousOnly, load } = useSimStore.getState();
  const listRef = useRef(null);
  useOverflowFlag(listRef, status === 'ready' ? items.length : 0);

  return (
    <section className="list" aria-labelledby="list-title">
      <header className="list__header">
        <h2 id="list-title">Close approaches</h2>
        {status === 'ready' && (
          <p className="list__count">
            {items.length === total ? `${total} asteroids` : `${items.length} of ${total} asteroids`}
          </p>
        )}
      </header>

      <div className="list__controls">
        <div className="tabs" role="group" aria-label="Sort asteroids by">
          {SORT_OPTIONS.map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={sortBy === value}
              onClick={() => setSortBy(value)}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="toggle">
          <input
            type="checkbox"
            checked={hazardousOnly}
            onChange={(e) => setHazardousOnly(e.target.checked)}
          />
          Hazardous only
        </label>
      </div>

      {status === 'error' && (
        <div className="list__state" role="alert">
          <p>NASA’s data didn’t load: {error}</p>
          <button type="button" className="action" onClick={() => load({})}>
            Try again
          </button>
        </div>
      )}

      {status === 'ready' && items.length === 0 && (
        <p className="list__state">
          {total === 0
            ? 'No close approaches in this window.'
            : 'No potentially hazardous asteroids this week. Turn off “Hazardous only” to see all of them.'}
        </p>
      )}

      {status === 'ready' && items.length > 0 && (
        <>
          <p className="row row--scale" aria-hidden="true">
            <span />
            <span />
            <span />
            <span className="row__ld">LD</span>
            <span className="scale" style={{ '--moon': MOON }}>
              <span className="scale__moon">Moon</span>
            </span>
          </p>
          <ol ref={listRef} className="list__items">
            {items.map((a) => (
              <li key={a.id}>
                <button
                  type="button"
                  className="row"
                  aria-current={a.id === selectedId}
                  onClick={() => select(a.id === selectedId ? null : a.id)}
                >
                  <span className={a.hazardous ? 'dot dot--hazardous' : 'dot'} aria-hidden="true" />
                  <span className="row__name">
                    {cleanName(a.name)}
                    {a.hazardous && <span className="sr-only">, potentially hazardous</span>}
                    {!a.orbit && <span className="row__note">Orbit not loaded</span>}
                  </span>
                  <span className="row__day">{formatDay(new Date(a.approach.epoch_ms))}</span>
                  <span className="row__ld">
                    {a.approach.miss_distance_lunar.toFixed(1)}
                    <span className="sr-only"> lunar distances</span>
                  </span>
                  <Ruler ld={a.approach.miss_distance_lunar} hazardous={a.hazardous} />
                </button>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}
