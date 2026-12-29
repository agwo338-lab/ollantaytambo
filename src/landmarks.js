// Floating place names over the sites of interest, to help the player find
// their way. Each label hangs a few metres over its site, fades in with
// distance (hidden when you stand in the place itself), hides when the
// ground or a wall stands between it and the eye, and gives way to labels of
// higher rank when two would overlap on screen. L toggles them.
//
// For the way between places, guides: on the horizon, at its true bearing,
// the nearest place in each direction and how far it is (GUIDES and the
// entries marked `guide`).
//
// Positions are WGS84, per site: for Ollantaytambo from
// research/ollantaytambo/2026-12-07-landmark-coordinates.md and the traced
// layers in data/sites/ollantaytambo/features/ (the main plaza is the model's
// plaza); for Machu Picchu each entry names its source.

import * as THREE from 'three';
import { castFirst } from './cast.js';
import { SITE, lonLatToScene } from './shared/config.js';

// Per site. rank: lower wins when labels overlap. near: closer than this (m)
// the label is hidden; lift: height over the ground (m). An entry with `about`
// stands on the map (M) too (as `map`, if it goes by another name there), and
// the map puts the player down at its `stand` [lat, lon, bearing], looking at
// the place where no bearing is given: open level ground near by, found by
// tools/review/stands.mjs or taken from the views of tools/review/views/.
export const LANDMARKS = {
  ollantaytambo: [
    { name: 'Inca town', lat: -13.2581, lon: -72.2633, rank: 0, near: 90, lift: 22 },
    { name: 'Temple of the Sun', lat: -13.25735, lon: -72.26715, rank: 0, near: 25, lift: 10 },
    { name: 'Main plaza', lat: -13.25731, lon: -72.26277, rank: 1, near: 35, lift: 8 },
    { name: 'Mañaraki plaza', lat: -13.25743, lon: -72.26555, rank: 1, near: 30, lift: 8 },
    { name: 'Pumatallis terraces', lat: -13.25616, lon: -72.26566, rank: 1, near: 40, lift: 14 },
    { name: 'Baño de la Ñusta', lat: -13.2569, lon: -72.26526, rank: 2, near: 12, lift: 5 },
    { name: 'Inkamisana', lat: -13.255895, lon: -72.264851, rank: 2, near: 20, lift: 6 },
    { name: 'Inkawatana', lat: -13.2553, lon: -72.26705, rank: 2, near: 20, lift: 6 },
    { name: 'Pinkuylluna storehouses', lat: -13.25625, lon: -72.26107, rank: 1, near: 30, lift: 10 },
    { name: 'Kachiqhata quarries', guide: true, lat: -13.26603, lon: -72.29355, rank: 1, near: 80, lift: 30,
      about: 'Where the great red blocks of Temple Hill were cut, across the river from the town.', stand: [-13.266421, -72.293817] },
    { name: 'Simapuqio', guide: true, lat: -13.262619, lon: -72.281435, rank: 1, near: 60, lift: 14,
      about: 'A hamlet of small round houses strung out along the Inca road to the quarries.', stand: [-13.262928, -72.281227] }, // the middle of the houses, after Hunter 2021 Figs. 3-8 to 3-10
    { name: 'Markaqocha', guide: true, lat: -13.222941, lon: -72.207464, rank: 1, near: 70, lift: 16,
      about: 'An old town of round houses on a ridge above the Patakancha, still lived in under the Inca.', stand: [-13.223407, -72.207246] }, // the ridge town (Hunter 2021 Fig. 2-4)
    { name: 'Pumamarka', guide: true, lat: -13.230895, lon: -72.228829, rank: 1, near: 60, lift: 16,
      about: 'A walled hill town above a wide sweep of terraces.', stand: [-13.23018, -72.228991] }, // the middle of the buildings OpenStreetMap maps
    // The villages between the valley and Cusco: the middle of the model's houses (tools/villages/valley.mjs).
    { name: 'Yucay', guide: true, lat: -13.316713, lon: -72.084119, rank: 1, near: 70, lift: 16,
      about: 'A village of the royal estate in the valley. Its place and houses are inferred.', stand: [-13.316584, -72.084526] },
    { name: 'Huayllabamba', guide: true, lat: -13.340799, lon: -72.066169, rank: 1, near: 70, lift: 16,
      about: 'A village of the royal estate, near the bridge of the road to Cusco. Its place and houses are inferred.', stand: [-13.340806, -72.066207, 96] },
    { name: 'Urquillos', guide: true, lat: -13.335447, lon: -72.047271, rank: 1, near: 70, lift: 16,
      about: 'A village of the royal estate, where the road climbs to Chinchero. Its place and houses are inferred.', stand: [-13.335624, -72.047659] },
    { name: 'Cheqoq', guide: true, lat: -13.345115, lon: -72.152193, rank: 1, near: 70, lift: 16,
      about: 'Farmers and potters beside the storehouses of an estate near Maras.', stand: [-13.34499, -72.151602] },
    { name: 'Machuqolqa', guide: true, lat: -13.366748, lon: -72.063411, rank: 1, near: 70, lift: 16,
      about: 'A small scattered village that became a place of storehouses.', stand: [-13.366398, -72.06255] },
    { name: 'Umasbamba', guide: true, lat: -13.424901, lon: -72.008201, rank: 1, near: 70, lift: 16,
      about: 'A community on the plateau, by the road from Chinchero to Cusco.' },
    { name: 'Raqaraqayniyoq', guide: true, lat: -13.528988, lon: -71.877486, rank: 1, near: 70, lift: 16,
      about: 'A planned farm village: rows of long houses stepping up the slope.', stand: [-13.52876, -71.87723] },
    { name: 'Chimaraqay', guide: true, lat: -13.534335, lon: -71.874381, rank: 1, near: 70, lift: 16,
      about: 'A small planned farm village near Raqaraqayniyoq.', stand: [-13.534265, -71.87527] },
    { name: 'Ankasmarka', guide: true, lat: -13.236063, lon: -71.904936, rank: 1, near: 70, lift: 16,
      about: 'An old hill village of round houses at about 4,000 m.', stand: [-13.235765, -71.905461] },
    { name: 'Qhapaqkancha', guide: true, lat: -13.407053, lon: -71.918979, rank: 1, near: 70, lift: 16,
      about: 'A high ridge village of round and half-round houses.', stand: [-13.406976, -71.91846] },
  ],
  // research/machu-picchu/2026-12-10-machu-picchu-sources.md §2.2: OpenStreetMap
  // nodes and ways, with Wikidata where it agrees (to 3–15 m). Names are the
  // modern ones.
  // Saqsaywaman: positions off its laser survey (data/sites/cusco/README.md).
  cusco: [
    { name: 'Zigzag walls', lat: -13.50835, lon: -71.98224, rank: 0, near: 60, lift: 14,
      map: 'Saqsaywaman', about: 'The hill of three zigzag walls of great stones above the city.', stand: [-13.508516, -71.983091] },
    { name: 'Muyuqmarka', lat: -13.50905, lon: -71.98283, rank: 1, near: 30, lift: 12 },
    { name: 'Suchuna', lat: -13.50707, lon: -71.98231, rank: 1, near: 60, lift: 14,
      about: 'The great smooth outcrop facing Saqsaywaman, with carved seats.', stand: [-13.50815, -71.982325, 7] },
    { name: 'Qocha', lat: -13.50600, lon: -71.98133, rank: 1, near: 50, lift: 10 },
    { name: 'Qolqampata', lat: -13.5132, lon: -71.9796, rank: 1, near: 50, lift: 14,
      about: 'A terrace of maize and a long niched wall at the head of the city.', stand: [-13.513488, -71.979894] },
    { name: 'Qorikancha', lat: -13.52025, lon: -71.97538, rank: 0, near: 45, lift: 14,
      about: 'The temple of the Sun, its walls banded with gold.', stand: [-13.52025, -71.975094] },
    { name: 'Haukaypata', lat: -13.51675, lon: -71.97875, rank: 0, near: 70, lift: 16,
      about: 'The great square of Cusco, laid with sand from the coast.', stand: [-13.517293, -71.97843, 318] },
    { name: 'Kusipata', lat: -13.51738, lon: -71.97982, rank: 1, near: 60, lift: 14 },
    { name: 'Sunturwasi', lat: -13.517154, lon: -71.978323, rank: 1, near: 40, lift: 27 },
    { name: 'Qasana', lat: -13.516078, lon: -71.979531, rank: 1, near: 50, lift: 20,
      about: 'The palace on the north-west side of the great square, with two round towers and the city\'s largest hall.', stand: [-13.51635, -71.97925, 318] },
    { name: 'Kiswarkancha', lat: -13.516385, lon: -71.978230, rank: 1, near: 50, lift: 18 },
    { name: 'Cora Cora', lat: -13.515644, lon: -71.979158, rank: 2, near: 50, lift: 14 },
    { name: 'Hatunrumiyoq', lat: -13.516100, lon: -71.976330, rank: 1, near: 40, lift: 12,
      about: 'A street along a wall of fitted green stones, one of them with twelve angles.', stand: [-13.516097, -71.976450, 76] },
    { name: 'Hatunkancha', lat: -13.51738, lon: -71.97680, rank: 1, near: 60, lift: 14 }, // the middle of the plan's block (plan/streets.json)
    { name: 'Kusikancha', lat: -13.51924, lon: -71.97601, rank: 1, near: 60, lift: 14 }, // the middle of the plan's block (plan/streets.json)
    { name: 'Amarukancha', lat: -13.51818, lon: -71.97765, rank: 1, near: 60, lift: 14 }, // the middle of the plan's block (plan/streets.json)
    { name: 'Intik\'ijllu (Loreto)', lat: -13.51808, lon: -71.97747, rank: 2, near: 60, lift: 10 },
    // The districts and villages round the city: the middles of their plans (data/regions/chinchero/villages/cusco-*.json).
    { name: 'Karmenka', lat: -13.513709, lon: -71.986181, rank: 1, near: 70, lift: 14,
      about: 'A district on the road to Chinchaysuyu, on the slope north-west of the city.', stand: [-13.51382, -71.986065] },
    { name: 'Wakapunku', lat: -13.514084, lon: -71.982988, rank: 2, near: 70, lift: 14 },
    { name: 'Killipata', lat: -13.517654, lon: -71.984012, rank: 2, near: 70, lift: 14 },
    { name: 'Pikchu', lat: -13.518516, lon: -71.986357, rank: 2, near: 70, lift: 14 },
    { name: 'Chakillchaka', lat: -13.521281, lon: -71.984654, rank: 1, near: 70, lift: 14,
      about: 'A district by the road to Kuntisuyu, near its bridge.', stand: [-13.521265, -71.984839] },
    { name: 'Qayaukachi', lat: -13.521958, lon: -71.980904, rank: 1, near: 70, lift: 14,
      about: 'The largest of the districts round the city.', stand: [-13.522051, -71.980517] },
    { name: 'Pumaqchupan', lat: -13.524545, lon: -71.971419, rank: 2, near: 70, lift: 14 },
    { name: 'Rimaqpampa', lat: -13.520451, lon: -71.972623, rank: 1, near: 70, lift: 14,
      about: 'A district at the head of the road to Qollasuyu.', stand: [-13.520344, -71.972649] },
    { name: 'Munaysenqa', lat: -13.51591, lon: -71.972782, rank: 2, near: 70, lift: 14 },
    { name: 'Toqokachi', lat: -13.514731, lon: -71.974793, rank: 1, near: 70, lift: 14,
      about: 'A district on the road to Antisuyu, where San Blas stands today.', stand: [-13.51475, -71.974819] },
    { name: 'Kantutpata', lat: -13.512556, lon: -71.977257, rank: 2, near: 70, lift: 14 },
    { name: 'Qotakalli', guide: true, lat: -13.543369, lon: -71.946526, rank: 1, near: 70, lift: 14,
      about: 'A planned village of workers, its houses in rows.', stand: [-13.543366, -71.946506] },
    { name: 'Qhataqasapatallaqta', guide: true, lat: -13.535604, lon: -71.989641, rank: 1, near: 70, lift: 14,
      about: 'A planned village with storehouses above the valley.', stand: [-13.535592, -71.989651] },
    { name: 'Wimpillay', guide: true, lat: -13.540333, lon: -71.952279, rank: 1, near: 70, lift: 14,
      about: 'A village on a low hill south-east of the city.', stand: [-13.540341, -71.952285] },
  ],
  'machu-picchu': [
    { name: 'Huayna Picchu', guide: true, lat: -13.15666, lon: -72.54599, rank: 0, near: 60, lift: 25 }, // OSM node 1696000048, WD Q845427
    { name: 'Main plaza', lat: -13.162872, lon: -72.545275, rank: 0, near: 40, lift: 10 }, // centre of the OSM lawn between the western and eastern groups (derived)
    { name: 'Temple of the Sun (Torreón)', lat: -13.164084, lon: -72.544746, rank: 0, near: 20, lift: 8 }, // OSM node 874540057, WD Q65491063
    { name: 'Intihuatana', lat: -13.163067, lon: -72.545680, rank: 1, near: 20, lift: 8 }, // OSM node 874540036, WD Q76737966
    { name: 'Sacred Plaza', lat: -13.163667, lon: -72.545328, rank: 1, near: 20, lift: 8 }, // OSM node 5852235125
    { name: 'Principal Temple', lat: -13.163557, lon: -72.545409, rank: 2, near: 12, lift: 6 }, // OSM node 4621573692, WD Q64906504
    { name: 'Temple of the Three Windows', lat: -13.163617, lon: -72.545258, rank: 2, near: 12, lift: 6 }, // OSM node 4621576989, WD Q65490599
    { name: 'Royal Residence', lat: -13.163861, lon: -72.544856, rank: 2, near: 15, lift: 6 }, // OSM node 4621571190
    { name: 'Temple of the Condor', lat: -13.163573, lon: -72.544532, rank: 1, near: 15, lift: 6 }, // OSM node 874540061, WD Q65490709
    { name: 'Group of the Mortars', lat: -13.163253, lon: -72.544675, rank: 2, near: 15, lift: 6 }, // OSM way 844865413
    { name: 'Three Doorways group', lat: -13.162681, lon: -72.544956, rank: 2, near: 15, lift: 6 }, // OSM way 844988184
    { name: 'Sacred Rock', lat: -13.161708, lon: -72.545839, rank: 1, near: 15, lift: 6 }, // OSM node 9726879350
    { name: 'Main gate', lat: -13.164764, lon: -72.545037, rank: 2, near: 12, lift: 5 }, // OSM node 874540069
    { name: 'Guardhouse', lat: -13.165258, lon: -72.544663, rank: 1, near: 15, lift: 6 }, // OSM way 1591393591
    { name: 'Agricultural terraces', lat: -13.165697, lon: -72.544482, rank: 1, near: 40, lift: 10 }, // OSM way 942151331 (derived centre)
    // The water (data/sites/machu-picchu/water.json).
    { name: 'Stair of the Fountains', lat: -13.163981, lon: -72.544610, rank: 1, near: 15, lift: 6 },
    { name: 'First fountain', lat: -13.164047, lon: -72.544826, rank: 2, near: 8, lift: 4 },
    { name: 'Dry Moat', lat: -13.164334, lon: -72.544518, rank: 2, near: 20, lift: 6 },
    { name: 'Spring of the canal', lat: -13.168548, lon: -72.540320, rank: 2, near: 15, lift: 6 },
    { name: 'Huchuy Picchu', lat: -13.16097, lon: -72.54671, rank: 2, near: 25, lift: 10 }, // OSM node 3675820727
    { name: 'Sun Gate (Intipunku)', guide: true, lat: -13.16964, lon: -72.53393, rank: 1, near: 30, lift: 10,
      about: 'The gate on the ridge where the Inca Trail first looks down on Machu Picchu.', stand: [-13.169625, -72.534097, 107] }, // OSM node 257715976
    { name: 'Inca bridge', guide: true, lat: -13.17078, lon: -72.54383, rank: 1, near: 25, lift: 8,
      about: 'A gap in a road built along the cliff, crossed by logs that could be drawn back.', stand: [-13.17064, -72.543922, 154] }, // OSM node 2283176602
    { name: 'Putucusi', lat: -13.15727, lon: -72.53476, rank: 2, near: 80, lift: 25 }, // OSM node 966961221
    // On the Inca Trail (tools/osm-roads.mjs, research/empire/2026-12-10-urubamba-inca-roads.md §4.1);
    // the last three stand on the corridor's terrain, beyond the tile.
    { name: 'Wiñay Wayna', guide: true, lat: -13.192952, lon: -72.536558, rank: 1, near: 40, lift: 14,
      about: 'Curved terraces, a long stair of baths and houses stepping down a spur.', stand: [-13.192355, -72.536641, 202] }, // OSM way 153870610 (centre)
    { name: 'Phuyupatamarka', guide: true, lat: -13.206222, lon: -72.531681, rank: 1, near: 40, lift: 14,
      about: 'Terraces wrapped round a steep spur, two plazas and a row of six baths.', stand: [-13.206674, -72.531517, 334] }, // OSM way 770646875 (centre)
    { name: 'Sayacmarca', guide: true, lat: -13.228066, lon: -72.516849, rank: 1, near: 40, lift: 14,
      about: 'Houses stepping down a narrow spur of rock, reached by a stair.', stand: [-13.228443, -72.516464] }, // the model's (OSM node 1112551949 lies 16 m west)
    { name: 'Conchamarca', lat: -13.226855, lon: -72.515697, rank: 2, near: 18, lift: 9 }, // the model's (OSM's point lies 14 m north-east)
    { name: 'Chachabamba', guide: true, lat: -13.186398, lon: -72.510323, rank: 1, near: 40, lift: 14,
      about: 'A shrine on a carved boulder by the river, with fourteen baths.', stand: [-13.186665, -72.510784, 91] }, // the survey's plan (Bastante et al. 2020, Fig. 2)
    { name: 'Choqesuysuy', guide: true, lat: -13.187796, lon: -72.530482, rank: 1, near: 60, lift: 18,
      about: 'Farm terraces on both sides of a stream above the river.', stand: [-13.187485, -72.529349, 254] }, // the survey's plan (Bastante et al. 2020), as the model places it
    { name: 'Runkurakay', guide: true, lat: -13.228401, lon: -72.501455, rank: 1, near: 30, lift: 12,
      about: 'A round building of five rooms about a court, on the way over the passes.', stand: [-13.228581, -72.501628, 25] }, // OSM way 474039357 (centre)
    { name: 'Abra Warmiwañusca', guide: true, lat: -13.2430205, lon: -72.4839996, rank: 1, near: 60, lift: 20,
      about: 'The highest pass of the Inca Trail, at about 4,200 m.' }, // OSM node 10278519440
    { name: 'Willkaraqay', guide: true, lat: -13.235390, lon: -72.423270, rank: 1, near: 50, lift: 16,
      about: 'A small site on the slope above Patallaqta.', stand: [-13.235177, -72.422348] }, // OSM way 157865855
    { name: 'Patallaqta', guide: true, lat: -13.231227, lon: -72.425032, rank: 1, near: 60, lift: 18,
      about: 'A large farm town where the Inca Trail leaves the valley.', stand: [-13.231138, -72.425438, 101] }, // OSM way 157865854 (centre)
  ],
};
// The sites themselves come before everything else in their direction; the
// summits (coordinates of tools/sky/peaks.py) fill the directions that hold
// no place of the model.
const GUIDES = {
  ollantaytambo: [
    { name: 'Ollantaytambo', lat: -13.2581, lon: -72.2633, site: true, near: 900 },
    { name: 'Chicón', lat: -13.2133, lon: -71.9889, near: 3000 },
    { name: 'Wakaywillka (Veronica)', lat: -13.1644, lon: -72.3278, near: 3000 },
  ],
  'machu-picchu': [
    { name: 'Machu Picchu', lat: -13.16333, lon: -72.54556, site: true, near: 900 },
    { name: 'Salkantay', lat: -13.334, lon: -72.544, near: 3000 },
    { name: 'Pumasillo', lat: -13.2456, lon: -72.8211, near: 3000 },
  ],
  cusco: [
    { name: 'Saqsaywaman', lat: -13.5089, lon: -71.9817, site: true, near: 700 },
    { name: 'Cusco', lat: -13.51675, lon: -71.9788, site: true, near: 700 },
    { name: 'Qorikancha', lat: -13.52025, lon: -71.97538, near: 250 },
    { name: 'Ausangate', lat: -13.7887, lon: -71.2309, near: 3000 },
    { name: 'Salkantay', lat: -13.334, lon: -72.544, near: 3000 },
  ],
};
const FAR = 3500; // labels fade out towards this distance (m)
const MEASURED = 400; // from this distance on a label says how far it is (m)
const APART = 20 * Math.PI / 180; // least bearing between two guides
const AIM = 90; // px from the crosshair within which a name is looked at

