// Scene-wide constants, shared by the bake and the browser.

// Sites: each is its own scene, with its own local frame, terrain, parts,
// data (data/sites/<id>/) and bake (baked/<id>/). The active site is the
// one the page asks for (?site=<id>) or the bake was started for
// (BAKE_SITE=<id>, see tools/bake-sites.mjs), else the first.
export const SITES = {
  ollantaytambo: {
    id: 'ollantaytambo',
    name: 'Ollantaytambo',
    // The bedrock of its slopes (src/shared/params/terrain.js, cover):
    // slates, schists and quartzites of the Ollantaytambo Formation.
    rock: 'metasediment',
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
    rock: 'granite', // the Machu Picchu batholith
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
    // Terrain v2 (tools/bake/terrain2/, src/terrain2/):
    // the ground as height and light images over the whole tile, drawn by a
    // clipmap on the GPU. `detail`: the box with 4 m images, gullies traced
    // as finely as the near mesh's and the Inca roads built in full (the
    // near region and the trail south to Wiñay Wayna; on a 32 m grid).
    terrain2: { detail: { x0: -1824, x1: 2400, z0: -1504, z1: 3744 } },
  },
  cusco: {
    id: 'cusco',
    name: 'Cusco',
    // Limestones of the Yuncaypata group and the soils of the old lake floor.
    rock: 'limestone',
    // Haukaypata, the main plaza (Plaza de Armas; OpenStreetMap), so that the
    // city can grow round it. The first area built is Saqsaywaman, the hill
    // 0.7 to 1.2 km north-west of it (data/sites/cusco/README.md).
    origin: { lat: -13.51675, lon: -71.9788 },
    extent: 16000,
    spacing: 30,
    article: 'saqsaywaman',
    // Saqsaywaman, Suchuna and the slopes down to the city's core.
    near: { x0: -1500, x1: 1200, z0: -1800, z1: 1200, step: 7.5 },
    trees: { x0: -1500, x1: 1200, z0: -1800, z1: 1200 },
    minimap: 3072,
  },
};
export const SITE_IDS = Object.keys(SITES);

// Regions: sites close enough to travel between without a reload. A region
// has its own frame (the same projection about its origin), in which each
// member's scene stands at its origin's offset (siteFrame), and a corridor
// terrain of its own (data/regions/<id>/, tools/bake/corridor.mjs, baked to
// baked/<id>/): the ground round and between the members' tiles, with holes
// where they lie. Regions in one frame are drawn as one land. The viewer
// loads what is near the camera and shows the rest by its far shapes
// (src/world.js).
export const REGIONS = {
  urubamba: {
    id: 'urubamba',
    name: 'Urubamba valley',
    // Ollantaytambo's origin, so its scene keeps its own coordinates.
    origin: SITES.ollantaytambo.origin,
    members: ['ollantaytambo', 'machu-picchu'],
    // The corridor terrain: the box holding the members' tiles, widened by
    // `margin` m (the skyline beyond the tiles' edges; Salkantay's summit,
    // 10.8 km south of Machu Picchu's tile, falls 720 m inside the box's
    // south edge), on a grid of `spacing` m.
    margin: 4000,
    spacing: 45,
    article: 'terrain-model',
  },
  // From there up the Vilcanota to Pisac and over the plateau of Chinchero
  // to Cusco. In the same frame, so that the viewer draws both as one land
  // (joinedRegions): its west edge lies on the east edge of the valley's
  // box, on the same grid, and the two share the vertices there.
  chinchero: {
    id: 'chinchero',
    name: 'Chinchero and the upper valley',
    origin: SITES.ollantaytambo.origin,
    members: ['cusco'],
    // The box itself, m: 9,045 is the valley's x1 (regionBox).
    box: { x0: 9045, x1: 48015, z0: -6750, z1: 40590 },
    spacing: 45,
    article: 'terrain-model',
    // The region whose class medians its land cover is read against, whose river its own runs into.
    beside: 'urubamba',
  },
};
export const REGION_IDS = Object.keys(REGIONS);

/** The region a site belongs to, or null. */
export const regionOf = (id) => Object.values(REGIONS).find((r) => r.members.includes(id)) ?? null;
/** The regions drawn as one land with `region`, itself among them: those that share its frame. */
export const joinedRegions = (region) => Object.values(REGIONS).filter((r) => r.origin === region.origin);
/** Every site of the land a region is part of. */
export const joinedMembers = (region) => joinedRegions(region).flatMap((r) => r.members);

