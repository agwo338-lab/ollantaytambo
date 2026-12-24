// The open landscape at a distance, drawn per pixel on the ground of every
// kind: the corridor and the sites' outer ground (surface `land`,
// ./bakedMaterial.js), the near ground (`soil`) and terrain v2
// (./terrainMaterial.js). The ground's images hold a colour and a light every
// 8 to 45 m; between them this draws, from three patterns made at start
// (./landMaps.js),
// - relief: spurs and rills of 300 m down to 2 m, that tilt the sun's n·S;
// - canopy: crowns with their lit and shaded sides, the shadow each throws
//   on the next (found on any slope from the crown's horizon towards the
//   sun) and their own tints. A pixel is forest or not crown by crown: where
//   the cover thins, a crown stands if its number lies below the cover, so
//   the edge of a forest is made of trees. Smaller, the same pattern is the
//   shrubs of open slopes;
// - rock: faces of jointed slabs with plants on their ledges, projected
//   along the face, where the ground's images or its steepness bare it.
//
// The images' colours are 10 m means, shadows included, so everything here
// has mean 1: it is divided by the mean of its own light (landMean, by
// slope), and as a pixel outgrows a crown it goes over to that mean. The
// patterns' mipmaps do the rest; nothing is left to shimmer.
import * as THREE from 'three';
import { HORIZON, LAND_N, LAND_TEXEL, MEAN_FROM, MEAN_STEP, MEANS, SLOPE } from './landMaps.js';
import { LANDSCAPE } from '../shared/params/landscape.js';
import { MP_VEGETATION } from '../shared/params/sites/machu-picchu/terrain2/vegetation.js';
import { values } from '../shared/params/schema.js';

const P = values(LANDSCAPE);
const HOTSPOT = values(MP_VEGETATION).light.hotspot;
const f = (v) => { const s = String(+v.toFixed(5)); return /[.e]/.test(s) ? s : `${s}.0`; };

// Until the patterns are drawn, their means: smooth ground of the images' colours.
const N = LAND_N;
const data = new Uint8Array(N * N * 4 * 4);
for (let l = 0; l < 4; l++) {
  const mean = [[128, 0, 210, 128], [128, 128, 128, 60], [128, 128, 128, 128], [128, 128, 128, 255]][l];
  for (let i = 0; i < N * N; i++) data.set(mean, (l * N * N + i) * 4);
}
const map = new THREE.DataArrayTexture(data, N, N, 4);
map.wrapS = map.wrapT = THREE.RepeatWrapping;
map.magFilter = THREE.LinearFilter;
map.minFilter = THREE.LinearMipmapLinearFilter;
map.generateMipmaps = true;
map.anisotropy = 4;
map.colorSpace = THREE.NoColorSpace;
map.needsUpdate = true;
/** The uniforms, shared by every material that draws the landscape. */
export const landUniforms = { landMap: { value: map }, landMean: { value: new Array(MEANS).fill(1) }, landSky: { value: 1 }, landOn: { value: typeof location !== 'undefined' && new URLSearchParams(location.search).get('land') === '0' ? 0 : 1 } };

