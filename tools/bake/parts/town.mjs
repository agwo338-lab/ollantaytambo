// The Inca town: kancha compounds on the street grid, the plaza and its halls,
// and a detailed ground patch under them.
//
// Layout follows Protzen (2014, ch. 2) as summarised in
// research/ollantaytambo/2026-12-07-town-plan-and-architecture.md: each block holds two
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
import { closeTJunctions } from '../tjunctions.mjs';
import { TOWN, values } from '../../../src/shared/params/index.js';
import { insetQuad, loadGrid, STREET_WIDTH } from '../town/grid.mjs';
import { levelGround } from '../town/platforms.mjs';
import { buildStreets } from '../town/streets.mjs';
import { eaveHead, eaveSection, gableFrame, hipFrame, place, pole, sliceY, subdivide, wall, wall as shapeWall } from '../town/shapes.mjs';
import { gableRoof, hipRoof } from '../town/thatch.mjs';
import { loadFeatures } from '../features.mjs';
import { loadTerrain } from './terrain.mjs';
import { fieldPathDistance, TRAIL_TOWN_RECT } from '../trail.mjs';

// Dimensions and surfaces, with their evidence, are in src/shared/params/town.js.
const T = values(TOWN);
const PITCH = (T.roofPitch * Math.PI) / 180;

const DIM = {
  ...T,
  gate: { ...T.gate, doubleJamb: true },
};
const PLASTER = T.albedo.plaster;
// Dressed stone faces of the compound walls and gateways, for the feature
// table (the readout and the evidence overlay) and the shader's pattern.
const STONE = {
  base: { entry: { key: 'town:wall-base', label: 'Dressed tuff base of the compound walls, left bare', kind: 'part', evidence: 'choice', source: 'protzen2014', pattern: 'ashlar' },
    colour: T.albedo.tuff },
  gate: { entry: { key: 'town:gate-stone', label: 'Double-jambed gateway in dressed stone', kind: 'part', evidence: 'inferred', source: 'protzen2014', pattern: 'ashlar' },
    colour: T.albedo.tuff },
};
const THATCH = T.albedo.thatch; // [old, one to three years, new]
const TIMBER = T.albedo.timber; // [poles, underside of the mat]
// The foot of the walls: plaster darkened by splash and dust, darkest at the
// ground, and darker still on foundations the ground leaves exposed.
const FOOT = { height: T.wall.footHeight, colour: T.albedo.plasterWorn };
function footColour(color, h, foot = FOOT) {
  if (h >= foot.height) return color;
  const k = Math.max(0, h) / foot.height;
  const dark = foot.colour.map((c) => c * (h < 0 ? 0.8 : 0.9));
  return dark.map((c, i) => c + (color[i] - c) * k * k);
}
// Each roof's age, as newness from 0 (old) to 1 (new): shares of weathered,
// intermediate and recent roofs from the registry (modelling choice).
function roofAge(p) {
  const r = rand(Math.round(p.x * 7.3) * 7919 + Math.round(p.z * 3.1));
  const [w, m] = DIM.roof.ages;
  return r < w ? 0.12 * r / w : r < w + m ? 0.4 + 0.2 * rand(Math.round(p.z * 5.7)) : 0.8 + 0.2 * rand(Math.round(p.x * 3.3));
}
// The thatch's albedo by newness, through the three registry colours.
function thatchColour(k) {
  const [a, b, t] = k < 0.5 ? [THATCH[0], THATCH[1], k / 0.5] : [THATCH[1], THATCH[2], (k - 0.5) / 0.5];
  return a.map((v, i) => v + (b[i] - v) * t);
}
// The form of a roof's thatch (./town/thatch.mjs), drawn from the registry
// by its age; `colour` is its albedo, for the tint of patches of new straw.
export function roofLook(seed, k, colour = thatchColour(k)) {
  const R = DIM.roof;
  const r = (i) => rand(seed * 131 + i * 7919 + 17);
  const lerp = (a, b, t) => a + (b - a) * t;
  const wear = 1 - k;
  const weathered = k < 0.2;
  // Most roofs are trimmed; some weathered ones are left ragged (roof.neglect).
  const neglected = weathered && r(1) < R.neglect;
  const [fLo, fHi] = R.fringe;
  return {
    wear,
    lip: lerp(R.thatchLip[0], R.thatchLip[1], r(2)),
    layers: r(3) < 0.5 ? R.eaveLayers[0] : R.eaveLayers[1],
    tread: 0.05, treadAngle: 40 * Math.PI / 180, // choice: each layer set back 5 cm, its top at 40°
    wobble: R.eaveWave[0] * (0.6 + 0.4 * wear),
    waveLength: R.eaveWave[1] * (0.7 + 0.6 * r(4)),
    fringe: neglected ? [0.04, lerp(0.08, fHi, r(5))] : [0.015, lerp(fLo, 0.08, r(5) * (0.4 + 0.6 * wear))],
    bulge: lerp(R.slopeBulge[0], R.slopeBulge[1], r(6)),
    course: lerp(R.cordRowSpacing[0], R.cordRowSpacing[1], r(7)),
    mound: lerp(R.moundAmplitude[0], R.moundAmplitude[1], wear) * (0.85 + 0.3 * r(8)),
    lump: 0.7, // m: noise lattice of the bundles' lumps along a course, about 0.5-0.8 m from crest to crest
    lowFreq: 0.01 + 0.025 * wear,
    slumps: weathered && r(9) < R.slumpShare ? (r(10) < 0.3 ? 2 : 1) : 0,
    slumpDepth: R.slump,
    sag: lerp(R.sag[0], R.sag[1], 0.3 * r(11) + 0.7 * wear),
    ridgeWave: lerp(R.ridgeWave[0], R.ridgeWave[1], wear),
    cap: { width: lerp(R.ridgeCap[0][0], R.ridgeCap[0][1], r(12)), height: lerp(R.ridgeCap[1][0], R.ridgeCap[1][1], r(13) ** 2) },
    straws: { height: R.ridgeStraws, perMetre: lerp(R.ridgeStrawDensity[0], R.ridgeStrawDensity[1], wear) * (neglected ? 1.3 : 1) },
    capCords: r(14) < R.ridgeCords ? lerp(R.ridgeCordSpacing[0], R.ridgeCordSpacing[1], r(15)) : 0,
    cordRadius: R.fieldCord * 1.5,
    verge: R.verge,
    stain: lerp(0.93, R.stain, wear),
    patch: weathered && r(16) < R.patches ? THATCH[2].map((v, i) => (v / colour[i]) * 0.95) : null,
  };
}
// Smoke from the stove leaves through the upper thatch (Cobo: no smoke
// holes), so the roofs of dwellings darken toward the ridge. Halls (over
// 20 m) and buildings without doors keep no stove (as in ./life.mjs).
// Returns a colour or a function of the height above the floor.
function roofColour(spec, b, c) {
  const doors = (spec.front?.length ?? 0) + (spec.back?.doors?.length ?? 0) + (spec.fit?.endDoors ?? []).flat().length;
  if (spec.L > 20 || !doors) return c;
  let top = -Infinity;
  for (const g of b.roofs) { g.computeBoundingBox(); top = Math.max(top, g.boundingBox.max.y); }
  const from = spec.eave + (top - spec.eave) * 0.5;
  const k = DIM.roof.soot;
  return (y) => { const t = Math.min(1, Math.max(0, (y - from) / (top - from))); return c.map((v) => v * (1 - k * t * t)); };
}
const CAP_CORD = { key: 'town:cap-cords', label: 'Cords over the ridge cap', kind: 'part', evidence: 'choice', source: 'commonsThatch2014',
  ref: 'a minority of modern caps are tied; nothing Inca is recorded' };
// The eave (src/shared/params/town.js, roof.ledge to roof.packing).
const EAVE = {
  head: { key: 'town:eave-head', label: 'Wall head rebated to a ledge, its outer half raised', kind: 'part', evidence: 'inferred', source: 'protzen2014',
    ref: 'ch. 13, Fig. 13.15: the long-wall heads at Inkawasi (Lee)' },
  packing: { key: 'town:eave-packing', label: 'Stones and clay packed between the rafter feet', kind: 'part', evidence: 'choice', source: null,
    ref: 'closes the joint between plate and mat' },
  plate: { key: 'town:wall-plate', label: 'Wall plate on the outer head, its ends in the gables', kind: 'part', evidence: 'inferred', source: 'protzen2014',
    ref: 'ch. 13, after Lee 1988a: 14–18' },
  legs: { key: 'town:roof-legs', label: 'Leg frames on the inner ledges, carrying the ridge pole and purlins', kind: 'part', evidence: 'inferred', source: 'protzen2014',
    ref: 'ch. 13: tripods on the inner ledges (Bouchard, Lee)' },
  lashing: { key: 'town:roof-lashing', label: 'Cord lashings of the roof frame', kind: 'part', evidence: 'inferred', source: 'cobo1895',
    ref: 'Bk. 14 ch. 3: tied with cords, no nails' },
};
const CORD = { key: 'town:gable-cords', label: 'Cords tying the thatch to the gable pegs', kind: 'part', evidence: 'inferred', source: 'protzen2014',
  ref: 'ch. 13, after Lee 1988a: 14–18' };
