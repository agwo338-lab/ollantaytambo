// The Temple of the Sun on Temple Hill (encyclopedia/temple-hill.md): the
// Wall of the Six Monoliths, the trench behind it, the platform with its two
// side walls of reused blocks, and the loose blocks lying round it, as the
// works stood idle in 1536 (src/shared/params/sites/ollantaytambo/temple.js). Placed from the
// traced feature layer data/sites/ollantaytambo/features/temple-sector.geojson; the forms are
// worked from Protzen's plan, section and elevations (Figs. 3.8, 14.2,
// 14.5).
//
// Everything is laid out in the wall's frame: u metres along the wall from
// the south-west foot of monolith 1, v metres in front of its foot line
// (towards the south-east), heights in metres above sea level.
//
// The temple stands on its own ground patch (0.5 m), cut into the near
// terrain (`holes`, ./terrain.mjs) so that the level platform, the banks of
// fill against the walls and the trench keep their edges.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TEMPLE, TOWN, values } from '../../../src/shared/params/index.js';
import { inRing, loadFeatures, ringDistance } from '../features.mjs';
import { place, plate, prism, roundedBox } from '../temple/stone.mjs';
import { loadTerrain, NEAR, nearHeightAt } from './terrain.mjs';

/** The feature layer this part builds (the surveyed structures leave it alone). */
export const TEMPLE_LAYER = 'temple-sector';

const T = values(TEMPLE);
const ARTICLE = 'temple-hill';
const SRC = 'protzen2014';
const RAD = Math.PI / 180;
const STEP = 0.5; // ground patch spacing (m)
const HALF = 0.55; // half the side walls' thickness (as traced)

const smooth = (t) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };
const lerp = (a, b, t) => a + (b - a) * t;
const mix3 = (a, b, t) => [0, 1, 2].map((k) => lerp(a[k], b[k], t));
const scale3 = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
function random(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** Smooth value noise, 0..1, of period about 1 in (a, b). */
function noise(a, b, seed = 0) {
  const h = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7 + seed * 74.7) * 43758.5453; return s - Math.floor(s); };
  const i = Math.floor(a), j = Math.floor(b), fa = a - i, fb = b - j;
  const sa = fa * fa * (3 - 2 * fa), sb = fb * fb * (3 - 2 * fb);
  return lerp(lerp(h(i, j), h(i + 1, j), sa), lerp(h(i, j + 1), h(i + 1, j + 1), sa), sb);
}
/** Interpolates a profile [[s, value], ...] at s. */
function profile(pts, s) {
  if (s <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (s <= pts[i][0]) return lerp(pts[i - 1][1], pts[i][1], (s - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]));
  return pts.at(-1)[1];
}

/** Pieces of a part: geometries with their colour and feature, merged at the end. */
export function collector() {
  const keys = [null], index = new Map([['', 0]]), items = [];
  const id = (k) => {
    const s = k === null ? '' : typeof k === 'string' ? k : k.key;
    if (!index.has(s)) { index.set(s, keys.length); keys.push(k); }
    return index.get(s);
  };
  return {
    /** colour: RGB, or (x, y, z) => RGB per vertex. */
    add(g, colour, key) { items.push({ g, colour, id: id(key) }); },
    build() {
      if (!items.length) return {};
      const geometry = mergeGeometries(items.map(({ g }) => {
        const c = new THREE.BufferGeometry();
        c.setAttribute('position', g.attributes.position);
        c.setAttribute('normal', g.attributes.normal);
        c.setIndex(g.index);
        return c;
      }));
      const n = geometry.attributes.position.count, p = geometry.attributes.position.array;
      const albedo = new Float32Array(n * 3), ids = new Uint16Array(n);
      let o = 0;
      for (const it of items) {
        const m = it.g.attributes.position.count;
        for (let i = o; i < o + m; i++) {
          albedo.set(typeof it.colour === 'function' ? it.colour(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]) : it.colour, i * 3);
          ids[i] = it.id;
        }
        o += m;
      }
      return { geometry, albedo, features: { keys, ids } };
    },
  };
}

/** Inline feature-table entry (tools/bake.mjs) for stones the layer does not trace one by one. */
const entry = (key, label, evidence, ref, extra = {}) => ({ key: `temple:${key}`, label, kind: 'stone', evidence, source: SRC, ref, ...extra });

