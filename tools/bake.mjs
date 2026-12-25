// Bakes one site's lighting (the active site: BAKE_SITE=<id>, else the
// first in SITES, src/shared/config.js) for each configured moment (MOMENTS).
// Writes baked/<site>/<moment>/<group>.glb, meshes carrying albedo, traced
// light and shadow textures for the runtime shader
// (src/render/bakedMaterial.js), and baked/<site>/manifest.json, which lists
// the moments, their files in load order and their lighting and sky.
// `npm run bake` (tools/bake-sites.mjs) bakes every site in turn, then each
// region's corridor terrain (BAKE_SITE=<region>: tools/bake/corridor.mjs).
//
//   node tools/bake.mjs                       full bake
//   node tools/bake.mjs --quick               fewer sky samples, for iteration (or BAKE_QUICK=1)
//   node tools/bake.mjs --if-stale            skip if inputs are unchanged since the last bake
//   node tools/bake.mjs --if-stale --strict   ...and treat a --quick bake as stale
//   node tools/bake.mjs --relight             trace rays even if cached irradiance fits
//   node tools/bake.mjs --threads=N           worker threads (default: all cores the CPU quota allows)
//
// Rays are traced only where geometry or lighting change. Traced light is
// cached in baked/<site>/<moment>/light.bin per part: a part whose geometry is
// unchanged keeps its light except where changed geometry could shade it or
// change its sky (./bake/dirty.mjs), and only that is traced again. An
// albedo or exposure change reuses it and only re-exports (the bounce term
// then uses the previous albedo; --strict, as in `npm run build`, traces the
// bounce again where albedo changed). --relight traces everything.

import { MASONRY_PATTERNS, masonryAreas, wallCoords } from './bake/masonry.mjs';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { availableParallelism, totalmem } from 'node:os';
import { Worker } from 'node:worker_threads';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MeshBVH } from 'three-mesh-bvh';
import { MeshoptSimplifier } from 'meshoptimizer';
import { bakeDir, IS_REGION, MOMENTS, regionBox, SITE, SITE_IDS, TERRAIN_V2 } from '../src/shared/config.js';
import { jdFromJulianCalendar, sunAtApparentSolarTime } from '../src/shared/sun.js';
import { inputHash } from './bake/cache.mjs';
import { linearToSrgb, packRGBE, writeScene, joinBlocks } from './bake/export.mjs';
import { farOf, farParts } from './bake/far.mjs';
import { encodeGreyPng } from './bake/png.mjs';
import { EMPTY, shadowField } from './bake/shadowfield.mjs';
import { buildAtlas } from './bake/atlas.mjs';
import { adoptFacets } from './bake/adopt.mjs';
import { smoothIndirect, smoothSoft } from './bake/smooth.mjs';
import { CELL as CELL_M, CELLS_VERSION, cellOf, cellPartId, cellTable, diffCells, dirtyTester, packCells, unpackCells, receiverFloor } from './bake/dirty.mjs';
import { createSky, LIGHTING } from './bake/lighting.mjs';
import { skyRadianceFrom, skyUniforms } from '../src/shared/sky.js';
import { loadFeatures } from './bake/features.mjs';
import { surroundingsPart } from './bake/parts/surroundings.mjs';
import { writeGroundImages } from './bake/groundImages.mjs';
import { TERRAIN, values } from '../src/shared/params/index.js';

// Each site bakes to its own folder; tools/bake-sites.mjs runs this once per
// site, and again for a site's terrain v2 target (BAKE_TERRAIN=v2, baked/<site>-t2/).
if (TERRAIN_V2 && !SITE.terrain2) throw new Error(`${SITE.id} has no terrain v2 (SITES[id].terrain2)`);
const DIR_ID = bakeDir(SITE.id, TERRAIN_V2);
const OUT = `baked/${DIR_ID}`;
const MANIFEST = `${OUT}/manifest.json`;
const argv = process.argv.slice(2);
const args = new Set(argv);
// BAKE_QUICK=1 does the same as --quick (CI's preview builds, through `npm run build`).
const quick = args.has('--quick') || process.env.BAKE_QUICK === '1';
const samples = quick ? 12 : LIGHTING.skySamples;
const threads = Number(argv.find((a) => a.startsWith('--threads='))?.split('=')[1]) || cpuLimit();

/**
 * Cores the process may use: the CPU quota of its cgroup where one is set
 * (v2 cpu.max, else v1 cfs quota: build containers such as Vercel's report
 * the host's cores), else all. BAKE_THREADS overrides.
 */
function cpuLimit() {
  if (process.env.BAKE_THREADS) return Math.max(1, Number(process.env.BAKE_THREADS));
  const cores = availableParallelism();
  const read = (p) => { try { return readFileSync(p, 'utf8').trim(); } catch { return null; } };
  let quota = null;
  const v2 = read('/sys/fs/cgroup/cpu.max');
  if (v2) {
    const [q, period] = v2.split(/\s+/);
    if (q !== 'max') quota = Number(q) / Number(period);
  } else {
    for (const dir of ['/sys/fs/cgroup/cpu', '/sys/fs/cgroup/cpu,cpuacct']) {
      const q = Number(read(`${dir}/cpu.cfs_quota_us`)), period = Number(read(`${dir}/cpu.cfs_period_us`));
      if (q > 0 && period > 0) { quota = q / period; break; }
    }
  }
  const n = quota ? Math.max(1, Math.min(cores, Math.floor(quota))) : cores;
  console.log(`CPU: ${cores} cores reported, cgroup quota ${quota ?? 'none'}, ${n} usable; memory ${(totalmem() / 2 ** 30).toFixed(1)} GB`);
  return n;
}

const hash = inputHash(SITE.id, TERRAIN_V2);
if (args.has('--if-stale') && existsSync(MANIFEST)) {
  const last = JSON.parse(readFileSync(MANIFEST, 'utf8'));
  const complete = last.moments?.every((m) => m.groups.every((g) => existsSync(`baked/${g.file}`)));
  if (complete && last.hash === hash && !(args.has('--strict') && last.quick && !quick)) {
    console.log(`Bake is up to date (${hash}${last.quick ? ', quick' : ''}).`);
    process.exit(0);
  }
}
const t0 = Date.now();

