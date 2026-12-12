import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SPEEDS, useSimStore, visibleApproaches } from './store.js';
import { epochMsToJd } from './orbit/time.js';

const orbit = {
  a_au: 1.2, e: 0.3, i_deg: 5, om_deg: 10, w_deg: 20, ma_deg: 30,
  epoch_jd: 2461000.5, period_days: 480, orbit_class: 'APO',
};

const item = (id, overrides = {}) => ({
  id,
  name: `(${id})`,
  hazardous: false,
  diameter_m_min: 10,
  diameter_m_max: 20,
  approach: {
    datetime_utc: '2026-12-12T00:00:00Z',
    epoch_ms: 1797033600000,
    miss_distance_km: 1e6,
    miss_distance_lunar: 2.6,
    velocity_kms: 10,
  },
  orbit,
  ...overrides,
});

const initial = useSimStore.getState();

beforeEach(() => useSimStore.setState(initial, true));
afterEach(() => vi.unstubAllGlobals());

describe('time controls', () => {
  it('tick advances simJd by speed*dt when playing', () => {
    useSimStore.setState({ simJd: 100, speed: 7, playing: true });
    useSimStore.getState().tick(0.5);
    expect(useSimStore.getState().simJd).toBe(103.5);
  });

  it('tick does nothing when paused', () => {
    useSimStore.setState({ simJd: 100, playing: false });
    useSimStore.getState().tick(1);
    expect(useSimStore.getState().simJd).toBe(100);
  });

  it('only allows the listed speeds', () => {
    expect(SPEEDS).toEqual([1, 7, 30]);
    useSimStore.getState().setSpeed(30);
    expect(useSimStore.getState().speed).toBe(30);
    useSimStore.getState().setSpeed(999);
    expect(useSimStore.getState().speed).toBe(30);
  });

  it('resetToToday returns to the current date', () => {
    useSimStore.setState({ simJd: 0 });
    useSimStore.getState().resetToToday();
    expect(useSimStore.getState().simJd).toBeCloseTo(Date.now() / 86_400_000 + 2440587.5, 2);
  });
});

describe('scrubTo', () => {
  it('moves the clock and pauses', () => {
    useSimStore.setState({ simJd: 100, playing: true });
    useSimStore.getState().scrubTo(2461000.25);
    expect(useSimStore.getState()).toMatchObject({ simJd: 2461000.25, playing: false });
  });

  it('ignores values that are not numbers', () => {
    useSimStore.setState({ simJd: 100, playing: true });
    useSimStore.getState().scrubTo(Number.NaN);
    expect(useSimStore.getState()).toMatchObject({ simJd: 100, playing: true });
  });
});

describe('selection', () => {
  it('jumpToApproach sets simJd from epoch_ms and pauses', () => {
    const a = item('1', { approach: { ...item('1').approach, epoch_ms: 1797604800000 } });
    useSimStore.setState({ approaches: [a], playing: true });
    useSimStore.getState().select('1');
    useSimStore.getState().jumpToApproach();
    const s = useSimStore.getState();
    expect(s.simJd).toBe(epochMsToJd(1797604800000));
    expect(s.playing).toBe(false);
  });

  it('jumpToApproach without a selection does nothing', () => {
    useSimStore.setState({ simJd: 5 });
    useSimStore.getState().jumpToApproach();
    expect(useSimStore.getState().simJd).toBe(5);
  });

  it('selecting asteroid without orbit keeps scene state valid', () => {
    useSimStore.setState({ approaches: [item('9', { orbit: null })] });
    useSimStore.getState().select('9');
    expect(() => useSimStore.getState().jumpToApproach()).not.toThrow();
    expect(useSimStore.getState().selectedId).toBe('9');
    useSimStore.getState().select(null);
    expect(useSimStore.getState().selectedId).toBeNull();
  });
});

describe('visibleApproaches', () => {
  const a = item('a', { hazardous: true, diameter_m_max: 50, approach: { ...item('a').approach, epoch_ms: 3, miss_distance_km: 9e6 } });
  const b = item('b', { hazardous: false, diameter_m_max: 900, approach: { ...item('b').approach, epoch_ms: 1, miss_distance_km: 5e6 } });
  const c = item('c', { hazardous: true, diameter_m_max: 300, approach: { ...item('c').approach, epoch_ms: 2, miss_distance_km: 1e6 } });

  it('sorts by date by default', () => {
    expect(visibleApproaches({ ...initial, approaches: [a, b, c] }).map((x) => x.id)).toEqual(['b', 'c', 'a']);
  });

  it('filters hazardous and sorts by distance', () => {
    const state = { ...initial, approaches: [a, b, c], hazardousOnly: true, sortBy: 'distance' };
    expect(visibleApproaches(state).map((x) => x.id)).toEqual(['c', 'a']);
  });

  it('sorts by size, largest first', () => {
    const state = { ...initial, approaches: [a, b, c], sortBy: 'size' };
    expect(visibleApproaches(state).map((x) => x.id)).toEqual(['b', 'c', 'a']);
  });

  it('returns the same array for the same inputs (stable for React)', () => {
    const state = { ...initial, approaches: [a, b, c] };
    expect(visibleApproaches(state)).toBe(visibleApproaches(state));
  });
});

describe('load', () => {
  it('stores items, cache status and missing-orbit count', async () => {
    const body = { start_date: '2026-12-12', end_date: '2026-12-18', count: 1, orbits_missing: 0, items: [item('1')] };
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(body), { status: 200, headers: { 'X-Cache': 'HIT' } }),
    );
    vi.stubGlobal('fetch', fetchMock);
    await useSimStore.getState().load({ startDate: '2026-12-12', days: 7 });
    const s = useSimStore.getState();
    expect(fetchMock.mock.calls[0][0]).toBe('/api/approaches?start_date=2026-12-12&days=7');
    expect(s.status).toBe('ready');
    expect(s.approaches).toHaveLength(1);
    expect(s.cache).toBe('HIT');
    expect(s.orbitsMissing).toBe(0);
  });

  it('sets error status on failure', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ detail: 'NASA API unavailable' }), { status: 502 }),
    ));
    await useSimStore.getState().load({});
    const s = useSimStore.getState();
    expect(s.status).toBe('error');
    expect(s.error).toBe('NASA API unavailable');
  });

  it('sets error status when the network is down', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await useSimStore.getState().load({});
    expect(useSimStore.getState().status).toBe('error');
  });
});
