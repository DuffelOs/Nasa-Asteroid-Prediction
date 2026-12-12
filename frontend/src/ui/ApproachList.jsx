import { useSimStore, visibleApproaches } from '../store.js';
import { cleanName, formatDay } from './format.js';

const SORT_OPTIONS = [
  ['date', 'Date'],
  ['distance', 'Closest'],
  ['size', 'Largest'],
];

export default function ApproachList() {
  const items = useSimStore(visibleApproaches);
  const total = useSimStore((s) => s.approaches.length);
  const status = useSimStore((s) => s.status);
  const error = useSimStore((s) => s.error);
  const selectedId = useSimStore((s) => s.selectedId);
  const sortBy = useSimStore((s) => s.sortBy);
  const hazardousOnly = useSimStore((s) => s.hazardousOnly);
  const { select, setSortBy, setHazardousOnly, load } = useSimStore.getState();

  return (
    <section className="panel list" aria-labelledby="list-title">
      <header className="list__header">
        <h2 id="list-title">Close approaches</h2>
        <p className="muted">
          {status === 'ready' ? `${items.length} of ${total} asteroids` : ' '}
        </p>
      </header>

      <div className="list__controls">
        <div className="segmented" role="group" aria-label="Sort asteroids">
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
          Potentially hazardous only
        </label>
      </div>

      {status === 'loading' && <p className="list__state">Fetching this week’s asteroids from NASA…</p>}

      {status === 'error' && (
        <div className="list__state" role="alert">
          <p>Couldn’t load asteroid data. {error}</p>
          <button type="button" className="button" onClick={() => load({})}>
            Try again
          </button>
        </div>
      )}

      {status === 'ready' && items.length === 0 && (
        <p className="list__state">
          {total === 0
            ? 'No close approaches in this window.'
            : 'No potentially hazardous asteroids this week. Turn the filter off to see all of them.'}
        </p>
      )}

      {status === 'ready' && items.length > 0 && (
        <ol className="list__items">
          {items.map((a) => (
            <li key={a.id}>
              <button
                type="button"
                className="row"
                aria-current={a.id === selectedId}
                onClick={() => select(a.id === selectedId ? null : a.id)}
              >
                <span className={a.hazardous ? 'dot dot--hazardous' : 'dot'} aria-hidden="true" />
                <span className="row__name">{cleanName(a.name)}</span>
                <span className="row__day">{formatDay(new Date(a.approach.epoch_ms))}</span>
                <span className="row__ld">{a.approach.miss_distance_lunar.toFixed(1)} LD</span>
                {a.hazardous && <span className="sr-only">potentially hazardous</span>}
                {!a.orbit && <span className="row__note">orbit unavailable</span>}
              </button>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
