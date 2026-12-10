import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { acceleratedRaycast, computeBoundsTree } from 'three-mesh-bvh';
import { SITE, sceneToLonLat } from './shared/config.js';
import { createPlayer, PLAYER, stepPlayer } from './player/physics.js';
import { PlayerControls } from './player/PlayerControls.js';
import { createBakedMaterial, featureColorTexture, PATTERNS } from './render/bakedMaterial.js';
import { TOWN } from './shared/params/index.js';
import { createSky } from './render/sky.js';
import { createAdaptation } from './render/adaptation.js';
import { createBVHPool } from './render/bvhPool.js';
import { formatMoment, updateHud } from './hud.js';
import { attributions, SOURCES } from './shared/sources.js';
import { STATUS } from './shared/params/schema.js';
import { createStats } from './render/stats.js';
import { createReader } from './reader.js';
import { createMinimap } from './minimap.js';
import { createLandmarks } from './landmarks.js';
import { createAndesMap } from './map/andesMap.js';
import { EVIDENCE_COLORS, fillLegend } from './render/evidence.js';
// Each site's bake manifest (loaded only for the site being visited), and the
// scene files imported as URLs so the build content-hashes them and they can
// be cached forever.
const manifests = import.meta.glob('../baked/*/manifest.json', { import: 'default' });
const manifestLoader = manifests[`../baked/${SITE.id}/manifest.json`];
if (!manifestLoader) throw new Error(`No bake for site ${SITE.id}: run npm run bake`);
const manifest = await manifestLoader();

const sceneUrls = import.meta.glob('../baked/*/*/*.glb', { query: '?url', import: 'default', eager: true });

THREE.Mesh.prototype.raycast = acceleratedRaycast;
THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;

// Multisampling only on low-density screens: on high-density ones the pixels
// are already small, and MSAA at twice the resolution costs the most fill.
const DPR = Math.min(window.devicePixelRatio, 2);
const renderer = new THREE.WebGLRenderer({ antialias: DPR < 1.5, powerPreference: 'high-performance' });
renderer.setPixelRatio(DPR);
renderer.setSize(window.innerWidth, window.innerHeight);
// Lighting and tone mapping are baked into the vertex colours.
renderer.toneMapping = THREE.NoToneMapping;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
// The scene is static: matrices are computed once on load, and the sky,
// the only thing that moves, is updated by hand each frame.
scene.matrixWorldAutoUpdate = false;
const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 40000);
camera.rotation.order = 'YXZ';

const status = document.getElementById('status');
for (const line of attributions()) {
  const el = document.createElement('p');
  el.className = 'attribution';
  el.textContent = line;
  document.getElementById('attribution').append(el);
}
// The moment to show: ?moment=<id>, else the first the bake wrote.
const wanted = new URLSearchParams(location.search).get('moment');
const info = manifest.moments.find((m) => m.id === wanted) ?? manifest.moments[0];
const sky = createSky(info.sky, info.sun.direction, info.lighting);
scene.add(sky);
// Fog fades to the horizon sky's radiance, before tone mapping. Parts with a
// shadow texture get their own material carrying it. Every vertex names its
// entry in the feature table (a part, or a surveyed feature), which gives
// the readout its text and the evidence overlay its colour.
const fog = { color: info.sky.horizon, near: 4000, far: 30000 };
const featureTable = manifest.features ?? [];
const featureColors = featureColorTexture(featureTable, (e) => EVIDENCE_COLORS[e.evidence] ?? [1, 1, 1], (e) => PATTERNS[e.pattern] ?? 0);
const materials = new Map();
let currentExposure = info.lighting.exposure; // follows the eye's adaptation
let evidenceMix = 0; // the evidence overlay's strength, 0 when off
const materialFor = (o) => {
  const { sunMap, sunTexel = null, part, surface = null } = o.userData;
  const key = `${sunMap ? part : ''}|${surface ?? ''}`;
  if (!materials.has(key)) {
    // sunMap: the top-down texture's bounds, or 'uv' for a sun atlas whose
    // vertices carry their texture coordinates.
    const map = sunMap ? { texture: o.material.map, bounds: Array.isArray(sunMap) ? sunMap : null, texel: sunTexel } : null;
    const material = createBakedMaterial({ ...info.lighting, sunDirection: info.sun.direction }, fog, map, featureColors, TOWN.street.stoneSize.value, surface);
    material.uniforms.evidenceMix.value = evidenceMix;
    material.uniforms.exposure.value = currentExposure;
    materials.set(key, material);
  }
  return materials.get(key);
};

