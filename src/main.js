import { WATER_ROUND, waterTime } from './render/bakedMaterial.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { acceleratedRaycast, computeBoundsTree } from 'three-mesh-bvh';
import { frameToLonLat, joinedMembers, lonLatToFrame, SITE, SITES } from './shared/config.js';
import { GLIDE, planGlide } from './player/glide.js';
import { planRoute, roadGraph, ROUTE } from './player/route.js';
import INCA_ROADS, { heights as ROAD_HEIGHTS } from 'virtual:inca-roads';
import { createPlayer, flightBoost, PLAYER, slideMove, stepPlayer } from './player/physics.js';
import { PlayerControls } from './player/PlayerControls.js';
import { createSky } from './render/sky.js';
import { setAir } from './render/air.js';
import { createAdaptation } from './render/adaptation.js';
import { createBVHPool } from './render/bvhPool.js';
import { createPrograms } from './render/programs.js';
import { formatMoment, updateHud } from './hud.js';
import { SOURCES as BASE_SOURCES } from './shared/sources.js';
import { T2_SOURCES } from './shared/terrain2/sources.js';
import { STATUS } from './shared/params/schema.js';
import { createQuality } from './render/quality.js';
import { createStats } from './render/stats.js';
import { createReader } from './reader.js';
import { createMinimap } from './minimap.js';
import { createLandmarks } from './landmarks.js';
import { createMapDoor } from './map/index.js';
import { MAP_SOURCES } from './map/sources.js';
import { SKY_SOURCES } from './sky/sources.js';
import { EVIDENCE_COLORS, fillLegend } from './render/evidence.js';
import { BOXES, createWorld, FRAME, LAND, REGION } from './world.js';
import { castFirst } from './cast.js';
// Terrain v2's sources live beside its code until v2 becomes the default (src/shared/terrain2/sources.js).
const SOURCES = { ...BASE_SOURCES, ...T2_SOURCES, ...SKY_SOURCES, ...MAP_SOURCES };

THREE.Mesh.prototype.raycast = acceleratedRaycast;
THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;

// Multisampling only on low-density screens: on high-density ones the pixels
// are already small, and MSAA at twice the resolution costs the most fill.
const DPR = Math.min(window.devicePixelRatio, 2);
// A reversed depth buffer (where the browser has EXT_clip_control): depth
// precision nearly even from the near plane to the horizon, where a standard
// buffer resolves about 0.6 m at 1 km and 60 m at 10 km with a 0.1 m near plane.
// ?depth=standard turns it off, for comparisons.
const quality = createQuality();
const reversedDepthBuffer = new URLSearchParams(location.search).get('depth') !== 'standard';
const renderer = new THREE.WebGLRenderer({ antialias: DPR < 1.5 && quality.smooth, powerPreference: 'high-performance', reversedDepthBuffer });
renderer.setPixelRatio(DPR * quality.step.res);
renderer.setSize(window.innerWidth, window.innerHeight);
// Lighting and tone mapping are baked into the vertex colours.
renderer.toneMapping = THREE.NoToneMapping;
// Tiles are drawn nearest first, whatever their material, so that what lies
// behind them fails the depth test before it is shaded: with most of the
// cost in the surface patterns, a changed program costs less than a hidden
// pixel. Terrain v2's rings and trees take their turn by a distance of their own (`at`); the sky comes last.
const toEye = (o) => o.userData.at?.distanceToSquared(camera.position) ?? Infinity;
renderer.setOpaqueSort((a, b) => {
  if (a.groupOrder !== b.groupOrder) return a.groupOrder - b.groupOrder;
  if (a.renderOrder !== b.renderOrder) return a.renderOrder - b.renderOrder;
  const da = toEye(a.object), db = toEye(b.object);
  if (da !== db) return da < db ? -1 : 1;
  return a.material.id - b.material.id || a.z - b.z || a.id - b.id;
});
const scene = new THREE.Scene();
// The scene is static: matrices are computed once on load, and the sky,
// the only thing that moves, is updated by hand each frame.
scene.matrixWorldAutoUpdate = false;
// The far plane takes in the far land's corners (src/sky/farLand.js). The
// near plane follows the height above the ground in flight (updateNear), so
// the depth buffer keeps its precision at range.
const NEAR = 0.1, FAR = 420000;
const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, NEAR, FAR);
camera.rotation.order = 'YXZ';

const status = document.getElementById('status');
for (const { attribution: line } of Object.values(SOURCES)) {
  if (!line) continue;
  const el = document.createElement('p');
  el.className = 'attribution';
  el.textContent = line;
  document.getElementById('attribution').append(el, ' ');
}
// The scenes: the site, or its whole region (src/world.js). The moment to
// show: ?moment=<id>, else the first the bake wrote.
const wanted = new URLSearchParams(location.search).get('moment');
// Sky (src/render/air.js) and exposure go by the site asked for; every site
// shows the same moment, so they agree.
MeshoptDecoder.useWorkers?.(Math.max(1, Math.min(4, (navigator.hardwareConcurrency ?? 2) - 1)));
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const buildBVH = createBVHPool(Math.max(1, Math.min(3, (navigator.hardwareConcurrency ?? 2) - 1)));
const programs = createPrograms(renderer, camera);
// Asking for a program's log waits for the GPU's process; only useful while changing shaders.
renderer.debug.checkShaderErrors = !!import.meta.env.DEV;
let world;
try {
  world = await createWorld({ scene, loader, buildBVH, wanted, prepare: programs.prepare });
} catch (err) {
  status.textContent = 'Could not load the baked scene. Run `npm run bake`.';
  throw err;
}
const info = world.home.info;
const sky = createSky(setAir(info.sun.direction, info.sky.model), info.sky.sunDisc, info.sun.direction, info.lighting, renderer.capabilities.reversedDepthBuffer);
scene.add(sky);
const { colliders, solids, pickables, tiles } = world;