// The retaining walls west of Pata Calle (../esplanade.mjs), in fieldstone:
// the first is recorded (Valer), the terraces below it are a choice.
const TERRACE = [
  { key: 'town:pata-wall', label: 'Retaining wall on the west side of Pata Calle', kind: 'part', evidence: 'inferred', source: 'valer2024',
    ref: 'p. 176: "un muro de contención al extremo oeste de la calle"', pattern: 'fieldstone' },
  { key: 'town:pata-terraces', label: 'Terrace walls below Pata Calle', kind: 'part', evidence: 'choice', source: 'protzen2014',
    ref: 'ch. 2: terraces descend from Pata Calle to the river', pattern: 'fieldstone' },
];
function retainingWalls(ground, groundAlbedo, groundEntry) {
  const walls = ground.walls?.() ?? [];
  if (!walls.length) return [];
  const pieces = walls.flatMap((w) => [{ g: w.geometry, id: w.index ? 2 : 1 }, ...(w.earth ? [{ g: w.earth, id: 3 }] : [])]);
  const geometry = mergeGeometries(pieces.map((p) => p.g));
  const count = geometry.attributes.position.count;
  const ids = new Uint16Array(count), albedo = new Float32Array(count * 3);
  const q = geometry.attributes.position.array;
  let o = 0;
  for (const p of pieces) {
    const m = p.g.attributes.position.count;
    ids.fill(p.id, o, o + m);
    for (let i = o; i < o + m; i++) albedo.set(p.id === 3 ? groundAlbedo(q[i * 3], q[i * 3 + 2]) : T.albedo.channelStone, i * 3);
    o += m;
  }
  return [{ name: 'town-terraces', label: 'Retaining walls', article: 'inca-town-of-ollantaytambo', evidence: 'inferred', geometry, albedo,
    features: { keys: [null, ...TERRACE, groundEntry], ids }, surface: 'plaster', collide: 'solid', footprint: 0.6, bias: 0.02,
    atlas: { texel: 0.1, k: 2 }, smooth: { radius: 2.4, vertical: 0.4 }, skyFootprint: 0.5 }];
}
const GROUND_ENTRY = { key: 'part:town-ground', label: 'Streets and courtyards', kind: 'part', evidence: 'measured' };
const EARTH = T.albedo.earth;
const PLAZA_EARTH = T.albedo.plazaEarth;

// Roof vertices carry only sky and bounce light (their sun comes from a
// shadow texture), so they can be coarser than walls.
const WALL_ROWS = [1.3, 2.6]; // m above the floor; see build()
const MAX_EDGE = { walls: 1.2, roofs: 2.5, timber: 5, fringe: 5 };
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

const rotY = (x, z, theta) => {
  const c = Math.cos(theta), s = Math.sin(theta);
  return [x * c + z * s, -x * s + z * c];
};

/** The frame of geometry given directly in scene x/z. */
export const SCENE_FRAME = { map: (x, z) => ({ x, z }), mapNormal: (x, z, nx, nz) => [nx, nz] };

/**
 * Collects geometry in block-local coordinates, then maps it into the scene.
 * `floor` is either a number (level, absolute metres) or 'terrain' (each
 * vertex is lifted by the ground height under it, for walls that follow the
 * slope). `feature` is the key of the feature layer entry the geometry
 * builds (null for typology); build() returns it per vertex. `claimed(x, z)`
 * tells the typological builders where surveyed features take over.
 */
export class Collector {
  constructor(ground, claimed = () => false, nearestWall = () => Infinity, { foot = FOOT } = {}) {
    this.hf = ground;
    // The worn foot of the walls: { height, colour } (a site's own stone may darken otherwise).
    this.foot = foot;
    this.claimed = claimed;
    this.nearestWall = nearestWall;
    this.items = { walls: [], roofs: [], timber: [], fringe: [] };
    // Where the life layer (./life.mjs) furnishes: houses and courtyards.
    this.anchors = [];
  }

  /**
   * `zones` (optional): { slices: [heights], classify(centroid, normal) }
   * marks faces, in the geometry's own frame before it is placed, that show
   * another material: classify returns { entry, colour } or null, where
   * entry describes the material for the feature table (a constant object).
   */
  add(kind, frame, geos, color, floor, feature = null, zones = null) {
    // The ichu fringe of the roofs is its own part (fewer sky rays).
    for (const g of [].concat(geos)) this.items[kind === 'roofs' && g.userData.fringe ? 'fringe' : kind].push({ frame, g, color, floor, feature, zones });
  }

  /**
   * Whether a block-local wall a→b runs along a traced wall (within `r` m).
   * `across` is the offset to the line of the facing wall across the street:
   * a traced wall clearly nearer that line belongs to the next block.
   */
  isTraced(frame, a, b, across = { x: 0, z: 0 }, r = 3) {
    return [0.15, 0.5, 0.85].every((t) => {
      const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
      const p = frame.map(x, z), q = frame.map(x + across.x, z + across.z);
      const d = this.nearestWall(p.x, p.z);
      return d < Math.min(r, this.nearestWall(q.x, q.z) + 1);
    });
  }

  /**
   * Leaves the clay cap off a compound wall where a building placed at `pl`
   * (length `L`, its back on the wall's outer face) roofs it over.
   */
  uncap(frame, pl, L) {
    const [ex, ez] = rotY(1, 0, pl.theta);
    const P0 = { x: pl.x, z: pl.z }, P1 = { x: pl.x + ex * L, z: pl.z + ez * L };
    for (const item of this.items.walls) {
      const c = item.g.userData.coping;
      if (!c || item.frame !== frame) continue;
      const l = dist(c.a, c.b), s = { x: (c.b.x - c.a.x) / l, z: (c.b.z - c.a.z) / l };
      if (Math.abs(s.x * ex + s.z * ez) < 0.98) continue;
      const off = (p) => Math.abs((p.x - c.a.x) * -s.z + (p.z - c.a.z) * s.x);
      if (off(P0) > 0.4 || off(P1) > 0.4) continue;
      const u0 = (P0.x - c.a.x) * s.x + (P0.z - c.a.z) * s.z, u1 = (P1.x - c.a.x) * s.x + (P1.z - c.a.z) * s.z;
      if (Math.max(u0, u1) < 0 || Math.min(u0, u1) > l) continue;
      item.g = coping({ ...c, skip: [...c.skip, [Math.min(u0, u1), Math.max(u0, u1)]] });
    }
  }

