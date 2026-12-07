// Scene-wide constants, shared by the bake and the browser.

export const SITE = {
  name: 'Ollantaytambo',
  // Scene origin: the town centre (Wikipedia/Wikidata). The scene frame is
  // local and metric: x east, y metres above sea level (EGM2008), z south.
  origin: { lat: -13.2581, lon: -72.2633 },
  // Side of the square terrain tile, in metres.
  extent: 10000,
  // Terrain grid spacing, in metres (source DEM is ~30 m).
  spacing: 30,
};

// The moment the model shows. 1536 predates the Gregorian reform, so the date
// is given in the Julian calendar, as contemporary Spanish sources would.
// The June solstice of 1536 fell at about 23h UT on 11 June (Julian), which is
// late afternoon of 11 June local time (21 June, proleptic Gregorian).
export const MOMENT = {
  calendar: 'julian',
  year: 1536,
  month: 6,
  day: 11,
  // Local apparent solar time, in hours. 9.0 puts the sun about 33 deg up in
  // the north-east (azimuth ~50 deg).
  solarHours: 9.0,
};

const M_PER_DEG_LAT = 110574;
const mPerDegLon = (lat) => 111320 * Math.cos((lat * Math.PI) / 180);

/** WGS84 lat/lon to scene x/z (equirectangular about the origin; fine over 10 km). */
export function lonLatToScene(lon, lat) {
  return {
    x: (lon - SITE.origin.lon) * mPerDegLon(SITE.origin.lat),
    z: -(lat - SITE.origin.lat) * M_PER_DEG_LAT,
  };
}

/** Scene x/z to WGS84 lat/lon. */
export function sceneToLonLat(x, z) {
  return {
    lon: SITE.origin.lon + x / mPerDegLon(SITE.origin.lat),
    lat: SITE.origin.lat - z / M_PER_DEG_LAT,
  };
}