// Groups load in the manifest's order (src/world.js); exploring starts once
// the home site's required ones and the corridor are in, and the rest stream
// in afterwards, by distance.
const half = SITE.extent / 2 - 10;
const box = LAND ?? { x0: -half, x1: half, z0: -half, z1: half };
const bounds = { minX: box.x0 + 10, maxX: box.x1 - 10, minZ: box.z0 + 10, maxZ: box.z1 - 10, maxY: 9000 };
// The regions' ground is not all of the box round them: off it the player is put back to its nearest edge.
function keepOn(p) {
  if (BOXES.length < 2 || BOXES.some((b) => p.x >= b.x0 && p.x <= b.x1 && p.z >= b.z0 && p.z <= b.z1)) return;
  const edge = BOXES.map((b) => ({ x: Math.min(b.x1 - 1, Math.max(b.x0 + 1, p.x)), z: Math.min(b.z1 - 1, Math.max(b.z0 + 1, p.z)) }));
  const to = edge.reduce((a, b) => (Math.hypot(b.x - p.x, b.z - p.z) < Math.hypot(a.x - p.x, a.z - p.z) ? b : a));
  p.x = to.x; p.z = to.z;
}
const spawn = world.spawnOf(SITE.id);
// The starting site's shader programs, made and drawn once while the files
// come in; the other sites' after the first picture, so that none is
// compiled in flight. The canvas joins the page only when
// there is a picture: shown, it would hold this thread, and the setting up of
// what has come in, until the graphics card is through with them.
const compiled = programs.prepare([...world.variants(), { material: sky.material, attributes: { position: 3 } }])
  .then(() => { programs.flush(); return programs.done(); }).catch((e) => console.warn('programs', e));
try {
  await world.start((f) => {
    status.textContent = `Loading ${Math.round(f * 100)}%`;
    // The start card's yoke is woven course by course.
    document.getElementById('overlay').style.setProperty('--courses', Math.floor(f * 5));
  }, spawn);
} catch (err) {
  status.textContent = 'Could not load the baked scene. Run `npm run bake`.';
  throw err;
}
// Past twenty seconds the rest of the programs go on behind the picture.
status.textContent = 'Preparing…';
await Promise.race([compiled, new Promise((r) => setTimeout(r, 20000))]);
document.body.appendChild(renderer.domElement);
setTimeout(() => programs.prepare(world.variants(true)).catch((e) => console.warn('programs', e)), 3000);
// The minimap is drawn from above once the required groups are in, and again
// when groups come and go (in the frame loop, which owns the culling).
let mapDirty = true;

const raycaster = new THREE.Raycaster();
raycaster.firstHitOnly = true;
const down = new THREE.Vector3(0, -1, 0);
const origin = new THREE.Vector3();
function groundAt(x, z, fromY) {
  raycaster.set(origin.set(x, fromY, z), down);
  const hit = castFirst(raycaster, colliders);
  return hit ? hit.point.y : null;
}

// Sideways collision: the walls near the player are cut at knee, waist and
// head height, and the body slides along the cuts (slideMove). Walls lean, so
// the height that stands out furthest holds it.
const HEIGHTS = [PLAYER.stepHeight + 0.05, 1.0, PLAYER.height - 0.05];
const CROUCHED = [PLAYER.stepHeight + 0.05, PLAYER.crouchHeight - 0.05]; // passes a low door
// Only buildings within reach of the player are tested; the list is renewed
// with the culling, five times a second.
let nearSolids = [];
const REACH = 40; // m, beyond the fastest flight in a fifth of a second
const cuts = []; // slideMove's walls
const reach = new THREE.Box3(), inTile = new THREE.Box3(), toTile = new THREE.Matrix4();
const face = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
function cutFace(t, matrix, y, heights) {
  face[0].copy(t.a).applyMatrix4(matrix); face[1].copy(t.b).applyMatrix4(matrix); face[2].copy(t.c).applyMatrix4(matrix);
  const [a, b, c] = face;
  // The face's normal, level: (b - a) x (c - a) without its height.
  const nx = (b.y - a.y) * (c.z - a.z) - (b.z - a.z) * (c.y - a.y), nz = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  if (Math.hypot(nx, nz) < 1e-9) return;
  for (const h of heights) {
    const at = y + h, from = cuts.length;
    for (let k = 0; k < 3; k++) {
      const p = face[k], q = face[(k + 1) % 3];
      if ((p.y > at) === (q.y > at)) continue;
      const f = (at - p.y) / (q.y - p.y);
      cuts.push(p.x + (q.x - p.x) * f, p.z + (q.z - p.z) * f);
    }
    if (cuts.length === from + 4) cuts.push(nx, nz); else cuts.length = from;
  }
}
function collide(x, y, z, dx, dz) {
  if ((dx === 0 && dz === 0) || nearSolids.length === 0) return [dx, dz];
  const heights = player.crouch > 0.5 ? CROUCHED : HEIGHTS, r = PLAYER.radius + 0.01;
  reach.min.set(x + Math.min(0, dx) - r, y + heights[0], z + Math.min(0, dz) - r);
  reach.max.set(x + Math.max(0, dx) + r, y + heights.at(-1), z + Math.max(0, dz) + r);
  cuts.length = 0;
  for (const o of nearSolids) {
    const tree = o.geometry.boundsTree;
    if (!tree) continue;
    inTile.copy(reach).applyMatrix4(toTile.copy(o.matrixWorld).invert());
    tree.shapecast({
      intersectsBounds: (box) => box.intersectsBox(inTile),
      intersectsTriangle: (t) => { cutFace(t, o.matrixWorld, y, heights); return false; },
    });
  }
  return cuts.length ? slideMove(x, z, dx, dz, cuts) : [dx, dz];
}

