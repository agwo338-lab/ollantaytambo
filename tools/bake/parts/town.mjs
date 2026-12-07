// The Inca town: kancha compounds on the street grid, the plaza and its halls,
// and a detailed ground patch under them.
//
// Layout follows Protzen (2014, ch. 2) as summarised in
// research/2026-12-07-town-plan-and-architecture.md: each block holds two
// kanchas side by side, each kancha entered from its long street through a
// double-jambed gate in the back wall of an open hall (A); gabled houses (B,
// D) stand along the north and south walls, and a two-storey house (C)
// straddles the party wall between the two kanchas. Dimensions not given by
// the sources are modelling choices and are marked as such below.
//
// Frames. Block-local coordinates: x runs west→east from 0 to W along the
// block's south edge, z runs from 0 (south edge) to -D (north edge); a
// bilinear map takes them onto the block's actual quadrilateral. Buildings are
// built in their own frame (length along x', back wall's outer face at z'=0,
// interior towards +z') and placed into the block with a rotation about y.

import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { insetQuad, loadGrid, STREET_WIDTH } from '../town/grid.mjs';
import { gableRoof, hipRoof, place, subdivide, wall } from '../town/shapes.mjs';
import { loadTerrain } from './terrain.mjs';

const PITCH = (60 * Math.PI) / 180; // Protzen: roofs pitched at about 60°
const TAN = Math.tan(PITCH);

const DIM = {
  perimeter: { thickness: 1.0, height: 3.0 }, // walls 0.65–1.0 m thick (Protzen)
  party: 1.0,
  inner: 0.8, // building front and end walls
  court: 1.5, // open corner between neighbouring buildings (modelling choice)
  eave: 3.0, // single-storey eave height (modelling choice)
  eaveC: 4.6, // two-storey house C (modelling choice)
  spanA: 4.0, spanB: 5.0, spanC: 4.0, // clear spans (modelling choice)
  maxLength: 16,
  gate: { width: 1.6, topWidth: 1.35, height: 2.6, doubleJamb: true },
  door: { width: 1.0, topWidth: 0.8, height: 2.1 },
  hall: { span: 7.55, length: 37, doors: 7, eave: 4.5, setback: 2.0 }, // block 15 hall (Protzen)
};

// Linear albedos (surface reflectance), calibrated with the terrain's
// measured values (tools/bake/landcover.mjs): trodden earth matches bare soil
// on the valley floor in Sentinel-2 imagery (0.13, 0.10, 0.075). Plaster
// colours from the pigments reported on Inca walls.
const PLASTER = [[0.22, 0.14, 0.06], [0.21, 0.09, 0.06], [0.24, 0.17, 0.09]];
const STONE = [0.16, 0.14, 0.12];
const THATCH = [0.19, 0.15, 0.08];
const EARTH = [0.135, 0.10, 0.07];
const PLAZA_EARTH = [0.16, 0.125, 0.09];

const MAX_EDGE = { walls: 1.2, roofs: 1.3 };
const GROUND_STEP = 1; // m; must divide the terrain spacing

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const lerpP = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
const smooth = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};
const rand = (seed) => {
  let x = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
};

/** Bilinear frame over a quad [SW, SE, NE, NW]. */
function blockFrame(q) {
  const W = (dist(q[0], q[1]) + dist(q[3], q[2])) / 2;
  const D = (dist(q[0], q[3]) + dist(q[1], q[2])) / 2;
  const map = (x, z) => {
    const s = x / W, t = -z / D;
    return lerpP(lerpP(q[0], q[1], s), lerpP(q[3], q[2], s), t);
  };
  // Maps a block-local normal's horizontal part through the inverse
  // transpose of the map's Jacobian at (x, z).
  const mapNormal = (x, z, nx, nz) => {
    const s = x / W, t = -z / D;
    const ax = ((1 - t) * (q[1].x - q[0].x) + t * (q[2].x - q[3].x)) / W; // dP/dx
    const az = ((1 - t) * (q[1].z - q[0].z) + t * (q[2].z - q[3].z)) / W;
    const bx = -((1 - s) * (q[3].x - q[0].x) + s * (q[2].x - q[1].x)) / D; // dP/dz
    const bz = -((1 - s) * (q[3].z - q[0].z) + s * (q[2].z - q[1].z)) / D;
    const det = ax * bz - bx * az;
    return [(bz * nx - az * nz) / det, (-bx * nx + ax * nz) / det];
  };
  return { q, W, D, map, mapNormal };
}

