// The baked scenes the viewer draws, and their streaming.
//
// A site outside any region is one scene, as the bake wrote it. A site in a
// region (REGIONS, src/shared/config.js) brings the whole land the region is
// part of (joinedRegions): every member's scene, placed at its offset in the
// common frame (siteFrame), and each region's corridor terrain round and
// between them. The home site and its corridor load at the start. A terrain
// whose blocks are among the far shapes (`streams`) is held while the camera
// is within some kilometres of it (TERRAIN); a member's other groups
// (town, vegetation, life) load, one group at a time, when the camera comes
// within LOAD_WITHIN of the member's near region, and are disposed of when
// it is beyond UNLOAD_BEYOND (measured from the ground up as well: from high
// over a town nothing of it is loaded). In place of what is not loaded, and of
// what is far, one small file a scene stands in, which stays (`far`,
// tools/bake/far.mjs). The roads go by the distance from its tile, and
// the corridor's while the camera is near the land between the tiles. Each scene keeps its own feature table,
// lighting and materials; vertices stay in their scene's own coordinates and
// three.js places them.
import * as THREE from 'three';
import { bakeDir, joinedMembers, joinedRegions, memberTile, regionBox, regionOf, SITE, SITES, siteFrame, TERRAIN_V2 } from './shared/config.js';
import { createHorizon } from './render/horizon.js';
import { createBakedMaterial, featureColorTexture, PATTERNS } from './render/bakedMaterial.js';
import { loadStones, stonesPending } from './render/stoneMap.js';
import { loadStraws, strawsPending } from './render/strawMap.js';
import { leavesPending, loadLeaves } from './render/leafMap.js';
import { loadGroundImages } from './render/groundImages.js';
import { landPending, loadLandscape } from './render/landscape.js';
import { redTexture } from './render/redMaps.js';
import { EVIDENCE_COLORS } from './render/evidence.js';
import { fetchFile } from './files.js';
import { EARTH, TOWN, values } from './shared/params/index.js';
import { createSurroundings } from './sky/index.js';

const manifests = import.meta.glob('../baked/*/manifest.json', { import: 'default' });
const sceneUrls = import.meta.glob('../baked/*/*/*.glb', { query: '?url', import: 'default', eager: true });

/** The region the page shows, or null; and the frame everything is drawn in. */
export const REGION = regionOf(SITE.id);
export const FRAME = REGION ?? SITE;
/** The boxes of the ground drawn, and the one that holds them all. */
export const BOXES = REGION ? joinedRegions(REGION).map(regionBox) : [];
export const LAND = REGION && { x0: Math.min(...BOXES.map((b) => b.x0)), x1: Math.max(...BOXES.map((b) => b.x1)), z0: Math.min(...BOXES.map((b) => b.z0)), z1: Math.max(...BOXES.map((b) => b.z1)) };
const earth = values(EARTH);
/** Drop below the camera's horizontal plane per m² of horizontal distance (refraction included). */
export const CURVATURE = (1 - earth.refraction) / (2 * earth.radius);

const LOAD_WITHIN = 2200; // m from a site's near region: its far shapes give way at 1 km (tools/bake/far.mjs)
// Coming fast, it starts so many seconds of flight ahead, at most at LOAD_MOST.
const LOAD_AHEAD = 12;
const LOAD_MOST = 8000;
const UNLOAD_BEYOND = 5000;
// The groups that every scene keeps once loaded; a terrain that streams does not.
const STAYS = new Set(['terrain', 'far']);
// m from a tile or a corridor within which its ground is loaded, and beyond which it is let go: its blocks give way to it at 7 km.
const TERRAIN = { within: 6000, beyond: 10000 };
// Once the camera is this far outside every site (m), the files of the others
// are fetched, so that they are at hand when their turn comes.
const FETCH_OUTSIDE = 400;
const FETCH_WITHIN = 16000; // … those within so many metres
// A group arriving in flight is set up in slices of so many ms, and one let
// go gives back so many buffers' worth of tiles a frame.
const SLICE = 4;
const RELEASE = 40;
// Exploring starts once the ground and walls within so many metres of the
// starting point can be walked on; the rest follows, nearest first, faster
// than anyone runs.
const FOOTING = 30;
// Small objects (the life layer) are drawn only near the camera: beyond this
// they cover a pixel or two. Tiles are hidden by the distance to their bounds.
// Trees beyond 4 km are a few pixels tall; the terrain's land-cover albedo
// carries the woods' colour there. A road beyond 2.5 km is half a pixel wide:
// the ground's own colour carries it, or the strip draped on it.
const CULL_DISTANCE = { life: 90, vegetation: 4000, roads: 2500 };
// The same for single parts: poles under a closed roof, thinner than a pixel from there (and seen through its simplified levels' seams);
// the far shapes of the rivers' boulders and of their shores, a pixel or two wide over a bed of the same colour, hundreds of cells from high up.
const CULL_PART = { 'streets-timber': 70, 'far-roads': 2000, 'far-roads-ground': 4500 };
// Terrain v2's forest (src/terrain2/vegetation/); ?t2veg=0 leaves it out, ground included.
const T2_VEGETATION = typeof location === 'undefined' || new URLSearchParams(location.search).get('t2veg') !== '0';
function releaseArray() { this.array = null; }
// The materials the bakes use (surface, shadow texture, decal), so that every
// site's shader programs exist before it is reached (src/render/programs.js).
// One missing here is compiled when its group arrives.
const VARIANTS = [['land', null, false, true], ['earth', 'top'], ['earth', 'top', false, true], ['soil', 'top'], ['soil'], ['soil', 'top', false, true], ['soil', null, false, true], [null, 'top'], [null], [null, null, true],
  ['stone', 'uv'], ['stone'], ['plaster', 'uv'], ['thatch', 'uv'], ['thatch'], ['foliage']];
