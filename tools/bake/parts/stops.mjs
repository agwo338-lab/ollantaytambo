// The stops along the Inca Trail (data/regions/<region>/stops/*.json, the
// ground under them ../stops.mjs): walls swept along the plan's lines, with
// their niches and doorways, floors, and thatched roofs, over a rectangle or
// bent round a ring.

import * as THREE from 'three';
import { LANDCOVER, MP_TERRACES, TOWN, values } from '../../../src/shared/params/index.js';
import { MP_WATER } from '../../../src/shared/params/sites/machu-picchu/water.js';
import { faces, paved, stone } from '../llaqta/stonework.mjs';
import { mix3, noise, scale3 } from '../terraces.mjs';
import { jointed, rockMesh, smax, weathered } from '../rock.mjs';
import { eaveHead, eaveSection, hipFrame, place, pole, wall as shapeWall } from '../town/shapes.mjs';
import { hipRoof, EAVE_LIGHT } from '../town/thatch.mjs';
import { flag, flat, granite, random } from './approaches.mjs';
import { landing, localFrame, sheet, splash } from '../water/shapes.mjs';
import { DIMS, DOOR, DRESSED, dressedStones, ENTRIES, PLASTER } from './llaqta-houses.mjs';
import { collector } from './temple.mjs';
import { addBuilding, Collector, roofLook, SCENE_FRAME } from './town.mjs';

const TR = values(MP_TERRACES), GRANITE = TR.albedo.granite, SWARD = TR.albedo.sward, LAWN = TR.albedo.lawn, SOIL = values(LANDCOVER).albedo.bareSoil;
const { thatch: [CORD, THATCH], timber: [TIMBER] } = values(TOWN).albedo, ROOF = values(TOWN).roof;
const ARTICLE = 'inca-trail', WA = values(MP_WATER).albedo, FN = values(MP_WATER).fountain;
const lerp = (a, b, t) => a + (b - a) * t;
const EARTH = scale3(mix3(SOIL, GRANITE, 0.2), 0.9);
const DOOR_LEAN = 0.03; // the doorways' jambs, 88° (MP_BUILDINGS.door.jamb)
const NICHE_TOP = 0.84; // a niche's width at its head, of that at its sill

/**
 * A wall along a line: its faces `thick`/2 either side of it, mitred at the
 * bends, from `foot` to `head` (one level, or one a point; over the plan's
 * 0, with `Y` added), its face on the side `out` (±1, right of the line
 * positive) leaning by `lean`, with niches in its faces.
 * @param o.line [{ x, z }, …]; closed: its end joined to its start
 * @param o.niches [{ i, s, side, width, height, sill, depth }]: on segment i, s m along it, in the face on `side`
 * @param o.show { side, y }: the other side is built only above the level y (it stands against the ground)
 * @param o.ends how much the free ends lean into the opening beyond them per metre of height, [start, end]
 * @returns indexed flat-faced geometries
 */
function sweptWall({ line, closed = false, thick, foot, head, Y, y0 = Y, out = 1, lean = 0, niches = [], ends = [0, 0], under = false, show = null }) {
  const n = line.length, segs = closed ? n : n - 1, at = (v, i) => (Array.isArray(v) ? v[i % n] : v);
  const dir = Array.from({ length: segs }, (_, i) => { const a = line[i], b = line[(i + 1) % n], l = Math.hypot(b.x - a.x, b.z - a.z); return { x: (b.x - a.x) / l, z: (b.z - a.z) / l, l }; });
  // The mitre at each point: to the right of the line, one wall-metre long.
  const mitre = line.map((_, i) => {
    const a = i > 0 || closed ? dir[(i - 1 + segs) % segs] : dir[0], b = i < segs ? dir[i] : closed ? dir[0] : dir[segs - 1];
    const x = -(a.z + b.z), z = a.x + b.x, l2 = x * x + z * z;
    return { x: (2 * x) / l2, z: (2 * z) / l2 };
  });
  const offset = (side, y) => side * (thick / 2 - (side === out ? lean * (y - y0) : 0));
  /** The point of segment i at the share t along it, on `side`, at the level y. */
  const Q = (i, t, side, y) => {
    const j = (i + 1) % n, o = offset(side, y), a = line[i], b = line[j], p = mitre[i], q = mitre[j], d = dir[i], up = y - y0;
    const e0 = !closed && i === 0 ? -ends[0] * up : 0, e1 = !closed && i === segs - 1 ? ends[1] * up : 0;
    return [lerp(a.x + p.x * o + d.x * e0, b.x + q.x * o + d.x * e1, t), y, lerp(a.z + p.z * o + d.z * e0, b.z + q.z * o + d.z * e1, t)];
  };
  const quads = [];
  for (let i = 0; i < segs; i++) {
    const F0 = Y + at(foot, i), F1 = Y + at(foot, i + 1), H0 = Y + at(head, i), H1 = Y + at(head, i + 1), d = dir[i];
    const mid = Q(i, 0.5, 0, (F0 + H0) / 2);
    for (const side of [1, -1]) {
      const own = niches.filter((q) => q.i === i && q.side === side).sort((a, b) => a.s - b.s), Lo = (t) => lerp(F0, F1, t), Hi = (t) => lerp(H0, H1, t);
      const put = (...pts) => quads.push([pts, mid]);
      let t0 = 0;
      own.forEach((q, k) => {
        // The strip of wall about the niche, and the niche.
        const t1 = k + 1 < own.length ? (q.s + own[k + 1].s) / 2 / d.l : 1, ys = y0 + q.sill, yt = ys + q.height, w = q.width / 2 / d.l, c = q.s / d.l;
        const A = Q(i, c - w, side, ys), B = Q(i, c + w, side, ys), C = Q(i, c + w * NICHE_TOP, side, yt), D = Q(i, c - w * NICHE_TOP, side, yt);
        put(Q(i, t0, side, Lo(t0)), Q(i, t1, side, Lo(t1)), Q(i, t1, side, ys), B, A, Q(i, t0, side, ys));
        put(Q(i, t0, side, ys), A, D, Q(i, t0, side, yt)); put(B, Q(i, t1, side, ys), Q(i, t1, side, yt), C);
        put(Q(i, t0, side, yt), D, C, Q(i, t1, side, yt), Q(i, t1, side, Hi(t1)), Q(i, t0, side, Hi(t0)));
        // (A window goes through: its reveals run to the other face, from one side only.)
        if (q.through && side < 0) { t0 = t1; return; }
        const inw = [d.z * side * q.depth, 0, -d.x * side * q.depth], back = q.through ? [Q(i, c - w, -1, ys), Q(i, c + w, -1, ys), Q(i, c + w * NICHE_TOP, -1, yt), Q(i, c - w * NICHE_TOP, -1, yt)] : [A, B, C, D].map((p) => p.map((v, m) => v + inw[m]));
        // (Its faces look towards its middle: wound away from a point far behind each.)
        const m = [0, 1, 2].map((e) => (A[e] + C[e]) / 2 + inw[e] / 2), F = [A, B, C, D];
        for (let e = 0; e < 4; e++) { const g = (e + 1) % 4, quad = [F[e], F[g], back[g], back[e]], c0 = quad.reduce((s, p) => s.map((v, z) => v + p[z] / 4), [0, 0, 0]); quads.push([quad, c0.map((v, z) => 2 * v - m[z])]); }
        if (!q.through) quads.push([back, m.map((v, z) => v + 3 * inw[z])]);
        t0 = t1;
      });
      if (show && side !== show.side) { const lo = (i2) => Math.max(Y + at(foot, i2), show.y); put(Q(i, 0, side, lo(i)), Q(i, 1, side, lo(i + 1)), Q(i, 1, side, H1), Q(i, 0, side, H0)); continue; }
      if (!own.length) put(Q(i, 0, side, F0), Q(i, 1, side, F1), Q(i, 1, side, H1), Q(i, 0, side, H0));
    }
    quads.push([[Q(i, 0, 1, H0), Q(i, 1, 1, H1), Q(i, 1, -1, H1), Q(i, 0, -1, H0)], mid]);
    if (under) quads.push([[Q(i, 0, 1, F0), Q(i, 1, 1, F1), Q(i, 1, -1, F1), Q(i, 0, -1, F0)], mid]);
    if (!closed && i === 0) quads.push([[Q(i, 0, 1, F0), Q(i, 0, -1, F0), Q(i, 0, -1, H0), Q(i, 0, 1, H0)], mid]);
    if (!closed && i === segs - 1) quads.push([[Q(i, 1, 1, F1), Q(i, 1, -1, F1), Q(i, 1, -1, H1), Q(i, 1, 1, H1)], mid]);
  }
  return quads.map(([q, c]) => faces([q], c));
}

