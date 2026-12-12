// Inner planets for context, from JPL's "Approximate Positions of the Planets",
// Table 1 (J2000 mean elements, valid 1800–2050), converted to the same orbit shape
// the backend uses for asteroids: M = L − ϖ, ω = ϖ − Ω, period from Kepler's third law.
const J2000 = 2451545.0;

function fromJpl({ a, e, I, L, varpi, Omega }) {
  return {
    a_au: a,
    e,
    i_deg: I,
    om_deg: Omega,
    w_deg: varpi - Omega,
    ma_deg: L - varpi,
    epoch_jd: J2000,
    period_days: 365.25 * a ** 1.5,
  };
}

export const PLANETS = [
  {
    name: 'Mercury',
    color: '#9a9590',
    radius: 0.09,
    orbit: fromJpl({ a: 0.38709927, e: 0.20563593, I: 7.00497902, L: 252.2503235, varpi: 77.45779628, Omega: 48.33076593 }),
  },
  {
    name: 'Venus',
    color: '#d8c49a',
    radius: 0.14,
    orbit: fromJpl({ a: 0.72333566, e: 0.00677672, I: 3.39467605, L: 181.9790995, varpi: 131.60246718, Omega: 76.67984255 }),
  },
  {
    name: 'Earth',
    color: '#5b9bd5',
    radius: 0.15,
    orbit: fromJpl({ a: 1.00000261, e: 0.01671123, I: -0.00001531, L: 100.46457166, varpi: 102.93768193, Omega: 0 }),
  },
  {
    name: 'Mars',
    color: '#c1603a',
    radius: 0.11,
    orbit: fromJpl({ a: 1.52371034, e: 0.0933941, I: 1.84969142, L: -4.55343205, varpi: -23.94362959, Omega: 49.55953891 }),
  },
];
