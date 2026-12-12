import { useEffect, useState } from 'react';
import { fetchNeo } from '../api.js';
import { useSimStore } from '../store.js';
import OrbitFigure from './OrbitFigure.jsx';
import { formatDiameter, formatUtc, rulerPosition, splitName } from './format.js';
import { usePresence } from './usePresence.js';

const km = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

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

const kmText = (kilometres) =>
  kilometres >= 1e6 ? `${(kilometres / 1e6).toFixed(2)} million km` : `${km.format(kilometres)} km`;

export default function DetailsCard() {
  const item = useSimStore((s) => s.approaches.find((a) => a.id === s.selectedId) ?? null);
  const { select, jumpToApproach } = useSimStore.getState();
  const { shown, closing, ref } = usePresence(item);
  const { detail, error } = useNeoDetail(shown?.id);

  if (!shown) return null;

  const { approach, orbit } = shown;
  const { number, title, alt } = splitName(shown.name);
  const now = Date.now();
  const upcoming = (detail?.approaches ?? []).filter((c) => c.epoch_ms >= now).slice(0, 3);
  const ld = approach.miss_distance_lunar;

  return (
    <aside
      ref={ref}
      className="details"
      data-closing={closing || undefined}
      inert={closing ? '' : undefined}
      aria-labelledby="details-title"
    >
      <button type="button" className="details__close" onClick={() => select(null)}>
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="M3 3l10 10M13 3L3 13" />
        </svg>
        <span className="sr-only">Close details</span>
      </button>

      <header key={shown.id} className="details__head">
        <p className="details__meta">
          {number && <span>Asteroid {number}</span>}
          {alt && <span>{alt}</span>}
          {shown.hazardous && <span className="hazard">Potentially hazardous</span>}
        </p>
        <h2 id="details-title" className="details__title">
          {title}
        </h2>
      </header>

      <dl className="readouts">
        <div className="readout readout--wide">
          <dt>Closest approach</dt>
          <dd>{formatUtc(new Date(approach.epoch_ms))}</dd>
        </div>
        <div className="readout readout--wide">
          <dt>Miss distance</dt>
          <dd>
            <span className="readout__big">{ld.toFixed(2)} LD</span> {kmText(approach.miss_distance_km)}
          </dd>
          <dd className="moon-ruler" style={{ '--at': rulerPosition(ld), '--moon': rulerPosition(1) }}>
            <span className="moon-ruler__mark" />
            <span className="moon-ruler__label">
              {ld < 1 ? 'Inside the Moon’s orbit' : `${ld.toFixed(1)}× the Moon’s distance`}
            </span>
          </dd>
        </div>
        <div className="readout">
          <dt>Speed relative to Earth</dt>
          <dd>{approach.velocity_kms.toFixed(2)} km/s</dd>
        </div>
        <div className="readout">
          <dt>Estimated size</dt>
          <dd>{formatDiameter(shown.diameter_m_min, shown.diameter_m_max)}</dd>
        </div>
      </dl>

      <button type="button" className="action" onClick={jumpToApproach}>
        Jump to closest approach
      </button>

      <section className="details__section" aria-labelledby="orbit-title">
        <h3 id="orbit-title">Orbit</h3>
        {orbit ? (
          <>
            <OrbitFigure orbit={orbit} hazardous={shown.hazardous} />
            <dl className="readouts readouts--compact">
              <div className="readout"><dt>Semi-major axis</dt><dd>{orbit.a_au.toFixed(3)} AU</dd></div>
              <div className="readout"><dt>Eccentricity</dt><dd>{orbit.e.toFixed(3)}</dd></div>
              <div className="readout"><dt>Inclination</dt><dd>{orbit.i_deg.toFixed(2)}°</dd></div>
              <div className="readout"><dt>Period</dt><dd>{(orbit.period_days / 365.25).toFixed(2)} yr</dd></div>
              <div className="readout"><dt>Orbit class</dt><dd>{orbit.orbit_class ?? '—'}</dd></div>
              <div className="readout"><dt>Perihelion</dt><dd>{(orbit.a_au * (1 - orbit.e)).toFixed(3)} AU</dd></div>
            </dl>
          </>
        ) : (
          <p className="details__note">
            Orbit data isn’t available yet, so this asteroid isn’t drawn in the 3D view. It’s
            requested again on the next refresh.
          </p>
        )}
      </section>

      <section className="details__section" aria-labelledby="upcoming-title">
        <h3 id="upcoming-title">Next close approaches to Earth</h3>
        {error && <p className="details__note">The approach history didn’t load: {error}</p>}
        {!error && !detail && <p className="details__note">Loading…</p>}
        {detail && upcoming.length === 0 && <p className="details__note">None predicted in NASA’s data.</p>}
        {upcoming.length > 0 && (
          <ul className="upcoming">
            {upcoming.map((c) => (
              <li key={c.epoch_ms}>
                <span>{formatUtc(new Date(c.epoch_ms))}</span>
                <span>{c.miss_distance_lunar.toFixed(1)} LD</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </aside>
  );
}
