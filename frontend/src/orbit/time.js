// Julian Date <-> JavaScript Date. JD 2451545.0 is 2000-01-01T12:00:00Z (the J2000 epoch).
const MS_PER_DAY = 86_400_000;
const UNIX_EPOCH_JD = 2440587.5;

export const dateToJd = (date) => date.getTime() / MS_PER_DAY + UNIX_EPOCH_JD;

export const jdToDate = (jd) => new Date(Math.round((jd - UNIX_EPOCH_JD) * MS_PER_DAY));

export const epochMsToJd = (ms) => ms / MS_PER_DAY + UNIX_EPOCH_JD;
