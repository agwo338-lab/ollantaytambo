import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { acceleratedRaycast, computeBoundsTree } from 'three-mesh-bvh';
import { SITE } from './shared/config.js';
import { createPlayer, PLAYER, stepPlayer } from './player/physics.js';
import { PlayerControls } from './player/PlayerControls.js';
import { createSky } from './render/sky.js';
import { formatMoment, updateHud } from './hud.js';

THREE.Mesh.prototype.raycast = acceleratedRaycast;
THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
// Lighting and tone mapping are baked into the vertex colours.
renderer.toneMapping = THREE.NoToneMapping;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 40000);
camera.rotation.order = 'YXZ';

const status = document.getElementById('status');
const gltf = await new GLTFLoader().loadAsync('baked/scene.glb', (e) => {
  if (e.total) status.textContent = `Loading ${Math.round((e.loaded / e.total) * 100)}%`;
}).catch((err) => {
  status.textContent = 'Could not load baked/scene.glb. Run `npm run bake`.';
  throw err;
});
scene.add(gltf.scene);

const info = gltf.scene.userData;
const sky = createSky(info.sky, info.sun.direction);
scene.add(sky);
scene.fog = new THREE.Fog(new THREE.Color().setRGB(...info.sky.horizon), 4000, 30000);

const colliders = [];
gltf.scene.traverse((o) => {
  if (o.isMesh && o.userData.collide) {
    o.geometry.computeBoundsTree();
    colliders.push(o);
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

const half = SITE.extent / 2 - 10;
const bounds = { minX: -half, maxX: half, minZ: -half, maxZ: half, maxY: 7000 };

const player = createPlayer({ yaw: Math.PI * 0.75 });
player.position.y = groundAt(0, 0, 10000) ?? 2850;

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

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  stepPlayer(player, controls.input, dt, groundAt, bounds);
  camera.position.set(player.position.x, player.position.y + PLAYER.eyeHeight, player.position.z);
  camera.rotation.set(player.pitch, player.yaw, 0);
  sky.position.copy(camera.position);
  updateHud(hud, player);
  renderer.render(scene, camera);
});

// For automated checks and console poking.
window.__app = { player, camera, scene };
