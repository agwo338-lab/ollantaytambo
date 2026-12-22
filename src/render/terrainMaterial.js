// The material of terrain v2's clipmap rings (src/terrain2/). Each ring is
// a grid of RING quads, 2^L m apart, about the camera; its vertex shader
// reads the heights from its level's texture (and, near the ring's edge,
// from the next level's, morphing to that surface), and its fragment shader
// shades per pixel from the level's images: albedo, the soil pattern's cover
// and the normal, the baked sky and bounce light, and the sun's shadow as a
// distance field, each blended into the next level's where the geometry
// morphs. Fog, exposure, the tone curve, the evidence overlay and the
// lowering by the Earth's curvature are those of the baked parts
// (src/render/bakedMaterial.js), whose soil pattern this reuses: its GLSL
// helpers are taken from a soil material's fragment shader, so the two stay
// one pattern.
//
// The forest (with vegetation maps, src/terrain2/vegetation/): each vertex
// is raised into the canopy by the canopy height where the cover is closed,
// in step with distance: not at all within 120 m, where the trees are
// drawn standing on the ground; to 60 % of it at 600 m, under the crowns
// of the nearer trees; to 95 % at 2.4 km, beyond which no trees are drawn
// and the surface is the canopy's (the surface model, before its forest
// was lowered, is the canopy too). The raised ground drops the soil pattern
// and keeps its albedo, the canopy's as Sentinel-2 measured it, and the
// ground's own sun field (without the crowns). Where it is not raised the
// ground is the forest floor: near the camera (the finest two rings,
// within `crownReach` of it, over the detail box) its sun is the lesser of
// the ground's field and the crowns' (layer c, tools/bake/terrain2/
// crowns.mjs), their shadows fading out by the reach's end; elsewhere the
// mean of those shadows,
// the gap probability exp(−τ·cover / sin altitude) of a turbid medium with
// the canopy's optical depth τ the bake measured. Its sky and bounce are
// the images' times the same medium's diffuse transmittance, 2E₃(τ·cover),
// and it takes the light the canopy intercepts scattered once, half of it
// downwards (MP_VEGETATION.light.gap).
//
// Cost per pixel: 10 filtered texture reads (albedo, normal, cover, light,
// sun: 5 images × 2 levels; 5 where the ring does not morph), 3
// texel fetches (the feature code, its table entry, its colour), 1 more
// read inside the llaqta's box (its mask), and the soil pattern's noise
// (bakedMaterial.js, soil: 5 octaves of relief, 2 outcrop noises, the
// joint warp and the lichen: 9 value-noise evaluations of 4 hashes each,
// or one texture read each with ?noise=tex). Per vertex: 3 texel fetches
// (a triangle of its level's heights), 6 in the ring's morphing band.
import * as THREE from 'three';
import { createBakedMaterial } from './bakedMaterial.js';
import { LANDSCAPE_GLSL, landUniforms } from './landscape.js';
import { TONEMAP_GLSL } from './tonemap.js';
import { RING, MORPH } from '../shared/terrain2.js';

let helpers = null;
/** The soil pattern's GLSL (noise, hashes, soil()) and the noise texture, from a soil material. */
function soilHelpers() {
  if (helpers) return helpers;
  const blank = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  const ref = createBakedMaterial({ exposure: 1, irradianceScale: 1 }, { color: [0, 0, 0], range: 1 }, null, blank, 0.2, 'soil');
  const fs = ref.fragmentShader;
  const start = fs.indexOf('#ifdef NOISE_HASH'), end = fs.lastIndexOf('void main()');
  if (start < 0 || end < start) throw new Error('terrainMaterial: the soil pattern was not found in bakedMaterial.js');
  helpers = { glsl: fs.slice(start, end), defines: { ...ref.defines }, noise: ref.uniforms.noiseMap.value };
  ref.dispose();
  return helpers;
}