const FOLLOW = 0.9; // m between the points a bent roof follows the ring at

/** The triangles cut at every x of `at` (ascending), their attributes with them: each clipped to the strips between. */
function sliceX(g, at) {
  const names = ['position', ...Object.keys(g.attributes).filter((k) => k !== 'position')], A = names.map((k) => g.attributes[k]), out = names.map(() => []);
  const vert = (i) => A.flatMap((a) => Array.from({ length: a.itemSize }, (_, k) => a.array[i * a.itemSize + k]));
  const clip = (poly, x, sg) => poly.flatMap((a, i) => {
    const b = poly[(i + 1) % poly.length], da = sg * (a[0] - x), db = sg * (b[0] - x), t = da / (da - db);
    return [...(da >= 0 ? [a] : []), ...(da * db < 0 ? [a.map((v, k) => v + (b[k] - v) * t)] : [])];
  });
  for (let i = 0; i < A[0].count; i += 3) {
    const T = [vert(i), vert(i + 1), vert(i + 2)], x0 = Math.min(...T.map((q) => q[0])), x1 = Math.max(...T.map((q) => q[0]));
    const X = [-Infinity, ...at.filter((x) => x > x0 + 0.01 && x < x1 - 0.01), Infinity];
    for (let k = 0; k + 1 < X.length; k++) {
      let q = T;
      if (k) q = clip(q, X[k], 1);
      if (k + 2 < X.length) q = clip(q, X[k + 1], -1);
      for (let m = 1; m + 1 < q.length; m++) {
        const t = [q[0], q[m], q[m + 1]], [a, b, c] = t, u = [0, 1, 2].map((e) => b[e] - a[e]), w = [0, 1, 2].map((e) => c[e] - a[e]);
        if (Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) < 6e-4) continue; // (a sliver vanishes in the rounding of the scene's coordinates)
        for (const v of t) { let e = 0; A.forEach((p, n) => { for (let z = 0; z < p.itemSize; z++) out[n].push(v[e++]); }); }
      }
    }
  }
  const h = new THREE.BufferGeometry();
  names.forEach((k, n) => h.setAttribute(k, new THREE.Float32BufferAttribute(out[n], A[n].itemSize)));
  return h;
}

/** A geometry of a straight roof (x along it, z across, 0 at the outer face) bent round `c`: its outer face at the radius ro, x = 0 at the angle a0, x measured at the radius R. */
function bent(g, { c, ro, R, a0 }) {
  const data = g.userData;
  g = g.index ? g.toNonIndexed() : g;
  // What is long is cut across, at the same places in every piece, so that their edges still meet.
  // (The thatch's courses are close enough as they come.)
  g.computeBoundingBox();
  const { min, max } = g.boundingBox, q = g.attributes.position.array;
  let long = 0;
  for (let i = 0; i < q.length; i += 9) long = Math.max(long, Math.max(q[i], q[i + 3], q[i + 6]) - Math.min(q[i], q[i + 3], q[i + 6]));
  if (long > 1.5 * FOLLOW) g = sliceX(g, Array.from({ length: Math.ceil((max.x - min.x) / FOLLOW) + 1 }, (_, i) => (Math.floor(min.x / FOLLOW) + i + 0.5) * FOLLOW));
  g.userData = data;
  const p = g.attributes.position.array, f = g.attributes.slope?.array;
  for (let i = 0; i < p.length; i += 3) {
    const a = a0 + p[i] / R, r = ro - p[i + 2], cos = Math.cos(a), sin = Math.sin(a);
    p[i] = c.x + r * cos; p[i + 2] = c.z + r * sin;
    // Along the ring (-sin, cos), inwards (-cos, -sin).
    if (f) { const j = (i / 3) * 4, fx = f[j], fz = f[j + 1]; f[j] = -sin * fx - cos * fz; f[j + 1] = cos * fx - sin * fz; }
  }
  return g;
}