export function templeParts() {
  const terrain = loadTerrain();
  const F = loadFeatures();
  const feat = (id) => {
    const f = F.features.find((x) => x.key === `${TEMPLE_LAYER}:${id}`);
    if (!f) throw new Error(`temple: feature ${TEMPLE_LAYER}:${id} missing`);
    return f;
  };

  // --- The wall's frame ----------------------------------------------------
  const [p0, p1] = feat('monolith-wall').points;
  const L = Math.hypot(p1.x - p0.x, p1.z - p0.z);
  const a = { x: (p1.x - p0.x) / L, z: (p1.z - p0.z) / L }; // along the wall, to the north-east
  const f = { x: -a.z, z: a.x }; // out of its face, to the south-east
  const xz = (u, v) => ({ x: p0.x + a.x * u + f.x * v, z: p0.z + a.z * u + f.z * v });
  const uv = (x, z) => ({ u: (x - p0.x) * a.x + (z - p0.z) * a.z, v: (x - p0.x) * f.x + (z - p0.z) * f.z });
  const S = (u, y, v) => { const q = xz(u, v); return [q.x, y, q.z]; };
  const fore = feat('forecourt').attr('level');
  const level = feat('platform-level').attr('level');
  const platformRing = feat('platform').ring;
  const foreRing = feat('forecourt').ring;

  const W = T.wall;
  const tanB = Math.tan(W.batter * RAD), sinB = Math.sin(W.batter * RAD), cosB = Math.cos(W.batter * RAD);
  const yb = fore - 0.1; // foot of the stones, a hand below the forecourt
  // A point on the battered front plane: u along, t above yb, n out of the face.
  const faceAt = (u, t, n) => S(u, yb + t + n * sinB, -t * tanB + n * cosB);
  const mono = W.monoliths.map(([u0, w, h, th], i) => ({ i, u0, w, H: h + 0.1, th, top: yb + h + 0.1 }));

  // Side walls, as traced: SW from its north-west end, NE from its south-east end.
  const lineUV = (id) => feat(id).points.map((q) => uv(q.x, q.z));
  const [swNW, swSE] = lineUV('sw-wall');
  const [neSE, neNW] = lineUV('ne-wall');
  const sideFrame = (A, B, outSign) => {
    const len = Math.hypot(B.u - A.u, B.v - A.v);
    const d = { u: (B.u - A.u) / len, v: (B.v - A.v) / len };
    let n = { u: -d.v, v: d.u };
    if (Math.sign(n.u) !== outSign) n = { u: -n.u, v: -n.v };
    return { A, d, n, len, at: (s, o) => ({ u: A.u + d.u * s + n.u * o, v: A.v + d.v * s + n.v * o }) };
  };
  const SW = sideFrame(swNW, swSE, -1); // outer face to the south-west (−u)
  const NE = sideFrame(neSE, neNW, 1); // outer face to the north-east (+u)

  // South-west wall: top above the forecourt, from its north-west end (Fig.
  // 14.5, drawn over 22.9 m), and its reused blocks.
  const SW_TOP = [[0, 4.4], [2.4, 4.6], [2.6, 5.2], [4.9, 5.2], [5.3, 2.7], [11, 2.7], [11.3, 3.3], [11.8, 3.3], [12.1, 2.7], [16.5, 2.7], [17.5, 3.5], [19, 5.0], [22.9, 5.2]];
  // Those heights stand on the elevation's own ground line, which lies below
  // the forecourt: the figure draws monolith 1 5.6 m above it at the wall's
  // south-east end (3.5 m above the forecourt in Fig. 14.2), and the line
  // falls 0.75 m to the north-west end. The ground outside the wall follows it.
  const swGround = (s) => mono[0].top - 5.6 - 0.75 * (1 - Math.min(1, Math.max(0, s / SW.len)));
  const swTop = (s) => swGround(s) + profile(SW_TOP, (s * 22.9) / SW.len);
  // Heights of the reused blocks above the forecourt: 1.8–2.3 m, block 1 a
  // leaning megalith of 4.4 m (Fig. 14.5; each block's own height a choice).
  const SW_H = [4.4, 2.0, 2.2, 2.1, 1.9, 2.3, 2.0, 2.2, 1.8, 2.0, 2.1, 1.9, 2.2, 2.3];
  const swW = T.sideWalls.swBlocks;
  const swGap = (SW.len - 0.2 - swW.reduce((s, w) => s + w, 0)) / (swW.length - 1);
  const swBlocks = [];
  for (let i = 0, s = 0.1; i < swW.length; s += swW[i] + swGap, i++) swBlocks.push({ s0: s, s1: s + swW[i], h: SW_H[i], i });
  const neDims = T.sideWalls.neBlocks;
  const neGap = (NE.len - 0.9 - neDims.reduce((s, [w]) => s + w, 0)) / neDims.length;
  const neBlocks = [];
  for (let i = 0, s = 0.15; i < neDims.length; s += neDims[i][0] + neGap, i++) neBlocks.push({ s0: s, s1: s + neDims[i][0], h: neDims[i][1], i });
  const NE_TOP = [[0, 1.0], ...neBlocks.flatMap((b) => [[b.s0, b.h + 0.05], [b.s1, b.h + 0.05]]), [NE.len - 0.5, 3.0], [NE.len, 3.3]];
  const neTop = (s) => fore + profile(NE_TOP, s);

  // --- Trench and bay behind the wall (plan and rear elevation, Fig. 14.2) --
  const TR = { u0: 2.2, u1: mono[5].u0, front: -1.45, back: -2.7, bayU: 4.9, bayBack: -3.9 };
  const trenchUV = [[TR.u0, TR.front], [TR.u1, TR.front], [TR.u1, TR.back], [TR.bayU, TR.back], [TR.bayU, TR.bayBack], [TR.u0, TR.bayBack]];
  const trenchRing = trenchUV.map(([u, v]) => xz(u, v));
  // Floor: 2.3 m below the monoliths' tops at the north-east end, partly
  // filled, rising 1.4 m towards the bay.
  const floorDepth = T.platform.trench[2];
  const floorNE = mono[4].top - floorDepth + 0.15;
  const floorAt = (u) => floorNE + 1.4 * smooth((TR.u1 - u) / (TR.u1 - TR.u0));
  const REAR = { v: -3.1, half: 0.4, top: level - 0.7, u0: TR.bayU - 0.4, u1: TR.u1 + 0.35 };
  const LWALL = { top: level - 0.4 };

  // --- Ground ----------------------------------------------------------------
  // Banks: the fill of the platform slopes down to the head of a wall that
  // is lower than the platform ([A, B] in (u, v), the fill on the side n,
  // the wall's head at top(s), s from A, slope k).
  const back = { u: 0, v: -1 };
  const banks = [
    { A: SW.at(0, -HALF), B: SW.at(SW.len, -HALF), n: { u: -SW.n.u, v: -SW.n.v }, top: swTop },
    { A: NE.at(0, -HALF), B: NE.at(NE.len, -HALF), n: { u: -NE.n.u, v: -NE.n.v }, top: neTop },
    { A: { u: mono[0].u0, v: -mono[0].th }, B: { u: mono[0].u0 + mono[0].w, v: -mono[0].th }, n: back, top: () => mono[0].top },
    { A: { u: mono[5].u0, v: -mono[5].th }, B: { u: mono[5].u0 + mono[5].w, v: -mono[5].th }, n: back, top: () => mono[5].top - 0.1 },
    { A: { u: REAR.u0, v: REAR.v - REAR.half }, B: { u: REAR.u1, v: REAR.v - REAR.half }, n: back, top: () => REAR.top },
    { A: { u: 0.7, v: -1.5 }, B: { u: 0.7, v: -4.6 }, n: { u: -1, v: 0 }, top: () => LWALL.top },
    { A: { u: 0.7, v: -4.6 }, B: { u: 3.8, v: -4.6 }, n: back, top: () => LWALL.top },
    // The gap between the monolith wall and the north-east wall: a talus down to the forecourt.
    { A: { u: mono[5].u0 + mono[5].w, v: -2.3 }, B: { u: NE.A.u - HALF, v: -2.3 }, n: back, top: () => fore + 0.05, k: 0.9 },
  ].map((b) => {
    const len = Math.hypot(b.B.u - b.A.u, b.B.v - b.A.v);
    return { ...b, len, d: { u: (b.B.u - b.A.u) / len, v: (b.B.v - b.A.v) / len }, k: b.k ?? 0.8 };
  });
  const bankCap = (u, v) => {
    let cap = Infinity;
    for (const b of banks) {
      const du = u - b.A.u, dv = v - b.A.v;
      const side = du * b.n.u + dv * b.n.v;
      if (side < 0) continue;
      const s = du * b.d.u + dv * b.d.v;
      const sc = Math.min(b.len, Math.max(0, s));
      const dist = Math.hypot(u - (b.A.u + b.d.u * sc), v - (b.A.v + b.d.v * sc));
      cap = Math.min(cap, b.top(sc) - 0.05 + b.k * dist);
    }
    return cap;
  };
  // The patch: the near mesh's cells within about 40 m of the wall.
  const C = xz(L / 2, -5);
  const snap = (v, o, up) => o + (up ? Math.ceil((v - o) / NEAR.step) : Math.floor((v - o) / NEAR.step)) * NEAR.step;
  const BOX = { x0: snap(C.x - 40, NEAR.x0, false), x1: snap(C.x + 40, NEAR.x0, true), z0: snap(C.z - 40, NEAR.z0, false), z1: snap(C.z + 40, NEAR.z0, true) };
  const EDGE = 6; // metres over which the patch meets the near mesh
  const edgeWeight = (x, z) => smooth(Math.min(x - BOX.x0, BOX.x1 - x, z - BOX.z0, BOX.z1 - z) / EDGE);
  const groundAt = (x, z) => {
    let h = terrain.ground.heightAt(x, z);
    const w = edgeWeight(x, z);
    if (w < 1) h = lerp(nearHeightAt(x, z), h, w);
    const { u, v } = uv(x, z);
    if (u < -25 || u > 40 || v < -35 || v > 25) return h;
    // The levelled outcrop keeps a few centimetres of unevenness.
    if (inRing(platformRing, x, z)) h += 0.06 * (noise(x * 0.7, z * 0.7, 3) - 0.5);
    {
      // Outside the south-west wall (and under it, so that the step to the
      // platform stays inside the wall) the ground falls to the elevation's line.
      const du = u - SW.A.u, dv = v - SW.A.v;
      const s = du * SW.d.u + dv * SW.d.v, o = du * SW.n.u + dv * SW.n.v;
      if (o > -HALF) {
        const w = (1 - smooth((o - HALF - 3) / 6)) * (1 - smooth((s - SW.len) / 3)) * (1 - smooth(-s / 3)) * smooth(-v / 2.5);
        if (w > 0) h = lerp(h, swGround(s), w);
      }
    }
    h = Math.min(h, bankCap(u, v));
    const dt = inRing(trenchRing, x, z) ? 0 : ringDistance(trenchRing, x, z);
    if (dt < 2) h = Math.min(h, floorAt(u) + 0.08 * (noise(x * 1.3, z * 1.3, 5) - 0.5) + 6 * Math.max(0, dt - 0.25));
    return h;
  };

  const groundPart = (() => {
    const nx = Math.round((BOX.x1 - BOX.x0) / STEP) + 1, nz = Math.round((BOX.z1 - BOX.z0) / STEP) + 1;
    const n = nx * nz;
    const pos = new Float32Array(n * 3), alb = new Float32Array(n * 3), ids = new Uint16Array(n);
    const keys = [null, `${TEMPLE_LAYER}:forecourt`, `${TEMPLE_LAYER}:platform`,
      entry('trench-floor', 'Trench behind the Wall of the Six Monoliths', 'measured', 'Fig. 14.2, plan and section Y-Y; partly filled with earth (ch. 14)')];
    const worked = T.albedo.worked;
    for (let r = 0; r < nz; r++) {
      for (let c = 0; c < nx; c++) {
        const i = r * nx + c;
        // Edge vertices on the box exactly, so they meet the near mesh.
        const x = c === nx - 1 ? BOX.x1 : BOX.x0 + c * STEP, z = r === nz - 1 ? BOX.z1 : BOX.z0 + r * STEP;
        pos.set([x, groundAt(x, z), z], i * 3);
        const onPlatform = inRing(platformRing, x, z), inTrench = inRing(trenchRing, x, z), onFore = inRing(foreRing, x, z);
        ids[i] = inTrench ? 3 : onPlatform ? 2 : onFore ? 1 : 0;
        // Earth strewn with rhyolite chips where the stone was worked, fading into the hill's cover.
        const wk = onFore || onPlatform ? 1 : 1 - smooth(Math.min(ringDistance(foreRing, x, z), ringDistance(platformRing, x, z)) / 6);
        const base = terrain.albedoAt(x, z, STEP, true);
        const j = 0.92 + 0.16 * noise(x * 2.1, z * 2.1, 9);
        alb.set(mix3(base, scale3(worked, j), 0.9 * wk * edgeWeight(x, z)), i * 3);
      }
    }
    const index = [];
    for (let r = 0; r < nz - 1; r++) {
      for (let c = 0; c < nx - 1; c++) {
        const i = r * nx + c;
        index.push(i, i + nx, i + 1, i + 1, i + nx, i + nx + 1);
      }
    }
    let g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(index), 1));
    g.computeVertexNormals();
    // Towards the edge the normals turn into the near mesh's, so the shading meets.
    const nor = g.attributes.normal.array;
    for (let i = 0; i < n; i++) {
      const x = pos[i * 3], z = pos[i * 3 + 2], w = edgeWeight(x, z);
      if (w >= 1) continue;
      const m = nearNormalAt(terrain, x, z), q = [0, 1, 2].map((k) => lerp(m[k], nor[i * 3 + k], w));
      const l = Math.hypot(...q);
      nor.set(q.map((v) => v / l), i * 3);
    }
    // A skirt under the edge hides hairline cracks against the near mesh.
    g = skirt(g, alb, ids, nx, nz);
    return { name: 'temple-ground', label: 'Temple Hill', article: ARTICLE, evidence: 'measured', geometry: g.geometry, albedo: g.albedo,
      features: { keys, ids: g.ids }, collide: 'ground', footprint: STEP * 0.4, bias: 0.05, sunTexture: { texel: 0.15, k: 2 }, surface: 'earth' };
  })();

  // --- The Wall of the Six Monoliths -------------------------------------
  const wall = collector();
  const rh = T.albedo.rhyolite, rust = T.albedo.rust;
  // Soil splashed up the foot of every stone.
  const footDirt = (c, y0) => (x, y, z) => scale3(c, 0.84 + 0.16 * smooth((y - y0) / 0.6));
  const rand = random(1536);
  const gaps = mono.slice(0, -1).map((m, i) => {
    const g0 = mono[i + 1].u0 - (m.u0 + m.w);
    return { g0, gTop: 0.45 * g0 };
  });
  // Each joint narrows upwards (fillets 0.3 m at the foot, 0.13 m at the top):
  // the monoliths' sides lean towards each other.
  const sideShift = (i, side, fr) => {
    const g = side < 0 ? gaps[i - 1] : gaps[i];
    let d = g ? 0.5 * (g.g0 - g.gTop) * fr : 0;
    if (i === 0 && side < 0) d = -0.35 * fr; // monolith 1's south-west face leans in
    if (i === 5 && side > 0) d = -0.5 * fr; // monolith 6 narrows to about 1.6 m
    return d;
  };
  const monoEntry = (m) => entry(`monolith-${m.i + 1}`, `Monolith ${m.i + 1} of the Wall of the Six Monoliths`, 'measured',
    `Fig. 14.2 (plan, elevation): ${m.w} m wide at the foot, ${(m.H - 0.1).toFixed(2)} m high, ${m.th} m thick; ${m.i < 2 ? 'top undressed' : 'top cut level as a bed for a further course'} (ch. 11, 14)`);
  // Monolith 5: shallow scoops beside the bosses at its north-east edge (Fig. 3.11).
  const SCOOPS = [{ s: 1.35, t: 3.25, rs: 0.6, rt: 0.35 }, { s: 1.45, t: 2.15, rs: 0.45, rt: 0.35 }];
  const scoopDepth = 0.04;
  for (const m of mono) {
    const r = W.edgeRadius;
    const dense = m.i === 4 ? { xs: range(0.6, 2.1, 0.08), ys: range(1.7, 3.7, 0.08) } : {};
    const steps = m.i === 5 ? [0.3, 0.32, 0.6, 0.62] : [];
    // Monolith 1 shows 2 m more of itself on its south-west side, where the ground is lower.
    const below = m.i === 0 ? 2.2 : 0;
    let g = roundedBox(m.w, m.H + below, m.th, r, { step: 0.25, xs: [...(dense.xs ?? []), ...steps], ys: dense.ys ?? [] });
    const uncut = m.i < 2;
    const seed = m.i * 7 + 1;
    g = place(g, (x, y, z) => {
      let t = y - below;
      if (uncut) {
        // The rough top: domed and lumpy, the front edge an uneven arch.
        const bump = 0.14 * Math.sin((Math.PI * x) / m.w) * (0.6 + 0.4 * Math.sin((Math.PI * z) / m.th)) + 0.07 * (noise(x * 2.2, z * 2.2, seed) - 0.5);
        t += bump * smooth((y - below - (m.H - 0.4)) / 0.4);
      }
      if (m.i === 5) {
        // Two steps cut into its south-west top corner (Fig. 14.2, elevation).
        const drop = x < 0.31 ? 0.36 : x < 0.61 ? 0.18 : 0;
        t -= drop * smooth((y - (m.H - 0.5)) / 0.5);
      }
      const fr = Math.max(0, t) / m.H;
      const left = m.u0 - sideShift(m.i, -1, fr), right = m.u0 + m.w + sideShift(m.i, 1, fr);
      const u = left + (x / m.w) * (right - left);
      const vf = -t * tanB;
      let v = vf + (z / m.th) * (-m.th - vf);
      if (m.i === 4 && z < 0.02) {
        let d = 0;
        for (const q of SCOOPS) {
          const rr = ((x - q.s) / q.rs) ** 2 + ((y - q.t) / q.rt) ** 2;
          if (rr < 1) d -= scoopDepth * (1 - rr) ** 2;
        }
        v += d * (1 - z / 0.02);
      }
      return S(u, yb + t, v);
    });
    const c = m.i < 2 ? mix3(rh, rust, m.i === 0 ? 0.85 : 0.6) : scale3(rh, 0.96 + 0.08 * rand());
    wall.add(g, footDirt(c, fore), monoEntry(m));
  }
  // The projecting block at the foot of monolith 2 (Fig. 14.2, Fig. 3.11).
  {
    const m = mono[1], [bw, bh, bp] = T.carving.boss2;
    let g = roundedBox(bw, bh, bp + 0.05, 0.04, { step: 0.2 });
    g = place(g, (x, y, z) => faceAt(m.u0 + (m.w - bw) / 2 + x, 0.1 + y, bp - z));
    wall.add(g, footDirt(mix3(rh, rust, 0.6), fore), entry('boss-2', 'Projecting block at the foot of monolith 2', 'measured', 'Fig. 14.2, elevation; Fig. 3.11'));
  }
  // Three small bosses at the north-east edge of monolith 5.
  {
    const m = mono[4], hs = T.carving.bosses5, [bw, bh, bp] = T.carving.bosses5Size;
    for (const h of hs) {
      let g = roundedBox(bw, bh, bp + 0.04, 0.03, { step: 0.2 });
      const t0 = 0.1 + h - bh / 2;
      g = place(g, (x, y, z) => faceAt(m.u0 + m.w - 0.16 - bw + x, t0 + y, bp - z));
      wall.add(g, scale3(rh, 0.97), entry('bosses-5', 'Bosses at the north-east edge of monolith 5', 'measured', 'Fig. 14.2, elevation; scoops beside them from Fig. 3.11'));
    }
  }
  // The stepped motif on monolith 4: a raised field whose right edge steps up
  // in a zigzag of about five chevrons (Fig. 14.2; Figs. 3.17, 15.1).
  {
    const m = mono[3], [lo, hi, st, relief] = T.carving.stepped;
    const t0 = 0.1 + lo, t1 = 0.1 + hi, sL = W.edgeRadius + 0.02, sZ = 0.38;
    const pts = [[sL, t0], [sZ, t0]];
    let s = sZ, t = t0, k = 0;
    while (t + st <= t1 + 1e-6) {
      t += st; pts.push([s, t]);
      const dir = Math.floor(k / 2) % 2 === 0 ? 1 : -1; // two steps out, two back
      s += dir * st; k++;
      if (t + st <= t1 + 1e-6) pts.push([s, t]);
    }
    pts.push([sL, t]);
    const g = plate(pts, relief, (ss, tt, n) => faceAt(m.u0 + ss, tt, n));
    wall.add(g, scale3(rh, 1.04), entry('stepped-motif', 'Stepped motif on monolith 4', 'measured',
      'Fig. 14.2 (heights and zigzag), Figs. 3.17 and 15.1 (steps); relief of 3 cm estimated from the shadows in Fig. 15.1'));
  }
  // Fillet stones in the joints, three to five segments with small bumps at
  // their joints, on cut-stone bedding (ch. 11, Figs. 3.17, 11.8–11.9).
  const SEGMENTS = [4, 3, 5, 4, 4];
  const [, filletFoot] = W.fillet;
  gaps.forEach((gp, i) => {
    const mL = mono[i], mR = mono[i + 1];
    const Hmin = Math.min(mL.H, mR.H);
    const gapAt = (t) => {
      const fr = t / Hmin;
      const l = mL.u0 + mL.w + sideShift(i, 1, (t / mL.H)), rr = mR.u0 - sideShift(i + 1, -1, (t / mR.H));
      return { c: (l + rr) / 2, w: Math.max(0.06, rr - l), fr };
    };
    const bed = W.bedding;
    {
      const { c, w } = gapAt(0.2);
      let g = roundedBox(w + 0.22, bed + 0.1, 0.55, 0.04, { step: 0.2 });
      g = place(g, (x, y, z) => faceAt(c - (w + 0.22) / 2 + x, y, -0.01 - z));
      wall.add(g, footDirt(scale3(rh, 0.9), fore), entry('bedding', 'Cut-stone bedding under the fillet stones', 'measured', 'Fig. 14.2, elevation; ch. 14'));
    }
    const n = SEGMENTS[i], ta = bed + 0.1, tb = Hmin - 0.06;
    for (let k = 0; k < n; k++) {
      const s0 = ta + ((tb - ta) * k) / n + (k ? 0.008 : 0), s1 = ta + ((tb - ta) * (k + 1)) / n - 0.008;
      const { c, w } = gapAt((s0 + s1) / 2);
      // Visible width from the registry's taper, over the gap between the rounded edges.
      const fw = Math.max(w + 0.1, lerp(filletFoot, W.fillet[0], (s0 + s1) / 2 / Hmin) + 0.06);
      let g = roundedBox(fw, s1 - s0, 0.45, Math.min(0.04, fw * 0.25), { step: 0.2 });
      g = place(g, (x, y, z) => faceAt(c - fw / 2 + x, s0 + y, -0.012 - z));
      wall.add(g, scale3(rh, 0.93 + 0.06 * rand()), entry('fillets', 'Fillet stones between the monoliths', 'measured', 'Fig. 14.2, elevation; ch. 11 and Figs. 3.17, 11.8–11.9'));
      if (k > 0) {
        let nub = roundedBox(0.08, 0.06, 0.07, 0.02, { step: 0.1 });
        nub = place(nub, (x, y, z) => faceAt(c - 0.04 + x, s0 - 0.03 + y, 0.012 - z));
        wall.add(nub, scale3(rh, 0.95), entry('fillets', 'Fillet stones between the monoliths', 'measured', ''));
      }
    }
  });
  // Thin fitted slabs lining the backs of monoliths 2–5 in the trench (Harth-Terre; Protzen ch. 11).
  for (let u = TR.u0 + 0.15; u < TR.u1 - 0.3;) {
    const w = Math.min(TR.u1 - 0.05 - u, 0.55 + 0.4 * rand());
    const m = mono.find((q) => u + w / 2 >= q.u0 - 0.3 && u + w / 2 <= q.u0 + q.w + 0.3) ?? mono[2];
    const y0 = floorAt(u + w / 2) - 0.15, y1 = m.top - 0.12 - 0.2 * rand();
    let g = roundedBox(w - 0.03, y1 - y0, 0.16, 0.04, { step: 0.25 });
    g = place(g, (x, y, z) => S(u + x, y0 + y, -1.5 - 0.16 + z));
    wall.add(g, scale3(rh, 0.88 + 0.08 * rand()), entry('lining', 'Slabs lining the backs of the monoliths', 'sourced', 'Harth-Terre, confirmed by Protzen (ch. 11); sizes a choice'));
    u += w;
  }

  // --- Walls of the platform: side walls, trench rear wall, bay walls ------
  const walls = collector();
  const fs = T.albedo.fieldstone, tuff = values(TOWN).albedo.tuff;
  const fill = (key, label, ref, evidence = 'measured') => entry(key, label, evidence, ref, { pattern: 'fieldstone' });
  const sideWall = (frame, top, foot, label, side) => {
    const core = prism(0, frame.len, {
      frame: (s, o, y) => { const q = frame.at(s, o); return S(q.u, y, q.v); },
      foot, top, outer: () => HALF, inner: () => -HALF, step: 0.4, rise: 0.4,
    });
    walls.add(core, footDirt(fs, fore), fill(`${side}-fill`, `Fieldstone of the ${label}`, 'Fig. 14.5 and ch. 14: fieldstone between and above the reused blocks'));
  };
  sideWall(SW, swTop, (s) => swGround(s) - 0.3, 'south-west wall', 'sw');
  sideWall(NE, neTop, () => fore - 0.3, 'north-east wall', 'ne');
  // The reused blocks stand a little proud of the fieldstone.
  const blockAt = (frame, b, y0, y1, depth, key, colour, { lean = 0, recesses = [] } = {}) => {
    const w = b.s1 - b.s0, h = y1 - y0;
    const xs = recesses.flatMap(([x0, x1]) => [x0, x0 + 0.015, x1 - 0.015, x1]);
    const ys = recesses.flatMap(([, , z0, z1]) => [z0, z0 + 0.015, z1 - 0.015, z1]);
    let g = roundedBox(w, h, depth, 0.07, { step: 0.25, xs, ys });
    g = place(g, (x, y, z) => {
      let o = HALF + 0.05 - z;
      for (const [x0, x1, z0, z1] of recesses) if (z < 0.01 && x > x0 && x < x1 && y > z0 && y < z1) o -= 0.08 * smooth(Math.min(x - x0, x1 - x, y - z0, z1 - y) / 0.015);
      const q = frame.at(b.s0 + x + lean * (y / h), o);
      return S(q.u, y0 + y, q.v);
    });
    walls.add(g, footDirt(colour, fore), key);
  };
  const swKey = `${TEMPLE_LAYER}:sw-wall`, neKey = `${TEMPLE_LAYER}:ne-wall`;
  for (const b of swBlocks) {
    const onTuff = b.i >= 1 && b.i <= 7;
    const c = scale3(rh, 0.86 + 0.14 * rand());
    const gl = swGround((b.s0 + b.s1) / 2);
    blockAt(SW, b, onTuff ? gl + 0.25 : gl - 0.2, gl + b.h, b.i === 0 ? 1.0 : 0.75, swKey, c, { lean: b.i === 0 ? 0.35 : 0 });
  }
  // The course of cut welded-tuff stones under blocks 2–8 (Fig. 14.5).
  {
    const s0 = swBlocks[1].s0 - 0.1, s1 = swBlocks[7].s1 + 0.1;
    for (let s = s0; s < s1 - 0.2;) {
      const w = Math.min(s1 - s, 0.5 + 0.35 * rand());
      let g = roundedBox(w - 0.02, 0.47, 0.6, 0.03, { step: 0.25 });
      const ss = s;
      const gl = swGround(ss + w / 2);
      g = place(g, (x, y, z) => { const q = SW.at(ss + x, HALF + 0.1 - z); return S(q.u, gl - 0.22 + y, q.v); });
      walls.add(g, footDirt(scale3(tuff, 0.9 + 0.2 * rand()), fore), entry('sw-foundation', 'Welded-tuff foundation stones of the south-west wall', 'measured', 'Fig. 14.5, south-west elevation; ch. 14'));
      s += w;
    }
  }
  for (const b of neBlocks) {
    // The large block, perhaps once a monolith, has three shallow rectangular recesses (Fig. 14.5, 14.7).
    const rec = b.i === 2 ? [0.55, 1.8, 3.05].map((x0) => [x0, x0 + 0.75, 0.95, 1.55]) : [];
    blockAt(NE, b, fore - 0.2, fore + b.h, 0.75, neKey, scale3(rh, 0.86 + 0.14 * rand()), { recesses: rec });
  }
  // Trench rear wall: rustic fieldstone with three small niches (Fig. 14.2, rear elevation).
  {
    const run = (s0, s1, foot, top, outer) => prism(s0, s1, {
      frame: (s, o, y) => S(s, y, REAR.v + o), foot: (s) => (foot ?? (floorAt(s) - 0.2)), top: () => top,
      outer: () => outer, inner: () => -REAR.half, step: 0.35, rise: 0.35,
    });
    const key = fill('rear-wall', 'Rear wall of the trench', 'Fig. 14.2, rear elevation; Ubbelohde-Doering\'s "muro rústico" (ch. 14)', 'measured');
    const NICHES = [6.0, 7.4, 8.8], nw = 0.35, nh = 0.4, nd = 0.3;
    let s = REAR.u0;
    for (const nc of NICHES) {
      const n0 = nc - nw / 2, n1 = nc + nw / 2, sill = floorAt(nc) + 0.95;
      walls.add(run(s, n0, null, REAR.top, REAR.half), footDirt(fs, floorAt(nc)), key);
      walls.add(run(n0, n1, null, sill, REAR.half), fs, key);
      walls.add(run(n0, n1, sill, sill + nh, REAR.half - nd), scale3(fs, 0.8), entry('niches', 'Niches in the rear wall of the trench', 'measured', 'Fig. 14.2, rear elevation (three, about 0.35 × 0.4 m)', { pattern: 'fieldstone' }));
      walls.add(run(n0, n1, sill + nh, REAR.top, REAR.half), fs, key);
      s = n1;
    }
    walls.add(run(s, REAR.u1, null, REAR.top, REAR.half), footDirt(fs, floorAt(s)), key);
    // Rounded stones along its head (Fig. 14.2, plan).
    for (const u of [5.8, 7.1, 7.5, 8.7, 9.5]) {
      const d = 0.4 + 0.15 * rand();
      let g = roundedBox(d, d * 0.7, d * 0.9, d * 0.33, { step: 0.2 });
      g = place(g, (x, y, z) => S(u - d / 2 + x, REAR.top - 0.12 + y, REAR.v + 0.25 - z));
      walls.add(g, scale3(fs, 1.05 + 0.1 * rand()), entry('rear-wall-stones', 'Rounded stones on the rear wall of the trench', 'measured', 'Fig. 14.2, plan'));
    }
  }
  // The L-shaped fieldstone wall closing the bay behind monoliths 1–2 (Fig. 14.2, plan).
  {
    const key = fill('bay-wall', 'Fieldstone wall of the bay behind monoliths 1–2', 'Fig. 14.2, plan');
    const foot = floorAt(TR.u0) - 0.4;
    walls.add(prism(-4.6, -1.5, { frame: (s, o, y) => S(1.45 + o, y, s), foot: () => foot, top: () => LWALL.top, outer: () => 0.75, inner: () => -0.75, step: 0.4, rise: 0.4 }), fs, key);
    walls.add(prism(2.2, 3.8, { frame: (s, o, y) => S(s, y, -4.25 + o), foot: () => foot, top: () => LWALL.top, outer: () => 0.35, inner: () => -0.35, step: 0.4, rise: 0.4 }), fs, key);
  }

  // --- Loose blocks and hammerstones ---------------------------------------
  const blocks = collector();
  const restOn = (pts) => Math.min(...pts.map(([x, z]) => groundAt(x, z)));
  const blockGeometry = (len, wid, hgt, r, centre, bearing, base, opts = {}) => {
    const e = { x: Math.sin(bearing * RAD), z: -Math.cos(bearing * RAD) }, n = { x: -e.z, z: e.x };
    let g = roundedBox(len, hgt, wid, r, { step: 0.25, ...opts });
    const rough = opts.rough ?? 0;
    g = place(g, (x, y, z) => {
      const yy = y + (rough && y > hgt * 0.5 ? rough * (noise(x * 2.3, z * 2.3, len * 13) - 0.5) * (y / hgt) : 0);
      return [centre.x + e.x * (x - len / 2) + n.x * (z - wid / 2), base + yy, centre.z + e.z * (x - len / 2) + n.z * (z - wid / 2)];
    });
    return g;
  };
  const footprintPts = (c, len, wid, bearing) => {
    const e = { x: Math.sin(bearing * RAD), z: -Math.cos(bearing * RAD) }, n = { x: -e.z, z: e.x };
    return [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]].map(([i, j]) => [c.x + e.x * i * len / 2 + n.x * j * wid / 2, c.z + e.z * i * len / 2 + n.z * j * wid / 2]);
  };
  const looseFeatures = F.features.filter((x) => x.layer === TEMPLE_LAYER && x.kind === 'block');
  const stoneSpots = [];
  for (const lf of looseFeatures) {
    const c = lf.points[0], len = lf.attr('length'), wid = lf.attr('width'), hgt = lf.attr('height'), br = lf.attr('bearing');
    const worked = lf.attr('worked'), id = lf.id;
    const shade = 0.88 + 0.16 * rand();
    const col = worked === 'dressed' ? scale3(rh, shade) : mix3(scale3(rh, shade), fs, 0.25);
    stoneSpots.push({ x: c.x, z: c.z, r: Math.max(len, wid) / 2 + 0.4 });
    if (id === 'loose-15') {
      // Three slabs along the foot of monoliths 4–6 (Fig. 14.2, elevation).
      for (const [u0, u1] of [[5.6, 7.6], [7.7, 8.1], [8.2, 10.2]]) {
        const cc = xz((u0 + u1) / 2, 0.36), base = restOn(footprintPts(cc, u1 - u0, wid, br)) - 0.08;
        blocks.add(blockGeometry(u1 - u0, wid, hgt + 0.08, 0.04, cc, br, base), footDirt(col, fore), lf.key);
      }
      continue;
    }
    const base = restOn(footprintPts(c, len, wid, br)) - 0.1;
    const r = worked === 'dressed' ? 0.05 : 0.1;
    if (id === 'loose-2') {
      // Set on a low platform of fieldstone to be worked, with a bar-shaped boss (ch. 10, Figs. 10.2, 11.17).
      const pl = blockGeometry(len + 0.8, wid + 0.7, 0.45, 0.12, c, br, base - 0.05, { rough: 0.08 });
      blocks.add(pl, fs, entry('working-platform', 'Low working platform under Loose Block 2', 'sourced', 'Protzen ch. 10, Figs. 10.2 and 11.17', { pattern: 'fieldstone' }));
      blocks.add(blockGeometry(len, wid, hgt + 0.1, r, c, br, base + 0.3, { rough: 0.04 }), col, lf.key);
      blocks.add(blockGeometry(0.28, wid * 0.7, 0.2, 0.05, c, br, base + 0.3 + hgt + 0.05), col, lf.key);
      continue;
    }
    blocks.add(blockGeometry(len, wid, hgt + 0.1, r, c, br, base, { rough: worked === 'dressed' ? 0 : 0.06 }), footDirt(col, base + 0.1), lf.key);
  }
  // Spent quartzite hammerstones (ch. 8, 10): by the blocks and at the foot of the wall.
  {
    const key = entry('hammerstones', 'Spent hammerstones', 'inferred', 'Protzen ch. 8 and 10: quartzite hammerstones common on the Fortaleza; number and places a choice');
    const n = T.looseBlocks.hammerstones;
    for (let k = 0; k < n; k++) {
      let x, z;
      if (k % 3 === 0) { const q = xz(0.5 + rand() * 11, 0.5 + rand() * 2.5); x = q.x; z = q.z; } else {
        const sp = stoneSpots[Math.floor(rand() * stoneSpots.length)], ang = rand() * 2 * Math.PI, d = sp.r + rand() * 1.2;
        x = sp.x + Math.cos(ang) * d; z = sp.z + Math.sin(ang) * d;
      }
      const dm = 0.1 + 0.12 * rand();
      const g = blockGeometry(dm * (1 + 0.4 * rand()), dm, dm * 0.75, dm * 0.4, { x, z }, rand() * 360, groundAt(x, z) - dm * 0.3, { step: 0.2 });
      blocks.add(g, scale3(T.albedo.quartzite, 0.85 + 0.25 * rand()), key);
    }
  }

  // --- The work gang of 20 May 1520 (temple.js, state1520, crew) ---------------
  // Masons with hammerstones at the reused blocks of the side walls and at
  // the loose blocks, labourers carrying water and chips, overseers. The
  // people are drawn by the life layer (crew spots); the fresh chips at the
  // foot of the work are near detail and go with it.
  const crew = [];
  const chipsC = collector();
  {
    const rc = random(1520);
    const C = T.crew;
    const clear = (x, z, r = 0.5) => !stoneSpots.some((q) => Math.hypot(q.x - x, q.z - z) < q.r - 0.25)
      && !crew.some((q) => Math.hypot(q.x - x, q.z - z) < r);
    const onSite = (x, z) => inRing(platformRing, x, z) || inRing(foreRing, x, z) || ringDistance(foreRing, x, z) < 4;
    const faceTo = (x, z, tx, tz) => { const l = Math.hypot(tx - x, tz - z) || 1; return { x: (tx - x) / l, z: (tz - z) / l }; };
    const worksites = [];
    const addMason = (x, z, f, pose) => {
      if (!clear(x, z) || !onSite(x, z)) return false;
      crew.push({ kind: 'man', pose, x, z, y: groundAt(x, z), f, feature: 'masons', hold: 'hammerstone' });
      return true;
    };
    // At the loose blocks: on the long sides, facing the stone.
    const order = looseFeatures.filter((lf) => lf.id !== 'loose-15').map((lf) => ({ lf, k: rc() })).sort((p, q) => p.k - q.k).map((p) => p.lf);
    let masons = 0;
    for (const lf of order) {
      if (masons >= C.masons * 0.6) break;
      const c = lf.points[0], len = lf.attr('length'), wid = lf.attr('width'), hgt = lf.attr('height'), br = lf.attr('bearing');
      const e = { x: Math.sin(br * RAD), z: -Math.cos(br * RAD) }, n = { x: -e.z, z: e.x };
      const slots = [];
      for (const side of [-1, 1]) for (const t of len > 2.4 ? [-0.3, 0, 0.3] : [-0.2, 0.2]) slots.push({ side, t });
      let here = 0;
      const want = 2 + Math.floor(rc() * Math.min(4, slots.length - 1));
      for (const { side, t } of slots.sort(() => rc() - 0.5)) {
        if (here >= want) break;
        const d = wid / 2 + 0.5 + 0.1 * rc();
        const x = c.x + e.x * t * len + n.x * side * d, z = c.z + e.z * t * len + n.z * side * d;
        const pose = hgt < 0.75 ? (rc() < 0.5 ? 'work' : 'squat') : 'stoop';
        if (addMason(x, z, { x: -n.x * side, z: -n.z * side }, pose)) here++;
      }
      if (here) { worksites.push({ x: c.x, z: c.z, r: Math.max(len, wid) / 2 }); masons += here; }
    }
    // At the side walls of reused blocks: standing at the outer face.
    for (const W2 of [SW, NE]) {
      for (let s2 = 1.2; s2 < W2.len - 0.8 && masons < C.masons; s2 += 1.1 + 0.6 * rc()) {
        if (rc() < 0.35) continue;
        const q = W2.at(s2, HALF + 0.55), w = xz(q.u, q.v), o = W2.at(s2, 0), wo = xz(o.u, o.v);
        if (addMason(w.x, w.z, faceTo(w.x, w.z, wo.x, wo.z), rc() < 0.7 ? 'stand' : 'stoop')) { masons++; worksites.push({ x: wo.x, z: wo.z, r: 0.8 }); }
      }
    }
    // Labourers: water and chicha in jars, chips carried off in sacks.
    const freeSpot = (tries = 40) => {
      for (let k = 0; k < tries; k++) {
        const ring = rc() < 0.6 ? foreRing : platformRing;
        const xs = ring.map((p) => p.x), zs = ring.map((p) => p.z);
        const x = Math.min(...xs) + rc() * (Math.max(...xs) - Math.min(...xs)), z = Math.min(...zs) + rc() * (Math.max(...zs) - Math.min(...zs));
        if (inRing(ring, x, z) && clear(x, z, 0.9)) return { x, z };
      }
      return null;
    };
    for (let k = 0; k < C.labourers; k++) {
      const p = freeSpot(); if (!p) continue;
      const a = rc() * 2 * Math.PI, jar = k % 3 !== 2;
      crew.push({ kind: jar && rc() < 0.4 ? 'woman' : 'man', pose: 'carry', x: p.x, z: p.z, y: groundAt(p.x, p.z), f: { x: Math.cos(a), z: Math.sin(a) },
        feature: 'labourers', load: jar ? 'jar' : 'sack' });
    }
    // Overseers: at the forecourt, facing the wall.
    for (let k = 0; k < C.overseers; k++) {
      const q = xz(2 + k * 4 + rc() * 2, 3.5 + rc() * 2.5);
      if (!clear(q.x, q.z, 1.2)) continue;
      const tgt = xz(6, 0);
      crew.push({ kind: 'man', pose: k === 0 ? 'talk' : 'stand', x: q.x, z: q.z, y: groundAt(q.x, q.z), f: faceTo(q.x, q.z, tgt.x, tgt.z), feature: 'overseer', role: 'official' });
    }
    // Fresh chips and dust round each piece of work.
    const [nChips, spread] = T.chips;
    const chipKey = entry('chips', 'Fresh chips of rhyolite from the dressing', 'inferred', 'Protzen ch. 8 and 10: hammerstone dressing; amount a choice');
    const P2 = [], I2 = [];
    for (const w of worksites) {
      for (let k = 0; k < nChips * (w.r > 1 ? 1 : 0.5); k++) {
        const a = rc() * 2 * Math.PI, d = w.r + 0.1 + spread * Math.pow(rc(), 1.6);
        const x = w.x + Math.cos(a) * d, z = w.z + Math.sin(a) * d;
        if (!onSite(x, z) || stoneSpots.some((q) => Math.hypot(q.x - x, q.z - z) < q.r - 0.45)) continue;
        const y = groundAt(x, z) + 0.012, sz = 0.02 + 0.05 * rc() * rc(), b = rc() * 2 * Math.PI, base = P2.length / 3;
        for (let j = 0; j < 3; j++) { const t = b + j * 2.1 + 0.4 * rc(); P2.push(x + Math.cos(t) * sz, y + 0.01 * rc(), z + Math.sin(t) * sz); }
        I2.push(base, base + 2, base + 1);
      }
    }
    if (I2.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P2, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(P2.length / 3).fill(0).flatMap(() => [0, 1, 0]), 3));
      g.setIndex(I2);
      chipsC.add(g, (x, y, z) => scale3(rh, 1.25 + 0.2 * noise(x * 11, z * 11, 51)), chipKey);
    }
    console.log(`temple: work gang of ${crew.length} (${masons} masons) at ${worksites.length} pieces of work`);
  }

  const stone = { surface: 'stone', collide: 'solid', article: ARTICLE };
  return {
    holes: [BOX],
    groundAt,
    crew,
    parts: [
      { name: 'temple-chips', label: 'Fresh chips of rhyolite', evidence: 'inferred', ...chipsC.build(), collide: false, article: ARTICLE,
        group: 'life', tile: 25, step: [0.002, 0.002, 0.002], footprint: 0.04, bias: 0.01, sky: 1 / 4, minor: true },
      groundPart,
      { name: 'temple-monoliths', label: 'Wall of the Six Monoliths', evidence: 'measured', ...wall.build(), ...stone,
        footprint: 0.08, bias: 0.01, sky: 0.5, atlas: { texel: 0.04, k: 2 }, smooth: { radius: 2, vertical: 0.5 } },
      { name: 'temple-walls', label: 'Walls of the Temple of the Sun', evidence: 'measured', ...walls.build(), ...stone,
        footprint: 0.15, bias: 0.02, sky: 0.5, atlas: { texel: 0.08, k: 2 }, smooth: 1.2 },
      { name: 'temple-blocks', label: 'Loose blocks of the Temple of the Sun', evidence: 'measured', ...blocks.build(), ...stone,
        footprint: 0.08, bias: 0.01, sky: 0.5, atlas: { texel: 0.06, k: 2 }, smooth: 0.8 },
    ],
  };
}

