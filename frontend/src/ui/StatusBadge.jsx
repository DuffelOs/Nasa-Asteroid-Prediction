import { useEffect, useState } from 'react';
import { fetchHealth } from '../api.js';
import { useSimStore } from '../store.js';

/** Makes the caching visible: was this data served from Redis, and how much NASA quota is left. */
export default function StatusBadge() {
  const status = useSimStore((s) => s.status);
  const cache = useSimStore((s) => s.cache);
  const orbitsMissing = useSimStore((s) => s.orbitsMissing);
  const [remaining, setRemaining] = useState(null);

  useEffect(() => {
    if (status !== 'ready') return;
    fetchHealth()
      .then(({ data }) => setRemaining(data.nasa_rate_limit_remaining))
      .catch(() => setRemaining(null));
  }, [status]);

  if (status !== 'ready') return null;
  return (
    <>
      <span className={cache === 'HIT' ? 'signal signal--cached' : 'signal'}>
        {cache === 'HIT' ? 'Served from Redis cache' : 'Fetched live from NASA'}
      </span>
      {remaining !== null && <span>{remaining} NASA requests left this hour</span>}
      {orbitsMissing > 0 && <span>{orbitsMissing} orbits not loaded yet</span>}
    </>
  );
}
