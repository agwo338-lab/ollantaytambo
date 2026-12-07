import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { acceleratedRaycast, computeBoundsTree } from 'three-mesh-bvh';
import { SITE } from './shared/config.js';
import { createPlayer, PLAYER, stepPlayer } from './player/physics.js';
import { PlayerControls } from './player/PlayerControls.js';
import { createBakedMaterial } from './render/bakedMaterial.js';
import { createSky } from './render/sky.js';
import { formatMoment, updateHud } from './hud.js';
import { attributions } from './shared/sources.js';
import { STATUS } from './shared/params/schema.js';
import { createStats } from './render/stats.js';
import { EVIDENCE_COLORS, fillLegend } from './render/evidence.js';
// Imported as a URL so the build content-hashes it and it can be cached forever.
import sceneUrl from '../baked/scene.glb?url';

THREE.Mesh.prototype.raycast = acceleratedRaycast;
THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
// Lighting and tone mapping are baked into the vertex colours.
renderer.toneMapping = THREE.NoToneMapping;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 40000);
camera.rotation.order = 'YXZ';

const status = document.getElementById('status');
for (const line of attributions()) {
  const el = document.createElement('p');
  el.className = 'attribution';
  el.textContent = line;
  document.getElementById('attribution').append(el);
}
const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(sceneUrl, (e) => {
  if (e.total) status.textContent = `Loading ${Math.round((e.loaded / e.total) * 100)}%`;
}).catch((err) => {
  status.textContent = 'Could not load the baked scene. Run `npm run bake`.';
  throw err;
});
scene.add(gltf.scene);
// The scene is static: compute its matrices once.
gltf.scene.traverse((o) => { o.matrixAutoUpdate = false; o.updateMatrix(); });
gltf.scene.updateMatrixWorld(true);

const info = gltf.scene.userData;
const sky = createSky(info.sky, info.sun.direction, info.lighting);
scene.add(sky);
// Fog fades to the horizon sky's radiance, before tone mapping. Parts with a
// shadow texture get their own material carrying it; materials also differ
// by evidence class, for the overlay.
const fog = { color: info.sky.horizon, near: 4000, far: 30000 };
const materials = new Map();
const materialFor = (o) => {
  const { sunMap, part, evidence } = o.userData;
  const key = `${sunMap ? part : ''}|${evidence}`;
  if (!materials.has(key)) {
    const map = sunMap ? { texture: o.material.map, bounds: sunMap } : null;
    materials.set(key, createBakedMaterial(info.lighting, fog, map, EVIDENCE_COLORS[evidence]));
  }
  return materials.get(key);
};
gltf.scene.traverse((o) => {
  if (!o.isMesh) return;
  o.geometry.setAttribute('irradiance', o.geometry.getAttribute('_irradiance'));
  o.geometry.deleteAttribute('_irradiance');
  const material = materialFor(o);
  o.material.dispose();
  o.material = material;
});

// collide: 'ground' meshes carry the player; 'solid' ones also block
// sideways movement (true, from older bakes, counts as ground).
const colliders = [];
const solids = [];
gltf.scene.traverse((o) => {
  if (o.isMesh && o.userData.collide) {
    o.geometry.computeBoundsTree();
    colliders.push(o);
    if (o.userData.collide === 'solid') solids.push(o);
  }
});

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
function collide(x, y, z, dx, dz) {
  const d = Math.hypot(dx, dz);
  if (d === 0 || solids.length === 0) return [dx, dz];
  dir.set(dx / d, 0, dz / d);
  const r = PLAYER.radius;
  let allowed = d;
  for (const h of HEIGHTS) {
    for (const o of [-r, 0, r]) {
      // Offset perpendicular to the move.
      side.set(x - dir.z * o, y + h, z + dir.x * o);
      sideRay.set(side, dir);
      sideRay.far = d + r;
      const hit = sideRay.intersectObjects(solids, false)[0];
      if (hit) allowed = Math.min(allowed, Math.max(0, hit.distance - r));
    }
  }
  return [dir.x * allowed, dir.z * allowed];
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
  overlay.classList.toggle('hidden', active);
  document.body.classList.toggle('drag-look', active && dragMode);
  if (!active && dragMode) status.textContent = 'Click to continue (drag to look)';
};
document.getElementById('moment').textContent = formatMoment(info.moment);
status.textContent = 'Click to explore';
overlay.classList.add('ready');
const hud = document.getElementById('hud');

// U tints the scene by evidence class.
const legend = document.getElementById('legend');
fillLegend(legend);
function toggleEvidence() {
  const on = legend.classList.toggle('shown');
  for (const m of materials.values()) m.uniforms.evidenceMix.value = on ? 0.75 : 0;
}

// What the crosshair rests on, named in the readout; I opens its article.
// Ground and buildings have bounds trees for collision; the rest get theirs
// once the browser is idle.
const lookAt = document.getElementById('lookat');
const pickables = [...colliders];
const idle = window.requestIdleCallback ?? ((f) => setTimeout(f, 200));
const pending = [];
gltf.scene.traverse((o) => { if (o.isMesh && !o.userData.collide) pending.push(o); });
idle(function more() {
  const o = pending.pop();
  if (!o) return;
  o.geometry.computeBoundsTree();
  pickables.push(o);
  idle(more);
});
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
  const d = hit?.object.userData ?? null;
  if (d?.label === lookedAt?.label) return;
  lookedAt = d;
  lookAt.replaceChildren();
  if (!d) return;
  const chip = document.createElement('span');
  chip.className = 'chip';
  chip.style.background = `rgb(${(EVIDENCE_COLORS[d.evidence] ?? [1, 1, 1]).map((c) => Math.round(c * 255)).join(',')})`;
  lookAt.append(chip, `${d.label} · ${STATUS[d.evidence] ?? 'Unknown'}`);
  if (d.article) {
    const hint = document.createElement('span');
    hint.className = 'hint';
    hint.textContent = ' · I: read more';
    lookAt.append(hint);
  }
}
const articleUrl = (slug) => `encyclopedia/${slug}.html`;
document.addEventListener('keydown', (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'KeyU') toggleEvidence();
  if (e.code === 'KeyI' && lookedAt?.article) {
    controls.disengage();
    window.open(articleUrl(lookedAt.article), '_blank', 'noopener');
  }
});
const stats = createStats(renderer); // shown with #stats in the URL

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  stepPlayer(player, controls.input, dt, groundAt, bounds, collide);
  camera.position.set(player.position.x, player.position.y + PLAYER.eyeHeight, player.position.z);
  camera.rotation.set(player.pitch, player.yaw, 0);
  sky.position.copy(camera.position);
  updateHud(hud, player);
  updateLookAt(performance.now());
  renderer.render(scene, camera);
  stats?.update();
});

// For automated checks and console poking.
window.__app = { player, camera, scene, controls };
