// The morning's clouds: some hundreds of small cumulus on the ridges, each
// one of a few volumes cut into soft puffs (tools/sky/clouds.py, parameters in
// src/shared/params/clouds.js). A puff is a disc facing the eye that carries
// the light at its place in the volume, the sun's and the sky's, and how the
// sun's changes across it; its texture holds the finer billows. All are one
// instanced draw, blended from the farthest to the nearest: an instance is
// only a number, its data stand in a texture. They do not move.
import * as THREE from 'three';
import { AIR_GLSL, airUniforms } from '../render/air.js';
import { TONEMAP_GLSL } from '../render/tonemap.js';
import { CLOUDS } from '../shared/params/clouds.js';

export const bytesOf = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
export const float = (v) => { const s = String(v); return /[.e]/.test(s) ? s : `${s}.0`; };
const WIDE = 256, FIELDS = 4; // the puffs' texture: puffs a row, texels a puff
const G = CLOUDS.asymmetry.value;

/** The sun's light sent on once by drops, times pi, for light from `sunDir` seen along `dir` (Henyey and Greenstein). */
export const PHASE_GLSL = /* glsl */ `
  float once(vec3 dir) {
    float m = 1.0 + ${float(G * G)} - ${float(2 * G)} * clamp(dot(dir, sunDir), -1.0, 1.0);
    return ${float((1 - G * G) / 4)} / (m * sqrt(m));
  }`;

// Four puffs of heaped small billows: red the depth of cloud through each point, green and blue the way its face leans.
function puffTexture(size = 64) {
  const out = new Uint8Array(size * size * 16);
  let seed = 7;
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2 ** 32; };
  for (let k = 0; k < 4; k++) {
    const balls = Array.from({ length: 18 }, () => { const a = random() * 6.2832, r = Math.sqrt(random()) * 0.62; return [Math.cos(a) * r, Math.sin(a) * r, 0.2 + 0.26 * random() * (1.1 - r)]; });
    const h = new Float32Array(size * size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const u = ((x + 0.5) / size) * 2 - 1, v = ((y + 0.5) / size) * 2 - 1, d = Math.hypot(u, v);
      let sum = 0;
      for (const [a, b, r] of balls) { const q = ((u - a) ** 2 + (v - b) ** 2) / (r * r); if (q < 1) sum += r * (1 - q) ** 2; }
      h[y * size + x] = (0.8 * Math.max(0, 1 - d * d) ** 1.5 + 0.75 * sum) * Math.min(1, Math.max(0, (0.98 - d) / 0.3));
    }
    const at = (x, y) => h[Math.min(size - 1, Math.max(0, y)) * size + Math.min(size - 1, Math.max(0, x))];
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const i = ((y + (k >> 1) * size) * size * 2 + x + (k & 1) * size) * 4, lean = (a) => Math.round(127.5 * (1 + Math.max(-1, Math.min(1, a * size * 0.16))));
      out[i] = Math.min(255, h[y * size + x] * 200);
      out[i + 1] = lean(at(x - 1, y) - at(x + 1, y)); out[i + 2] = lean(at(x, y - 1) - at(x, y + 1)); out[i + 3] = 255;
    }
  }
  const t = new THREE.DataTexture(out, size * 2, size * 2);
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