  /** Whether block-local (x, z) lies in an area a feature layer claims. */
  isClaimed(frame, x, z) {
    const p = frame.map(x, z);
    return this.claimed(p.x, p.z);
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
    const keys = [null];
    const geos = this.items[kind].map(({ frame, g, color, floor, feature, zones }) => {
      // Flat normals and vertex sharing are settled in the block frame, where
      // faces are exactly planar; the bilinear map then bends them slightly.
      // Walls are cut at the top of the worn foot band, and at fixed heights
      // above it so that every wall carries full rows of vertices: with only
      // the subdivision's diagonal splits, the floor bounce, which falls off
      // with height, showed as diamonds on shaded faces.
      // (Small pieces high on a wall, such as the eave masonry, may ask for a coarser `maxEdge`.)
      let sub = subdivide(kind === 'walls' ? sliceY(g, [this.foot.height, ...WALL_ROWS, ...(zones?.slices ?? [])]) : g, g.userData.maxEdge ?? MAX_EDGE[kind]);
      // Poles are round: their vertices are shared and their normals smooth;
      // so are the thatch's curved surfaces (./town/thatch.mjs) and the clay
      // caps of the wall heads (coping).
      if (kind === 'timber' || g.userData.smooth) sub = mergeVertices(sub, 1e-4);
      sub.computeVertexNormals();
      // Thatch: the pattern frame and age (`slope`) and an albedo factor (`tint`).
      const thatched = kind === 'roofs' || kind === 'fringe';
      if (thatched && !sub.attributes.slope) {
        const nn = sub.attributes.normal.array, f = new Float32Array((nn.length / 3) * 4);
        for (let i = 0; i < nn.length / 3; i++) f.set([nn[i * 3], nn[i * 3 + 2], 0.5, 0], i * 4);
        sub.setAttribute('slope', new THREE.BufferAttribute(f, 4));
      }
      if (thatched && !sub.attributes.tint) sub.setAttribute('tint', new THREE.BufferAttribute(new Float32Array(sub.attributes.position.count * 3).fill(1), 3));
      // Faces of another material keep their own vertices.
      const zoneOf = [null];
      if (zones) {
        const q = sub.attributes.position.array, nn = sub.attributes.normal.array;
        const z = new Float32Array(q.length / 3);
        for (let t = 0; t < q.length; t += 9) {
          const c = { x: (q[t] + q[t + 3] + q[t + 6]) / 3, y: (q[t + 1] + q[t + 4] + q[t + 7]) / 3, z: (q[t + 2] + q[t + 5] + q[t + 8]) / 3 };
          const zone = zones.classify(c, { x: nn[t], y: nn[t + 1], z: nn[t + 2] });
          let k = zoneOf.indexOf(zone);
          if (k < 0) k = zoneOf.push(zone) - 1;
          z.fill(k, t / 3, t / 3 + 3);
        }
        sub.setAttribute('zone', new THREE.BufferAttribute(z, 1));
      }
      sub = mergeVertices(sub, 1e-4);
      const zone = sub.attributes.zone?.array;
      const p = sub.attributes.position.array;
      const n = sub.attributes.normal.array;
      const local = Float32Array.from({ length: p.length / 3 }, (_, i) => p[i * 3 + 1]); // height above the floor
      const fa = sub.attributes.slope?.array;
      for (let i = 0; i < p.length; i += 3) {
        if (fa) { // the pattern frame bends with the block, keeping its length
          const j = (i / 3) * 4, len = Math.hypot(fa[j], fa[j + 1]);
          if (len > 1e-6) {
            const [fx, fz] = frame.mapNormal(p[i], p[i + 2], fa[j], fa[j + 1]);
            const m = len / (Math.hypot(fx, fz) || 1);
            fa[j] = fx * m; fa[j + 1] = fz * m;
          }
        }
        const [nx, nz] = frame.mapNormal(p[i], p[i + 2], n[i], n[i + 2]);
        const l = Math.hypot(nx, n[i + 1], nz);
        n[i] = nx / l; n[i + 1] /= l; n[i + 2] = nz / l;
        const m = frame.map(p[i], p[i + 2]);
        const base = floor === 'terrain' ? this.hf.heightAt(m.x, m.z) : floor;
        p[i] = m.x; p[i + 1] += base; p[i + 2] = m.z;
      }
      const col = new Float32Array(p.length);
      const tint = sub.attributes.tint?.array;
      // The underside of the thatch is the soot-blackened cane mat.
      const ids = new Uint16Array(p.length / 3);
      const keyOf = (k) => { if (k !== null && !keys.includes(k)) keys.push(k); return keys.indexOf(k); };
      for (let i = 0; i < col.length; i += 3) {
        const z = zone ? zoneOf[zone[i / 3]] : null;
        const c = z?.colour ?? (typeof color === 'function' ? color(local[i / 3]) : color);
        if (kind === 'roofs' && n[i + 1] < -0.2) col.set(TIMBER[1], i);
        else if (tint) col.set([c[0] * tint[i], c[1] * tint[i + 1], c[2] * tint[i + 2]], i);
        else if (kind === 'walls') col.set(footColour(c, local[i / 3], this.foot), i);
        else col.set(c, i);
        ids[i / 3] = keyOf(z ? z.entry : feature);
      }
      sub.setAttribute('color', new THREE.BufferAttribute(col, 3));
      sub.setAttribute('feature', new THREE.BufferAttribute(ids, 1));
      if (zone) sub.deleteAttribute('zone');
      if (sub.attributes.tint) sub.deleteAttribute('tint');
      return sub;
    });
    if (!geos.length) return null;
    const geometry = mergeGeometries(geos);
    // Pieces meet edge to vertex; split those edges so the seams survive
    // quantization (./tjunctions.mjs).
    closeTJunctions(geometry);
    const albedo = new Float32Array(geometry.attributes.color.array);
    const ids = new Uint16Array(geometry.attributes.feature.array);
    const slope = geometry.attributes.slope ? new Float32Array(geometry.attributes.slope.array) : null;
    geometry.deleteAttribute('color');
    geometry.deleteAttribute('feature');
    if (slope) geometry.deleteAttribute('slope');
    // Per-vertex feature: an index into `keys`, where 0 is the part itself.
    return { geometry, albedo, features: keys.length > 1 ? { keys, ids } : null, ...(slope ? { slope } : {}) };
  }
}

// Furnishing of walls (Protzen ch. 2 and 13; params in src/shared/params/town.js).
const DEG = Math.PI / 180;
const leanOf = (dims) => ({ outer: Math.tan(dims.batter.outer * DEG), inner: Math.tan(dims.batter.inner * DEG) });
const LEAN = leanOf(DIM);
const TOWN_LEAN = LEAN;
const NICHE = DIM.niche;

/**
 * `n` niches spread evenly over [from, to] along a wall (fewer if they would
 * crowd closer than their width plus 0.3 m).
 */
export function nicheRow(n, from, to, niche = NICHE) {
  const span = to - from;
  const k = Math.max(0, Math.min(n, Math.floor(span / (niche.width + 0.3))));
  return Array.from({ length: k }, (_, i) => ({ ...niche, at: from + ((i + 0.5) * span) / k }));
}

/** One niche in the middle of each stretch of wall between doors, where it fits. */
function nichesBetween(length, doors, niche = NICHE) {
  const cuts = [0, ...[...doors].sort((p, q) => p.at - q.at).flatMap((d) => [d.at - d.width / 2, d.at + d.width / 2]), length];
  const out = [];
  for (let i = 0; i < cuts.length; i += 2) {
    const [x0, x1] = [cuts[i], cuts[i + 1]];
    if (x1 - x0 >= niche.width + 0.6) out.push({ ...niche, at: (x0 + x1) / 2 });
  }
  return out;
}

/** Three square vents centred at `at`, just under the eave. */
export function ventsAt(at, eave, vent = DIM.vent) {
  return [-0.7, 0, 0.7].map((o) => ({ at: at + o, bottom: eave - 0.15 - vent, width: vent, height: vent }));
}

/**
 * A rectangular building in its own frame. Front wall at z'=depth; optional
 * back wall at z'=0 (otherwise the compound wall serves as its back).
 *
 * fit: what the building's walls carry, after the patterns Protzen records
 * for each type (ch. 2): { backNiches, endNiches (per end, per room),
 * frontNiches (one between doors), vents (three under the front eave),
 * gableWindow, gablePegs, rings: [positions along the front's outer face],
 * open: the long sides left open ('front', and 'back' where frontBoth), a
 * three-walled wayrana, the wall plate spanning the opening between the
 * gables; pillars: [{ side, at, size, height }] square stone pillars in an
 * open side, `at` along it from the room's start; legs: false, no leg
 * frames on the ledges }.
 *
 * dims: the dimensions this building takes from the registry (walls'
 * batter, niches, pegs, vents, gable windows, rings, the roof's frame), the
 * town's (src/shared/params/town.js) unless a site gives its own.
 */