// Scene parts. Each is { name, label, article, geometry (indexed, with
// normals), albedo (Float32 RGB per vertex), collide, evidence, footprint (m),
// features?, bias? (m), sunTexture?, tile? (m), step? }.
// - label, article: the name the viewer shows for the part and the
//   encyclopedia article (file name without .md) it links to.
// - collide: 'ground' (walkable surface), 'solid' (also blocks sideways
//   movement) or false.
// - evidence: the part's STATUS key (src/shared/params/schema.js), stored in
//   its nodes' extras.
// - features { keys, ids }: for parts built from feature layers, the feature
//   each vertex comes from: ids (Uint16 per vertex) index `keys`, feature
//   keys (`layer:id`) or inline entries for generated features (street
//   channels); key null, and parts without `features`, stand for the part
//   itself. The bake turns these into the scene's feature table.
// - bias: ray origin offset along the normal; small for flat-shaded
//   buildings, larger for coarse smooth-shaded terrain (default
//   LIGHTING.bias).
// - sky: share of the bake's sky rays its vertices take (default 1). Small,
//   dense or busy parts (people, objects, trees, timbers) take fewer: their
//   noise does not show, and they are much of the trace's cost.
// - skyFootprint (m): sky rays start from points on a disc of this radius
//   around each vertex (where open to it) rather than the vertex itself, so
//   coarse walls do not spread a crease's darkness over their triangles.
//   Costs one short extra ray per sky sample.
// - sunTexture { texel (m), k (k×k samples per texel), up? (least n.y, default 0.3) }: direct sun on the
//   part's upward faces comes from a top-down shadow texture at this
//   resolution instead of from the vertices, for sharp shadows. The texture
//   stores a signed distance to the shadow edge (bake/shadowfield.mjs).
// - atlas { texel (m), k?, bias? (m, default 0.05), adopt? (m), central? }: direct sun on the part's other flat, sun-facing
//   faces (walls, jambs, the gable ends of the thatch) comes from a texture
//   too, one chart per plane (bake/atlas.mjs), for sharp eave and doorway
//   shadows on walls; k follows sunTexture's where both are set. `adopt`:
//   faces too narrow to chart within this of a charted face (the facets of
//   rounded arrises) read its chart (bake/adopt.mjs).
// - minor: its changes alter only the sun of other parts (the life layer's
//   people and things); their sky and bounce wait for a full trace
// - soft: { radius, cos }: all light, sun included, averaged over vertices
//   within `radius` whose normals agree within `cos` (bake/smooth.mjs), for
//   small curved things whose vertices are closer than the noise's grain
//   (figures, vessels)
// - smooth: radius (m) over which sky and bounce light are averaged across
//   each plane at export (bake/smooth.mjs), against noise on large flat
//   faces; or { radius, cos, offset } with looser tolerances for gently
//   curved surfaces (the thatch).
// - slope: thatched parts' Float32 (fall.x, fall.z, wear, course) per vertex
//   (bake/town/thatch.mjs), exported as _SLOPE for the thatch shading.
// - facing: Uint16 × 4 per vertex, for surface `stone`: the stonework's own
//   coordinates (bake/road.mjs, RoadMesh), in place of those found from the faces.
// - tile, step: export (see bake/export.mjs); parts that meet at a seam
//   must share a step.
// - occluder: traced against but neither traced nor written (a region's
//   corridor stands the members' ground in its holes this way); the light
//   cache keeps only its shadow texture, if it has one.
// - cells (m): the size of the part's cells in the light cache's table
//   (default 4; bake/dirty.mjs). Kilometres of coarse ground (terrain v2's
//   occluders) take 8 or 32 m, which keeps the table small; a change then
//   counts as its whole cell.
// - copyLight { part, index, weight? }: not traced; vertex i takes the traced light
//   of vertex index[i] of the named part (the corridor's skirts), or with
//   `weight` the sum of three vertices' light, index[3i..3i+2] weighted by
//   weight[3i..3i+2] (a strip draped on that part's triangles, bake/drape.mjs).
// - join, patch: export (joinBlocks, bake/export.mjs).
// - thin: drawn but never traced against nor in the cells (the sprays of
//   leaves near by, whose light is copied from the clumps beneath: copyLight).
// - frame: Float32 × 4 per vertex, 0..1, for surface `foliage` (vegetation/trees.mjs).
// - points: vertices without triangles (the light images of terrain v2,
//   tools/bake/terrain2/): traced for sky and bounce only (their sun comes
//   from a shadow texture), never traced against, not in the cells; their
//   geometry carries an empty index.
// - sunTexture.origin [x0, z0]: the shadow texture's corner, where it must
//   fall on a given grid (default: the part's bounds on the texel grid).
// - decal: neither traced nor traced against nor in the light cache's cells
//   (a draped strip with copyLight weights): adding or changing it relights
//   nothing. The viewer draws it a little nearer the camera than it is.
// Add structures here as they are built.
// Parts are written in groups, one file each, which the viewer loads in this
// order: it starts once the groups marked `required` are in.
const GROUPS = [
  { name: 'terrain', required: true },
  { name: 'town', required: true },
  { name: 'vegetation', required: false },
  { name: 'roads', required: false, wide: true }, // over the whole tile or corridor, not only the site's near region: streamed by the distance from that
  { name: 'life', required: false },
];
const GROUND_STEP = [0.02, 0.02, 0.02];
// Simplified levels per tile (tools/bake/export.mjs): beyond `far` metres
// from a tile's bounds the viewer draws a level whose error stays under about
// 0.4 of a pixel at that distance (720 pixels high, 70° field of view: a pixel
// is 1.9 mm a metre), nearer in a smaller window or at a lowered resolution
// (src/main.js). Town tiles are 50 m, so that the full detail is drawn only
// close by; within about 16 m it is what the vertices' light needs, less what
// differs by under 2 mm and 3 % of the light (far 0).
const LOD = {
  town: [{ far: 0, error: 0.002, light: 0.01 }, { far: 16, error: 0.012, light: 0.03 }, { far: 45, error: 0.03 }, { far: 90, error: 0.06 }, { far: 180, error: 0.12 }, { far: 380, error: 0.26 }, { far: 650, error: 0.45 }],
  vegetation: [{ far: 150, error: 0.08 }, { far: 400, error: 0.3 }, { far: 1500, error: 1 }],
  // 25 m tiles of small things, all hidden beyond 90 m (src/main.js).
  life: [{ far: 0, error: 0.0015, light: 0.01 }, { far: 10, error: 0.008, light: 0.03 }, { far: 20, error: 0.015 }, { far: 45, error: 0.035 }],
  ground: [{ far: 160, error: 0.12 }, { far: 660, error: 0.5 }, { far: 2000, error: 1.5 }, { far: 5300, error: 4 }],
};
// The active site's parts (tools/bake/sites/<site>.mjs), or a region's corridor.
const { siteParts } = await import(IS_REGION ? './bake/corridor.mjs' : `./bake/sites/${SITE.id}.mjs`);
// A site may also write outputs of its own from the traced light (`afterLight`,
// terrain v2's image tiles), which it returns for the moment's manifest entry.
// `ground`: its open ground's albedo and cover as images (tools/bake/groundImages.mjs), for parts of surface `land`.
const { parts, spawn, afterLight = null, ground = null } = siteParts({ LOD });
// A region's member also traces against the ground round its tile, which
// it never draws (tools/bake/parts/surroundings.mjs).
if (!IS_REGION) { const around = surroundingsPart(); if (around) parts.push(around); }
for (const p of parts) {
  if (p.collide === 'ground') p.step ??= GROUND_STEP;
  console.log(`${p.name}: ${p.geometry.attributes.position.count} vertices, ${p.geometry.index.count / 3} triangles`);
}

// --- Feature table ---------------------------------------------------------
// One entry per part and per feature that geometry came from; every vertex
// stores its entry's index (_FEATURE). The viewer names what the crosshair
// rests on and colours the evidence overlay from this table.
const featureTable = [];
const featureIndex = new Map();
const featureByKey = new Map(loadFeatures().features.map((f) => [f.key, f]));
const tableEntry = (key, make) => {
  if (!featureIndex.has(key)) { featureIndex.set(key, featureTable.length); featureTable.push({ key, ...make() }); }
  return featureIndex.get(key);
};
const describeFeature = (f, part) => ({
  label: f.label, kind: f.kind, evidence: f.evidence, source: f.source, ref: f.ref, article: f.article ?? part.article ?? null,
  // Attributes the feature gives, each with its own status; the rest are typology.
  attributes: Object.fromEntries(Object.entries(f.attributes).map(([k, v]) => [k,
    v && typeof v === 'object' && 'value' in v ? { value: v.value, status: v.status } : { value: v, status: f.evidence }])),
});
const vertexFeatures = parts.map((p) => {
  const own = tableEntry(`part:${p.name}`, () => ({ label: p.label ?? p.name, kind: 'part', evidence: p.evidence ?? null, article: p.article ?? null }));
  const ids = new Uint16Array(p.geometry.attributes.position.count).fill(own);
  if (p.features) {
    // A key is null (the part), a feature key, or an entry described inline
    // ({ key, label, kind, evidence, source?, ref? }) for generated features.
    const map = p.features.keys.map((k) => (k === null ? own
      : typeof k === 'object' ? tableEntry(k.key, () => { const { key, ...rest } = k; return { article: p.article ?? null, ...rest }; })
      : tableEntry(k, () => describeFeature(featureByKey.get(k), p))));
    for (let i = 0; i < ids.length; i++) ids[i] = map[p.features.ids[i]];
  }
  return ids;
});
// Areas carry their outline (scene x, z pairs, cm), so the viewer can find
// the most specific place the player stands in and open its article (Q).
const PLACE_KINDS = new Set(['kancha', 'building', 'platform', 'street']);
for (const f of featureByKey.values()) {
  if (!f.ring || !PLACE_KINDS.has(f.kind)) continue;
  const entry = featureTable[tableEntry(f.key, () => describeFeature(f, {}))];
  entry.ring = f.ring.flatMap((p) => [Math.round(p.x * 100) / 100, Math.round(p.z * 100) / 100]);
}
// Parts may add places of their own (generated areas, no geometry): { key,
// label, article, evidence, ring: [{x, z}] }.
for (const p of parts) for (const pl of p.places ?? []) {
  const { ring, ...rest } = pl;
  const entry = featureTable[tableEntry(pl.key, () => ({ kind: 'place', ...rest }))];
  entry.ring = ring.flatMap((q) => [Math.round(q.x * 100) / 100, Math.round(q.z * 100) / 100]);
}
if (featureTable.length > 65535) throw new Error('feature table exceeds 16-bit ids');
// A non-finite vertex quantizes to the grid's origin and draws long streaks
// across the sky; stop the bake instead, naming the part and the feature.
for (const p of parts) {
  const pos = p.geometry.attributes.position.array;
  for (let i = 0; i < pos.length; i += 3) {
    if (Number.isFinite(pos[i] + pos[i + 1] + pos[i + 2])) continue;
    const id = p.features?.ids?.[i / 3];
    throw new Error(`${p.name}: non-finite vertex ${i / 3}${id !== undefined ? ` (${p.features.keys[id]?.key ?? id})` : ''}`);
  }
}

// Patterns projected along the body's own normal, not along a wall's direction.
const ROCK_PATTERNS = new Set(['outcrop', 'boulder', 'carved', 'polished', 'metal']);

/** Per vertex, the normal's horizontal direction as two u16 (x, z mapped from -1..1); (0.5, 0.5) where it has none. */
function facingOf(geometry) {
  const nor = geometry.attributes.normal.array, n = nor.length / 3;
  const u16 = (x) => Math.round(Math.min(1, Math.max(0, x)) * 65535);
  const out = new Uint16Array(n * 2);
  for (let i = 0; i < n; i++) {
    const x = nor[i * 3], z = nor[i * 3 + 2], l = Math.hypot(x, z);
    out[i * 2] = u16(l > 1e-3 ? (x / l) * 0.5 + 0.5 : 0.5);
    out[i * 2 + 1] = u16(l > 1e-3 ? (z / l) * 0.5 + 0.5 : 0.5);
  }
  return out;
}