function range(a, b, step) {
  const out = [];
  for (let x = a; x <= b + 1e-9; x += step) out.push(+x.toFixed(4));
  return out;
}

/** The near mesh's vertex normal at (x, z), interpolated over its triangles. */
export function nearNormalAt(terrain, x, z) {
  const st = NEAR.step;
  const fc = (x - NEAR.x0) / st, fr = (z - NEAR.z0) / st;
  const c = Math.floor(fc), r = Math.floor(fr), u = fc - c, v = fr - r;
  const N = (cc, rr) => {
    const X = NEAR.x0 + cc * st, Z = NEAR.z0 + rr * st;
    return terrain.ground.touches(X, Z) ? terrain.ground.normalAt(X, Z) : terrain.normalAt(X, Z);
  };
  let out;
  if (u + v <= 1) { const A = N(c, r), B = N(c + 1, r), Cc = N(c, r + 1); out = A.map((_, k) => A[k] + u * (B[k] - A[k]) + v * (Cc[k] - A[k])); } else {
    const A = N(c + 1, r + 1), B = N(c, r + 1), Cc = N(c + 1, r); out = A.map((_, k) => A[k] + (1 - u) * (B[k] - A[k]) + (1 - v) * (Cc[k] - A[k]));
  }
  const l = Math.hypot(...out);
  return out.map((q) => q / l);
}