export function building({ L, depth, eave, roof, foundation, front = [], back = null, frontBoth = false, divider = null,
  thickness = DIM.inner, pitch = PITCH, fit = {}, backFace = null, seed = 0, look = roofLook(seed, 0), dims = DIM }) {
  const t = thickness;
  const D = dims;
  const LEAN = D === DIM ? TOWN_LEAN : leanOf(D);
  const open = new Set(fit.open ?? []);
  const TAN = Math.tan(pitch);
  const walls = [];
  // Niches as built, for the life layer: { at, sill, width, height } along a→b, opening on the face `thickness` in.
  const niches = [];
  // Stone pegs between neighbouring niches on the inner face (Protzen, house C), unless a door or a divider parts them.
  const wall = (o) => {
    const ns = [...(o.niches ?? [])].sort((p, q) => p.at - q.at);
    const pegs = ns.slice(1).map((n, i) => ({ at: (ns[i].at + n.at) / 2, y: n.sill + D.peg.between, face: 'inner', length: D.peg.projection, radius: D.peg.diameter / 2 }))
      .filter((pg) => !(o.doors ?? []).some((d) => Math.abs(d.at - pg.at) < d.width / 2 + 0.2) && pg.at > 0.3 && !o.parted?.(pg.at));
    if (ns.length) niches.push({ a: o.a, b: o.b, inward: o.inward, thickness: o.thickness, niches: ns, pegs });
    return shapeWall({ ...o, pegs: [...(o.pegs ?? []), ...pegs] });
  };
  const gable = roof === 'gable' ? (depth / 2) * TAN : 0;
  const hasBack = !!(back || frontBoth);
  const z0 = hasBack ? 0 : 0.05; // keep clear of the compound wall's face
  const batter = { outer: LEAN.outer, inner: LEAN.inner };
  const common = { thickness: t, floor: 0, height: eave, foundation, batter };

  // End (gable) walls run from z0 to depth; their ends draw in where the
  // battered front and back walls meet them. Niches in each room.
  const rooms = divider ? [[t, depth / 2 - divider.thickness / 2], [depth / 2 + divider.thickness / 2, depth - t]]
    : [[hasBack ? t : 0.05, depth - t]];
  // Per-end niche counts and doors: a number applies to both ends.
  const perEnd = (v, k) => (Array.isArray(v) ? v[k] : v) ?? 0;
  const endDoors = (k) => (fit.endDoors?.[k] ?? []).map((d) => ({ ...d, at: d.at + (hasBack ? t : 0.05) - z0 }));
  const endNiches = (k) => (endDoors(k).length
    ? nichesBetween(depth - z0 - t, endDoors(k), D.niche).filter((n) => n.at > (hasBack ? t : 0) + 0.3)
    : rooms.flatMap(([r0, r1]) => nicheRow(perEnd(fit.endNiches, k), r0 - z0 + 0.3, r1 - z0 - 0.3, D.niche)));
  const windows = [];
  if (fit.gableWindow && gable > 1.5) {
    const W = D.gableWindow;
    const offsets = divider ? [-(divider.thickness / 2 + W.width / 2 + 0.25), divider.thickness / 2 + W.width / 2 + 0.25] : [0];
    for (const o of offsets) {
      const top = eave + gable - (Math.abs(o) + W.width / 2) * TAN - 0.35;
      if (top - W.height > eave + 0.2) windows.push({ at: depth / 2 + o - z0, bottom: top - W.height, width: W.width, height: W.height });
    }
  }
  const gablePegs = [];
  if (fit.gablePegs && gable > 0) {
    const run = depth / 2, step = D.peg.gableSpacing * Math.cos(pitch);
    for (let x = step / 2; x < run - 0.2; x += step) {
      for (const along of [x, depth - x]) {
        const y = eave + Math.min(along, depth - along) * TAN - 0.25;
        gablePegs.push({ at: along - z0, y, face: 'outer', length: D.peg.projection, radius: D.peg.diameter / 2 });
      }
    }
  }
  const parted = divider ? (at) => Math.abs(at + z0 - depth / 2) < divider.thickness / 2 + 0.2 : null;
  const endWall = (x, inward, k) => wall({ ...common, a: { x, z: z0 }, b: { x, z: depth }, inward, gable, parted,
    taper: [hasBack ? LEAN.outer : 0, LEAN.outer], doors: endDoors(k), niches: endNiches(k), holes: windows, pegs: gablePegs });
  walls.push(...endWall(0, { x: 1, z: 0 }, 0), ...endWall(L, { x: -1, z: 0 }, 1));

  const runLength = L - 2 * t;
  const frontFit = (doors) => ({
    doors,
    niches: fit.frontNiches ? nichesBetween(runLength, doors, D.niche) : [],
    holes: fit.vents ? ventsAt(runLength / 2, eave, D.vent) : [],
    rings: (fit.rings ?? []).map((at) => ({ at, y: D.ring, face: 'outer' })),
  });
  if (!open.has('front')) walls.push(...wall({ ...common, a: { x: t, z: depth }, b: { x: L - t, z: depth }, inward: { x: 0, z: -1 }, ...frontFit(front) }));
  if (hasBack && !open.has('back')) {
    const backDoors = frontBoth ? back?.doors ?? front : back.doors ?? [];
    walls.push(...wall({ ...common, a: { x: t, z: 0 }, b: { x: L - t, z: 0 }, inward: { x: 0, z: 1 },
      ...(frontBoth ? frontFit(backDoors) : { doors: backDoors, niches: nicheRow(fit.backNiches ?? 0, 0.6, runLength - 0.6, D.niche) }) }));
  }
  if (divider) {
    // The party wall carried up to the ridge, built as two halves back to
    // back so that each room's face carries its row of niches.
    const dz = depth / 2 - divider.thickness / 2;
    const n = nicheRow(fit.backNiches ?? 0, 0.6, runLength - 0.6, D.niche);
    for (const dir of [-1, 1]) {
      walls.push(...wall({ ...common, batter: null, thickness: divider.thickness / 2, height: eave + dz * TAN,
        a: { x: t, z: depth / 2 }, b: { x: L - t, z: depth / 2 }, inward: { x: 0, z: dir }, niches: n }));
    }
  }
  // Roofs rest on the wall heads, which the batter draws in by eave × tan.
  // Each long-wall head is rebated, with a plate on its outer half and the
  // rafters notched over the plate, so the mat lies `S.raise` above the
  // wall's eave over its outer face (./town/shapes.mjs, eaveSection; the
  // frame and its evidence in src/shared/params/town.js, roof).
  const lean = eave * LEAN.outer;
  const top = (w) => w - eave * (LEAN.outer - LEAN.inner); // wall thickness at the head
  // The back is the building's own wall or a compound wall (`backFace` thick).
  const backT = hasBack ? t : backFace;
  const R = D.roof;
  const S = eaveSection({ eave, pitch, ledge: R.ledge, plate: R.plate, rafter: R.rafterDiameter });
  // Square pillars in an open side, up under the wall plate.
  for (const pl of fit.pillars ?? []) {
    const back = pl.side === 'back', zo = back ? lean : depth - lean, x = t + pl.at;
    walls.push(...shapeWall({ a: { x: x - pl.size / 2, z: zo }, b: { x: x + pl.size / 2, z: zo }, inward: { x: 0, z: back ? 1 : -1 },
      thickness: pl.size, floor: 0, height: pl.height ?? S.kerb, foundation }));
  }
  const mat = eave + S.raise;
  // The thatch (./town/thatch.mjs): pieces flagged userData.fringe (the cut
  // eave, ridge caps, straws) are collected as their own kind (Collector.add).
  // (The underside takes extra rows of vertices just inside the heads and the gables.)
  const slab = { eave: mat, pitch, overhang: R.overhang, thickness: R.thatch, look, seed,
    under: { rows: [S.plate.in + 0.05, Math.max(top(t), backT ? top(backT) : 0) + 0.05], ends: t + 0.03 } };
  const frame = { eave: mat, pitch, overhang: R.overhang, spacing: R.rafterSpacing, rafter: R.rafterDiameter, ridgePole: R.ridgePole,
    plates: { y: S.plate.y, r: S.plate.r }, lash: R.lashing };
  const roofs = [], timber = [], cords = [], capCords = [];
  const heads = [], plates = [], legs = [], lashings = [];
  const head = (o) => heads.push(...eaveHead({ eave, section: S, ...o }));
  // Swapping x and z mirrors: turn the triangles back outwards.
  const swapXZ = (g) => {
    const q = g.attributes.position.array;
    for (let i = 0; i < q.length; i += 3) [q[i], q[i + 2]] = [q[i + 2], q[i]];
    for (let i = 0; i < q.length; i += 9) for (let k = 0; k < 3; k++) [q[i + 3 + k], q[i + 6 + k]] = [q[i + 6 + k], q[i + 3 + k]];
    return g;
  };
  const wF = top(t), wB = backT ? top(backT) : 0;
  const keep = (f) => { timber.push(...f.timber); plates.push(...f.plates); legs.push(...f.legs); lashings.push(...f.cords); };
  if (roof === 'gable') {
    const span = depth - 2 * lean;
    const r = gableRoof({ length: L, span, ...slab });
    roofs.push(...[...r.thatch, ...r.detail].map((g) => g.translate(0, 0, lean)));
    capCords.push(...r.cords.map((g) => g.translate(0, 0, lean)));
    // Cords from each gable peg round the thatch edge and onto its top
    // (src/shared/params/town.js, roof.cord): from the peg's tip out under the
    // verge, up its face, over the rounded edge and a hand's breadth onto the top.
    const [go, rv] = look.verge;
    for (const pg of gablePegs) {
      const z = pg.at + z0;
      for (const [x0, sx, atEnd] of [[0, 1, false], [L, -1, true]]) {
        const v = r.verge(z - lean, atEnd);
        const base = x0 + sx * pg.y * LEAN.outer; // the battered outer face at the peg
        const pts = [[base - sx * 0.17, pg.y - 0.02], [x0 - sx * (go + 0.02), v.under - 0.03], [x0 - sx * (go + 0.02), v.edge + 0.01],
          [x0 - sx * (go - rv), v.rim + 0.02], [x0 + sx * 0.25, v.top + 0.02]]
          .map(([x, y]) => new THREE.Vector3(x, y, z));
        for (let k = 0; k + 1 < pts.length; k++) cords.push(pole(pts[k], pts[k + 1], R.cord, 3));
      }
    }
    // Legs stand on both ledges; not where a party wall rises to the ridge.
    const [ls, ld] = R.legs;
    const f = gableFrame({ ...frame, foot: r.soffit + 0.04, span, length: L, x0: t + 0.2, x1: L - t - 0.2,
      plates: { ...frame.plates, in: [backT ? S.plate.in : null, S.plate.in], ends: t },
      legs: backT && !divider && !open.size && fit.legs !== false ? { y: eave, risers: [wB / 2, wF / 2], spacing: ls, radius: ld / 2, purlin: R.purlin } : null });
    for (const k of ['timber', 'plates', 'legs', 'cords']) f[k] = f[k].map((g) => g.translate(0, 0, lean));
    keep(f);
    if (!open.has('front')) head({ x0: t, x1: L - t, zo: depth - lean, dz: -1, width: wF });
    if (backT && !open.has('back')) head({ x0: t, x1: L - t, zo: lean, dz: 1, width: wB });
  } else if (roof === 'hip') {
    const r = hipRoof({ length: L - 2 * lean, span: depth - 2 * lean, ...slab });
    roofs.push(...[...r.thatch, ...r.detail].map((g) => g.translate(lean, 0, lean)));
    capCords.push(...r.cords.map((g) => g.translate(lean, 0, lean)));
    const f = hipFrame({ ...frame, foot: r.soffit + 0.04, length: L - 2 * lean, span: depth - 2 * lean, plates: { ...frame.plates, in: S.plate.in } });
    for (const k of ['timber', 'plates', 'legs', 'cords']) f[k] = f[k].map((g) => g.translate(lean, 0, lean));
    keep(f);
    // Heads on all four walls: the long ones end to end, the ends between
    // them. (The heads' outer edges are drawn in by `lean` at the top.)
    head({ x0: lean, x1: L - lean, zo: depth - lean, dz: -1, width: wF });
    if (backT) head({ x0: lean, x1: L - lean, zo: lean, dz: 1, width: wB });
    const z0h = lean + (backT ? wB / 2 : 0), z1h = depth - lean - wF / 2;
    for (const [zo, dz] of [[lean, 1], [L - lean, -1]]) {
      heads.push(...eaveHead({ eave, section: S, x0: z0h, x1: z1h, zo, dz, width: wF,
        packing: [lean + (backT ? S.plate.in : 0), depth - lean - S.plate.in] }).map(swapXZ));
    }
  }
  return { walls, heads, roofs, timber, plates, legs, lashings, cords, capCords, niches };
}