/** The facing direction, and on walls of masonry patterns their unrolled coordinates (./bake/masonry.mjs). */
function facingAttribute(p, features) {
  if (p.facing) return p.facing; // its own (the roads, ./bake/road.mjs, RoadMesh)
  const facing = facingOf(p.geometry);
  // Bare rock keeps its whole normal (x and z of it), smooth over the body, for the pattern's projections.
  const nor = p.geometry.attributes.normal.array;
  for (let v = 0; v < features.length; v++) if (ROCK_PATTERNS.has(featureTable[features[v]]?.pattern)) for (const k of [0, 1]) facing[v * 2 + k] = Math.round((nor[v * 3 + k * 2] * 0.5 + 0.5) * 65535);
  const drawn = (v) => MASONRY_PATTERNS.includes(featureTable[features[v]]?.pattern);
  const step = (v) => featureTable[features[v]]?.pattern === 'steps';
  if (!features.some((_, v) => drawn(v) || step(v))) return facing;
  return wallCoords(p.geometry, drawn, facing, masonryAreas(SITE.id), step);
}

/**
 * Whether a receiver's sun can change with the given occluder parts: its
 * ray towards the sun S, started DROP m lower (soft-shadow footprints and
 * the receiver's radius r), meets them. Rays that pass more than that above
 * the occluders keep their cached sun.
 */
function occluderShadows(occ, S) {
  const DROP = 20; // m: a vertex's sun samples spread over its footprint (12 m on the 30 m terrain)
  const g = mergeGeometries(occ.map((p) => {
    const q = new THREE.BufferGeometry();
    q.setAttribute('position', p.geometry.attributes.position);
    q.setIndex(p.geometry.index);
    return q;
  }));
  const bvh = new MeshBVH(g, { maxDepth: 64 });
  g.computeBoundingBox();
  const top = g.boundingBox.max.y;
  const ray = new THREE.Ray(new THREE.Vector3(), new THREE.Vector3(...S).normalize());
  return {
    triangles: g.index.count / 3,
    point(x, y, z, r = 0) {
      const y0 = y - DROP - r;
      if (y0 >= top || ray.direction.y <= 0) return false;
      ray.origin.set(x, y0, z);
      return !!bvh.raycastFirst(ray, THREE.DoubleSide, 0, (top - y0) / ray.direction.y + 1);
    },
  };
}