/** Adds a 0.5 m skirt below the border of an nx × nz grid mesh. */
export function skirt(g, alb, ids, nx, nz) {
  const pos = g.attributes.position.array, nor = g.attributes.normal.array, index = Array.from(g.index.array);
  const ring = [];
  for (let c = 0; c < nx; c++) ring.push(c);
  for (let r = 1; r < nz; r++) ring.push(r * nx + nx - 1);
  for (let c = nx - 2; c >= 0; c--) ring.push((nz - 1) * nx + c);
  for (let r = nz - 2; r > 0; r--) ring.push(r * nx);
  const n0 = pos.length / 3, m = ring.length;
  const P = new Float32Array((n0 + m) * 3), Nn = new Float32Array((n0 + m) * 3), A = new Float32Array((n0 + m) * 3), I = new Uint16Array(n0 + m);
  P.set(pos); Nn.set(nor); A.set(alb); I.set(ids);
  ring.forEach((i, k) => {
    P.set([pos[i * 3], pos[i * 3 + 1] - 0.5, pos[i * 3 + 2]], (n0 + k) * 3);
    Nn.set(nor.subarray(i * 3, i * 3 + 3), (n0 + k) * 3);
    A.set(alb.subarray(i * 3, i * 3 + 3), (n0 + k) * 3);
    I[n0 + k] = ids[i];
  });
  for (let k = 0; k < m; k++) {
    const i = ring[k], j = ring[(k + 1) % m], a = n0 + k, b = n0 + ((k + 1) % m);
    index.push(i, j, a, j, b, a);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(P, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(Nn, 3));
  out.setIndex(new THREE.BufferAttribute(new Uint32Array(index), 1));
  return { geometry: out, albedo: A, ids: I };
}