const evenly = (length, count, spec) =>
  Array.from({ length: count }, (_, i) => ({ ...spec, at: (length * (i + 1)) / (count + 1) }));

/**
 * Adds a building placed at `pl` in `frame`. Typological buildings (no
 * `feature`) are left out where a feature layer claims their centre or a
 * corner. `floor` overrides the level taken from the ground; failing that, a
 * hall entered by a gate (`spec.gateAt`, the street point outside it in
 * scene x/z) stands at the street's level plus the sill.
 * A site's own buildings may give `spec.dims` (building()), `spec.entries`
 * (feature entries for the pieces: walls, roofs, timber, head, packing,
 * plate, legs, lashing, cords, capCords; each defaults to `feature`, and the
 * eave's pieces failing that to the town's) and `spec.zones` (faces of the
 * walls in another material, as Collector.add takes them).
 */
export function addBuilding(col, frame, pl, spec, color, feature = null, floor = null) {
  const probes = [[0.5, 0.5], [0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) => rotY(u * spec.L, v * spec.depth, pl.theta));
  if (!feature && probes.some(([x, z]) => col.isClaimed(frame, pl.x + x, pl.z + z))) return;
  const site = col.ground(frame, pl, spec.L, spec.depth);
  const level = floor ?? (spec.gateAt ? col.hf.heightAt(spec.gateAt.x, spec.gateAt.z) + DIM.gate.sill : site.floor);
  const where = frame.map(pl.x, pl.z);
  const seed = Math.round(where.x * 13.1) * 7919 + Math.round(where.z * 5.3);
  const age = roofAge(where), thatch = thatchColour(age);
  const b = building({ ...spec, foundation: site.foundation + (level - site.floor), seed, look: roofLook(seed, age, thatch) });
  const put = (g) => place(g, pl);
  const E = spec.entries ?? {};
  col.add('walls', frame, b.walls.map(put), color, level, E.walls ?? feature, spec.zones);
  col.add('roofs', frame, b.roofs.map(put), roofColour(spec, b, thatch), level, E.roofs ?? feature);
  col.add('timber', frame, b.timber.map(put), TIMBER[0], level, E.timber ?? feature);
  // The eave: rebated heads, packing, plates, legs and lashings.
  const kerbs = b.heads.filter((g) => g.userData.part === 'kerb'), packs = b.heads.filter((g) => g.userData.part === 'packing');
  col.add('walls', frame, kerbs.map(put), color, level, E.head ?? feature ?? EAVE.head);
  col.add('walls', frame, packs.map(put), color, level, E.packing ?? feature ?? EAVE.packing);
  col.add('timber', frame, b.plates.map(put), TIMBER[0], level, E.plate ?? feature ?? EAVE.plate);
  if (b.legs.length) col.add('timber', frame, b.legs.map(put), TIMBER[0], level, E.legs ?? feature ?? EAVE.legs);
  col.add('timber', frame, b.lashings.map(put), THATCH[0].map((v) => v * 0.8), level, E.lashing ?? feature ?? EAVE.lashing);
  // A compound wall behind the building loses its clay cap under the roof.
  if (spec.backFace) col.uncap(frame, pl, spec.L);
  if (b.cords.length) col.add('timber', frame, b.cords.map(put), THATCH[0], level, E.cords ?? feature ?? CORD);
  if (b.capCords.length) col.add('timber', frame, b.capCords.map(put), THATCH[0].map((v) => v * 0.7), level, E.capCords ?? feature ?? CAP_CORD);
  // The building's frame for the life layer: x' along the length, z' from
  // the back (or the compound wall's outer face, `backFace` in) to the front
  // face at z' = depth. Doors count from x' = thickness.
  const t = spec.thickness ?? DIM.inner;
  col.anchors.push({
    type: 'house', use: spec.use ?? 'house', feature, level, L: spec.L, depth: spec.depth, t,
    back: spec.backFace ?? (spec.back || spec.frontBoth ? t : 0.05),
    front: spec.front ?? [], backDoors: spec.frontBoth ? spec.back?.doors ?? spec.front ?? [] : spec.back?.doors ?? [],
    frontBoth: !!spec.frontBoth, divider: spec.divider?.thickness ?? 0, rings: spec.fit?.rings ?? [],
    // Niches in the building frame: a point inside the recess on its floor, the direction it opens to, its size.
    niches: b.niches.flatMap(({ a, b: e, inward, thickness, niches }) => {
      const l = Math.hypot(e.x - a.x, e.z - a.z), sx = (e.x - a.x) / l, sz = (e.z - a.z) / l;
      return niches.map((n) => ({ x: a.x + sx * n.at + inward.x * (thickness - 0.13), z: a.z + sz * n.at + inward.z * (thickness - 0.13),
        open: { x: -inward.x, z: -inward.z }, sill: n.sill, width: n.width, height: n.height }));
    }),
    // Pegs between the niches: the point on the wall face at the peg's height, and the way it points.
    pegs: b.niches.flatMap(({ a, b: e, inward, thickness, pegs }) => {
      const l = Math.hypot(e.x - a.x, e.z - a.z), sx = (e.x - a.x) / l, sz = (e.z - a.z) / l;
      return pegs.map((pg) => ({ x: a.x + sx * pg.at + inward.x * thickness, z: a.z + sz * pg.at + inward.z * thickness, y: pg.y, out: { x: inward.x, z: inward.z } }));
    }),
    map: (x, z) => { const [a, c] = rotY(x, z, pl.theta); return frame.map(a + pl.x, c + pl.z); },
  });
}

/**
 * Faces of a compound wall a→b that show dressed stone: the outer face up to
 * `base` (the block's dressed base, where the registry leaves it bare), and
 * every face of its double-jambed gateways (left bare in any case).
 */
export function streetFaces({ a, b, inward, doors = [], base = 0 }) {
  const l = dist(a, b), s = { x: (b.x - a.x) / l, z: (b.z - a.z) / l };
  const gates = doors.filter((d) => d.doubleJamb);
  const exposed = DIM.wall.baseExposed && base > 0;
  return {
    slices: [...(exposed ? [base] : []), ...gates.map((d) => d.height + 0.3)],
    classify(c, n) {
      const along = (c.x - a.x) * s.x + (c.z - a.z) * s.z;
      for (const d of gates) {
        if (Math.abs(along - d.at) < (d.width + 0.5) / 2 + 0.01 && c.y < d.height + 0.31 && c.y > -0.3) return STONE.gate;
      }
      if (exposed && c.y < base && n.x * inward.x + n.z * inward.z < -0.6) return STONE.base;
      return null;
    },
  };
}

/** Height of a block's dressed base: constant in a block, varying between blocks. */
export const baseHeight = (block) => DIM.wall.baseHeight[0] + rand(block * 17 + 11) * (DIM.wall.baseHeight[1] - DIM.wall.baseHeight[0]);

/** Compound wall along block-local points a→b, following the ground. */
function addCompoundWall(col, frame, a, b, inward, thickness, doors, color, extra = {}, base = 0) {
  if (dist(a, b) < 0.2) return;
  if (col.isClaimed(frame, (a.x + b.x) / 2 + inward.x * thickness / 2, (a.z + b.z) / 2 + inward.z * thickness / 2)) return;
  // A traced wall along the same line takes its place.
  const c = { x: inward.x * thickness / 2, z: inward.z * thickness / 2 };
  const across = { x: -inward.x * (STREET_WIDTH + thickness), z: -inward.z * (STREET_WIDTH + thickness) };
  if (col.isTraced(frame, { x: a.x + c.x, z: a.z + c.z }, { x: b.x + c.x, z: b.z + c.z }, across)) return;
  const batter = extra.batter ?? LEAN;
  col.add('walls', frame, wall({ a, b, inward, thickness, floor: 0, height: DIM.perimeter.height, foundation: 0.3, doors,
    batter: LEAN, ...extra }), color, 'terrain', null, base >= 0 ? streetFaces({ a, b, inward, doors, base }) : null);
  col.add('walls', frame, coping({ a, b, inward, thickness, height: DIM.perimeter.height, batter }), color.map((v) => v * 0.85), 'terrain');
}

/**
 * A cap of clay over the head of a free-standing wall, a little proud of
 * both faces, so the rain runs off (modelling choice; no evidence at the
 * site). Under roofs it is hidden in the thatch. It is laid by hand: a
 * rounded crown whose height and overhang wander along the wall, so the
 * wall head does not read as a ruled edge against the sky. Its normals are
 * smooth (the crown is round, and its small faces keep vertex light).
 * `skip`: stretches [from, to] (m along a→b) left uncapped, under roofs.
 */
