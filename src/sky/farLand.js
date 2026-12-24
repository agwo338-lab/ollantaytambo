// The land beyond the corridor, out to the horizon: a mesh of a hundred
// thousand triangles (tools/sky/mesh.mjs) under one picture that already
// holds its light (tools/sky/land.py). Both stand on a grid that widens with
// the distance from the corridor's box (tools/sky/grid.py), whose formula the
// vertex shader knows: a vertex is its place on the grid and its height, and
// the first is its place on the picture too. One draw a sector of the compass,
// none where the land in front hides it (src/render/horizon.js).
import * as THREE from 'three';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { AIR_GLSL, airUniforms } from '../render/air.js';
import { LANDSCAPE_GLSL, landUniforms } from '../render/landscape.js';
import { TONEMAP_GLSL } from '../render/tonemap.js';
import { fetchFile } from '../files.js';
import G from './data/land.json';
import meshUrl from './data/land.bin?url';
import pictureUrl from './data/land.avif?url';
import coverUrl from './data/cover.avif?url';

const DROP = 5000; // m: more than the Earth's curve lowers anything here
const f = (v) => { const s = String(v); return /[.e]/.test(s) ? s : `${s}.0`; };

export function createFarLand({ group, curvature, exposure, toe, light, sunDirection, rock, evidence }) {
  const blank = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  blank.needsUpdate = true;
  const { x0, x1, z0, z1 } = G.box;
  const material = new THREE.ShaderMaterial({
    name: 'far land',
    side: THREE.DoubleSide, // the skirt under the seam
    uniforms: {
      ...airUniforms,
      exposure: { value: exposure }, toe: { value: toe }, curvature: { value: curvature },
      fine: { value: 1 }, picture: { value: blank }, cover: { value: blank },
      ...landUniforms, sunDir: { value: new THREE.Vector3(...sunDirection) }, rockAlbedo: { value: new THREE.Vector3(...rock) },
 evidenceMix: { value: 0 }, evidence: { value: new THREE.Vector3(...evidence) },
    },
    vertexShader: /* glsl */ `
      uniform float curvature;
      varying vec2 vAt;
      varying vec3 vRel, vWorld;
      // Steps of the grid to metres along one axis of it.
      float metres(float q, float a, float b) {
        float m = (b - a) * ${f(1 / G.s0)};
        return q < 0.0 ? a - (exp(${f(G.k)} * -q) - 1.0) * ${f(G.s0 / G.k)} : q > m ? b + (exp(${f(G.k)} * (q - m)) - 1.0) * ${f(G.s0 / G.k)} : a + q * ${f(G.s0)};
      }
      void main() {
        vec2 q = position.xy * ${f(G.step ?? 1 / 32)};
        vAt = (q + 0.5) / vec2(${f(G.width)}, ${f(G.height)});
        vec4 world = vec4(metres(q.x - ${f(G.outer)}, ${f(x0)}, ${f(x1)}), position.z * 0.1, metres(q.y - ${f(G.outer)}, ${f(z0)}, ${f(z1)}), 1.0);
        vWorld = world.xyz;
        vRel = world.xyz - cameraPosition;
        world.y -= dot(vRel.xz, vRel.xz) * curvature;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: /* glsl */ `
      #define SUN ${f(light.sun[1] / light.sky[1])}
      uniform sampler2D picture, cover;
      uniform vec3 sunDir, rockAlbedo;
      uniform float fine;
      uniform float exposure, toe, evidenceMix;
      uniform vec3 evidence;
      varying vec2 vAt;
      varying vec3 vRel, vWorld;
      ${LANDSCAPE_GLSL}
      ${TONEMAP_GLSL}
      ${AIR_GLSL}
      void main() {
        vec3 light = pow(texture2D(picture, vAt).rgb, vec3(${f(G.power)})) * ${f(G.scale)};
        // Near the corridor's edge, the ground between the picture's texels: crowns and relief, as on the corridor.
        float px = landPixel(vRel), near = smoothstep(45.0, 14.0, px / fine);
        if (near > 0.0) {
          vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
          n *= sign(n.y);
          vec3 c = light;
          vec2 kind = texture2D(cover, vAt).rg;
          float ns = max(dot(n, sunDir), 0.02), sky, sun = landscape(c, vWorld.xz, vWorld.y, n, ns, px, kind.r, 0.0, 1.0, sky);
          c = mix(c, light, smoothstep(0.1, 0.5, kind.g)) * (SUN * sun + sky) / (SUN * ns + 1.0);
          light = mix(light, c, near);
        }
        vec3 color = tonemap(haze(light, vRel), exposure, toe);
        if (evidenceMix > 0.0) color = mix(color, evidence * (0.3 + 1.2 * dot(color, vec3(0.2126, 0.7152, 0.0722))), evidenceMix);
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }`,
  });

  const sectors = [];
  async function load() {
    const [bytes, image, kind] = await Promise.all([fetchFile(meshUrl, G.bytes), fetchFile(pictureUrl, G.picture), fetchFile(coverUrl, G.cover)]);
    if (!bytes || !image || !kind) return null;
    const open = (b) => createImageBitmap(new Blob([b], { type: 'image/avif' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    const head = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 4, new DataView(bytes).getUint32(0, true)))), at = 4 + new DataView(bytes).getUint32(0, true);
    const inflate = async (from, n) => new Uint8Array(await new Response(new Blob([new Uint8Array(bytes, from, n)]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    const [planes, packed, bitmap, kinds] = await Promise.all([inflate(at, head.bytes[0]), inflate(at + head.bytes[0], head.bytes[1]),
      open(image), open(kind), MeshoptDecoder.ready]);
    const n = head.vertices, place = new Uint16Array(n * 4);
    for (let k = 0; k < 3; k++) for (let i = 0, was = 0; i < n; i++) {
      const m = planes[k * 2 * n + i] | (planes[(k * 2 + 1) * n + i] << 8);
      place[i * 4 + k] = was = (was + ((m >> 1) ^ -(m & 1))) & 65535;
    }
    const index = new Uint8Array(head.indices * 4);
    MeshoptDecoder.decodeIndexBuffer(index, head.indices, 4, packed);
    const position = new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(place, 4), 3, 0);
    const indices = new THREE.BufferAttribute(new Uint32Array(index.buffer), 1);
    for (const s of head.sectors) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', position);
      g.setIndex(indices);
      g.setDrawRange(s.start, s.count);
      const mesh = new THREE.Mesh(g, material);
      mesh.name = 'far land';
      mesh.matrixAutoUpdate = false;
      mesh.frustumCulled = false; // update() asks for its squares, a sector being too long for one bound
      sectors.push({ mesh, boxes: s.boxes.map(([a, b, c, d, top, low]) => ({ x0: a, x1: b, z0: c, z1: d, top, hidden: false, box: new THREE.Box3(new THREE.Vector3(a, low - DROP, c), new THREE.Vector3(b, top, d)) })) });
    }
    const [texture, cover] = [bitmap, kinds].map((b) => {
      const t = new THREE.Texture(b);
      t.flipY = false;
      t.premultiplyAlpha = false;
      t.colorSpace = THREE.NoColorSpace;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.anisotropy = 4;
      t.needsUpdate = true;
      return t;
    });
    return { textures: [texture, cover], show() {
      material.uniforms.picture.value = texture; material.uniforms.cover.value = cover;
      for (const s of sectors) group.add(s.mesh);
    } };
  }

  let stamp = null;
  const frustum = new THREE.Frustum(), view = new THREE.Matrix4();
  /** Draws the sectors with a square of ground in the picture that the land in front does not hide. */
  function update(horizon, camera) {
    if (!sectors.length) return;
    if ((horizon?.stamp ?? null) !== stamp) {
      stamp = horizon?.stamp ?? null;
      for (const s of sectors) for (const b of s.boxes) b.hidden = !!horizon?.hides(b);
    }
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth);
    for (const s of sectors) s.mesh.visible = s.boxes.some((b) => !b.hidden && frustum.intersectsBox(b.box));
  }
  return { material, load, update, setDetail(k) { material.uniforms.fine.value = k ** 2; } };
}
