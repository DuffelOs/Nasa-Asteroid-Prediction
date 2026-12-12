// Small wrapper around our FastAPI backend. In dev Vite proxies /api; in Docker nginx does.

async function getJson(path) {
  const response = await fetch(path);
  if (!response.ok) {
    let detail = `Request failed (HTTP ${response.status})`;
    try {
      detail = (await response.json()).detail ?? detail;
    } catch {
      // body wasn't JSON; keep the generic message
    }
    throw new Error(detail);
  }
  return { data: await response.json(), cache: response.headers.get('X-Cache') };
}

export function fetchApproaches({ startDate, days } = {}) {
  const params = new URLSearchParams();
  if (startDate) params.set('start_date', startDate);
  if (days) params.set('days', String(days));
  const query = params.toString();
  return getJson(`/api/approaches${query ? `?${query}` : ''}`);
}

export const fetchNeo = (id) => getJson(`/api/neos/${encodeURIComponent(id)}`);

export const fetchHealth = () => getJson('/api/health');
