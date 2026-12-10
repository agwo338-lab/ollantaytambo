// Scene-wide constants, shared by the bake and the browser.

// Sites: each is its own scene, with its own local frame, terrain, parts,
// data (data/sites/<id>/) and bake (baked/<id>/). The active site is the
// one the page asks for (?site=<id>) or the bake was started for
// (BAKE_SITE=<id>, see tools/bake-sites.mjs), else the first.
export const SITES = {
  ollantaytambo: {
    id: 'ollantaytambo',
    name: 'Ollantaytambo',
    // Scene origin: the town centre (Wikipedia/Wikidata). The scene frame is
    // local and metric: x east, y metres above sea level (EGM2008), z south.
    origin: { lat: -13.2581, lon: -72.2633 },
    // Side of the square terrain tile, in metres.
    extent: 10000,
    // Terrain grid spacing, in metres (source DEM is ~30 m).
    spacing: 30,
    // The article the side panel (Q) falls back to.
    article: 'inca-town-of-ollantaytambo',
  },
};
export const SITE_IDS = Object.keys(SITES);

function activeSite() {
  const asked = typeof location !== 'undefined'
    ? new URLSearchParams(location.search).get('site')
    : typeof process !== 'undefined' ? process.env.BAKE_SITE : null;
  if (asked && !SITES[asked]) {
    if (typeof location === 'undefined') throw new Error(`Unknown site ${asked}; known: ${SITE_IDS.join(', ')}`);
    console.warn(`Unknown site ${asked}; showing ${SITE_IDS[0]}`);
  }
  return SITES[asked] ?? SITES[SITE_IDS[0]];
}
export const SITE = activeSite();
/** The active site's data folder (bake inputs). */
export const SITE_DATA = `data/sites/${SITE.id}`;

// The moments the bake lights, each written to baked/<site>/<id>/; the viewer opens
// the first unless the URL asks for another (?moment=<id>). One for now: the
// project date, 20 May 1520, in the maize harvest (Guaman Poma's May, Hatun
// Cuzqui), under Huayna Capac and before the epidemic and the civil war
// (research/empire/2026-12-10-empire-height-date.md and the log of 2026-12-10).
// It predates the Gregorian reform, so dates are Julian, as contemporary
// Spanish sources would give them (30 May, proleptic Gregorian).
export const MOMENTS = [{
  id: '1520-05-20T0900',
  calendar: 'julian',
  year: 1520,
  month: 5,
  day: 20,
  // Local apparent solar time, in hours. 9.0 puts the sun about 34 deg up in
  // the north-east (azimuth ~52 deg) at Ollantaytambo.
  solarHours: 9.0,
}];
// The reference moment, for the few inputs that are not relit per moment
// (where crown shadows darken the coarse terrain's albedo).
export const MOMENT = MOMENTS[0];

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