/** Splits a quad into `n` quads from south to north. */
function splitQuad(q, n) {
  return Array.from({ length: n }, (_, i) => {
    const t0 = i / n, t1 = (i + 1) / n;
    return [lerpP(q[0], q[3], t0), lerpP(q[1], q[2], t0), lerpP(q[1], q[2], t1), lerpP(q[0], q[3], t1)];
  });
}

const rotY = (x, z, theta) => {
  const c = Math.cos(theta), s = Math.sin(theta);
  return [x * c + z * s, -x * s + z * c];
};

/**
 * Collects geometry in block-local coordinates, then maps it into the scene.
 * `floor` is either a number (level, absolute metres) or 'terrain' (each
 * vertex is lifted by the ground height under it, for walls that follow the
 * slope).
 */
class Collector {
  constructor(hf) {
    this.hf = hf;
    this.items = { walls: [], roofs: [] };
  }

  add(kind, frame, geos, color, floor) {
    for (const g of [].concat(geos)) this.items[kind].push({ frame, g, color, floor });
  }

  /** Level floor and foundation depth for a building-frame rectangle. */
  ground(frame, pl, L, depth) {
    const pts = [[0, 0], [L, 0], [L, depth], [0, depth], [L / 2, depth / 2]].map(([x, z]) => {
      const [a, b] = rotY(x, z, pl.theta);
      return frame.map(a + pl.x, b + pl.z);
    });
    const hs = pts.map((p) => this.hf.heightAt(p.x, p.z));
    const floor = hs.reduce((s, h) => s + h, 0) / hs.length;
    return { floor, foundation: floor - Math.min(...hs) + 0.3 };
  }

  build(kind) {
    const geos = this.items[kind].map(({ frame, g, color, floor }) => {
      // Flat normals and vertex sharing are settled in the block frame, where
      // faces are exactly planar; the bilinear map then bends them slightly.
      let sub = subdivide(g, MAX_EDGE[kind]);
      sub.computeVertexNormals();
      sub = mergeVertices(sub, 1e-4);
      const p = sub.attributes.position.array;
      const n = sub.attributes.normal.array;
      for (let i = 0; i < p.length; i += 3) {
        const [nx, nz] = frame.mapNormal(p[i], p[i + 2], n[i], n[i + 2]);
        const l = Math.hypot(nx, n[i + 1], nz);
        n[i] = nx / l; n[i + 1] /= l; n[i + 2] = nz / l;
        const m = frame.map(p[i], p[i + 2]);
        const base = floor === 'terrain' ? this.hf.heightAt(m.x, m.z) : floor;
        p[i] = m.x; p[i + 1] += base; p[i + 2] = m.z;
      }
      const col = new Float32Array(p.length);
      for (let i = 0; i < col.length; i += 3) col.set(color, i);
      sub.setAttribute('color', new THREE.BufferAttribute(col, 3));
      return sub;
    });
    const geometry = mergeGeometries(geos);
    const albedo = new Float32Array(geometry.attributes.color.array);
    geometry.deleteAttribute('color');
    return { geometry, albedo };
  }
}

/**
 * A rectangular building in its own frame. Front wall at z'=depth; optional
 * back wall at z'=0 (otherwise the compound wall serves as its back).
 */
function building({ L, depth, eave, roof, foundation, front = [], back = null, frontBoth = false, divider = null }) {
  const t = DIM.inner;
  const walls = [];
  const gable = roof === 'gable' ? (depth / 2) * TAN : 0;
  const z0 = back || frontBoth ? 0 : 0.05; // keep clear of the compound wall's face
  const common = { thickness: t, floor: 0, height: eave, foundation };
  walls.push(...wall({ ...common, a: { x: 0, z: z0 }, b: { x: 0, z: depth }, inward: { x: 1, z: 0 }, gable }));
  walls.push(...wall({ ...common, a: { x: L, z: z0 }, b: { x: L, z: depth }, inward: { x: -1, z: 0 }, gable }));
  walls.push(...wall({ ...common, a: { x: t, z: depth }, b: { x: L - t, z: depth }, inward: { x: 0, z: -1 }, doors: front }));
  if (back || frontBoth) {
    walls.push(...wall({ ...common, a: { x: t, z: 0 }, b: { x: L - t, z: 0 }, inward: { x: 0, z: 1 }, doors: frontBoth ? front : back.doors ?? [] }));
  }
  if (divider) {
    walls.push(...wall({ ...common, thickness: divider.thickness, height: eave + (depth / 2 - divider.thickness / 2) * TAN,
      a: { x: t, z: depth / 2 - divider.thickness / 2 }, b: { x: L - t, z: depth / 2 - divider.thickness / 2 }, inward: { x: 0, z: 1 } }));
  }
  const roofs = [roof === 'gable'
    ? gableRoof({ length: L, span: depth, eave, pitch: PITCH })
    : hipRoof({ length: L, span: depth, eave, pitch: PITCH })];
  return { walls, roofs };
}

