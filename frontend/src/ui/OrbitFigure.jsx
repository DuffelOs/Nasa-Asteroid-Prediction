import { useMemo } from 'react';
import { aphelion, orbitOutline } from '../orbit/figure.js';
import { PLANETS } from '../orbit/planets.js';

const EARTH_PATH = orbitOutline(PLANETS.find((p) => p.name === 'Earth').orbit);

/** The asteroid's orbit against Earth's, seen from above the plane of the solar system. */
export default function OrbitFigure({ orbit, hazardous }) {
  const path = useMemo(() => orbitOutline(orbit), [orbit]);
  const reach = Math.max(aphelion(orbit), 1.05) * 1.08;
  const perihelion = orbit.a_au * (1 - orbit.e);

  return (
    <figure className="orbit-figure">
      <svg
        viewBox={`${-reach} ${-reach} ${reach * 2} ${reach * 2}`}
        role="img"
        aria-label={`Orbit seen from above: it ranges from ${perihelion.toFixed(2)} to ${aphelion(orbit).toFixed(2)} AU from the Sun. Earth's orbit is 1 AU.`}
      >
        <path className="orbit-figure__earth" d={EARTH_PATH} vectorEffect="non-scaling-stroke" />
        <path
          className={hazardous ? 'orbit-figure__path orbit-figure__path--hazardous' : 'orbit-figure__path'}
          d={path}
          vectorEffect="non-scaling-stroke"
        />
        <circle className="orbit-figure__sun" r={reach * 0.025} />
      </svg>
      <figcaption>
        Seen from above, with <span className="key key--earth">Earth’s orbit</span> for scale.
      </figcaption>
    </figure>
  );
}
