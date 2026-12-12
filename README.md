# NASA Asteroid Tracker & 3D Orbital Simulator

[![CI](https://github.com/DuffelOs/Nasa-Asteroid-Prediction/actions/workflows/ci.yml/badge.svg)](https://github.com/DuffelOs/Nasa-Asteroid-Prediction/actions/workflows/ci.yml)

A containerized full-stack app that tracks this week's near-Earth asteroids using NASA's
NeoWs API. Each asteroid moves along its real orbit in a 3D simulation of the inner
solar system.

- **Backend:** FastAPI. It fetches data from NASA, validates it and serves it, with a
  **Redis cache-aside** layer that keeps NASA calls within the API rate limit.
- **Frontend:** React, with Zustand for state and Three.js for rendering. It solves
  **Kepler's equation in the browser every frame**, drawing every asteroid marker in a
  single WebGL draw call.
- **Infrastructure:** Docker Compose (Redis, API, nginx) and GitHub Actions CI.

![Screenshot: this week's near-Earth asteroids, with the potentially hazardous asteroid 481457 (2006 XD2) selected at its closest approach](docs/screenshot.png)

<sub>Real NASA data for December 12–18, 2026, served from the Redis cache.</sub>

## Features

- **This week's close approaches:** every asteroid passing Earth in the next 7 days,
  with miss distance (in lunar distances and km), relative speed and estimated size.
  Each row plots its miss distance on a log scale against the Moon's distance.
  You can sort by date, distance or size, and filter to *potentially hazardous* asteroids.
- **3D orbital simulation:** the Sun, Mercury, Venus, Earth, Mars and every asteroid,
  each on its own orbit. You can play, pause and change the speed (1 day, 1 week or
  1 month per second), or drag through the week on a timeline that marks each
  closest approach.
- **Select an asteroid** in the list or in the scene. A reticle locks onto it, the camera
  flies in and follows it, and its orbit is highlighted, both in the scene and in a
  top-down diagram next to Earth's. **Jump to closest approach** moves the
  simulation clock to the moment it passes Earth.
- **Predicted future approaches:** NASA's predicted close approaches to Earth for the
  selected asteroid over the coming decades.
- **Visible caching:** the header shows whether the data came live from NASA or from
  Redis, and how many NASA requests are left this hour.

## Architecture

```mermaid
flowchart LR
    B["Browser<br/>React · Zustand · Three.js"] -->|"GET /api/..."| N["nginx<br/>(web container)"]
    N -->|"static files"| B
    N -->|"proxy /api"| A["FastAPI<br/>(api container)"]
    A <-->|"cache-aside"| R[("Redis")]
    A -->|"cache miss only"| NASA["NASA NeoWs<br/>api.nasa.gov"]
```

Each half of the app has one job:
- **The backend handles data.** It fetches from NASA, validates and caches the results,
  and serves each asteroid's orbital elements.
- **The browser handles physics and rendering.** It turns those six numbers into a position
  at any moment in time.

Because there's no network traffic inside the animation loop, the frame rate doesn't
depend on the API.

## Quick start

You'll need Docker with Compose v2.24 or later, and a free NASA API key from
[api.nasa.gov](https://api.nasa.gov). The shared `DEMO_KEY` works but allows only a
handful of requests per hour.

1. Clone the repo:

   ```bash
   git clone https://github.com/DuffelOs/Nasa-Asteroid-Prediction.git
   ```

2. Move into it:

   ```bash
   cd Nasa-Asteroid-Prediction
   ```

3. Create your `.env` file from the template. It's gitignored, so your key never gets
   committed.

   ```bash
   cp .env.example .env
   ```

4. Open `.env`, set `NASA_API_KEY` to your key, then start the stack:

   ```bash
   docker compose up --build
   ```

5. Open http://localhost:8080.

The first load of a week costs about 36 NASA requests: one feed call plus one orbit lookup
per asteroid. After that, everything comes from Redis.

### Local development without Docker

The commands below run from the repo root. In the first terminal, start Redis:

```bash
docker run --rm -p 6379:6379 redis:7-alpine
```

In the second terminal, start the API on http://localhost:8000:

```bash
cd backend && pip install -r requirements-dev.txt && REDIS_URL=redis://localhost:6379/0 uvicorn app.main:app --reload
```

In the third terminal, start the frontend on http://localhost:5173. Vite proxies `/api` to port 8000.

```bash
cd frontend && npm install && npm run dev
```

The API reads `NASA_API_KEY` from the environment, or from a `.env` file in the directory
where it's started.

## API

| Endpoint | Description |
|---|---|
| `GET /api/approaches?start_date=YYYY-MM-DD&days=1..7` | Close approaches to Earth in the window (default: today plus 6 days), each with orbital elements. Responses include `X-Cache: HIT` or `MISS`. |
| `GET /api/neos/{id}` | One asteroid: orbit, and every past and future close approach to Earth, plus `next_approach`. |
| `GET /api/health` | Redis status and NASA requests remaining this hour. |

Interactive docs are at http://localhost:8000/docs when the API port is exposed.

## How it works

### Redis cache-aside

[`backend/app/cache.py`](backend/app/cache.py) implements the classic pattern:

1. Look for the key in Redis. **Hit:** return it, with no NASA call.
2. **Miss:** call NASA, store the JSON with a TTL, and return it.

| Key | TTL | Why |
|---|---|---|
| `neows:feed:{start}:{end}` | 1 hour if the window includes today, 24 hours if it's in the past | New detections can still be added to current windows |
| `neows:neo:{id}` | 24 hours | Orbital elements change slowly |

NASA's feed endpoint doesn't include orbital elements, so each asteroid needs its own
`/neo/{id}` lookup. These run concurrently, with at most 5 at once (an `asyncio.Semaphore`),
and each goes through the cache.

#### Staying inside the rate limit

- **Tracking the quota:** the client records NASA's `X-RateLimit-Remaining` header. When it
  drops below a reserve, the API stops sending cache misses to NASA for 5 minutes instead of
  spending the last requests. The reserve is 20 requests, or 10% of the hourly limit for
  small keys.
- **Partial results instead of failure:** if the quota runs out halfway through a week,
  `/api/approaches` still returns 200. Asteroids without an orbit come back with
  `orbit: null`, and `orbits_missing` says how many. The UI lists them but doesn't draw
  them.
- **Redis outages:** if Redis is down, the API logs a warning and fetches straight from
  NASA. It degrades rather than failing.

#### Keeping the key secret

- The API key is read from the environment and sent in the `X-Api-Key` **header**, never in
  the URL, so it can't appear in access logs.
- NASA echoes request URLs, including `api_key=...`, in `links` fields. The backend strips
  every `links` field before anything is cached or returned. A test checks that no fixture
  contains a key.

### Kepler propagation

[`frontend/src/orbit/kepler.js`](frontend/src/orbit/kepler.js) turns NASA's six orbital
elements (a, e, i, Ω, ω, M at an epoch) into a position at any time:

1. Mean anomaly grows linearly: `M = M₀ + n·(t − epoch)`, where `n = 2π / period`.
2. Solve Kepler's equation `E − e·sin E = M` for the eccentric anomaly E, using Newton's method.
3. Find the position in the orbital plane: `x′ = a(cos E − e)`, `y′ = a·√(1−e²)·sin E`.
4. Rotate by ω, i and Ω into heliocentric ecliptic J2000 coordinates.

The planets use JPL's J2000 mean elements and go through the same function. Tests check
the solver against known results: perihelion at `a(1−e)`, aphelion at `a(1+e)`, periodicity,
convergence at `e = 0.97`, and Earth's distance and J2000 position.

### The render loop

- **Simulated time lives in a Zustand store** but is read with `getState()` inside
  `useFrame`, so advancing the clock never re-renders React components. The time bar reads
  it only 4 times a second.
- **All asteroid markers are one `InstancedMesh`:** one draw call, whatever the count.
  Each orbit ellipse is a separate line, built once.
- **Each frame, the positions are written into a preallocated `Float32Array`** so nothing
  is allocated per frame. Rotation coefficients are cached per orbit.
- **Each orbit's ellipse is computed once** and reused.

Propagating 500 asteroids with Kepler's equation takes about **0.08 ms per frame**. That's
measured by [`frame.test.js`](frontend/src/scene/frame.test.js), and it's a small fraction
of the 16.7 ms available per frame at 60fps. An FPS counter in the corner shows the live
frame rate.

## Testing and CI

| Suite | Command | What it covers |
|---|---|---|
| Backend (45 tests) | `cd backend && pytest` | Parsing real recorded NASA responses, cache hits and misses and TTLs, Redis-down fallback, rate-limit reserve and hold-back, error mapping (502, 503, 404, 422), key never sent in the URL or logged, and every route |
| Frontend (38 tests) | `cd frontend && npm test` | Kepler solver, planet positions, time conversions, store logic, formatting, frame cost, and keeping moving asteroids clickable |

Tests mock NASA with [respx](https://lundberg.github.io/respx/) and Redis with
[fakeredis](https://github.com/cunla/fakeredis-py), so CI needs no secrets. GitHub Actions
runs three jobs on every push and pull request:
1. ruff and pytest
2. ESLint, Vitest and the production build
3. `docker compose build`

## Limitations

- **Two-body approximation:** orbits ignore planetary perturbations, so positions drift
  from reality far from the elements' epoch. NASA's close-approach dates come from JPL's
  full models and are shown as given.
- **Visual scale:** planets and asteroids are drawn far larger than true scale so they're
  visible. Distances are to scale.
- **The NeoWs feed window is at most 7 days per request.**

## Tech stack

**Backend:** Python 3.12, FastAPI, httpx, Pydantic v2, redis-py, pytest, respx, fakeredis, ruff
**Frontend:** JavaScript, React 18, Three.js with React Three Fiber, Zustand, Vite, Vitest, ESLint
**Infrastructure:** Docker Compose, Redis 7, nginx, GitHub Actions