/** A hipped roof over length × span at the level `eave`, put in place by put(geometry). */
function roof(col, { length, span, eave, pitch, overhang, seed, put, roofKey, frameKey, headKey }) {
  const rad = (pitch * Math.PI) / 180, look = roofLook(seed, 0.35, THATCH);
  const S = eaveSection({ eave: 0, pitch: rad, ledge: 0.04, plate: ROOF.plate, rafter: ROOF.rafterDiameter });
  const h = hipRoof({ length, span, eave: S.raise, pitch: rad, overhang, thickness: ROOF.thatch, look, seed });
  const f = hipFrame({ length, span, eave: S.raise, pitch: rad, overhang, spacing: 1.1, rafter: ROOF.rafterDiameter, ridgePole: ROOF.ridgePole, lash: ROOF.lashing, foot: h.soffit + 0.04, plates: { y: S.plate.y, r: S.plate.r, in: S.plate.in } });
  col.add('roofs', SCENE_FRAME, [...h.thatch, ...h.detail].map(put), THATCH, eave, roofKey);
  col.add('timber', SCENE_FRAME, [...h.cords, ...f.cords].map(put), CORD, eave, frameKey);
  col.add('timber', SCENE_FRAME, [...f.timber, ...f.plates].map(put), TIMBER, eave, frameKey);
  for (const [zo, dz] of [[0, 1], [span, -1]]) col.add('walls', SCENE_FRAME, eaveHead({ eave: 0, section: S, x0: 0.2, x1: length - 0.2, zo, dz, width: 0.6 }).map(put), GRANITE, eave, headKey);
}

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** The nearest point of a line of plan points to p: { d, i, s, side }. */
function nearest(line, closed, p) {
  let best = { d: Infinity };
  for (let i = 0; i < line.length - (closed ? 0 : 1); i++) {
    const a = line[i], b = line[(i + 1) % line.length], l = dist(a, b), e = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], w = [p[0] - a[0], p[1] - a[1]];
    const s = Math.min(l, Math.max(0, w[0] * e[0] + w[1] * e[1])), d = Math.hypot(w[0] - e[0] * s, w[1] - e[1] * s);
    if (d < best.d) best = { d, i, s, l, cross: e[0] * w[1] - e[1] * w[0] };
  }
  return best;
}
const inOutline = (ring, [u, v]) => { let k = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [a, b] = ring[i], [c, d] = ring[j]; if ((b > v) !== (d > v) && u < ((c - a) * (v - b)) / (d - b) + a) k = !k; } return k; };

/** Bare granite in the open: grey, with paler and darker patches of lichen. */
const bare = (x, y, z) => scale3(WA.granite, 0.72 + 0.34 * noise(x * 0.7, z * 0.7 + y * 0.6, 61) + 0.22 * (noise(x * 3.3, z * 3.3 + y * 2, 62) - 0.5));

// Granite worked smooth and rained on since: even, streaked down its sides.
const SMOOTHED = mix3(WA.granite, Array(3).fill(WA.granite.reduce((a, b) => a + b) / 3), 0.5);
const smoothed = (x, y, z) => { const run = noise(x * 1.9, z * 1.9 + y * 0.15, 65), spot = noise(x * 0.6, z * 0.6 + y * 0.5, 64); return scale3(SMOOTHED, 1.08 - 0.42 * Math.max(0, run - 0.45) - 0.3 * Math.max(0, spot - 0.4)); };

