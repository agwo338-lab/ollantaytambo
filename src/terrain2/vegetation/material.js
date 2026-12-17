// The forest's materials (prototype; ./index.js): one per level of detail,
// drawn instanced, opaque, without blending. Each instance carries its
// place, turn, size, tint and rank, and the light at its foot as the worker
// read it from terrain v2's images (./worker.js): sky and bounce, and the
// sun's visibility from the ground's shadow field. A vertex is lit with
// - sky × the model's sky visibility (its own crown, ./tree.js) × the canopy
//   round it (exp(−k·cover·depth below the local canopy top));
// - sun × max(0, n·l) × the model's sun visibility for the sun's azimuth
//   relative to the tree × the instance's (the ground's shadow field) × the
//   neighbouring crowns' transmittance, which the worker found along the
//   sun's ray from two points of the crown's axis (interpolated between
//   them by height; below the lower, falling off as the canopy's along the
//   sun's slant path; for a tree without them, the canopy's from its top);
// and then fogged, exposed and tone-mapped as the ground is
// (src/render/terrainMaterial.js), and lowered by the Earth's curvature.
// Levels hand over within a band of distance by a screen-space dither that
// the two levels share (one draws where the other does not), and the far
// level thins out with distance by each tree's rank: no blending anywhere.
import * as THREE from 'three';
import { TONEMAP_GLSL } from '../../render/tonemap.js';
import { H0, W0, SUN_AZIMUTHS } from './tree.js';
import { CROWN_AXIS, crownEnvelope, LEAN_MAX } from '../../shared/terrain2/crown.js';

// The neighbouring crowns' transmittance at yRel m above the foot of a tree
// of height h (instance data i3: canopy height, cover, lean, packed shade).
const NEIGHBOURS = /* glsl */ `
  float neighbours(vec4 q, float h, float yRel) {
    if (q.w < 0.5) return exp(-canopyK.x * max(0.0, q.x - yRel) * q.y / max(0.1, sunDir.y));
    float v = q.w - 1.0, up = mod(v, 256.0) / 255.0, low = floor(v / 256.0) / 255.0;
    float y0 = crownAxis.x * h, y1 = crownAxis.y * h;
    if (yRel >= y0) return mix(low, up, clamp((yRel - y0) / max(0.1, y1 - y0), 0.0, 1.0));
    return low * exp(-canopyK.x * (y0 - yRel) * q.y / max(0.1, sunDir.y));
  }
`;