export function createClouds({ group, evidence, curvature, exposure, toe, light, sunDirection }) {
  const blank = new THREE.DataTexture(new Float32Array(4), 1, 1, THREE.RGBAFormat, THREE.FloatType);
  blank.needsUpdate = true;
  const white = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  white.needsUpdate = true;
  const material = new THREE.ShaderMaterial({
    name: 'clouds',
    transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: {
      ...airUniforms,
      exposure: { value: exposure }, toe: { value: toe }, curvature: { value: curvature },
      puffs: { value: blank }, billows: { value: white },
      sunLight: { value: new THREE.Vector3(...light.sun) }, skyLight: { value: new THREE.Vector3(...light.sky) }, sunDir: { value: new THREE.Vector3(...sunDirection) },
      evidenceMix: { value: 0 }, evidence: { value: new THREE.Vector3(...evidence) },
    },
    vertexShader: /* glsl */ `
      uniform sampler2D puffs;
      uniform vec3 sunDir;
      uniform float curvature;
      attribute float puff;
      varying vec2 vUv, vAt;
      varying vec4 vTurn;     // the puff's turn (cos, sin), its opacity, the sun's light sent on once
      varying vec4 vLight;    // sun and sky at the centre, the sun's change across and up
      varying vec3 vRel, vSunTo;
      ${PHASE_GLSL}
      void main() {
        ivec2 at = ivec2(int(mod(puff, ${float(WIDE)})) * ${FIELDS}, int(puff / ${float(WIDE)}));
        vec4 a = texelFetch(puffs, at, 0), b = texelFetch(puffs, at + ivec2(1, 0), 0), c = texelFetch(puffs, at + ivec2(2, 0), 0);
        vec3 rel = a.xyz - cameraPosition;
        float d = length(rel), turn = puff * 2.39996;
        vec3 z = rel / d, right = normalize(cross(z, vec3(0.0, 1.0, 1e-4))), up = cross(right, z);
        // Drawn a radius nearer: a slope a puff leans on does not cut it.
        vec3 v = rel - z * min(a.w, 0.5 * d) + (right * position.x + up * position.y) * a.w * (1.0 - min(a.w, 0.5 * d) / d);
        vRel = rel;
        vTurn = vec4(cos(turn), sin(turn), b.z * smoothstep(1.0, 3.5, d / a.w), once(z));
        vUv = position.xy;
        vAt = vec2(mod(puff, 2.0), mod(floor(puff * 0.5), 2.0));
        vLight = vec4(b.xy, dot(c.xyz, right), dot(c.xyz, up));
        vLight.x -= 0.5 * dot(c.xyz, z);
        vSunTo = vec3(dot(sunDir, right), dot(sunDir, up), -dot(sunDir, z));
        v.y -= dot(v.xz, v.xz) * curvature;
        gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + v, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D billows;
      uniform vec3 sunLight, skyLight;
      uniform float exposure, toe, evidenceMix;
      uniform vec3 evidence;
      varying vec2 vUv, vAt;
      varying vec4 vTurn, vLight;
      varying vec3 vRel, vSunTo;
      ${TONEMAP_GLSL}
      ${AIR_GLSL}
      void main() {
        if (dot(vUv, vUv) > 1.0) discard;
        vec2 q = vec2(vTurn.x * vUv.x - vTurn.y * vUv.y, vTurn.y * vUv.x + vTurn.x * vUv.y);
        vec4 t = texture2D(billows, (q * 0.49 + 0.5 + vAt) * 0.5);
        float alpha = 1.0 - exp(-3.4 * vTurn.z * t.r);
        vec2 lean = t.gb * 2.0 - 1.0;
        lean = vec2(vTurn.x * lean.x + vTurn.y * lean.y, -vTurn.y * lean.x + vTurn.x * lean.y);
        // The sun through the cloud (two-stream), brighter on the billows' sides that face it; and what thin edges send on once.
        float sun = max(0.05, vLight.x + dot(vLight.zw, vUv)) * (1.0 + 0.42 * dot(vec3(lean, 0.0), vSunTo));
        vec3 light = sunLight * (0.62 * sun + vTurn.w * vLight.x * vLight.x * (1.0 - alpha)) + skyLight * (vLight.y + 0.06 * lean.y);
        gl_FragColor = vec4(tonemap(haze(light, vRel), exposure, toe), 1.0);
        if (evidenceMix > 0.0) gl_FragColor.rgb = mix(gl_FragColor.rgb, evidence * (0.3 + 1.2 * dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722))), evidenceMix);
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * alpha, alpha);
      }`,
  });

  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.instanceCount = 0;
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'clouds';
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  mesh.renderOrder = 2e6; // after the sky

  let ready = false, stamp = null, order = null;
  const clouds = [];
  let least = 0; // the smallest cloud drawn: its half width by its distance
  const eye = new THREE.Vector3(Infinity), to = new THREE.Vector3();
  async function load(data) {
    if (!data) return null;
    const shapes = data.shapes.map((s) => new Int16Array(bytesOf(s).buffer));
    for (let i = 0, first = 0; i < data.clouds.length; i += 5) {
      const [x, y, z, k, size] = data.clouds.slice(i, i + 5), n = shapes[k].length / 10;
      clouds.push({ x: x * 10, y, z: z * 10, shape: shapes[k], size: size / 1000, first, n, order: null, from: new THREE.Vector3(), far: 0 });
      first += n;
    }
    const total = clouds.reduce((n, c) => n + c.n, 0);
    // Not the puffs that would lie in the ground.
    const stands = bytesOf(data.stands), there = (i) => (stands[i >> 3] >> (i & 7)) & 1;
    for (const c of clouds) c.order = Uint16Array.from({ length: c.n }, (_, i) => i).filter((i) => there(c.first + i));
    order = new THREE.InstancedBufferAttribute(new Float32Array(total), 1);
    order.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('puff', order);
    const rows = Math.ceil(total / WIDE), texels = new Float32Array(rows * WIDE * FIELDS * 4);
    for (const c of clouds) for (let i = 0; i < c.n; i++) {
      const s = c.shape, j = i * 10, o = (c.first + i) * FIELDS * 4;
      texels.set([c.x + (s[j] / 4) * c.size, c.y + (s[j + 1] / 4) * c.size, c.z + (s[j + 2] / 4) * c.size, (s[j + 3] / 4) * c.size, s[j + 4] / 4096, s[j + 5] / 4096, s[j + 9] / 4096, 0, s[j + 6] / 4096, s[j + 7] / 4096, s[j + 8] / 4096, 0], o);
    }
    const texture = new THREE.DataTexture(texels, WIDE * FIELDS, rows, THREE.RGBAFormat, THREE.FloatType);
    texture.needsUpdate = true;
    const billows = puffTexture();
    return { textures: [texture, billows], show() { material.uniforms.puffs.value = texture; material.uniforms.billows.value = billows; ready = true; group.add(mesh); } };
  }

  // Farthest first: the clouds among each other when the eye has moved or turned, a cloud's own puffs when it is
  // seen from some degrees aside, SORTS clouds a frame.
  const SORTS = 40, ahead = new THREE.Vector3(), looked = new THREE.Vector3();
  function update(horizon, camera) {
    if (!ready) return;
    const at = camera.position;
    camera.getWorldDirection(ahead);
    if (at.distanceToSquared(eye) < 400 && (horizon?.stamp ?? null) === stamp && ahead.dot(looked) > 0.99) return;
    eye.copy(at); looked.copy(ahead); stamp = horizon?.stamp ?? null;
    // Half the picture's diagonal, and what the view may turn before this is asked again.
    const half = Math.atan(Math.tan((camera.fov * Math.PI) / 360) * Math.hypot(1, camera.aspect)) + 0.15;
    const shown = [];
    let sorts = 0, waiting = false;
    for (const c of clouds) {
      to.set(c.x - at.x, c.y + 200 - at.y, c.z - at.z);
      c.far = to.length();
      const r = 1100 * c.size;
      if (r < least * c.far) continue;
      if (horizon?.hides({ x0: c.x - r, x1: c.x + r, z0: c.z - r, z1: c.z + r, top: c.y + 900 * c.size })) continue;
      to.divideScalar(c.far || 1);
      if (c.far > 3000 && Math.acos(Math.min(1, to.dot(ahead))) > half + r / c.far) continue;
      shown.push(c);
      if (c.from.dot(to) > 0.996 && c.far > 3000) continue;
      if (sorts >= SORTS) { waiting = true; continue; }
      sorts++;
      const s = c.shape, key = Float32Array.from({ length: c.n }, (_, i) => (s[i * 10] * to.x + s[i * 10 + 1] * to.y + s[i * 10 + 2] * to.z));
      c.order.sort((a, b) => key[b] - key[a]);
      c.from.copy(to);
    }
    shown.sort((a, b) => b.far - a.far);
    let n = 0;
    for (const c of shown) for (const i of c.order) order.array[n++] = c.first + i;
    order.clearUpdateRanges();
    order.addUpdateRange(0, n);
    order.needsUpdate = true;
    geometry.instanceCount = n;
    if (waiting) eye.set(Infinity, 0, 0); // the next frame goes on
  }
  return { material, attributes: { position: 3, puff: 1 }, load, update, setDetail(k) { least = k < 0.75 ? 0.02 : 0; stamp = undefined; } };
}