function buildStop(stop, M) {
  const { P, Y } = stop, rand = random(9001 + stop.id.length * 131), X = (p) => { const q = P(p); return [q.x, q.z]; };
  const key = (id, label, evidence, source, ref, extra = {}) => ({ key: `stop:${stop.id}:${id}`, label: `${stop.name}: ${label}`, kind: 'part', evidence, source, ref, article: ARTICLE, ...extra });
  const of = (q, label, extra) => key(q.id, label, q.evidence === 'measured' ? 'sourced' : q.evidence, q.source === 'photos' || q.source === 'choice' ? 'fejos1944' : q.source, q.ref, extra);
  const NAMES = { house: 'wall', division: 'partition', retaining: 'retaining wall', terrace: 'terrace wall', enclosure: 'enclosure wall', gate: 'gate' };
  // The right of a line in the plan is its right in the scene, where +v is ahead and +u to the right.
  const right = (line, i, p) => { const a = line[i], b = line[(i + 1) % line.length]; return Math.sign((b[1] - a[1]) * (p[0] - a[0]) - (b[0] - a[0]) * (p[1] - a[1])) || 1; };

  // --- The walls: the plan's lines, and the outlines of the houses that stand alone, cut at their doorways ---
  const PATTERN = { rustic: 'terrace', coursed: 'house', 'fine-coursed': 'fitted', 'fine-polygonal': 'fitted' };
  const holds = (w) => w.kind === 'retaining' || w.kind === 'terrace', gates = stop.walls.filter((w) => w.door);
  const walls = stop.walls.filter((w) => !w.door).map((w) => ({ ...w, Y, ...(w.y === undefined ? {} : { y0: Y + w.y }), entry: of(w, NAMES[w.kind], { pattern: PATTERN[w.stone] ?? (holds(w) ? 'terrace' : 'house') }) }));
  const lintels = [];
  for (const b of stop.buildings) {
    if (b.walls === 'listed' || b.roof?.type === 'gable') continue;
    const line = b.outline, entry = of(b, 'house', { kind: 'building', pattern: 'house' });
    const common = { id: b.id, kind: 'house', thick: b.thick, foot: -1.6, head: b.height, batter: b.batter ?? 0, Y: Y + b.floor, y0: Y + b.floor, entry, own: true };
    const cuts = b.openings.filter((o) => o.type === 'door').map((o) => ({ o, ...nearest(line, true, o.at) })).sort((p, q) => p.i - q.i || p.s - q.s);
    const on = (c, s) => { const a = line[c.i], e = line[(c.i + 1) % line.length]; return [lerp(a[0], e[0], s / c.l), lerp(a[1], e[1], s / c.l)]; };
    if (!cuts.length) walls.push({ ...common, line, closed: true });
    cuts.forEach((c, k) => {
      const n = cuts[(k + 1) % cuts.length], pts = [on(c, c.s + c.o.width / 2)], next = cuts.length > 1 && n.i === c.i && n.s > c.s; // (the next door on the same side)
      if (!next) for (let i = c.i, first = true; first || i !== n.i; i = (i + 1) % line.length, first = false) { if (cuts.length > 1 && i === n.i && !first) break; pts.push(line[(i + 1) % line.length]); }
      pts.push(on(n, n.s - n.o.width / 2));
      walls.push({ ...common, line: pts, doors: [true, true] });
    });
  }
  for (const w of walls) { w.closed ??= false; w.niches = []; w.ends = [0, 0]; }
  // Windows: in both faces of the wall they are drawn on, or, of a house, of its own.
  const through = (w, o) => { const q = nearest(w.line, w.closed, o.at), s = Math.min(q.l - o.width / 2 - 0.15, Math.max(o.width / 2 + 0.15, q.s)); for (const side of [1, -1]) w.niches.push({ ...o, i: q.i, s, side, depth: w.thick, through: true }); };
  for (const w of walls) for (const o of w.windows ?? []) through(w, o);
  for (const b of stop.buildings) if (b.roof?.type !== 'gable') for (const o of b.openings) {
    if (o.type === 'window') { through(walls.filter((w) => w.own && w.id === b.id).sort((p, q) => nearest(p.line, p.closed, o.at).d - nearest(q.line, q.closed, o.at).d)[0], o); continue; }
    const at = walls.filter((w) => !['retaining', 'terrace'].includes(w.kind)).map((w) => ({ w, ...nearest(w.line, w.closed, o.at) })).sort((p, q) => p.d - q.d);
    if (o.type === 'niche') {
      const q = at[0], half = o.width / 2 + 0.12;
      if (q.d > 0.8 || q.l < 2 * half) continue;
      // It opens into the room it belongs to.
      const s = Math.min(q.l - half, Math.max(half, q.s)), a = q.w.line[q.i], e = q.w.line[(q.i + 1) % q.w.line.length], d = [(e[0] - a[0]) / q.l, (e[1] - a[1]) / q.l];
      const side = [1, -1].map((k) => [a[0] + d[0] * s + d[1] * k * (q.w.thick / 2 + 0.3), a[1] + d[1] * s - d[0] * k * (q.w.thick / 2 + 0.3)]).find((p) => inOutline(b.outline, p)) ?? o.at;
      if (!q.w.niches.some((r) => r.i === q.i && Math.abs(r.s - s) < o.width)) q.w.niches.push({ ...o, i: q.i, s, side: right(q.w.line, q.i, side) });
    } else if (o.type === 'door') {
      // The two wall ends about it, and the lintel across.
      const ends = walls.filter((w) => !w.closed).flatMap((w) => [0, 1].map((e) => ({ w, e, p: w.line[e ? w.line.length - 1 : 0] }))).sort((p, q) => dist(p.p, o.at) - dist(q.p, o.at)).slice(0, 2);
      if (dist(ends[0].p, ends[1].p) > o.width + 0.5) throw new Error(`${stop.id}: no wall ends about the door of ${b.id}`);
      for (const q of ends) q.w.ends[q.e] = DOOR_LEAN;
      lintels.push({ o, a: ends[0], b: ends[1], floor: b.floor, w: ends[0].w });
    }
  }
  // Niches on both faces of a thin wall do not break through it.
  for (const w of walls) for (const q of w.niches) if (!q.through) q.depth = Math.min(q.depth, w.niches.some((r) => r.i === q.i && r.side !== q.side) ? (w.thick - 0.12) / 2 : w.thick - 0.2);
  const lean = (d) => Math.tan(((d ?? 0) * Math.PI) / 180);
  const outward = (w) => (w.face ? (w.face === 'right' ? 1 : -1) : -right(w.line, 0, w.own ? [w.line.reduce((s, p) => s + p[0], 0) / w.line.length, w.line.reduce((s, p) => s + p[1], 0) / w.line.length] : [0, 0]));
  for (const w of walls) {
    // A wall that holds ground up leans back over its foot from the line it is drawn on, which is its face at its head; its back is in the ground.
    const holding = stop.model.beds && holds(w), out = outward(w);
    for (const g of sweptWall({ line: w.line.map(P), closed: w.closed, thick: w.thick, foot: w.own ? w.foot : Array.isArray(w.foot) ? w.foot : w.foot - 0.3, head: w.head, Y: w.Y, y0: holding ? Y + w.head : w.y0 ?? w.Y, out, lean: lean(w.batter), niches: w.niches, ends: w.ends,
      show: holding ? { side: out, y: Y + (w.level ?? w.head - 0.75) } : null })) M.walls.add(flat(g, holding ? (stop.model.grain ? 2.6 : 1.6) : 0.8), granite(41), w.entry);
  }
  for (const { o, a, b, floor, w } of lintels) {
    const l = dist(a.p, b.p), e = [(b.p[0] - a.p[0]) / l, (b.p[1] - a.p[1]) / l], end = (p, k) => P([p[0] + e[0] * k, p[1] + e[1] * k]), y = Y + floor, H = y + o.height, top = Y + (w.own ? floor : 0) + w.head;
    const beam = key('lintels', 'lintel', 'inferred', 'fejos1944', 'The doorways are drawn on the plan (Fig. 15); their lintels do not stand', { pattern: 'pecked' });
    const t = w.thick - (w.own ? 2 * lean(w.batter) * 0.9 : 0);
    for (const g of sweptWall({ line: [end(a.p, -0.22), end(b.p, 0.22)], thick: t + 0.05, foot: o.height, head: o.height + 0.26, Y: y, under: true })) M.stones.add(flat(g), granite(43), beam);
    if (top - H > 0.3) for (const g of sweptWall({ line: [end(a.p, -0.02), end(b.p, 0.02)], thick: t - 0.01, foot: o.height + 0.2, head: top - y, Y: y, out: outward(w), lean: 0 })) M.walls.add(flat(g), granite(41), w.entry);
  }

  for (const w of gates) {
    const [a, b] = w.line.map(P), l = Math.hypot(b.x - a.x, b.z - a.z), n = { x: -(b.z - a.z) / l, z: (b.x - a.x) / l }, h = w.thick / 2, d = w.door, floor = Y + w.y;
    const doors = [{ at: dist(w.line[0], d.at), width: d.width, topWidth: d.width - 2 * DOOR_LEAN * d.height, height: d.height, doubleJamb: d.jambs === 'double' }];
    // The recess is on the side of the line's left (n), where one comes up to it.
    for (const g of shapeWall({ a: { x: a.x + n.x * h, z: a.z + n.z * h }, b: { x: b.x + n.x * h, z: b.z + n.z * h }, inward: { x: -n.x, z: -n.z }, thickness: w.thick, floor, height: Y + w.head - floor, foundation: w.y - w.foot, doors, batter: { outer: lean(w.batter), inner: 0 } })) M.walls.add(flat(g), granite(45), of(w, 'gate', { pattern: 'fitted' }));
  }

  // --- Stairs: a row of blocks to a step ---
  for (const s of stop.stairs) {
    const [a, b] = [s.from, s.to].map(P), l = Math.hypot(b.x - a.x, b.z - a.z), F = localFrame(a, (Math.atan2(b.x - a.x, -(b.z - a.z)) * 180) / Math.PI), n = s.risers, y0 = Y + s.from[2], dy = (s.to[2] - s.from[2]) / n, k = of(s, 'stair', { pattern: 'pecked' }), tone = granite(46);
    for (let i = 0; i < n; i++) for (let v = -s.width / 2; v < s.width / 2 - 0.05;) {
      let e = v + 0.45 + 0.45 * rand();
      if (s.width / 2 - e < 0.3) e = s.width / 2;
      const y = y0 + dy * (i + 1), t = 0.88 + 0.2 * rand();
      M.stones.add(stone(F, [(l * i) / n, (l * (i + 1)) / n + 0.06], [y - dy - 0.12, y - 0.012 * rand()], [v + 0.004, e - 0.004], { j: 0.008, r: 0.012, rand }), (x, yy, z) => scale3(tone(x, yy, z), t), k);
      v = e;
    }
  }

  // --- Baths: a spout in the wall behind, a basin cut in the floor, a groove on to the next ---
  const cutStone = (k) => (x, y, z) => scale3(WA.granite, k * (0.92 + 0.16 * noise(x * 3, z * 3 + y, 47))), wetStone = cutStone(WA.wet);
  for (const f of stop.water.filter((q) => q.kind === 'fountain' && q.spout)) {
    const K = of(f, 'bath', { pattern: 'pecked' }), WK = { ...key(`${f.id}-water`, 'water of the baths', f.evidence, f.source, f.ref), kind: 'part' }, y = Y + f.y, lip = y + f.spout;
    // u across the stall, v out from the wall behind, whose face is `off` before the bay's edge at the lip.
    const o = P(f.at), out = { x: Math.sin((f.bearing * Math.PI) / 180), z: -Math.cos((f.bearing * Math.PI) / 180) }, back = f.wall, face = { x: o.x - out.x * back, z: o.z - out.z * back }, F = localFrame(face, f.bearing - 90);
    const add = (u, h, v, tone = 0.95, opt = {}) => M.stones.add(stone(F, u, h, v, { j: 0.004, r: 0.008, rand, ...opt }), cutStone(tone), K);
    const gW = FN.jet + 0.02, reach = 0.16;
    add([-0.3, 0.3], [lip - 0.2, lip], [-0.35, reach], 0.95, { bottom: true });
    for (const s of [1, -1]) add(s > 0 ? [gW / 2, 0.28] : [-0.28, -gW / 2], [lip - 0.002, lip + 0.07], [-0.35, reach - 0.01]);
    add([-0.42, 0.42], [lip + 0.07, lip + 0.33], [-0.35, 0.1], 1);
    M.stones.add(faces([[F.S(-0.08, lip - 0.2, 0.12), F.S(0.08, lip - 0.2, 0.12), F.S(0.12, y, 0.3), F.S(-0.12, y, 0.3)]], F.S(0, lip, -1)), wetStone, K);
    const [bw, bl] = f.size, v0 = 0.36, v1 = v0 + bl, d = f.depth;
    // The basin's rim, standing a little over the floor, and the slab in it.
    for (const [u, v] of [[[-bw / 2 - 0.14, -bw / 2], [v0 - 0.14, v1 + 0.14]], [[bw / 2, bw / 2 + 0.14], [v0 - 0.14, v1 + 0.14]], [[-bw / 2, bw / 2], [v0 - 0.14, v0]], [[-bw / 2, -0.05], [v1, v1 + 0.14]], [[0.05, bw / 2], [v1, v1 + 0.14]]]) add(u, [y - 0.1, y + d + 0.03], v, 0.85);
    const plate = (u0, u1, a, b, h, colour, into, k) => into.add(faces([[F.S(u0, h, a), F.S(u1, h, a), F.S(u1, h, b), F.S(u0, h, b)]], F.S(0, h - 5, a)), colour, k);
    plate(-bw / 2 - 0.02, bw / 2 + 0.02, v0 - 0.02, v1 + 0.02, y + 0.02, wetStone, M.stones, K);
    plate(-bw / 2, bw / 2, v0, v1, y + d - 0.02, WA.water, M.water, WK);
    const drop = lip - (y + d - 0.02), v = (0.3 / Math.sqrt((2 * drop) / 9.81)), top = F.S(0, lip + 0.018, reach);
    plate(-gW / 2, gW / 2, -0.3, reach + 0.002, lip + 0.014, WA.water, M.water, WK);
    M.water.add(sheet({ lip: top, out: F.f, width: FN.jet, thick: 0.018, v0: v, drop, narrow: 0.4 }), WA.jet, WK);
    M.water.add(splash(landing(top, F.f, v, drop), 0.09, 0.04, 3 + 7 * rand()), WA.foam, WK);
    // The groove from the basin to the bay's end.
    plate(-0.05, 0.05, v1 - 0.01, f.run, y + 0.012, WA.water, M.water, WK);
    for (const s of [1, -1]) for (let a = v1 + 0.14; a < f.run - 0.1; a += 0.34) add(s > 0 ? [0.05, 0.19] : [-0.19, -0.05], [y - 0.05, y + 0.045], [a, Math.min(f.run, a + 0.335)], 0.85);
  }

  // A channel along a floor between two rows of stones, the water falling into it from the floor above, if it has a `fall`.
  for (const f of stop.water.filter((q) => q.kind === 'channel' && q.fall !== undefined)) {
    const K = of(f, 'channel', { pattern: 'pecked' }), WK = { ...key(`${f.id}-water`, 'water of the channel', f.evidence, f.source, f.ref), kind: 'part' }, y = Y + f.y, [a, b] = f.line.map(P), l = Math.hypot(b.x - a.x, b.z - a.z);
    const F = localFrame(a, (Math.atan2(b.x - a.x, -(b.z - a.z)) * 180) / Math.PI - 90), h = f.width / 2;
    M.water.add(flat(faces([[F.S(-h, y + 0.05, 0), F.S(h, y + 0.05, 0), F.S(h, y + 0.05, l), F.S(-h, y + 0.05, l)]], F.S(0, y - 5, l / 2)), 0.6), WA.water, WK);
    if (f.fall > 0) {
      M.water.add(sheet({ lip: F.S(0, y + f.fall + 0.05, -0.06), out: F.f, width: f.width * 0.8, thick: 0.03, v0: 0.5, drop: f.fall, narrow: 0.75 }), WA.jet, WK);
      M.water.add(splash(landing(F.S(0, y + f.fall + 0.05, -0.06), F.f, 0.5, f.fall), 0.2, 0.06, 3 + 7 * rand()), WA.foam, WK);
    }
    for (const s of [1, -1]) for (let v = 0.04; v < l - 0.15;) { const e = Math.min(l, v + 0.35 + 0.35 * rand()); M.stones.add(stone(F, s > 0 ? [h, h + 0.24 + 0.08 * rand()] : [-h - 0.24 - 0.08 * rand(), -h], [y - 0.1, y + 0.13 + 0.06 * rand()], [v, e - 0.01], { j: 0.012, r: 0.02, rand }), cutStone(0.95), K); v = e; }
  }

  // Standing water in a cistern.
  for (const f of stop.water.filter((q) => q.kind === 'pool')) M.water.add(flat(paved(f.outline.map(X), [], Y + f.y - 0.1, Y + f.y, 0.8), 0.8), WA.water, { ...key(`${f.id}-water`, 'water of the cistern', f.evidence, f.source, f.ref), kind: 'part' });

  // --- Rocks: a slab laid flat, or a mass of granite standing up out of the ground, `r` its half axes at the foot ---
  for (const [n, q] of (stop.rocks ?? []).filter((r) => r.r).entries()) {
    const K = of(q, q.slab ? 'slab' : q.cuts ? 'carved boulder' : 'outcrop', { pattern: q.cuts ? 'carved' : 'boulder' }), o = P(q.at), t = ((stop.origin.bearing + q.turn) * Math.PI) / 180, [a, b] = q.r, top = Y + q.top, foot = Y + q.foot;
    const uv = (x, z) => { const dx = x - o.x, dz = z - o.z; return [dx * Math.cos(t) + dz * Math.sin(t), dx * Math.sin(t) - dz * Math.cos(t)]; };
    const reach = Math.hypot(a, b) + 0.5, big = Math.max(a, b) > 4, grain = weathered(q.low || q.slab ? 0.05 : 0.13, 51 + n), tall = top - foot;
    const joints = q.low || q.slab ? () => 0 : jointed({ dir: 0.4 + n * 0.7, size: big ? [4.2, 3.3, 2.7] : [2.3, 1.9, 1.7], tilt: [0.35, -0.25], step: big ? 0.42 : 0.22, open: [0.16, 0.35], arris: 0.2, seed: 90 + n });
    const field = (x, y, z) => {
      if (q.cuts) {
        // One smooth mass, its sides nearly upright, its top rising to the back (`lean`); steps and seats cut out of it, level and upright.
        const [u, v] = uv(x, z), h = (y - foot) / tall, e = (Math.abs(u / a) ** 3.4 + Math.abs(v / b) ** 3.4) ** (1 / 3.4);
        let f = smax((e - 1 + 0.05 * h * h) * Math.min(a, b) * 0.9, (y - top - (q.lean ?? 0) * v) * 0.95, 0.45) + grain(x, y, z) * 0.3;
        for (const c of q.cuts) f = Math.max(f, -Math.max(c.u[0] - u, u - c.u[1], c.v[0] - v, v - c.v[1], foot + c.y - y));
        return f;
      }
      const [u, v] = uv(x, z), e = q.low ? Math.hypot(u / a, v / b) : (Math.abs(u / a) ** 3 + Math.abs(v / b) ** 3) ** (1 / 3), k = Math.max(0, (y - foot) / tall);
      if (q.low) return y - (top - (top - foot) * Math.min(1.5, e) ** 2.4) + grain(x, y, z);
      if (q.slab) return smax(smax(Math.abs(u) - a, Math.abs(v) - b, 0.12), Math.abs(y - (top + foot) / 2) - tall / 2, 0.08) + grain(x, y, z) * 0.6;
      // Steep sides under a top that rises with the hill (`lean`).
      let f = smax((e - 1.05 + 0.25 * k ** 1.6) * Math.min(a, b) * 0.85, (y - top - (q.lean ?? 0) * v) * 0.85, 0.9);
      // Seats: a step cut level and upright into either side.
      if (q.seats) f = Math.max(f, -smax(smax(a * 0.62 - Math.abs(u), Math.abs(v + 0.4) - 0.75, 0.03), foot + 0.8 + q.seats - y, 0.03));
      return f + joints(x, y, z) + grain(x, y, z);
    };
    const g = rockMesh({ box: { x0: o.x - reach, x1: o.x + reach, z0: o.z - reach, z1: o.z + reach, y0: foot, y1: top + (q.lean ?? 0) * b + 1 }, cell: q.slab || q.cuts ? 0.14 : big ? 0.3 : 0.2, field });
    if (g) M.stones.add(g, q.cuts ? smoothed : bare, K);
  }

  // --- Floors ---
  const earth = (x, y, z) => scale3(EARTH, 0.86 + 0.2 * noise(x * 0.8, z * 0.8, 91) + 0.08 * noise(x * 3.1, z * 3.1, 92));
  const grass = (x, y, z) => scale3(mix3(SWARD, LAWN, 0.2 + 0.5 * noise(x * 0.5, z * 0.5, 93)), 0.88 + 0.24 * noise(x * 1.1, z * 1.1, 94));
  for (const f of stop.floors) {
    if (f.surface === 'rock') { M.stones.add(flat(paved(f.outline.map(X), (f.holes ?? []).map((h) => h.map(X)), Y + f.y - 0.35, Y + f.y, 1.6), 1.6), bare, of(f, f.label ?? 'outcrop, worked level', { pattern: 'boulder' })); continue; }
    if (f.kind === 'platform' && !f.lay) continue; // (the ground itself, levelled: ../stops.mjs)
    const green = f.surface === 'grass', y = Y + f.y;
    const edge = stop.model.grain ?? (stop.model.beds ? 2.4 : 0.9);
    M.ground.add(flat(paved(f.outline.map(X), (f.holes ?? []).map((h) => h.map(X)), y - 0.35, y, edge), edge), green ? grass : earth, of(f, f.label ?? (f.kind === 'path' ? 'forecourt' : green ? 'terrace' : 'floor'), green ? { pattern: 'sward' } : {}));
    if (f.surface !== 'paved') continue;
    const U = f.outline.map((p) => p[0]), V = f.outline.map((p) => p[1]), k = of(f, 'paving', { pattern: 'pecked' });
    k.key += '-stones';
    for (let u = Math.min(...U) + 0.3; u < Math.max(...U); u += 0.6) for (let v = Math.min(...V) + 0.3; v < Math.max(...V); v += 0.6) {
      const p = [u + 0.22 * (rand() - 0.5), v + 0.22 * (rand() - 0.5)];
      if (rand() < 0.1 || !inOutline(f.outline, p)) continue;
      const q = P(p), room = nearest(f.outline, true, p).d; // (No slab runs under a wall or out over an edge.)
      if (room < 0.14) continue;
      M.stones.add(flat(flag(q.x, y, q.z, Math.min(0.29 + 0.09 * rand(), room + 0.02), 0.02 + 0.02 * rand(), rand)), granite(44), k);
    }
  }

  // --- Roofs ---
  const note = (b) => b.fills?.find((f) => f.fields.includes('roof')) ?? { evidence: b.evidence, why: b.ref };
  const keysOf = (b) => { const f = note(b); return { roofKey: key('roof', 'thatched roof', f.evidence, 'fejos1944', f.why, { kind: 'roof' }), frameKey: key('frame', 'roof frame', f.evidence, 'fejos1944', 'As the llaqta\'s roofs'), headKey: key('heads', 'wall heads', 'inferred', 'fejos1944', 'Packing between the rafters\' feet') }; };
  const rings = stop.buildings.filter((b) => b.roof?.type === 'ring');
  if (rings.length) {
    // One roof over all rooms of the ring, open at the entrance passage.
    const { ring } = stop.model, c = P(rings[0].roof.centre), S = ring.sector.map((p) => { const q = P(p); return Math.atan2(q.z - c.z, q.x - c.x); });
    const span = ring.outer - ring.inner, R = ring.outer - span / 2, turn = ((S[1] - S[0]) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI), B = { c, ro: ring.outer, R, a0: S[0] };
    roof(M.col, { length: turn * R, span, eave: Y + ring.head, pitch: rings[0].roof.pitch, overhang: rings[0].roof.eave, seed: 5531, put: (g) => bent(g, B), ...keysOf(rings[0]) });
  }
  for (const b of stop.buildings) if (b.roof?.type === 'gable') gabled(b);
  /** A gabled house, as the llaqta's (./llaqta-houses.mjs): its long sides are the outline's first and third. */
  function gabled(b) {
    const O = b.outline.map(P), side = (o) => { const n = nearest(b.outline, true, o.at); return n.i; };
    const fr = b.openings.find((o) => ['front', 'door'].includes(o.type) && side(o) % 2 === 0), f = fr ? side(fr) : 0, k = (f + 2) % 4;
    let o = O[k], q = O[(k + 1) % 4];
    const l = Math.hypot(q.x - o.x, q.z - o.z), to = O[f];
    let e = { x: (q.x - o.x) / l, z: (q.z - o.z) / l }, d = { x: -e.z, z: e.x };
    if ((to.x - o.x) * d.x + (to.z - o.z) * d.z < 0) { o = q; e = { x: -e.x, z: -e.z }; d = { x: -e.z, z: e.x }; }
    const L = l, depth = (to.x - o.x) * d.x + (to.z - o.z) * d.z, t = b.thick, run = L - 2 * t, lo = (p) => { const w = P(p), x = w.x - o.x, z = w.z - o.z; return { u: x * e.x + z * e.z, v: x * d.x + z * d.z }; };
    const at = { front: [], back: [], ends: [[], []] }, doors = { front: [], back: [], ends: [[], []] }, open = [], bare = [], props = {};
    const niches = { back: 0, ends: [0, 0] };
    for (const p of b.openings) {
      const { u, v } = lo(p.at), w = [['back', v], ['front', depth - v], ['end0', u], ['end1', L - u]].sort((x, y) => x[1] - y[1])[0][0];
      const put = (T, val) => (w === 'front' || w === 'back' ? T[w] : T.ends[+w.at(-1)]).push(val), long = w === 'front' || w === 'back';
      if (p.type === 'window') put(at, { at: long ? u - t : v, bottom: p.sill, width: p.width, height: p.height });
      else if (p.type === 'door') put(doors, { ...DOOR, width: p.width, topWidth: DOOR.topWidth + p.width - DOOR.width, height: p.height, at: (long ? u : v) - t });
      else if (p.type === 'niche') { if (w.startsWith('end')) niches.ends[+w.at(-1)]++; }
      else if (p.type === 'front') { open.push(w); if (p.pillar === false) bare.push(w); props[w] = p.pillars ?? 1; }
    }
    const walls = of(b, 'house', { kind: 'building', pattern: 'house' }), pitch = (b.roof.pitch * Math.PI) / 180, floor = Y + b.floor, eave = b.height;
    const fit = { open, backNiches: at.back.length ? 0 : Math.max(1, Math.floor(run / 1.6)), endNiches: niches.ends, frontNiches: !open.length && !at.front.length, gablePegs: true, legs: false, endDoors: doors.ends, windows: at, noEnds: [],
      pillars: open.filter((w) => !bare.includes(w)).flatMap((w) => Array.from({ length: props[w] }, (_, i) => ({ side: w, at: (run * (i + 1)) / (props[w] + 1), size: 0.6 }))) };
    const room = (c, n) => {
      if (Math.abs(n.y) > 0.7) return null;
      const x = c.x - o.x, z = c.z - o.z, u = x * e.x + z * e.z, v = x * d.x + z * d.z, h = Math.hypot(n.x, n.z) || 1, a = (n.x * e.x + n.z * e.z) / h, w = (n.x * d.x + n.z * d.z) / h;
      const into = (p, r, m) => p > t + m && p < L - t - m && r > (open.includes('back') ? -1 : t) + m && r < depth - (open.includes('front') ? -1 : t) - m;
      return !into(u, v, 0.05) && into(u + 0.5 * a, v + 0.5 * w, 0) ? PLASTER : null;
    };
    const pl = { theta: Math.atan2(-e.z, e.x), x: o.x, z: o.z }, colour = GRANITE.map((c) => c * (0.92 + 0.16 * rand()));
    M.level = floor; // (its ground)
    addBuilding(M.col, SCENE_FRAME, pl, { L, depth, thickness: t, eave, roof: 'gable', pitch, front: doors.front, back: { doors: doors.back }, fit, dims: DIMS, use: 'house', entries: { ...ENTRIES, walls }, zones: { slices: [], classify: room } }, colour, `stop:${stop.id}:${b.id}`, floor);
    const put = (x, z) => ({ x: o.x + e.x * x + d.x * z, z: o.z + e.z * x + d.z * z }), neg = (v) => ({ x: -v.x, z: -v.z }), shift = (T) => T.map((q) => ({ ...q, at: q.at + t }));
    for (const [face, D, W] of [[{ at: put(0, depth), along: e, out: d, t0: 0.1, t1: L - 0.1 }, shift(doors.front), shift(at.front)], [{ at: put(0, 0), along: e, out: neg(d), t0: 0.1, t1: L - 0.1 }, shift(doors.back), shift(at.back)],
      [{ at: put(0, 0), along: d, out: neg(e), t0: 0.1, t1: depth - 0.1 }, shift(doors.ends[0]), at.ends[0].filter((w) => w.bottom < eave)], [{ at: put(L, 0), along: d, out: e, t0: 0.1, t1: depth - 0.1 }, shift(doors.ends[1]), at.ends[1].filter((w) => w.bottom < eave)]]) {
      for (const st of dressedStones({ ...face, lean: Math.tan((DIMS.batter.outer * Math.PI) / 180) }, D, W, `${b.id}|${face.out.x.toFixed(2)}`)) M.col.add('walls', SCENE_FRAME, st.geometry, colour.map((c) => c * st.tone), floor, DRESSED);
    }
    // The beam an open front's plate and rafters rest on, from wall to pillar to wall (its height over the floor, as the stones').
    for (const w of open) { const z = w === 'front' ? depth - 0.42 : 0.42, [A, C] = [put(t - 0.2, z), put(L - t + 0.2, z)], y = eave - 0.1; M.col.add('timber', SCENE_FRAME, [pole(new THREE.Vector3(A.x, y, A.z), new THREE.Vector3(C.x, y, C.z), 0.12, 8)], TIMBER, floor, ENTRIES.timber); }
  }
  for (const b of stop.buildings) if (b.roof?.type === 'hip') {
    // From the corner whose inward side lies to the left of the way along the longest wall, as the roof's frame has it.
    // (`rect`: the rectangle its plates lie on, over walls that are not one.)
    const O = (b.roof.rect ?? b.outline).map(P), mid = O.reduce((s, p) => ({ x: s.x + p.x / O.length, z: s.z + p.z / O.length }), { x: 0, z: 0 });
    const len = (i) => Math.hypot(O[(i + 1) % 4].x - O[i].x, O[(i + 1) % 4].z - O[i].z), i = len(0) >= len(1) ? 0 : 1;
    let a = O[i], e = O[i + 1];
    const L = len(i), W = len((i + 1) % 4), h = b.thick / 2 - lean(b.batter) * b.height;
    if (-(e.z - a.z) * (mid.x - a.x) + (e.x - a.x) * (mid.z - a.z) < 0) [a, e] = [e, a];
    const ux = (e.x - a.x) / L, uz = (e.z - a.z) / L, pl = { theta: Math.atan2(-uz, ux), x: a.x - ux * h + uz * h, z: a.z - uz * h - ux * h };
    roof(M.col, { length: L + 2 * h, span: W + 2 * h, eave: Y + b.floor + b.height, pitch: b.roof.pitch, overhang: b.roof.eave, seed: 5540 + b.id.length, put: (g) => place(g, pl), ...keysOf(b) });
  }
}