// Flight passes through walls; where it ends inside one, the player is put
// at the nearest point outside. A point is inside a wall when the nearest
// surface of a nearby wall faces away from it. Walls and terraces are closed
// solids; roofs are not (thatch has no underside), so they are left out.
const CLOSED = /walls|terraces/;
const closest = new THREE.Vector3(), local = new THREE.Vector3(), inv = new THREE.Matrix4();
const tri = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const hitInfo = {};
let probeSolids = null; // the solids near the point being cleared, during leaveWalls
function insideSolid(x, y, z) {
  const p = new THREE.Vector3(x, y, z);
  let best = Infinity, inside = false;
  for (const o of probeSolids ?? nearSolids) {
    const tree = o.geometry.boundsTree;
    if (!tree || !CLOSED.test(o.userData.part)) continue;
    local.copy(p).applyMatrix4(inv.copy(o.matrixWorld).invert());
    if (!tree.closestPointToPoint(local, hitInfo)) continue;
    closest.copy(hitInfo.point).applyMatrix4(o.matrixWorld);
    const d = closest.distanceTo(p);
    if (d >= best) continue;
    best = d;
    const pos = o.geometry.attributes.position, idx = o.geometry.index;
    for (let k = 0; k < 3; k++) {
      const vi = idx ? idx.getX(hitInfo.faceIndex * 3 + k) : hitInfo.faceIndex * 3 + k;
      tri[k].fromBufferAttribute(pos, vi).applyMatrix4(o.matrixWorld);
    }
    const n = tri[1].sub(tri[0]).cross(tri[2].sub(tri[0]));
    inside = n.dot(p.clone().sub(closest)) < 0;
  }
  return best < 3 && inside;
}
function bodyBlocked(x, z) {
  const g = groundAt(x, z, player.position.y + PLAYER.stepHeight + 0.5) ?? player.position.y;
  return HEIGHTS.some((h) => insideSolid(x, g + h, z)) ? null : g;
}
function leaveWalls() {
  const p = player.position;
  probeSolids = solids.filter((s) => s.centre.distanceTo(p) - s.radius < 15).map((s) => s.o);
  try { clearOut(p.x, p.z); } finally { probeSolids = null; }
}
function clearOut(x, z) {
  if (bodyBlocked(x, z) !== null) return;
  for (let r = 0.25; r <= 12; r += 0.25) {
    const n = Math.max(8, Math.round((2 * Math.PI * r) / 0.25));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 * Math.PI, cx = x + Math.cos(a) * r, cz = z + Math.sin(a) * r;
      const g = bodyBlocked(cx, cz);
      if (g === null) continue;
      // Clear of the wall face by the body's radius, not just out of it.
      const ox = cx + Math.cos(a) * PLAYER.radius, oz = cz + Math.sin(a) * PLAYER.radius;
      const go = bodyBlocked(ox, oz);
      player.position.x = go === null ? cx : ox;
      player.position.z = go === null ? cz : oz;
      player.position.y = go ?? g;
      player.velocity.x = player.velocity.z = 0;
      return;
    }
  }
}

const player = createPlayer({ x: spawn.x, z: spawn.z, yaw: spawn.yaw });
player.position.y = groundAt(spawn.x, spawn.z, 10000) ?? 2850;
const toLonLat = (x, z) => frameToLonLat(FRAME.origin, x, z);

const controls = new PlayerControls(player, renderer.domElement);
const overlay = document.getElementById('overlay');
overlay.addEventListener('click', () => controls.engage());
controls.onActiveChange = (active, dragMode) => {
  overlay.classList.toggle('hidden', active || andesMap.open);
  if (active) document.body.classList.remove('start');
  document.body.classList.toggle('drag-look', active && dragMode);
  if (!active && dragMode) status.textContent = 'Click to continue (drag to look)';
};
document.getElementById('moment').textContent = formatMoment(info.moment);
// The site's name follows the active site (the one whose tile holds the camera).
let shownSite = null;
function showSite(rec) {
  if (rec.site === shownSite) return;
  shownSite = rec.site;
  document.getElementById('site-name').textContent = rec.site.name;
  document.title = `${rec.site.name} — Tawantinsuyu`;
}
showSite(world.active);
status.textContent = 'Click to explore';
overlay.classList.add('ready');
world.loadBeyond();
const hud = document.getElementById('hud');

// The flight speed, briefly under the crosshair when the wheel changes it
// (and when it returns to 100% at rest).
const flySpeed = document.getElementById('flyspeed');
let shownScale = player.flyScale, flySpeedTimer = 0;
function showNotice(text, ms = 1800) {
  flySpeed.textContent = text;
  flySpeed.classList.add('shown');
  clearTimeout(flySpeedTimer);
  flySpeedTimer = setTimeout(() => flySpeed.classList.remove('shown'), ms);
}
function showFlySpeed(scale) {
  shownScale = scale;
  showNotice(`Fly speed ${Math.round(scale * 100)}%`, 900);
}
controls.onFlySpeed = showFlySpeed;

