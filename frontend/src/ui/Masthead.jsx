import { useSimStore } from '../store.js';
import FpsMeter from './FpsMeter.jsx';
import StatusBadge from './StatusBadge.jsx';
import { cleanName, formatDay } from './format.js';

const day = (isoDate) => formatDay(new Date(`${isoDate}T00:00Z`));

function closestOf(approaches) {
  let best = null;
  for (const a of approaches) {
    if (!best || a.approach.miss_distance_km < best.approach.miss_distance_km) best = a;
  }
  return best;
}

/** One lunar distance (LD) is the Moon's distance from Earth, so LD reads as "times the Moon's distance". */
function closestSentence(a) {
  const ld = a.approach.miss_distance_lunar;
  const name = cleanName(a.name);
  const when = formatDay(new Date(a.approach.epoch_ms));
  if (ld < 1) {
    return `The closest, ${name}, passes inside the Moon’s orbit on ${when}, at ${ld.toFixed(2)} times the Moon’s distance.`;
  }
  return `The closest, ${name}, passes on ${when} at ${ld.toFixed(1)} times the Moon’s distance.`;
}

/** The headline is the week's live data, written as a sentence. */
export default function Masthead() {
  const status = useSimStore((s) => s.status);
  const approaches = useSimStore((s) => s.approaches);
  const range = useSimStore((s) => s.window);

  const ready = status === 'ready' && range;
  const count = approaches.length;
  const hazardous = approaches.filter((a) => a.hazardous).length;
  const closest = ready ? closestOf(approaches) : null;

  let headline = 'Near-Earth asteroids';
  if (ready && count > 0) {
    headline = `${count} ${count === 1 ? 'asteroid passes' : 'asteroids pass'} Earth between ${day(range.start)} and ${day(range.end)}`;
  } else if (ready) {
    headline = `No asteroids pass close to Earth between ${day(range.start)} and ${day(range.end)}`;
  } else if (status === 'error') {
    headline = 'This week’s asteroids couldn’t be loaded';
  }

  return (
    <header className="masthead">
      <h1 key={headline} className="headline">
        {headline}
      </h1>
      {closest && (
        <p className="standfirst">
          {closestSentence(closest)}
          {hazardous > 0 &&
            ` ${hazardous}\u00a0${hazardous === 1 ? 'is' : 'are'} classed as potentially hazardous.`}
        </p>
      )}
      <p className="dateline">
        <StatusBadge />
        <FpsMeter />
      </p>
    </header>
  );
}