const COMMON = /* glsl */ `
  uniform float curvature, irradianceScale, tint, leanMax, thin, scatter;
  uniform vec3 sunDir, sunRadiance;
  uniform vec4 band; // inner and outer distance of this level, half-widths of the hand-over there
  uniform vec2 canopyK; // extinction below the canopy top: sun, sky (per m at full cover)
  uniform vec2 crownAxis; // the heights (shares of the tree's) of the points the neighbours' shade was found at
  ${NEIGHBOURS}
  attribute vec4 i0, i1, i2, i3;
  varying vec3 vRel;
  varying vec4 vFade; // inner, outer hand-over, thinning weight, the instance's seed
  // Per instance: x, y, z, turn | crown width, height, tint, rank | sky r, g, b, sun | canopy height, cover, lean, 0
  vec2 turnOf() { return vec2(cos(i0.w), sin(i0.w)); }
  vec3 toWorldDir(vec3 v, vec2 cs) { return vec3(cs.x * v.x + cs.y * v.z, v.y, -cs.y * v.x + cs.x * v.z); }
  vec3 toModelDir(vec3 v, vec2 cs) { return vec3(cs.x * v.x - cs.y * v.z, v.y, cs.y * v.x + cs.x * v.z); }
  // The level's share of this instance at its distance d (both levels of a hand-over compute the same).
  bool fadeOf(float d) {
    float tIn = band.x > 0.0 ? smoothstep(band.x - band.z, band.x + band.z, d) : 1.0;
    float tOut = band.y > 0.0 ? smoothstep(band.y - band.w, band.y + band.w, d) : 0.0;
    // Beyond \`thin\` m, (thin / d)² of the trees by rank, each fading out over 0.08 of rank
    // (a level that thins draws no understory, rank 1.1–2).
    float keep = thin > 0.0 ? min(1.08, (thin / d) * (thin / d)) : 3.0;
    vFade = vec4(tIn, tOut, clamp((keep - i1.w) / 0.08, 0.0, 1.0), i1.w);
    return tIn > 0.0 && tOut < 1.0 && vFade.z > 0.0;
  }
  vec3 albedoOf(vec3 a) {
    float t = i1.z * 2.0 - 1.0, h = fract(i1.z * 7.31) * 2.0 - 1.0;
    return a * (1.0 + tint * t) * vec3(1.0 + tint * 0.33 * h, 1.0, 1.0 - tint * 0.33 * h);
  }
  // Irradiance on a point of the tree yRel m above its foot with world normal n.
  // The light the leaves intercept is partly scattered on (\`scatter\`, their single-scattering albedo): diffusely, once.
  vec3 lightOf(vec3 n, float skyVis, float sunVis, float yRel) {
    float depth = max(0.0, i3.x - yRel) * i3.y;
    float skyT = skyVis * exp(-canopyK.y * depth), sunT = sunVis * neighbours(i3, i1.y, yRel);
    vec3 sky = i2.rgb * irradianceScale * (skyT + (1.0 - skyT) * scatter);
    float sun = max(0.0, dot(n, sunDir)) * sunT * i2.w + 0.5 * sunDir.y * (1.0 - sunT) * scatter * i2.w;
    return sky + sunRadiance * sun;
  }
  vec4 project(vec4 world) {
    vRel = world.xyz - cameraPosition;
    vec2 dc = world.xz - cameraPosition.xz;
    world.y -= dot(dc, dc) * curvature;
    return projectionMatrix * viewMatrix * world;
  }
`;

const FRAGMENT_COMMON = /* glsl */ `
  uniform float exposure, toe, fogDensity, evidenceMix;
  uniform vec3 fogColor;
  uniform sampler2D featureColors;
  uniform int feature;
  varying vec3 vRel;
  varying vec4 vFade;
  ${TONEMAP_GLSL}
  float dither(float k) {
    vec3 p = vec3(floor(gl_FragCoord.xy), floor(vFade.w * 4096.0) + k);
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.x + p.y) * p.z);
  }
  void handOver() {
    float h = dither(0.0);
    if (h >= vFade.x || h < vFade.y) discard;
    if (vFade.z < 1.0 && dither(17.0) >= vFade.z) discard;
  }
  vec4 shade(vec3 radiance) {
    radiance = mix(radiance, fogColor, 1.0 - exp(-fogDensity * length(vRel)));
    vec3 color = tonemap(radiance, exposure, toe);
    if (evidenceMix > 0.0) {
      int w = textureSize(featureColors, 0).x;
      vec4 entry = texelFetch(featureColors, ivec2(feature % w, feature / w), 0);
      float l = dot(color, vec3(0.2126, 0.7152, 0.0722));
      color = mix(color, entry.rgb * (0.3 + 1.2 * l), evidenceMix);
    }
    return vec4(color, 1.0);
  }
`;

function uniforms({ lighting, sunDirection, fog, curvature, featureColors, feature, params, band, thin = 0 }) {
  return {
    exposure: { value: lighting.exposure },
    toe: { value: lighting.toe ?? 0.03 },
    irradianceScale: { value: lighting.irradianceScale },
    sunRadiance: { value: new THREE.Vector3(...(lighting.sunRadiance ?? [0, 0, 0])) },
    sunDir: { value: new THREE.Vector3(...sunDirection) },
    fogColor: { value: new THREE.Color().setRGB(...fog.color) },
    fogDensity: { value: 3.912 / fog.range },
    evidenceMix: { value: 0 },
    featureColors: { value: featureColors },
    feature: { value: feature },
    curvature: { value: curvature },
    tint: { value: params.trees.tint },
    leanMax: { value: LEAN_MAX },
    crownAxis: { value: (() => { const e = crownEnvelope(); return new THREE.Vector2((e.cy - CROWN_AXIS * e.b) / H0, (e.cy + CROWN_AXIS * e.b) / H0); })() },
    canopyK: { value: new THREE.Vector2(...params.light.canopy) },
    band: { value: new THREE.Vector4(...band) },
    thin: { value: thin },
    scatter: { value: params.trees.leaf.reduce((a, b) => a + b, 0) / 3 * 2 },
  };
}