// Ctrl crouches, and browsers close the tab on Ctrl+W before a page can
// stop it: ask first while the mouse is captured.
window.addEventListener('beforeunload', (e) => { if (controls.active) e.preventDefault(); });

// U tints the scene by evidence class.
const legend = document.getElementById('legend');
fillLegend(legend);
function toggleEvidence() {
  world.setEvidence(legend.classList.toggle('shown') ? 0.75 : 0);
  mapDirty = true; // the minimap is a picture of the same materials
}

// What the crosshair rests on, named in the readout.
const lookAt = document.getElementById('lookat');
const picker = new THREE.Raycaster();
picker.firstHitOnly = true;
picker.far = 3000;
const centre = new THREE.Vector2(0, 0);
let lookedAt = null, lastPick = 0;
function updateLookAt(now) {
  if (now - lastPick < 150) return;
  lastPick = now;
  picker.setFromCamera(centre, camera);
  const hit = castFirst(picker, pickables);
  const d = hit ? featureOf(hit) : null;
  if (d === lookedAt) return;
  lookedAt = d;
  lookAt.replaceChildren();
  if (!d) return;
  const chip = document.createElement('span');
  chip.className = 'chip';
  chip.style.background = `rgb(${(EVIDENCE_COLORS[d.evidence] ?? [1, 1, 1]).map((c) => Math.round(c * 255)).join(',')})`;
  // Surveyed features name their source: "Protzen 2014, Fig. 2.13".
  const source = d.source ? SOURCES[d.source]?.cite.match(/^([^,;(]+)[^(]*\((\d{4})/) : null;
  const cite = source ? ` · ${source[1].trim()} ${source[2]}${d.ref ? `, ${d.ref}` : ''}` : '';
  lookAt.append(chip, `${d.label} · ${STATUS[d.evidence] ?? 'Unknown'}${cite}`);
}

// Q opens a panel with the article for where the player stands: the smallest
// place around them (a surveyed kancha, building or platform, or a court,
// house, hall, plaza or street the bake marked out), else the article of the
// feature or part under their feet, else the active site's. The panel follows
// the player while open. Each scene names its features in its own table, in
// its own coordinates.
function featureOf(hit) {
  // Terrain v2 names its feature in the hit (src/terrain2/).
  if (hit.feature !== undefined) return hit.feature === null ? null : world.sceneOf(hit.object)?.table[hit.feature] ?? null;
  const id = hit.face ? hit.object.geometry.getAttribute('feature')?.getX(hit.face.a) : undefined;
  return id === undefined ? null : world.sceneOf(hit.object)?.table[id] ?? null;
}
const inRing = (r, x, z) => {
  let inside = false;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    if ((r[i + 1] > z) !== (r[j + 1] > z) && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) inside = !inside;
  }
  return inside;
};
function articleAt({ x, y, z }) {
  raycaster.set(origin.set(x, y + 0.5, z), down);
  const hit = castFirst(raycaster, colliders);
  const below = hit ? featureOf(hit) : null;
  const rec = world.active;
  const p = world.toLocal(rec, x, z);
  const place = rec.places.find((q) => p.x >= q.x0 && p.x <= q.x1 && p.z >= q.z0 && p.z <= q.z1 && inRing(q.ring, p.x, p.z));
  if (place) return place.entry.article;
  return below?.article ?? rec.site.article;
}
const keyHint = document.getElementById('keyhint');
const reader = createReader(document.getElementById('reader'), document.getElementById('reader-frame'), onKey);
let lastPlace = 0;
function updateReader(now) {
  if (!reader.open || now - lastPlace < 250) return;
  lastPlace = now;
  reader.show(articleAt(player.position));
}
function toggleReader() {
  if (reader.open) reader.close();
  else reader.show(articleAt(player.position), true);
  keyHint.textContent = reader.open ? 'Q: close article' : 'Q: read about this place';
}
document.getElementById('reader-close').addEventListener('click', toggleReader);

// Keys are caught before the controls see them, so that Esc releases the
// mouse first and closes the panel only once the mouse is free.
function onKey(e) {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'KeyU') toggleEvidence();
  if (e.code === 'KeyQ') toggleReader();
  if (e.code === 'KeyL') landmarks.toggle();
  if (e.code === 'KeyE') startGlide();
  if (e.code === 'KeyG') showNotice(quality.next());
  if (e.code === 'KeyM') { e.stopPropagation(); toggleMap(); return; }
  if (e.code === 'Escape' && andesMap.open) { e.stopPropagation(); toggleMap(); return; }
  if (e.code === 'Escape' && reader.open && !controls.active) toggleReader();
}
window.addEventListener('keydown', onKey, true);
const stats = createStats(renderer); // shown with #stats in the URL
// The frame is drawn in two passes (the scene, then the minimap): count both.
renderer.info.autoReset = false;

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// When frames run long, the picture steps down the ladder in
// src/render/quality.js (fewer pixels, then simpler shapes sooner) and climbs
// back when there is headroom. G sets it by hand.
// ?res=fixed draws at one quality throughout, full unless ?quality=low (screenshots and timings, tools/review/).
const FIXED_RES = quality.fixed;
quality.onChange = () => {
  renderer.setPixelRatio(DPR * quality.step.res);
  lastCull = 0;
};
// Five times a second: each tile shows the level for its distance (from the
// camera to its bounds), or nothing beyond its cull distance or behind the
// land (src/render/horizon.js; ?horizon=0 draws those too).
const HORIZON = new URLSearchParams(location.search).get('horizon') !== '0';
let lastCull = 0;
// The levels' distances are for a view 720 pixels high (tools/bake.mjs, LOD):
// with fewer pixels each comes nearer, so its error stays the same fraction
// of one, and with more it goes a little further off.
let lodScale = 1;
const placeTiles = () => {
  lodScale = Math.min(1.25, (renderer.domElement.height / 720) * quality.step.detail);
  // From afar what stands in for a cell's tiles is drawn (a town's far shapes,
  // a block of the land in one piece), and beside them while they are not all
  // in. Tiles that come near for the first time queue for their upload.
  for (const c of world.cells.values()) {
    const by = c.by && !c.by.pending;
    c.off = by && away(c.by.box) >= c.far * lodScale; // its tiles are off
    c.on = by && (c.off || !c.tiles.size);
    if (!by || c.off) continue;
    for (const t of c.tiles) {
      if (!t.sent && !t.pending) { t.pending = true; world.pending.push(t); }
      if (t.pending) c.on = true;
    }
  }
  for (const t of tiles.values()) placeTile(t);
  world.setDetail(lodScale);
};
/** The distance from the camera to a box, m. */
function away(b) {
  const p = camera.position, x = Math.max(0, b.x0 - p.x, p.x - b.x1), y = Math.max(0, b.foot - p.y, p.y - b.top), z = Math.max(0, b.z0 - p.z, p.z - b.z1);
  return Math.sqrt(x * x + y * y + z * z);
}
function placeTile(t) {
  if (t.cell?.off || t.stands?.on === false) { for (const l of t.levels) l.o.visible = false; return; }
  const d = away(t.box);
  let shown = d < t.cull * quality.step.detail && !t.pending && !(HORIZON && world.horizon.hides(t.box)) ? 0 : -1;
  if (shown === 0) for (let i = 1; i < t.levels.length; i++) if (d >= t.levels[i].far * lodScale) shown = i;
  for (let i = 0; i < t.levels.length; i++) t.levels[i].o.visible = i === shown;
}
// Streamed tiles join the drawing a few megabytes of vertex data a frame, so
// their upload to the GPU is spread over frames rather than landing in one.
// ?stream=all shows a streamed group at once, as before (for comparisons).
const STREAM_ALL = new URLSearchParams(location.search).get('stream') === 'all';
const REVEAL_BYTES = STREAM_ALL ? Infinity : 6e6;
let revealing = false;
function revealTiles() {
  let budget = REVEAL_BYTES;
  // Once a streamed group is all in, the minimap redraws with it (its
  // tiles were still held back when the group arrived).
  if (world.pending.length) revealing = true;
  else if (revealing) { revealing = false; mapDirty = true; }
  while (world.pending.length && budget > 0) {
    const t = world.pending.shift();
    if (t.shown) { t.shown(); continue; }
    if (t.texture) { renderer.initTexture(t.texture); budget -= t.bytes; continue; }
    t.pending = false;
    t.sent = !t.cell?.off;
    placeTile(t);
    if (t.levels.some((l) => l.o.visible)) budget -= t.bytes; // hidden ones upload later, when they show
  }
}
function updateTiles(now) {
  revealTiles();
  if (now - lastCull < 200) return;
  lastCull = now;
  const p = player.position, eye = camera.position;
  // The eye is taken higher by what it may move before the next update.
  if (HORIZON) world.horizon.update(eye.x, eye.y, eye.z, 4 + 0.4 * Math.hypot(player.velocity.x, player.velocity.y, player.velocity.z));
  placeTiles();
  nearSolids = solids.filter((s) => s.centre.distanceTo(p) - s.radius < REACH).map((s) => s.o);
}

const minimap = createMinimap(document.getElementById('minimap'));
// A new map is drawn over some frames, so many tiles or bytes of vertices in each.
const MAP_TILES = 40, MAP_BYTES = 3e6;
// Only the tiles over the map's ground: each at the level it shows now
// (already on the GPU), else at the one it would show from the distance where
// a screen pixel is as wide as a map pixel; the small things culled within a
// few hundred metres (life) left out.
function beginMap(area) {
  const D = area.span / 2048 / 1.2e-3, meshes = [];
  // A far shape only while some of the tiles it stands for are not there yet.
  const stoodFor = ({ stands }) => stands?.tiles.size && ![...stands.tiles].some((t) => t.pending);
  const over = [...tiles.values()].filter((t) => !t.pending && t.cull > 300 && !stoodFor(t)
    && Math.abs(t.centre.x - area.x) < area.span / 2 + t.radius && Math.abs(t.centre.z - area.z) < area.span / 2 + t.radius);
  for (const t of over) {
    let pick = t.levels.findIndex((l) => l?.o.visible);
    if (pick < 0) { pick = 0; for (let i = 1; i < t.levels.length; i++) if (t.levels[i] && D >= t.levels[i].far) pick = i; }
    meshes.push(t.levels[pick].o);
  }
  // Terrain v2's rings are no tiles: the scene as it stands, without them.
  const rings = [...world.records.values()].some((r) => r.terrain2);
  if (rings) { sky.visible = world.beyondShown = false; for (const t of tiles.values()) for (const l of t.levels) if (l) l.o.visible = false; }
  minimap.begin(renderer, area.x, area.z, area.span, meshes, rings ? scene : null);
  if (rings) { sky.visible = world.beyondShown = true; placeTiles(); }
}
// The minimap covers the active site's mapped ground (its `minimap` square
// about its origin) while the player is over it; elsewhere (the corridor, or
// a site's outer tile) a ROAM m square about the player, drawn again when
// they leave its middle. Redrawn too when groups come or go.
const ROAM = 6000;
let mapArea = null, roam = null;
function mapAreaAt(p) {
  const rec = world.active, s = rec.site.minimap / 2 - 200;
  if (Math.abs(p.x - rec.frame.x) < s && Math.abs(p.z - rec.frame.z) < s) return { key: rec.id, x: rec.frame.x, z: rec.frame.z, span: rec.site.minimap };
  if (!roam || Math.abs(p.x - roam.x) > ROAM / 4 || Math.abs(p.z - roam.z) > ROAM / 4) {
    roam = { key: `roam ${Math.round(p.x)} ${Math.round(p.z)}`, x: p.x, z: p.z, span: ROAM };
  }
  return roam;
}
// The eye adapts to the dark (src/render/adaptation.js); ?adapt=0 keeps the
// scene's exposure fixed.
const adaptation = new URLSearchParams(location.search).get('adapt') === '0' ? null
  : createAdaptation(renderer, info.lighting, (e) => {
    world.setExposure(e);
    sky.material.uniforms.exposure.value = e;
  });
// A place of a site in the drawn frame.
function placeInFrame(id, lon, lat) { const p = lonLatToFrame(SITES[id].origin, lon, lat); return world.toFrame(world.records.get(id), p.x, p.z); }
// Labels of every site in view, placed in the drawn frame.
// Each is hung over the ground it finds once, so not before all of that can be walked on.
const landmarks = createLandmarks(document.getElementById('landmarks'), (x, z, y) => (world.trees ? null : groundAt(x, z, y)), colliders,
  REGION ? joinedMembers(REGION).filter((id) => world.records.has(id)) : [SITE.id],
  placeInFrame);

// The map (M) frees the mouse while it is open and takes it back on closing.
// Sites in the same region are reached from the map without a reload: the
// player is put down at the site's starting point, or beside the smaller place picked.
// While it hides the scene, the scene is not drawn.
const andesMap = createMapDoor(document.getElementById('map'), {
  where: () => {
    const { lon, lat } = toLonLat(player.position.x, player.position.z);
    return { lon, lat, yaw: player.yaw };
  },
  nearby: (id) => !!REGION && joinedMembers(REGION).includes(id) && world.records.has(id),
  travel: (to) => { toggleMap(); travelTo(to); },
  onClose: () => toggleMap(),
  onError: () => { toggleMap(); showNotice('The map could not be loaded'); },
  covers: (all) => { lastFrame = null; renderer.setAnimationLoop(all ? null : frame); },
});
// Fetched ahead once the scene has come in and nothing else is loading.
const mapAhead = setInterval(() => {
  if (world.busy() || document.hidden) return;
  clearInterval(mapAhead);
  (window.requestIdleCallback ?? setTimeout)(() => andesMap.prefetch());
}, 3000);
// Until the destination's groups have come in, the player is held at its
// starting point (the ground under it may not be loaded yet), then put down
// on the ground.
let arrival = null;
function travelTo(to) {
  glide = null;
  // A site (its id, or its entry on the map), or a place of src/landmarks.js, faced from where one stands.
  const id = to.id ?? to, spot = to.spot ? to : null;
  let s;
  if (spot) {
    const at = placeInFrame(id, spot.lon, spot.lat), [lat, lon, bearing] = spot.stand ?? [spot.lat, spot.lon], p = placeInFrame(id, lon, lat);
    s = { ...p, yaw: bearing === undefined ? Math.atan2(p.x - at.x, p.z - at.z) : THREE.MathUtils.degToRad(-bearing) };
  } else s = world.spawnOf(id);
  world.update(s);
  player.position.x = s.x; player.position.z = s.z;
  player.position.y = groundNear(s.x, s.z) ?? player.position.y;
  player.velocity.x = player.velocity.y = player.velocity.z = 0;
  player.yaw = s.yaw; player.pitch = 0;
  player.flying = false; player.flyScale = 1;
  arrival = { id, spot, name: spot?.name ?? world.records.get(id).site.name, x: s.x, z: s.z, since: performance.now() };
  document.body.classList.add('arriving');
  lastCull = 0;
}
function holdArrival(now) {
  const rec = world.records.get(arrival.id);
  const loaded = arrival.spot ? world.loadedHere() : [...rec.groups.values()].every((e) => e.state === 'loaded');
  const g = groundAt(arrival.x, arrival.z, 10000);
  player.position.x = arrival.x; player.position.z = arrival.z;
  player.velocity.x = player.velocity.y = player.velocity.z = 0;
  if (g !== null) player.position.y = g;
  if (g !== null && (loaded || now - arrival.since > 30000)) {
    arrival = null;
    flySpeed.classList.remove('shown');
    document.body.classList.remove('arriving');
  } else {
    flySpeed.textContent = `Arriving at ${arrival.name}…`;
    flySpeed.classList.add('shown');
  }
}
function toggleMap() {
  if (andesMap.open) {
    andesMap.hide();
    controls.engage();
  } else {
    andesMap.show();
    controls.disengage();
  }
}

// E flies to the place whose name is looked at: along the Inca roads, about a
// hundred metres above them (src/player/route.js), or where none leads there in
// an arc over the land (src/player/glide.js). The wheel sets its pace. A
// movement key takes over again; the mouse looks about on the way.
let glide = null;
// The ground's height; where its own ground is not loaded, that of the land's
// blocks from afar, or else that beside it (a town's ground still to come).
function groundNear(x, z) {
  const g = groundAt(x, z, 10000);
  if (g !== null) return g;
  raycaster.set(origin.set(x, 10000, z), down);
  const hit = castFirst(raycaster, world.coarse);
  if (hit) return hit.point.y;
  for (let r = 150; r <= 600; r += 150) for (let k = 0; k < 8; k++) {
    const h = groundAt(x + r * Math.cos(k * Math.PI / 4), z + r * Math.sin(k * Math.PI / 4), 10000);
    if (h !== null) return h;
  }
  return null;
}
// The roads the viewer's own places stand on, in the drawn frame; made at the first flight.
let roads = null;
function inFrame([lon, lat]) {
  const id = [...world.records.keys()].filter((k) => SITES[k]).reduce((a, b) => (Math.abs(SITES[b].origin.lon - lon) < Math.abs(SITES[a].origin.lon - lon) ? b : a)), p = lonLatToFrame(SITES[id].origin, lon, lat);
  return world.toFrame(world.records.get(id), p.x, p.z);
}
const roadsHere = () => (roads ??= roadGraph(INCA_ROADS.map((l, k) => Array.from({ length: l.length / 2 }, (_, i) => ({ ...inFrame([l[2 * i], l[2 * i + 1]]), y: ROAD_HEIGHTS[k][i] })))));
function startGlide() {
  const place = landmarks.aimed;
  if (!place || !controls.active || arrival) return;
  const p = player.position, v = { x: p.x, y: p.y, z: p.z, yaw: player.yaw, pitch: player.pitch };
  const route = planRoute(roadsHere(), v, place, groundNear);
  glide = { ...(route ?? planGlide(v, place, groundNear)), t: 0, name: place.name, look: v, free: false };
  player.flying = true;
  player.flyScale = 1;
  showNotice(route ? `To ${place.name}, along the Inca road` : `To ${place.name}`, 3000);
}
function stepGlide(dt) {
  const i = controls.input, p = player.position, v = player.velocity;
  if (i.forward || i.back || i.left || i.right || i.up || i.down || !player.flying) { glide = null; return; }
  glide.t += dt * THREE.MathUtils.clamp(player.flyScale, 0.25, 4);
  const to = glide.at(glide.t);
  // Ground that has loaded since the flight was planned may stand higher than was known: over it in time.
  if (glide.road) {
    let need = 0;
    for (const s of [0, 0.5, 1]) { const q = glide.at(glide.t + s * ROUTE.ahead), g = groundAt(q.x, q.z, 10000); if (g !== null) need = Math.max(need, g + ROUTE.least * Math.min(1, glide.t / 8, (glide.duration - glide.t) / 8 + 0.5) - q.y); }
    glide.lift = THREE.MathUtils.damp(glide.lift ?? 0, need, 1.2, dt);
    to.y += glide.lift;
  }
  // Once the player has turned the view, it is theirs.
  if (player.yaw !== glide.look.yaw || player.pitch !== glide.look.pitch) glide.free = true;
  if (!glide.free) { player.yaw = to.yaw; player.pitch = to.pitch; }
  glide.look = { yaw: player.yaw, pitch: player.pitch };
  const done = glide.t >= glide.duration;
  for (const k of ['x', 'y', 'z']) { v[k] = done ? 0 : (to[k] - p[k]) / Math.max(dt, 1e-3); p[k] = to[k]; }
  if (done) { glide = null; player.flyScale = 1; }
}

// Twice a second: which site the camera is at, and what to load or let go.
// Every frame: the flight speed's boost away from the sites, and the near
// plane, which follows the height above the ground in flight so the depth
// buffer keeps its precision over the far ridges.
let boost = 1, lastTravel = 0, clearance = 0, lastClearance = 0;
function updateTravel(now) {
  const p = camera.position;
  if (now - lastTravel > 500) {
    lastTravel = now;
    // On a flight by E what lies some seconds ahead loads in time: along a road each place it passes, in an arc only the one it ends at.
    if (glide) { const t = glide.t + GLIDE.ahead * Math.max(1, player.flyScale); world.update(p, 0, t >= glide.duration ? glide.end : glide.road ? glide.at(t) : null, glide.end); }
    else world.update(p, Math.hypot(player.velocity.x, player.velocity.y, player.velocity.z));
    showSite(world.active);
  }
  if (player.flying && now - lastClearance > 100) {
    lastClearance = now;
    const g = groundAt(p.x, p.z, p.y);
    clearance = g === null ? 1000 : p.y - g;
  }
  boost = player.flying ? flightBoost(clearance, world.nearestNear(p.x, p.z)) : 1;
  const near = player.flying ? THREE.MathUtils.clamp(clearance / 10, NEAR, 10) : NEAR;
  if (Math.abs(near - camera.near) > camera.near * 0.2 || (near === NEAR && camera.near !== NEAR)) {
    camera.near = near;
    camera.updateProjectionMatrix();
  }
}

// Nothing in the scene moves by itself, so a frame that would repeat the last
// one is not drawn: once the view, the exposure and the loading have rested
// for a second, the canvas keeps its picture and the GPU sleeps, but for one
// frame every half second (which catches anything not watched here).
// ?idle=0 draws every frame, as do #stats and ?res=fixed, which measure them.
const REST = !FIXED_RES && !location.hash.includes('stats') && new URLSearchParams(location.search).get('idle') !== '0';
const lastView = new THREE.Matrix4(), lastProjection = new THREE.Matrix4();
let rested = 0, lastExposure = 0, lastDrawn = 0;
const wake = () => { rested = 0; };
for (const type of ['resize', 'keydown', 'pointerdown', 'visibilitychange']) window.addEventListener(type, wake, true);
function resting(dt, now) {
  const exposure = sky.material.uniforms.exposure.value;
  const same = lastView.equals(camera.matrixWorld) && lastProjection.equals(camera.projectionMatrix) && exposure === lastExposure;
  rested = same && !world.changed && !mapDirty && !minimap.drawing && !world.busy() ? rested + dt : 0;
  lastView.copy(camera.matrixWorld); lastProjection.copy(camera.projectionMatrix); lastExposure = exposure;
  // (Where running water is in view it goes on, at 30 pictures a second.)
  if (rested > 1 && now - lastDrawn < (flowing ? 32 : 500)) return true;
  lastDrawn = now;
  return false;
}

// The rivers run while one is near enough in view for its current to be seen
// (src/render/bakedMaterial.js, river). ?water=<seconds> holds them at a moment.
const FLOW_RANGE = 450, HELD_WATER = new URLSearchParams(location.search).get('water');
const view = new THREE.Frustum(), viewMatrix = new THREE.Matrix4(), ball = new THREE.Sphere();
let flowing = false, flowChecked = 0;
if (HELD_WATER !== null) waterTime.value = Number(HELD_WATER) || 0;
function runWater(dt, now) {
  if (HELD_WATER !== null || FIXED_RES) return;
  if (now - flowChecked > 200) {
    flowChecked = now;
    flowing = false;
    if (!quality.still) {
      view.setFromProjectionMatrix(viewMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth);
      for (const t of tiles.values()) if (t.water && t.levels.some((l) => l?.o.visible) && away(t.box) < FLOW_RANGE && view.intersectsSphere(ball.set(t.centre, t.radius))) { flowing = true; break; }
    }
  }
  if (flowing) waterTime.value = (waterTime.value + dt) % WATER_ROUND;
}

// Motion is stepped by the animation frame's own timestamp (when the frame
// began, in step with the display), not the time this callback happens to
// run, which wanders with the work before it and made motion uneven.
let lastFrame = null;
let wasFlying = false;
function frame(time) {
  const frameStart = performance.now();
  renderer.info.reset();
  const raw = lastFrame === null ? 1 / 60 : Math.max(0, (time - lastFrame) / 1000);
  lastFrame = time;
  const dt = Math.min(raw, 0.05);
  if (rested <= 1) quality.frame(raw); // frames not drawn say nothing about drawing
  // Flight ends on landing (in stepPlayer) or by a double-tap of Space
  // between frames: compare with the last frame's state.
  if (arrival) holdArrival(frameStart);
  else if (glide) stepGlide(dt);
  else { stepPlayer(player, controls.input, dt, groundAt, bounds, collide, boost); keepOn(player.position); }
  if (wasFlying && !player.flying) leaveWalls();
  wasFlying = player.flying;
  if (player.flyScale !== shownScale) showFlySpeed(player.flyScale);
  camera.position.set(player.position.x, player.position.y + PLAYER.eyeHeight - PLAYER.crouchDrop * player.crouch, player.position.z);
  updateTravel(performance.now());
  camera.rotation.set(player.pitch, player.yaw, 0);
  world.frame(camera, renderer, HORIZON); // terrain v2's rings follow the camera
  sky.position.copy(camera.position);
  sky.updateMatrixWorld();
  updateHud(hud, player, toLonLat, boost);
  updateLookAt(performance.now());
  updateReader(performance.now());
  const wantArea = mapAreaAt(player.position);
  if (world.changed || wantArea.key !== mapArea?.key) { world.changed = false; mapDirty = true; }
  // While a group's tiles are still coming in, the map waits for the last of them.
  if (mapDirty && !(world.pending.length && wantArea.key === mapArea?.key)) {
    mapDirty = false;
    mapArea = wantArea;
    beginMap(mapArea);
  }
  if (minimap.drawing) minimap.step(renderer, MAP_TILES, MAP_BYTES);
  updateTiles(performance.now());
  camera.updateMatrixWorld(); // the labels are placed by it
  landmarks.update(camera, window.innerWidth, window.innerHeight);
  runWater(Math.min(raw, 0.25), frameStart);
  if (REST && resting(raw, frameStart)) return;
  programs.flush();
  stats?.begin();
  renderer.render(scene, camera);
  stats?.end();
  adaptation?.update(dt);
  minimap.draw(renderer, player.position.x, player.position.z, player.yaw, player.flying);
  stats?.update();
}
renderer.setAnimationLoop(frame);

// #bench: times the drawing on this machine, once everything has loaded
// (src/render/bench.js), and shows the figures.
if (location.hash.includes('bench')) {
  const settled = setInterval(async () => {
    if (world.busy()) return;
    clearInterval(settled);
    renderer.setAnimationLoop(null);
    overlay.classList.add('hidden');
    renderer.setPixelRatio(DPR);
    const { runBench } = await import('./render/bench.js');
    window.__bench = await runBench({
      renderer, groundAt, start: spawn, materials: () => world.materials(),
      draw: () => { renderer.info.reset(); renderer.render(scene, camera); },
      show(x, y, z, yaw, pitch) {
        camera.position.set(x, y, z);
        camera.rotation.set(pitch, yaw, 0);
        camera.updateMatrixWorld();
        sky.position.copy(camera.position);
        sky.updateMatrixWorld();
        world.frame(camera, renderer);
        if (HORIZON) world.horizon.update(x, y, z, 4);
        placeTiles();
      },
    });
    renderer.setAnimationLoop(frame);
  }, 500);
}

// For automated checks and console poking.
window.__app = { startGlide, get glide() { return glide; }, player, camera, scene, controls, renderer, colliders, groundAt, collide, insideSolid, leaveWalls, landmarks, adaptation, quality, world, travelTo, andesMap, toggleMap };
