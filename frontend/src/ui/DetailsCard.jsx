import { useEffect, useState } from 'react';
import { fetchNeo } from '../api.js';
import { useSimStore } from '../store.js';
import { cleanName, formatDiameter, formatDistance, formatUtc } from './format.js';

function useNeoDetail(id) {
  const [state, setState] = useState({ id: null, detail: null, error: null });
  useEffect(() => {
    if (!id) return undefined;
    let cancelled = false;
    fetchNeo(id)
      .then(({ data }) => !cancelled && setState({ id, detail: data, error: null }))
      .catch((err) => !cancelled && setState({ id, detail: null, error: err.message }));
    return () => {
      cancelled = true;
    };
  }, [id]);
  return state.id === id ? state : { detail: null, error: null };
}

export default function DetailsCard() {
  const selectedId = useSimStore((s) => s.selectedId);
  const item = useSimStore((s) => s.approaches.find((a) => a.id === s.selectedId));
  const { select, jumpToApproach } = useSimStore.getState();
  const { detail, error } = useNeoDetail(selectedId);

  if (!item) return null;

  const { approach, orbit } = item;
  const now = Date.now();
  const upcoming = (detail?.approaches ?? []).filter((c) => c.epoch_ms >= now).slice(0, 3);

  return (
    <aside className="panel details" aria-labelledby="details-title">
      <button type="button" className="details__close" onClick={() => select(null)}>
        <span aria-hidden="true">×</span>
        <span className="sr-only">Close details</span>
      </button>
      <h2 id="details-title" className="details__name">
        {cleanName(item.name)}
      </h2>
      {item.hazardous && <p className="badge">Potentially hazardous asteroid</p>}

      <dl className="facts">
        <div>
          <dt>Closest approach</dt>
          <dd>{formatUtc(new Date(approach.epoch_ms))}</dd>
        </div>
        <div>
          <dt>Miss distance</dt>
          <dd>{formatDistance(approach.miss_distance_lunar, approach.miss_distance_km)}</dd>
        </div>
        <div>
          <dt>Speed relative to Earth</dt>
          <dd>{approach.velocity_kms.toFixed(2)} km/s</dd>
        </div>
        <div>
          <dt>Estimated diameter</dt>
          <dd>{formatDiameter(item.diameter_m_min, item.diameter_m_max)}</dd>
        </div>
      </dl>

      <button type="button" className="button" onClick={jumpToApproach}>
        Jump to closest approach
      </button>

      <h3>Orbit</h3>
      {orbit ? (
        <dl className="facts facts--grid">
          <div><dt>Semi-major axis</dt><dd>{orbit.a_au.toFixed(3)} AU</dd></div>
          <div><dt>Eccentricity</dt><dd>{orbit.e.toFixed(3)}</dd></div>
          <div><dt>Inclination</dt><dd>{orbit.i_deg.toFixed(2)}°</dd></div>
          <div><dt>Period</dt><dd>{(orbit.period_days / 365.25).toFixed(2)} yr</dd></div>
          <div><dt>Orbit class</dt><dd>{orbit.orbit_class ?? '—'}</dd></div>
          <div><dt>Perihelion</dt><dd>{(orbit.a_au * (1 - orbit.e)).toFixed(3)} AU</dd></div>
        </dl>
      ) : (
        <p className="muted">
          Orbit unavailable. NASA’s request limit was reached before this asteroid’s orbit
          could be fetched, so it isn’t drawn in the 3D view.
        </p>
      )}

      <h3>Next close approaches to Earth</h3>
      {error && <p className="muted">Couldn’t load the approach history. {error}</p>}
      {!error && !detail && <p className="muted">Loading…</p>}
      {detail && upcoming.length === 0 && <p className="muted">None predicted in NASA’s data.</p>}
      {upcoming.length > 0 && (
        <ul className="upcoming">
          {upcoming.map((c) => (
            <li key={c.epoch_ms}>
              <span>{formatUtc(new Date(c.epoch_ms))}</span>
              <span className="muted">{c.miss_distance_lunar.toFixed(1)} LD</span>
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}
