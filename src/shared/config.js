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
    // Bake regions, in scene metres: the 7.5 m terrain mesh (edges on the
    // terrain grid's lines) and where trees are placed (shrubs and cacti
    // only within the near region).
    near: { x0: -2010, x1: 2010, z0: -1500, z1: 1500, step: 7.5 },
    trees: { x0: -3500, x1: 3500, z0: -2500, z1: 2500 },
    // Side of the ground the minimap shows, in metres, centred on the origin.
    minimap: 1536,
  },
  'machu-picchu': {
    id: 'machu-picchu',
    name: 'Machu Picchu',
    // The site's point in Wikidata (Q676203), between the Sacred Plaza and
    // the Main Plaza on the saddle between Huayna Picchu and Machu Picchu
    // mountain.
    origin: { lat: -13.16333, lon: -72.54556 },
    // The Urubamba gorge loops round the ridge within 1.5 km; the skyline
    // from the plazas lies within about 8 km in every direction (from the
    // Copernicus tile, the horizon rises less than 2.3° beyond 8 km; log
    // 2026-12-10).
    extent: 16000,
    spacing: 30,
    article: 'machu-picchu',
    // The near mesh takes in the ridge from Huayna Picchu to the slopes of
    // Machu Picchu mountain, the Sun Gate and the river loop below.
    near: { x0: -1800, x1: 2100, z0: -1500, z1: 1800, step: 7.5 },
    trees: { x0: -1800, x1: 2100, z0: -1500, z1: 1800 },
    minimap: 2048,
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

/** WGS84 lat/lon to scene x/z (equirectangular about the origin; fine over a site's tile). */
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
