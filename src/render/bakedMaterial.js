// Shading for the baked scene. Per vertex the bake stores albedo (sRGB, 8
// bits) and irradiance (8-bit RGB with a shared exponent), decoded here per
// vertex: RGB is sky and bounce light (plus the shadowed sun, where the
// vertex carries it); the albedo's A is n·S on faces whose sun visibility
// comes from the part's shadow texture: a top-down texture, or a sun atlas whose charts
// hold the flat sun-facing faces (walls, jambs, eave edges); vertices in a
// chart carry their atlas coordinates (`sunUv`). The shader adds that sun term, multiplies
// by albedo, applies the haze in radiance space (./air.js), then exposure and the
// tone curve the sky uses. Keeping these apart from the stored data lets
// albedo, exposure and haze change without tracing rays again.
//
// Each vertex also carries the index of its entry in the scene's feature
// table (the part, or the surveyed feature it was built from); the evidence
// overlay looks up that entry's colour in `featureColors`, whose alpha names
// a surface pattern (1: street paving) that modulates the albedo. Parts can
// also name a surface for all their faces (`surface`: plaster on walls,
// thatch on roofs, trodden earth, the valley's soil, dressed stone), drawn from the world
// position and the face's own normal. The soil also tilts the sun's n·S by
// relief finer than the terrain mesh (it needs the sun's direction and each
// vertex's steepness, the `up` attribute).
// Every pattern keeps the stored albedo as its mean, since the bounce light
// was traced with it, and fades to it where its detail shrinks below a pixel.
//
// A site's scene may stand in a region's frame, offset and stretched by its
// `frame` (siteFrame, src/shared/config.js): patterns and the top-down sun
// texture use the site's own coordinates. The Earth's curvature lowers every
// vertex by its squared horizontal distance from the camera times
// `curvature` ((1 − k) / 2R, src/shared/params/earth.js), after the patterns
// and the faces' normals are taken.

/** Surface patterns by name, as stored in the feature colour texture's alpha. */
export const PATTERNS = { paving: 1, ashlar: 2, fieldstone: 3, pecked: 4, rubble: 5, terrace: 6, sward: 7, road: 8, outcrop: 9, house: 10, fitted: 11, dressed: 12, steps: 13, boulder: 14, trodden: 15, stubble: 16, carved: 17, river: 18, polished: 19, metal: 20, coursed: 21 };

import * as THREE from 'three';
import { LANDSCAPE_GLSL, landUniforms } from './landscape.js';
import { TONEMAP_GLSL } from './tonemap.js';
import { AIR_GLSL, airUniforms } from './air.js';
import { ROADS } from '../shared/params/roads.js';
import { TOWN } from '../shared/params/town.js';
import { STONE_SIZE, STONE_SLOPE, WARMTH } from './stones.js';
import { STRAW } from '../shared/params/straw.js';
import { VEGETATION } from '../shared/params/vegetation.js';
import { FIT, S_UNIT } from '../shared/masonry.js';
import { MP_MASONRY } from '../shared/params/sites/machu-picchu/masonry.js';
import { values } from '../shared/params/schema.js';
import { stoneMap } from './stoneMap.js';
import { strawMap } from './strawMap.js';
import { leafMap } from './leafMap.js';
import { CROWN_LAYER, CROWN_TILE, LEAF_LAYERS, LEAF_N } from './leaves.js';
import { STRAW_SIZE, STRAW_SLOPE } from './straws.js';

const { quoin: QUOIN, step: STEP } = values(MP_MASONRY);
// The face of the plaster (src/shared/params/town.js, wall.finish).
const FINISH = Object.fromEntries(Object.entries(TOWN.wall.finish).map(([k, e]) => [k, e.value]));
const f3 = (v) => v.toFixed(4);
// The level a value noise exceeds over `share` of a face (a fit to its distribution).
const above = (share) => 0.5 + 0.5 * (1 - (2 * share) ** 0.6);

/** How long the rivers have run, s; 0: they stand still (src/main.js). One value for every material. */
export const waterTime = { value: 0 };
/** The current's pattern repeats after this many seconds: 140 of its spells (river(), CARRY). */
export const WATER_ROUND = 2.6 * 140;

const NO_SUN_MAP = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
NO_SUN_MAP.needsUpdate = true;

