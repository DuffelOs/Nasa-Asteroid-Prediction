import { useEffect } from 'react';
import Scene from './scene/Scene.jsx';
import { useSimStore } from './store.js';
import ApproachList from './ui/ApproachList.jsx';
import DetailsCard from './ui/DetailsCard.jsx';
import Intro from './ui/Intro.jsx';
import Masthead from './ui/Masthead.jsx';
import TimeBar from './ui/TimeBar.jsx';

export default function App() {
  const status = useSimStore((s) => s.status);

  useEffect(() => {
    if (globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      useSimStore.getState().setPlaying(false);
    }
    useSimStore.getState().load({});
  }, []);

  return (
    <div className="app" data-status={status}>
      <Scene />
      <Masthead />
      <ApproachList />
      <DetailsCard />
      <TimeBar />
      <Intro />
    </div>
  );
}
