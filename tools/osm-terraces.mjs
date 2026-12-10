// Converts the OpenStreetMap extract of Machu Picchu's llaqta
// (data/sites/machu-picchu/osm/llaqta.json) into feature layers
// (data/sites/machu-picchu/features/, schema src/shared/features/schema.js):
//
// - llaqta-terraces.geojson: every barrier=retaining_wall inside the site's
//   outline as a `terrace` (its line with the terrace on the left), and every
//   highway=steps as a `path` with surface `steps`;
// - llaqta-buildings.geojson: the building=ruins outlines as `claim`s, kept
//   for the buildings of a later stage.
//
// OpenStreetMap draws a retaining wall with its lower side on the right of the
// way (wiki, Tag:barrier=retaining_wall, read 2026-12-10), which is the
// schema's convention. Each wall is checked against the fall line of the
// elevation model across it; where the surface model falls clearly to the
// left the way is reversed; where it is too flat to tell, the flight of
// parallel walls the wall belongs to decides, and where that too is flat, the
// drawn direction stands (research ledger MP24). Every
// reversal is listed in the layer's notes and on the console.
//
//   BAKE_SITE=machu-picchu node tools/osm-terraces.mjs
// OSM data © OpenStreetMap contributors, ODbL 1.0.

import { readFileSync, writeFileSync } from 'node:fs';
import { lonLatToScene, SITE, SITE_DATA } from '../src/shared/config.js';
import { HeightField } from '../src/shared/heightfield.js';

if (SITE.id !== 'machu-picchu') throw new Error('osm-terraces: written for machu-picchu (BAKE_SITE=machu-picchu)');
const SITE_WAY = 157376572; // "Ciudadela de Machu Picchu", the archaeological site's outline
const BUFFER = 12; // m: walls this far outside the outline still count (the outline follows the outer walls)
// Least slope of the surface model across a wall (rise per metre) that decides its direction.
const DECIDE = 0.06;

const osm = JSON.parse(readFileSync(`${SITE_DATA}/osm/llaqta.json`, 'utf8'));
const meta = JSON.parse(readFileSync(`${SITE_DATA}/terrain/heightmap.json`, 'utf8'));
const buf = readFileSync(`${SITE_DATA}/terrain/heightmap.f32`);
const hf = new HeightField(new Float32Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length)), meta);
// Bilinear, smoother than the triangles for a gradient.
const dem = (x, z) => {
  const fx = (x - meta.originX) / meta.spacing, fz = (z - meta.originZ) / meta.spacing;
  const c = Math.floor(fx), r = Math.floor(fz), u = fx - c, v = fz - r;
  return (hf.at(c, r) * (1 - u) + hf.at(c + 1, r) * u) * (1 - v) + (hf.at(c, r + 1) * (1 - u) + hf.at(c + 1, r + 1) * u) * v;
};

const scene = ([lat, lon]) => lonLatToScene(lon, lat);
const outline = osm.ways.find((w) => w.id === SITE_WAY).coords.map(scene);
const inRing = (ring, x, z) => {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j];
    if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
};
const ringDistance = (ring, x, z) => {
  let best = Infinity;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[j], b = ring[i], ex = b.x - a.x, ez = b.z - a.z, l2 = ex * ex + ez * ez || 1;
    const t = Math.min(1, Math.max(0, ((x - a.x) * ex + (z - a.z) * ez) / l2));
    best = Math.min(best, Math.hypot(x - a.x - ex * t, z - a.z - ez * t));
  }
  return best;
};
const inSite = (p) => inRing(outline, p.x, p.z) || ringDistance(outline, p.x, p.z) < BUFFER;

