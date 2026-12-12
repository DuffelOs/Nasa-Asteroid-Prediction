import { useEffect } from 'react';
import Scene from './scene/Scene.jsx';
import { useSimStore } from './store.js';
import ApproachList from './ui/ApproachList.jsx';
import DetailsCard from './ui/DetailsCard.jsx';
import FpsMeter from './ui/FpsMeter.jsx';
import StatusBadge from './ui/StatusBadge.jsx';
import TimeBar from './ui/TimeBar.jsx';
import { formatDay } from './ui/format.js';

const formatRange = ({ start, end }) =>
  `${formatDay(new Date(`${start}T00:00Z`))} to ${formatDay(new Date(`${end}T00:00Z`))}`;

export default function App() {
  const range = useSimStore((s) => s.window);

  useEffect(() => {
    if (globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      useSimStore.getState().setPlaying(false);
    }
    useSimStore.getState().load({});
  }, []);

  return (
    <div className="app">
      <Scene />
      <header className="masthead">
        <h1>Near-Earth asteroids</h1>
        <p className="muted">
          {range ? `Passing Earth ${formatRange(range)}` : 'Live data from NASA'}
        </p>
        <StatusBadge />
      </header>
      <ApproachList />
      <DetailsCard />
      <TimeBar />
      <FpsMeter />
    </div>
  );
}