// collide: 'ground' meshes carry the player; 'solid' ones also block
// sideways movement. Every full-detail tile gets a bounds tree, built in
// workers; ground and buildings join collision once theirs is ready, and the
// required groups wait for them before exploring starts.
const colliders = [];
const solids = [];
const pickables = [];
const buildBVH = createBVHPool(Math.max(1, Math.min(3, (navigator.hardwareConcurrency ?? 2) - 1)));
// Small objects (the life layer) are drawn only near the camera: beyond this
// they cover a pixel or two. Tiles are hidden by the distance to their bounds.
// Trees beyond 4 km are a few pixels tall; the terrain's land-cover albedo
// carries the woods' colour there.
const CULL_DISTANCE = { life: 90, vegetation: 4000 };
// Each tile: its full mesh and simplified levels (written by the bake with
// the distance from which each is drawn), the distance it is hidden beyond.
const tiles = new Map();
function releaseArray() { this.array = null; }
function addGroup(gltf, group) {
  const root = gltf.scene;
  root.name = group;
  // The scene is static: compute its matrices once.
  root.traverse((o) => { o.matrixAutoUpdate = false; o.updateMatrix(); });
  root.updateMatrixWorld(true);
  const ready = [];
  root.traverse((o) => {
    if (!o.isMesh) return;
    for (const [stored, name] of [['irradiance', 'irradiance'], ['feature', 'feature'], ['sunuv', 'sunUv'], ['up', 'up'], ['slope', 'slope'], ['facing', 'facing']]) {
      // Simplified levels share the tile's attributes, already renamed.
      if (!o.geometry.getAttribute(`_${stored}`)) continue;
      o.geometry.setAttribute(name, o.geometry.getAttribute(`_${stored}`));
      o.geometry.deleteAttribute(`_${stored}`);
    }
    // Only the GPU needs the shading attributes: their arrays are let go
    // once uploaded (position, index and feature stay, for collision and
    // picking).
    for (const name of ['color', 'irradiance', 'sunUv', 'up', 'slope', 'facing']) {
      const a = o.geometry.getAttribute(name);
      if (a && !a.isInterleavedBufferAttribute) a.onUpload(releaseArray);
    }
    const material = materialFor(o);
    o.material.dispose();
    o.material = material;
    const { part, tile: key, lod = 0, far = 0 } = o.userData;
    const id = `${group}/${part}/${key}`;
    let t = tiles.get(id);
    if (!t) {
      o.geometry.computeBoundingSphere();
      const s = o.geometry.boundingSphere;
      tiles.set(id, (t = { levels: [], centre: s.center.clone().applyMatrix4(o.matrixWorld), radius: s.radius * o.matrixWorld.getMaxScaleOnAxis(), cull: CULL_DISTANCE[group] ?? Infinity }));
    }
    t.levels[lod] = { o, far };
    // Simplified levels are only drawn; collision and picking use the tile.
    if (lod > 0) return;
    const collide = o.userData.collide;
    ready.push(buildBVH(o.geometry).then(() => {
      pickables.push(o);
      if (collide) colliders.push(o);
      if (collide === 'solid') solids.push({ o, centre: t.centre, radius: t.radius });
    }));
  });
  for (const t of tiles.values()) t.levels = t.levels.filter(Boolean);
  scene.add(root);
  return Promise.all(ready);
}

// Groups load in the manifest's order; exploring starts once the required
// ones are in, and the rest stream in afterwards.
MeshoptDecoder.useWorkers?.(Math.max(1, Math.min(4, (navigator.hardwareConcurrency ?? 2) - 1)));
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const required = info.groups.filter((g) => g.required);
const requiredBytes = required.reduce((s, g) => s + g.bytes, 0);
let loadedBytes = 0;
const loadGroup = (g, report) => loader.loadAsync(sceneUrls[`../baked/${g.file}`], (e) => {
  if (report) status.textContent = `Loading ${Math.round(((loadedBytes + e.loaded) / requiredBytes) * 100)}%`;
}).then((gltf) => { if (report) loadedBytes += g.bytes; return addGroup(gltf, g.name); });
try {
  for (const g of required) await loadGroup(g, true);
} catch (err) {
  status.textContent = 'Could not load the baked scene. Run `npm run bake`.';
  throw err;
}
// The minimap is drawn from above once the required groups are in, and again
// when the rest have streamed in (in the frame loop, which owns the culling).
let mapDirty = true;
(async () => {
  for (const g of info.groups.filter((x) => !x.required)) await loadGroup(g, false);
  mapDirty = true;
})();

const raycaster = new THREE.Raycaster();
raycaster.firstHitOnly = true;
const down = new THREE.Vector3(0, -1, 0);
const origin = new THREE.Vector3();
function groundAt(x, z, fromY) {
  raycaster.set(origin.set(x, fromY, z), down);
  const hit = raycaster.intersectObjects(colliders, false)[0];
  return hit ? hit.point.y : null;
}