// The sectors of the PIAISHM plans (Bastante et al., Tomo I plates; Wright
// and Valencia, Tomo I pp. 335–336, Figs. 1–2): zone I, agricultural (the
// flights south of the main gate and the dry moat, up to the Guardhouse);
// zone II, urban (the ridge top between the west cliff and the eastern
// groups, with the west-flank terraces); zone III, the Andenes Orientales
// (the flights on the east flank below the eastern groups). Zones I and III
// are agricultural. The plans are rasters and give no coordinates, so the
// urban zone's edge is drawn on the OpenStreetMap plan in the scene frame
// (x east, z south): the outer edge of the eastern groups' buildings, round
// the Condor group, then down the dry moat and the great stair to the main
// gate and west along the urban wall to the cliff (ledger MP34).
const URBAN = [
  { x: -250, z: -400 }, { x: 97, z: -400 }, { x: 97, z: -86 }, { x: 120, z: -75 }, { x: 128, z: -62 },
  { x: 128, z: -26 }, { x: 122, z: -20 }, { x: 122, z: 25 }, { x: 175, z: 38 }, { x: 180, z: 72 },
  { x: 118, z: 75 }, { x: 122, z: 110 }, { x: 55, z: 165 }, { x: -250, z: 165 },
];
const zoneOf = (p) => (inRing(URBAN, p.x, p.z) ? 'II' : p.x > 97 && p.z < 75 ? 'III' : 'I');
const ZONE_NOTE = {
  I: 'Zone I, the agricultural sector south of the main gate and the dry moat',
  II: 'Zone II, the urban sector',
  III: 'Zone III, the Andenes Orientales: the agricultural flights on the east flank',
};

// --- Retaining walls ---------------------------------------------------------
const walls = osm.ways.filter((w) => w.tags?.barrier === 'retaining_wall').map((w) => {
  const pts = w.coords.map(scene);
  let len = 0;
  for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
  const mid = pts[Math.floor(pts.length / 2)];
  return { w, pts, len, mid, inside: pts.filter(inSite).length / pts.length };
});
const used = walls.filter((o) => o.inside >= 0.5 && o.len >= 1);
const left = walls.filter((o) => !used.includes(o));

// Slope of the surface model towards the left of each wall, averaged along it
// (rise per metre; positive: the left is higher, as OSM draws it).
for (const o of used) {
  let s = 0, n = 0;
  for (let i = 1; i < o.pts.length; i++) {
    const a = o.pts[i - 1], b = o.pts[i], L = Math.hypot(b.x - a.x, b.z - a.z);
    if (L < 1e-6) continue;
    const nx = (b.z - a.z) / L, nz = -(b.x - a.x) / L; // left of travel (x east, z south)
    for (let t = 0.5; t < L; t += 1) {
      const x = a.x + ((b.x - a.x) * t) / L, z = a.z + ((b.z - a.z) * t) / L;
      s += (dem(x + nx * 8, z + nz * 8) - dem(x - nx * 8, z - nz * 8)) / 16; n++;
    }
  }
  o.slope = n ? s / n : 0;
  o.decided = Math.abs(o.slope) >= DECIDE ? (o.slope > 0 ? 'osm' : 'dem') : null;
}
// Where the model is too flat across a single wall, the flight it belongs
// to decides: walls that run parallel within FLIGHT m of each other (closer
// than any plaza or platform is wide) must face the same way, so their
// evidence is summed, each wall's slope weighted by its length and turned to
// the flight's sense. Where the flight too is flatter than FLIGHT_DECIDE, the
// drawn direction stands. (A vote across wider gaps was tried and rejected:
// across the Main Plaza parallel walls face opposite ways.)
const FLIGHT = 3.5, FLIGHT_DECIDE = 0.03;
const dirAt = (o, i) => { const a = o.pts[i], b = o.pts[i + 1], L = Math.hypot(b.x - a.x, b.z - a.z) || 1; return { x: (b.x - a.x) / L, z: (b.z - a.z) / L }; };
const nearest = (o, x, z) => {
  let best = { d: Infinity, i: 0 };
  for (let i = 0; i + 1 < o.pts.length; i++) {
    const a = o.pts[i], b = o.pts[i + 1], ex = b.x - a.x, ez = b.z - a.z, l2 = ex * ex + ez * ez || 1;
    const t = Math.min(1, Math.max(0, ((x - a.x) * ex + (z - a.z) * ez) / l2));
    const d = Math.hypot(x - a.x - ex * t, z - a.z - ez * t);
    if (d < best.d) best = { d, i };
  }
  return best;
};
// sense(o, q): +1 if q runs the same way as o where they are side by side, -1 if opposite, 0 if not a neighbour.
const sense = (o, q) => {
  let n = 0, near = 0, dot = 0;
  for (let i = 0; i + 1 < o.pts.length; i++) {
    const a = o.pts[i], b = o.pts[i + 1], L = Math.hypot(b.x - a.x, b.z - a.z), d = dirAt(o, i);
    for (let t = 0.5; t < L; t += 1, n++) {
      const c = nearest(q, a.x + d.x * t, a.z + d.z * t);
      if (c.d > FLIGHT) continue;
      const e = dirAt(q, c.i), k = d.x * e.x + d.z * e.z;
      if (Math.abs(k) > 0.8) { near++; dot += k; }
    }
  }
  return near > 0.5 * n || near > 10 ? Math.sign(dot) : 0;
};
const flightOf = new Map(used.map((o) => [o, null]));
for (const o of used) {
  if (flightOf.get(o)) continue;
  // Flood the flight from o, carrying each wall's sense relative to o.
  const flight = new Map([[o, 1]]), queue = [o];
  while (queue.length) {
    const a = queue.shift();
    for (const q of used) {
      if (flight.has(q) || Math.abs(q.mid.x - a.mid.x) > 150 || Math.abs(q.mid.z - a.mid.z) > 150) continue;
      const k = sense(a, q) || sense(q, a);
      if (k) { flight.set(q, flight.get(a) * k); queue.push(q); }
    }
  }
  const ev = [...flight].reduce((s, [q, k]) => s + q.len * k * q.slope, 0) / [...flight].reduce((s, [q]) => s + q.len, 0);
  for (const [q, k] of flight) flightOf.set(q, { size: flight.size, slope: k * ev });
}
for (const o of used) {
  if (o.decided) continue;
  const f = flightOf.get(o);
  if (f.size > 1 && Math.abs(f.slope) >= FLIGHT_DECIDE) { o.decided = f.slope > 0 ? 'osm-flight' : 'dem-flight'; o.flight = f; }
  else o.decided = 'osm-kept';
}

