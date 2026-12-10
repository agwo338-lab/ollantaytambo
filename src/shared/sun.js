// Solar position and calendar helpers. Pure functions, shared by the bake
// (Node) and the browser.
//
// Solar coordinates use the low-precision algorithm from Meeus, "Astronomical
// Algorithms" (2nd ed.), ch. 25, good to about 0.01 deg. That is far below the
// resolution that matters for baked lighting, even five centuries back.

const DEG = Math.PI / 180;

const norm360 = (x) => ((x % 360) + 360) % 360;

/** Julian Day at 0h UT for a date in the Julian calendar. */
export function jdFromJulianCalendar(year, month, day) {
  if (month <= 2) { year -= 1; month += 12; }
  return Math.floor(365.25 * (year + 4716)) + Math.floor(30.6001 * (month + 1)) + day - 1524.5;
}

/** Julian Day at 0h UT for a date in the (proleptic) Gregorian calendar. */
export function jdFromGregorianCalendar(year, month, day) {
  if (month <= 2) { year -= 1; month += 12; }
  const a = Math.floor(year / 100);
  const b = 2 - a + Math.floor(a / 4);
  return Math.floor(365.25 * (year + 4716)) + Math.floor(30.6001 * (month + 1)) + day + b - 1524.5;
}

/** Calendar date {year, month, day (fractional)} for a JD. */
export function calendarFromJd(jd, calendar = 'julian') {
  const z = Math.floor(jd + 0.5);
  const f = jd + 0.5 - z;
  let a = z;
  if (calendar === 'gregorian') {
    const alpha = Math.floor((z - 1867216.25) / 36524.25);
    a = z + 1 + alpha - Math.floor(alpha / 4);
  }
  const b = a + 1524;
  const c = Math.floor((b - 122.1) / 365.25);
  const d = Math.floor(365.25 * c);
  const e = Math.floor((b - d) / 30.6001);
  const day = b - d - Math.floor(30.6001 * e) + f;
  const month = e < 14 ? e - 1 : e - 13;
  const year = month > 2 ? c - 4716 : c - 4715;
  return { year, month, day };
}

/** Apparent solar coordinates for a JD (TT; the UT/TT gap is irrelevant here). */
export function solarCoordinates(jd) {
  const T = (jd - 2451545.0) / 36525;
  const L0 = norm360(280.46646 + 36000.76983 * T + 0.0003032 * T * T);
  const M = norm360(357.52911 + 35999.05029 * T - 0.0001537 * T * T);
  const e = 0.016708634 - 0.000042037 * T - 0.0000001267 * T * T;
  const C =
    (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(M * DEG) +
    (0.019993 - 0.000101 * T) * Math.sin(2 * M * DEG) +
    0.000289 * Math.sin(3 * M * DEG);
  const omega = 125.04 - 1934.136 * T;
  const lambda = norm360(L0 + C - 0.00569 - 0.00478 * Math.sin(omega * DEG));
  const eps0 = 23 + 26 / 60 + 21.448 / 3600 - (46.815 * T + 0.00059 * T * T - 0.001813 * T ** 3) / 3600;
  const eps = eps0 + 0.00256 * Math.cos(omega * DEG);
  const declination = Math.asin(Math.sin(eps * DEG) * Math.sin(lambda * DEG)) / DEG;

  // Equation of time (Meeus 28.3), in minutes.
  const y = Math.tan((eps * DEG) / 2) ** 2;
  const E =
    y * Math.sin(2 * L0 * DEG) -
    2 * e * Math.sin(M * DEG) +
    4 * e * y * Math.sin(M * DEG) * Math.cos(2 * L0 * DEG) -
    0.5 * y * y * Math.sin(4 * L0 * DEG) -
    1.25 * e * e * Math.sin(2 * M * DEG);
  const equationOfTimeMinutes = (E / DEG) * 4;

  return { lambda, declination, equationOfTimeMinutes };
}

/** JD of the June solstice (apparent solar longitude = 90 deg) in a given year. */
export function juneSolsticeJd(year) {
  // Bracket with a date safely before and after, in the calendar's own JD.
  let lo = jdFromJulianCalendar(year, 5, 20) - (year > 1582 ? -10 : 0);
  let hi = lo + 50;
  const f = (jd) => {
    let d = solarCoordinates(jd).lambda - 90;
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    return d;
  };
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (f(mid) < 0) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

/**
 * Sun position for a calendar date and local apparent solar time at a place.
 * Apparent solar time fixes the hour angle directly, which is how a moment in
 * the 1500s is best specified: there were no clock time zones.
 *
 * @returns altitude/azimuth in degrees (azimuth from north, clockwise) and a
 *   unit direction toward the sun in the scene frame (x east, y up, z south).
 */
export function sunAtApparentSolarTime({ jd0, solarHours, lat, lon }) {
  // UT ~ apparent time - equation of time - longitude offset; only needed to
  // evaluate declination at the right instant.
  let jd = jd0 + solarHours / 24 - lon / 360;
  const { declination, equationOfTimeMinutes } = solarCoordinates(jd);
  jd -= equationOfTimeMinutes / 1440;
  const dec = solarCoordinates(jd).declination * DEG;

  const H = (solarHours - 12) * 15 * DEG;
  const phi = lat * DEG;
  const sinAlt = Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H);
  const alt = Math.asin(sinAlt);
  // Azimuth from north, clockwise.
  const az = Math.atan2(
    -Math.sin(H) * Math.cos(dec),
    Math.cos(phi) * Math.sin(dec) - Math.sin(phi) * Math.cos(dec) * Math.cos(H),
  );

  const east = Math.sin(az) * Math.cos(alt);
  const north = Math.cos(az) * Math.cos(alt);
  const up = Math.sin(alt);

  return {
    jdUT: jd,
    declination: dec / DEG,
    equationOfTimeMinutes,
    altitude: alt / DEG,
    azimuth: norm360(az / DEG),
    direction: [east, up, -north],
  };
}