export function coping({ a, b, inward, thickness, height, batter, skip = [] }) {
  const h = DIM.wall.coping, L = dist(a, b);
  const c0 = height * (batter?.outer ?? 0), c1 = thickness + height * (batter?.inner ?? 0);
  const seed = Math.round(a.x * 7.3 + a.z * 13.1 + b.x * 3.7 + b.z * 5.9);
  const ph = [0, 1, 2, 3, 4, 5].map((k) => rand(seed * 11 + k) * 2 * Math.PI);
  // Smooth wander along the wall, in [-1, 1].
  const wave = (s, k) => 0.6 * Math.sin(s / 1.7 + ph[k]) + 0.4 * Math.sin(s / 0.63 + ph[k + 1]);
  const y0 = height - 0.03;
  // Cross-section, outer edge to inner edge: (fraction across, fraction of crown height).
  const prof = [[0, 0], [0.04, 0.45], [0.16, 0.82], [0.5, 1], [0.84, 0.82], [0.96, 0.45], [1, 0]];
  const n = prof.length;
  const ring = (s) => {
    const t = s / L;
    const p = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
    const crown = h * (1 + 0.28 * wave(s, 0));
    const lip = 0.05 + 0.02 * wave(s, 2);
    const shift = 0.015 * wave(s, 4);
    const lo = c0 - lip + shift, hi = c1 + lip + shift;
    return prof.map(([f, k]) => new THREE.Vector3(p.x + inward.x * (lo + f * (hi - lo)), y0 + k * crown, p.z + inward.z * (lo + f * (hi - lo))));
  };
  // The stretches to cap: [0, L] less the skipped ones.
  let runs = [[0, L]];
  for (const [u0, u1] of skip) runs = runs.flatMap(([s0, s1]) => [[s0, Math.min(s1, u0)], [Math.max(s0, u1), s1]]).filter(([s0, s1]) => s1 - s0 > 0.05);
  const pts = [];
  const quad = (w, x, y, z) => pts.push(w, x, y, w, y, z);
  for (const [s0, s1] of runs) {
    const m = Math.max(1, Math.ceil((s1 - s0) / 0.45));
    const rings = Array.from({ length: m + 1 }, (_, i) => ring(s0 + ((s1 - s0) * i) / m));
    for (let i = 0; i < m; i++) {
      const r = rings[i], q = rings[i + 1];
      for (let j = 0; j < n - 1; j++) quad(r[j], r[j + 1], q[j + 1], q[j]);
      quad(r[n - 1], r[0], q[0], q[n - 1]); // underside
    }
    // End caps, fanned from the middle of the base.
    for (const [r, flip] of [[rings[0], false], [rings[m], true]]) {
      const c = r[0].clone().add(r[n - 1]).multiplyScalar(0.5);
      for (let j = 0; j < n - 1; j++) flip ? pts.push(c, r[j], r[j + 1]) : pts.push(c, r[j + 1], r[j]);
    }
  }
  // Faces wind outward whichever side of a→b the wall's inside lies.
  if ((b.z - a.z) * inward.x - (b.x - a.x) * inward.z > 0) for (let i = 0; i < pts.length; i += 3) [pts[i + 1], pts[i + 2]] = [pts[i + 2], pts[i + 1]];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pts.flatMap((v) => [v.x, v.y, v.z])), 3));
  g.userData.smooth = true;
  g.userData.coping = { a, b, inward, thickness, height, batter, skip };
  return g;
}

/**
 * `count` doorways spaced evenly along a front `run` long (between its end
 * walls); fewer where the wall between two of them would be narrower than
 * `kancha.pier`.
 */
function doorsAlong(run, count, spec) {
  let n = count;
  while (n > 1 && run / (n + 1) - spec.width < DIM.kancha.pier) n--;
  return evenly(run, n, spec);
}

/** Middles of the walls between neighbouring doorways. */
const piersOf = (doors) => doors.slice(1).map((d, i) => (doors[i].at + d.at) / 2);

/** The pier nearest the middle of a front; beside the doorway if there is one. */
function middlePier(run, doors) {
  const piers = piersOf(doors);
  if (!piers.length) return (doors[0].at - doors[0].width / 2) / 2;
  return piers.reduce((p, q) => (Math.abs(q - run / 2) < Math.abs(p - run / 2) ? q : p));
}

/**
 * A block of two kanchas, west and east, sharing a party wall, after the
 * standard kancha of block 7 (Protzen ch. 2, Fig. 2.13). Houses B (north) and
 * D (south) stand against the compound walls; hall A (behind the gate) and
 * the two-storey house C (over the party wall) run between the fronts of B
 * and D. Beyond the ends of B and D, behind the end walls of A and C, lie the
 * four corner courts, reached from the central court by narrow passages.
 * The spans follow the block's size: A and C with its width, B and D with
 * its depth (`kancha.block`), so that a shallow block has narrower houses
 * rather than shorter ones, and every kancha keeps the standard's doorways
 * and niches (ch. 13).
 */
function kanchaBlock(col, frame, seed) {
  const { W, D } = frame;
  const T = DIM.perimeter.thickness, P = DIM.party, t = DIM.inner, K = DIM.kancha, g = K.passage;
  // One clay for the block's street faces; a building inside now and then
  // in the other (modelling choice: how the two clays were used is unknown).
  const block = Math.floor(seed / 7);
  const clay = rand(block * 31 + 3) < 0.5 ? 0 : 1;
  const colors = [PLASTER[clay], PLASTER[clay]];
  const inner = (k) => PLASTER[rand(seed * 2 + k) < 0.25 ? 1 - clay : clay];
  const base = baseHeight(block);
  const half = W / 2;

  const kW = W / K.block[0], kD = D / K.block[1];
  const clamp = (v) => Math.min(DIM.spanB, Math.max(DIM.spanMin, v));
  const spanBD = clamp(K.spanBD * kD), spanA = clamp(DIM.spanA * kW);
  const spanC = Math.min(DIM.spanB, DIM.spanC * kW), tC = DIM.upperWall;
  const depthA = T + spanA + t, depthB = T + spanBD + t, halfC = P / 2 + spanC + tC;
  // A and C run from the line of B's front wall to that of D's; where a deep
  // block would make them longer than `maxLength`, the corner courts take
  // the rest.
  const lenNS = Math.min(DIM.maxLength, D - 2 * (T + spanBD));
  const zS = -D / 2 + lenNS / 2, zN = -D / 2 - lenNS / 2; // south and north ends of A and C
  const lenEW = half - depthA - halfC - 2 * g; // B and D
  const hasC = lenNS >= 2 * halfC, hasBD = lenEW >= depthB;

  // Hall A's court front: two wide openings either side of one pier (ch. 2),
  // with a wall of `kancha.pier` at each end. Where the block is too shallow
  // for them there is no hall and the gate opens straight into the court
  // (research 2026-12-08 entrances, 4.3).
  const runA = lenNS - 2 * t, endA = K.pier, pierA = K.hallPier;
  const nA = 2, wA = (runA - 2 * endA - (nA - 1) * pierA) / nA;
  const hallA = lenNS >= depthA && wA >= DIM.gate.directBelow;
  // The gate opens into the south end of A, by its side door (Fig. 2.13).
  const zGate = hallA ? zS - t - K.gate : -D / 2;

  // The compound walls are the back walls of A, B and D, so they carry those
  // buildings' niches and vents (Protzen ch. 2): six niches and three vents
  // behind B and D, six niches behind A, north of the gate.
  const backs = { s0: { niches: [], holes: [] }, s1: { niches: [], holes: [] }, n0: { niches: [], holes: [] }, n1: { niches: [], holes: [] } };
  if (hasBD) {
    for (const [k, x0] of [[0, depthA + g], [1, half + halfC + g]]) {
      const xs = nicheRow(6, x0 + t + 0.6, x0 + lenEW - t - 0.6).map((n) => n.at);
      const centre = x0 + lenEW / 2;
      // South walls run +x from 0 (west) or half (east); north walls run -x from half or W.
      const south = backs[`s${k}`], north = backs[`n${k}`];
      const sAt = (x) => x - (k ? half : 0), nAt = (x) => (k ? W : half) - x;
      south.niches.push(...xs.map((x) => ({ ...NICHE, at: sAt(x) })));
      north.niches.push(...xs.map((x) => ({ ...NICHE, at: nAt(x) })));
      south.holes.push(...ventsAt(sAt(centre), DIM.eave));
      north.holes.push(...ventsAt(nAt(centre), DIM.eave));
    }
  }
  // Compound walls: south and north full width (in halves, so that each
  // kancha can be claimed), west and east between them. Outer faces lean
  // in; the ends at the block's corners draw in with the walls they meet.
  const o = LEAN.outer;
  addCompoundWall(col, frame, { x: 0, z: 0 }, { x: half, z: 0 }, { x: 0, z: -1 }, T, [], colors[0], { ...backs.s0, taper: [o, 0] }, base);
  addCompoundWall(col, frame, { x: half, z: 0 }, { x: W, z: 0 }, { x: 0, z: -1 }, T, [], colors[1], { ...backs.s1, taper: [0, o] }, base);
  addCompoundWall(col, frame, { x: W, z: -D }, { x: half, z: -D }, { x: 0, z: 1 }, T, [], colors[1], { ...backs.n1, taper: [o, 0] }, base);
  addCompoundWall(col, frame, { x: half, z: -D }, { x: 0, z: -D }, { x: 0, z: 1 }, T, [], colors[0], { ...backs.n0, taper: [0, o] }, base);
  // West and east walls run north→south; positions along them are -T - z.
  const gateAt = -T - zGate, gw = DIM.gate.width / 2 + 0.55;
  const aNiches = hallA ? nicheRow(6, gateAt + gw, -T - zN - t - 0.4) : [];
  const gate = [{ ...DIM.gate, at: gateAt }];
  addCompoundWall(col, frame, { x: 0, z: -T }, { x: 0, z: -D + T }, { x: 1, z: 0 }, T, gate, colors[0], { niches: aNiches }, base);
  addCompoundWall(col, frame, { x: W, z: -T }, { x: W, z: -D + T }, { x: -1, z: 0 }, T, gate, colors[1], { niches: aNiches }, base);
  // Party wall, interrupted where house C stands over it. It belongs to both
  // kanchas, so both faces lean in by half the batter (modelling choice).
  const party = (z1, z2) => addCompoundWall(col, frame, { x: half - P / 2, z: z1 }, { x: half - P / 2, z: z2 }, { x: 1, z: 0 }, P, [], colors[0],
    { batter: { outer: o / 2, inner: -o / 2 } }, -1);
  if (hasC) { party(-T, zS); party(zN, -D + T); } else party(-T, -D + T);

  if (hallA) {
    // A: open entrance halls with two wide openings, a stone ring on the
    // pier, a niche at each end of the front, two niches and a narrow door to the
    // corner court in the south wall, three in the north wall (Protzen ch. 2,
    // Figs. 2.24, 2.25); a hipped roof, as no gable survives (ch. 2).
    const step = wA + pierA;
    const openings = Array.from({ length: nA }, (_, i) => ({ at: endA + wA / 2 + i * step, width: wA, topWidth: wA * 0.95, height: 2.5 }));
    const rings = Array.from({ length: nA - 1 }, (_, i) => endA + wA + pierA / 2 + i * step);
    const narrow = [{ at: (depthA - t) / 2, width: 0.8, topWidth: 0.65, height: 2.0 }]; // size: modelling choice
    const fitA = (southFirst) => ({ frontNiches: true, rings,
      endNiches: southFirst ? [2, 3] : [3, 2], endDoors: southFirst ? [narrow, []] : [[], narrow] });
    const specA = { L: lenNS, depth: depthA, eave: DIM.eave, roof: 'hip', front: openings, use: 'hall', backFace: T };
    addBuilding(col, frame, { theta: Math.PI / 2, x: 0, z: zS }, { ...specA, fit: fitA(true), gateAt: frame.map(-0.6, zGate) }, inner(0));
    addBuilding(col, frame, { theta: -Math.PI / 2, x: W, z: zN }, { ...specA, fit: fitA(false), gateAt: frame.map(W + 0.6, zGate) }, inner(1));
  }
  if (hasC) {
    // C: two storeys over the party wall, three doors to each court with
    // niches beside them and two stone rings between, eight niches along the
    // party wall in each room, two in each gable and a window under the apex.
    const run = lenNS - 2 * tC;
    const front = doorsAlong(run, K.doors[1], { ...DIM.door, height: 2.2 });
    const specC = {
      L: lenNS, depth: 2 * halfC, thickness: tC, eave: DIM.eaveC, roof: 'gable', frontBoth: true, front,
      divider: { thickness: P },
      fit: { backNiches: 8, endNiches: 2, frontNiches: true, gableWindow: true, gablePegs: true, rings: piersOf(front) },
    };
    addBuilding(col, frame, { theta: Math.PI / 2, x: half - halfC, z: zS }, specC, inner(2));
  }
  if (hasBD) {
    // B (north) and D (south) in each kancha: two doors to the court
    // flanked by niches, three vents under the eave and a stone ring at the
    // middle of the front, three niches and a window in each gable, pegs
    // along the gables (Protzen ch. 2, Figs. 2.19-2.21).
    const run = lenEW - 2 * t;
    const doors = doorsAlong(run, K.doors[0], DIM.door);
    const specB = { L: lenEW, depth: depthB, eave: DIM.eave, roof: 'gable', front: doors, backFace: T,
      fit: { endNiches: 3, frontNiches: true, vents: true, gableWindow: true, gablePegs: true, rings: [middlePier(run, doors)] } };
    for (const [k, x0] of [[0, depthA + g], [1, half + halfC + g]]) {
      addBuilding(col, frame, { theta: 0, x: x0, z: -D }, specB, inner(3 + k));
      addBuilding(col, frame, { theta: Math.PI, x: x0 + lenEW, z: 0 }, specB, inner(5 + k));
    }
  }
}