const flips = used.filter((o) => o.decided === 'dem' || o.decided === 'dem-flight');
const tally = {};
for (const o of used) tally[o.decided] = (tally[o.decided] ?? 0) + 1;
console.log(`Retaining walls: ${walls.length} in the extract, ${used.length} inside the site's outline (${used.reduce((s, o) => s + o.len, 0).toFixed(0)} m), ${left.length} outside`);
console.log(`Direction: ${Object.entries(tally).map(([k, n]) => `${n} ${k}`).join(', ')}`);
for (const o of flips) console.log(`  reversed: way ${o.w.id} (${o.len.toFixed(0)} m), slope to the left ${o.slope.toFixed(3)}${o.flight ? `, its flight of ${o.flight.size} walls ${o.flight.slope.toFixed(3)}` : ''}`);

const lonlat = (pts, osmCoords) => osmCoords.map(([lat, lon]) => [lon, lat]);
const terraceFeatures = used.map((o) => {
  const flip = flips.includes(o);
  let coords = lonlat(o.pts, o.w.coords);
  if (flip) coords = coords.reverse();
  // A wall's zone is that of most of its length.
  const zs = o.pts.map(zoneOf), zone = ['I', 'II', 'III'].reduce((b, z) => (zs.filter((q) => q === z).length > zs.filter((q) => q === b).length ? z : b), 'II');
  const agri = zone !== 'II';
  const why = o.decided === 'dem' ? `; reversed: the surface model falls to its left (${(-o.slope * 100).toFixed(0)} %)`
    : o.decided === 'dem-flight' ? `; reversed: the surface model falls to the left of its flight of ${o.flight.size} walls (${(-o.flight.slope * 100).toFixed(1)} %)`
      : o.decided === 'osm-flight' ? `; direction as drawn, confirmed by its flight of ${o.flight.size} walls`
        : o.decided === 'osm-kept' ? '; direction as drawn (the surface model is too flat across it and its flight to check)' : '';
  return {
    type: 'Feature',
    geometry: { type: 'LineString', coordinates: coords },
    properties: {
      id: `w${o.w.id}`, kind: 'terrace',
      label: zone === 'III' ? 'Terrace wall, eastern terraces' : agri ? 'Terrace wall, agricultural sector' : 'Platform wall, urban sector',
      article: 'machu-picchu', source: 'osm',
      ref: `OpenStreetMap way ${o.w.id} (barrier=retaining_wall)${why}`,
      evidence: 'sourced',
      attributes: {
        use: { value: agri ? 'field' : 'platform', status: 'inferred', source: 'wrightValencia2000', note: `${ZONE_NOTE[zone]}. Zones after the PIAISHM plans (Bastante et al., Tomo I plates: I agricultural, II urban, III Andenes Orientales) and Wright and Valencia (Tomo I pp. 335–336, Figs. 1–2); their edge is drawn on the OpenStreetMap plan (tools/osm-terraces.mjs).` },
        construction: { value: 'fieldstone', status: 'sourced', source: 'astete2020', note: 'Granite of the site\'s boulder field and quarry waste (Astete, Tomo I pp. 316, 321); terraces are retaining masonry (Puelles, p. 418).' },
        finish: 'bare',
      },
    },
  };
});