const km = (d) => `${d < 9950 ? (d / 1000).toFixed(1) : Math.round(d / 1000)} km`;

/**
 * siteIds: the sites whose labels to show (a region's members, or the site);
 * toScene(id, lon, lat): a site's point in the drawn frame.
 */
export function createLandmarks(container, groundAt, colliders, siteIds = [SITE.id],
  toScene = (id, lon, lat) => lonLatToScene(lon, lat)) {
  const items = siteIds.flatMap((id) => (LANDMARKS[id] ?? []).map((s) => ({ ...s, id }))).map((s) => {
    const { x, z } = toScene(s.id, s.lon, s.lat);
    const el = document.createElement('div');
    el.className = 'landmark';
    el.textContent = s.name;
    container.appendChild(el);
    return { ...s, el, text: s.name, pos: new THREE.Vector3(x, NaN, z), shown: false, width: 7 * s.name.length + 16 };
  });
  const guides = [
    ...siteIds.flatMap((id) => (GUIDES[id] ?? []).map((s) => ({ ...s, ...toScene(id, s.lon, s.lat) }))),
    ...items.filter((it) => it.guide).map((it) => ({ name: it.name, near: MEASURED, x: it.pos.x, z: it.pos.z, item: it })),
  ].map((s) => {
    const el = document.createElement('div');
    el.className = 'landmark guide';
    container.appendChild(el);
    return { ...s, el, text: '', shown: false, d: 0, bearing: 0 };
  });
  let chosen = [], chosenAt = -Infinity;
  const ray = new THREE.Raycaster();
  ray.firstHitOnly = true;
  const v = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const HIDE = new Set(); // labels behind the ground or a wall, rechecked round robin
  let next = 0;
  let enabled = true;
  let aimed = null, aimedAt = AIM; // the name looked at: { name, x, z }, and how far from the crosshair

  function write(it, text) {
    if (it.text === text) return;
    it.el.textContent = it.text = text;
    it.width = 7 * text.length + 16;
  }

  // The nearest place in each direction: the sites first, then by distance,
  // each unless a guide stands within APART of its bearing already.
  function choose(eye) {
    for (const g of guides) {
      g.d = Math.hypot(g.x - eye.x, g.z - eye.z);
      g.bearing = Math.atan2(g.x - eye.x, eye.z - g.z);
    }
    chosen = [];
    for (const g of [...guides].sort((a, b) => !!b.site - !!a.site || a.d - b.d)) {
      if (g.d < g.near) continue;
      if (chosen.every((c) => Math.abs(Math.atan2(Math.sin(c.bearing - g.bearing), Math.cos(c.bearing - g.bearing))) > APART)) chosen.push(g);
    }
  }

  // Guides stand on the horizon line, level with the eye, or at the edge of
  // the picture nearest to it when the player looks far up or down.
  function placeGuides(camera, width, height, taken) {
    const now = performance.now();
    if (now - chosenAt > 250) { chosenAt = now; choose(camera.position); }
    const f = height / 2 / Math.tan(camera.fov * Math.PI / 360);
    const pitch = Math.max(-1.2, Math.min(1.2, camera.rotation.x));
    const level = Math.max(70, Math.min(height - 60, height / 2 + f * Math.tan(pitch))) - 14;
    for (const g of guides) {
      const turn = g.bearing + camera.rotation.y; // yaw turns to the left, bearings to the right
      let ok = chosen.includes(g) && Math.cos(turn) > 0.1 && !g.item?.shown;
      if (!ok) { show(g, false); continue; }
      write(g, `${g.name} ${km(g.d)}`);
      const x = width / 2 + f * Math.tan(turn) / Math.cos(pitch);
      ok = x > g.width / 2 && x < width - g.width / 2;
      let y = level;
      for (let k = 0; ok && k < 3; k++, y -= 24) {
        const r = { x0: x - g.width / 2, x1: x + g.width / 2, y0: y - 26, y1: y };
        if (!taken.some((t) => r.x0 < t.x1 && r.x1 > t.x0 && r.y0 < t.y1 && r.y1 > t.y0)) { taken.push(r); break; }
        if (k === 2) ok = false;
      }
      show(g, ok, x, y, 0.9);
    }
  }

  function place(it) {
    const g = groundAt(it.pos.x, it.pos.z, 6000);
    if (g != null) it.pos.y = g + it.lift;
  }

  function occluded(it, eye) {
    dir.subVectors(it.pos, eye);
    const d = dir.length();
    ray.set(eye, dir.divideScalar(d));
    ray.far = d - 2;
    return castFirst(ray, colliders, true) !== null;
  }

  function show(it, on, x, y, opacity) {
    if (on) {
      it.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
      it.el.style.opacity = opacity.toFixed(2);
      const off = Math.hypot(x - innerWidth / 2, y - 12 - innerHeight / 2);
      if (off < aimedAt) { aimedAt = off; aimed = it; }
    } else if (it.shown) it.el.style.opacity = '0';
    it.shown = on;
  }

  return {
    /** The place whose name is nearest the crosshair, if one is looked at: { name, x, z }. */
    get aimed() { return enabled && aimed ? { name: aimed.name, x: aimed.x ?? aimed.pos.x, z: aimed.z ?? aimed.pos.z } : null; },
    /** A place by its name: { x, z }, or null (tools/review/glide.mjs). */
    find(name) { const it = guides.find((g) => g.name === name) ?? items.find((i) => i.name === name); return it ? { x: it.x ?? it.pos.x, z: it.z ?? it.pos.z } : null; },
    toggle() { enabled = !enabled; container.style.display = enabled ? '' : 'none'; return enabled; },
    update(camera, width, height) {
      if (!enabled) return;
      const eye = camera.position;
      // A few occlusion tests per frame, round robin; place labels lazily
      // once the ground they stand on has loaded.
      for (let k = 0; k < 3; k++) {
        const it = items[next++ % items.length];
        if (!it) break;
        if (Number.isNaN(it.pos.y)) place(it);
        else if (occluded(it, eye)) HIDE.add(it); else HIDE.delete(it);
      }
      const taken = [], before = aimed;
      aimed = null; aimedAt = AIM;
      for (const it of [...items].sort((a, b) => a.rank - b.rank)) {
        if (Number.isNaN(it.pos.y)) { show(it, false); continue; }
        const d = it.pos.distanceTo(eye);
        // In front of the eye, tested in view space: with a reversed depth
        // buffer the projected z of a point behind the camera is not > 1,
        // and such points would land mirrored on the screen.
        v.copy(it.pos).applyMatrix4(camera.matrixWorldInverse);
        const ahead = v.z < -camera.near;
        v.applyMatrix4(camera.projectionMatrix);
        const x = (v.x * 0.5 + 0.5) * width, y = (0.5 - v.y * 0.5) * height;
        let ok = ahead && d > it.near && d < FAR && !HIDE.has(it) && x > -50 && x < width + 50 && y > 0 && y < height;
        if (ok) {
          write(it, d > MEASURED ? `${it.name} ${km(d)}` : it.name);
          const r = { x0: x - it.width / 2, x1: x + it.width / 2, y0: y - 22, y1: y };
          ok = !taken.some((t) => r.x0 < t.x1 && r.x1 > t.x0 && r.y0 < t.y1 && r.y1 > t.y0);
          if (ok) taken.push(r);
        }
        // Fade in past `near`, out towards FAR.
        const a = Math.min(1, (d - it.near) / it.near) * Math.min(1, (FAR - d) / (FAR * 0.4));
        // (Its guide takes over before it has faded.)
        show(it, ok && !(it.guide && a < 0.25), x, y, 0.85 * Math.max(0, a));
      }
      placeGuides(camera, width, height, taken);
      if (aimed !== before) { before?.el.classList.remove('aimed'); aimed?.el.classList.add('aimed'); }
    },
  };
}