const evenly = (length, count, spec) =>
  Array.from({ length: count }, (_, i) => ({ ...spec, at: (length * (i + 1)) / (count + 1) }));

function addBuilding(col, frame, pl, spec, color) {
  const { floor, foundation } = col.ground(frame, pl, spec.L, spec.depth);
  const b = building({ ...spec, foundation });
  const put = (g) => place(g, pl);
  col.add('walls', frame, b.walls.map(put), color, floor);
  col.add('roofs', frame, b.roofs.map(put), THATCH, floor);
}

/** Compound wall along block-local points a→b, following the ground. */
function addCompoundWall(col, frame, a, b, inward, thickness, doors, color) {
  if (dist(a, b) < 0.2) return;
  col.add('walls', frame, wall({ a, b, inward, thickness, floor: 0, height: DIM.perimeter.height, foundation: 0.3, doors }), color, 'terrain');
}

/** A block of two kanchas, west and east, sharing a party wall. */
function kanchaBlock(col, frame, seed) {
  const { W, D } = frame;
  const T = DIM.perimeter.thickness, P = DIM.party, g = DIM.court;
  const colors = [0, 1].map((k) => PLASTER[Math.floor(rand(seed * 2 + k) * PLASTER.length)]);
  const half = W / 2;

  const depthA = T + DIM.spanA + DIM.inner;
  const depthB = T + DIM.spanB + DIM.inner;
  const halfC = P / 2 + DIM.spanC + DIM.inner;
  const lenNS = Math.min(DIM.maxLength, D - 2 * depthB - 2 * g); // A and C
  const lenEW = Math.min(DIM.maxLength, half - depthA - halfC - 2 * g); // B and D
  const zMid = -D / 2;
  const zS = zMid + lenNS / 2; // south end of A and C
  const zN = zMid - lenNS / 2;

  // Compound walls: south and north full width, west and east between them.
  const gate = (L) => [{ ...DIM.gate, at: L / 2 }];
  addCompoundWall(col, frame, { x: 0, z: 0 }, { x: W, z: 0 }, { x: 0, z: -1 }, T, [], colors[0]);
  addCompoundWall(col, frame, { x: W, z: -D }, { x: 0, z: -D }, { x: 0, z: 1 }, T, [], colors[1]);
  // West wall runs north→south so the gate sits at A's centre (block-local z = zMid).
  addCompoundWall(col, frame, { x: 0, z: -T }, { x: 0, z: -D + T }, { x: 1, z: 0 }, T, lenNS > 3 ? gate(D - 2 * T) : [], colors[0]);
  addCompoundWall(col, frame, { x: W, z: -T }, { x: W, z: -D + T }, { x: -1, z: 0 }, T, lenNS > 3 ? gate(D - 2 * T) : [], colors[1]);
  // Party wall, interrupted where house C stands over it.
  const party = (z1, z2) => addCompoundWall(col, frame, { x: half - P / 2, z: z1 }, { x: half - P / 2, z: z2 }, { x: 1, z: 0 }, P, [], colors[0]);
  if (lenNS > 3) { party(-T, zS); party(zN, -D + T); } else party(-T, -D + T);

  if (lenNS > 3) {
    // A: open entrance halls with two wide openings and a central pier.
    const pier = 1.0, w = (lenNS - 2 * DIM.inner - pier - 2 * 0.8) / 2;
    const openings = [
      { at: 0.8 + w / 2, width: w, topWidth: w * 0.95, height: 2.5 },
      { at: lenNS - 2 * DIM.inner - 0.8 - w / 2, width: w, topWidth: w * 0.95, height: 2.5 },
    ];
    const specA = { L: lenNS, depth: depthA, eave: DIM.eave, roof: 'hip', front: w > 0.8 ? openings : [] };
    addBuilding(col, frame, { theta: Math.PI / 2, x: 0, z: zS }, specA, colors[0]);
    addBuilding(col, frame, { theta: -Math.PI / 2, x: W, z: zN }, specA, colors[1]);
    // C: two storeys over the party wall, three doors to each courtyard.
    const specC = {
      L: lenNS, depth: 2 * halfC, eave: DIM.eaveC, roof: 'gable', frontBoth: true,
      front: evenly(lenNS - 2 * DIM.inner, 3, { ...DIM.door, height: 2.2 }),
      divider: { thickness: P },
    };
    addBuilding(col, frame, { theta: Math.PI / 2, x: half - halfC, z: zS }, specC, colors[(seed >> 1) & 1]);
  }
  if (lenEW > 3) {
    // B (north) and D (south) in each kancha: two doors to the courtyard.
    const doors = evenly(lenEW - 2 * DIM.inner, 2, DIM.door);
    const specB = { L: lenEW, depth: depthB, eave: DIM.eave, roof: 'gable', front: doors };
    for (const [k, x0] of [[0, depthA + g], [1, half + halfC + g]]) {
      addBuilding(col, frame, { theta: 0, x: x0, z: -D }, specB, colors[k]);
      addBuilding(col, frame, { theta: Math.PI, x: x0 + lenEW, z: 0 }, specB, colors[k]);
    }
  }
}