/**
 * A deep northern block (rows over 60 m): two compounds, west and east, either
 * side of a north–south alley with a channel (Protzen, Epilogue, blocks 18 and
 * 20). In each, three buildings in the northern part around a court entered by
 * a gate from the long street straight into the court (no hall A; G&M
 * pp. 184–187 for the type), and to the south an open walled yard reached
 * past the ends of the southern house. Footprints are modelling choices.
 */
function northBlock(col, frame, seed) {
  const { W, D } = frame;
  const T = DIM.perimeter.thickness, g = DIM.court, t = DIM.inner;
  const block = Math.floor(seed / 7);
  const clay = rand(block * 31 + 3) < 0.5 ? 0 : 1;
  const inner = (k) => PLASTER[rand(seed * 2 + k) < 0.25 ? 1 - clay : clay];
  const base = baseHeight(block);
  const half = W / 2, a2 = DIM.north.alley / 2;
  const built = Math.min(DIM.north.built, D - 12);
  const zY = -D + built; // the yard's north edge, behind house D
  const depthB = T + DIM.spanB + t, depthD = DIM.spanB + 2 * t, depthE = T + DIM.spanA + t;
  const zCourtN = -D + depthB, zCourtS = zY - depthD, zc = (zCourtN + zCourtS) / 2;
  const gate = [{ ...DIM.gate, at: -T - zc }];
  for (const k of [0, 1]) {
    const x0 = k ? half + a2 : 0, x1 = k ? W : half - a2; // outer faces
    const street = k ? x1 : x0, alley = k ? x0 : x1, out = k ? 1 : -1; // street side, alley side
    const color = PLASTER[clay];
    // South and north walls across the compound, street and alley walls between them.
    addCompoundWall(col, frame, { x: x0, z: 0 }, { x: x1, z: 0 }, { x: 0, z: -1 }, T, [], color, {}, base);
    addCompoundWall(col, frame, { x: x1, z: -D }, { x: x0, z: -D }, { x: 0, z: 1 }, T, [], color, {}, base);
    addCompoundWall(col, frame, { x: street, z: -T }, { x: street, z: -D + T }, { x: -out, z: 0 }, T, gate, color, {}, base);
    addCompoundWall(col, frame, { x: alley, z: -T }, { x: alley, z: -D + T }, { x: out, z: 0 }, T, [], color, {}, base);
    const xi0 = x0 + T, xi1 = x1 - T;
    const L = xi1 - xi0 - 2 * g, xm = (xi0 + xi1) / 2;
    const doors = evenly(L - 2 * t, 2, DIM.door);
    const fitB = { endNiches: 3, frontNiches: true, vents: true, gableWindow: true, gablePegs: true, rings: [(L - 2 * t) / 2] };
    // B: on the north wall, facing the court.
    addBuilding(col, frame, { theta: 0, x: xm - L / 2, z: -D }, { L, depth: depthB, eave: DIM.eave, roof: 'gable', front: doors, backFace: T, fit: fitB }, inner(3 * k));
    // D: free-standing between court and yard, doors to both (several
    // entrances, as Protzen notes for the kancha of block 20).
    addBuilding(col, frame, { theta: Math.PI, x: xm + L / 2, z: zY }, { L, depth: depthD, eave: DIM.eave, roof: 'gable', front: doors,
      back: { doors: [{ ...DIM.door, at: (L - 2 * t) / 2 }] }, fit: { endNiches: 3, frontNiches: true, gableWindow: true, gablePegs: true } }, inner(3 * k + 1));
    // E: along the alley wall, facing the court.
    const LE = zCourtS - zCourtN - 2 * g;
    if (LE > 4) {
      const specE = { L: LE, depth: depthE, eave: DIM.eave, roof: 'gable', front: evenly(LE - 2 * t, 2, DIM.door), backFace: T,
        fit: { endNiches: 2, frontNiches: true, gableWindow: true, gablePegs: true } };
      const zN = zc - LE / 2, zS = zc + LE / 2;
      addBuilding(col, frame, k ? { theta: Math.PI / 2, x: alley, z: zS } : { theta: -Math.PI / 2, x: alley, z: zN }, specE, inner(3 * k + 2));
    }
    // Court and yard, for the life layer.
    const ring = (xa, xb, za, zb) => [[xa, za], [xb, za], [xb, zb], [xa, zb]].map(([x, z]) => frame.map(x, z));
    const xs = k ? [xi0 + depthE - T, xi1] : [xi0, xi1 - depthE + T];
    if (!col.isClaimed(frame, xm, zc)) col.anchors.push({ type: 'kancha', seed: seed * 2 + k, claimedOut: true, ring: ring(xs[0], xs[1], zCourtN, zCourtS) });
    if (!col.isClaimed(frame, xm, (zY - T) / 2)) col.anchors.push({ type: 'kancha', seed: seed * 2 + 7 + k, claimedOut: true, ring: ring(xi0, xi1, zY, -T) });
  }
}

/** The deep blocks of the northern row. */
const isDeep = (frame) => frame.D > 60;

/** The two courtyards of a kancha block, for the life layer, unless claimed. */
function kanchaCourts(col, frame, seed) {
  const { W, D } = frame;
  const T = DIM.perimeter.thickness, P = DIM.party, half = W / 2;
  for (const [k, x0, x1] of [[0, T, half - P / 2], [1, half + P / 2, W - T]]) {
    if (col.isClaimed(frame, (x0 + x1) / 2, -D / 2)) continue;
    col.anchors.push({ type: 'kancha', seed: seed * 2 + k, claimedOut: true,
      ring: [[x0, -T], [x1, -T], [x1, -D + T], [x0, -D + T]].map(([x, z]) => frame.map(x, z)) });
  }
}