/** Lets go of the main thread when a slice of `ms` is over: `const p = pause(); if (p) await p`. */
function slices(ms) {
  let from = performance.now();
  return () => (performance.now() - from < ms ? null : new Promise((resolve) => setTimeout(() => { from = performance.now(); resolve(); })));
}
/** Takes the members of `gone` out of the array, in place. */
function without(list, gone, of = (x) => x) {
  let k = 0;
  for (const x of list) if (!gone.has(of(x))) list[k++] = x;
  list.length = k;
}

/**
 * @param scene the THREE.Scene to add to
 * @param loader a GLTFLoader with the meshopt decoder
 * @param buildBVH (geometry, distance) => Promise, bounds trees built off the main thread, nearest first
 * @param wanted the moment asked for (?moment=), else each scene's first
 * @param prepare optional ([{ material, attributes: { name: size } }]) => Promise,
 *   called with the materials of a streamed group before its tiles are drawn
 *   (the viewer compiles their shader programs there)
 */
export async function createWorld({ scene, loader, buildBVH, wanted, prepare = null }) {
  let world = null; // (the stone and landscape maps may be drawn before it stands)
  const joined = REGION ? joinedRegions(REGION) : [];
  const ids = REGION ? [...joinedMembers(REGION), ...joined.map((r) => r.id)] : [SITE.id];
  // A site with terrain v2 loads the bake of the terrain asked for (baked/<id>-t2/; src/terrain2/), else the other.
  const manifestOf = (id) => manifests[`../baked/${bakeDir(id, TERRAIN_V2)}/manifest.json`] ?? manifests[`../baked/${bakeDir(id, !TERRAIN_V2)}/manifest.json`];
  const loaded = await Promise.all(ids.map((id) => manifestOf(id)?.() ?? null));
  if (!loaded[ids.indexOf(SITE.id)]) throw new Error(`No bake for site ${SITE.id}: run npm run bake`);
  const records = new Map();
  const tiles = new Map(); // `${scene}/${group}/${part}/${tile}` -> { levels, centre, radius, cull, box, cell? }
  // What stands in for some tiles from afar: a town's far shapes, or a block of
  // the land's tiles in one mesh. The viewer draws the one or the others.
  const cells = new Map(); // `${scene}/${cell}` -> { tiles: Set, by: the tile that stands in, or null, far, on, off }
  const cellOf = (key) => cells.get(key) ?? cells.set(key, { tiles: new Set(), by: null, far: Infinity, on: false, off: false }).get(key);
  const colliders = [], solids = [], pickables = [], coarse = [];
  // What the land hides (src/render/horizon.js), from every scene's terrain.
  const horizon = createHorizon(LAND ?? { x0: -SITE.extent / 2, x1: SITE.extent / 2, z0: -SITE.extent / 2, z1: SITE.extent / 2 }, CURVATURE);
  const onHorizon = new Set(); // the terrain tiles it knows: it keeps them when their ground is let go
  const bounds = new THREE.Box3();
  let exposure = null, evidenceMix = 0;

  ids.forEach((id, k) => {
    const manifest = loaded[k];
    if (!manifest) { console.warn(`No bake for ${id}: run npm run bake`); return; }
    const info = manifest.moments.find((m) => m.id === wanted) ?? manifest.moments[0];
    const site = SITES[id] ?? null;
    const frame = site ? siteFrame(id, REGION) : { x: 0, z: 0, scaleX: 1 };
    const root = new THREE.Group();
    root.name = id;
    root.position.set(frame.x, 0, frame.z);
    root.scale.set(frame.scaleX, 1, 1);
    root.matrixAutoUpdate = false;
    root.updateMatrix();
    root.updateMatrixWorld(true);
    scene.add(root);
    const table = manifest.features ?? [];
    // Scenes with masonry need the stone maps.
    if (table.some((e) => ['terrace', 'house', 'fitted', 'road'].includes(e.pattern))) loadStones(() => { if (world) world.changed = true; });
    loadStraws(() => { if (world) world.changed = true; });
    loadLeaves(() => { if (world) world.changed = true; });
    // The near region and the tile in the drawn frame (a site's), for streaming and the active site.
    const box = (b) => b && { x0: frame.x + frame.scaleX * b.x0, x1: frame.x + frame.scaleX * b.x1, z0: frame.z + b.z0, z1: frame.z + b.z1 };
    records.set(id, {
      id, site, manifest, info, frame, root, table,
      featureColors: featureColorTexture(table, (e) => EVIDENCE_COLORS[e.evidence] ?? [1, 1, 1], (e) => PATTERNS[e.pattern] ?? 0),
      ground: info.terrain2 ? null : loadGroundImages(manifest.ground), // terrain v2 has its own
      places: placesOf(table),
      materials: new Map(),
      groups: new Map(info.groups.map((g) => [g.name, { def: site && g.box ? { ...g, box: box(g.box) } : g, state: 'idle', root: null, meshes: [], tiles: [], own: [] }])),
      near: site ? box(site.near) : null,
      tile: site ? (REGION ? memberTile(id, REGION) : box({ x0: -site.extent / 2, x1: site.extent / 2, z0: -site.extent / 2, z1: site.extent / 2 })) : regionBox(joined.find((r) => r.id === id)), // (a corridor's box)
      distance: 0, reach: 0,
    });
  });
  const home = records.get(SITE.id);
  loadLandscape(home.info.sun.direction, () => { if (world) world.changed = true; });
  exposure = home.info.lighting.exposure;
  // Terrain v2: the ground drawn by a clipmap from image tiles, in place of the terrain group.
  // Its code (and the addresses of its thousands of tiles) loads only where it is used.
  for (const rec of records.values()) {
    if (!rec.info.terrain2) continue;
    const [{ createTerrain2 }, { createVegetation }] = await Promise.all([import('./terrain2/index.js'), import('./terrain2/vegetation/index.js')]);
    rec.terrain2 = createTerrain2({ info: rec.info, root: rec.root, frame: rec.frame, featureColors: rec.featureColors, curvature: CURVATURE, rock: rec.info.lighting.rock, scene: rec.id, vegetation: T2_VEGETATION, horizon });
    rec.terrain2.materials.forEach((m, i) => { m.uniforms.exposure.value = exposure; rec.materials.set(`terrain2:${i}`, m); });
    rec.vegetation = T2_VEGETATION ? createVegetation({ info: rec.info, root: rec.root, curvature: CURVATURE, featureColors: rec.featureColors, tileUrl: rec.terrain2.tileUrl }) : null;
    if (rec.vegetation) {
      const add = (m, i) => { m.uniforms.exposure.value = exposure; m.uniforms.evidenceMix.value = evidenceMix; rec.materials.set(`vegetation:${i}`, m); };
      rec.vegetation.materials.forEach(add);
    }
    colliders.push(rec.terrain2.object);
    pickables.push(rec.terrain2.object);
  }

  // The far land, the clouds and the mist (src/sky/), in a region's frame; loaded once exploring has begun.
  const beyond = REGION ? createSurroundings({ scene, curvature: CURVATURE, lighting: home.info.lighting, sunDirection: home.info.sun.direction, evidence: EVIDENCE_COLORS }) : null;
  beyond?.materials.forEach((m, i) => { m.uniforms.exposure.value = exposure; home.materials.set(`sky:${i}`, m); });

  // Parts with a shadow texture get their own material carrying it.
  function materialFor(rec, o, own) {
    const { sunMap, sunTexel = null, part, surface = null, decal = false } = o.userData;
    const key = `${sunMap ? part : ''}|${surface ?? ''}${decal ? '|decal' : ''}`;
    if (!rec.materials.has(key)) {
      // sunMap: the top-down texture's bounds, or 'uv' for a sun atlas whose
      // vertices carry their texture coordinates.
      const map = sunMap ? { texture: o.material.map, bounds: Array.isArray(sunMap) ? sunMap : null, texel: sunTexel } : null;
      const material = createBakedMaterial({ ...rec.info.lighting, sunDirection: rec.info.sun.direction }, map, rec.featureColors,
        TOWN.street.stoneSize.value, surface, rec.frame, CURVATURE, decal, rec.ground);
      material.uniforms.evidenceMix.value = evidenceMix;
      material.uniforms.exposure.value = exposure;
      // Terrain v2's forest: its crowns' shadows on the built parts near it.
      rec.terrain2?.attachCrowns(material);
      rec.materials.set(key, material);
      if (sunMap) own.push(key);
    }
    return rec.materials.get(key);
  }

  // The scenes are placed by an offset and a scale alone, and so are their
  // quantized tiles, whose positions are read as stored (normalized integers).
  function addToHorizon(o, box) {
    const a = o.geometry.getAttribute('position'), e = o.matrixWorld.elements;
    const array = a.isInterleavedBufferAttribute ? a.data.array.subarray(a.offset) : a.array;
    const unit = !a.normalized ? 1 : 1 / { Int16Array: 32767, Uint16Array: 65535, Int8Array: 127, Uint8Array: 255 }[array.constructor.name];
    // The mesh is a grid: its spacing follows from its area and count.
    const spacing = Math.sqrt(((box.x1 - box.x0) * (box.z1 - box.z0)) / a.count);
    horizon.add(array, a.isInterleavedBufferAttribute ? a.data.stride : a.itemSize, { x: e[0] * unit, y: e[5] * unit, z: e[10] * unit }, { x: e[12], y: e[13], z: e[14] }, spacing);
  }

  // collide: 'ground' meshes carry the player; 'solid' ones also block
  // sideways movement. Every full-detail tile gets a bounds tree, built in
  // workers; ground and buildings join collision once theirs is ready.
  // A group streamed in while the player moves is set up a few milliseconds
  // at a time (SLICE), then joins the scene with its tiles
  // held back (`pending`); the viewer lets them be drawn a few megabytes a
  // frame (world.pending), so their upload to the GPU does not land in one
  // frame. The first load shows everything at once, behind the loading card.
  // Resolves once the group is in the scene; its bounds trees follow (world.trees).
  async function addGroup(rec, gltf, entry, streamed) {
    const pause = streamed ? slices(SLICE) : () => null;
    const group = entry.def.name;
    const root = gltf.scene;
    root.name = `${rec.id}/${group}`;
    // The scene is static: compute its matrices once.
    root.traverse((o) => { o.matrixAutoUpdate = false; o.updateMatrix(); });
    root.visible = false; // until every tile is set up
    rec.root.add(root);
    root.updateMatrixWorld(true);
    entry.root = root;
    const meshes = [];
    root.traverse((o) => { if (o.isMesh) meshes.push(o); });
    const counted = new Set(), held = [];
    for (const o of meshes) {
      const p = pause();
      if (p) await p;
      for (const [stored, name] of [['irradiance', 'irradiance'], ['feature', 'feature'], ['sunuv', 'sunUv'], ['cover', 'cover'], ['slope', 'slope'], ['facing', 'facing']]) {
        // Simplified levels share the tile's attributes, already renamed.
        if (!o.geometry.getAttribute(`_${stored}`)) continue;
        o.geometry.setAttribute(name, o.geometry.getAttribute(`_${stored}`));
        o.geometry.deleteAttribute(`_${stored}`);
      }
      // Only the GPU needs the shading attributes: their arrays are let go
      // once uploaded (position, index and feature stay, for collision and
      // picking).
      for (const name of ['color', 'irradiance', 'sunUv', 'cover', 'slope', 'facing']) {
        const a = o.geometry.getAttribute(name);
        if (a && !a.isInterleavedBufferAttribute) a.onUpload(releaseArray);
      }
      const material = materialFor(rec, o, entry.own);
      o.material.dispose();
      o.material = material;
      o.userData.scene = rec.id;
      entry.meshes.push(o);
      const { part, tile: key, lod = 0, far = 0 } = o.userData;
      const id = `${rec.id}/${group}/${part}/${key}`;
      let t = tiles.get(id);
      if (!t) {
        o.geometry.computeBoundingSphere();
        const s = o.geometry.boundingSphere;
        const centre = s.center.clone().applyMatrix4(o.matrixWorld);
        o.geometry.computeBoundingBox();
        bounds.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
        tiles.set(id, (t = { levels: [], water: part === 'river-water', bytes: 0, centre, radius: s.radius * o.matrixWorld.getMaxScaleOnAxis(), cull: o.userData.until ?? CULL_PART[part] ?? CULL_DISTANCE[group] ?? Infinity,
          box: { x0: bounds.min.x, x1: bounds.max.x, z0: bounds.min.z, z1: bounds.max.z, top: bounds.max.y, foot: bounds.min.y } }));
        entry.tiles.push(id);
        const { cell, stands } = o.userData;
        if (cell) (t.cell = cellOf(`${rec.id}/${cell}`)).tiles.add(t);
        if (stands) { t.stands = cellOf(`${rec.id}/${stands}`); Object.assign(t.stands, { by: t, far: o.userData.far }); }
      }
      t.levels[lod] = { o, far: lod ? far : 0 };
      o.userData.at = t.centre; // the draw order goes by it (src/main.js)
      if (lod === 0 && group === 'terrain' && !o.userData.stands && o.userData.collide === 'ground' && !onHorizon.has(id)) { onHorizon.add(id); addToHorizon(o, t.box); }
      if (streamed) {
        o.visible = false;
        if (!t.pending) { t.pending = true; held.push(t); }
      }
      for (const a of [...Object.values(o.geometry.attributes), o.geometry.index]) {
        // Simplified levels share the tile's vertex attributes: count each array once.
        if (a?.array && !counted.has(a.array)) { counted.add(a.array); t.bytes += a.array.byteLength; }
      }
      // Simplified levels are only drawn; collision and picking use the tile.
      if (lod > 0) continue;
      if (o.userData.stands) {
        // The land's blocks give its height, to a few metres, where its own ground is not loaded.
        if (/(^|\/)(terrain|town-[^/]*)\//.test(o.userData.stands)) buildBVH(o.geometry, 1e6 + distanceTo(t.box, eye.x, eye.z)).then(() => { if (entry.root === root) coarse.push(o); });
        continue;
      }
      const collide = o.userData.collide;
      const distance = distanceTo(t.box, eye.x, eye.z);
      world.trees++;
      const tree = buildBVH(o.geometry, distance).then(() => {
        world.trees--;
        if (entry.root !== root) return; // unloaded meanwhile
        pickables.push(o);
        if (collide) colliders.push(o);
        if (collide === 'solid') solids.push({ o, centre: t.centre, radius: t.radius });
      });
      if (!streamed && distance < FOOTING) footing.push(tree);
    }
    for (const id of entry.tiles) { const t = tiles.get(id); t.levels = t.levels.filter(Boolean); }
    root.visible = true;
    entry.state = 'loaded';
    if (held.length) {
      // The group's shader programs first, then its shadow textures, one at a
      // time (a sun atlas can be 4096 × 3000 texels), then the tiles.
      const variants = new Map(), maps = new Set();
      for (const o of entry.meshes) {
        if (variants.has(o.material)) continue;
        variants.set(o.material, Object.fromEntries(Object.entries(o.geometry.attributes).map(([name, a]) => [name, a.itemSize])));
        const texture = o.material.uniforms.sunMap.value;
        if (texture?.image?.width > 1) maps.add(texture);
      }
      Promise.resolve(prepare?.([...variants].map(([material, attributes]) => ({ material, attributes })))).catch((e) => console.warn('prepare', e)).then(() => {
        if (entry.root !== root) return;
        world.pending.push(...[...maps].map((texture) => ({ texture, bytes: texture.image.width * texture.image.height })), ...held);
      });
    }
  }

  async function loadGroup(rec, name, streamed = true) {
    const entry = rec.groups.get(name);
    if (!entry || entry.state !== 'idle') return;
    entry.state = 'loading';
    const file = entry.bytes ?? fetchGroup(entry);
    if (name === 'terrain') await rec.ground?.loaded;
    const bytes = await file;
    entry.bytes = null;
    // Where that failed, another try, whose error says why.
    const gltf = bytes ? await loader.parseAsync(bytes, '') : await loader.loadAsync(sceneUrls[`../baked/${entry.def.file}`]);
    if (streamed) {
      // The shadow images' one channel, taken out in a worker.
      const maps = new Map();
      gltf.scene.traverse((o) => { if (o.material?.map) maps.set(o.material.map, null); });
      await Promise.all([...maps.keys()].map(async (map) => maps.set(map, await redTexture(map))));
      gltf.scene.traverse((o) => { if (o.material?.map && maps.has(o.material.map)) o.material.map = maps.get(o.material.map); });
    }
    await addGroup(rec, gltf, entry, streamed);
    world.changed = true;
  }

  /** A group's file, fetched in a worker: a promise of its bytes, kept with the group until it is set up. */
  function fetchGroup(entry, onBytes) {
    return (entry.bytes = fetchFile(sceneUrls[`../baked/${entry.def.file}`], entry.def.bytes, onBytes));
  }

  // The files of a site the camera may be on its way to.
  function fetchAhead(rec) {
    for (const [name, entry] of rec.groups) {
      if (stays(rec, name) || entry.state !== 'idle' || entry.bytes || queue.some((q) => q.rec === rec && q.name === name)) continue;
      fetchGroup(entry);
    }
  }

  function unloadGroup(rec, name) {
    const entry = rec.groups.get(name);
    if (!entry || entry.state !== 'loaded') return;
    entry.state = 'idle';
    rec.root.remove(entry.root);
    const gone = new Set(entry.meshes);
    without(colliders, gone);
    without(pickables, gone);
    without(solids, gone, (s) => s.o);
    const goneTiles = new Set(entry.tiles.map((id) => tiles.get(id)));
    const goneMaps = new Set(entry.own.map((key) => rec.materials.get(key)?.uniforms.sunMap.value));
    world.pending = world.pending.filter((t) => !goneTiles.has(t) && !goneMaps.has(t.texture));
    for (const id of entry.tiles) { const t = tiles.get(id); t.cell?.tiles.delete(t); tiles.delete(id); }
    for (const o of entry.meshes) { o.userData.gone = true; o.geometry.boundsTree = null; released.push(o.geometry); }
    // Materials made for this group's parts, with their shadow textures.
    for (const key of entry.own) {
      const m = rec.materials.get(key);
      m.uniforms.sunMap.value.dispose();
      m.dispose();
      rec.materials.delete(key);
    }
    Object.assign(entry, { root: null, meshes: [], tiles: [], own: [] });
    world.changed = true;
  }

  const released = []; // geometries let go, disposed of a few a frame

  // How far the camera is from what a group holds: a site's from its near
  // region, or, where the group reaches over the whole tile (the roads,
  // `wide`), from the tile; the corridor's from the land between the sites, and from
  // the stops that stand there (`box`).
  // Its height over what the group holds counts too. The far shapes come before what they stand in for.
  // On a flight to a place (`goal`) the place counts like the camera's own.
  const away = (rec, name) => {
    const def = rec.groups.get(name)?.def;
    if (name === 'far') return Math.min(rec.distance, rec.reach) / 2;
    if (name === 'terrain') return Math.min(...[eye, goal].map((p) => (p ? distanceTo(rec.tile, p.x, p.z) : Infinity)));
    const from = (p) => Math.hypot(distanceTo(def?.box ?? (def?.wide && rec.site ? rec.tile : rec.near), p.x, p.z), Math.max(0, p.y - (def?.top ?? Infinity)));
    const between = !rec.site && !def?.box; // the land between the sites is no box: its distance is known for the camera only
    const here = between ? Math.hypot(rec.distance, Math.max(0, eye.y - (def?.top ?? Infinity))) : from(eye);
    return goal && !between ? Math.min(here, from(goal)) : here;
  };
  // Streaming: one group at a time, nearest site first; the next one's file is fetched meanwhile.
  const queue = [];
  let pumping = false;
  async function pump() {
    if (pumping) return;
    pumping = true;
    try {
      while (queue.length) {
        queue.sort((a, b) => away(a.rec, a.name) - away(b.rec, b.name));
        const { rec, name } = queue.shift();
        if (!stays(rec, name) && away(rec, name) > (name === 'terrain' ? TERRAIN.beyond : UNLOAD_BEYOND) && rec !== home) continue;
        const loading = loadGroup(rec, name), after = queue[0];
        if (after) { const entry = after.rec.groups.get(after.name); if (entry.state === 'idle' && !entry.bytes) fetchGroup(entry); }
        await loading;
      }
    } finally { pumping = false; }
  }
  const enqueue = (rec, name) => {
    if (rec.groups.get(name)?.state === 'idle' && !queue.some((q) => q.rec === rec && q.name === name)) queue.push({ rec, name });
    pump();
  };

  const distanceTo = (b, x, z) => (b ? Math.hypot(Math.max(0, b.x0 - x, x - b.x1), Math.max(0, b.z0 - z, z - b.z1)) : Infinity);
  const sites = [...records.values()].filter((r) => r.site);
  const corridor = REGION ? records.get(REGION.id) ?? null : null; // the home site's
  const corridors = joined.map((r) => records.get(r.id)).filter(Boolean);
  const stays = (rec, name) => STAYS.has(name) && !(REGION && rec.groups.get(name)?.def.streams);
  const eye = { x: 0, y: 0, z: 0 }; // where the camera was last known to be
  let goal = null; // where a flight is about to end
  const footing = []; // bounds trees round the starting point, during the first load

  world = {
    records, tiles, cells, colliders, coarse, solids, pickables, home, corridor, corridors, horizon,
    /** Set when groups come or go (the minimap redraws). */
    changed: false,
    /** Streamed tiles held back until the viewer lets them be drawn (`pending`, `bytes`), after their group's shadow textures ({ texture, bytes }). */
    pending: [],
    /** Bounds trees still being built: their tiles are drawn, but not yet walked on or picked. */
    trees: 0,
    /** The site whose tile holds (x, z), else the nearest. */
    active: home,

    /**
     * The first load: the home site's required groups and the corridor
     * (progress: (fraction) => void), then in the background the other
     * members' terrain and whatever is near `p` (the spawn point). The files
     * are fetched together and each is set up as it comes in, so that the
     * line does not wait for the processor, nor the processor for the line.
     */
    async start(progress, p) {
      const first = [...home.info.groups.filter((g) => g.required).map((g) => [home, g]),
        ...(corridor ? corridor.info.groups.filter((g) => g.required).map((g) => [corridor, g]) : [])];
      const total = first.reduce((s, [, g]) => s + g.bytes, 0);
      const got = first.map(() => 0);
      Object.assign(eye, { x: p.x, y: 0, z: p.z });
      const files = first.map(([rec, g], i) => fetchGroup(rec.groups.get(g.name), (n) => { got[i] = n; progress(got.reduce((s, x) => s + x) / total); }));
      // The line is free again before the last of them is set up: on to the home site's next group.
      const next = home.info.groups.find((g) => !g.required);
      if (next) Promise.all(files).then(() => fetchGroup(home.groups.get(next.name)));
      // Terrain v2's tiles round the starting point come in beside them.
      const at = world.toLocal(home, p.x, p.z), ground = home.terrain2?.ready(at);
      await Promise.all(first.map(([rec, g]) => loadGroup(rec, g.name, false)));
      await Promise.all(footing);
      footing.length = 0;
      await ground;
      // Near things first (the queue goes by distance), and every member's terrain.
      world.update(p);
      for (const name of STAYS) for (const rec of records.values()) if (stays(rec, name)) enqueue(rec, name);
    },

    /**
     * Streaming and the active site, for the camera at `p` (null: as last
     * time) moving at `speed` m/s: fast, the next site starts to load earlier.
     * `ahead`: the point { x, y, z } a flight is about to pass or end at, or
     * null; `end`: where it will end, whose files are fetched at once.
     */
    update(p, speed = 0, ahead = null, end = null) {
      goal = ahead;
      const within = Math.min(LOAD_MOST, Math.max(LOAD_WITHIN, speed * LOAD_AHEAD)), beyond = Math.max(UNLOAD_BEYOND, within + 1500);
      const outside = sites.every((r) => r.distance > FETCH_OUTSIDE);
      if (p) {
        eye.x = p.x; eye.y = p.y ?? 0; eye.z = p.z;
        for (const rec of sites) rec.distance = distanceTo(rec.near, p.x, p.z);
        for (const rec of corridors) rec.reach = distanceTo(rec.tile, p.x, p.z);
        let best = null, bestD = Infinity;
        for (const rec of sites) {
          const d = rec.reach = distanceTo(rec.tile, p.x, p.z);
          if (d < bestD) { best = rec; bestD = d; }
        }
        for (const rec of corridors) rec.distance = Math.max(rec.reach, ...sites.map(({ tile: t }) => Math.min(p.x - t.x0, t.x1 - p.x, p.z - t.z0, t.z1 - p.z)));
        if (best) world.active = best;
      }
      for (const rec of [...sites, ...corridors]) {
        for (const [name, entry] of rec.groups) {
          if (!REGION) { enqueue(rec, name); continue; } // a lone site: everything, once
          if (stays(rec, name)) continue;
          const [near, far] = name === 'terrain' ? [TERRAIN.within + speed * LOAD_AHEAD, TERRAIN.beyond + speed * LOAD_AHEAD] : [within, beyond], d = away(rec, name);
          if (d < near) enqueue(rec, name);
          else if (d > far && entry.state === 'loaded') unloadGroup(rec, name);
        }
        if (REGION && rec.site && ((outside && rec !== world.active && rec.distance < FETCH_WITHIN) || (end && distanceTo(rec.near, end.x, end.z) < LOAD_WITHIN))) fetchAhead(rec);
      }
    },

    /** Before each frame: terrain v2's rings follow the camera (`hide`: not drawn where the land hides the whole tile). */
    frame(camera, renderer, hide = true) {
      for (const g of released.splice(0, RELEASE)) g.dispose();
      for (const rec of records.values()) {
        rec.terrain2?.update(camera, renderer, hide ? horizon : null);
        rec.vegetation?.update(camera, renderer, hide ? horizon : null);
      }
      beyond?.update(camera, hide ? horizon : null);
    },

    /** Whether what lies beyond the scenes is drawn (the minimap goes without). */
    set beyondShown(on) { if (beyond) beyond.group.visible = on; },
    /** Loads what lies beyond the scenes: the far land, the clouds and the mist. */
    async loadBeyond() {
      const got = await beyond?.load().catch((e) => { console.warn('far land', e); return null; });
      if (!got) return;
      // Its images join the uploads' queue, one a frame; then it shows.
      world.pending.push(...got.textures.map((texture) => ({ texture, bytes: texture.image.width * texture.image.height * 4 })), { shown: () => { got.show(); world.changed = true; }, bytes: 0 });
    },

    /** Whether all that loads near the camera's last known place is there and can be walked on. */
    loadedHere() {
      if (world.trees) return false;
      for (const rec of records.values()) for (const [name, entry] of rec.groups) if (entry.state !== 'loaded' && away(rec, name) < (name === 'terrain' ? TERRAIN.within : LOAD_WITHIN)) return false;
      return true;
    },

    /** Distance from (x, z) to the nearest site's near region, m (0 inside one). */
    nearestNear(x, z) {
      return Math.min(...sites.map((r) => distanceTo(r.near, x, z)));
    },

    /** The scene record a mesh belongs to. */
    sceneOf(o) { return records.get(o.userData.scene); },

    /** A site-local point (x, z) of record `rec` in the drawn frame, and back. */
    toFrame(rec, x, z) { return { x: rec.frame.x + rec.frame.scaleX * x, z: rec.frame.z + z }; },
    toLocal(rec, x, z) { return { x: (x - rec.frame.x) / rec.frame.scaleX, z: z - rec.frame.z }; },

    /** Where a site's visitors start: { x, z, yaw } in the drawn frame. */
    spawnOf(id) {
      const rec = records.get(id);
      const s = rec.info.spawn ?? { x: 0, z: 0, yaw: Math.PI * 0.75 };
      return { ...world.toFrame(rec, s.x, s.z), yaw: s.yaw };
    },

    /**
     * Stand-ins for every material the bakes use, for `prepare`: those the
     * home site and the corridor are drawn with, or the `others`, which
     * the way to another site needs.
     */
    variants(others = false) {
      const texture = new THREE.DataTexture(new Uint8Array(4), 1, 1);
      texture.needsUpdate = true;
      const blank = { albedo: texture, cover: texture, x0: 0, z0: 0, spacing: 1, near: true };
      const list = [];
      const made = (rec) => VARIANTS.forEach(([surface, map, decal = false, ground = false]) => {
        // Terrain v2 has its own ground, and the crowns' shadows on what stands on it; the corridor has only ground.
        if (rec.terrain2 ? ground : !rec.site && !ground) return;
        const material = createBakedMaterial({ ...home.info.lighting, sunDirection: home.info.sun.direction }, map ? { texture, bounds: map === 'top' ? [0, 0, 1, 1] : null } : null,
          home.featureColors, TOWN.street.stoneSize.value, surface, home.frame, CURVATURE, decal, ground ? blank : null);
        rec.terrain2?.attachCrowns(material);
        list.push({ material, attributes: { position: 3 } });
      });
      for (const rec of records.values()) {
        if (!rec.site || (rec === home) === others) continue;
        made(rec);
        // Terrain v2's rings and its forest, which are made with their scene.
        if (rec.terrain2) list.push({ material: rec.terrain2.materials[0], attributes: { position: 3 } });
        rec.vegetation?.materials.forEach((material, i) => list.push({ material, attributes: rec.vegetation.attributes[i] }));
      }
      if (!others) list.push(...(beyond?.variants() ?? []));
      // The corridor's.
      if (!others && corridor && home.terrain2) made(corridor);
      return list;
    },

    /** How finely terrain v2's forest is drawn, against its distances for 720 lines (src/render/quality.js). */
    setDetail(k) { for (const rec of records.values()) rec.vegetation?.setDetail(k); beyond?.setDetail(k); },

    /** Every material of every scene. */
    *materials() { for (const rec of records.values()) yield* rec.materials.values(); },
    setExposure(e) { exposure = e; for (const m of world.materials()) m.uniforms.exposure.value = e; },
    setEvidence(mix) { evidenceMix = mix; for (const m of world.materials()) m.uniforms.evidenceMix.value = mix; },

    /**
     * Work still in flight, for automated checks (tools/review/shoot.mjs):
     * groups queued or loading, streamed tiles not yet drawn, bounds
     * trees being built, terrain v2 tiles and vegetation chunks wanted. 0
     * once streaming has settled round the camera (world.update must have
     * seen its position).
     */
    busy() {
      let n = queue.length + world.pending.length + world.trees + (stonesPending() ? 1 : 0) + (strawsPending() ? 1 : 0) + (leavesPending() ? 1 : 0) + (landPending() ? 1 : 0) + (beyond?.loading ? 1 : 0);
      for (const rec of records.values()) {
        for (const e of rec.groups.values()) if (e.state === 'loading') n++;
        n += (rec.terrain2?.stats().pending ?? 0) + (rec.vegetation?.stats().pending ?? 0);
      }
      return n;
    },

    /** What terrain v2 and its forest are at, for checks: { id: { terrain2, vegetation } }. */
    terrain2Stats() {
      return Object.fromEntries([...records.values()].filter((r) => r.terrain2).map((r) => [r.id, { terrain2: r.terrain2.stats(), vegetation: r.vegetation?.stats() }]));
    },

    /** Groups loaded, by scene, for checks: { id: [names] }. */
    loadedGroups() {
      return Object.fromEntries([...records.values()].map((r) => [r.id, [...r.groups].filter(([, e]) => e.state === 'loaded').map(([n]) => n)]));
    },
  };
  return world;
}

/**
 * Areas of a feature table with an article (surveyed kanchas, buildings and
 * platforms, and places a part marked out), smallest first, with their
 * bounds, in the scene's own coordinates.
 */
function placesOf(table) {
  return table.filter((e) => e.ring && e.article).map((e) => {
    const r = e.ring;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, area = 0;
    for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
      x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); z0 = Math.min(z0, r[i + 1]); z1 = Math.max(z1, r[i + 1]);
      area += (r[j] - r[i]) * (r[j + 1] + r[i + 1]);
    }
    return { entry: e, ring: r, x0, x1, z0, z1, area: Math.abs(area / 2) };
  }).sort((a, b) => a.area - b.area);
}