/** Traces (or reuses) and writes one moment; returns its manifest entry. */
async function bakeMoment(MOMENT) {
  // --- Sun -------------------------------------------------------------------
  const jd0 = jdFromJulianCalendar(MOMENT.year, MOMENT.month, MOMENT.day);
  const sun = sunAtApparentSolarTime({ jd0, solarHours: MOMENT.solarHours, ...SITE.origin });
  const S = sun.direction;
  console.log(`${MOMENT.id}: sun altitude ${sun.altitude.toFixed(2)}°, azimuth ${sun.azimuth.toFixed(2)}°`);

  // --- Light cache -------------------------------------------------------------
  // Traced light (per-vertex sky, bounce and sun terms, and shadow textures) is
  // cached, keyed on geometry and lighting but not albedo, exposure or tone.
  const DIR = `${OUT}/${MOMENT.id}`;
  // Light cached before sites had folders (baked/<moment>/) was the first site's.
  const OLD = `baked/${MOMENT.id}`;
  if (SITE.id === SITE_IDS[0] && !existsSync(DIR) && existsSync(`${OLD}/light.bin`)) {
    mkdirSync(OUT, { recursive: true });
    renameSync(OLD, DIR);
    console.log(`Moved the light cache from ${OLD}/ to ${DIR}/`);
  }
  mkdirSync(DIR, { recursive: true });
  const CACHE = `${DIR}/light.bin`;
  const CACHE_META = `${DIR}/light.json`;
  const digest = (feed) => { const h = createHash('sha256'); feed(h); return h.digest('hex').slice(0, 16); };
  const bytes = (a) => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
  const { exposure, toe, ...tracedLighting } = LIGHTING; // runtime-only settings
  const UP = 0.3; // faces with n.y above this take their sun from the texture

  // Shadow-texture layout: the part's x/z bounds on its texel grid, and for
  // parts with a sun atlas (bake/atlas.mjs) the charts of their sun-facing
  // flat faces, packed below the top-down block in one texture.
  const textures = [];
  const atlases = parts.map(() => null);
  parts.forEach((p, pi) => {
    if (!p.sunTexture && !p.atlas) return;
    const pos = p.geometry.attributes.position.array;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, top = -Infinity;
    for (let i = 0; i < pos.length; i += 3) {
      minX = Math.min(minX, pos[i]); maxX = Math.max(maxX, pos[i]);
      minZ = Math.min(minZ, pos[i + 2]); maxZ = Math.max(maxZ, pos[i + 2]);
      top = Math.max(top, pos[i + 1]);
    }
    const k = p.sunTexture?.k ?? p.atlas.k ?? 2;
    let block = null;
    if (p.sunTexture) {
      const { texel } = p.sunTexture;
      const [x0, z0] = p.sunTexture.origin ?? [Math.floor(minX / texel) * texel, Math.floor(minZ / texel) * texel];
      const width = Math.ceil((maxX - x0) / texel), height = Math.ceil((maxZ - z0) / texel);
      if (width > 4096 || height > 4096) throw new Error(`${p.name}: shadow texture ${width}×${height} exceeds 4096`);
      block = { x0, z0, texel, width, height };
    }
    const tex = { pi, part: p.name, k, top: top + 1, bias: p.bias ?? LIGHTING.bias, block };
    if (p.atlas) {
      // (Kilometres from the origin a plane's distance from it is too noisy to tell which pieces share the plane:
      // such a part's atlas is laid out about the part's own middle.)
      let g = p.geometry;
      const c = p.atlas.central ? [(minX + maxX) / 2, top, (minZ + maxZ) / 2].map(Math.round) : null;
      if (c) g = { index: g.index, attributes: { ...g.attributes, position: { array: Float32Array.from(pos, (v, i) => v - c[i % 3]) } } };
      const a = buildAtlas(g, S, { texel: p.atlas.texel, skip: (n) => !!block && n[1] > UP, block });
      const adopted = p.atlas.adopt ? adoptFacets(g, S, p.atlas.texel, p.atlas.adopt, a) : 0;
      if (c) for (let i = 0; i < a.tris.length; i += 18) for (let j = 0; j < 9; j++) a.tris[i + 6 + j] += c[j % 3];
      atlases[pi] = a;
      // A larger ray offset than the vertices': surveyed walls overlap a
      // centimetre or two at their joints, and the atlas would draw the
      // overlaps' slivers of shadow sharply.
      Object.assign(tex, { width: a.width, height: a.height, tris: a.tris, atlasBias: p.atlas.bias ?? 0.05 });
      console.log(`${p.name}: sun atlas ${a.width}×${a.height}, ${a.charts} charts, ${a.area.toFixed(0)} m²${adopted ? `; ${adopted} facet vertices read it` : ''}`);
    } else Object.assign(tex, { width: block.width, height: block.height, tris: null });
    textures.push(tex);
  });
  const textured = parts.map((p, pi) => {
    if (p.points) return new Uint8Array(p.geometry.attributes.position.count).fill(1);
    if (!p.sunTexture && !p.atlas) return null;
    const n = p.geometry.attributes.normal.array;
    const flags = new Uint8Array(n.length / 3);
    // `sunTexture.up`: a part may keep steeper faces off the texture (its sun is then traced per vertex).
    if (p.sunTexture) for (let i = 0; i < flags.length; i++) flags[i] = n[i * 3 + 1] > (p.sunTexture.up ?? UP) ? 1 : 0;
    if (atlases[pi]) for (let i = 0; i < flags.length; i++) if (atlases[pi].flags[i]) flags[i] = 2;
    return flags;
  });

  // On parts whose sky and bounce are smoothed over planes (`smooth`), the
  // traced light of a vertex every `SPARSE` m (or a third of the smoothing
  // radius) on each plane suffices: of the vertices whose sun comes from a
  // texture or that face away from the sun, those with a traced vertex that
  // near on their plane (by the smoothing's own tolerances) follow it.
  const SPARSE = 0.5; // m
  function followers(p, flags) {
    if (!p.smooth) return null;
    const o = typeof p.smooth === 'number' ? { radius: p.smooth } : p.smooth;
    const { radius, cos = 0.995, offset = 0.03, vertical = 1 } = o;
    const cell = Math.min(SPARSE, radius / 3);
    const pos = p.geometry.attributes.position.array, nor = p.geometry.attributes.normal.array;
    const n = pos.length / 3, out = new Uint8Array(n);
    // Traced vertices so far, by cell: a candidate follows when one of them
    // lies within `cell` and passes the smoothing's own tests (normal within
    // `cos`, plane offset within `offset`), so the smoothing will find it.
    const grid = new Map();
    const key = (x, y, z) => (x * 73856093) ^ (y * 19349663) ^ (z * 83492791);
    const c2 = cell * cell;
    for (let i = 0; i < n; i++) {
      const px = pos[i * 3], py = pos[i * 3 + 1], pz = pos[i * 3 + 2];
      const nx = nor[i * 3], ny = nor[i * 3 + 1], nz = nor[i * 3 + 2];
      const gx = Math.floor(px / cell), gy = Math.floor(py / cell), gz = Math.floor(pz / cell);
      const candidate = nx * nx + ny * ny + nz * nz > 0.25 // no normal (degenerate triangles): traced
        && (flags?.[i] || nx * S[0] + ny * S[1] + nz * S[2] <= 0);
      if (candidate) {
        const d = px * nx + py * ny + pz * nz;
        let found = false;
        for (let ox = -1; ox <= 1 && !found; ox++) for (let oy = -1; oy <= 1 && !found; oy++) for (let oz = -1; oz <= 1 && !found; oz++) {
          for (const j of grid.get(key(gx + ox, gy + oy, gz + oz)) ?? []) {
            const qx = pos[j * 3], qy = pos[j * 3 + 1], qz = pos[j * 3 + 2];
            if ((qx - px) ** 2 + ((qy - py) / vertical) ** 2 + (qz - pz) ** 2 > c2) continue;
            if (nor[j * 3] * nx + nor[j * 3 + 1] * ny + nor[j * 3 + 2] * nz < cos) continue;
            if (Math.abs(qx * nx + qy * ny + qz * nz - d) > offset) continue;
            found = true; break;
          }
        }
        if (found) { out[i] = 1; continue; }
      }
      const k = key(gx, gy, gz);
      const list = grid.get(k);
      if (list) list.push(i); else grid.set(k, [i]);
    }
    return out;
  }


  // Sky rays per vertex for a part: its `sky` share of the bake's count.
  const skyCount = (p) => Math.max(6, Math.round(samples * (p.sky ?? 1)));
  // The cache is kept per part: a part whose own geometry and settings are
  // unchanged keeps its light, except where geometry that did change could
  // light it differently (./bake/dirty.mjs); those vertices, shadow-texture
  // texels and sun-atlas triangles are traced again.
  const settingsKey = digest((h) => {
    h.update(`cache 2, cells ${CELLS_VERSION}`);
    for (const f of ['radiance.mjs', 'shadowfield.mjs', 'atlas.mjs']) h.update(readFileSync(new URL(`./bake/${f}`, import.meta.url)));
    h.update(readFileSync(new URL('../src/shared/sky.js', import.meta.url)));
    h.update(JSON.stringify({ tracedLighting, S, UP }));
  });
  const partKeys = parts.map((p) => digest((h) => {
    h.update(`${p.name}|${p.footprint ?? 0}|${p.skyFootprint ?? 0}|${p.bias ?? ''}|${p.sky ?? 1}|${JSON.stringify(p.sunTexture ?? null)}|${JSON.stringify(p.atlas ?? null)}|`);
    h.update(bytes(p.geometry.attributes.position.array));
    h.update(bytes(p.geometry.attributes.normal.array));
    h.update(bytes(p.geometry.index.array));
  }));
  // The same without the geometry: a changed part whose settings are these
  // can keep the light of its vertices that did not change (below).
  const partSettings = parts.map((p) => `${p.footprint ?? 0}|${p.skyFootprint ?? 0}|${p.bias ?? ''}|${p.sky ?? 1}|${JSON.stringify(p.sunTexture ?? null)}|${JSON.stringify(p.atlas ?? null)}`);
  // A vertex's fingerprint: its position (to 1 mm) and normal (to 1/1000),
  // hashed two ways into 64 bits.
  const fingerprints = (p) => {
    const pos = p.geometry.attributes.position.array, nor = p.geometry.attributes.normal.array;
    const n = pos.length / 3, out = new Uint32Array(n * 2);
    for (let i = 0; i < n; i++) {
      let h1 = 0x811c9dc5, h2 = 0x2545f491;
      for (let k = 0; k < 3; k++) {
        const q = Math.round(pos[i * 3 + k] * 1000) | 0, m = Math.round(nor[i * 3 + k] * 1000) | 0;
        h1 = Math.imul(h1 ^ q, 0x9e3779b1); h1 ^= h1 >>> 15; h1 = Math.imul(h1 ^ m, 0x85ebca6b); h1 ^= h1 >>> 13;
        h2 = Math.imul(h2 ^ (q + 0x5bd1e995), 0xc2b2ae35); h2 ^= h2 >>> 16; h2 = Math.imul(h2 ^ (m - 0x27d4eb2f), 0x165667b1); h2 ^= h2 >>> 15;
      }
      out[i * 2] = h1 >>> 0; out[i * 2 + 1] = h2 >>> 0;
    }
    return out;
  };
  const albedoKey = digest((h) => { for (const p of parts) h.update(bytes(p.albedo)); });
  const cacheStart = Date.now();
  const cells = cellTable(parts.filter((p) => !p.decal && !p.points && !p.thin));
  const texOf = parts.map((_, pi) => textures.findIndex((t) => t.pi === pi));
  const rawSize = (t) => t.width * t.height * t.k * t.k;

  // What the cache holds for each part, by name: { vertices, raw } (raw:
  // the shadow texture's samples before the distance field).
  let cached = null, cachedSamples = 0, dirty = null, dirtyAll = null, quiet = false;
  // Beyond this many changed cells, or this share of all, everything is
  // traced again rather than checked (see below).
  const RELIGHT_CELLS = 200000, RELIGHT_SHARE = 0.4;
  const CACHE_CELLS = `${DIR}/light-cells.bin`;
  if (!args.has('--relight') && existsSync(CACHE) && existsSync(CACHE_META) && existsSync(CACHE_CELLS)) {
    const meta = JSON.parse(readFileSync(CACHE_META, 'utf8'));
    let changed = null;
    if (meta.settingsKey === settingsKey && meta.samples >= samples && Array.isArray(meta.parts)) {
      const buf = readFileSync(CACHE);
      const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
      let o = 0;
      cached = new Map();
      for (const m of meta.parts) {
        const vertices = new Float32Array(ab, o, m.count * 5); o += m.count * 20;
        const raw = m.raw ? new Uint8Array(ab, o, m.raw) : null; o += m.raw ?? 0;
        const map = m.map ? new Uint8Array(ab, o, m.map) : null; o += m.map ?? 0;
        o = Math.ceil(o / 4) * 4;
        const fp = m.fp ? new Uint32Array(ab, o, m.count * 2) : null; o += m.fp ? m.count * 8 : 0;
        cached.set(m.name, { key: m.key, settings: m.settings, block: m.block, vertices, raw, map, fp });
      }
      cachedSamples = meta.samples;
      // Parts with cells coarser than 4 m (now or in the cached table), by id.
      const sizes = new Map([...meta.parts, ...parts].filter((p) => cellOf(p) !== CELL_M).map((p) => [cellPartId(p), cellOf(p)]));
      changed = diffCells(unpackCells(readFileSync(CACHE_CELLS)), cells, { albedo: args.has('--strict'), sizes });
      // When most of the scene changed (a site's whole ground, a new layer of
      // buildings), finding what the changes reach costs more time and memory
      // than tracing everything again: 516k changed cells took 438 s to check
      // against a 220 s trace, and Machu Picchu's ran out of an 8 GB heap.
      if (changed.length > Math.min(RELIGHT_CELLS, RELIGHT_SHARE * cells.keys.length)) {
        console.log(`Light cache: ${changed.length} of ${cells.keys.length} 4 m cells changed; tracing everything again.`);
        cached = null;
      }
    }
    if (cached) {
      // Changes to `minor` parts (the life layer's people and things) can
      // shade other parts' sun, but their effect on others' sky and bounce
      // is left for the next full trace; their own vertices take every change.
      const minor = new Set(parts.filter((p) => p.minor).map((p) => cellPartId(p)));
      // The lowest receiver: shadows are followed down to it.
      let floor = Infinity;
      for (const p of parts) { if (p.occluder) continue; const a = p.geometry.attributes.position.array; for (let i = 1; i < a.length; i += 3) if (a[i] < floor) floor = a[i]; }
      // Changes to occluders (the ground round a tile: kilometres of it,
      // kilometres high) are not swept cell by cell for the shadows they
      // cast: a sun ray is cast from each receiver against them instead
      // (occluderShadows). Their reach for sky and bounce is the cells'.
      // An occluder with only a few changed cells (a local edit to terrain
      // v2's ground, on which the receivers stand) is swept like any part.
      const SWEEP_MAX = 20000;
      const changedOf = new Map();
      for (const d of changed) changedOf.set(d.part, (changedOf.get(d.part) ?? 0) + 1);
      const occluders = new Set(parts.filter((p) => p.occluder && (changedOf.get(cellPartId(p)) ?? 0) > SWEEP_MAX).map((p) => cellPartId(p)));
      const occChanged = parts.filter((p) => occluders.has(cellPartId(p)));
      // Of an occluder's changed cells, only those within reach of a receiver
      // (the parts that are traced, in 64 m squares) can change its sky.
      let near = null;
      if (occChanged.length) {
        near = new Set();
        for (const p of parts) {
          if (p.occluder) continue;
          const a = p.geometry.attributes.position.array;
          for (let i = 0; i < a.length; i += 3) near.add(Math.floor(a[i] / 64) * 65536 + Math.floor(a[i + 2] / 64));
        }
      }
      const reaches = (d) => {
        const g = d.ext + 32;
        for (let cz = Math.floor((d.cz * d.cell - g) / 64); cz <= Math.floor(((d.cz + 1) * d.cell + g) / 64); cz++) {
          for (let cx = Math.floor((d.cx * d.cell - g) / 64); cx <= Math.floor(((d.cx + 1) * d.cell + g) / 64); cx++) if (near.has(cx * 65536 + cz)) return true;
        }
        return false;
      };
      const cellChanges = changed.filter((d) => !occluders.has(d.part) || reaches(d)).map((d) => (occluders.has(d.part) ? { ...d, skyOnly: true } : d));
      const shade = occChanged.length ? occluderShadows(occChanged, S) : null;
      const withShade = (t) => (shade ? { point: (x, y, z, r = 0) => t.point(x, y, z, r) || shade.point(x, y, z, r),
        column: (x, z, y0, y1, r = 0) => t.column(x, z, y0, y1, r) || shade.point(x, y0, z, r), size: t.size } : t);
      // Nothing changed: whatever the cache holds stands, unchecked.
      quiet = !shade && !cellChanges.length;
      const lowest = cellChanges.length ? receiverFloor(parts.filter((p) => !p.occluder)) : null;
      dirtyAll = withShade(dirtyTester(cellChanges, S, { floor, lowest }));
      dirty = !minor.size ? dirtyAll : withShade(dirtyTester(cellChanges.map((d) => (minor.has(d.part) ? { ...d, sunOnly: true } : d)), S, { floor, lowest }));
      if (shade) console.log(`Light cache: ${occChanged.map((p) => p.name).join(', ')} changed; sun rays cast against ${shade.triangles} occluder triangles.`);
      const albedoNote = meta.albedoKey === albedoKey ? '' : args.has('--strict') ? '; albedo changed: bounce traced again where it did' : '; bounce light from previous albedo';
      console.log(`Light cache: ${changed.length} changed cells${albedoNote}.`);
    }
  }

  // --- Trace -------------------------------------------------------------------
  // Per part: reuse, reuse in part (a list of what to trace again), or trace
  // all. Work goes out in batches from a shared counter, so fast and slow
  // regions balance across workers. Seeds depend only on the vertex, so the
  // result does not depend on the thread count.
  let skipped = 0, kept = 0;
  const skippedBy = [];
  const jobs = parts.map((p, pi) => {
    const n = p.geometry.attributes.position.count;
    const c = cached?.get(p.name);
    const reuse = c && c.key === partKeys[pi] && c.vertices.length === n * 5;
    const out = new SharedArrayBuffer(n * 5 * 4);
    const L = new Float32Array(out);
    const follow = followers(p, textured[pi]);
    const before = skipped;
    // A follower is not traced: its indirect light is left undefined (NaN)
    // and filled in by the smoothing from the traced vertices of its plane;
    // its sun comes from the texture, its unshadowed n·S is written here.
    const unset = (i) => {
      const nor = p.geometry.attributes.normal.array;
      L.set([NaN, NaN, NaN, 0, Math.max(0, nor[i * 3] * S[0] + nor[i * 3 + 1] * S[1] + nor[i * 3 + 2] * S[2])], i * 5);
    };
    let todo = null;
    if (p.occluder || p.copyLight) {
      return { positions: p.geometry.attributes.position.array, normals: p.geometry.attributes.normal.array, footprint: 0, skyFootprint: 0,
        bias: LIGHTING.bias, seedBase: pi * 1e7, samples: skyCount(p), textured: null, out, todo: new Uint32Array(0), reuse: false };
    }
    // A changed part with the same settings keeps the light of each vertex
    // found unchanged (by fingerprint) in the last bake and not near a change.
    let matched = null;
    if (!reuse && c?.fp && c.settings === partSettings[pi]) {
      const old = new Map(), fp = fingerprints(p);
      for (let j = 0; j < c.fp.length / 2; j++) {
        const e = old.get(c.fp[j * 2]);
        if (e === undefined) old.set(c.fp[j * 2], j); else if (e >= 0 && c.fp[e * 2 + 1] !== c.fp[j * 2 + 1]) old.set(c.fp[j * 2], -1);
      }
      matched = new Int32Array(n).fill(-1);
      for (let i = 0; i < n; i++) {
        const j = old.get(fp[i * 2]);
        if (j !== undefined && j >= 0 && c.fp[j * 2 + 1] === fp[i * 2 + 1]) matched[i] = j;
      }
    }
    if (reuse && quiet) {
      L.set(c.vertices);
      todo = new Uint32Array(0);
    } else if (reuse || matched) {
      if (reuse) L.set(c.vertices);
      const pos = p.geometry.attributes.position.array, list = [];
      // Vertices in the same metre cube share the answer.
      const memo = new Map();
      for (let i = 0; i < n; i++) {
        const x = Math.floor(pos[i * 3]), y = Math.floor(pos[i * 3 + 1]), z = Math.floor(pos[i * 3 + 2]);
        const k = ((x + 32768) * 65536 + (z + 32768)) * 16384 + y;
        let d = memo.get(k);
        if (d === undefined) memo.set(k, (d = (p.minor ? dirtyAll : dirty).point(x + 0.5, y + 0.5, z + 0.5, 0.87)));
        if (matched) {
          const j = matched[i];
          // Kept: matched, not near a change, and traced last time unless it
          // is a follower now.
          if (j >= 0 && !d && (follow?.[i] || !Number.isNaN(c.vertices[j * 5]))) { L.set(c.vertices.subarray(j * 5, j * 5 + 5), i * 5); kept++; continue; }
          if (follow?.[i]) { unset(i); skipped++; } else list.push(i);
          continue;
        }
        if (!d) continue;
        if (follow?.[i]) { unset(i); skipped++; } else list.push(i);
      }
      todo = Uint32Array.from(list);
    } else if (follow) {
      const list = [];
      for (let i = 0; i < n; i++) if (follow[i]) { unset(i); skipped++; } else list.push(i);
      todo = Uint32Array.from(list);
    }
    if (skipped > before) skippedBy.push(`${p.name} ${Math.round((100 * (skipped - before)) / n)}%`);
    return {
      positions: p.geometry.attributes.position.array,
      normals: p.geometry.attributes.normal.array,
      footprint: p.footprint ?? 0,
      skyFootprint: p.skyFootprint ?? 0,
      bias: p.bias ?? LIGHTING.bias,
      seedBase: pi * 1e7,
      samples: skyCount(p),
      textured: textured[pi],
      out, todo, reuse,
    };
  });
  const texJobs = textures.map((t) => {
    const out = new SharedArrayBuffer(rawSize(t));
    const c = cached?.get(parts[t.pi].name);
    // A changed part's top-down texture keeps its unchanged texels when it
    // covers the same ground (parts with an atlas lay theirs out afresh).
    const sameBlock = t.block && !t.tris && c?.block && c.settings === partSettings[t.pi]
      && [t.block.x0, t.block.z0, t.block.texel, t.block.width, t.block.height, t.k].every((v, k) => v === c.block[k]);
    const reuse = (jobs[t.pi].reuse || sameBlock) && c.raw && c.raw.length === rawSize(t);
    let todo = null, atlasTodo = null;
    if (reuse) {
      new Uint8Array(out).set(c.raw);
      // Top-down texels, by any height the part has; atlas triangles, by
      // their corners' bounding sphere.
      const pos = parts[t.pi].geometry.attributes.position.array;
      let y0 = Infinity, y1 = -Infinity;
      for (let i = 1; i < pos.length; i += 3) { y0 = Math.min(y0, pos[i]); y1 = Math.max(y1, pos[i]); }
      if (t.block && quiet) todo = new Uint32Array(0);
      else if (t.block) {
        const { x0, z0, texel, width, height } = t.block, list = [];
        const memo = new Map();
        // The part's heights by 32 m square (the 3×3 round a texel bound the
        // surface over it: a ground of kilometres' relief is not one column).
        const G = 32, span = new Map();
        for (let i = 0; i < pos.length; i += 3) {
          const k = (Math.floor(pos[i] / G) + 32768) * 65536 + Math.floor(pos[i + 2] / G) + 32768, r = span.get(k);
          if (r) { r[0] = Math.min(r[0], pos[i + 1]); r[1] = Math.max(r[1], pos[i + 1]); } else span.set(k, [pos[i + 1], pos[i + 1]]);
        }
        const rangeAt = (x, z) => {
          let a = Infinity, b = -Infinity;
          const gx = Math.floor(x / G), gz = Math.floor(z / G);
          for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
            const r = span.get((gx + dx + 32768) * 65536 + gz + dz + 32768);
            if (r) { a = Math.min(a, r[0]); b = Math.max(b, r[1]); }
          }
          return a <= b ? [a, b] : [y0, y1];
        };
        for (let i = 0; i < width * height; i++) {
          const x = x0 + ((i % width) + 0.5) * texel, z = z0 + (Math.floor(i / width) + 0.5) * texel;
          const k = (Math.floor(x) + 32768) * 65536 + Math.floor(z) + 32768;
          let d = memo.get(k);
          if (d === undefined) { const [a, b] = rangeAt(x, z); memo.set(k, (d = dirty.column(Math.floor(x) + 0.5, Math.floor(z) + 0.5, a, b, 0.71))); }
          if (d) list.push(i);
        }
        todo = Uint32Array.from(list);
      }
      if (t.tris && quiet) atlasTodo = new Uint32Array(0);
      else if (t.tris) {
        const list = [];
        for (let i = 0; i < t.tris.length / 18; i++) {
          const f = i * 18;
          const cx = (t.tris[f + 6] + t.tris[f + 9] + t.tris[f + 12]) / 3, cy = (t.tris[f + 7] + t.tris[f + 10] + t.tris[f + 13]) / 3, cz = (t.tris[f + 8] + t.tris[f + 11] + t.tris[f + 14]) / 3;
          let r = 0;
          for (let v = 6; v < 15; v += 3) r = Math.max(r, Math.hypot(t.tris[f + v] - cx, t.tris[f + v + 1] - cy, t.tris[f + v + 2] - cz));
          if (dirty.point(cx, cy, cz, r)) list.push(i);
        }
        atlasTodo = Uint32Array.from(list);
      } else atlasTodo = new Uint32Array(0);
      if (!t.block) todo = new Uint32Array(0);
    } else new Uint8Array(out).fill(EMPTY); // samples no face covers
    return {
      ...t,
      positions: parts[t.pi].geometry.attributes.position.array,
      index: parts[t.pi].geometry.index.array,
      out, todo, atlasTodo,
    };
  });

  if (kept) console.log(`Light cache: ${kept} vertices of changed parts kept where they did not change.`);
  if (skipped) console.log(`Light: ${skipped} vertices on smoothed planes left to their plane's traced neighbours (${skippedBy.join(', ')}).`);
  const work = { v: 0, vAll: 0, t: 0, tAll: 0 };
  jobs.forEach((j, pi) => { const n = parts[pi].geometry.attributes.position.count; work.vAll += n; work.v += j.todo ? j.todo.length : n; });
  texJobs.forEach((t) => { const n = t.block ? t.block.width * t.block.height : 0; work.tAll += n; work.t += t.todo ? t.todo.length : n; });
  const reused = jobs.filter((j) => j.reuse).length;
  if (cached) console.log(`Light cache: ${reused} of ${parts.length} parts kept; tracing ${work.v} of ${work.vAll} vertices, ${work.t} of ${work.tAll} texels (checked in ${((Date.now() - cacheStart) / 1000).toFixed(1)} s).`);

  let tracedSamples = samples;
  if (work.v > 0 || work.t > 0 || texJobs.some((t) => !t.atlasTodo || t.atlasTodo.length)) {
    const solid = parts.filter((p) => !p.decal && !p.points && !p.thin);
    const merged = mergeGeometries(solid.map((p) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', p.geometry.attributes.position);
      g.setIndex(p.geometry.index);
      return g;
    }));
    const mergedAlbedo = new Float32Array(merged.attributes.position.count * 3);
    let o = 0;
    for (const p of solid) { mergedAlbedo.set(p.albedo, o); o += p.albedo.length; }
    const bvh = new MeshBVH(merged, { maxDepth: 64 });
    const scene = {
      positions: merged.attributes.position.array,
      index: merged.index.array,
      albedo: mergedAlbedo,
      bvh: MeshBVH.serialize(bvh, { cloneBuffers: false }),
    };
    // A batch: [kind, job, start, end], over the job's list of what to trace
    // when it has one, else over its vertices, texels or atlas triangles.
    const batches = [];
    jobs.forEach((j, pi) => {
      const count = j.todo ? j.todo.length : parts[pi].geometry.attributes.position.count;
      for (let s = 0; s < count; s += 2048) batches.push(['v', pi, s, Math.min(count, s + 2048)]);
    });
    texJobs.forEach((t, ti) => {
      const count = t.todo ? t.todo.length : t.block ? t.block.width * t.block.height : 0;
      for (let s = 0; s < count; s += 16384) batches.push(['t', ti, s, Math.min(count, s + 16384)]);
      const tris = t.atlasTodo ? t.atlasTodo.length : t.tris ? t.tris.length / 18 : 0;
      for (let s = 0; s < tris; s += 2048) batches.push(['a', ti, s, Math.min(tris, s + 2048)]);
    });
    // Each worker holds its own copy of the scene and its BVH: never start
    // more than three quarters of the machine's memory can hold.
    const sceneBytes = scene.positions.byteLength + scene.index.byteLength + scene.albedo.byteLength
      + scene.bvh.roots.reduce((a, r) => a + r.byteLength, 0) + (scene.bvh.index?.byteLength ?? 0);
    const perWorker = 2 * sceneBytes + 64 * 2 ** 20;
    const fit = Math.max(1, Math.floor((0.75 * totalmem() - process.memoryUsage().rss) / perWorker));
    const workers = Math.min(threads, fit);
    if (workers < threads) console.log(`Memory allows ${workers} of ${threads} workers (${(perWorker / 2 ** 20).toFixed(0)} MB each).`);
    const counter = new SharedArrayBuffer(4);
    const done = { v: 0, t: 0 };
    const cost = new Map(); // thread-seconds per part and shadow texture
    let lastReport = 0;
    const traceStart = Date.now();
    await Promise.all(Array.from({ length: workers }, () => new Promise((resolve, reject) => {
      const w = new Worker(new URL('./bake/worker.mjs', import.meta.url), {
        workerData: { scene, sun: S, samples, parts: jobs, textures: texJobs, batches, counter },
      });
      w.on('message', (m) => {
        if (m.kind !== 'a') done[m.kind] += m.done;
        const key = m.kind === 'v' ? parts[m.i].name : `${parts[texJobs[m.i].pi].name} (sun ${m.kind === 'a' ? 'atlas' : 'texture'})`;
        cost.set(key, (cost.get(key) ?? 0) + m.ms / 1000);
        if (Date.now() - lastReport > 1000) {
          lastReport = Date.now();
          process.stdout.write(`\rTracing ${((done.v / Math.max(1, work.v)) * 100).toFixed(0)}% of ${work.v} vertices, ${((done.t / Math.max(1, work.t)) * 100).toFixed(0)}% of ${work.t} texels`);
        }
      });
      w.on('error', reject);
      w.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`bake worker exited with ${code}`))));
    })));
    process.stdout.write('\n');
    console.log(`Traced in ${((Date.now() - traceStart) / 1000).toFixed(1)} s with ${samples} sky samples on ${workers} threads`);
    const sum = [...cost.values()].reduce((a, b) => a + b, 0);
    console.log(`Trace cost (thread-seconds): ${[...cost].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v.toFixed(0)} (${((100 * v) / sum).toFixed(0)}%)`).join(', ')}`);
    // What was kept was traced with at least as many samples as asked.
    if (reused) tracedSamples = Math.min(cachedSamples, samples);
  } else {
    console.log(`Reusing traced light (${cachedSamples} sky samples).`);
    tracedSamples = cachedSamples;
  }
  const fieldStart = Date.now();
  const light = {
    vertices: jobs.map((j, pi) => {
      const L = new Float32Array(j.out), c = parts[pi].copyLight;
      if (c) {
        const src = new Float32Array(jobs[parts.findIndex((q) => q.name === c.part)].out);
        if (c.weight) {
          for (let i = 0; i < c.index.length / 3; i++) {
            for (let k = 0; k < 5; k++) {
              let v = 0;
              for (let j = 0; j < 3; j++) v += c.weight[i * 3 + j] * src[c.index[i * 3 + j] * 5 + k];
              L[i * 5 + k] = v;
            }
          }
        } else for (let i = 0; i < c.index.length; i++) L.set(src.subarray(c.index[i] * 5, c.index[i] * 5 + 5), i * 5);
      }
      return L;
    }),
    // A texture nothing was traced in keeps its distance field.
    maps: texJobs.map((t) => (t.todo?.length === 0 && t.atlasTodo?.length === 0 && cached?.get(parts[t.pi].name)?.map)
      || shadowField(new Uint8Array(t.out), t.width, t.height, t.k)),
  };
  console.log(`Shadow fields in ${((Date.now() - fieldStart) / 1000).toFixed(1)} s`);
  {
    const chunks = [], meta = [];
    parts.forEach((p, pi) => {
      // An occluder's vertices are never traced (their light is zero): only
      // its shadow texture is kept.
      const own = !p.occluder;
      if (own) chunks.push(bytes(light.vertices[pi]));
      const ti = texOf[pi];
      const raw = ti >= 0 ? new Uint8Array(texJobs[ti].out) : null, map = ti >= 0 ? light.maps[ti] : null;
      if (raw) chunks.push(raw, map);
      const len = (own ? light.vertices[pi].byteLength : 0) + (raw?.length ?? 0) + (map?.length ?? 0);
      if (len % 4) chunks.push(new Uint8Array(4 - (len % 4)));
      if (own) chunks.push(bytes(fingerprints(p)));
      const b = ti >= 0 ? texJobs[ti].block : null;
      meta.push({ name: p.name, key: partKeys[pi], settings: partSettings[pi], count: own ? p.geometry.attributes.position.count : 0, raw: raw?.length ?? 0, map: map?.length ?? 0, fp: own,
        ...(cellOf(p) !== CELL_M ? { cells: cellOf(p) } : {}),
        block: b ? [b.x0, b.z0, b.texel, b.width, b.height, texJobs[ti].k] : null });
    });
    writeFileSync(CACHE, Buffer.concat(chunks));
    writeFileSync(CACHE_CELLS, packCells(cells));
    writeFileSync(CACHE_META, `${JSON.stringify({ settingsKey, albedoKey, samples: tracedSamples, parts: meta }, null, 2)}\n`);
  }

  // --- Export ----------------------------------------------------------------
  // Stored per vertex, 8 bits a component: COLOR_0 holds the albedo,
  // sRGB-encoded, and in A the n·S of faces whose sun visibility comes from
  // the part's shadow texture; _IRRADIANCE is sky + bounce, plus the shadowed
  // sun where the vertex carries it, divided by irradianceScale, as RGB
  // mantissas with a shared exponent in A (RGBE: value = m / 256 · 2^(e −
  // 128)), which keeps 1% steps from the darkest room to full sun. The
  // runtime shader decodes them per vertex, multiplies them out, adds fog and
  // tone-maps with `exposure` and `toe`.
  const sunRadiance = LIGHTING.sunColor.map((c) => c * LIGHTING.sunIntensity);
  const irradiance = parts.map((p, pi) => {
    const L = light.vertices[pi];
    const n = p.geometry.attributes.position.count;
    const ind = p.smooth ? (typeof p.smooth === 'number' ? smoothIndirect(p.geometry, L, p.smooth) : smoothIndirect(p.geometry, L, p.smooth.radius, p.smooth)) : null;
    const soft = p.soft ? smoothSoft(p.geometry, L, p.soft.radius, p.soft.cos) : null;
    const rgb = new Float32Array(n * 3), a = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const viaTexture = textured[pi]?.[i];
      if (soft && !viaTexture) { for (let c = 0; c < 3; c++) rgb[i * 3 + c] = soft[i * 4 + c] + sunRadiance[c] * soft[i * 4 + 3]; a[i] = 0; continue; }
      for (let c = 0; c < 3; c++) rgb[i * 3 + c] = (ind ? ind[i * 3 + c] : L[i * 5 + c]) + (viaTexture || p.surface === 'land' ? 0 : sunRadiance[c] * L[i * 5 + 3]);
      // Land: the sun's n·S with its shadow, apart from the sky's light, so that the shader's relief can tilt it.
      a[i] = viaTexture ? L[i * 5 + 4] : p.surface === 'land' ? L[i * 5 + 3] : 0;
      // Thatch: the lumps are smaller than the spacing of the vertices that
      // carry them, and a low sun along a slope flips their n·S between lit
      // and unlit from vertex to vertex, which reads as a patchwork of
      // triangles. Their n·S is drawn towards that of the unbent slope (the
      // normal's mean over the lumps), keeping some of the relief.
      if (viaTexture && p.slope) {
        const fx = p.slope[i * 4], fz = p.slope[i * 4 + 1], fy = Math.sqrt(Math.max(0, 1 - fx * fx - fz * fz));
        a[i] = 0.4 * a[i] + 0.6 * Math.max(0, fx * S[0] + fy * S[1] + fz * S[2]);
      }
    }
    return { rgb, a };
  });
  let peak = 0;
  for (const { rgb } of irradiance) for (let i = 0; i < rgb.length; i++) if (rgb[i] > peak) peak = rgb[i];
  const irradianceScale = Math.ceil(peak * 4) / 4 || 1;
  const u16 = (x) => Math.round(Math.min(1, Math.max(0, x)) * 65535);
  const packIrradiance = ({ rgb }) => packRGBE(rgb, irradianceScale);
  const packAlbedo = (alb, { a }) => {
    const out = new Uint8Array(a.length * 4);
    for (let i = 0; i < a.length; i++) {
      for (let c = 0; c < 3; c++) out[i * 4 + c] = Math.round(linearToSrgb(alb[i * 3 + c]) * 255);
      out[i * 4 + 3] = Math.round(Math.min(1, Math.max(0, a[i])) * 255);
    }
    return out;
  };
  // Land takes its albedo from the ground's images; its vertices hold the normal's x and z in place of a colour.
  const packLand = (nor, { a }) => {
    const out = new Uint8Array(a.length * 4);
    for (let i = 0; i < a.length; i++) {
      out[i * 4] = 8 * Math.round((nor[i * 3] * 0.5 + 0.5) * 31); out[i * 4 + 1] = 8 * Math.round((nor[i * 3 + 2] * 0.5 + 0.5) * 31); // 32 steps: it only lays patterns on the slope
      out[i * 4 + 3] = Math.round(Math.min(1, Math.max(0, a[i])) * 255);
    }
    return out;
  };
  /** Each textured vertex's place on its part's shadow texture, in texels. */
  const texels = (pi, t) => {
    const pos = parts[pi].geometry.attributes.position.array, uv = atlases[pi]?.uv, flags = textured[pi], out = new Float32Array(flags.length * 2);
    for (let i = 0; i < flags.length; i++) {
      if (flags[i] === 2) { out[i * 2] = uv[i * 2]; out[i * 2 + 1] = uv[i * 2 + 1]; }
      else if (flags[i]) { out[i * 2] = (pos[i * 3] - t.block.x0) / t.block.texel; out[i * 2 + 1] = (pos[i * 3 + 2] - t.block.z0) / t.block.texel; }
    }
    return out;
  };
  // A part with an atlas stores each textured vertex's texture coordinates
  // (_SUNUV); a top-down texture alone is addressed by x/z (bounds).
  const sunMaps = parts.map((p, pi) => {
    const ti = textures.findIndex((t) => t.pi === pi);
    if (ti < 0) return null;
    const t = textures[ti];
    const png = encodeGreyPng(light.maps[ti], t.width, t.height);
    if (!atlases[pi]) return { png, bounds: [t.block.x0, t.block.z0, t.width * t.block.texel, t.height * t.block.texel] };
    const at = texels(pi, t), out = new Uint16Array(at.length);
    for (let i = 0; i < at.length; i += 2) { out[i] = u16(at[i] / t.width); out[i + 1] = u16(at[i + 1] / t.height); }
    return { png, bounds: 'uv', uv: out, texel: p.atlas.texel };
  });

  // Sky and fog as radiance, tone-mapped at runtime like the ground: the sky
  // model's uniforms for the dome, the horizon's mean radiance for fog.
  const skyModel = createSky(S).model;
  const horizon = [0, 0, 0];
  for (let k = 0; k < 64; k++) {
    const a = (k / 64) * Math.PI * 2;
    const r = skyRadianceFrom(skyModel, [Math.cos(a), 0, Math.sin(a)]);
    for (let c = 0; c < 3; c++) horizon[c] += r[c] / 64;
  }
  const sky = {
    model: skyUniforms(skyModel),
    horizon,
    sunDisc: LIGHTING.sunColor.map((c) => c * LIGHTING.sunIntensity * 6),
  };

  // Outputs a site writes from the light itself (terrain v2's image tiles).
  const extra = afterLight ? await afterLight({
    moment: MOMENT, dir: `${OUT}/${MOMENT.id}`, base: `${DIR_ID}/${MOMENT.id}`, S, irradianceScale, sunRadiance,
    light: (name) => light.vertices[parts.findIndex((q) => q.name === name)],
    sunMap: (name) => { const ti = textures.findIndex((t) => parts[t.pi].name === name); return ti < 0 ? null : { map: light.maps[ti], ...textures[ti].block, k: textures[ti].k }; },
    feature: (key) => featureIndex.get(key),
  }) : null;

  const files = [];
  await MeshoptSimplifier.ready;
  const far = [], lone = []; // the far shapes, and the parts whose blocks go with them
  // A village out in a region is a group, and so a file, of its own (`town-…`).
  const own = [...new Set(parts.map((p) => p.group))].filter((g) => /^town-/.test(g)).sort().map((name) => ({ name, required: false }));
  for (const group of [...GROUPS, ...own]) {
    const file = `${DIR_ID}/${MOMENT.id}/${group.name}.glb`;
    const members = parts.map((p, pi) => ({ p, pi })).filter(({ p }) => p.group === group.name);
    const given = members.filter(({ p }) => farOf(p)).map(({ p, pi }) => {
      const m = sunMaps[pi], t = m && textures.find((q) => q.pi === pi), sun = Float32Array.from(irradiance[pi].a, (a, i) => (textured[pi]?.[i] ? a : 0));
      return { part: p, rgb: irradiance[pi].rgb, sun, uv: m ? texels(pi, t) : null, map: t ? light.maps[textures.indexOf(t)] : null, width: t?.width, height: t?.height, feature: vertexFeatures[pi] };
    });
    for (const name of new Set(given.map((g) => farOf(g.part)))) far.push(...farParts(given, { name, sunRadiance, exposure: LIGHTING.exposure }));
    if (!members.length) continue; // a site without this group (Machu Picchu has no town yet)
    const written = members.map(({ p, pi }) => ({
      ...p,
      attributes: {
        COLOR_0: p.surface === 'land' ? packLand(p.geometry.attributes.normal.array, irradiance[pi]) : packAlbedo(p.albedo, irradiance[pi]), _IRRADIANCE: packIrradiance(irradiance[pi]),
        _FEATURE: { array: vertexFeatures[pi], normalized: false },
        ...(sunMaps[pi]?.uv ? { _SUNUV: sunMaps[pi].uv } : {}),
        // Stone and plaster: the horizontal direction of the vertex normal,
        // the frame of the masonry pattern. The shader cannot take it from
        // the faces: positions quantized to a centimetre tilt a small
        // triangle's normal by up to a degree, and the pattern's coordinate
        // along the face, taken about the scene origin hundreds of metres
        // away, would jump by metres from one triangle to the next.
        ...(p.surface === 'stone' || p.surface === 'plaster' ? { _FACING: facingAttribute(p, vertexFeatures[pi]) } : {}),
        // A draped strip: each vertex's offset across it (drape.mjs), for widening far off.
        // Plants: what the shader draws at each vertex (vegetation/trees.mjs, FRAME).
        ...(p.frame ? { _FACING: Uint8Array.from(p.frame, (v) => Math.round(255 * Math.min(1, Math.max(0, v)))) } : {}),
        ...(p.decal && p.across ? { _FACING: Uint16Array.from(p.across, (v) => u16(v * 0.5 + 0.5)) } : {}),
        // Soil: steepness, gully floors, hollows and bare rock (terrain.mjs,
        // groundCover), which the pattern's cover follows.
        ...(p.surface === 'soil' ? { _COVER: Uint8Array.from(p.cover ?? Array.from({ length: p.geometry.attributes.position.count * 4 }, (_, i) => i % 4 === 0 ? p.geometry.attributes.normal.array[(i >> 2) * 3 + 1] : i % 4 === 2 ? 0.5 : 0), (v) => Math.round(Math.min(1, Math.max(0, v)) * 255)) } : {}),
        // Thatch: the slope's unbent fall line (pattern frame), the roof's wear
        // and its course coordinate (tools/bake/town/thatch.mjs, bakedMaterial.js).
        ...(p.slope ? { _SLOPE: Uint16Array.from(p.slope, (v, i) => u16(i % 4 < 2 ? v * 0.5 + 0.5 : i % 4 === 3 ? v / 64 : v)) } : {}),
      },
      sunMap: sunMaps[pi],
      far: farOf(p),
    }));
    // Blocks that go with the far shapes do without the shadow texture: its sun is added to their vertices' light.
    const alone = written.flatMap((w, k) => {
      if (!w.block?.own) return [];
      const { p, pi } = members[k], m = sunMaps[pi];
      if (!m) return [{ ...w, only: group.name }];
      const t = textures.find((q) => q.pi === pi), map = light.maps[textures.indexOf(t)], uv = texels(pi, t), rgb = Float32Array.from(irradiance[pi].rgb), R = 3;
      for (let i = 0; i < irradiance[pi].a.length; i++) {
        if (!textured[pi]?.[i] || !(irradiance[pi].a[i] > 0)) continue;
        let lit = 0, n = 0;
        for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) { const x = Math.round(uv[i * 2]) + a * 2, y = Math.round(uv[i * 2 + 1]) + b * 2; if (x >= 0 && y >= 0 && x < t.width && y < t.height) { n++; lit += map[y * t.width + x] >= 128; } }
        for (let c = 0; c < 3 && n; c++) rgb[i * 3 + c] += sunRadiance[c] * irradiance[pi].a[i] * (lit / n);
      }
      const { _SUNUV, ...attributes } = w.attributes;
      return [{ ...w, only: group.name, sunMap: null, attributes: { ...attributes, COLOR_0: packAlbedo(p.albedo, { a: new Float32Array(irradiance[pi].a.length) }), _IRRADIANCE: packIrradiance({ rgb }) } }];
    });
    const joins = Map.groupBy(alone, (w) => w.join ?? w);
    lone.push(...[...joins].map(([key, list]) => (typeof key === 'string' ? joinBlocks(list) : key)));
    const stats = await writeScene(`baked/${file}`, written, { moment: MOMENT.id, group: group.name });
    const size = statSync(`baked/${file}`).size;
    console.log(`Wrote baked/${file}: ${(size / 1e6).toFixed(1)} MB, ${stats.tiles} tiles, ${stats.triangles} triangles`
      + (stats.lodTriangles ? ` (+${stats.lodTriangles} in simplified levels)` : '') + (stats.floatTiles ? ` (${stats.floatTiles} unquantized)` : ''));
    // What stands in a region between its sites loads by the distance from it.
    const box = (IS_REGION ? /^town/ : /^town-/).test(group.name) ? new THREE.Box3() : null;
    for (const { p } of box ? members : []) box.union(new THREE.Box3().setFromBufferAttribute(p.geometry.attributes.position));
    // How high it reaches: from far over it, it need not be loaded (src/world.js).
    const top = group.name === 'terrain' ? null : Math.ceil(members.reduce((m, { p }) => { const a = p.geometry.attributes.position.array; for (let i = 1; i < a.length; i += 3) if (a[i] > m) m = a[i]; return m; }, -Infinity));
    files.push({ name: group.name, file, ...(top === null ? {} : { top }), required: group.required && !box, ...(group.wide ? { wide: true } : {}), ...(alone.length ? { streams: true } : {}), ...(box ? { box: { x0: Math.floor(box.min.x), x1: Math.ceil(box.max.x), z0: Math.floor(box.min.z), z1: Math.ceil(box.max.z) } } : {}), bytes: size });
  }
  // What stands in for the towns and the stops from afar, in one small file that stays (bake/far.mjs).
  if (far.length || lone.length) {
    const file = `${DIR_ID}/${MOMENT.id}/far.glb`;
    const stats = await writeScene(`baked/${file}`, [...far.map((p) => ({
      ...p,
      attributes: {
        COLOR_0: packAlbedo(p.albedo, { a: new Float32Array(p.feature.length) }), _IRRADIANCE: packIrradiance({ rgb: p.light }),
        _FEATURE: { array: p.feature, normalized: false },
      },
    })), ...lone], { moment: MOMENT.id, group: 'far' });
    const size = statSync(`baked/${file}`).size;
    files.push({ name: 'far', file, required: false, bytes: size });
    console.log(`Wrote baked/${file}: ${(size / 1e6).toFixed(1)} MB, ${stats.tiles} cells, ${stats.triangles} triangles (+${stats.lodTriangles} in simplified levels)`);
  }
  return {
    id: MOMENT.id,
    moment: { ...MOMENT },
    sun: { altitude: sun.altitude, azimuth: sun.azimuth, direction: S },
    lighting: { exposure: LIGHTING.exposure, toe: LIGHTING.toe, irradianceScale, sunRadiance, rock: values(TERRAIN).cover[SITE.rock === 'granite' ? 'rockGranite' : 'rockMetasediment'] },
    sky,
    origin: SITE.origin,
    spawn,
    groups: files,
    samples: tracedSamples,
    ...(extra ?? {}),
  };
}

const moments = [];
for (const m of MOMENTS) moments.push(await bakeMoment(m));
const groundEntry = ground ? writeGroundImages(ground, DIR_ID) : null;
const quickBake = moments.some((m) => m.samples < LIGHTING.skySamples);
writeFileSync(`${MANIFEST}.tmp`, `${JSON.stringify({
  site: IS_REGION ? { id: SITE.id, name: SITE.name, origin: SITE.origin, region: true, members: SITE.members, box: regionBox(SITE) }
    : { id: SITE.id, name: SITE.name, origin: SITE.origin, extent: SITE.extent },
  hash, quick: quickBake, builtAt: new Date().toISOString(), moments, ...(groundEntry ? { ground: groundEntry } : {}), features: featureTable,
}, null, 2)}\n`);
renameSync(`${MANIFEST}.tmp`, MANIFEST);
// Outputs of earlier layouts.
for (const f of ['baked/scene.glb', 'baked/scene.json', 'baked/light.bin', 'baked/light.json', 'baked/manifest.json']) rmSync(f, { force: true });
for (const m of MOMENTS) if (SITE.id === SITE_IDS[0]) rmSync(`baked/${m.id}`, { recursive: true, force: true });
console.log(`Wrote ${MANIFEST}, total ${((Date.now() - t0) / 1000).toFixed(1)} s`);