// Sideways collision: rays along the move at knee, waist and head height,
// from the player's centre and both sides, clip it to stay `radius` clear.
const side = new THREE.Vector3();
const dir = new THREE.Vector3();
const sideRay = new THREE.Raycaster();
sideRay.firstHitOnly = true;
const HEIGHTS = [PLAYER.stepHeight + 0.05, 1.0, PLAYER.height - 0.05];
// Only buildings within reach of the player are tested; the list is renewed
// with the culling, five times a second.
let nearSolids = [];
const REACH = 40; // m, beyond the fastest flight in a fifth of a second
function collide(x, y, z, dx, dz) {
  const d = Math.hypot(dx, dz);
  if (d === 0 || nearSolids.length === 0) return [dx, dz];
  dir.set(dx / d, 0, dz / d);
  const r = PLAYER.radius;
  let allowed = d;
  for (const h of HEIGHTS) {
    for (const o of [-r, 0, r]) {
      // Offset perpendicular to the move.
      side.set(x - dir.z * o, y + h, z + dir.x * o);
      sideRay.set(side, dir);
      sideRay.far = d + r;
      const hit = sideRay.intersectObjects(nearSolids, false)[0];
      if (hit) allowed = Math.min(allowed, Math.max(0, hit.distance - r));
    }
  }
  return [dir.x * allowed, dir.z * allowed];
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

const half = SITE.extent / 2 - 10;
const bounds = { minX: -half, maxX: half, minZ: -half, maxZ: half, maxY: 7000 };

const spawn = info.spawn ?? { x: 0, z: 0, yaw: Math.PI * 0.75 };
const player = createPlayer({ x: spawn.x, z: spawn.z, yaw: spawn.yaw });
player.position.y = groundAt(spawn.x, spawn.z, 10000) ?? 2850;

const controls = new PlayerControls(player, renderer.domElement);
const overlay = document.getElementById('overlay');
overlay.addEventListener('click', () => controls.engage());
controls.onActiveChange = (active, dragMode) => {
  overlay.classList.toggle('hidden', active || andesMap.open);
  document.body.classList.toggle('drag-look', active && dragMode);
  if (!active && dragMode) status.textContent = 'Click to continue (drag to look)';
};
document.getElementById('moment').textContent = formatMoment(info.moment);
document.getElementById('site-name').textContent = SITE.name;
document.title = `${SITE.name} — Tawantinsuyu`;
status.textContent = 'Click to explore';
overlay.classList.add('ready');
const hud = document.getElementById('hud');

// The flight speed, briefly under the crosshair when the wheel changes it
// (and when it returns to 100% at rest).
const flySpeed = document.getElementById('flyspeed');
let shownScale = player.flyScale, flySpeedTimer = 0;
function showFlySpeed(scale) {
  shownScale = scale;
  flySpeed.textContent = `Fly speed ${Math.round(scale * 100)}%`;
  flySpeed.classList.add('shown');
  clearTimeout(flySpeedTimer);
  flySpeedTimer = setTimeout(() => flySpeed.classList.remove('shown'), 900);
}
controls.onFlySpeed = showFlySpeed;

// Ctrl crouches, and browsers close the tab on Ctrl+W before a page can
// stop it: ask first while the mouse is captured.
window.addEventListener('beforeunload', (e) => { if (controls.active) e.preventDefault(); });

// U tints the scene by evidence class.
const legend = document.getElementById('legend');
fillLegend(legend);
function toggleEvidence() {
  evidenceMix = legend.classList.toggle('shown') ? 0.75 : 0;
  for (const m of materials.values()) m.uniforms.evidenceMix.value = evidenceMix;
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
  const hit = picker.intersectObjects(pickables, false)[0];
  const id = hit?.face ? hit.object.geometry.getAttribute('feature')?.getX(hit.face.a) : undefined;
  const d = id === undefined ? null : featureTable[id] ?? null;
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
// feature or part under their feet, else the town's. The panel follows the player while open.
const TOWN_ARTICLE = SITE.article;
const places = featureTable.filter((e) => e.ring && e.article).map((e) => {
  const r = e.ring;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, area = 0;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); z0 = Math.min(z0, r[i + 1]); z1 = Math.max(z1, r[i + 1]);
    area += (r[j] - r[i]) * (r[j + 1] + r[i + 1]);
  }
  return { entry: e, ring: r, x0, x1, z0, z1, area: Math.abs(area / 2) };
}).sort((a, b) => a.area - b.area);
const inRing = (r, x, z) => {
  let inside = false;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    if ((r[i + 1] > z) !== (r[j + 1] > z) && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) inside = !inside;
  }
  return inside;
};
function articleAt({ x, y, z }) {
  raycaster.set(origin.set(x, y + 0.5, z), down);
  const hit = raycaster.intersectObjects(colliders, false)[0];
  const id = hit?.face ? hit.object.geometry.getAttribute('feature')?.getX(hit.face.a) : undefined;
  const below = id === undefined ? null : featureTable[id];
  const place = places.find((p) => x >= p.x0 && x <= p.x1 && z >= p.z0 && z <= p.z1 && inRing(p.ring, x, z));
  if (place) return place.entry.article;
  return below?.article ?? TOWN_ARTICLE;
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

// Dynamic resolution: when frames run long, the drawing buffer shrinks in
// steps (down to 60% of the screen's density) and grows back when there is
// headroom, measured over half a second at a time.
const resolution = { scale: 1, frames: 0, time: 0 };
function adaptResolution(dt) {
  resolution.frames++;
  resolution.time += dt;
  if (resolution.time < 0.5) return;
  const ms = (resolution.time / resolution.frames) * 1000;
  resolution.frames = 0; resolution.time = 0;
  const next = ms > 24 ? Math.max(0.6, resolution.scale - 0.1) : ms < 14 ? Math.min(1, resolution.scale + 0.05) : resolution.scale;
  if (next !== resolution.scale) { resolution.scale = next; renderer.setPixelRatio(DPR * next); }
}
// Five times a second: each tile shows the level for its distance (from the
// camera to its bounds), or nothing beyond its cull distance.
let lastCull = 0;
function updateTiles(now) {
  if (now - lastCull < 200) return;
  lastCull = now;
  for (const t of tiles.values()) {
    const d = t.centre.distanceTo(camera.position) - t.radius;
    let shown = d < t.cull ? 0 : -1;
    if (shown === 0) for (let i = 1; i < t.levels.length; i++) if (d >= t.levels[i].far) shown = i;
    for (let i = 0; i < t.levels.length; i++) t.levels[i].o.visible = i === shown;
  }
  const p = player.position;
  nearSolids = solids.filter((s) => s.centre.distanceTo(p) - s.radius < REACH).map((s) => s.o);
}

const minimap = createMinimap(document.getElementById('minimap'));
// The eye adapts to the dark (src/render/adaptation.js); ?adapt=0 keeps the
// scene's exposure fixed.
const adaptation = new URLSearchParams(location.search).get('adapt') === '0' ? null
  : createAdaptation(renderer, info.lighting, (e) => {
    currentExposure = e;
    for (const m of materials.values()) m.uniforms.exposure.value = e;
    sky.material.uniforms.exposure.value = e;
  });
const landmarks = createLandmarks(document.getElementById('landmarks'), groundAt, colliders);

// The map (M) frees the mouse while it is open and takes it back on closing.
const andesMap = createAndesMap(document.getElementById('map'), {
  where: () => {
    const { lon, lat } = sceneToLonLat(player.position.x, player.position.z);
    return { lon, lat, yaw: player.yaw };
  },
  onClose: () => toggleMap(),
});
function toggleMap() {
  if (andesMap.open) {
    andesMap.hide();
    document.body.classList.remove('mapping');
    controls.engage();
  } else {
    andesMap.show();
    document.body.classList.add('mapping');
    controls.disengage();
  }
}

let lastFrame = performance.now();
let wasFlying = false;
renderer.setAnimationLoop(() => {
  const frameStart = performance.now();
  renderer.info.reset();
  const raw = (frameStart - lastFrame) / 1000;
  lastFrame = frameStart;
  const dt = Math.min(raw, 0.05);
  adaptResolution(raw);
  // Flight ends on landing (in stepPlayer) or by a double-tap of Space
  // between frames: compare with the last frame's state.
  stepPlayer(player, controls.input, dt, groundAt, bounds, collide);
  if (wasFlying && !player.flying) leaveWalls();
  wasFlying = player.flying;
  if (player.flyScale !== shownScale) showFlySpeed(player.flyScale);
  camera.position.set(player.position.x, player.position.y + PLAYER.eyeHeight - PLAYER.crouchDrop * player.crouch, player.position.z);
  camera.rotation.set(player.pitch, player.yaw, 0);
  sky.position.copy(camera.position);
  sky.updateMatrixWorld();
  updateHud(hud, player);
  updateLookAt(performance.now());
  updateReader(performance.now());
  if (mapDirty) {
    mapDirty = false;
    minimap.snapshot(renderer, scene, (all) => {
      sky.visible = !all;
      for (const t of tiles.values()) t.levels.forEach((l, i) => { l.o.visible = all && i === 0; });
      if (!all) lastCull = 0;
    });
  }
  updateTiles(performance.now());
  renderer.render(scene, camera);
  adaptation?.update(dt);
  landmarks.update(camera, window.innerWidth, window.innerHeight);
  minimap.draw(renderer, player.position.x, player.position.z, player.yaw, player.flying);
  stats?.update();
});

// For automated checks and console poking.
window.__app = { player, camera, scene, controls, renderer, colliders, groundAt, collide, insideSolid, leaveWalls, landmarks, adaptation };