// --- Stairs -----------------------------------------------------------------
const steps = osm.ways.filter((w) => w.tags?.highway === 'steps').map((w) => ({ w, pts: w.coords.map(scene) }))
  .filter((o) => o.pts.filter(inSite).length / o.pts.length >= 0.5);
const stairFeatures = steps.map(({ w }) => {
  const width = Number.parseFloat(w.tags.width);
  return {
    type: 'Feature',
    geometry: { type: 'LineString', coordinates: w.coords.map(([lat, lon]) => [lon, lat]) },
    properties: {
      id: `s${w.id}`, kind: 'path', label: 'Stair', article: 'machu-picchu', source: 'osm',
      ref: `OpenStreetMap way ${w.id} (highway=steps)`, evidence: 'sourced',
      attributes: { surface: 'steps', ...(Number.isFinite(width) ? { width } : {}) },
    },
  };
});
console.log(`Stairs: ${stairFeatures.length} of ${osm.ways.filter((w) => w.tags?.highway === 'steps').length} inside the site`);

const terraces = {
  type: 'FeatureCollection',
  layer: {
    title: 'Terrace and platform walls and stairs of the llaqta, from OpenStreetMap',
    source: 'osm',
    ref: `OpenStreetMap ways tagged barrier=retaining_wall and highway=steps inside the site's outline (way ${SITE_WAY}), retrieved ${osm.retrieved} (data/sites/machu-picchu/osm/llaqta.json)`,
    method: `Converted by tools/osm-terraces.mjs. OpenStreetMap draws a retaining wall with its lower side on the right of the way (wiki page Tag:barrier=retaining_wall, read 2026-12-10), the terrace kind's convention. Each wall was checked against the fall of the Copernicus surface model across it (mean rise from 8 m on its right to 8 m on its left): ${tally.osm ?? 0} agree, ${tally.dem ?? 0} were reversed because the model falls at least ${DECIDE * 100} % to their left. Where a wall is flatter than that, its flight decides (walls parallel within ${FLIGHT} m of each other face the same way; their slopes are summed, weighted by length): ${tally['osm-flight'] ?? 0} agree with their flight, ${tally['dem-flight'] ?? 0} were reversed with it, and ${tally['osm-kept'] ?? 0} lie where the flight too is flatter than ${FLIGHT_DECIDE * 100} % and keep their drawn direction. Tread levels are not traced: the bake fits them to the elevation model (tools/bake/terraces.mjs).`,
    georeference: { transform: 'none', note: 'OpenStreetMap positions, about ±3–5 m against imagery.' },
    notes: `Derived from OpenStreetMap data, ODbL 1.0 (© OpenStreetMap contributors). Reversed ways: ${flips.map((o) => o.w.id).join(', ') || 'none'}. Left out, mostly outside the site's outline (under forest, where the surface model is the canopy): ${left.map((o) => o.w.id).join(', ')}.`,
  },
  features: [...terraceFeatures, ...stairFeatures],
};
writeFileSync(`${SITE_DATA}/features/llaqta-terraces.geojson`, `${JSON.stringify(terraces, null, 1)}\n`);