let state = 'idle';
export const landPending = () => state === 'drawing';
/** Draws the patterns for a sun direction, once; `onDone` as each comes in. */
export function loadLandscape(sun, onDone = () => {}) {
  if (state !== 'idle' || typeof Worker === 'undefined') return;
  state = 'drawing';
  const worker = new Worker(new URL('./landWorker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data: m }) => {
    if (m.done) { state = 'ready'; worker.terminate(); onDone(); return; }
    data.set(m.data, m.layer * N * N * 4);
    map.addLayerUpdate(m.layer);
    map.needsUpdate = true;
    if (m.mean) { landUniforms.landMean.value = m.mean; landUniforms.landSky.value = m.sky; }
  };
  worker.onerror = (e) => { console.warn('landscape patterns', e.message); state = 'failed'; };
  worker.postMessage({ sun, size: N });
}

/** The shader's part. Needs `uniform vec3 sunDir, rockAlbedo`. */
export const LANDSCAPE_GLSL = /* glsl */ `
  uniform highp sampler2DArray landMap;
  uniform float landMean[${MEANS}];
  uniform float landSky, landOn;
  // The ragged edge: an offset (in cells of the images) for looking up what the ground is at xz.
  vec2 landWarp(vec2 xz) {
    vec2 a = texture(landMap, vec3(xz * ${f(1 / 410)}, 2.0)).ab, b = texture(landMap, vec3(xz * ${f(1 / 57)} + 0.37, 2.0)).ab;
    return ((a - 0.5) * 0.7 + (b - 0.5) * 0.5) * ${f(2 * P.edge)} * landOn;
  }
  // Metres a pixel: between the pixel's two sides, not beyond three times the shorter (the maps' anisotropy).
  float landPixel(vec3 rel) {
    float a = length(dFdx(rel)), b = length(dFdy(rel));
    return min(max(a, b), 3.0 * min(a, b));
  }
  // The share of sunlit crown seen, falling as the view turns towards the sun (relative to nadir; MP_VEGETATION.light.hotspot).
  float landSeen(vec3 rel) {
    return (1.0 - ${f(HOTSPOT)} * (1.0 + dot(normalize(rel), sunDir)) * 0.5) / (1.0 - ${f(HOTSPOT)} * (1.0 - sunDir.y) * 0.5);
  }
  #ifdef GROUND
  vec2 groundUv(vec2 xz) { return ((xz - groundBox.xy) / groundBox.z + 0.5) / vec2(textureSize(groundCover, 0)); }
  #endif
  // The mean light of the canopy on a slope rising \`g\` along the sun's azimuth.
  float canopyMean(float g) {
    float i = clamp((g - ${f(MEAN_FROM)}) / ${f(MEAN_STEP)}, 0.0, ${f(MEANS - 1.001)});
    int k = int(i);
    return mix(landMean[k], landMean[k + 1], fract(i));
  }
  // One population of crowns over the smooth slope: the texture's own answer
  // (x: its sun against the slope's, y: its sky against the mean's, z: its
  // number) at a scale of the forest's size, px metres a pixel. The horizon
  // is that of a closed canopy: where only a share (dense) of the crowns
  // stands, a crown is shaded by that share of its neighbours.
  vec3 crownsAt(vec2 xz, float scale, float g, float tanS, float px, float dense) {
    vec4 t = texture(landMap, vec3(xz / (${f(LAND_N * LAND_TEXEL[0])} * scale), 0.0));
    float slope = (t.r - 0.5) * ${f(2 * SLOPE)}, high = t.g * ${f(HORIZON)}, flat_ = max(0.08, tanS - g);
    // Lit where the horizon towards the sun lies below it; wider as the pixel holds more of the pattern.
    float w = 0.12 + 0.5 * smoothstep(0.3, 3.0, px / scale);
    float lit = 1.0 - smoothstep(-w, w, high - flat_) * smoothstep(0.1, 0.8, dense);
    float sun = lit * max(0.0, flat_ - slope) / (flat_ * sqrt(1.0 + 0.35 * slope * slope));
    return vec3(min(sun, 2.5), t.b, t.a);
  }
  /*
   * The landscape at xz (site m), y m high, with n the smooth ground's normal
   * and ns its n·S; px metres a pixel; woody the share under trees or shrubs
   * (above about 0.6 forest, below shrubs), rock the share of bare rock,
   * rough how much of the relief the mesh leaves to draw (0..1). Changes the
   * albedo; returns the sun's n·S and in sky what it leaves of the sky's light.
   */
  float landscape(inout vec3 albedo, vec2 xz, float y, vec3 n, float ns, float px, float woody, float rock, float rough, out float sky) {
    sky = 1.0;
    if (landOn < 0.5) return ns;
    float sh = max(0.05, length(sunDir.xz)), tanS = sunDir.y / sh, up = max(n.y, 0.25);
    vec2 su = sunDir.xz / sh;
    // A face too steep to be seen from above (patterns laid out from above would be drawn out down it) is seen from the
    // front: across it and up.
    bool front = n.y < ${f(P.canopy.upright)};
    vec2 face = abs(n.x) > abs(n.z) ? vec2(xz.y, y) : vec2(xz.x + 37.0, y);
    // Relief, in two sizes; less of it on level ground.
    vec2 rz = front ? face : xz;
    vec4 r1 = texture(landMap, vec3(rz * ${f(1 / (LAND_N * LAND_TEXEL[2]))}, 2.0));
    vec4 r2 = texture(landMap, vec3(rz * ${f(1 / 331)} + 0.21, 2.0));
    float steep = smoothstep(0.995, 0.82, up);
    vec2 g = ((r1.rg * 2.0 - 1.0) * ${f(3 * P.slope.relief[0])} * rough + (r2.rg * 2.0 - 1.0) * ${f(3 * P.slope.relief[1])} * mix(rough, 1.0, 0.5)) * mix(0.08, 1.0, steep);
    float forest = smoothstep(0.45, 0.72, woody);
    g *= 1.0 - 0.45 * forest;
    // The slope along the sun's azimuth, ground and relief.
    float along = clamp(tanS - ns / (up * sh), -1.6, 1.6);
    float gs = dot(g, su);
    float sun = max(0.0, ns - gs * sh * up);
    // Where the sun grazes the slope the relief throws shadows, which take what the lit sides gain: the mean stays ns.
    float spread = length(vec2(${f(P.slope.relief[0])} * rough, ${f(P.slope.relief[1])} * mix(rough, 1.0, 0.5))) * mix(0.08, 1.0, steep) * (1.0 - 0.45 * forest) * sh * up;
    sun *= ns / max(0.5 * (ns + sqrt(ns * ns + 0.64 * spread * spread)), 0.001);
    float seen = max(sun, 0.02);
    // Foliage where the images show it mixed with ground: darker and greener than the mixture, the ground then lighter.
    // (On brown, dry ground the scrub is dry too: olive and grey, not green.)
    vec3 leaf = min(albedo, dot(albedo, vec3(0.3, 0.6, 0.1)) * mix(vec3(0.62, 0.74, 0.4), vec3(0.72, 0.68, 0.46), smoothstep(1.05, 1.45, albedo.r / max(0.01, albedo.g))));
    // Hollows darker and moister, crests bleached; patches.
    float mot = (r1.b - 0.5) * 0.5 * rough + (r2.b - 0.5) * 0.35 + (r2.a - 0.5) * 0.4;
    vec3 ground = albedo * (1.0 + ${f(2 * P.slope.mottle)} * mot * mix(1.0, mix(0.4, 1.3, smoothstep(2.0, 8.0, px)), forest)) * (1.0 + vec3(0.09, 0.0, -0.08) * mot); // (a forest's from stand to stand, seen where its crowns no longer are)
    // The sky's light: less in the hollows, more on what lies flatter than the slope, less on what stands steeper
    // (all there is to see by in the shade).
    float lean = dot(g, n.xz) / max(0.2, length(n.xz)); // above 0 where the relief flattens the slope
    sky = (1.0 - 0.3 * max(0.0, 0.5 - r1.b) * rough) * clamp(1.0 + 0.8 * lean, 0.5, 1.4);
    vec3 open = ground;
    // Shrubs: crowns a third the size, darker and greener than what they stand on.
    float shrubs = (1.0 - forest) * clamp(woody + ${f(P.slope.shrubs)} * steep * (1.0 - rock), 0.0, 0.7);
    float fadeS = smoothstep(0.5, 1.6, px);
    if (shrubs > 0.004 && fadeS < 1.0) {
      // Bunched: the noise gathers them into thickets and hollows.
      float want = clamp(shrubs * (0.35 + 1.3 * r2.a) + 0.12 * (0.5 - r1.b) * step(0.02, shrubs), 0.0, 0.95);
      vec4 lf = texture(landMap, vec3(xz * ${f(1 / 11)}, 3.0));
      vec3 c = crownsAt(xz + 91.0 + (lf.gb - 0.5) * ${f(P.canopy.clumps[0] * 0.6)}, ${f(P.canopy.shrub)}, along + gs, tanS, px, want);
      float here = 1.0 - smoothstep(-0.03 - 0.2 * fadeS, 0.03 + 0.2 * fadeS, c.z - want);
      // (What stands between them: as much lighter as they are darker, in the ground's own hue.)
      vec3 rest = open * clamp((1.0 - want * dot(leaf, vec3(0.3, 0.6, 0.1)) / dot(open, vec3(0.3, 0.6, 0.1))) / max(0.05, 1.0 - want), 0.6, 1.8);
      ground = mix(mix(rest, leaf * (1.0 + ${f(2 * P.canopy.clumps[1])} * (lf.r - 0.5)), here), open, fadeS);
      sun = mix(sun * mix(1.0, ${f(P.canopy.through)} + ${f(1 - P.canopy.through)} * c.x, here), sun, fadeS);
      sky *= mix(mix(1.0, 0.6 + 0.5 * c.y, here), 1.0, fadeS);
    }
    // The forest's crowns.
    if (forest > 0.0) {
      float want = forest * 1.02;
      // From the front, up the face in place of towards the sun, whose height over the face is what it is over the slope.
      vec2 at = xz;
      float rise = along + 0.5 * gs;
      if (front) {
        at = face.y * su + face.x * vec2(-su.y, su.x);
        rise = tanS - clamp(sun / sqrt(max(0.05, 1.0 - sun * sun)), 0.08, 4.0);
      }
      // Leaves: a ragged outline, clumps within the crown, while a pixel is smaller than they are.
      vec4 lf = texture(landMap, vec3(at * ${f(1 / 34)}, 3.0));
      at += (lf.gb - 0.5) * ${f(P.canopy.clumps[0])};
      vec3 c = crownsAt(at, 1.0, rise, tanS, px, want);
      float fadeC = smoothstep(2.2, 9.0, px);
      float here = 1.0 - smoothstep(-0.02 - 0.3 * fadeC, 0.02 + 0.3 * fadeC, c.z - want);
      float m = canopyMean(rise);
      float lit = mix(${f(P.canopy.through)} + ${f(1 - P.canopy.through)} * c.x / m, 1.0, fadeC);
      float tint = 2.0 * c.z - 1.0, hue = sin(c.z * 23.0);
      float k = 1.0 - fadeC;
      float closed = smoothstep(0.4, 0.95, want);
      ground = mix(ground, mix(ground, ground * clamp((1.0 - want * dot(leaf, vec3(0.3, 0.6, 0.1)) / dot(ground, vec3(0.3, 0.6, 0.1))) / max(0.05, 1.0 - want), 0.6, 1.8), 1.0 - closed), k);
      vec3 crown = mix(open, mix(leaf, open, closed), k) * (1.0 + ${f(P.canopy.tint[0])} * tint * k) * (1.0 + ${f(P.canopy.tint[1])} * hue * k * vec3(1.0, 0.25, -0.5)) * (1.0 + ${f(2 * P.canopy.clumps[1])} * (lf.r - 0.5) * k);
      lit *= max(0.3, 1.0 + ${f(2 * P.canopy.clumps[1])} * dot(lf.gb - 0.5, su) * k);
      // Gaps between crowns show the floor: dark, and what the thinner cover stands on.
      ground = mix(ground, crown, here);
      sun = mix(sun, seen * lit, here);
      sky = mix(sky, mix(c.y / landSky, 1.0, fadeC), here);
    }
    // Bare rock, in ragged patches: where the images show it, and in part of the open ground too steep to hold soil.
    float bare = max(clamp(rock, 0.0, 1.0), (1.0 - forest) * (0.5 * smoothstep(${f(Math.cos((P.rock.steep[0] * Math.PI) / 180))}, ${f(Math.cos((P.rock.steep[1] * Math.PI) / 180))}, n.y) + 0.4 * smoothstep(${f(Math.cos((P.rock.steep[1] * Math.PI) / 180))}, ${f(Math.cos((P.rock.steep[2] * Math.PI) / 180))}, n.y)));
    if (bare > 0.02) {
      float edge = 0.5 * (r2.a - 0.5) + 0.7 * (r1.a - 0.5) - 0.5 * (r2.b - 0.5);
      float aa = 0.04 + 0.25 * smoothstep(3.0, 25.0, px);
      float here = smoothstep(-aa, aa, bare - 0.5 - edge * (1.0 - abs(2.0 * bare - 1.0)));
      if (here > 0.0) {
        // Projected on the two upright planes, and on the level where the face lies back.
        vec3 w = pow(abs(n) + vec3(0.0, -0.25, 0.0), vec3(5.0));
        w.y = n.y > 0.8 ? w.y : 0.0;
        w /= w.x + w.y + w.z + 1e-5;
        vec4 a = w.x < 0.004 ? vec4(0.5) : texture(landMap, vec3(vec2(xz.y, y) * ${f(1 / (LAND_N * LAND_TEXEL[1]))}, 1.0));
        vec4 b = w.z < 0.004 ? vec4(0.5) : texture(landMap, vec3(vec2(xz.x, y) * ${f(1 / (LAND_N * LAND_TEXEL[1]))} + 0.31, 1.0));
        vec4 c = w.y < 0.004 ? vec4(0.5) : texture(landMap, vec3(xz * ${f(1 / (LAND_N * LAND_TEXEL[1]))} + 0.67, 1.0));
        vec2 ga = (a.rg - 0.5) * ${f(2 * SLOPE)}, gb = (b.rg - 0.5) * ${f(2 * SLOPE)}, gc = (c.rg - 0.5) * ${f(2 * SLOPE)};
        float tiltR = -(w.x * (ga.x * sunDir.z + ga.y * sunDir.y) + w.z * (gb.x * sunDir.x + gb.y * sunDir.y) + w.y * dot(gc, sunDir.xz));
        float tone = 2.0 * (w.x * a.b + w.z * b.b + w.y * c.b), plant = w.x * a.a + w.z * b.a + w.y * c.a;
        // The images' own tint of the rock where they show it, else the site's.
        vec3 stone = mix(rockAlbedo, max(albedo, rockAlbedo * 0.7), 0.5) * tone * (1.0 + 0.35 * (r1.a - 0.5));
        vec3 green = min(open, rockAlbedo * vec3(0.42, 0.5, 0.26)) * 0.9;
        ground = mix(ground, mix(stone, green, plant), here);
        sun = mix(sun, max(0.0, ns + tiltR * smoothstep(0.0, 0.08, ns) - 0.5 * gs * sh), here);
        sky = mix(sky, clamp(0.55 + 0.45 * tone, 0.4, 1.15), here);
      }
    }
    albedo = ground;
    return min(sun, 1.0);
  }
`;