/**
 * @param lighting the moment's lighting ({ exposure, toe, irradianceScale, sunRadiance }) and sun direction
 * @param fog { color, range }
 * @param featureColors the scene's feature table texture (bakedMaterial.js, featureColorTexture)
 * @param codes texture: feature table index per material code (RG8, index = r + 256 g)
 * @param holes { texture, x0, z0, cell, width, height }: where the llaqta's own ground lies
 * @param bounds the tile's bounds (site coordinates)
 * @param frame the site's frame in the drawn one ({ x, z, scaleX })
 * @param curvature m of drop per m² of horizontal distance
 * @param N the level textures' size (nodes)
 */
// Distances (m) at which the ground reaches 0, CANOPY_RAISE[1] and CANOPY_RAISE[3] of the canopy height.
const CANOPY_RAISE = [120, 0.6, 600, 0.95, 2400];
const HEIGHT_STEP = 0.5; // the vegetation layer's height unit (src/shared/terrain2/forest.js)

/** The diffuse transmittance of a turbid medium of vertical optical depth t: 2∫ μ exp(−t/μ) dμ over (0, 1] (2E₃(t)). */
export function diffuseTransmittance(t) {
  let s = 0;
  const n = 256;
  for (let i = 0; i < n; i++) { const m = (i + 0.5) / n; s += m * Math.exp(-t / m); }
  return (2 * s) / n;
}
const FLOOR_N = 17; // the floor's diffuse transmittance, tabulated over cover 0–1