const FAR = 8192; // m from the scene's origin beyond which single precision (1 mm) is too coarse to build in
/** The stop about a point near it, and where that point is; as it stands within FAR. */
function nearby(stop) {
  const o = stop.P([0, 0]), x = Math.round(o.x), z = Math.round(o.z);
  if (Math.max(Math.abs(x), Math.abs(z)) < FAR) return { stop, x: 0, z: 0 };
  return { stop: { ...stop, P: (p) => { const q = stop.P(p); return { x: q.x - x, z: q.z - z }; }, UV: (a, b) => stop.UV(a + x, b + z) }, x, z };
}

/** The parts of the stops (../stops.mjs, loadStops()): each stop its own, since a shadow texture cannot span two. */
export function stopParts(stops) {
  return stops.flatMap((scene) => {
    const { stop, x, z } = nearby(scene);
    const M = { walls: collector(), ground: collector(), stones: collector(), water: collector(), col: new Collector({ heightAt: () => M.level ?? stop.Y }, () => false, () => Infinity) };
    buildStop(stop, M);
    const name = (k) => `stop-${stop.id}-${k}`, common = { article: ARTICLE, evidence: 'inferred' }, built = (k) => M.col.build(k);
    const gable = stop.buildings.some((b) => b.roof?.type === 'gable');
    // Over a whole hillside the sun textures are coarser, or they outgrow their largest size.
    const texel = stop.model.grain ? { walls: 0.24, roof: 0.18, heads: 0.16 } : { walls: 0.15, roof: 0.12, heads: 0.1 };
    const thatch = { surface: 'thatch', label: `Thatched roofs of ${stop.name}` };
    const parts = [
      { name: name('ground'), label: `Floors of ${stop.name}`, ...common, ...M.ground.build(), surface: 'earth', collide: 'ground', footprint: 0.12, bias: 0.03, sky: 0.5, smooth: { radius: 1.2, cos: 0.97, offset: 0.12 }, sunTexture: { texel: 0.25, k: 2, up: 0.75 } },
      { name: name('walls'), label: `Walls of ${stop.name}`, ...common, ...M.walls.build(), surface: 'stone', collide: 'solid', footprint: 0.2, bias: 0.02, sky: 0.4, atlas: { texel: texel.walls, k: 2, central: true }, smooth: { radius: 3, vertical: 0.4 } },
      { name: name('stones'), label: `Stones of ${stop.name}`, ...common, ...M.stones.build(), surface: 'stone', collide: 'solid', footprint: 0.05, bias: 0.012, sky: 1 },
      { name: name('water'), label: `Water at ${stop.name}`, ...common, ...(stop.water.some((q) => q.spout || q.fall !== undefined) ? M.water.build() : {}), collide: false, footprint: 0.02, bias: 0.005, sky: 0.5 },
      { name: name('roof'), ...common, ...thatch, ...built('roofs'), collide: 'solid', footprint: 1.25, bias: 0.02, sunTexture: { texel: 0.25, k: 3 }, atlas: { texel: texel.roof, central: true }, smooth: { radius: 1.6, cos: 0.85, offset: 0.3 } },
      { name: name('fringe'), ...common, ...thatch, ...built('fringe'), collide: false, smooth: EAVE_LIGHT, footprint: 0.05, bias: 0.01, sky: 1 / 3 },
      { name: name('timber'), label: `Roof frames of ${stop.name}`, ...common, ...built('timber'), collide: false, footprint: 0.05, bias: 0.01, sky: 1 / 3 },
      { name: name('heads'), label: `Walls of ${stop.name}`, ...common, ...built('walls'), surface: gable ? 'plaster' : 'stone', collide: 'solid', footprint: gable ? 0.6 : 0.05, bias: gable ? 0.02 : 0.01, sky: 0.5, ...(gable ? { atlas: { texel: texel.heads, k: 2, adopt: 0.06, central: true }, smooth: { radius: 2.4, vertical: 0.4 }, skyFootprint: 0.5 } : {}) },
    ].filter((p) => p.geometry);
    if (x || z) for (const p of parts) p.geometry.translate(x, 0, z);
    console.log(`Stop ${stop.name}: ${parts.map((p) => `${p.name.split('-').at(-1)} ${(p.geometry.index ?? p.geometry.attributes.position).count / 3}`).join(', ')} triangles`);
    return parts;
  });
}