function activeSite() {
  const asked = typeof location !== 'undefined'
    ? new URLSearchParams(location.search).get('site')
    : typeof process !== 'undefined' ? process.env.BAKE_SITE : null;
  // The bake is also run for a region's corridor (BAKE_SITE=<region>).
  if (typeof location === 'undefined' && REGIONS[asked]) return REGIONS[asked];
  if (asked && !SITES[asked]) {
    if (typeof location === 'undefined') throw new Error(`Unknown site ${asked}; known: ${[...SITE_IDS, ...REGION_IDS].join(', ')}`);
    console.warn(`Unknown site ${asked}; showing ${SITE_IDS[0]}`);
  }
  return SITES[asked] ?? SITES[SITE_IDS[0]];
}
/** The site the page shows or the bake was started for (in the bake, possibly a region). */
export const SITE = activeSite();
/**
 * The terrain a site with both shows, and `npm run bake` and CI make: 'v1' (a
 * mesh) or 'v2' (images and a placed forest). This line is the switch.
 */
export const TERRAIN_DEFAULT = 'v2';
/**
 * Terrain v2: the browser shows it where a site has it and it is the default
 * or the URL asks for it (?terrain=v2, ?terrain=v1); the bake makes it as a
 * separate target of the site (BAKE_TERRAIN=v2), written to baked/<site>-t2/
 * beside the site's own bake, which keeps the per-vertex terrain.
 */
export const TERRAIN_V2 = typeof location !== 'undefined'
  ? (new URLSearchParams(location.search).get('terrain') ?? TERRAIN_DEFAULT) === 'v2'
  : typeof process !== 'undefined' && process.env.BAKE_TERRAIN === 'v2';
/** The folder of a site's bake under baked/: its id, with `-t2` for its terrain v2 target. */
export const bakeDir = (id, v2 = false) => (v2 && SITES[id]?.terrain2 ? `${id}-t2` : id);
/** Whether the published bake of a site (or region) is its terrain v2 target. */
export const bakesV2 = (id) => TERRAIN_DEFAULT === 'v2' && !!SITES[id]?.terrain2;
/** True when the bake runs for a region's corridor rather than a site. */
export const IS_REGION = !!REGIONS[SITE.id];
/** The active site's (or region's) data folder (bake inputs). */
export const SITE_DATA = IS_REGION ? `data/regions/${SITE.id}` : `data/sites/${SITE.id}`;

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

/** WGS84 lat/lon to x/z in the frame about `origin` (equirectangular; fine over a region). */
export function lonLatToFrame(origin, lon, lat) {
  return { x: (lon - origin.lon) * mPerDegLon(origin.lat), z: -(lat - origin.lat) * M_PER_DEG_LAT };
}

/** x/z in the frame about `origin` to WGS84 lat/lon. */
export function frameToLonLat(origin, x, z) {
  return { lon: origin.lon + x / mPerDegLon(origin.lat), lat: origin.lat - z / M_PER_DEG_LAT };
}

/** WGS84 lat/lon to scene x/z (equirectangular about the origin; fine over a site's tile). */
export const lonLatToScene = (lon, lat) => lonLatToFrame(SITE.origin, lon, lat);

/** Scene x/z to WGS84 lat/lon. */
export const sceneToLonLat = (x, z) => frameToLonLat(SITE.origin, x, z);

/**
 * Where a site's scene stands in its region's frame: region x = x + scaleX ·
 * site x, region z = z + site z. Both frames are the same projection about
 * their own origins, so they differ by this offset and a stretch of x by the
 * ratio of the metres per degree of longitude at the two origins' latitudes
 * (1.0004 between Ollantaytambo and Machu Picchu).
 */
export function siteFrame(id, region = regionOf(id)) {
  const site = SITES[id];
  if (!region) return { x: 0, z: 0, scaleX: 1 };
  const { x, z } = lonLatToFrame(region.origin, site.origin.lon, site.origin.lat);
  return { x, z, scaleX: mPerDegLon(region.origin.lat) / mPerDegLon(site.origin.lat) };
}

/** Half the side of a site's terrain tile as tools/fetch-dem.mjs lays out its grid, m. */
export function tileHalf(site) {
  const n = 2 * Math.round(site.extent / site.spacing / 2) + 1;
  return (site.spacing * (n - 1)) / 2;
}

/** A member's terrain tile in its region's frame: { x0, x1, z0, z1 }. */
export function memberTile(id, region = regionOf(id)) {
  const f = siteFrame(id, region), h = tileHalf(SITES[id]);
  return { x0: f.x - h * f.scaleX, x1: f.x + h * f.scaleX, z0: f.z - h, z1: f.z + h };
}

/** A region's corridor box: its members' tiles widened by its margin, snapped outwards to its grid; or the box it names. */
export function regionBox(region) {
  if (region.box) return region.box;
  const tiles = region.members.map((id) => memberTile(id, region));
  const s = region.spacing, m = region.margin;
  return {
    x0: Math.floor((Math.min(...tiles.map((t) => t.x0)) - m) / s) * s,
    x1: Math.ceil((Math.max(...tiles.map((t) => t.x1)) + m) / s) * s,
    z0: Math.floor((Math.min(...tiles.map((t) => t.z0)) - m) / s) * s,
    z1: Math.ceil((Math.max(...tiles.map((t) => t.z1)) + m) / s) * s,
  };
}