/** Blocks 15 and 16: a great hall opening south onto the plaza. */
function hallBlock(col, frame, seed) {
  const { W, D } = frame;
  const h = DIM.hall;
  const depth = h.span + 2 * DIM.inner;
  const L = Math.min(h.length + 2 * DIM.inner, W - 2);
  const front = evenly(L - 2 * DIM.inner, h.doors, { width: 1.6, topWidth: 1.35, height: 3.0 });
  const color = PLASTER[0]; // both plaza halls alike
  // Front (z' = depth) faces south, set back from the street.
  const spec = { L, depth, eave: h.eave, roof: 'gable', front, back: { doors: [] }, fit: { gablePegs: true }, use: 'hall' };
  addBuilding(col, frame, { theta: 0, x: (W - L) / 2, z: -h.setback - depth }, spec, color);
  // A second, plain building along the north edge (modelling choice: the
  // sources describe the halls but not the rest of these blocks).
  const L2 = Math.min(24, W - 6);
  const spec2 = { L: L2, depth: DIM.spanB + 2 * DIM.inner, eave: DIM.eave, roof: 'gable',
    front: evenly(L2 - 2 * DIM.inner, 3, DIM.door), back: { doors: [] },
    fit: { backNiches: 6, endNiches: 3, frontNiches: true, vents: true, gableWindow: true, gablePegs: true } };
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
 * Builds the typological town: everything the feature layers do not claim
 * (surveyed structures are built by ./surveyed.mjs). Returns its parts, the
 * terrain cells its ground patch replaces, and a spawn point on the plaza.
 */
export function townParts({ anchors: surveyed = [] } = {}) {
  const terrain = loadTerrain();
  const { ground: hf, meta } = terrain; // the edited ground
  const grid = loadGrid();
  const { claimed, nearestWall } = loadFeatures();
  const col = new Collector(hf, (x, z) => claimed('town', x, z), nearestWall);
  const halfStreet = STREET_WIDTH / 2;

  let plaza = null;
  const plazaQuads = [];
  const alleys = []; // north–south alleys of the deep blocks
  const W2 = (f) => f.W / 2;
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
    // The town's two sectors (Protzen): north of the fifth cross street the
    // blocks are of fieldstone and looser plan. The life layer reads it.
    const first = col.anchors.length;
    const tag = () => { for (const a of col.anchors.slice(first)) if (a.type === 'kancha') Object.assign(a, { block: key, zone: b.row >= 4 ? 'north' : 'south' }); };
    if (isDeep(frame)) { northBlock(col, frame, i * 7); tag(); alleys.push({ a: frame.map(W2(frame), 0), b: frame.map(W2(frame), -frame.D), block: i }); return; }
    kanchaBlock(col, frame, i * 7); kanchaCourts(col, frame, i * 7); tag();
  });

  // Level platforms under every building, typological and surveyed, and
  // before its doors; compound walls, the ground patch and the life layer
  // stand on the levelled ground, the streets on the natural fall.
  const level = levelGround(hf, [...col.anchors, ...surveyed].filter((a) => a.type === 'house'));
  col.hf = level;
  const walls = col.build('walls');
  const roofs = col.build('roofs');
  const timber = col.build('timber');
  const fringe = col.build('fringe');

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
  // The plaza, with the street that once divided it (blocks 11 and 12).
  const onPlaza = (p) => plazaQuads.some((q) => quadDistance(q, p) < 0) || plazaQuads.every((q) => quadDistance(q, p) < halfStreet + 0.5);
  // Bare, trodden earth in town, fading into the terrain's own cover.
  const groundAlbedo = (x, z, jitter = 1) => {
    const p = { x, z };
    const town = smooth(15, 0, quadDistance(outline, p));
    const local = onPlaza(p) ? PLAZA_EARTH : EARTH;
    const base = terrain.albedoAt(x, z, GROUND_STEP, true);
    const c = [0, 1, 2].map((k) => base[k] + (local[k] * jitter - base[k]) * town);
    // The path to the storehouses across the field (../trail.mjs): trodden earth.
    const path = smooth(1.6, 0.5, fieldPathDistance(x, z));
    return path > 0 ? [0, 1, 2].map((k) => c[k] + (EARTH[k] * 0.8 * jitter - c[k]) * path) : c;
  };
  const streets = buildStreets({
    grid, ground: hf, groundAlbedo, nearestWall, halfStreet, onPlaza, alleys,
    groundEntry: GROUND_ENTRY,
  });
  console.log(streets.summary);
  col.anchors.push(...streets.lanes.map((l) => ({ type: 'street', ...l })), { type: 'plaza', quads: plazaQuads });

  const pos = new Float32Array(nx * nz * 3);
  const alb = new Float32Array(nx * nz * 3);
  for (let r = 0; r < nz; r++) {
    for (let c = 0; c < nx; c++) {
      const i = r * nx + c;
      const x = gx0 + c * GROUND_STEP, z = gz0 + r * GROUND_STEP;
      pos[i * 3] = x; pos[i * 3 + 1] = level.heightAt(x, z); pos[i * 3 + 2] = z;
      alb.set(groundAlbedo(x, z, 0.94 + 0.12 * rand(i)), i * 3);
    }
  }
  // Cells that would show inside an open street channel are left out; the
  // street mesh covers the gap.
  const index = [];
  const P = (i) => ({ x: pos[i * 3], z: pos[i * 3 + 2] });
  let cut = 0;
  // The storehouse patch draws the lower slope where the path climbs it (../trail.mjs).
  const R = TRAIL_TOWN_RECT;
  const inRect = (a, b, c) => { const x = (pos[a * 3] + pos[b * 3] + pos[c * 3]) / 3, z = (pos[a * 3 + 2] + pos[b * 3 + 2] + pos[c * 3 + 2]) / 3; return x > R.x0 && x < R.x1 && z > R.z0 && z < R.z1; };
  const push = (a, b, c) => { if (inRect(a, b, c)) return; if (streets.cutsGround(P(a), P(b), P(c))) cut++; else index.push(a, b, c); };
  for (let r = 0; r < nz - 1; r++) {
    for (let c = 0; c < nx - 1; c++) {
      const i = r * nx + c;
      push(i, i + nx, i + 1);
      push(i + 1, i + nx, i + nx + 1);
    }
  }
  console.log(`town ground: ${cut} triangles cut under open channels`);
  const ground = new THREE.BufferGeometry();
  ground.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  ground.setIndex(new THREE.BufferAttribute(new Uint32Array(index), 1));
  ground.computeVertexNormals();

  const centre = plaza.map(plaza.W / 2, -plaza.D / 2);
  return {
    hole,
    anchors: col.anchors,
    ground: level,
    spawn: { x: centre.x, z: centre.z, yaw: Math.atan2(-grid.U.x, -grid.U.z) }, // looking up the valley (yaw 0 faces -z)
    parts: [
      { name: 'town-ground', label: 'Streets and courtyards', article: 'inca-town-of-ollantaytambo', evidence: 'measured', geometry: ground, albedo: alb, collide: 'ground', footprint: GROUND_STEP * 0.4,
        bias: 0.05, sunTexture: { texel: 0.25, k: 3 }, surface: 'earth' },
      { name: 'town-streets', label: 'Streets and channels', article: 'inca-town-of-ollantaytambo', evidence: 'sourced',
        geometry: streets.geometry, albedo: streets.albedo, features: streets.features, collide: 'ground', footprint: 0.3, bias: 0.02,
        sunTexture: { texel: 0.25, k: 3 }, step: [0.005, 0.005, 0.005] },
      { name: 'town-walls', label: 'Kancha walls', article: 'inca-town-of-ollantaytambo', evidence: 'inferred', ...walls, surface: 'plaster', collide: 'solid', footprint: MAX_EDGE.walls * 0.5, bias: 0.02, sky: 0.5,
        atlas: { texel: 0.1, k: 2 }, smooth: { radius: 2.4, vertical: 0.4 }, skyFootprint: 0.5 },
      { name: 'town-roofs', label: 'Thatched roofs', article: 'inca-town-of-ollantaytambo', evidence: 'inferred', ...roofs, surface: 'thatch', collide: 'solid', footprint: MAX_EDGE.roofs * 0.5,
        bias: 0.02, sunTexture: { texel: 0.25, k: 3 }, atlas: { texel: 0.12 }, smooth: { radius: 1.6, cos: 0.85, offset: 0.3 } },
      // The cut eaves, ridge and hip caps and loose straws: small, busy pieces with fewer sky rays.
      fringe && { name: 'town-fringe', label: 'Thatched roofs', article: 'inca-town-of-ollantaytambo', evidence: 'inferred', ...fringe, surface: 'thatch', collide: false, footprint: 0.05,
        bias: 0.01, sky: 1 / 3 },
      // Rafters and ridge poles: Lee's reconstruction (via Protzen ch. 13); sizes and spacing are choices.
      { name: 'town-timber', label: 'Roof frames', article: 'inca-town-of-ollantaytambo', evidence: 'choice', ...timber, collide: false, footprint: 0.05, bias: 0.01, sky: 1 / 3 },
      ...retainingWalls(terrain.ground, groundAlbedo, GROUND_ENTRY),
    ],
  };
}