export function createTerrainMaterial({ lighting, sunDirection, rock, fog, featureColors, codes, holes, bounds, frame, curvature, N, vegetation = null, crowns = null, detail = null }) {
  const H = soilHelpers();
  const tau = vegetation ? crowns?.tau ?? 1 : 0;
  const dummy = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  dummy.needsUpdate = true;
  return new THREE.ShaderMaterial({
    defines: { ...H.defines, SURFACE: 4, RING_N: RING, MORPH_W: MORPH.toFixed(1) },
    uniforms: {
      exposure: { value: lighting.exposure },
      toe: { value: lighting.toe ?? 0.03 },
      irradianceScale: { value: lighting.irradianceScale },
      sunRadiance: { value: new THREE.Vector3(...(lighting.sunRadiance ?? [0, 0, 0])) },
      sunDir: { value: new THREE.Vector3(...sunDirection) },
      rockAlbedo: { value: new THREE.Vector3(...(rock ?? [0.13, 0.11, 0.09])) },
      fogColor: { value: new THREE.Color().setRGB(...fog.color) },
      fogDensity: { value: 3.912 / fog.range },
      evidenceMix: { value: 0 },
      ...landUniforms,
      litter: { value: new THREE.Vector3(...(vegetation?.trees.litter ?? [0.06, 0.05, 0.03])) }, // the forest floor's reflectance
      pavingSize: { value: 0.2 },
      featureColors: { value: featureColors },
      codeTable: { value: codes },
      noiseMap: { value: H.noise },
      sunMap: { value: dummy }, // the soil helpers' own sun lookup is not used here
      sunTexel: { value: 1 },
      holeMask: { value: holes.texture }, holeNear: { value: holes.near },
      holeBox: { value: new THREE.Vector4(holes.x0, holes.z0, 1 / (holes.cell * holes.width), 1 / (holes.cell * holes.height)) },
      bounds: { value: new THREE.Vector4(bounds.x0, bounds.z0, bounds.x1, bounds.z1) },
      siteFrame: { value: new THREE.Vector4(frame.x, frame.z, frame.scaleX, 0) },
      curvature: { value: curvature },
      // Per ring (set by src/terrain2/index.js):
      spacing: { value: 1 }, // m between this ring's vertices
      shadeSpacing: { value: 1 }, // m between the nodes of the images it is shaded from (half its spacing, but on the finest ring)
      debugRings: { value: typeof location !== 'undefined' && new URLSearchParams(location.search).has('t2rings') ? 1 : 0 },
      centre: { value: new THREE.Vector2() }, // this ring's centre, in its nodes
      eye: { value: new THREE.Vector2() }, // the clipmap's centre, site m
      morphs: { value: 1 }, // 0 for the outermost ring
      texN: { value: N },
      // The images, array textures with a layer a level: heights, albedo and code, normal, light, sun, soil cover,
      // forest (cover, height); and the layers this ring reads: the images' finer level, its own, the next coarser.
      imH: { value: null }, imA: { value: null }, imN: { value: null }, imL: { value: null }, imS: { value: null }, imW: { value: null }, imV: { value: null },
      layers: { value: new THREE.Vector3() },
      vegetationOn: { value: vegetation ? 1 : 0 },
      canopyRaise: { value: new THREE.Vector4(CANOPY_RAISE[0], CANOPY_RAISE[2], CANOPY_RAISE[4], CANOPY_RAISE[1]) },
      canopyFull: { value: CANOPY_RAISE[3] },
      hotspot: { value: vegetation?.light.hotspot ?? 0 },
      // The forest floor: the canopy's optical depth at full cover, its diffuse
      // transmittance by cover, the leaves' single-scattering albedo; where the
      // sun field holds the crowns (the box; set per frame and per ring by
      // src/terrain2/index.js).
      floorTau: { value: tau },
      floorSky: { value: Array.from({ length: FLOOR_N }, (_, i) => diffuseTransmittance((tau * i) / (FLOOR_N - 1))) },
      leafScatter: { value: vegetation ? (vegetation.trees.leaf.reduce((a, b) => a + b, 0) / 3) * 2 : 0 },
      crownBox: { value: new THREE.Vector4(...(crowns && detail ? [detail.x0, detail.z0, detail.x1, detail.z1] : [0, 0, 0, 0])) },
      crownReach: { value: 0 }, // m (Chebyshev) about the clipmap's centre; 0 where layer c is not read
      imC: { value: null }, // the crowns' shadows on the ring's finer images (level 0)
    },
    vertexShader: /* glsl */ `
      uniform float spacing, morphs, curvature, vegetationOn, canopyFull;
      uniform vec2 centre, eye;
      uniform vec4 bounds, siteFrame, canopyRaise, holeBox;
      uniform int texN;
      uniform highp sampler2DArray imH;
      uniform mediump sampler2DArray imV;
      uniform sampler2D holeNear;
      uniform vec3 layers;
      varying vec2 vLocal;
      varying float vMorph;
      varying vec2 vCanopy; // cover, share of the canopy height raised
      varying vec3 vRel;
      varying float vDepth;
      float node(int layer, ivec2 p) {
        return texelFetch(imH, ivec3(((p % texN) + texN) % texN, layer), 0).r;
      }
      // Height at p (in the level's nodes) on its triangles, split along
      // each cell's anti-diagonal (as src/shared/terrain2.js, triangleHeight).
      float surface(int t, vec2 p) {
        vec2 c = floor(p), f = p - c;
        ivec2 i = ivec2(c);
        if (f.x + f.y <= 1.0) {
          float a = node(t, i), b = node(t, i + ivec2(1, 0)), d = node(t, i + ivec2(0, 1));
          return a + f.x * (b - a) + f.y * (d - a);
        }
        float e = node(t, i + ivec2(1, 1)), b = node(t, i + ivec2(1, 0)), d = node(t, i + ivec2(0, 1));
        return e + (1.0 - f.x) * (d - e) + (1.0 - f.y) * (b - e);
      }
      void main() {
        vec2 n = centre - float(RING_N / 2) + position.xz; // position: the vertex's place in the ring, 0..RING_N
        vec2 xz = clamp(n * spacing, bounds.xy, bounds.zw);
        vec2 d = abs(xz - eye);
        float a = morphs * clamp((max(d.x, d.y) / spacing - (float(RING_N / 2) - 1.0 - MORPH_W)) / MORPH_W, 0.0, 1.0);
        float y = surface(int(layers.y), xz / spacing);
        if (a > 0.0) y = mix(y, surface(int(layers.z), xz / (2.0 * spacing)), a);
        vMorph = a;
        vLocal = xz;
        vec4 world = modelMatrix * vec4(xz.x, y, xz.y, 1.0);
        vCanopy = vec2(0.0);
        if (vegetationOn > 0.0) {
          // Cover and canopy height from this level's images, morphing as the heights do.
          float N = float(texN);
          vec4 g = textureLod(imV, vec3((xz / spacing + 0.5) / N, layers.y), 0.0);
          if (a > 0.0) g = mix(g, textureLod(imV, vec3((xz / (2.0 * spacing) + 0.5) / N, layers.z), 0.0), a);
          float d = distance(world.xyz, cameraPosition);
          float f = d < canopyRaise.y ? canopyRaise.w * smoothstep(canopyRaise.x, canopyRaise.y, d) : mix(canopyRaise.w, canopyFull, smoothstep(canopyRaise.y, canopyRaise.z, d));
          float raise = g.g * 255.0 * ${HEIGHT_STEP.toFixed(2)} * smoothstep(0.25, 0.75, g.r) * f;
          // Level with the llaqta's own ground where the two meet.
          vec2 hu = (xz - holeBox.xy) * holeBox.zw;
          if (hu.x > 0.0 && hu.y > 0.0 && hu.x < 1.0 && hu.y < 1.0) { float open = 1.0 - textureLod(holeNear, hu, 0.0).r; raise *= open; f *= open; }
          world.y += raise;
          vCanopy = vec2(g.r, raise > 0.0 ? f * smoothstep(0.25, 0.75, g.r) : 0.0);
        }
        vRel = world.xyz - cameraPosition;
        vec2 dc = world.xz - cameraPosition.xz;
        world.y -= dot(dc, dc) * curvature;
        vec4 mv = viewMatrix * world;
        vDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float exposure, toe, irradianceScale, fogDensity, evidenceMix, pavingSize, spacing, shadeSpacing, debugRings;
      uniform vec3 fogColor, sunRadiance, sunDir, rockAlbedo;
      uniform sampler2D sunMap, featureColors, noiseMap, codeTable, holeMask;
      // (16 textures at most in all: tools/review/limits.mjs.)
      uniform highp sampler2DArray imA, imN, imL, imS, imW, imV, imC;
      uniform vec3 layers;
      uniform float sunTexel;
      uniform float hotspot, floorTau, leafScatter, crownReach;
      uniform float floorSky[${FLOOR_N}];
      uniform vec4 crownBox;
      uniform vec2 eye;
      uniform vec3 litter;
      uniform float vegetationOn;
      varying vec2 vCanopy;
      uniform vec4 holeBox;
      uniform int texN;
      varying vec2 vLocal;
      varying float vMorph;
      varying vec3 vRel;
      varying float vDepth;
      ${TONEMAP_GLSL}
      ${H.glsl}
      ${LANDSCAPE_GLSL}
      void main() {
        // The llaqta's own ground patch lies here.
        vec2 hu = (vLocal - holeBox.xy) * holeBox.zw;
        if (hu.x >= 0.0 && hu.y >= 0.0 && hu.x < 1.0 && hu.y < 1.0 && texture2D(holeMask, hu).r > 0.5) discard;
        float N = float(texN);
        vec2 uf = (vLocal / shadeSpacing + 0.5) / N, uc = (vLocal / spacing + 0.5) / N;
        // Colours and cover come from 10 m land cover: their edges wander off its cells (landscape.js), more on the
        // coarser levels, not on the finest, which hold the roads.
        vec2 at0 = vLocal + landWarp(vLocal) * max(10.0, shadeSpacing) * smoothstep(1.5, 6.0, shadeSpacing);
        vec2 wf = (at0 / shadeSpacing + 0.5) / N, wc = (at0 / spacing + 0.5) / N;
        // A: sRGB albedo and code; Nm: the normal's x and z; L: sky and
        // bounce light; W: wetness, rock, hollow; S: the sun's distance field.
        vec4 A = texture(imA, vec3(wf, layers.x)), L = texture(imL, vec3(uf, layers.x)), W = texture(imW, vec3(wf, layers.x));
        float cover = vegetationOn > 0.0 ? texture(imV, vec3(wc, layers.y)).r : 0.0;
        vec2 Nm = texture(imN, vec3(uf, layers.x)).rg;
        float S = texture(imS, vec3(uf, layers.x)).r;
        if (vMorph > 0.0) {
          A = mix(A, texture(imA, vec3(wc, layers.y)), vMorph);
          if (vegetationOn > 0.0) cover = mix(cover, texture(imV, vec3((at0 / (2.0 * spacing) + 0.5) / N, layers.z)).r, vMorph);
          Nm = mix(Nm, texture(imN, vec3(uc, layers.y)).rg, vMorph);
          L = mix(L, texture(imL, vec3(uc, layers.y)), vMorph);
          W = mix(W, texture(imW, vec3(wc, layers.y)), vMorph);
          S = mix(S, texture(imS, vec3(uc, layers.y)).r, vMorph);
        }
        // The sun field: the ground's own for the canopy's surface; on the
        // floor near the camera the lesser of it and the crowns' (crownW:
        // their share, fading out towards the reach's end, where their mean
        // takes over).
        float Stop = S, Sfloor = S, crownW = 0.0;
        if (crownReach > 0.0) {
          float inCrowns = step(crownBox.x, vLocal.x) * step(vLocal.x, crownBox.z) * step(crownBox.y, vLocal.y) * step(vLocal.y, crownBox.w);
          float cheb = max(abs(vLocal.x - eye.x), abs(vLocal.y - eye.y));
          crownW = inCrowns * (1.0 - smoothstep(crownReach - 24.0, crownReach, cheb));
          Sfloor = min(S, mix(1.0, texture(imC, vec3(uf, 0.0)).r, crownW));
        }
        vec3 c = A.rgb;
        vec3 albedo = mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c));
        vec3 n = vec3(Nm.x, 0.0, Nm.y);
        n.y = sqrt(max(0.0, 1.0 - dot(n.xz, n.xz)));
        float tilt = 0.0;
        // Raised into the canopy: the canopy's albedo, no soil pattern, open
        // sky. On the floor under it: the sky and bounce the canopy lets
        // through (2E3(tau c)), the sun through the drawn crowns or, where
        // they are not drawn, their mean (exp(-tau c / sin altitude)), and
        // what the leaves scatter down.
        float canopy = smoothstep(0.0, 0.3, vCanopy.y);
        // The landscape's crowns, rock faces and rills (landscape.js): the raised canopy, and open ground from where
        // a metre is a few pixels, in place of the soil's finer pattern.
        // Each is worked out only where some of it shows (where one starts it has no weight yet, so nothing is seen of the
        // branch's undefined derivatives).
        float px = landPixel(vRel), land = max(canopy, smoothstep(0.06, 0.3, px)), ns = max(0.0, dot(n, sunDir)), skyL = 1.0;
        vec3 soiled = albedo, far = albedo;
        // Under trees litter covers the soil, wholly from half closed on.
        float litterW = smoothstep(0.1, 0.45, cover);
        if (land < 1.0 && litterW < 1.0) { soiled = soil(albedo, vLocal, vec4(n.y, W.r, W.b, W.g), tilt); tilt *= 1.0 - litterW; }
        float lit = ns;
        if (land > 0.0) lit = landscape(far, vLocal, vRel.y + cameraPosition.y, n, ns, px, cover * mix(0.0, 1.0, canopy), W.g, mix(0.35, 1.0, smoothstep(4.0, 32.0, shadeSpacing)), skyL);
        // The floor under trees: litter, moss and herbs, not the canopy's colour from above.
        if (litterW > 0.0 && land < 1.0) {
          vec4 lf = texture(landMap, vec3(vLocal * 0.41, 3.0)), pt = texture(landMap, vec3(vLocal * 0.021, 2.0));
          float herb = smoothstep(0.5, 0.75, pt.a + 0.35 * (lf.a - 0.5));
          vec3 floorA = litter * (0.7 + 0.6 * pt.b) * 2.0 * lf.r * mix(vec3(1.0), vec3(0.62, 1.25, 0.6), herb);
          soiled = mix(soiled, floorA, litterW);
        }
        albedo = mix(soiled, far, land);
        float fi = cover * float(${FLOOR_N - 1}), f0 = floor(fi);
        int i0 = int(f0), i1 = min(i0 + 1, ${FLOOR_N - 1});
        float Fd = mix(floorSky[i0], floorSky[i1], fi - f0);
        float gapSun = exp(-floorTau * cover / max(0.1, sunDir.y));
        vec3 sky = L.rgb * irradianceScale;
        // The shadow: the edge contour of the distance field (128/255 on the edge).
        float sF = Sfloor - 128.0 / 255.0, sT = Stop - 128.0 / 255.0;
        float visF = smoothstep(-1.0, 1.0, sF / max(fwidth(sF), 1e-4)), visT = smoothstep(-1.0, 1.0, sT / max(fwidth(sT), 1e-4));
        // On the canopy, the share of sunlit crown seen falls as the view turns towards the sun (relative to nadir).
        float seen = (1.0 - hotspot * (1.0 + dot(normalize(vRel), sunDir)) * 0.5) / (1.0 - hotspot * (1.0 - sunDir.y) * 0.5);
        float sunFloor = visF * mix(gapSun, 1.0, crownW), sunTop = visT * seen;
        vec3 floorE = sky * (Fd + (1.0 - Fd) * 0.5 * leafScatter) + sunRadiance * (sunDir.y * visT * (1.0 - gapSun) * 0.5 * leafScatter);
        vec3 E = mix(floorE, sky, canopy) * mix(1.0, skyL, land) + sunRadiance * mix(max(0.0, dot(n, sunDir) + tilt), lit, land) * mix(sunFloor, sunTop, canopy);
        vec3 radiance = mix(albedo * E, fogColor, 1.0 - exp(-fogDensity * length(vRel)));
        vec3 color = tonemap(radiance, exposure, toe);
        if (evidenceMix > 0.0) {
          // The feature at the nearest node of the finer level.
          ivec2 at = ivec2(floor(vLocal / shadeSpacing + 0.5));
          vec4 code = texelFetch(imA, ivec3(((at % texN) + texN) % texN, int(layers.x)), 0);
          vec4 ix = texelFetch(codeTable, ivec2(int(code.a * 255.0 + 0.5), 0), 0);
          int feature = int(ix.r * 255.0 + 0.5) + 256 * int(ix.g * 255.0 + 0.5);
          int w = textureSize(featureColors, 0).x;
          vec4 entry = texelFetch(featureColors, ivec2(feature % w, feature / w), 0);
          float l = dot(color, vec3(0.2126, 0.7152, 0.0722));
          color = mix(color, entry.rgb * (0.3 + 1.2 * l), evidenceMix);
        }
        // ?t2rings: each ring tinted by its level, the morph zone darker.
        if (debugRings > 0.0) {
          float k = log2(spacing);
          vec3 hue = 0.5 + 0.5 * cos(6.2832 * (k / 6.0 + vec3(0.0, 0.33, 0.67)));
          color = mix(color, hue * (1.0 - 0.5 * vMorph), 0.6);
        }
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}