// --- Building outlines as claims ---------------------------------------------
// building=ruins inside the outline, and the building=yes ways that stand where
// the plan has ruins (research/machu-picchu/2026-12-10-stage1-audit.md §3.5,
// ledger MP38). The other building=yes ways inside the outline are left out:
// the shelters by the Sacred Rock (136131090, 136131091: amenity=shelter and
// building=civic, modern) and 840960221 beside them, which no source places a
// ruin at.
const PROBABLE = {
  1591393591: ['Guardhouse (Casa del Guardián)', 'The Guardhouse, conjunto 9 of the PIAISHM numbering (Astete, Tomo I p. 321); OpenStreetMap names it Casa del Guardian. Its roof was re-laid in the 1990s (Bastante et al., Tomo I Fig. 28).'],
  1436032059: ['Temple of the Sun (Torreón)', 'The Torreón, conjunto 15, round OpenStreetMap node 874540057 (Templo del Sol).'],
  1436032058: ['Temple of the Condor', 'The Condor group, conjunto 38, round OpenStreetMap node 874540061 (Templo del Cóndor).'],
  1436032057: ['Building', 'A small building on the west edge of the Sacred Plaza group, among the traced ruins.'],
  844863623: ['Building', 'A small building beside the Torreón, among the ruins of conjunto 15.'],
  844863644: ['Building', 'A small building beside the Torreón, among the ruins of conjunto 15.'],
};
const inside = (w) => w.coords.map(scene).filter(inSite).length / w.coords.length >= 0.5;
const ruins = osm.ways.filter((w) => w.tags?.building === 'ruins' && w.coords.length > 3).filter(inside);
const probable = osm.ways.filter((w) => PROBABLE[w.id] && w.coords.length > 3);
for (const id of Object.keys(PROBABLE)) if (!probable.some((w) => w.id === Number(id))) throw new Error(`osm-terraces: building way ${id} is missing from the extract`);
const claim = (w, label, ref, evidence) => ({
  type: 'Feature',
  geometry: { type: 'Polygon', coordinates: [w.coords.map(([lat, lon]) => [lon, lat])] },
  properties: { id: `b${w.id}`, kind: 'claim', label, article: 'machu-picchu', source: 'osm', ref, evidence, attributes: { what: ['town', 'vegetation'] } },
});
const buildings = {
  type: 'FeatureCollection',
  layer: {
    title: 'Outlines of the llaqta\'s buildings, from OpenStreetMap',
    source: 'osm',
    ref: `OpenStreetMap ways tagged building=ruins inside the site's outline, and ${probable.length} ways tagged building=yes where ruins stand (ways ${probable.map((w) => w.id).join(', ')}), retrieved ${osm.retrieved}`,
    method: 'Copied by tools/osm-terraces.mjs as claims, for the buildings of a later stage. The terrace builder (tools/bake/terraces.mjs) gives each claim a level pad: the tread it stands on, or, off the traced terraces, a level fitted to the ground and shared with adjoining claims within a metre of it; a retaining wall holds the pad\'s edge where the ground falls away. OpenStreetMap traces about half of the roughly 172 buildings (Wright and Valencia, Tomo I p. 345).',
    georeference: { transform: 'none', note: 'OpenStreetMap positions, about ±3–5 m against imagery.' },
    notes: 'Derived from OpenStreetMap data, ODbL 1.0 (© OpenStreetMap contributors).',
  },
  features: [
    ...ruins.map((w) => claim(w, w.tags.name ?? 'Building', `OpenStreetMap way ${w.id} (building=ruins)`, 'sourced')),
    // Tagged as buildings, not ruins: that they are Inca buildings is read from where they stand.
    ...probable.map((w) => claim(w, PROBABLE[w.id][0], `OpenStreetMap way ${w.id} (building=yes). ${PROBABLE[w.id][1]}`, 'inferred')),
  ],
};
writeFileSync(`${SITE_DATA}/features/llaqta-buildings.geojson`, `${JSON.stringify(buildings, null, 1)}\n`);
console.log(`Buildings: ${ruins.length} ruin outlines and ${probable.length} building=yes outlines as claims`);