/** Blocks 15 and 16: a great hall opening south onto the plaza. */
function hallBlock(col, frame, seed) {
  const { W, D } = frame;
  const h = DIM.hall;
  const depth = h.span + 2 * DIM.inner;
  const L = Math.min(h.length + 2 * DIM.inner, W - 2);
  const front = evenly(L - 2 * DIM.inner, h.doors, { width: 1.6, topWidth: 1.35, height: 3.0 });
  const color = PLASTER[Math.floor(rand(seed) * PLASTER.length)];
  // Front (z' = depth) faces south, set back from the street.
  const spec = { L, depth, eave: h.eave, roof: 'gable', front, back: { doors: [] } };
  addBuilding(col, frame, { theta: 0, x: (W - L) / 2, z: -h.setback - depth }, spec, color);
  // A second, plain building along the north edge (modelling choice: the
  // sources describe the halls but not the rest of these blocks).
  const L2 = Math.min(24, W - 6);
  const spec2 = { L: L2, depth: DIM.spanB + 2 * DIM.inner, eave: DIM.eave, roof: 'gable',
    front: evenly(L2 - 2 * DIM.inner, 3, DIM.door), back: { doors: [] } };
  if (D > depth + spec2.depth + 10) addBuilding(col, frame, { theta: 0, x: (W - L2) / 2, z: -D + 1 }, spec2, color);
}

/** Signed distance from p to a convex quad (negative inside). */
function quadDistance(q, p) {
  const area = q.reduce((acc, a, i) => { const b = q[(i + 1) % 4]; return acc + a.x * b.z - b.x * a.z; }, 0);
  const sign = area > 0 ? 1 : -1;
  let inside = -Infinity, outside = Infinity, isInside = true;
  for (let i = 0; i < 4; i++) {
    const a = q[i], b = q[(i + 1) % 4];
    const ex = b.x - a.x, ez = b.z - a.z, el = Math.hypot(ex, ez);
    // Inward normal: (-ez, ex) for counter-clockwise in x/z with this sign.
    const d = -((-ez * sign) * (p.x - a.x) + (ex * sign) * (p.z - a.z)) / el;
    inside = Math.max(inside, d);
    if (d > 0) isInside = false;
    const t = Math.min(1, Math.max(0, ((p.x - a.x) * ex + (p.z - a.z) * ez) / (el * el)));
    outside = Math.min(outside, Math.hypot(p.x - (a.x + ex * t), p.z - (a.z + ez * t)));
  }
  return isInside ? inside : outside;
}

/**
 * Builds the town. Returns its parts, the terrain cells its ground patch
 * replaces, and a spawn point on the plaza.
 */