// Random values on a 256² lattice for the surface patterns' noise: one
// texture fetch replaces a sine hash per lattice point (vnoise took four,
// eight sines in all). Bilinear filtering at (cell + smoothstep(fract) + 0.5)
// gives the smoothed value noise in a single fetch; texel centres give the
// per-cell hash. Seeded, so every load draws the same pattern. Opt-in with
// ?noise=tex until it is measured on real GPUs: in software rendering
// (SwiftShader) it was 15–30 % slower than the sine hash, where texture
// fetches are dear and sines cheap; on GPUs it should be the other way round.
const NOISE_SIZE = 256;
const NOISE_MAP = (() => {
  let a = 0x9e3779b9;
  const rand = () => { // mulberry32
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const data = new Uint8Array(NOISE_SIZE * NOISE_SIZE * 4);
  for (let i = 0; i < data.length; i++) data[i] = (rand() * 256) | 0;
  const t = new THREE.DataTexture(data, NOISE_SIZE, NOISE_SIZE);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
})();
const NOISE_HASH = typeof location === 'undefined' || new URLSearchParams(location.search).get('noise') !== 'tex';

/**
 * The overlay colours of a feature table (manifest.features), as a texture
 * the shader indexes with each vertex's feature id.
 */
export function featureColorTexture(table, colorOf, patternOf = () => 0) {
  const width = Math.min(1024, Math.max(1, table.length));
  const height = Math.ceil(table.length / width) || 1;
  const data = new Uint8Array(width * height * 4);
  const c = new THREE.Color();
  table.forEach((entry, i) => {
    c.setRGB(...colorOf(entry), THREE.SRGBColorSpace); // to linear; the output pass encodes
    data.set([c.r, c.g, c.b].map((v) => Math.round(v * 255)), i * 4);
    data[i * 4 + 3] = patternOf(entry);
  });
  const texture = new THREE.DataTexture(data, width, height);
  texture.needsUpdate = true;
  return texture;
}

/**
 * @param lighting scene extras: { exposure, toe, irradianceScale, sunRadiance }
 * @param sunMap optional { texture, bounds: [x0, z0, width, height] | null (atlas), texel?: atlas texel size, m }
 * @param featureColors texture of the feature table's overlay colours
 *   (linear RGB, entry i at texel (i % width, i / width)), shown when the
 *   `evidenceMix` uniform is above 0 (src/render/evidence.js).
 */
export function createBakedMaterial({ exposure, toe = 0.03, irradianceScale, sunRadiance = [0, 0, 0], sunDirection = [0, 1, 0], rock = [0.13, 0.11, 0.09] }, sunMap, featureColors, pavingSize = 0.2, surface = null, frame = { x: 0, z: 0, scaleX: 1 }, curvature = 0, decal = false, ground = null) {
  if (sunMap) {
    sunMap.texture.colorSpace = THREE.NoColorSpace; // visibility, not colour
    sunMap.texture.format = THREE.RedFormat; // one channel (R8): a quarter of the memory and bandwidth of RGBA
    sunMap.texture.needsUpdate = true;
    // The decoded image (four bytes a texel) is let go once uploaded.
    sunMap.texture.onUpdate = (t) => {
      const { width, height } = t.image;
      t.image.close?.();
      t.source.data = { width, height };
    };
  }
  const b = sunMap?.bounds ?? [0, 0, 1, 1];
  return new THREE.ShaderMaterial({
    // SUN_UV: the part's shadow texture is an atlas addressed per vertex.
    defines: { SURFACE: { plaster: 1, thatch: 2, earth: 3, soil: 4, stone: 5, land: 6, foliage: 7 }[surface] ?? 0, ...(ground && (surface === 'land' || ((surface === 'soil' || surface === 'earth') && ground.near)) ? { GROUND: 1 } : {}), ...(sunMap && !sunMap.bounds ? { SUN_UV: 1 } : {}), ...(NOISE_HASH ? { NOISE_HASH: 1 } : {}), ...(decal ? { DECAL: 1 } : {}) },
    // Leaves are seen from both sides, and through the gaps the far side of a crown.
    side: surface === 'foliage' ? THREE.DoubleSide : THREE.FrontSide,
    uniforms: {
      exposure: { value: exposure },
      toe: { value: toe },
      featureColors: { value: featureColors },
      evidenceMix: { value: 0 },
      pavingSize: { value: pavingSize },
      irradianceScale: { value: irradianceScale },
      sunRadiance: { value: new THREE.Vector3(...sunRadiance) },
      sunDir: { value: new THREE.Vector3(...sunDirection) },
      rockAlbedo: { value: new THREE.Vector3(...rock) }, // the site's bare rock, linear (params/terrain.js, cover)
      sunMap: { value: sunMap?.texture ?? NO_SUN_MAP },
      stoneMap: { value: stoneMap },
      ...(surface === 'thatch' ? { strawMap: { value: strawMap } } : {}),
      ...(surface === 'foliage' ? { leafMap: { value: leafMap } } : {}),
      noiseMap: { value: NOISE_MAP },
      sunBounds: { value: new THREE.Vector4(b[0], b[1], 1 / b[2], 1 / b[3]) },
      sunTexel: { value: sunMap?.texel ?? 0.1 }, // atlas texel size, m
      ...(surface === 'stone' ? { waterTime } : {}),
      ...airUniforms,
      siteFrame: { value: new THREE.Vector4(frame.x, frame.z, 1 / frame.scaleX, 0) }, // x, z offset, 1 / x stretch
      curvature: { value: curvature }, // m of drop per m² of horizontal distance
      // The open ground's images (./groundImages.js) and the landscape's patterns (./landscape.js).
      groundAlbedo: { value: ground?.albedo ?? null }, groundCover: { value: ground?.cover ?? null },
      groundBox: { value: new THREE.Vector4(...(ground ? [ground.x0, ground.z0, ground.spacing, Number(ground.near)] : [0, 0, 1, 0])) },
      ...(['land', 'soil', 'earth'].includes(surface) ? landUniforms : {}),
    },
    vertexShader: /* glsl */ `
      attribute vec4 color;      // rgb: albedo, sRGB; a = n·S for shadow-mapped faces
      attribute vec4 irradiance; // rgb / irradianceScale as mantissas, a: shared exponent + 128
      attribute float feature;   // index into the feature table
      #ifdef SUN_UV
      attribute vec2 sunUv;      // texture coordinates in the part's sun atlas
      #endif
      #if SURFACE == 4
      attribute vec4 cover;      // soil: up (normal y), wet (gully floor), hollow (0.5 on a plane), rock
      varying vec4 vCover;
      #endif
      #if SURFACE == 6
      varying vec3 vNormal;      // from color.rg: the smooth ground's normal (its albedo is in the ground's images)
      #endif
      #if SURFACE == 2
      attribute vec4 slope;      // thatch: unbent fall line (xz, 0..1), wear, course / 64
      varying vec4 vSlope;
      #endif
      #if SURFACE == 1 || SURFACE == 5
      // The normal's horizontal direction (xz, 0..1), the plaster's frame; on
      // walls of masonry their unrolled coordinates instead (tools/bake/masonry.mjs).
      attribute vec4 facing;
      varying vec2 vFacing;
      varying vec4 vWall;        // along the wall, above its foot, to the corners at its start and end (m)
      varying float vFit;        // height of the fitted blocks above the foot (m)
      varying float vNose;       // on stair steps: from the nosing, back or down (m)
      #elif SURFACE == 7
      attribute vec4 facing;     // what is drawn here: FRAME in tools/bake/vegetation/trees.mjs
      varying vec4 vFrame;
      #elif defined(DECAL)
      attribute vec2 facing;     // a draped strip's offset across it over its half width (xz, 0..1; tools/bake/drape.mjs)
      #endif
      uniform vec4 sunBounds;    // x0, z0, 1/width, 1/height
      uniform vec4 siteFrame;
      uniform float curvature;
      flat varying int vFeature;
      #if SURFACE == 3 || defined(DECAL)
      uniform sampler2D featureColors;
      #endif
      #if SURFACE == 3
      varying vec2 vKind;        // the shares of sward and of rock: the ground goes over from one to the other, not a triangle at a time
      #endif
      varying vec3 vAlbedo;
      varying vec4 vIrradiance;
      varying vec2 vSunUv;
      varying vec2 vWorldXZ;
      varying vec3 vWorld, vRel;
      varying float vDepth;
      void main() {
        // Decoded per vertex, so the varyings interpolate linear values.
        vec3 c = color.rgb;
        vAlbedo = mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c));
        float e = floor(irradiance.a * 255.0 + 0.5);
        vIrradiance = vec4(e > 0.0 ? irradiance.rgb * (255.0 / 256.0) * exp2(e - 128.0) : vec3(0.0), color.a);
        #if SURFACE == 6
        vec2 nh = color.rg * (255.0 / 124.0) - 1.0;
        vNormal = vec3(nh.x, sqrt(max(0.0, 1.0 - dot(nh, nh))), nh.y);
        #endif
        #if SURFACE == 4
        vCover = cover;
        #endif
        #if SURFACE == 2
        vSlope = slope;
        #endif
        #if SURFACE == 7
        vFrame = facing;
        #endif
        #if SURFACE == 1 || SURFACE == 5
        vFacing = facing.xy;
        vec4 f = floor(facing * 65535.0 + 0.5);
        float fy = f.y - ${FIT}.0, k = fy < 0.0 ? 0.0 : floor(fy / 1600.0) + 1.0;
        vWall = vec4(f.x * ${S_UNIT}, (k > 0.0 ? fy - 1600.0 * (k - 1.0) : f.y) * 0.01, f.zw * ${S_UNIT});
        vFit = 0.25 * k;
        vNose = f.y * ${S_UNIT};
        #endif
        vFeature = int(feature + 0.5);
        #if SURFACE == 3
        int fw = textureSize(featureColors, 0).x, kind = int(texelFetch(featureColors, ivec2(vFeature % fw, vFeature / fw), 0).a * 255.0 + 0.5);
        vKind = vec2(kind == 7 ? 1.0 : 0.0, kind == 9 ? 1.0 : 0.0);
        #endif
        vec4 world = modelMatrix * vec4(position, 1.0);
        // The site's own coordinates, for its patterns and sun texture.
        vec3 local = vec3((world.x - siteFrame.x) * siteFrame.z, world.y, world.z - siteFrame.y);
        #ifdef SUN_UV
        vSunUv = sunUv;
        #else
        vSunUv = (local.xz - sunBounds.xy) * sunBounds.zw;
        #endif
        vWorldXZ = local.xz;
        vWorld = local;
        // From the camera, by the matrix made in 64 bits: a place 30 km from the origin
        // comes out 2 to 4 mm off in 32, differently in each tile, and hairline gaps open between them.
        vRel = (modelViewMatrix * vec4(position, 1.0)).xyz * mat3(viewMatrix);
        vec3 rel = vRel;
        #if defined(DECAL) && SURFACE == 0
        // Far off, a strip whose tread is narrower than a pixel breaks into
        // dashes: there it is widened about its centreline, tread and verges
        // alike, so the tread stays about a pixel and a half wide (metres a
        // pixel for a 720-pixel-high view). Not from the minimap's
        // orthographic camera (projectionMatrix[3][3] = 1).
        float mpp = (1.0 - projectionMatrix[3][3]) * length(vRel) * 2.0 / (projectionMatrix[1][1] * 720.0);
        rel.xz += (facing * 2.0 - 1.0) * ${(ROADS.width.trail.value / 2 + ROADS.verge.value).toFixed(3)} * max(0.0, 0.75 * mpp / ${(ROADS.width.trail.value / 2).toFixed(3)} - 1.0);
        #endif
        rel.y -= dot(rel.xz, rel.xz) * curvature;
        #ifdef DECAL
        // Near by the road itself is drawn (tools/bake/road.mjs), and the strip under it sinks into the ground.
        // Water has nothing to show in its place, and stays.
        int dw = textureSize(featureColors, 0).x;
        bool wet = int(texelFetch(featureColors, ivec2(vFeature % dw, vFeature / dw), 0).a * 255.0 + 0.5) == 18;
        if (!wet) rel.y -= 3.0 * (1.0 - smoothstep(60.0, 150.0, length(vRel)));
        #endif
        vec4 mv = vec4(mat3(viewMatrix) * rel, 1.0);
        #ifdef DECAL
        // A strip draped on the terrain (tools/bake/drape.mjs): far off drawn
        // 2 mm a metre of distance nearer the camera, along the line of sight
        // (the same pixel), so it stays on top of the terrain's simplified
        // levels.
        mv.xyz *= 1.0 - 0.002 * smoothstep(80.0, 600.0, -mv.z);
        #endif
        vDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float exposure, toe, irradianceScale, evidenceMix, pavingSize;
      uniform vec3 sunRadiance, sunDir, rockAlbedo;
      #if SURFACE == 6
      varying vec3 vNormal;
      #endif
      #ifdef GROUND
      uniform sampler2D groundAlbedo, groundCover;
      uniform vec4 groundBox; // x0, z0 of the first node, m a node, the near ground's share of the trees and shrubs
      ${LANDSCAPE_GLSL}
      #endif
      #if SURFACE == 4
      varying vec4 vCover;
      #endif
      #if SURFACE == 7
      uniform vec4 siteFrame;
      varying vec4 vFrame;
      uniform highp sampler2DArray leafMap;
      #endif
      #if SURFACE == 2
      varying vec4 vSlope;
      #endif
      #if SURFACE == 1 || SURFACE == 5
      varying vec2 vFacing;
      varying vec4 vWall;
      varying float vFit, vNose;
      #endif
      uniform sampler2D sunMap, featureColors, noiseMap;
      uniform float sunTexel;
      #if SURFACE == 3
      varying vec2 vKind;
      #endif
      flat varying int vFeature;
      varying vec3 vAlbedo;
      varying vec4 vIrradiance;
      varying vec2 vSunUv;
      varying vec2 vWorldXZ;
      varying vec3 vWorld, vRel;
      varying float vDepth;
      ${TONEMAP_GLSL}
      ${AIR_GLSL}
      #ifdef NOISE_HASH
      vec2 hash2(vec2 p) {
        p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
        return fract(sin(p) * 43758.5453);
      }
      // A noise's corner: the lattice repeats every 256 cells, as the texture's does. The sine of a hundred million, which a
      // fine pattern kilometres from the origin would ask for, is not random any more: its cells weave.
      vec2 cell2(vec2 i) { return hash2(mod(i, 256.0)); }
      #else
      vec2 hash2(vec2 p) { return texture2D(noiseMap, (floor(p) + 0.5) / 256.0).rg; }
      #endif
      // Small flat stones in clay mortar (street paving): jittered cells of
      // about pavingSize with joints of the darker mortar. The pattern's mean
      // is close to the stored albedo, which the bounce light was traced
      // with, and it fades to that mean where cells shrink to a few pixels.
      vec3 paving(vec3 albedo, vec2 xz, float size) {
        vec2 p = xz / size;
        float px = length(fwidth(p));
        if (px >= 0.4) return albedo; // the pattern has faded to its mean
        vec2 i = floor(p), f = fract(p);
        float d1 = 8.0, d2 = 8.0;
        vec2 id = vec2(0.0);
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
          vec2 g = vec2(float(x), float(y));
          float d = length(g + 0.15 + 0.7 * hash2(i + g) - f);
          if (d < d1) { d2 = d1; d1 = d; id = i + g; } else if (d < d2) d2 = d;
        }
        float joint = 1.0 - smoothstep(0.08 - px, 0.08 + px, d2 - d1);
        vec2 h = hash2(id + 17.0);
        vec3 stone = albedo * (0.82 + 0.4 * h.x) * vec3(1.0, 0.96 + 0.08 * h.y, 0.93 + 0.12 * h.y);
        vec3 c = mix(stone * 1.06, albedo * 0.7, joint);
        return mix(c, albedo, smoothstep(0.15, 0.4, px));
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        #ifdef NOISE_HASH
        float a = cell2(i).x, b = cell2(i + vec2(1.0, 0.0)).x, c = cell2(i + vec2(0.0, 1.0)).x, d = cell2(i + vec2(1.0, 1.0)).x;
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y); // 0..1, mean 0.5
        #else
        return texture2D(noiseMap, (i + u + 0.5) / 256.0).r; // the same interpolation, by the filter
        #endif
      }
      // Value noise and its gradient from the same four corners: x value
      // (0..1), yz d/dp. Four lookups where a gradient by differences takes
      // sixteen.
      vec3 vnoiseD(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f), du = 6.0 * f * (1.0 - f);
        #ifdef NOISE_HASH
        float a = cell2(i).x, b = cell2(i + vec2(1.0, 0.0)).x, c = cell2(i + vec2(0.0, 1.0)).x, d = cell2(i + vec2(1.0, 1.0)).x;
        #else
        vec2 q = (i + 0.5) / 256.0, e = vec2(1.0 / 256.0, 0.0);
        float a = texture2D(noiseMap, q).r, b = texture2D(noiseMap, q + e).r, c = texture2D(noiseMap, q + e.yx).r, d = texture2D(noiseMap, q + e.xx).r;
        #endif
        float k = a - b - c + d;
        return vec3(a + (b - a) * u.x + (c - a) * u.y + k * u.x * u.y, du * vec2(b - a + k * u.y, c - a + k * u.x));
      }
      // Fades a pattern (mean 1) to 1 as its cells (px: their size in
      // pixels' worth of pattern units) shrink below a few pixels.
      float fade(float v, float px) { return mix(v, 1.0, smoothstep(0.25, 0.6, px)); }
      // Relief finer than the mesh tilts the sun's n·S: g is the height
      // field's gradient (metres per metre) along the pattern's axes T and B
      // (along the face and up it; east and south on level faces).
      float faceTilt(vec2 g, vec3 T, vec3 B) { return -g.x * dot(T, sunDir) - g.y * dot(B, sunDir); }
      vec2 noiseGrad(vec2 p) { return vnoiseD(p).yz; }
      // Coordinates of a fine pattern, M xz. Kilometres from the scene's origin M xz itself is worth no more than a
      // thirtieth of a cell, and the pattern smears and weaves; so it is reckoned from the corner of a 16 m square,
      // whose own share is taken modulo the noise's period (256 cells: nothing changes but the precision).
      vec2 fineAt(mat2 M, vec2 xz) {
        vec2 o = floor(xz / 16.0) * 16.0;
        return mod(M * o, 256.0) + M * (xz - o);
      }
      mat2 stretch(mat2 R, vec2 k) { return mat2(R[0] * k, R[1] * k); }
      // Two independent value noises for the price of one: the texture's
      // red and green channels, or the two halves of the hash.
      vec2 vnoise2(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        #ifdef NOISE_HASH
        vec2 a = cell2(i), b = cell2(i + vec2(1.0, 0.0)), c = cell2(i + vec2(0.0, 1.0)), d = cell2(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
        #else
        return texture2D(noiseMap, (i + u + 0.5) / 256.0).rg;
        #endif
      }
      // Relief of a plastered face that tilts it towards the sky (+) or the
      // ground (-), for the sky and bounce light (wall.finish.skyTilt).
      float skyTilt = 0.0;
      // One sweep of the float per cell of a row (cells \`cell\` m long, rows
      // offset by half a cell): the ridge of clay left along the arc where
      // the sweep ended, \`ridge\` = (height, width) m, fading out towards
      // the cell's edges so that neighbouring sweeps do not join into rows.
      // Arcs bow upwards or downwards, turned up to 50° either way. Adds the
      // ridge's gradient (per m) to g and returns its share (0..1).
      float floatMark(vec2 q, float cell, vec2 ridge, float seed, inout vec2 g) {
        vec2 c = vec2(cell, cell * 0.75);
        vec2 p = q / c;
        float row = floor(p.y);
        p.x += 0.5 * row;
        vec2 i = floor(p);
        vec2 h = hash2(i + seed);
        // Centre of the cell in metres, and of the arc through it.
        vec2 m = (i + 0.5 - vec2(0.5 * row, 0.0)) * c;
        float a = (h.y - 0.5) * 1.75 + (h.x > 0.5 ? 3.1416 : 0.0);
        float R = cell * (0.7 + 0.6 * fract(h.x * 7.0));
        vec2 o = m - R * vec2(sin(a), cos(a));
        vec2 r = q - o;
        float lr = max(length(r), 1e-4);
        float d = lr - R;
        float w = ridge.y;
        float k = exp(-(d * d) / (w * w)) * (1.0 - smoothstep(0.2 * cell, 0.5 * cell, length(q - m)));
        float amp = ridge.x * (0.5 + 0.5 * fract(h.y * 13.0));
        g += amp * (-2.0 * d / (w * w)) * k * (r / lr);
        return k;
      }
      // Clay plaster laid by hand (Protzen ch. 12: two coats of 2–4 cm, the
      // second the finish, inside and out): the coat swells over the stones
      // under it by a centimetre or two; the float has left faint arcs; there
      // are hairline cracks where it lies thickest; patches of fresher and of
      // older clay; broad unevenness, a grain of sand and ichu temper, and the
      // streaks of rain. Relief shades through the normal only (tilt for the
      // sun, skyTilt for the sky). (s, y): along the wall and up, metres.
      // Cost: 11 value-noise lookups (4 for the swells with their gradient)
      // and 2 cell hashes; the earlier pattern took 15 lookups.
      vec3 plaster(vec3 albedo, vec2 q, vec3 T, vec3 B, out float tilt) {
        float px = length(fwidth(q));
        // Swells of the coat, with their gradient from the same four corners.
        vec3 sw = vnoiseD(q * ${f3(1 / FINISH.undulation[1])} + 3.0);
        vec2 g = ${f3(2 * FINISH.undulation[0] / FINISH.undulation[1])} * sw.yz * (1.0 - smoothstep(0.15, 0.45, px * ${f3(1 / FINISH.undulation[1])}));
        // Broad unevenness of tone, and patches of renewed and of older clay
        // with ragged edges: two octaves, two channels each.
        vec2 b1 = vnoise2(q * 0.75 + 51.0), b2 = vnoise2(q * 3.1 + 7.0);
        float near = 1.0 - smoothstep(0.3, 1.0, px * 1.3);
        float v = 1.0 + 0.11 * (b1.y + 0.5 * b2.x - 0.75) * near;
        float patchv = b1.x + 0.12 * (b2.y - 0.5);
        float fresh = smoothstep(${f3(above(FINISH.patches[0]))} - 0.03, ${f3(above(FINISH.patches[0]))} + 0.02, patchv);
        float old = 1.0 - smoothstep(${f3(1 - above(FINISH.patches[1]))} - 0.02, ${f3(1 - above(FINISH.patches[1]))} + 0.03, patchv);
        float pfar = 1.0 - smoothstep(0.4, 1.2, px * 0.75);
        v *= 1.0 + (0.06 * fresh - 0.07 * old) * pfar;
        albedo *= mix(vec3(1.0), vec3(1.03, 0.99, 0.96), fresh * pfar);
        albedo *= mix(vec3(1.0), vec3(0.98, 0.99, 1.02), old * pfar);
        // Grain of sand and temper.
        if (px * 37.0 < 0.6) v += fade(1.0 + 0.1 * (vnoise(q * 37.0) - 0.5), px * 37.0) - 1.0;
        // Streaks: narrow in s, long in y, only where the wash ran; fewer on
        // renewed clay.
        if (px * 9.0 < 0.6) {
          float run = smoothstep(0.45, 0.8, vnoise(vec2(q.x * 0.9, q.y * 0.12) + 23.0)) * (1.0 - 0.7 * fresh);
          float streak = vnoise(vec2(q.x * 9.0, q.y * 0.35) + 5.0) - 0.5;
          v *= fade(1.0 + 0.16 * streak * run, px * 9.0);
        }
        // Float marks, in two overlapping layers of sweeps; crisper on
        // renewed clay, worn on old.
        vec2 ridge = vec2(${f3(FINISH.strokes[1])}, ${f3(FINISH.strokes[2])});
        if (px < ridge.y) {
          vec2 gm = vec2(0.0);
          float mk = floatMark(q, ${f3(FINISH.strokes[0])}, ridge, 71.0, gm) + floatMark(q + vec2(0.13, 0.09), ${f3(FINISH.strokes[0] * 1.3)}, ridge, 113.0, gm);
          float mfar = 1.0 - smoothstep(0.4, 1.0, px / ridge.y);
          g += gm * mfar * mix(1.0, 0.5, old);
          v *= 1.0 - 0.025 * min(mk, 1.0) * mfar;
        }
        // Hairline cracks: a wandering line of a noise's half-level, jagged by
        // a finer one, where the coat swells (thickest) and not on renewed clay.
        if (px < 0.012) {
          vec2 jit = vnoise2(q * 14.0 + 17.0) - 0.5;
          float cn = vnoise(q * 3.3 + jit * 0.5 + 29.0);
          float dist = abs(cn - 0.5) / 5.0; // m to the line, roughly (the noise's slope is about 5 a metre)
          float reach = smoothstep(${f3(above(FINISH.cracks[1]))} - 0.03, ${f3(above(FINISH.cracks[1]))} + 0.05, sw.x) * (1.0 - fresh);
          float lw = max(${f3(FINISH.cracks[0])}, px * 0.7);
          float crack = (1.0 - smoothstep(0.5 * lw, lw, dist)) * ${f3(FINISH.cracks[0])} / lw * reach;
          v *= 1.0 - 0.6 * crack * (1.0 - smoothstep(0.004, 0.012, px));
        }
        tilt = faceTilt(g, T, B);
        skyTilt = -(g.x * T.y + g.y * B.y) * ${f3(FINISH.skyTilt)};
        return albedo * v;
      }
      #if SURFACE == 2
      // Ichu thatch (research/empire/2026-12-08-thatch-appearance.md). Its
      // straws are generated maps (straws.js: layer 0 new and combed, 1 old
      // and tangled), taken to their mean by the mip levels. Over them the
      // roof's own order: it is laid in courses, each held by a cord (at the
      // whole numbers of course) and spreading below it in fans over the
      // one beneath, so that every course takes its own part of the map and
      // leans its own way; tufts a forearm wide stand proud, and it is dark
      // under them and where the cord draws the straw in. (u, v): along the
      // eave and up the slope, metres, along the axes T and B; wear 0 new to 1
      // old. Mean close to 1 at every scale.
      uniform mediump sampler2DArray strawMap;
      const float STRAW = ${f3(1 / STRAW_SIZE)};
      vec4 straws(vec2 uv, vec2 q, float old) {
        vec2 dx = dFdx(q) * STRAW, dy = dFdy(q) * STRAW; // (before the courses part it)
        vec4 a = textureGrad(strawMap, vec3(uv * STRAW, step(0.5, old)), dx, dy);
        float k = 1.0 - 2.0 * abs(old - step(0.5, old)); // both where one goes over into the other
        return k > 0.99 ? a : mix(textureGrad(strawMap, vec3(uv * STRAW, 1.0 - step(0.5, old)), dx, dy), a, 0.5 + 0.5 * k);
      }
      vec3 straw(vec3 albedo, vec4 t, float gain, inout vec2 g) {
        g += (t.ba * 255.0 - 128.0) * ${(STRAW_SLOPE * 2 / 255).toFixed(6)} * gain;
        return albedo * t.r * 2.0 * (1.0 + vec3(0.10, 0.0, -0.22) * (t.g - 0.5));
      }
      // (What is wider than a hand goes by the ground plan, xz: it runs on
      // round a cone and over a hip, and is drawn out down the slope.)
      vec3 thatch(vec3 albedo, vec2 q, vec2 xz, float wear, float course, vec3 T, vec3 B, out float tilt) {
        float px = length(fwidth(q)), near = 1.0 - smoothstep(0.1, 0.3, px);
        // The courses' edges waver by a hand and are frayed by the straws' ends.
        float m = course + ((0.08 + 0.08 * wear) * (vnoise(xz * 1.6 + 3.0) - 0.5) + 0.26 * (vnoise(xz * 0.45 + 61.0) - 0.5)) * 2.0, k = m;
        if (px < 0.05) k += (vnoise(vec2(q.x * 9.0, q.y * 0.7)) * 0.10 + vnoise(vec2(q.x * 34.0, q.y * 1.3)) * 0.09 + vnoise(vec2(q.x * 120.0, q.y * 2.0)) * 0.10 - 0.145) * (1.0 - smoothstep(0.015, 0.05, px));
        float row = floor(k), f = k - row;
        // A new roof is dressed to one even face: its courses hardly show.
        float laid = smoothstep(0.1, 0.6, wear);
        vec2 h = laid > 0.3 ? hash2(vec2(row, 7.0)) : vec2(0.0);
        vec3 fan = vnoiseD(xz * mix(1.7, 1.2, wear) + h * 97.0);
        float lean = (fan.x - 0.5) * 2.0 * mix(${f3(STRAW.lean.value[0])}, ${f3(STRAW.lean.value[1])}, wear);
        vec2 qs = vec2(q.x + lean * (1.0 - m + row) * 0.6, q.y);
        float old = smoothstep(0.3, 0.7, wear + 0.5 * (vnoise(xz * 0.9 + 11.0) - 0.5));
        vec2 g = vec2(0.0);
        vec3 c = albedo;
        if (px < 0.25) c = straw(albedo, straws(qs + h * 5.0, q, old), 1.0, g);
        if (near > 0.0) {
          // Tufts, and wisps in them; their relief along the slope's own axes.
          float size = 1.0 / mix(${f3(STRAW.tuft.value[0][0])}, ${f3(STRAW.tuft.value[1][0])}, wear), proud = mix(${f3(STRAW.tuft.value[0][1])}, ${f3(STRAW.tuft.value[1][1])}, wear) * near;
          const mat2 turn = mat2(0.8, 0.6, -0.6, 0.8);
          vec2 at = turn * xz;
          vec3 a = vnoiseD(at * size), b = vnoiseD(turn * at * size * 2.6 + h * 57.0), w = vnoiseD(vec2(q.x * 13.0, q.y * 6.0) + h * 19.0);
          float fine = 1.0 - smoothstep(0.03, 0.09, px);
          vec2 d = (a.yz * turn + 0.8 * (b.yz * turn) * turn) * size * proud;
          g += vec2(dot(d, T.xz), dot(d, B.xz)) + fine * 0.02 * w.yz * vec2(13.0, 6.0);
          c *= 1.0 + near * (mix(0.2, 0.42, laid) * (a.x - 0.5) + 0.36 * (b.x - 0.5)) + fine * 0.5 * (w.x - 0.5);
          // Drawn in under the cord, more here than there: the straw below comes out from under the course above.
          float held = step(0.55, course) * smoothstep(0.25, 0.75, vnoise(xz * 0.8 + row * 5.3)) * near * mix(0.15, 1.0, laid) * mix(1.0, 0.45, smoothstep(0.02, 0.14, px));
          float under = smoothstep(0.72, 1.0, f), over = 1.0 - smoothstep(0.0, 0.22, f);
          c *= 1.0 - held * mix(0.2, 0.42, wear) * (under - 0.14) + held * 0.08 * over;
          g.y += held * mix(0.12, 0.45, wear) * (under - 0.6 * over);
        }
        // Run-off: a hand to a forearm wide, a metre or two long. Patches weathered longest are greyer.
        c *= 1.0 + mix(0.06, 0.16, wear) * (vnoise(q * vec2(2.6, 0.5) + 17.0) - 0.5) * (1.0 - smoothstep(0.15, 0.4, px));
        // What still tells from the air (it fades where a pixel takes in a metre or two): rain has drawn the
        // colour down in streaks, some straw lies bleached and some rotting, the eaves stay damp, moss holds on old slopes turned
        // from the sun, and a course here and there has been mended with new straw.
        float wide = 1.0 - smoothstep(0.7, 1.9, px);
        if (wide > 0.0) {
          float s1 = vnoise(vec2(q.x * 1.1, q.y * 0.14) + 31.0) - 0.5, s2 = (vnoise(vec2(q.x * 3.1, q.y * 0.32) + 7.0) - 0.5) * (1.0 - smoothstep(0.2, 0.6, px));
          float p1 = vnoise(xz * 0.28 + 5.0) - 0.5, p2 = vnoise(xz * 0.83 + 43.0) - 0.5;
          c *= 1.0 + wide * (mix(${f3(STRAW.weather.value[0][0])}, ${f3(STRAW.weather.value[1][0])}, wear) * (s1 + 0.7 * s2) + mix(${f3(STRAW.weather.value[0][1])}, ${f3(STRAW.weather.value[1][1])}, wear) * (p1 + 0.7 * p2)
            - 0.16 * smoothstep(0.52, 0.6, course) * (1.0 - smoothstep(0.7, 2.4, course)));
          if (wear > 0.35) {
            float moss = wide * wear * smoothstep(0.14, 0.5, p1 * 0.6 + p2 - 0.22 * B.z / max(0.2, length(B.xz)));
            c *= mix(vec3(1.0), vec3(${STRAW.moss.value.map(f3).join(', ')}), moss);
            vec2 bay = vec2(q.x / 2.3, course * 0.5); bay.x += 0.5 * mod(floor(bay.y), 2.0);
            vec2 lot = hash2(floor(bay) + 17.0), in_ = 0.5 - abs(fract(bay) - 0.5);
            float mended = step(1.0 - ${f3(STRAW.mended.value)} * smoothstep(0.35, 0.8, wear), lot.x) * smoothstep(0.0, 0.12 + px * 0.4, in_.x + 0.1 * p2) * smoothstep(0.0, 0.1 + px * 0.4, in_.y);
            c = mix(c, c * vec3(1.36, 1.22, 1.03), 0.8 * wide * mended * (1.0 - moss));
          }
        }
        float age = wear * smoothstep(0.55, 0.8, vnoise(xz * 0.6 + 11.0) + 0.35 * vnoise(xz * 2.3 + 2.0) - 0.15);
        float l = dot(c, vec3(0.3, 0.5, 0.2));
        c = mix(c, vec3(l) * vec3(0.95, 0.97, 1.0) * 0.88, 0.45 * age) * (1.0 + 0.04 * age);
        // The cords themselves, bare on old roofs only, and pressed under straw here and there.
        if (course > 0.6 && px < 0.03 && wear > 0.6) {
          float w = abs(m - floor(m + 0.5)) * 0.5;
          float bare = smoothstep(0.6, 0.85, wear) * smoothstep(0.4, 0.62, vnoise(xz * 1.3 + floor(m + 0.5) * 2.7 + 41.0));
          c = mix(c, albedo * vec3(0.3, 0.28, 0.26), (1.0 - smoothstep(0.003 - 0.5 * px, 0.003 + px, w)) * bare * (1.0 - smoothstep(0.012, 0.03, px)));
        }
        tilt = faceTilt(g, T, B);
        skyTilt = clamp(-0.45 * (g.x * T.y + g.y * B.y), -0.35, 0.35);
        return c;
      }
      // The cut eave, the verge and the straws that hang from them: the same
      // straw seen towards its ends, close set, darker between.
      vec3 stalkEnds(vec3 albedo, vec2 q, float wear, vec3 T, vec3 B, out float tilt) {
        float px = length(fwidth(q));
        vec2 g = vec2(0.0);
        vec4 t = straws(vec2(q.x + 0.12 * (vnoise(q * vec2(5.0, 2.0)) - 0.5), q.y * 0.8), q, wear * 0.4);
        vec3 c = straw(albedo, t, 0.8, g) * mix(1.0, t.r * 2.0, 0.6);
        c *= 1.0 + 0.5 * (vnoise(q * vec2(16.0, 2.5) + 5.0) - 0.5) * (1.0 - smoothstep(0.02, 0.05, px));
        tilt = faceTilt(g, T, B);
        return mix(c, albedo, smoothstep(0.03, 0.12, px));
      }
      #endif
      // The underside of the roof: a mat of canes woven across the rafters
      // in bands a lath apart, blackened by smoke.
      vec3 mat(vec3 albedo, vec2 q) {
        float px = length(fwidth(q * 12.0));
        float cane = abs(fract(q.y * 12.0) - 0.5) * 2.0;
        float band = smoothstep(0.0, 0.08, abs(fract(q.y / 0.3) - 0.5) * 2.0 - 0.84);
        return albedo * fade(0.8 + 0.4 * cane, px) * mix(1.0, 0.7, band * (1.0 - smoothstep(0.2, 0.6, px)));
      }
      // Cut-and-fitted welded tuff (the dressed base and the gateways): rough
      // courses whose beds wander a little, blocks of differing length,
      // joints fine and slightly recessed, faces a little pillowed, each
      // stone its own shade between reddish and bluish grey. (s, y) metres.
      vec3 ashlar(vec3 albedo, vec2 q, vec3 T, vec3 B, out float tilt) {
        float px = length(fwidth(q));
        tilt = 0.0;
        if (px >= 0.12) return albedo;
        float course = 0.38;
        float bed = q.y + 0.05 * (vnoise(vec2(q.x * 1.3, floor(q.y / course))) - 0.5);
        float row = floor(bed / course), fy = fract(bed / course);
        vec2 hr = hash2(vec2(row, 3.0));
        float len = 0.45 + 0.35 * hr.x;
        float x = q.x / len + hr.y;
        float cell = floor(x), fx = fract(x);
        vec2 h = hash2(vec2(cell, row));
        float ex = min(fx, 1.0 - fx) * len, ey = min(fy, 1.0 - fy) * course; // metres to the joints
        float e = min(ex, ey);
        float joint = 1.0 - smoothstep(0.006, 0.006 + px, e);
        float pillow = mix(0.9, 1.0, smoothstep(0.0, 0.05, e));
        vec3 stone = albedo * (0.86 + 0.28 * h.x) * vec3(1.0 + 0.05 * (h.y - 0.5), 1.0, 1.0 - 0.06 * (h.y - 0.5));
        stone *= 1.0 + 0.08 * (vnoise(q * 9.0) - 0.5);
        vec3 c = mix(stone * pillow, albedo * 0.55, joint);
        // Each face is dressed on its own plane, a few degrees off the wall's,
        // and rounds over towards its joints by about a centimetre.
        vec2 gs = (hash2(vec2(cell, row) + 5.0) - 0.5) * 0.12;
        float r = 0.012 / 0.05 * (1.0 - smoothstep(0.0, 0.05, e)); // slope of the rounding
        vec2 toward = ex < ey ? vec2(fx < 0.5 ? 1.0 : -1.0, 0.0) : vec2(0.0, fy < 0.5 ? 1.0 : -1.0);
        tilt = faceTilt((gs + r * toward) * (1.0 - smoothstep(0.04, 0.12, px)), T, B);
        return mix(c, albedo, smoothstep(0.04, 0.12, px));
      }
      #if SURFACE == 1 || SURFACE == 5 // (the terrain takes the helpers round it, and has no vIrradiance)
      // The coursed andesite of Cusco's streets (pattern coursed; Calle Loreto):
      // courses that follow the wall's foot, tall below and lower towards the
      // head, their beds wandering a little; stones of uneven length, each
      // dressed on its own plane and rounded over towards tight, dark joints;
      // grey, green-grey and red-brown stones mixed. q: along the wall, and
      // up from its foot (metres), as the part gives them.
      vec3 coursed(vec3 albedo, vec2 q, vec3 T, vec3 B, out float tilt) {
        // Seen along the street the upright joints run together long before the courses do: each fades by its own.
        vec2 d = fwidth(q);
        float px = length(d);
        tilt = 0.0;
        if (d.y >= 0.2) return albedo;
        // Heads of the courses: v = 12.5 (1 - exp(-0.0367 n)), 0.46 m tall at the foot and 0.24 m six metres up.
        float v = q.y + 0.045 * (vnoise(vec2(q.x * 0.55, q.y * 0.8)) - 0.5) + 0.02 * (vnoise(vec2(q.x * 2.3, q.y * 0.8 + 40.0)) - 0.5);
        float n = -log(max(0.05, 1.0 - v * 0.08)) * 27.25, row = floor(n), fy = n - row;
        float tall = 0.459 * exp(-0.0367 * (row + 0.5)); // (one to a course, or its joints would lean)
        // Jittered cells along the course.
        float mean = tall * (1.25 + 0.5 * hash2(vec2(row, 3.0)).x), c = q.x / mean + 7.0 * hash2(vec2(row, 5.0)).y;
        float i = floor(c), a = i + 0.55 * hash2(vec2(i, row + 77.0)).x;
        if (c < a) { i -= 1.0; a = i + 0.55 * hash2(vec2(i, row + 77.0)).x; }
        float b = i + 1.0 + 0.55 * hash2(vec2(i + 1.0, row + 77.0)).x;
        vec2 h = hash2(vec2(i, row + 131.0)), k = hash2(vec2(i, row + 211.0));
        // The joint leans a little off plumb.
        float lean = (hash2(vec2(i, row + 77.0)).y - 0.5) * 0.10 * (fy - 0.5);
        float ex = min(c - a + lean, b - c - lean) * mean, ey = min(fy, 1.0 - fy) * tall;
        // Corners rounded: the distance to the nearer edge, blunted where two meet.
        float e = ex + ey - sqrt(ex * ex + ey * ey) * 0.42; e = min(min(ex, ey), e);
        float near = 1.0 - smoothstep(0.05, 0.2, d.y), apart = 1.0 - smoothstep(0.12, 0.6, d.x);
        float joint = max(1.0 - smoothstep(0.003, 0.006 + d.y, ey), apart * (1.0 - smoothstep(0.003, 0.006 + d.x, ex)));
        float round_ = 1.0 - smoothstep(0.0, 0.055, e);
        float warm = smoothstep(0.62, 0.8, k.x) - 0.35 * smoothstep(0.45, 0.2, k.x);
        vec3 stone = albedo * (0.8 + 0.38 * h.x) * (1.0 + vec3(0.17, -0.02, -0.13) * warm);
        stone *= 1.0 + 0.16 * (vnoise(q * 7.0 + h * 31.0) - 0.5) + (px < 0.01 ? 0.26 * (vnoise(q * 95.0) - 0.5) * (1.0 - smoothstep(0.004, 0.01, px)) : 0.0);
        stone *= 1.04 - 0.24 * round_ * round_;
        vec2 gs = (k - 0.5) * vec2(0.10, 0.12);
        vec2 toward = ex < ey ? vec2(c - a < b - c ? 1.0 : -1.0, 0.0) : vec2(0.0, fy < 0.5 ? 1.0 : -1.0);
        vec2 g = (gs + 0.42 * round_ * round_ * toward) * (1.0 - smoothstep(0.03, 0.12, px));
        tilt = max(faceTilt(g, T, B), -0.75 * max(vIrradiance.a, 0.0));
        skyTilt = clamp(-0.55 * (g.x * T.y + g.y * B.y), -0.3, 0.3);
        stone = mix(albedo * (1.04 - 0.24 * (1.0 - smoothstep(0.0, 0.055, ey))), stone, apart);
        return mix(albedo, mix(stone, albedo * vec3(0.30, 0.28, 0.26), joint), near);
      }
      #endif
      // Dressed pink rhyolite (the Temple of the Sun): a coarse-grained stone
      // with pale feldspar and dark grains of a few millimetres, weathered in
      // broad patches; the faces were pecked with hammerstones and ground,
      // and the pits of the pecking, a few millimetres deep, show in raking
      // sun. (s, y) metres.
      vec3 pecked(vec3 albedo, vec2 q, vec3 T, vec3 B, out float tilt) {
        float px = length(fwidth(q));
        float broad = vnoise(q * 1.7 + 13.0) + 0.5 * vnoise(q * 4.3 + 2.0) - 0.75;
        float v = 1.0 + 0.16 * broad * (1.0 - smoothstep(0.3, 1.0, px * 2.0));
        if (px * 160.0 < 0.6) {
          float g = vnoise(q * 160.0);
          float fleck = smoothstep(0.7, 0.8, g) - smoothstep(0.3, 0.2, g);
          v *= fade(1.0 + 0.3 * fleck, px * 160.0);
        }
        // Pits of about a millimetre over 2 cm, the face's undulation 4 mm over 0.4 m.
        vec2 gr = vec2(0.0);
        if (px * 45.0 < 0.6) {
          vec3 pit = vnoiseD(q * 45.0 + 7.0);
          v *= fade(1.0 + 0.1 * (pit.x - 0.5), px * 45.0);
          gr += 0.0008 * 45.0 * pit.yz * (1.0 - smoothstep(0.2, 0.5, px * 45.0));
        }
        if (px * 2.5 < 0.5) gr += 0.004 * 2.5 * noiseGrad(q * 2.5 + 1.0) * (1.0 - smoothstep(0.2, 0.5, px * 2.5));
        tilt = faceTilt(gr, T, B);
        return albedo * v;
      }
      // Uncoursed fieldstone (pirka) laid in mud: Voronoi cells of about
      // 0.3 m, stones flattened along the beds, with wide dark joints.
      vec3 fieldstone(vec3 albedo, vec2 q, vec3 T, vec3 B, out float tilt) {
        float px = length(fwidth(q));
        tilt = 0.0;
        if (px >= 0.15) return albedo;
        vec2 p = q / vec2(0.36, 0.24);
        vec2 c = floor(p);
        float d1 = 8.0, d2 = 8.0; vec2 id = c;
        for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
          vec2 g = c + vec2(float(i), float(j));
          vec2 o = g + 0.15 + 0.7 * hash2(g);
          float d = length((p - o) * vec2(0.36, 0.24));
          if (d < d1) { d2 = d1; d1 = d; id = g; } else if (d < d2) d2 = d;
        }
        float e = 0.5 * (d2 - d1); // metres to the joint, roughly
        float joint = 1.0 - smoothstep(0.012, 0.012 + px, e);
        vec2 h = hash2(id + 17.0);
        vec3 stone = albedo * (0.8 + 0.4 * h.x) * vec3(1.0 + 0.06 * (h.y - 0.5), 1.0, 1.0 - 0.08 * (h.y - 0.5));
        stone *= mix(0.88, 1.0, smoothstep(0.0, 0.06, e)) * (1.0 + 0.1 * (vnoise(q * 11.0) - 0.5));
        vec3 col = mix(stone, albedo * 0.5, joint);
        // Rounded stones bedded at their own angles.
        tilt = faceTilt((h - 0.5) * 0.3 * (1.0 - smoothstep(0.05, 0.15, px)), T, B);
        return mix(col, albedo, smoothstep(0.05, 0.15, px));
      }
      // Coursed rubble (the Pumatallis risers): uncut fieldstones of uneven
      // length laid in rough courses whose beds wander, rounded at the ends,
      // in wide joints of clay packed with small spalls.
      vec3 rubble(vec3 albedo, vec2 q, vec3 T, vec3 B, out float tilt) {
        // Cells of a Voronoi pattern seeded in courses: each row of seeds
        // keeps to its course (beds that wander), spaced irregularly along
        // it, so the stones come out angular, of uneven length and roughly coursed.
        float px = length(fwidth(q));
        tilt = 0.0;
        if (px >= 0.15) return albedo;
        vec2 cs = vec2(0.42, 0.27);
        vec2 p = q / cs;
        p.y += 0.35 * (vnoise(vec2(p.x * 0.35, 3.1)) - 0.5);
        vec2 c = floor(p);
        float d1 = 8.0, d2 = 8.0; vec2 id = c;
        for (int j = -1; j <= 1; j++) for (int i = -2; i <= 2; i++) {
          vec2 g = c + vec2(float(i), float(j));
          vec2 h = hash2(g);
          vec2 o = g + vec2(0.1 + 0.8 * h.x + 0.5 * hash2(vec2(g.y, 5.0)).x, 0.42 + 0.16 * h.y);
          float d = length((p - o) * cs * vec2(0.8, 1.15));
          if (d < d1) { d2 = d1; d1 = d; id = g; } else if (d < d2) d2 = d;
        }
        float e = 0.5 * (d2 - d1); // metres to the joint, roughly
        vec2 h = hash2(id + 17.0), h2 = hash2(id + 29.0);
        float jw = 0.014 + 0.012 * h2.x;
        float inStone = smoothstep(jw - px * 0.5, jw + px * 0.5 + 0.004, e);
        vec3 stone = albedo * (0.74 + 0.5 * h.x) * vec3(1.0 + 0.08 * (h.y - 0.5), 1.0, 1.0 - 0.09 * (h.y - 0.5));
        stone *= mix(0.84, 1.0, smoothstep(jw, jw + 0.04, e)) * (1.0 + 0.14 * (vnoise(q * 9.0 + h * 13.0) - 0.5));
        // The joints: clay, with spalls wedged in.
        vec2 sp = q / 0.06;
        vec2 hs = hash2(floor(sp) + 21.0);
        float spall = step(0.75, hs.x) * smoothstep(0.45, 0.25, length(fract(sp) - 0.5 - (hs - 0.5) * 0.3));
        vec3 joint = mix(albedo * vec3(0.55, 0.5, 0.45), albedo * (0.7 + 0.2 * hs.y), spall);
        vec3 col = mix(joint, stone, inStone);
        // Each stone's face is flat, at its own angle, rounding off at its edges.
        float round_ = 1.0 - smoothstep(jw, jw + 0.035, e);
        vec2 g = (h2 - 0.5) * 0.32 + (vnoise(q * 4.0 + h * 7.0) - 0.5) * 0.12 * vec2(1.0, -1.0);
        tilt = faceTilt(g * inStone * (1.0 - 0.6 * round_) * (1.0 - smoothstep(0.05, 0.15, px)), T, B);
        return mix(col, albedo, smoothstep(0.05, 0.15, px));
      }
      #if SURFACE == 1 || SURFACE == 5
      // The masonry of Machu Picchu (patterns terrace, house and fitted):
      // generated maps of laid stones, one layer a kind (stones.js), looked up
      // once at any distance; the mip levels take them to their mean. Each
      // texel: the albedo's multiplier times the light that reaches it (mean
      // 1), the stone's warmth, and the face's slope, which tilts the sun's
      // n·S and the sky's share. Close up a grain of crystals; a long, weak
      // change of tone breaks the map's repeat. (s, y) metres.
      uniform mediump sampler2DArray stoneMap;
      vec3 masonry(vec3 albedo, vec2 q, vec3 T, vec3 B, float layer, out float tilt) {
        vec2 uv = q * vec2(${f3(1 / STONE_SIZE[0])}, ${f3(1 / STONE_SIZE[1])});
        vec4 t = textureGrad(stoneMap, vec3(uv, layer), dFdx(uv), dFdy(uv));
        vec2 g = (t.ba * 255.0 - 128.0) * ${(STONE_SLOPE * 2 / 255).toFixed(6)};
        float w = t.g * 2.0 - 1.0;
        float v = t.r * 2.0 * (0.9 + 0.2 * vnoise(q * vec2(0.23, 0.41) + 9.0));
        float px = length(fwidth(q));
        if (px < 0.006) v *= 1.0 + 0.22 * (vnoise(q * 150.0) - 0.5) * (1.0 - smoothstep(0.003, 0.006, px));
        // In a raking sun a face turned from it keeps a quarter of the wall's
        // light: rough granite never goes black over a whole stone.
        tilt = max(faceTilt(g, T, B), -0.75 * max(vIrradiance.a, 0.0));
        skyTilt = clamp(-0.4 * (g.x * T.y + g.y * B.y), -0.35, 0.35);
        return albedo * v * (1.0 + vec3(${WARMTH.map(f3).join(', ')}) * w);
      }
      // The surface of the long-distance roads (tools/bake/road.mjs): q metres
      // along and across the road, edge metres to its nearest edge. Paving
      // (pattern road): flat split granite, the terrace walls' map laid down
      // along the road, trodden flatter than a wall's face, the joints filled
      // with soil, and with moss and grass towards the edges where no foot
      // falls. Bare ground (pattern trodden): the courtyards' earth, grass
      // creeping in from the edges. Mean about the stored albedo.
      vec3 earth(vec3 albedo, vec2 xz, float px, float stony, out float tilt);
      vec3 road(vec3 albedo, vec2 q, float edge, bool paved, out float tilt) {
        float px = length(fwidth(q));
        float grass = smoothstep(0.52, 0.72, vnoise(q * vec2(1.3, 2.1) + 7.0) + 0.42 * (1.0 - smoothstep(0.0, 0.45, edge)) - 0.12);
        vec3 green = vec3(0.100, 0.098, 0.043) * (0.75 + 0.5 * vnoise(q * 11.0));
        if (!paved) {
          vec3 c = earth(albedo, vWorldXZ, px, 1.0, tilt);
          return mix(c, mix(albedo, green, 0.75), 0.8 * grass);
        }
        // The road's own directions on the face, for the light on each stone.
        vec3 dx = dFdx(vRel), dy = dFdy(vRel);
        vec2 qx = dFdx(q), qy = dFdy(q);
        float det = qx.x * qy.y - qy.x * qx.y;
        det = abs(det) < 1e-9 ? 1e-9 : det;
        vec3 T = normalize((dx * qy.y - dy * qx.y) / det + vec3(1e-6, 0.0, 0.0)), B = normalize((dy * qx.x - dx * qy.x) / det + vec3(0.0, 0.0, 1e-6));
        vec2 uv = q * vec2(${f3(1 / STONE_SIZE[0])}, ${f3(1 / STONE_SIZE[1])});
        vec4 t = textureGrad(stoneMap, vec3(uv, 0.0), dFdx(uv), dFdy(uv));
        vec2 g = (t.ba * 255.0 - 128.0) * ${(STONE_SLOPE * 2 / 255).toFixed(6)};
        float v = t.r * 2.0;
        float fine = 1.0 - smoothstep(0.015, 0.07, px); // the joints fade to the map's mean
        float joint = (1.0 - smoothstep(0.42, 0.66, v)) * fine;
        vec3 stone = albedo * mix(1.0, v, 0.7) * (0.92 + 0.16 * vnoise(q * vec2(0.4, 0.9) + 9.0)) * (1.0 + vec3(${WARMTH.map(f3).join(', ')}) * (t.g * 2.0 - 1.0));
        if (px < 0.006) stone *= 1.0 + 0.2 * (vnoise(q * 150.0) - 0.5) * (1.0 - smoothstep(0.003, 0.006, px));
        vec3 soil = mix(vec3(0.085, 0.066, 0.046), green, 0.25 + 0.75 * grass);
        vec3 c = mix(stone, soil, joint);
        // Grass and moss over the stones at the very edge.
        c = mix(c, green, 0.55 * grass * (1.0 - smoothstep(0.05, 0.3, edge)));
        tilt = max(0.35 * faceTilt(g, T, B) * (1.0 - joint), -0.6 * max(vIrradiance.a, 0.0));
        return c;
      }
      // A dressed or squared block's face: broad mottling and dark crust,
      // mean about 1, and a shallow undulation. key: the block's own noise.
      float weathered(vec2 q, vec2 key, vec3 T, vec3 B, out float tilt) {
        float px = length(fwidth(q));
        float m = vnoise(q * 6.0 + key), k = vnoise(q * 19.0 + key.yx + 4.0);
        float v = 1.0 + (0.34 * (m - 0.5) + 0.22 * (k - 0.5) - 0.28 * smoothstep(0.55, 0.75, 0.6 * m + 0.4 * k) + 0.06) * (1.0 - smoothstep(0.015, 0.08, px));
        if (px < 0.008) v *= 1.0 + 0.2 * (vnoise(q * 140.0) - 0.5) * (1.0 - smoothstep(0.004, 0.008, px));
        vec2 g = 0.05 * noiseGrad(q * 5.0 + key) * (1.0 - smoothstep(0.04, 0.12, px));
        tilt = max(faceTilt(g, T, B), -0.75 * max(vIrradiance.a, 0.0));
        skyTilt = clamp(-0.4 * (g.x * T.y + g.y * B.y), -0.2, 0.2);
        return v;
      }
      vec3 dressed(vec3 albedo, vec2 q, vec3 T, vec3 B, out float tilt) {
        return albedo * weathered(q, vec2(3.0, 11.0), T, B, tilt);
      }
      // The steps of a stair (pattern steps): each step a row of two to five
      // blocks across the flight, roughly squared, each with its own tone, the
      // nosing worn round and pale, soil and shade where the tread meets the
      // next riser and at the riser's foot. s: along the step, m; nose: from
      // the nosing, back on the tread or down the riser; foot: from the inner
      // corner. The mean stays about the stored albedo.
      vec3 stairSteps(vec3 albedo, float s, float nose, float foot, bool level, vec3 T, vec3 B, out float tilt) {
        vec2 q = vec2(s, nose);
        float px = length(fwidth(q));
        // Blocks of uneven length: jittered cells.
        float c = s / ${f3(STEP.length[0])}, i = floor(c), a = i + ${f3(STEP.length[1])} * hash2(vec2(i, 77.0)).x;
        if (c < a) { i -= 1.0; a = i + ${f3(STEP.length[1])} * hash2(vec2(i, 77.0)).x; }
        float b = i + 1.0 + ${f3(STEP.length[1])} * hash2(vec2(i + 1.0, 77.0)).x;
        vec2 h = hash2(vec2(i, 91.0));
        float e = min(c - a, b - c) * ${f3(STEP.length[0])} + 0.012 * (vnoise(q * 14.0) - 0.5);
        float face;
        vec3 stone = albedo * (0.8 + 0.4 * h.x) * weathered(q, h * 31.0, T, B, face) * (1.0 + vec3(${WARMTH.map(f3).join(', ')}) * (h.y - 0.5) * 1.8);
        float jw = ${f3(STEP.joint[0])} + ${f3(STEP.joint[1])} * h.y;
        float joint = 1.0 - smoothstep(jw - 0.5 * px, jw + 0.5 * px + 0.004, e);
        float near = 1.0 - smoothstep(0.03, 0.12, px);
        // Rounded and worn at the edge feet land on; the rag keeps it from a ruled line.
        float n = nose + 0.018 * (vnoise(vec2(s * 7.0, h.x * 9.0)) - 0.5);
        stone *= 1.0 + (level ? 0.1 : -0.16) * (1.0 - smoothstep(0.0, 0.05 + px, n));
        vec3 col = mix(stone, albedo * vec3(0.3, 0.27, 0.22), joint * near);
        // The inner corner: soil on the tread, shade under the riser. Kept at
        // any distance, thinned to the pixel: it is what draws the steps.
        float w = ${f3(STEP.soil[0])} + ${f3(STEP.soil[1])} * vnoise(vec2(s * 5.0, 3.0));
        float soil = (1.0 - smoothstep(0.0, w + px, max(foot, 0.0))) * min(1.0, 1.4 * w / (w + px));
        col *= mix(vec3(1.0), level ? vec3(0.5, 0.45, 0.38) : vec3(0.55), soil);
        tilt = face;
        return mix(col, mix(albedo, col, 0.6), smoothstep(0.1, 0.4, px));
      }
      // The corner stones of an outer corner, drawn over the wall's map near
      // it: squared blocks in courses, long and short in turn (the other face
      // of the corner takes the other turn), tight joints, each face with its
      // own tone and lean. d: along the face from the corner, m; end: 1 at the
      // wall's end, 0 at its start.
      vec3 quoins(vec3 col, vec3 albedo, vec2 q, float d, float end, vec3 T, vec3 B, inout float tilt) {
        // Courses of uneven height.
        float cv = q.y * ${f3(1 / QUOIN.course)} + 0.45 * (vnoise(vec2(q.y * 2.3, 7.0 * end + 0.5)) - 0.5);
        float i = floor(cv), fy = fract(cv);
        vec2 h = hash2(vec2(i, 5.0 + 11.0 * end));
        float len = (mod(i + end, 2.0) < 0.5 ? ${f3(QUOIN.length[0])} : ${f3(QUOIN.length[1])}) * (0.85 + 0.3 * h.x);
        float px = length(fwidth(q));
        if (d >= len || px > 0.12) return col;
        // Rough blocks: ragged edges and blunt corners, not a ruled outline.
        float rag = vnoise(q * 9.0 + 3.0 * end) - 0.5, rag2 = vnoise(q.yx * 8.0 + 21.0) - 0.5;
        float ey = min(fy, 1.0 - fy) * ${f3(QUOIN.course)} + 0.06 * rag, ex = len - d + 0.14 * rag2;
        vec2 cr = max(vec2(0.11) - vec2(ex, ey), 0.0);
        float e = min(min(ex, ey), 0.11 - length(cr));
        float jw = 0.005 + 0.024 * max(0.0, vnoise(q * 11.0 + 3.0) - 0.3);
        float inStone = smoothstep(jw - 0.5 * px, jw + 0.5 * px + 0.004, e);
        if (ex < 0.0) return col;
        // Weathered as the wall's.
        float face;
        float mottle = weathered(q, h * 31.0, T, B, face);
        vec3 stone = albedo * (0.68 + 0.5 * h.y) * mottle * (1.0 + vec3(${WARMTH.map(f3).join(', ')}) * (fract(h.x * 7.0) - 0.5) * 1.8);
        // Patches that still show at some metres, and the face falling away
        // into its joints.
        stone *= (1.0 + 0.4 * (vnoise(q * 3.5 + h * 13.0) - 0.5)) * (0.68 + 0.32 * smoothstep(0.0, 0.09, e));
        vec3 c = mix(albedo * 0.3, stone, inStone);
        // Rounding off into the beds, and the face's own lean.
        float lean = (1.0 - smoothstep(0.0, 0.035, ey)) * (fy < 0.5 ? 0.6 : -0.6);
        vec2 g = vec2((h.x - 0.5) * 0.7, (h.y - 0.5) * 0.7 + lean) + 0.09 * noiseGrad(q * 5.0 + h * 31.0);
        float near = 1.0 - smoothstep(0.04, 0.12, px);
        tilt = max(faceTilt(g * near, T, B), -0.75 * max(vIrradiance.a, 0.0));
        skyTilt = clamp(-0.4 * g.y * B.y * near, -0.35, 0.35);
        return mix(albedo, c, near);
      }
      #endif
      // Granite left as it lies (the outcrops of Machu Picchu, pattern
      // outcrop). Granite weathers in sheets parallel to its surface
      // (exfoliation), bent with it, 1-3 m between open joints, cut
      // by a few steep cross joints, oblique and mostly closed: long slabs
      // rounded into their joints, not blocks. Crusts and fissures run on
      // across the joints: it is one rock, not laid stones. The grain is grey; dark crusts of lichen and
      // biofilm cover about half of it in patches, paler spots show where a
      // skin has spalled, and dark streaks run down from the ledges. The
      // mean stays the stored albedo (the measured rock is crusted and
      // jointed), so the bare grain is lighter than it. (s, y) metres along
      // the face and up. A loose block (kind 1, pattern boulder) is one stone of that
      // rock: grain, crusts and fissures, no sheets or joints; one dressed and
      // used (kind 2, pattern carved) has lost its crusts but for the hollows.
      // Cost: 17 (19 within arm's reach) value-noise lookups and 4 cell hashes.
      vec3 outcrop(vec3 albedo, vec2 q, vec3 T, vec3 B, int kind, float px, out float tilt) {
        bool block = kind > 0;
        // Sheets, bent over several metres.
        vec2 bend = vnoise2(q * vec2(0.09, 0.06) + 3.0);
        float wy = q.y + 0.22 * q.x + 5.0 * (bend.x - 0.5) + 0.8 * (vnoise(vec2(q.x * 0.55, 8.1)) - 0.5);
        const float rh = 1.3;
        float ry = floor(wy / rh), fy = fract(wy / rh);
        vec2 hr = hash2(vec2(ry, 17.0)), hn = hash2(vec2(ry + 1.0, 17.0));
        // A sheet joint closed in two of five: the sheets either side merge.
        float dLow = mix(fy * rh, 9.0, step(0.6, hr.x)), dHigh = mix((1.0 - fy) * rh, 9.0, step(0.6, hn.x));
        // Cross joints 2.5-8 m apart, slanting by up to 45°, closed in three of five.
        float cw = 2.5 + 5.5 * hr.y;
        float cx = (q.x + (hr.y - 0.5) * 2.0 * (wy - ry * rh) + hr.y * 9.0 + 0.6 * (bend.y - 0.5)) / cw;
        float ci = floor(cx), fx = fract(cx);
        vec2 hb = hash2(vec2(ci, ry) + 5.0), hc = hash2(vec2(ci, ry) + 31.0);
        float open = 1.0 - step(0.4, hc.x);
        float dL = mix(9.0, fx * cw, open), dR = mix(9.0, (1.0 - fx) * cw, open);
        if (block) { dLow = 9.0; dHigh = 9.0; dL = 9.0; dR = 9.0; hb = vec2(0.5); hc = vec2(0.5); }
        float dj = min(min(dLow, dHigh), min(dL, dR));
        float jw = 0.006 + 0.018 * hb.x * hb.x;
        float inRock = smoothstep(jw - px * 0.5, jw + px * 0.5 + 0.004, dj);
        // The octaves below lie at angles to each other, and the coarse ones
        // are bent by the finer, so that no lattice shows in the patches.
        const mat2 R1 = mat2(0.8, 0.6, -0.6, 0.8), R2 = mat2(0.45, -0.89, 0.89, 0.45);
        float lf = 1.0 - smoothstep(0.3, 1.0, px * 1.3);
        float f2 = 1.0 - smoothstep(0.02, 0.06, px), f3 = 1.0 - smoothstep(0.006, 0.018, px);
        vec2 g1 = vnoise2(R1 * q * 2.9 + 23.0) - 0.5, g2 = vnoise2(fineAt(R2 * 9.7, q) + 41.0) - 0.5, g3 = vnoise2(fineAt(R1 * 37.0, q) + 3.0) - 0.5;
        vec2 qb = q + 0.1 * g1 + 0.03 * g2 * f2;
        // (A hand's breadth down to two centimetres: what breaks the patches' rims up at a few metres.)
        vec2 g4 = (vnoise2(fineAt(R1 * 21.0, q) + 77.0) - 0.5) * (1.0 - smoothstep(0.012, 0.04, px));
        // Within arm's reach: the rough skin between two centimetres and a crystal.
        vec2 g5 = vec2(0.0); float f5 = 1.0 - smoothstep(0.0025, 0.006, px);
        if (f5 > 0.0) g5 = (0.55 * vnoise2(fineAt(R2 * 83.0, q) + 13.0) + 0.45 * vnoise2(fineAt(R1 * 190.0, q) + 29.0) - 0.5) * f5;
        // Fissures: the half-level line of a value noise, where a second
        // channel allows; and finer cracks that branch from them.
        vec2 fn = vnoise2(R2 * qb * vec2(1.1, 1.5) + 7.0), fm = vnoise2(R1 * qb * vec2(2.6, 3.4) + 63.0);
        float fine = 1.0 - smoothstep(0.02, 0.08, px);
        float fissure = (1.0 - smoothstep(0.0, 0.012 + px * 0.7, abs(fn.x - 0.5))) * smoothstep(0.46, 0.6, fn.y) * fine;
        fissure = max(fissure, 0.7 * (1.0 - smoothstep(0.0, 0.016 + px * 1.6, abs(fm.x - 0.5))) * smoothstep(0.52, 0.66, fm.y) * fine);
        // Tone: broad weathering; dark crusts over about half, their rims
        // ragged to the centimetre; pale rosettes of lichen a few
        // centimetres across, in colonies, and spalls down to the bare grain.
        vec2 b2 = vnoise2(R1 * q * 0.3 + 4.0);
        float broad = 1.0 + 0.24 * (b2.x - 0.5);
        vec2 l = 0.42 * vnoise2(R1 * qb * vec2(0.8, 0.6) + 11.0) + 0.33 * vnoise2(R2 * qb * vec2(2.1, 1.7) + 5.0) + 0.25 * vnoise2(R1 * qb * vec2(5.9, 4.7) + 17.0);
        float edge = 0.34 * g2.x * f2 + 0.42 * g4.x + 0.26 * g3.x * f3 + 0.4 * g5.x;
        float worn = kind == 3 ? 0.3 : kind == 2 ? 0.2 : 0.0, rough = kind == 3 ? 0.3 : 1.0; // (3: rubbed smooth)
        float rim = mix(0.08, 0.035, f2) + 0.04 * f5;
        float dark = 0.8 * smoothstep(0.5 + worn - rim, 0.5 + worn + rim, l.x + 0.3 * (b2.y - 0.5) + edge);
        float pale = 0.45 * smoothstep(0.6 + 0.5 * worn, 0.68 + 0.5 * worn, l.y + edge);
        float spot = 0.0;
        if (f2 > 0.0) { vec2 s = vnoise2(fineAt(R2 * 15.0, qb) + 9.0); spot = smoothstep(0.66 + worn, 0.72 + worn, s.x + 0.35 * (l.y - 0.5) + 0.4 * g4.y + 0.2 * g3.y * f3) * f2; }
        // The grain is the fresh granite's grey, the crusts warm and dark
        // (a dark Lecidea crust against a light grey granite, USGS and
        // ECOSTRESS spectra: 0.35, 0.30 and 0.23 of it in red, green and blue).
        vec3 rock = albedo * (0.96 + 0.08 * hb.y) * broad * (kind > 1 ? vec3(1.08, 1.1, 1.14) : vec3(1.12, 1.17, 1.24));
        rock = mix(rock, albedo * vec3(0.6, 0.55, 0.49) * broad, dark * lf);
        rock = mix(rock, albedo * vec3(1.45, 1.47, 1.5), pale * (1.0 - dark) * lf);
        rock = mix(rock, albedo * mix(vec3(1.3, 1.36, 1.28), vec3(1.05, 0.95, 0.62), smoothstep(0.55, 0.62, l.y)), 0.65 * spot);
        // Streaks below the ledges: narrow, long down the face, fading down from the sheet's head.
        float st = smoothstep(0.55, 0.75, vnoise(vec2(q.x * 2.2 + ry * 5.0, q.y * 0.12))) * (0.4 + 0.6 * fy);
        rock *= 1.0 - 0.35 * st * (1.0 - smoothstep(0.1, 0.5, px * 2.2));
        // Crystals of a few millimetres: pale feldspar, dark mica.
        if (px * 140.0 < 0.6) {
          float g = vnoise(fineAt(mat2(140.0), q) + hb * 3.0);
          rock *= fade(1.0 + 0.16 * (smoothstep(0.72, 0.82, g) - 1.4 * smoothstep(0.3, 0.18, g)), px * 140.0);
        }
        rock *= (1.0 - 0.7 * rough * rough * fissure) * (1.0 + rough * (0.22 * g1.x + 0.36 * g2.y * f2 + 0.6 * g4.y + 0.5 * g3.y * f3 + 0.6 * g5.y));
        // The joints: dark, some open to soil and grass.
        vec3 joint = mix(albedo * 0.22, albedo * vec3(0.45, 0.55, 0.32), step(0.75, hb.x));
        vec3 col = mix(joint, rock, inRock);
        // Each slab domed, rolling off into its open joints over a few
        // decimetres, and leaning its own way.
        float rr = 0.3 + 0.3 * hb.y;
        vec2 roll = vec2(smoothstep(rr, 0.0, dL) - smoothstep(rr, 0.0, dR), smoothstep(rr, 0.0, dLow) - smoothstep(rr, 0.0, dHigh));
        vec2 gr = 0.9 * roll + (hc - 0.5) * 0.3 + (fn.y - 0.5) * 0.2 * vec2(1.0, -1.0) + 0.7 * g1 + 0.95 * g2 * f2 + 1.1 * g4 + 1.0 * g3 * f3 + 1.5 * g5;
        gr *= inRock * (1.0 - smoothstep(0.1, 0.3, px)) * (kind == 3 ? 0.13 : kind == 2 ? 0.55 : 1.0);
        tilt = faceTilt(gr, T, B);
        // Far off, the slabs' tones, the broad weathering and the crusts' large patches only.
        float far = (0.96 + 0.08 * hb.y) * broad * (1.0 + 0.3 * (0.5 - smoothstep(0.35, 0.65, b2.y)));
        return mix(col, albedo * far, smoothstep(0.1, 0.3, px));
      }
      // The outcrop pattern on a heightfield (the ground's steep rock): three
      // projections blended by the face's normal, so a face curving round
      // does not shear the pattern.
      vec3 outcropTri(vec3 albedo, vec3 P, vec3 n, int kind, out float tilt) {
        float px = max(length(dFdx(P)), length(dFdy(P)));
        vec3 w = pow(abs(n), vec3(4.0));
        w /= w.x + w.y + w.z;
        float tx, ty, tz;
        vec3 c = vec3(0.0);
        if (w.x > 0.01) c += w.x * outcrop(albedo, vec2(P.z, P.y), vec3(0.0, 0.0, 1.0), vec3(0.0, 1.0, 0.0), kind, px, tx); else tx = 0.0;
        if (w.z > 0.01) c += w.z * outcrop(albedo, vec2(P.x, P.y) + 31.0, vec3(1.0, 0.0, 0.0), vec3(0.0, 1.0, 0.0), kind, px, tz); else tz = 0.0;
        if (w.y > 0.01) c += w.y * outcrop(albedo, P.xz + 57.0, vec3(1.0, 0.0, 0.0), vec3(0.0, 0.0, 1.0), kind, px, ty); else ty = 0.0;
        tilt = w.x * tx + w.y * ty + w.z * tz;
        return c / max(1e-4, (w.x > 0.01 ? w.x : 0.0) + (w.y > 0.01 ? w.y : 0.0) + (w.z > 0.01 ? w.z : 0.0));
      }
      // A scatter of stones on trodden earth: one cell in every (count) of
      // size metres holds a stone of radius rmin..rmax (share of the cell),
      // half buried and irregular, domed (it tilts the sun's n·S across its
      // face) and casting a small shadow away from the sun. Returns the stone's cover (0..1) and adds
      // to tilt; shade takes its cast shadow (1 none).
      float stones(vec2 xz, float size, float every, float rmin, float rmax, float seed, float px, out vec3 tone, inout float tilt, inout float shade) {
        vec2 p = xz / size, i = floor(p), f = fract(p);
        vec2 h = hash2(i + seed), h2 = hash2(i + seed + 7.0);
        float r = rmin + (rmax - rmin) * h2.x;
        vec2 c = 0.3 + 0.4 * h2.yx;
        float pc = px / size;
        tone = vec3(1.0);
        if (h.x > 1.0 / every || pc > 0.3) return 0.0;
        tone = vec3(0.65 + 0.75 * h.y) * mix(vec3(1.0, 0.98, 1.03), vec3(1.04, 0.98, 0.92), hash2(i + seed + 3.0).x);
        // Flattened ellipses at their own angle.
        float a = h2.y * 6.283;
        mat2 R = mat2(cos(a), -sin(a), sin(a), cos(a));
        vec2 q = R * (f - c) / vec2(r, r * (0.6 + 0.4 * h.y));
        float d = length(q) * (1.0 + 0.25 * (vnoise(q * 1.7 + h * 31.0) - 0.5)); // irregular outline
        float cover = (1.0 - smoothstep(1.0 - pc / r, 1.0 + pc / r, d)) * (1.0 - smoothstep(0.1, 0.3, pc));
        // Dome: slope grows to the rim (height about 0.4 r).
        vec2 gq = -q / max(0.3, sqrt(max(0.0, 1.0 - d * d))) * 0.22; // standing about a quarter of its radius
        vec2 g = transpose(R) * gq;
        tilt += cover * -(g.x * sunDir.x + g.y * sunDir.z);
        // Cast shadow: the stone's outline moved away from the sun by its
        // height over the sun's elevation.
        vec2 off = -sunDir.xz / max(0.2, sunDir.y) * 0.22 * r;
        vec2 qs = R * (f - c - off) / vec2(r, r * (0.6 + 0.4 * h.y));
        float sh = (1.0 - smoothstep(0.85, 1.05, length(qs))) * (1.0 - cover) * (1.0 - smoothstep(0.05, 0.2, pc));
        shade *= 1.0 - 0.7 * sh;
        return cover;
      }
      // Trodden earth of courtyards and the plaza: broad patches more and
      // less trodden, greyer and redder, a grit of sand, the floor uneven by
      // a centimetre or two, and scattered pebbles and stones; stony 0 is
      // grass. xz metres.
      // Short grass (pattern sward), grazed and mown by llamas: clumps of a
      // few decimetres, greener and drier, tufts of a hand's width that stand
      // over the ground between them, blades. Each fades to its mean.
      // A pixel's short side on the ground, three times over: what a grass pattern is judged by. Seen along the ground a
      // tuft is flattened, not gone, where the pixel's long side would have faded it into streaks.
      float groundPixel(vec2 xz, float px) {
        vec2 dx = dFdx(xz), dy = dFdy(xz);
        return min(px, 3.0 * abs(dx.x * dy.y - dx.y * dy.x) / max(1e-6, max(length(dx), length(dy))));
      }
      vec3 turf(vec3 albedo, vec2 xz, float px, out float tilt) {
        vec2 a = vnoise2(xz * 0.31 + 8.0) - 0.5, b = vnoise2(xz * 1.9 + 3.0) - 0.5;
        float f1 = 1.0 - smoothstep(0.1, 0.35, px), f2 = 1.0 - smoothstep(0.022, 0.07, px), f3 = 1.0 - smoothstep(0.0012, 0.0045, px);
        // Tufts (two sizes), and blades lying two ways.
        vec2 t = vec2(0.0), l = vec2(0.0);
        if (f2 > 0.0) t = (0.6 * vnoise2(fineAt(mat2(11.0), xz) + 1.5 * b) + 0.4 * vnoise2(fineAt(mat2(0.8, -0.6, 0.6, 0.8) * 29.0, xz)) - 0.5) * f2;
        if (f3 > 0.0) { vec2 w = 2.6 * t; l = (0.5 * vnoise2(fineAt(stretch(mat2(0.94, 0.34, -0.34, 0.94), vec2(210.0, 48.0)), xz) + w) + 0.5 * vnoise2(fineAt(stretch(mat2(0.42, -0.91, 0.91, 0.42), vec2(190.0, 44.0)), xz) + w) - 0.5) * f3; }
        // Leaves in bunches, two centimetres by ten, lying three ways: from a few metres to where the blades take over.
        float f5 = 1.0 - smoothstep(0.013, 0.036, px);
        if (f5 > 0.0) {
          vec2 w = 1.6 * t + 0.8 * b;
          t += (0.4 * vnoise2(fineAt(stretch(mat2(0.98, 0.2, -0.2, 0.98), vec2(74.0, 15.0)), xz) + w) + 0.35 * vnoise2(fineAt(stretch(mat2(0.5, -0.87, 0.87, 0.5), vec2(66.0, 14.0)), xz) + w) + 0.25 * vnoise2(fineAt(stretch(mat2(-0.6, -0.8, 0.8, -0.6), vec2(70.0, 17.0)), xz) + w) - 0.5) * 1.5 * f5;
        }
        // Clumps a hand to a foot across, which still show some metres off.
        vec2 m = vec2(0.0); float f4 = 1.0 - smoothstep(0.05, 0.16, px);
        if (f4 > 0.0) m = (vnoise2(mat2(0.6, 0.8, -0.8, 0.6) * xz * 4.7 + 1.2 * b + 19.0) - 0.5) * f4;
        float dry = 0.5 * a.x + 0.7 * b.x * f1 + 0.6 * t.y + 0.55 * m.y;
        vec3 hue = 1.0 + vec3(0.32, 0.1, -0.2) * dry;
        tilt = 0.5 * dot(b * f1 * 0.4 + m * 0.7 + t * 1.1 + l * 1.3, sunDir.xz);
        return albedo * hue * max(0.35, 1.0 + 0.25 * b.y * f1 + 0.4 * m.x + 0.8 * t.x + 1.1 * l.x);
      }
      // Bunch grass on open ground: one tussock at most to a cell of size metres (cells hold them whole), its blades
      // out from the middle, straw-coloured, a shade on the ground away from the sun. Multiplies the colour; adds to tilt.
      vec3 tussocks(vec3 c, vec2 xz, float size, float share, float px, inout float tilt) {
        float seen = 1.0 - smoothstep(0.05, 0.16, px / size);
        if (seen <= 0.0) return c;
        vec2 p = xz / size, i = floor(p), f = p - i, h = hash2(i + 61.0), h2 = hash2(i + 83.0);
        if (h2.x > share) return c;
        float r = 0.17 + 0.13 * h2.y;
        vec2 d = (f - 0.32 - 0.36 * h) / r;
        float l = length(d), a = atan(d.y, d.x) + 0.5 * l * (h.x - 0.5), e = px / (size * r);
        // Blades: a noise round the middle (both ends of the turn alike), long ones past the rim.
        vec2 u = vec2(cos(a), sin(a));
        float blade = vnoise(u * 5.5 + h * 40.0 + 0.35 * d), fine = vnoise(u * 13.0 + h * 70.0 + 0.5 * d);
        float cover = (1.0 - smoothstep(0.86 - e, 1.0 + e, l * (1.35 - 0.7 * blade))) * seen;
        vec2 s = d + sunDir.xz / max(0.3, sunDir.y) * 0.45;
        c *= 1.0 - 0.38 * seen * (1.0 - cover) * (1.0 - smoothstep(0.6, 1.1, length(s)));
        float tone = (0.62 + 0.5 * fine + 0.35 * blade) * mix(0.72, 1.12, smoothstep(0.0, 0.8, l));
        tilt = mix(tilt, dot(u, sunDir.xz) * 0.45 * min(1.0, l) + 0.25 * (fine - 0.5), cover);
        return mix(c, c * vec3(1.2, 1.08, 0.78) * tone, cover);
      }
      // Straw lying on a cut field (pattern stubble): bits of leaf and stalk a hand to a forearm long, one to a cell,
      // each its own way; w the share of cells that hold one. Returns their cover, and in tone how pale each is.
      float straws(vec2 xz, float cell, float w, float px, out float tone) {
        vec2 p = xz / cell, c = mod(floor(p), 289.0);
        vec4 h = fract(sin(vec4(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)), dot(c, vec2(419.2, 371.9)), dot(c, vec2(83.7, 247.1)))) * 43758.5453);
        tone = 0.75 + 0.5 * h.w;
        float a = 6.2832 * h.z;
        vec2 d = (fract(p) - 0.3 - 0.4 * h.xy) * cell, q = vec2(d.x * cos(a) + d.y * sin(a), d.y * cos(a) - d.x * sin(a));
        q.y += 1.2 * q.x * q.x / cell * (h.x - 0.5);
        float r = cell * (0.016 + 0.024 * h.y), e = max(px, 0.002);
        return step(h.w * 0.999, w) * (1.0 - smoothstep(r - e, r + e, abs(q.y))) * (1.0 - smoothstep(0.24, 0.3, abs(q.x) / cell));
      }
      vec3 stonyEarth(vec3 albedo, vec2 xz, float px, float stony, out float tilt) { // px: metres per pixel
        float broad = 1.0 + 0.2 * (vnoise(xz * 0.3) + 0.5 * vnoise(xz * 1.1 + 3.0) + 0.25 * vnoise(xz * 0.07 + 8.0) - 0.875);
        vec3 hue = mix(vec3(1.0), vec3(1.05, 0.98, 0.9), smoothstep(0.35, 0.75, vnoise(xz * 0.18 + 21.0)) * stony);
        hue = mix(hue, vec3(0.96, 0.98, 1.02), smoothstep(0.5, 0.85, vnoise(xz * 0.25 + 33.0)) * stony);
        float grit = px * 45.0 < 0.6 ? fade(1.0 + 0.18 * (vnoise(xz * 45.0) - 0.5), px * 45.0) : 1.0;
        float fine = px * 9.0 < 0.6 ? fade(1.0 + 0.1 * (vnoise(xz * 9.0 + 5.0) - 0.5), px * 9.0) : 1.0;
        // The floor is not level to the centimetre: hollows trodden a couple
        // of centimetres deep, and lumps of a few millimetres.
        vec2 g = vec2(0.0);
        if (px * 0.8 < 0.5) g += 0.02 * 0.8 * noiseGrad(xz * 0.8 + 13.0) * (1.0 - smoothstep(0.2, 0.5, px * 0.8));
        if (px * 5.0 < 0.5) g += 0.004 * 5.0 * noiseGrad(xz * 5.0 + 2.0) * (1.0 - smoothstep(0.2, 0.5, px * 5.0));
        tilt = -(g.x * sunDir.x + g.y * sunDir.z);
        vec3 c = albedo * broad * hue * grit * fine;
        float shade = 1.0;
        vec3 tone;
        // Pebbles of 1-3 cm, one cell in six of 0.13 m; stones of 3-8 cm,
        // one cell in eighteen of 0.45 m.
        if (stony > 0.5) {
          float s1 = stones(xz, 0.13, 6.0, 0.08, 0.26, 0.0, px, tone, tilt, shade);
          c = mix(c, albedo * tone, s1);
          float s2 = stones(xz, 0.45, 18.0, 0.07, 0.18, 50.0, px, tone, tilt, shade);
          c = mix(c, albedo * tone * 0.95, s2);
        }
        // Cast shadows of the stones take the sun (n·S + tilt clamps at 0).
        tilt = mix(-2.0, tilt, shade);
        return c;
      }
      // Trodden, stony earth (stony 1) or short grass (0), and one worn into the other.
      vec3 earth(vec3 albedo, vec2 xz, float px, float stony, out float tilt) {
        if (stony <= 0.0) return turf(albedo, xz, groundPixel(xz, px), tilt);
        vec3 c = stonyEarth(albedo, xz, px, 1.0, tilt);
        if (stony >= 1.0) return c;
        float t;
        vec3 g = turf(albedo, xz, groundPixel(xz, px), t);
        tilt = mix(t, tilt, stony);
        return mix(g, c, stony);
      }
      // Ground of the valley and its slopes. The gullies and spurs are in the
      // mesh (tools/bake/drainage.mjs); what the 7.5 m mesh cannot carry is
      // drawn here: relief of a few metres down to a few centimetres, which
      // tilts the sun's n·S (returned in tilt), and the cover the bake
      // worked out per vertex (cover: up, wet, hollow, rock; terrain.mjs,
      // groundCover): bare rock in faceted, jointed outcrops on steep ground
      // and crests, moister and greener gully floors, darker hollows. The
      // measured albedo stays the mean.
      // The fragment's height (m above 2,850 m), when the material knows it
      // (soilYOn 1; terrain v2's material reuses soil() without it).
      float soilY = 0.0, soilYOn = 0.0;
      // River gravel: rounded stones of two sizes, each its own tone, darker in the gaps; mean about 1.
      vec3 shingle(vec3 c, vec2 xz, float px) {
        for (int k = 0; k < 2; k++) {
          float size = k == 0 ? 0.55 : 0.16, w = 1.0 - smoothstep(0.25, 0.7, px / size);
          if (w <= 0.0) continue;
          vec2 q = fineAt(mat2(1.0 / size), xz) + float(k) * 13.0, ci = floor(q), id = ci;
          float d1 = 9.0, d2 = 9.0;
          for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
            vec2 o = ci + vec2(float(i), float(j)), e = o + 0.15 + 0.7 * hash2(mod(o, 256.0)) - q;
            float d = dot(e, e);
            if (d < d1) { d2 = d1; d1 = d; id = o; } else d2 = min(d2, d);
          }
          vec2 h = hash2(mod(id, 256.0) + 5.0);
          float gap = sqrt(d2) - sqrt(d1), stone = step(k == 0 ? 0.62 : 0.15, h.y);
          // Round: a stone ends at its own radius, short of its neighbours; darker towards its foot, sand between.
          float edge = min(gap * 1.4, (0.36 + 0.14 * h.x) - sqrt(d1) + 0.12 * (vnoise(xz / size * 2.3) - 0.5)), aa = 0.04 + px / size;
          float on = stone * smoothstep(-aa, aa, edge), round = smoothstep(0.0, 0.28, edge);
          float shade = 1.0 - 0.3 * stone * (1.0 - on) * smoothstep(-0.16, 0.0, edge);
          c *= mix(1.0, mix(shade, (0.75 + 0.6 * h.x) * (0.6 + 0.45 * round), on), w);
        }
        return c;
      }
      vec3 soil(vec3 albedo, vec2 xz, vec4 cover, out float tilt) {
        float px = length(fwidth(xz));
        float up = cover.x, wet = cover.y, hollow = cover.z, rockShare = cover.w;
        float steep = smoothstep(0.93, 0.7, up);
        // Relief: five octaves from 12 m to under a metre.
        float amp = mix(0.25, 1.2, steep); // metres at 12 m
        vec2 g = vec2(0.0);
        float a = 1.0, f = 1.0 / 12.0, broad = 0.0;
        for (int i = 0; i < 5; i++) {
          float w = 1.0 - smoothstep(0.12, 0.3, px * f);
          if (i > 1 && w <= 0.0) break; // finer octaves have faded too
          vec3 n = vnoiseD(xz * f + float(i) * 17.0);
          g += w * a * amp * f * n.yz;
          if (i < 2) broad += a * (n.x - 0.5);
          f *= 2.03; a *= 0.55;
        }
        // Mottling below the data's 10 m, from the relief's own broad noise.
        float mf = 1.0 - smoothstep(0.15, 0.4, px * 0.9);
        vec3 c = albedo * (1.0 + mix(0.18, 0.35, steep) * broad * mix(1.0, mf, 0.6));
        // Grass, from where a pixel is a few centimetres: short between, tussocks over it, more of them where the ground is dry and steep.
        float grassTilt = 0.0;
        float pg = groundPixel(xz, px);
        c *= 1.0 + 0.34 * (vnoise(mat2(0.8, -0.6, 0.6, 0.8) * xz * 1.3 + 47.0) - 0.5) * (1.0 - smoothstep(0.15, 0.5, pg));
        // (Grey ground, as little of the earth has: the gravel of the river's bars. No grass; stones by hand and by head, sand between.)
        float gravel = smoothstep(0.8, 0.85, albedo.b / max(0.01, albedo.g)) * (1.0 - smoothstep(0.1, 0.4, rockShare));
        if (gravel > 0.0) gravel += 0.5 * (vnoise(xz * 1.7 + 11.0) - 0.5) * smoothstep(0.0, 0.2, gravel) * smoothstep(1.0, 0.8, gravel);
        if (gravel > 0.5) c = shingle(c, xz + 0.15 * g, pg);
        else if (pg < 0.11 && rockShare < 0.9) {
          c = turf(c, xz, pg, grassTilt);
          float share = mix(0.3, 0.75, smoothstep(0.95, 1.2, albedo.r / max(0.01, albedo.g))) * (1.0 - 0.6 * wet);
          c = tussocks(c, xz + 0.3 * (g.yx), 0.62, share, pg, grassTilt);
          c = tussocks(c, mat2(0.8, 0.6, -0.6, 0.8) * xz + 5.0, 0.37, 0.8 * share, pg, grassTilt);
        }
        // Gully floors: shrubs and moister soil, darker and greener; hollows
        // a little darker.
        c *= mix(vec3(1.0), vec3(0.78, 0.88, 0.74), wet) * (1.0 - 0.25 * max(0.0, hollow - 0.5));
        // Outcrops: where a noise falls below the vertex's rock share. The
        // edge is ragged (a finer octave) and sharp, anti-aliased over a
        // pixel. (Everything of the rock's is worked out only where it shows.)
        if (rockShare > 0.0) {
          vec3 n3 = vnoiseD(xz * 0.35 + 41.0);
          float n4 = vnoise(xz * 1.3 + 57.0);
          float m = rockShare - 0.55 - 0.6 * broad - 0.55 * (n3.x - 0.5) - 0.3 * (n4 - 0.5) * (1.0 - smoothstep(0.2, 0.5, px * 1.3));
          float rock = smoothstep(-px * 0.05 - 0.01, px * 0.05 + 0.01, m) * smoothstep(0.0, 0.08, rockShare);
          if (rock > 0.0) {
            // Jointed rock: granite in exfoliation sheets that follow the slope
            // (their edges run along the contours, about 1.4 m apart in height,
            // bent), cut by joints of the main set (NW-SE, the Machu Picchu
            // granite's dominant set) 2-4 m apart, half of them closed: long
            // rounded slabs, each face tilted its own way and rolling into its
            // joints, a thin dark fracture between them; hairline fissures.
            vec2 rp = mat2(0.707, 0.707, -0.707, 0.707) * xz * vec2(0.33, 0.33);
            float w1 = vnoise(rp * 0.8 + 31.0);
            vec2 qr = vec2(rp.x + 0.9 * w1 + 0.6 * n3.x, mix(rp.y * 1.8, soilY / 1.4, soilYOn) + 1.3 * (w1 - 0.5) + 1.5 * broad);
            vec2 ci = floor(qr), cf = fract(qr);
            vec2 h = hash2(ci) - 0.5;
            vec2 hj = hash2(ci + vec2(0.0, 7.0));
            // Fractures only within a few metres (pixels under 5 cm); faces and
            // their tones fade by pixels of 40 cm, so that from afar the rock
            // reads as rock, not as tiles.
            float fadeFine = 1.0 - smoothstep(0.1, 0.4, px);
            float crack = 0.0;
            if (px < 0.06) {
              float ex = hj.x < 0.5 ? min(cf.x, 1.0 - cf.x) : 1.0;
              float edge = min(ex, min(cf.y, 1.0 - cf.y));
              float fis = abs(vnoise(xz * 1.2 + h * 9.0) - 0.5);
              crack = max(1.0 - smoothstep(0.015, 0.03 + px * 0.5, edge), (1.0 - smoothstep(0.0, 0.012 + px * 0.5, fis)) * step(0.0, h.y)) * (1.0 - smoothstep(0.02, 0.06, px));
            }
            h *= fadeFine;
            vec2 roll = vec2(hj.x < 0.5 ? smoothstep(0.25, 0.0, cf.x) - smoothstep(0.25, 0.0, 1.0 - cf.x) : 0.0, smoothstep(0.25, 0.0, cf.y) - smoothstep(0.25, 0.0, 1.0 - cf.y));
            g += rock * (0.6 * h + 0.5 * roll * fadeFine);
            // Rock: the site's measured rock, each face its own shade, joints
            // dark. Lichen and weathering: pale and dark flecks of a few
            // centimetres to a few decimetres.
            float fleck = 0.0;
            if (px * 6.0 < 0.35) {
              float lf = vnoise(xz * 6.0 + 7.0);
              fleck = (smoothstep(0.6, 0.72, lf) * 0.12 - smoothstep(0.4, 0.28, lf) * 0.1) * (1.0 - smoothstep(0.1, 0.35, px * 6.0));
            }
            // Crusts of lichen and biofilm, dark and warm, over about half, the bare grain between lighter and greyer.
            // (Faded to their mean beyond pixels of about 30 cm, where they would alias into speckle.)
            float crust = mix(smoothstep(0.42, 0.6, vnoise(xz * 0.7 + 13.0) + 0.3 * broad), 0.45, smoothstep(0.15, 0.45, px * 0.7));
            vec3 stone = rockAlbedo * (0.85 + 0.3 * h.x) * (1.0 + 0.6 * broad) * (1.0 + fleck) * mix(vec3(1.2, 1.25, 1.35), vec3(0.72, 0.63, 0.52), crust);
            stone *= 1.0 - 0.45 * crack;
            // Outcrops are broken by soil, grass and lichen in their joints: the
            // slope's own tone keeps a share of every rock pixel.
            c = mix(c, stone, 0.8 * rock);
            grassTilt *= 1.0 - rock;
          }
        }
        tilt = -(g.x * sunDir.x + g.y * sunDir.z) * up + grassTilt;
        return c;
      }
      // The texture holds the signed distance to the nearest shadow edge
      // (128/255 on the edge, larger in sun; tools/bake/shadowfield.mjs).
      // Penumbrae here are centimetres wide, so the shadow is the edge
      // contour of the filtered field, anti-aliased over about a pixel.
      //
      // In an atlas, neighbouring pixels can fall in different charts, where
      // texture coordinates jump: screen derivatives of the field would then
      // be huge (a dashed dark line along every seam between charts, and a
      // coarse mip blending the charts). The filter width and mip level are
      // taken from world-space derivatives instead, which stay continuous;
      // the field rises 32/255 per texel (range 4), and the mip stays within
      // the charts' padding.
      #ifdef CROWNS
      // Terrain v2's forest (src/terrain2/index.js, attachCrowns): the
      // crowns' shadows (layer c) and the ground's heights on the clipmap's
      // finest level (1 m nodes, addressed modulo N), within reach of its
      // centre. A point is cast along the sun onto the ground under it and
      // the crowns' field read there: the share of its sun the crowns let
      // through, fading out towards the reach's end as the floor's does.
      // Faces whose sun is traced per vertex (the roads' paving and walls)
      // carry it in their irradiance with the sky's: there the sun is taken
      // as what the irradiance holds above the ground's own sky and bounce
      // (the clipmap's light image), up to the face's full sun, and that
      // share is shaded.
      uniform highp sampler2DArray crownMap, crownHeights, crownLight; // the clipmap's images: a layer a level, read at level 0
      uniform vec4 crownWin; // N, reach (m; 0: none), the clipmap's centre x, z
      uniform vec4 crownBox; // the detail box: x0, z0, x1, z1
      float groundAt(vec2 p) {
        int n = int(crownWin.x);
        vec2 f = floor(p), u = p - f;
        ivec2 i = ivec2(f);
        float a = texelFetch(crownHeights, ivec3(((i % n) + n) % n, 0), 0).r, b = texelFetch(crownHeights, ivec3((((i + ivec2(1, 0)) % n) + n) % n, 0), 0).r;
        float c = texelFetch(crownHeights, ivec3((((i + ivec2(0, 1)) % n) + n) % n, 0), 0).r, d = texelFetch(crownHeights, ivec3((((i + ivec2(1, 1)) % n) + n) % n, 0), 0).r;
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }
      vec2 crownAt; // where the last crownShade() read the field
      float crownShade() {
        vec2 p = vWorld.xz;
        crownAt = p;
        if (crownWin.y <= 0.0) return 1.0; // uniform: no early exit that depends on the pixel, for fwidth
        float g = groundAt(p);
        vec2 q = p - (g == g ? max(0.0, vWorld.y - g) : 0.0) * sunDir.xz / max(0.1, sunDir.y);
        crownAt = q;
        // Beyond the window the modulo-addressed heights belong elsewhere: no crowns.
        float w = step(max(abs(p.x - crownWin.z), abs(p.y - crownWin.w)), crownWin.y + 16.0);
        w *= step(crownBox.x, q.x) * step(q.x, crownBox.z) * step(crownBox.y, q.y) * step(q.y, crownBox.w);
        w *= 1.0 - smoothstep(crownWin.y - 24.0, crownWin.y, max(abs(q.x - crownWin.z), abs(q.y - crownWin.w)));
        float c = mix(1.0, texture(crownMap, vec3((q + 0.5) / crownWin.x, 0.0)).r, w) - 128.0 / 255.0;
        float fw = max(fwidth(c), 1e-4);
        return smoothstep(-fw, fw, c);
      }
      #else
      float crownShade() { return 1.0; }
      #endif
      float sunVisibility(vec2 uv) {
        #ifdef SUN_UV
        float m = max(length(dFdx(vRel)), length(dFdy(vRel))) / sunTexel; // texels per pixel
        float c = textureLod(sunMap, uv, clamp(log2(m), 0.0, 1.5)).r - 128.0 / 255.0;
        float w = max(0.125 * m, 1e-4);
        #else
        float c = texture2D(sunMap, uv).r - 128.0 / 255.0;
        float w = max(fwidth(c), 1e-4);
        #endif
        return smoothstep(-w, w, c);
      }
      #if SURFACE == 5
      // Running water: white where it breaks (turb, 0..1), in streaks drawn out along the flow (dir): noise averaged
      // over a stretch of it, so that the streaks follow the river's bends without a frame of their own. Far off its mean.
      uniform float waterTime; // s; 0: the water stands still
      const float CARRY = 2.6; // s: how long the current carries the pattern before it is laid afresh
      /** The streaks and ripples at p: (streaks, 0 .. 1; ripples, about 0). */
      vec2 current(vec2 p, vec2 dir, float near, float fine, float close) {
        vec2 warp = 1.6 * vec2(vnoise(p * 0.23 + 3.0), vnoise(p * 0.23 + 19.0));
        float n = 0.0, m = 0.0;
        for (int i = -2; i <= 2; i++) {
          vec2 q = p + warp + dir * float(i) * 0.9;
          n += vnoise(q * 0.9);
          if (fine > 0.0) m += vnoise((p + dir * float(i) * 0.28) * 4.1 + warp);
        }
        n = n / 5.0 + (m / 5.0 - 0.5) * 0.45 * fine;
        // Ripples stand across the current; what they mirror of the sky changes with their tilt (mean 1).
        // Two trains cross at an angle, over patches of smoother and rougher water.
        // (In the scene's axes: turned with the current, whose direction bends, coordinates kilometres long would shear into stripes.)
        vec2 a = p + warp * 1.4;
        vec2 u = mat2(0.88, 0.47, -0.47, 0.88) * a, v = mat2(0.82, -0.57, 0.57, 0.82) * a;
        float rough = smoothstep(0.3, 0.7, vnoise(p * 0.17 + 31.0));
        float r = near * (0.5 + 0.6 * rough) * (vnoise(u * vec2(0.8, 0.5)) + vnoise(v * vec2(1.3, 0.8) + 5.0) - 1.0);
        if (close > 0.0) r += close * (0.4 + 0.9 * rough) * (vnoise(u * vec2(3.1, 2.1) + 7.0) + vnoise(v * vec2(4.7, 3.1) + 3.0) - 1.0);
        return vec2(n, r);
      }
      // turb < 0: standing water, without foam or current.
      vec3 river(vec3 body, vec2 p, vec2 dir, float turb, out float foam, out float ripple) {
        bool still = turb < 0.0;
        turb = max(turb, 0.0);
        float px = length(fwidth(p)), near = 1.0 - smoothstep(0.25, 0.9, px), fine = 1.0 - smoothstep(0.06, 0.25, px), close = 1.0 - smoothstep(0.03, 0.14, px);
        float n = 0.5;
        ripple = 1.0;
        if (near > 0.0) {
          // The current carries the pattern along: two of them, half a turn apart, each laid afresh while the other is seen.
          vec2 f = fract(waterTime / CARRY + vec2(0.0, 0.5)), k = floor(waterTime / CARRY + vec2(0.0, 0.5)), run = dir * (still ? 0.12 : 0.9 + 1.9 * turb) * CARRY;
          float w = abs(1.0 - 2.0 * f.x); // of the second
          vec2 s = vec2(0.0);
          if (w < 0.999) s += (current(p - run * (f.x - 0.5) + mod(k.x, 7.0) * vec2(5.3, 9.1), dir, near, fine, close) - vec2(0.5, 0.0)) * (1.0 - w);
          if (w > 0.001) s += (current(p - run * (f.y - 0.5) + mod(k.y, 7.0) * vec2(5.3, 9.1) + vec2(23.7, 14.9), dir, near, fine, close) - vec2(0.5, 0.0)) * w;
          s /= sqrt(w * w + (1.0 - w) * (1.0 - w)); // (two noises laid over one another are flatter than one)
          n += s.x; ripple += s.y;
        }
        float mean = turb * turb * 0.45, edge = mix(0.67, 0.44, turb);
        foam = mix(mean, smoothstep(edge, edge + 0.16, n) * min(1.0, 0.35 + turb) * clamp(0.3 + 0.55 * ripple, 0.35, 1.0), near); // (thinner in the troughs of the ripples)
        if (still) foam = 0.0;
        return mix(body * (0.65 + 0.7 * mix(0.5, n, near)), vec3(0.52, 0.55, 0.55), foam);
      }
      #endif
      #if SURFACE == 7
      // Trees, shrubs and cacti (tools/bake/vegetation/trees.mjs; the maps ./leaves.js).
      vec3 dried(vec3 c, float dry) { return c * mix(vec3(1.0), vec3(1.55, 1.2, 0.66), min(1.0, 2.0 * dry)); }
      vec3 foliage(vec3 albedo) {
        int kind = int(vFrame.w * 3.0 + 0.5);
        float dist = length(vRel);
        vec3 p = vRel + (cameraPosition - floor(vWorld / 14.4) * 14.4 - vec3(siteFrame.x, 0.0, siteFrame.y)); // (14.4 m: whole tiles of the crown's picture)
        // Read ahead of every branch: the derivatives need uniform control flow.
        vec2 uv = clamp(vFrame.xy, 0.002, 0.998), dx = dFdx(vFrame.xy), dy = dFdy(vFrame.xy);
        vec3 gx = dFdx(vRel), gy = dFdy(vRel);
        float px = max(length(gx), length(gy));
        if (kind == 3) {
          float layer = floor(vFrame.z * ${LEAF_LAYERS}.0);
          vec4 t = textureGrad(leafMap, vec3(uv, layer), dx, dy);
          // Smaller pictures cover less: their edge is taken lower. Towards the end of their reach the sprays thin out.
          float lod = 0.5 * log2(max(max(dot(dx, dx), dot(dy, dy)) * ${(LEAF_N * LEAF_N).toFixed(1)}, 1.0));
          float cut = mix(mix(0.5, 0.2, clamp(lod / 4.0, 0.0, 1.0)), 1.0, smoothstep(${(VEGETATION.leaf.seen.value * 0.6).toFixed(1)}, ${VEGETATION.leaf.seen.value.toFixed(1)}, dist));
          if (t.a <= cut) discard;
          vec3 c = albedo * 2.0 * t.r * (0.62 + 0.5 * t.b);
          if (layer > 5.5) return c;
          return t.g > 0.8 ? vec3(0.2, 0.062, 0.05) * 2.0 * t.r : dried(c, t.g);
        }
        vec3 n = normalize(vFrame.xyz * 2.0 - 1.0), a = abs(n);
        vec2 q = a.y > a.x && a.y > a.z ? p.xz : a.x > a.z ? p.zy : p.xy, qx = a.y > a.x && a.y > a.z ? gx.xz : a.x > a.z ? gx.zy : gx.xy, qy = a.y > a.x && a.y > a.z ? gy.xz : a.x > a.z ? gy.zy : gy.xy;
        if (kind == 1) {
          const float K = ${(1 / CROWN_TILE).toFixed(5)};
          vec4 t = textureGrad(leafMap, vec3(q * K, ${CROWN_LAYER}.0), qx * K, qy * K);
          // The clump's edge, seen side on, is cut out where its leaves lie deepest.
          float facing = abs(dot(n, vRel / dist)), near = 1.0 - smoothstep(0.03, 0.12, px);
          if (near > 0.0 && t.b < near * (0.42 + 0.55 * smoothstep(0.75, 0.15, facing))) discard;
          // Within the sprays it stands in their shade.
          return dried(albedo * 2.0 * t.r * mix(1.0, 0.62, 1.0 - smoothstep(${(VEGETATION.leaf.seen.value * 0.6).toFixed(1)}, ${VEGETATION.leaf.seen.value.toFixed(1)}, dist)), t.g);
        }
        if (kind == 2) {
          // The skin: waxy, scarred, paler on the ribs' crests, where the cushions sit.
          float fine = 1.0 - smoothstep(0.003, 0.015, px), y = vFrame.y * 8.0, m = vnoise(vec2(vFrame.x * 2.0 + p.x * 3.0, y * 7.0));
          vec3 c = albedo * mix(1.0, 0.82 + 0.36 * m, 1.0 - smoothstep(0.05, 0.2, px));
          vec2 d = vec2((1.0 - vFrame.x) * 0.07, (fract(y / 0.029) - 0.5) * 0.029);
          return mix(c, vec3(0.2, 0.17, 0.12), 0.8 * fine * (1.0 - smoothstep(0.004, 0.008, length(d))));
        }
        // Bark: long ridges up the stem, cracked across, lichen in patches.
        float fine = 1.0 - smoothstep(0.004, 0.02, px), mid = 1.0 - smoothstep(0.02, 0.09, px);
        vec2 s = q * vec2(34.0, 5.0);
        s.x += 1.6 * vnoise(q * vec2(6.0, 4.0));
        float ridge = abs(2.0 * vnoise(s) - 1.0), crack = vnoise(q * vec2(20.0, 31.0) + 7.0);
        float k = 1.0 + mid * (0.75 * (ridge - 0.42)) - fine * 0.35 * smoothstep(0.62, 0.8, crack) * (1.0 - ridge);
        vec3 c = albedo * max(0.25, k);
        return mix(c, vec3(0.16, 0.17, 0.13), 0.55 * mid * smoothstep(0.62, 0.78, vnoise(q * 3.1 + 11.0)) * smoothstep(0.35, 0.6, vnoise(q * 23.0)));
      }
      #endif
      void main() {
        int w = textureSize(featureColors, 0).x;
        vec4 entry = texelFetch(featureColors, ivec2(vFeature % w, vFeature / w), 0);
        vec3 albedo = vAlbedo;
        int pattern = int(entry.a * 255.0 + 0.5);
        if (pattern == 1) albedo = paving(albedo, vWorldXZ, pavingSize);
        float tilt = 0.0; // added to n·S by relief finer than the mesh
        vec3 metalN = vec3(0.0);
        float skyMirror = 0.0; // of the sky's light, mirrored by water
        float landSkyShare = 1.0; // of the sky's light, left by the landscape's crowns and hollows
        #if SURFACE == 3
        // Ragged where one kind of ground meets another: tufts reach into the earth, soil lies up against the rock.
        bool mixed = fwidth(vKind.x) + fwidth(vKind.y) > 0.0 || (vKind.x > 0.0 && vKind.x < 1.0) || (vKind.y > 0.0 && vKind.y < 1.0);
        float ragged = mixed ? 0.7 * (0.6 * vnoise(vWorldXZ * 5.0 + 31.0) + 0.4 * vnoise(vWorldXZ * 17.0 + 7.0) - 0.5) : 0.0;
        if (vKind.y + ragged > 0.5) {
          // Rock on the ground: the outcrop pattern projected three ways
          // (face normal from the derivatives of camera-relative positions).
          vec3 nr = normalize(cross(dFdx(vRel), dFdy(vRel)));
          albedo = outcropTri(albedo, vWorld - vec3(0.0, 2850.0, 0.0), nr, 0, tilt);
        } else if (pattern != 1) {
          // On steep ground (banks) the earth is drawn on the vertical
          // planes too, so it does not smear down the fall line.
          vec3 nr = normalize(cross(dFdx(vRel), dFdy(vRel)));
          float stony = 1.0 - smoothstep(0.38, 0.62, vKind.x / max(0.01, 1.0 - vKind.y) + ragged);
          vec3 P = vWorld - vec3(0.0, 2850.0, 0.0);
          if (pattern == 16) {
            // The field's stored albedo is its mean, straw and earth: the earth a little darker, the straw over it.
            float p1 = length(fwidth(P.xz)), k = 1.0 - smoothstep(0.02, 0.06, p1), t1, t2, t3, cover;
            albedo = stonyEarth(albedo * mix(1.0, 0.86, k), vWorldXZ, p1, 1.0, tilt);
            if (k > 0.0) {
              float dense = 0.15 + 0.85 * smoothstep(0.25, 0.75, vnoise(vWorldXZ * 1.4 + 5.0));
              float s1 = straws(vWorldXZ, 0.31, dense, p1, t1), s2 = straws(mat2(0.8, -0.6, 0.6, 0.8) * vWorldXZ + 3.7, 0.23, dense, p1, t2), s3 = straws(mat2(0.6, 0.8, -0.8, 0.6) * vWorldXZ + 9.1, 0.14, dense, p1, t3);
              cover = max(s1, max(s2, s3)) * k;
              albedo = mix(albedo, vec3(0.225, 0.178, 0.1) * (s1 > 0.5 ? t1 : s2 > 0.5 ? t2 : t3), cover);
              tilt = mix(tilt, 0.1, cover);
            }
          } else {
          float pxz = length(fwidth(P.xz)), pzy = length(fwidth(P.zy)), pxy = length(fwidth(P.xy));
          if (abs(nr.y) > 0.8) albedo = earth(albedo, vWorldXZ, pxz, stony, tilt);
          else {
            // A projection of under 2 % is left out, blending out below 4 %.
            vec3 w = pow(abs(nr), vec3(4.0));
            w /= w.x + w.y + w.z;
            w *= smoothstep(0.02, 0.04, w);
            w /= w.x + w.y + w.z;
            float t1 = 0.0, t2 = 0.0, t3 = 0.0;
            vec3 c = vec3(0.0);
            if (w.y > 0.0) c += w.y * earth(albedo, P.xz, pxz, stony, t1);
            if (w.x > 0.0) c += w.x * earth(albedo, vec2(P.z, P.y) + 17.0, pzy, stony, t2);
            if (w.z > 0.0) c += w.z * earth(albedo, vec2(P.x, P.y) + 41.0, pxy, stony, t3);
            albedo = c;
            tilt = w.y * t1 + (w.x * t2 + w.z * t3) * 0.5;
          }
          }
          #ifdef GROUND
          // A hillside a patch of ground runs up (a town's foot, the ground between terraces): the near ground's relief, as round the patch.
          float pl = landPixel(vRel), far = smoothstep(0.3, 0.6, pl) * smoothstep(0.985, 0.93, nr.y) * (pattern == 0 ? 1.0 : 0.0), skyL;
          if (far > 0.0) {
            float woody = groundBox.w * max(0.0, texture2D(groundCover, groundUv(vWorldXZ + landWarp(vWorldXZ) * groundBox.z)).r * 2.0 - 1.0);
            vec3 c = vAlbedo;
            float ns = max(vIrradiance.a, 0.0), lit = landscape(c, vWorldXZ, vWorld.y, nr, ns, pl, woody, 0.0, 0.6, skyL);
            albedo = mix(albedo, c, far);
            tilt = mix(tilt, lit - ns, far);
            landSkyShare = mix(1.0, skyL, far);
          }
          #endif
        }
        #elif SURFACE == 4
        soilY = vWorld.y - 2850.0; soilYOn = 1.0;
        #ifdef GROUND
        {
          // The forest's crowns and the rock's faces over the soil, from where a crown spans a few pixels; each
          // worked out only where some of it shows.
          float pl = landPixel(vRel), far = smoothstep(0.06, 0.2, pl);
          if (far > 0.0) {
            float woody = groundBox.w * max(0.0, texture2D(groundCover, groundUv(vWorldXZ + landWarp(vWorldXZ) * groundBox.z)).r * 2.0 - 1.0);
            far *= max(smoothstep(0.4, 0.7, woody), smoothstep(0.3, 0.6, pl));
            vec3 nl = normalize(cross(dFdx(vRel), dFdy(vRel))), c = vAlbedo;
            if (far < 1.0) albedo = soil(albedo, vWorldXZ, vCover, tilt);
            if (far > 0.0) {
              float ns = max(vIrradiance.a, 0.0), skyL;
              float lit = landscape(c, vWorldXZ, vWorld.y, nl, ns, pl, woody, vCover.w, 0.6, skyL);
              albedo = mix(albedo, c, far);
              tilt = mix(tilt, lit - ns, far);
              landSkyShare = mix(1.0, skyL, far);
            }
          } else albedo = soil(albedo, vWorldXZ, vCover, tilt);
        }
        #else
        albedo = soil(albedo, vWorldXZ, vCover, tilt);
        #endif
        #elif SURFACE == 6
        #ifdef GROUND
        {
          vec2 at = groundUv(vWorldXZ + landWarp(vWorldXZ) * groundBox.z);
          albedo = texture2D(groundAlbedo, at).rgb;
          float k = texture2D(groundCover, at).r * 2.0 - 1.0; // -1 rock .. 0 open .. 1 forest
          vec3 n = normalize(vNormal), own = albedo;
          // Near by the ground is that of the sites' (soil: grass, tussocks, stony earth), the crowns staying until one fills the picture.
          float pl = landPixel(vRel), far = smoothstep(0.06, 0.2, pl) * max(smoothstep(0.4, 0.7, k), smoothstep(0.3, 0.6, pl));
          if (far > 0.0) tilt = landscape(albedo, vWorldXZ, vWorld.y, n, vIrradiance.a, pl, max(0.0, k), max(0.0, -k), 1.0, landSkyShare) - vIrradiance.a;
          if (far < 1.0) {
            float bend;
            soilY = vWorld.y - 2850.0; soilYOn = 1.0;
            vec3 c = soil(own, vWorldXZ, vec4(n.y, 0.0, 0.5, max(0.0, -k)), bend);
            albedo = far > 0.0 ? mix(c, albedo, far) : c;
            tilt = mix(bend, tilt, far);
            landSkyShare = mix(1.0, landSkyShare, far);
          }
          if (k > 0.45) tilt += (vIrradiance.a + tilt) * (landSeen(vRel) - 1.0) * smoothstep(0.45, 0.72, k);
        }
        #endif
        #elif SURFACE == 7
        albedo = foliage(albedo);
        #elif SURFACE > 0
        #if SURFACE == 5
        if (pattern == 18) {
          float ripple;
          albedo = river(albedo, vWorldXZ, normalize(vFacing * 2.0 - 1.0), vWall.w > 1.0 ? -1.0 : vWall.z * 0.0038148, skyMirror, ripple);
          // The sky's light mirrored by the face of the water, more the lower the line of sight; ripples keep it from closing to a mirror.
          skyMirror = (1.0 - skyMirror) * max(0.1, ripple) * (0.02 + 0.45 * pow(1.0 - min(1.0, abs(vRel.y) / length(vRel)), 4.0));
        } else if (pattern == 20) {
          // Hammered sheet metal: its stored colour is its reflectance; the body's smooth normal, dented.
          vec3 nf = normalize(cross(dFdx(vRel), dFdy(vRel)));
          vec2 hm = vFacing * 2.0 - 1.0;
          metalN = normalize(vec3(hm.x, sign(nf.y) * sqrt(max(0.0, 1.0 - dot(hm, hm))), hm.y));
          if (dot(metalN, nf) < 0.3) metalN = nf;
          vec3 mt = abs(metalN.y) > 0.7 ? vec3(1.0, 0.0, 0.0) : normalize(vec3(-metalN.z, 0.0, metalN.x)), mb = cross(metalN, mt);
          vec3 P = vWorld - vec3(0.0, 2850.0, 0.0);
          vec2 q = vec2(dot(P, mt), dot(P, mb));
          float px = length(fwidth(q));
          vec2 dent = 0.16 * noiseGrad(q * 0.9 + 3.0) * (1.0 - smoothstep(0.25, 0.6, px));
          if (px < 0.05) dent += 0.10 * noiseGrad(q * 14.0) * (1.0 - smoothstep(0.015, 0.05, px));
          metalN = normalize(metalN - mt * dent.x - mb * dent.y);
        } else
        #endif
        if (pattern != 1) {
          // The face's normal from the screen derivatives (faces are flat),
          // taken on camera-relative positions: at 2,850 m the absolute ones
          // carry too few bits and the normal would jitter per pixel.
          vec3 n = normalize(cross(dFdx(vRel), dFdy(vRel)));
          vec2 h = length(n.xz) > 1e-3 ? normalize(n.xz) : vec2(1.0, 0.0);
          #if SURFACE == 1 || SURFACE == 5
          // The baked direction where there is one: the face's own normal is
          // too noisy for a pattern frame (bake.mjs, facingOf).
          // Masonry walls carry their own coordinates there.
          vec2 hf = vFacing * 2.0 - 1.0;
          bool wall = pattern == 6 || pattern == 10 || pattern == 11;
          bool rows = pattern == 21;
          bool rocky = pattern == 9 || pattern == 14 || pattern == 17 || pattern == 19; // the whole normal is stored there, as the body's own curve turns
          if (!wall && !rows && !rocky && pattern != 13 && dot(hf, hf) > 0.25) h = normalize(hf);
          #endif
          // Pattern coordinates about a nearby origin, for the same reason.
          vec3 P = vWorld - vec3(0.0, 2850.0, 0.0);
          vec2 q = vec2(dot(P.xz, vec2(-h.y, h.x)), P.y); // along the face, and up
          #if SURFACE == 1 || SURFACE == 5
          // Level faces (wall heads, sills) take plan coordinates: their
          // horizontal direction is noise, and the pattern would break
          // into blocks.
          bool level = abs(n.y) > 0.7;
          vec3 T = level ? vec3(1.0, 0.0, 0.0) : vec3(-h.y, 0.0, h.x);
          vec3 B = level ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
          if (level) q = P.xz;
          else if (wall || rows) q = vWall.xy;
          float stoneLayer = pattern == 6 ? 0.0 : pattern == 10 ? 1.0 : 2.0;
          if (pattern == 10 && !level && vWall.y < vFit) stoneLayer = 2.0;
          #if SURFACE == 5
          albedo = rows ? (level ? dressed(albedo, q, T, B, tilt) : coursed(albedo, q, T, B, tilt)) : pattern == 2 ? ashlar(albedo, q, T, B, tilt) : pattern == 3 ? fieldstone(albedo, q, T, B, tilt) : pattern == 5 ? rubble(albedo, q, T, B, tilt) : wall ? masonry(albedo, q, T, B, stoneLayer, tilt) : rocky ? outcropTri(albedo, P, vec3(hf.x, sqrt(max(0.0, 1.0 - dot(hf, hf))) * (n.y < 0.0 ? -1.0 : 1.0), hf.y), pattern == 9 ? 0 : pattern == 14 ? 1 : pattern == 19 ? 3 : 2, tilt) : pattern == 12 ? dressed(albedo, q, T, B, tilt) : pattern == 13 ? stairSteps(albedo, vWall.x, vNose, vWall.z - 1.0, level, T, B, tilt) : pattern == 8 || pattern == 15 ? road(albedo, vec2(vWall.x, vNose), vWall.z, pattern == 8, tilt) : pecked(albedo, q, T, B, tilt);
          if (wall && !level && stoneLayer < 1.5) albedo = quoins(albedo, vAlbedo, q, min(vWall.z, vWall.w), vWall.z < vWall.w ? 0.0 : 1.0, T, B, tilt);
          #else
          albedo = rows ? (level ? dressed(albedo, q, T, B, tilt) : coursed(albedo, q, T, B, tilt)) : pattern == 2 ? ashlar(albedo, q, T, B, tilt) : pattern == 3 ? fieldstone(albedo, q, T, B, tilt) : pattern == 4 ? pecked(albedo, q, T, B, tilt) : pattern == 5 ? rubble(albedo, q, T, B, tilt) : wall ? masonry(albedo, q, T, B, stoneLayer, tilt) : pattern == 12 ? dressed(albedo, q, T, B, tilt) : plaster(albedo, q, T, B, tilt);
          if (wall && !level && stoneLayer < 1.5) albedo = quoins(albedo, vAlbedo, q, min(vWall.z, vWall.w), vWall.z < vWall.w ? 0.0 : 1.0, T, B, tilt);
          #endif
          #else
          // Thatch takes its pattern frame from the slope's unbent fall line,
          // so that mounds and bends in the surface do not break it per facet.
          // (Its steps undone, so that the axes are the same to the last bit
          // over a whole slope; and reckoned from the corner of a 16 m square:
          // kilometres from the origin 32 bits do not hold a straw's width.)
          vec2 fall = floor(vSlope.xy * 65535.0 + 0.5) / 65535.0 * 2.0 - 1.0;
          float fl = length(fall);
          vec2 g = fl > 1e-3 ? fall / fl : h;
          float sl = max(0.3, fl > 1e-3 ? fl : length(n.xz));
          vec2 along = vec2(-g.y, g.x), square = floor(vWorldXZ / 16.0) * 16.0;
          vec2 local = vRel.xz + (cameraPosition.xz - square);
          float flat_ = sqrt(max(0.0, 1.0 - sl * sl)), u = dot(local, along) + mod(dot(square, along), 307.2);
          vec3 T = vec3(along.x, 0.0, along.y), B = vec3(-g.x * flat_, sl, -g.y * flat_);
          float up = (P.y * sl - dot(local, g) * flat_) - mod(dot(square, g) * flat_, 307.2);
          // The slope's top (course > 0, ../../tools/bake/town/thatch.mjs) is
          // straw lying down the slope wherever its mounds tilt; elsewhere
          // (cut eave, verge, underside) the face's own normal decides.
          if (vSlope.w > 0.004 || n.y > 0.25) albedo = thatch(albedo, vec2(u, up), local + mod(square, 256.0), vSlope.z, vSlope.w * 64.0, T, B, tilt);
          else if (n.y < -0.25 && vSlope.w < 0.001) albedo = mat(albedo, vec2(u, P.y / sl));
          else albedo = stalkEnds(albedo, vec2(u, P.y), vSlope.z, T, vec3(0.0, 1.0, 0.0), tilt);
          #endif
        }
        #endif
        vec3 E = vIrradiance.rgb * irradianceScale * (1.0 + skyTilt) * landSkyShare;
        // (The vertices' light holds the sun's too: what is over its share is the sky's; in shade it is all the sky's.)
        vec3 mirrored = skyMirror > 0.0 ? skyMirror * max(E - sunRadiance * max(0.0, sunDir.y), min(E, 0.15 * sunRadiance)) : vec3(0.0);
        float crowns = crownShade();
        #ifdef CROWNS
        vec3 nr = normalize(cross(dFdx(vRel), dFdy(vRel))); // outside the branch: derivatives need uniform control flow
        #endif
        #if SURFACE == 6
        E += sunRadiance * max(0.0, vIrradiance.a + tilt); // its shadows are the vertices'
        #else
        if (vIrradiance.a > 0.0) E += sunRadiance * max(0.0, vIrradiance.a + tilt) * sunVisibility(vSunUv) * crowns;
        #if SURFACE == 2
        else {
          // (Its sun is traced per vertex: the straws' relief turns that share of the light.)
          const vec3 lum = vec3(0.2126, 0.7152, 0.0722);
          E *= 1.0 + clamp(1.5 * tilt, -0.7, 0.7) * smoothstep(0.12, 0.45, dot(E, lum) / dot(sunRadiance, lum));
        }
        #endif
        #if SURFACE == 5
        else {
          // Rock's sun is traced per vertex: its relief turns that share of the light too.
          const vec3 lum = vec3(0.2126, 0.7152, 0.0722);
          float lit = pattern == 9 || pattern == 14 || pattern == 17 || pattern == 19 ? smoothstep(0.15, 0.5, dot(E, lum) / dot(sunRadiance, lum)) : 0.0;
          E *= 1.0 + clamp(1.2 * tilt, -0.6, 0.5) * lit;
        }
        #endif
        #endif
        #ifdef CROWNS
        if (vIrradiance.a <= 0.0 && crowns < 1.0) {
          vec3 Es = sunRadiance * max(0.0, dot(nr, sunDir));
          vec3 lum = vec3(0.2126, 0.7152, 0.0722);
          vec3 ground = texture(crownLight, vec3((crownAt + 0.5) / crownWin.x, 0.0)).rgb * irradianceScale;
          float full = dot(Es, lum), sky = dot(ground, lum);
          float lit = full > 1e-4 ? clamp((dot(E, lum) - sky) / full, 0.0, 1.0) : 0.0;
          // The sun's share by colour as well: what is left has the hue of the ground's sky light. In shade there is none to take away.
          float hue = Es.r * ground.b - Es.b * ground.r;
          lit = min(lit, hue > 1e-6 ? clamp((E.r * ground.b - E.b * ground.r) / hue, 0.0, 1.0) : 0.0);
          E -= (1.0 - crowns) * lit * Es;
        }
        #endif
        #if SURFACE == 5
        if (pattern == 20) {
          // A broad gloss over a dull share: the sky and the lit ground from where the sheet looks, the sun drawn out to a wide patch.
          const vec3 lum = vec3(0.2126, 0.7152, 0.0722);
          vec3 r = reflect(normalize(vRel), metalN);
          float lit = vIrradiance.a > 0.0 ? sunVisibility(vSunUv) : smoothstep(0.12, 0.45, dot(E, lum) / dot(sunRadiance, lum));
          vec3 sky = vIrradiance.a > 0.0 ? vIrradiance.rgb * irradianceScale : min(E, 0.3 * sunRadiance);
          float s = max(0.0, dot(r, sunDir));
          // In a plated room what light there is has gone from wall to wall, and taken the metal's colour.
          sky *= mix(albedo / dot(albedo, lum), vec3(1.0), smoothstep(0.02, 0.12, dot(sky, lum) / dot(sunRadiance, lum)));
          // Light that bounces from dent to dent is coloured twice.
          mirrored = albedo * (sky * (0.9 + 0.5 * r.y) + sunRadiance * lit * 2.6 * pow(s, 14.0)) + albedo * albedo * sunRadiance * lit * 0.22 * pow(s, 2.0);
          albedo *= albedo * 0.3;
        }
        #endif
        vec3 radiance = haze(albedo * E + mirrored, vRel);
        vec3 color = tonemap(radiance, exposure, toe);
        // Evidence overlay: the feature's class colour, shaded by the scene's brightness.
        if (evidenceMix > 0.0) {
          vec3 evidence = entry.rgb;
          float l = dot(color, vec3(0.2126, 0.7152, 0.0722));
          color = mix(color, evidence * (0.3 + 1.2 * l), evidenceMix);
        }
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}