/** A mesh level (near or mid) of the tree. */
export function createTreeMaterial(opts) {
  return new THREE.ShaderMaterial({
    defines: { H0: H0.toFixed(1), W0: W0.toFixed(1), SUN_N: SUN_AZIMUTHS },
    uniforms: uniforms(opts),
    vertexShader: /* glsl */ `
      ${COMMON}
      attribute vec3 albedo;
      attribute float sky;
      attribute vec4 sun0, sun1;
      varying vec3 vAlbedo, vE;
      void main() {
        vec4 base = modelMatrix * vec4(i0.xyz, 1.0);
        if (!fadeOf(distance(base.xyz, cameraPosition))) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        vec2 cs = turnOf();
        float sxz = i1.x / W0, sy = i1.y / H0;
        vec3 p = vec3(position.x * sxz, position.y * sy, position.z * sxz);
        // Lean: the tree sheared towards its own +x by up to leanMax.
        p.x += i3.z * leanMax * p.y;
        vec3 n = normalize(vec3(normal.x / sxz, normal.y / sy, normal.z / sxz));
        vec3 nw = toWorldDir(n, cs);
        // The sun's azimuth about the tree, in the model's frame, between the baked azimuths.
        vec3 sm = toModelDir(sunDir, cs);
        float f = mod(atan(sm.x, -sm.z) / 6.2831853 * float(SUN_N) + float(SUN_N), float(SUN_N));
        int a = int(floor(f)) % SUN_N, b = (a + 1) % SUN_N;
        float s[8] = float[8](sun0.x, sun0.y, sun0.z, sun0.w, sun1.x, sun1.y, sun1.z, sun1.w);
        float sunVis = mix(s[a], s[b], fract(f));
        vE = lightOf(nw, sky, sunVis, p.y);
        vAlbedo = albedoOf(albedo);
        gl_Position = project(modelMatrix * vec4(i0.xyz + toWorldDir(p, cs), 1.0));
      }`,
    fragmentShader: /* glsl */ `
      ${FRAGMENT_COMMON}
      varying vec3 vAlbedo, vE;
      void main() {
        handOver();
        gl_FragColor = shade(vAlbedo * vE);
        #include <colorspace_fragment>
      }`,
  });
}

/**
 * The far level: a camera-facing card with the view of the near mesh
 * nearest the camera's direction about the tree, from the impostor atlas
 * (./impostor.js: albedo and coverage; model normal and sky visibility; sun
 * visibility for the sun ahead, right, behind and left of the view).
 */