export function townParts() {
  const terrain = loadTerrain();
  const { hf, meta } = terrain;
  const grid = loadGrid();
  const col = new Collector(hf);
  const halfStreet = STREET_WIDTH / 2;

  let plaza = null;
  const plazaQuads = [];
  grid.blocks.forEach((b, i) => {
    const q = insetQuad(b.corners, [halfStreet, halfStreet, halfStreet, halfStreet]);
    const key = `${b.row},${b.col}`;
    if (key === '3,1' || key === '3,2') { // blocks 11 and 12: the plaza
      plazaQuads.push(q);
      if (key === '3,1') plaza = blockFrame(q);
      return;
    }
    if (key === '4,1' || key === '4,2') return hallBlock(col, blockFrame(q), i);
    const frame = blockFrame(q);
    // Very deep blocks (the northern row) hold two kanchas north to south
    // (modelling choice).
    const parts = frame.D > 60 ? splitQuad(q, 2) : [q];
    parts.forEach((pq, k) => kanchaBlock(col, blockFrame(pq), i * 7 + k));
  });

  const walls = col.build('walls');
  const roofs = col.build('roofs');

  // --- Ground patch ---------------------------------------------------------
  const outline = [
    grid.blocks.find((b) => b.row === 0 && b.col === 0).corners[0],
    grid.blocks.find((b) => b.row === 0 && b.col === 2).corners[1],
    grid.blocks.find((b) => b.row === 5 && b.col === 2).corners[2],
    grid.blocks.find((b) => b.row === 5 && b.col === 0).corners[3],
  ];
  const margin = 30;
  const xs = outline.map((p) => p.x), zs = outline.map((p) => p.z);
  const sp = meta.spacing;
  const hole = {
    col0: Math.floor((Math.min(...xs) - margin - meta.originX) / sp),
    col1: Math.ceil((Math.max(...xs) + margin - meta.originX) / sp),
    row0: Math.floor((Math.min(...zs) - margin - meta.originZ) / sp),
    row1: Math.ceil((Math.max(...zs) + margin - meta.originZ) / sp),
  };
  const gx0 = meta.originX + hole.col0 * sp, gz0 = meta.originZ + hole.row0 * sp;
  const nx = ((hole.col1 - hole.col0) * sp) / GROUND_STEP + 1;
  const nz = ((hole.row1 - hole.row0) * sp) / GROUND_STEP + 1;
  const pos = new Float32Array(nx * nz * 3);
  const alb = new Float32Array(nx * nz * 3);
  for (let r = 0; r < nz; r++) {
    for (let c = 0; c < nx; c++) {
      const i = r * nx + c;
      const x = gx0 + c * GROUND_STEP, z = gz0 + r * GROUND_STEP;
      pos[i * 3] = x; pos[i * 3 + 1] = hf.heightAt(x, z); pos[i * 3 + 2] = z;
      const p = { x, z };
      // Bare, trodden earth in town, fading into the terrain's own cover.
      const town = smooth(15, 0, quadDistance(outline, p));
      const onPlaza = plazaQuads.some((q) => quadDistance(q, p) < 0);
      const local = onPlaza ? PLAZA_EARTH : EARTH;
      const base = terrain.albedoAt(x, z, GROUND_STEP);
      const jitter = 0.94 + 0.12 * rand(i);
      for (let k = 0; k < 3; k++) alb[i * 3 + k] = (base[k] + (local[k] * jitter - base[k]) * town);
    }
  }
  const index = [];
  for (let r = 0; r < nz - 1; r++) {
    for (let c = 0; c < nx - 1; c++) {
      const i = r * nx + c;
      index.push(i, i + nx, i + 1, i + 1, i + nx, i + nx + 1);
    }
  }
  const ground = new THREE.BufferGeometry();
  ground.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  ground.setIndex(new THREE.BufferAttribute(new Uint32Array(index), 1));
  ground.computeVertexNormals();

  const centre = plaza.map(plaza.W / 2, -plaza.D / 2);
  return {
    hole,
    spawn: { x: centre.x, z: centre.z, yaw: Math.atan2(-grid.U.x, -grid.U.z) }, // looking up the valley (yaw 0 faces -z)
    parts: [
      { name: 'town-ground', geometry: ground, albedo: alb, collide: 'ground', footprint: GROUND_STEP * 0.4 },
      { name: 'town-walls', ...walls, collide: 'solid', footprint: MAX_EDGE.walls * 0.5 },
      { name: 'town-roofs', ...roofs, collide: 'solid', footprint: MAX_EDGE.roofs * 0.5 },
    ],
  };
}
