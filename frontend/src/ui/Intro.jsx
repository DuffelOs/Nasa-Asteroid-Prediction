import { useSimStore } from '../store.js';
import { usePresence } from './usePresence.js';

/**
 * The opening moment: a full-screen title card while this week's data loads.
 * When the data arrives (or fails) it wipes away to reveal the scene.
 */
export default function Intro() {
  const status = useSimStore((s) => s.status);
  const loading = status === 'idle' || status === 'loading';
  const { shown, closing, ref } = usePresence(loading ? true : null);

  if (!shown) return null;
  return (
    <div ref={ref} className="intro" data-closing={closing || undefined} aria-hidden={closing || undefined}>
      <p className="intro__title">Near-Earth asteroids</p>
      <p className="intro__status" role="status">
        Asking NASA which asteroids pass Earth this week
      </p>
      <span className="intro__progress" aria-hidden="true" />
    </div>
  );
}