export function createImpostorMaterial(opts, atlas) {
  const u = uniforms(opts);
  Object.assign(u, {
    atlasA: { value: atlas.A }, atlasN: { value: atlas.N }, atlasS: { value: atlas.S },
    atlasGrid: { value: new THREE.Vector4(atlas.azimuths, atlas.elevations.length, atlas.radius, atlas.centreY) },
    elevations: { value: new THREE.Vector3(...atlas.elevations.map((e) => Math.sin((e * Math.PI) / 180))) },
  });
  return new THREE.ShaderMaterial({
    defines: { H0: H0.toFixed(1), W0: W0.toFixed(1) },
    uniforms: u,
    vertexShader: /* glsl */ `
      ${COMMON}
      uniform vec4 atlasGrid; // azimuths, elevations, the model's bounding radius, its centre's height
      uniform vec3 elevations; // sines of the views' elevations
      varying vec2 vUv;
      varying float vSunAz, vYRel;
      varying vec2 vTurn;
      flat varying vec4 vI1, vI2, vI3;
      void main() {
        vec4 base = modelMatrix * vec4(i0.xyz, 1.0);
        if (!fadeOf(distance(base.xyz, cameraPosition))) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        vec2 cs = turnOf();
        float sxz = i1.x / W0, sy = i1.y / H0;
        vec3 centre = (modelMatrix * vec4(i0.xyz + vec3(0.0, atlasGrid.w * sy, 0.0), 1.0)).xyz;
        vec3 toCam = normalize(cameraPosition - centre);
        // The view nearest the camera's direction in the model's frame.
        vec3 m = toModelDir(toCam, cs);
        float az = atan(m.x, m.z) / 6.2831853 * atlasGrid.x;
        float ai = mod(floor(az + 0.5), atlasGrid.x);
        float e = m.y, ei = 0.0;
        if (abs(e - elevations.y) < abs(e - elevations.x)) ei = 1.0;
        if (abs(e - elevations.z) < abs(e - (ei > 0.5 ? elevations.y : elevations.x))) ei = 2.0;
        // A card facing the camera, as wide as the model's bounding sphere.
        vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), toCam));
        vec3 up = cross(toCam, right);
        float r = atlasGrid.z;
        float vs = mix(sy, sxz, abs(e));
        vec3 world = centre + right * position.x * r * sxz + up * position.y * r * vs;
        vUv = (vec2(ai, ei) + position.xy * 0.5 + 0.5) / vec2(atlasGrid.x, 4.0);
        vYRel = atlasGrid.w * sy + position.y * r * vs;
        // The sun's azimuth relative to the view's, in quarter turns.
        // (Azimuths as the model's sun azimuths: from -z towards +x; the view's camera at ai turns of 1/azimuths from +z.)
        vec3 sm = toModelDir(sunDir, cs);
        float aView = 3.14159265 - ai * 6.2831853 / atlasGrid.x;
        vSunAz = mod((atan(sm.x, -sm.z) - aView) / 1.5707963 + 8.0, 4.0);
        vTurn = cs;
        vI1 = i1; vI2 = i2; vI3 = i3;
        gl_Position = project(vec4(world, 1.0));
      }`,
    fragmentShader: /* glsl */ `
      ${FRAGMENT_COMMON}
      uniform sampler2D atlasA, atlasN, atlasS;
      uniform float irradianceScale, tint, scatter;
      uniform vec3 sunDir, sunRadiance;
      uniform vec2 canopyK, crownAxis;
      ${NEIGHBOURS}
      varying vec2 vUv, vTurn;
      varying float vSunAz, vYRel;
      flat varying vec4 vI1, vI2, vI3;
      void main() {
        vec4 A = texture2D(atlasA, vUv);
        if (A.a < 0.5) discard;
        handOver();
        vec4 N = texture2D(atlasN, vUv), S = texture2D(atlasS, vUv);
        vec3 nm = N.xyz * 2.0 - 1.0;
        nm = length(nm) > 0.2 ? nm : vec3(0.0, 1.0, 0.0); // (mipmaps average the crown's normals)
        vec3 n = normalize(vec3(vTurn.x * nm.x + vTurn.y * nm.z, nm.y, -vTurn.y * nm.x + vTurn.x * nm.z));
        float s[5] = float[5](S.r, S.g, S.b, S.a, S.r);
        int a = int(floor(vSunAz)) % 4;
        float sunVis = mix(s[a], s[a + 1], fract(vSunAz));
        float depth = max(0.0, vI3.x - vYRel) * vI3.y;
        float skyT = N.a * exp(-canopyK.y * depth), sunT = sunVis * neighbours(vI3, vI1.y, vYRel);
        vec3 sky = vI2.rgb * irradianceScale * (skyT + (1.0 - skyT) * scatter);
        float sun = max(0.0, dot(n, sunDir)) * sunT * vI2.w + 0.5 * sunDir.y * (1.0 - sunT) * scatter * vI2.w;
        float t = vI1.z * 2.0 - 1.0, h = fract(vI1.z * 7.31) * 2.0 - 1.0;
        // The atlas stores the square root of four times the albedo (./impostor.js).
        vec3 albedo = A.rgb * A.rgb * 0.25 * (1.0 + tint * t) * vec3(1.0 + tint * 0.33 * h, 1.0, 1.0 - tint * 0.33 * h);
        gl_FragColor = shade(albedo * (sky + sunRadiance * sun));
        #include <colorspace_fragment>
      }`,
  });
}
