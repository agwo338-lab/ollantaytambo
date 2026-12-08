// Paved streets and their water channels.
//
// Valer Barcena (2024) recorded the channels of the town's streets: in Pata,
// Horno and Laris Calle a supply channel on the left (east) flank, against the
// kancha fronts or, in Laris Calle, the terrace wall; in Chaupi Calle a small
// rain drain alternating sides along the three southern blocks; and a central
// drain in Chachacomayoq, the first transverse street. The carriageway is of
// small flat stones in clay mortar, falling toward the channel. Sections and
// falls are in src/shared/params/town.js.
//
// Each street is a strip along chords between grid nodes. Long streets run
// continuously through the junctions; cross streets stop at the long
// streets' edges and pass just under their paving. A strip side follows a
// traced wall (data/features) where one runs along it, else the grid's street
// edge. The strip lies a few centimetres above the ground mesh. Ground cells
// that would show inside an open channel are cut away (`cutsGround`); the
// strip carries lips beyond its edges, mostly under the walls, that cover the
// cut cells, and slabs over the first and last metres of each channel run,
// where the channel passes under the street.

import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LANDCOVER, TOWN, values } from '../../../src/shared/params/index.js';

const T = values(TOWN);
const ST = T.street;
const PAVING = T.albedo.paving;
const STONE = T.albedo.channelStone;
const WATER = values(LANDCOVER).albedo.water;

const EPS = 0.03; // paving above the ground mesh (m)
const EPS_CROSS = 0.025; // cross streets pass under the long streets at junctions
const ROW = 1; // m between cross-section rows
const ACROSS = 0.9; // m between paving vertices across the street
const LIP = 1.45; // ground cut around a channel reaches this far (1 m cells at any bearing)
const COVER = 1.5; // slab over the first and last metres of a channel run; streets also run this far past their end nodes
const INSET = 0.02; // channel face off the wall face

const sub = (a, b) => ({ x: a.x - b.x, z: a.z - b.z });
const add = (a, b) => ({ x: a.x + b.x, z: a.z + b.z });
const mul = (a, s) => ({ x: a.x * s, z: a.z * s });
const dot = (a, b) => a.x * b.x + a.z * b.z;
const cross2 = (a, b) => a.x * b.z - a.z * b.x;
const len = (a) => Math.hypot(a.x, a.z);
const norm = (a) => mul(a, 1 / len(a));
const lerp = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
const perp = (t) => ({ x: -t.z, z: t.x }); // right of t, seen from above with x east, z south
const meet = (p1, d1, p2, d2) => {
  const den = cross2(d1, d2);
  if (Math.abs(den) < 1e-6) return null;
  return add(p1, mul(d1, cross2(sub(p2, p1), d2) / den));
};
const hash = (x, z) => {
  let h = Math.imul(Math.round(x * 50) ^ 0x27d4eb2d, 0x85ebca6b) ^ Math.imul(Math.round(z * 50), 0xc2b2ae35);
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12;
  return (h >>> 0) / 4294967296;
};

// Channels of the long streets (west to east, as in grid.LONG_STREETS) and of
// the cross streets (by number). `side(k)` gives the side of the k-th chord
// from the south (or west): 'E'/'W' (long), 'C' (centre) or null.
const LONG_CHANNELS = [
  { key: 'pata', spec: ST.channel.pata, wet: true, side: () => 'E', label: 'Water channel of Pata Calle', ref: 'sect. 4.4.2.1, Fig. 26 (p. 175)' },
  { key: 'chaupi', spec: ST.channel.chaupi, wet: false, side: (k) => ['W', 'E', 'W'][k] ?? null, label: 'Rain drain of Chaupi Calle', ref: 'sect. 4.4.2.5 (p. 184): against the kancha fronts, alternating sides, on the three southern blocks' },
  { key: 'horno', spec: ST.channel.horno, wet: true, side: () => 'E', label: 'Water channel of Horno Calle', ref: 'sect. 4.3.2.3 (p. 130)' },
  { key: 'lari', spec: ST.channel.lari, wet: true, side: () => 'E', label: 'Water channel of Laris Calle', ref: 'sect. 4.4.2.2, Figs. 27–28 (p. 178)' },
];
const CROSS_CHANNELS = {
  1: { key: 'chachacomayoq', spec: ST.channel.cross, wet: false, side: () => 'C', label: 'Central rain drain of Chachacomayoq', ref: 'sect. 4.4.2.4, Fig. 30 (p. 183)' },
};

/** Whether convex polygons a and b (arrays of {x, z}) overlap (separating axes). */
function overlaps(a, b) {
  for (const poly of [a, b]) {
    for (let i = 0; i < poly.length; i++) {
      const e = sub(poly[(i + 1) % poly.length], poly[i]);
      const ax = perp(e);
      let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
      for (const p of a) { const v = dot(p, ax); a0 = Math.min(a0, v); a1 = Math.max(a1, v); }
      for (const p of b) { const v = dot(p, ax); b0 = Math.min(b0, v); b1 = Math.max(b1, v); }
      if (a1 < b0 || b1 < a0) return false;
    }
  }
  return true;
}

/**
 * @param grid loadGrid()
 * @param ground the edited ground { heightAt }
 * @param groundAlbedo (x, z) => [r, g, b], the town ground's own albedo, for the lips
 * @param nearestWall (x, z) => distance to the nearest traced wall line
 * @param halfStreet half the street width (m)
 * @param groundEntry feature-table entry for the lips (they continue the ground)
 * @returns { geometry, albedo, features, cutsGround(a, b, c), summary }
 */
export function buildStreets({ grid, ground, groundAlbedo, nearestWall, halfStreet, groundEntry, onPlaza = () => false, alleys = [] }) {
  const key = (p) => `${p.x.toFixed(3)},${p.z.toFixed(3)}`;

  // Distance from the street centre to a side: the traced wall face where a
  // traced wall runs along this side, else the grid's street edge.
  const sideOffset = (a, b, n) => {
    const ts = [];
    for (const s of [0.15, 0.3, 0.7, 0.85]) {
      const p = add(lerp(a, b, s), mul(n, halfStreet));
      let best = { d: Infinity, t: 0 };
      for (let t = -1.2; t <= 1.2001; t += 0.05) {
        const q = add(p, mul(n, t));
        const d = nearestWall(q.x, q.z);
        if (d < best.d) best = { d, t };
      }
      if (best.d < 0.15) ts.push(best.t);
    }
    if (ts.length < 3) return halfStreet;
    ts.sort((u, v) => u - v);
    const mid = ts[Math.floor(ts.length / 2)];
    return ts.at(-1) - ts[0] < 0.5 ? Math.max(0.4, halfStreet + mid) : halfStreet;
  };

  const chord = (a, b, extra = {}) => {
    const t = norm(sub(b, a));
    return { a, b, t, n: perp(t), L: len(sub(b, a)), ...extra };
  };

  // --- Long streets: nodes south to north, chords, mitred edges ---------------
  const chains = [];
  const longChains = grid.longs.map((street, c) => {
    const pts = new Map();
    for (const b of grid.blocks) {
      if (b.col === c) [b.corners[0], b.corners[3]].forEach((p) => pts.set(key(p), p));
      if (b.col === c - 1) [b.corners[1], b.corners[2]].forEach((p) => pts.set(key(p), p));
    }
    const nodes = [...pts.values()].sort((p, q) => dot(p, grid.U) - dot(q, grid.U));
    const ch = LONG_CHANNELS[c];
    const real = nodes.slice(0, -1).map((a, k) => {
      const side = { E: 'R', W: 'L', C: 'C' }[ch?.side(k)] ?? null; // facing north, east is on the right
      const c0 = chord(a, nodes[k + 1], { side });
      c0.oL = sideOffset(c0.a, c0.b, mul(c0.n, -1));
      c0.oR = sideOffset(c0.a, c0.b, c0.n);
      return c0;
    });
    const first = real[0], last = real.at(-1);
    const chords = [
      chord(sub(first.a, mul(first.t, COVER)), first.a, { side: first.side, oL: first.oL, oR: first.oR, ext: true }),
      ...real,
      chord(last.b, add(last.b, mul(last.t, COVER)), { side: last.side, oL: last.oL, oR: last.oR, ext: true }),
    ];
    // Mitred edges: consecutive chords' offset lines meet at the node.
    chords.forEach((k, i) => {
      const edge = (o, sgn, p) => add(p, mul(k.n, sgn * o));
      const prev = chords[i - 1], next = chords[i + 1];
      // Where the two offsets differ and the chords are nearly in line, the
      // lines meet far off: step between them at the node instead.
      const mitre = (o1, c1, o2, c2, sgn, at) => {
        if (!c1) return edge(o2, sgn, at);
        const p = meet(add(c1.a, mul(c1.n, sgn * o1)), c1.t, add(c2.a, mul(c2.n, sgn * o2)), c2.t);
        if (p && len(sub(p, at)) < Math.max(o1, o2) * 1.5 + 0.5) return p;
        return add(at, mul(norm(add(c1.n, c2.n)), sgn * (o1 + o2) / 2));
      };
      k.Ls = mitre(prev?.oL, prev, k.oL, k, -1, k.a);
      k.Rs = mitre(prev?.oR, prev, k.oR, k, 1, k.a);
      k.Le = next ? mitre(k.oL, k, next.oL, next, -1, k.b) : edge(k.oL, -1, k.b);
      k.Re = next ? mitre(k.oR, k, next.oR, next, 1, k.b) : edge(k.oR, 1, k.b);
    });
    const chain = { name: street.name, slug: ch.key, channel: ch, chords, eps: EPS, nodes };
    chains.push(chain);
    return chain;
  });

  // --- Cross streets: one chain per chord, clipped to the long streets -------
  const crossOf = (b, north) => {
    const split = grid.blocks.some((o) => o.row === b.row && o.col === b.col && o.part === 1);
    if (!north) return b.part === 1 ? { number: 4, name: "Atoq K'iklla" } : grid.crosses[b.row];
    return split && b.part === 0 ? { number: 4, name: "Atoq K'iklla" } : grid.crosses[b.row + 1];
  };
  const seen = new Set();
  for (const b of grid.blocks) {
    for (const north of [false, true]) {
      const street = crossOf(b, north);
      if (street.edge) continue; // the town's south edge is no Inca street
      const [A, B] = north ? [b.corners[3], b.corners[2]] : [b.corners[0], b.corners[1]];
      const id = `${key(A)}|${key(B)}`;
      if (seen.has(id)) continue;
      seen.add(id);
      const ch = CROSS_CHANNELS[street.number] ?? null;
      const k = chord(A, B, { side: ch ? 'C' : null });
      k.oL = sideOffset(A, B, mul(k.n, -1));
      k.oR = sideOffset(A, B, k.n);
      // Clip to the long streets: the left (north) edge meets the long
      // street's chord north of the node, the right (south) edge the chord
      // south of it.
      const clip = (P, longChain, sideSign, end) => {
        const m = longChain.nodes.findIndex((q) => key(q) === key(P));
        const north = longChain.chords[m + 1], south = longChain.chords[m];
        const edgeOf = (lc) => add(lc.a, mul(lc.n, sideSign * (sideSign > 0 ? lc.oR : lc.oL)));
        const pull = mul(k.t, end ? 0.1 : -0.1); // reach just under the long street's paving
        const Lp = meet(add(A, mul(k.n, -k.oL)), k.t, edgeOf(north), north.t);
        const Rp = meet(add(A, mul(k.n, k.oR)), k.t, edgeOf(south), south.t);
        return [add(Lp, pull), add(Rp, pull)];
      };
      [k.Ls, k.Rs] = clip(A, longChains[b.col], 1, false);
      [k.Le, k.Re] = clip(B, longChains[b.col + 1], -1, true);
      chains.push({ name: street.name, slug: ch?.key ?? `cross-${street.number}`, channel: ch, chords: [k], eps: EPS_CROSS });
    }
  }

  // --- Alleys of the deep northern blocks: unpaved, a small drain down the
  // middle (Protzen, Epilogue: blocks 18 and 20; section a choice) ----------
  for (const al of alleys) {
    const t = norm(sub(al.b, al.a));
    const k = chord(sub(al.a, mul(t, 0.1)), add(al.b, mul(t, 0.1)), { side: 'C', bare: true });
    k.oL = k.oR = T.north.alley / 2;
    [k.Ls, k.Rs, k.Le, k.Re] = [add(k.a, mul(k.n, -k.oL)), add(k.a, mul(k.n, k.oR)), add(k.b, mul(k.n, -k.oL)), add(k.b, mul(k.n, k.oR))];
    const ch = { key: `alley-${al.block}`, spec: ST.channel.cross, wet: false, label: 'Drain of the alley through the block', source: 'protzen2014',
      ref: 'Epilogue, "Sector Qozqo": a channel along an alley running north–south through blocks 18 and 20; section taken from the Chachacomayoq drain (choice)' };
    chains.push({ name: 'Alley', slug: ch.key, channel: ch, chords: [k], eps: EPS_CROSS - 0.005 });
  }

  // --- Feature entries ----------------------------------------------------------
  const keys = [groundEntry];
  const entry = (e) => { const i = keys.findIndex((k) => k.key === e.key); return i >= 0 ? i : keys.push(e) - 1; };
  const paveEntry = (chain) => entry({
    key: `street:${chain.name}`, label: `${chain.name}: paved carriageway`, kind: 'street', pattern: 'paving', evidence: 'inferred', source: 'valer2024',
    ref: 'pp. 133–135, small flat stones in clay mortar, described for Chachacomayoq and Chaupi Calle (restored in cement)',
  });
  const channelEntry = (ch) => entry(ch.source ? { key: `channel:${ch.key}`, label: ch.label, kind: 'canal', evidence: 'inferred', source: ch.source, ref: ch.ref }
    : { key: `channel:${ch.key}`, label: ch.label, kind: 'canal', evidence: 'sourced', source: 'valer2024', ref: `${ch.ref}; section restored in cement` });
  const waterEntry = (ch) => entry({
    key: `water:${ch.key}`, label: `Water in the ${ch.label.replace('Water channel', 'channel')}`, kind: 'canal', evidence: 'choice', source: 'valer2024',
    ref: 'a supply channel after Gibaja (Conclusions); the level is a modelling choice',
  });

  // --- Mesh ----------------------------------------------------------------------
  const UP = new THREE.Vector3(0, 1, 0);
  const pos = [], nor = [], col = [], fid = [];
  const bands = [];
  const tri = (p, q, r, colour, f, facing) => {
    const e1 = new THREE.Vector3().subVectors(q, p), e2 = new THREE.Vector3().subVectors(r, p);
    const n = new THREE.Vector3().crossVectors(e1, e2);
    if (n.lengthSq() < 1e-12) return;
    if (n.dot(facing) < 0) [q, r] = [r, q], n.negate();
    // Walking surfaces fall a few per cent at most: an upright normal lets
    // neighbouring triangles share vertices.
    if (facing === UP) n.set(0, 1, 0); else n.normalize();
    for (const v of [p, q, r]) {
      pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z);
      const c = typeof colour === 'function' ? colour(v) : colour;
      col.push(c[0], c[1], c[2]); fid.push(f);
    }
  };
  const quad = (a, b, c, d, colour, f, facing) => { tri(a, b, c, colour, f, facing); tri(a, c, d, colour, f, facing); };
  const pave = (v) => { const j = 0.92 + 0.16 * hash(v.x, v.z); return PAVING.map((x) => x * j); };
  const stone = (v) => { const j = 0.9 + 0.2 * hash(v.x, v.z); return STONE.map((x) => x * j); };
  const lip = (v) => groundAlbedo(v.x, v.z);

  let channelMetres = 0;
  for (const chain of chains) {
    const ch = chain.channel;
    const spec = ch?.spec;
    const paveId = chain.chords.every((k) => k.bare) ? 0 : paveEntry(chain);
    // A street ends at the plaza's edge: where both sides of a chord are
    // plaza, the strip is plaza earth, flush, and only the channel crosses.
    const plazaChord = (k) => [0.25, 0.5, 0.75].every((f) => {
      const p = lerp(k.a, k.b, f);
      return onPlaza(add(p, mul(k.n, -(k.oL + 1)))) && onPlaza(add(p, mul(k.n, k.oR + 1)));
    });
    chain.chords.forEach((k) => { k.bare = k.bare || plazaChord(k); });
    // Rows: every chord sampled at ROW, plus the points where a channel run
    // opens or closes; runs are maximal stretches with the same side.
    const sTot = []; let acc = 0;
    chain.chords.forEach((k) => { sTot.push(acc); acc += k.L; });
    const runs = [];
    chain.chords.forEach((k, i) => {
      if (!k.side) return;
      const r = runs.at(-1);
      if (r && r.side === k.side && r.end === i) r.end = i + 1;
      else runs.push({ side: k.side, start: i, end: i + 1 });
    });
    for (const r of runs) {
      r.s0 = sTot[r.start];
      r.s1 = sTot[r.end - 1] + chain.chords[r.end - 1].L;
      r.open0 = r.s0 + COVER; r.open1 = r.s1 - COVER;
      channelMetres += Math.max(0, r.open1 - r.open0);
    }
    const runAt = (s) => runs.find((r) => s >= r.s0 - 1e-6 && s <= r.s1 + 1e-6);

    const rows = []; // { s, k (chord index), L, R }
    chain.chords.forEach((k, i) => {
      const cuts = new Set([0, k.L]);
      const m = Math.max(1, Math.ceil(k.L / ROW));
      for (let j = 1; j < m; j++) cuts.add((k.L * j) / m);
      for (const r of runs) for (const s of [r.open0, r.open1]) if (s > sTot[i] + 1e-3 && s < sTot[i] + k.L - 1e-3) cuts.add(s - sTot[i]);
      const list = [...cuts].sort((a, b) => a - b);
      for (const s of list) {
        if (i > 0 && s === 0) continue; // shared with the previous chord's last row
        const f = s / k.L;
        rows.push({ s: sTot[i] + s, k: i, L: lerp(k.Ls, k.Le, f), R: lerp(k.Rs, k.Re, f) });
      }
    });

    // Channel span across a row, measured from L along the row.
    const span = (row, side) => {
      const w = len(sub(row.R, row.L));
      if (side === 'L') return [INSET, INSET + spec.width];
      if (side === 'R') return [w - INSET - spec.width, w - INSET];
      return [w / 2 - spec.width / 2, w / 2 + spec.width / 2];
    };
    const at = (row, u) => add(row.L, mul(norm(sub(row.R, row.L)), u));
    const h = (p) => ground.heightAt(p.x, p.z) + chain.eps;

    // Channel floor along each run: the ground under its centre less the
    // depth, never rising downstream (water runs from the higher end).
    for (const r of runs) {
      const rr = rows.filter((row) => row.s >= r.s0 - 1e-6 && row.s <= r.s1 + 1e-6);
      for (const row of rr) { const [a, b] = span(row, r.side); row.floor = h(at(row, (a + b) / 2)) - spec.depth; }
      if (rr[0].floor < rr.at(-1).floor) rr.reverse();
      for (let i = 1; i < rr.length; i++) rr[i].floor = Math.min(rr[i].floor, rr[i - 1].floor);
      for (const row of rr) row.run = r;
    }

    const lipsOf = (side, w) => {
      if (!side) return [0, 0];
      const far = Math.max(0, spec.width + INSET + LIP - w) + 0.1;
      if (side === 'L') return [LIP, far];
      if (side === 'R') return [far, LIP];
      const half = Math.max(0, spec.width / 2 + LIP - w / 2) + 0.1;
      return [half, half];
    };

    for (let i = 0; i + 1 < rows.length; i++) {
      const r0 = rows[i], r1 = rows[i + 1];
      const k = chain.chords[r0.k === r1.k ? r0.k : r1.k];
      const sMid = (r0.s + r1.s) / 2;
      const run = k.side ? runAt(sMid) : null;
      const open = run && sMid > run.open0 && sMid < run.open1;
      const w = len(sub(r0.R, r0.L));
      const [lipL, lipR] = lipsOf(k.side, w);
      const surface = k.bare ? lip : pave, surfaceId = k.bare ? 0 : paveId;
      const tDir = new THREE.Vector3(k.t.x, 0, k.t.z);

      // Knots across the row: { u (row) => distance from L, y (row, p) => height, cf: cross-fall applies }.
      const chanSpan = k.side ? span(r0, k.side) : null; // widths vary little along a chord
      const fall = (u) => {
        if (!chanSpan) return 0;
        const [a, b] = chanSpan;
        return ST.crossFall * (u < a ? a - u : u > b ? u - b : 0);
      };
      const grade = (row, u) => { const p = at(row, u); return new THREE.Vector3(p.x, h(p) + fall(u), p.z); };
      const flat = (row, u) => { const p = at(row, u); return new THREE.Vector3(p.x, h(p), p.z); };
      const level = (row, u, y) => { const p = at(row, u); return new THREE.Vector3(p.x, y, p.z); };

      // Paving between two u's, with vertices every ACROSS.
      const paveStrip = (u0fn, u1fn) => {
        const n = Math.max(1, Math.ceil((u1fn(r0) - u0fn(r0)) / ACROSS));
        for (let j = 0; j < n; j++) {
          const u = (row, t) => u0fn(row) + (u1fn(row) - u0fn(row)) * t;
          quad(grade(r0, u(r0, j / n)), grade(r0, u(r0, (j + 1) / n)), grade(r1, u(r1, (j + 1) / n)), grade(r1, u(r1, j / n)), surface, surfaceId, UP);
        }
      };
      const wid = (row) => len(sub(row.R, row.L));
      const toward = (row, u) => { const d = norm(sub(row.R, row.L)); return new THREE.Vector3(d.x * u, 0, d.z * u); };

      // Lips beyond the edges (ground albedo; the junction overlaps are paved).
      if (lipL > 0) quad(flat(r0, -lipL), grade(r0, 0), grade(r1, 0), flat(r1, -lipL), lip, 0, UP);
      if (lipR > 0) quad(grade(r0, wid(r0)), flat(r0, wid(r0) + lipR), flat(r1, wid(r1) + lipR), grade(r1, wid(r1)), lip, 0, UP);

      if (!k.side) { paveStrip(() => 0, wid); continue; }
      const A = (row) => span(row, k.side)[0], B = (row) => span(row, k.side)[1];
      paveStrip(() => 0, A);
      paveStrip(B, wid);
      const chId = channelEntry(ch);
      if (!open) {
        // Slab over the channel.
        quad(grade(r0, A(r0)), grade(r0, B(r0)), grade(r1, B(r1)), grade(r1, A(r1)), stone, chId, UP);
        continue;
      }
      const bottom = (row) => (ch.wet ? row.floor + ST.supplyLevel * spec.depth : row.floor);
      const inward = toward(r0, 1);
      // Side walls of the channel, from the paving down to the water or floor.
      quad(grade(r0, A(r0)), level(r0, A(r0), bottom(r0)), level(r1, A(r1), bottom(r1)), grade(r1, A(r1)), stone, chId, inward);
      quad(grade(r0, B(r0)), level(r0, B(r0), bottom(r0)), level(r1, B(r1), bottom(r1)), grade(r1, B(r1)), stone, chId, inward.clone().negate());
      // Water surface or dry floor.
      quad(level(r0, A(r0), bottom(r0)), level(r0, B(r0), bottom(r0)), level(r1, B(r1), bottom(r1)), level(r1, A(r1), bottom(r1)),
        ch.wet ? WATER : stone, ch.wet ? waterEntry(ch) : chId, UP);
      // Caps where the channel runs under a slab.
      for (const [row, s, dir] of [[r0, r0.s, 1], [r1, r1.s, -1]]) {
        if (Math.abs(s - run.open0) > 1e-6 && Math.abs(s - run.open1) > 1e-6) continue;
        quad(grade(row, A(row)), grade(row, B(row)), level(row, B(row), bottom(row)), level(row, A(row), bottom(row)), stone, chId, tDir.clone().multiplyScalar(dir));
      }
      // The ground under the open channel is cut away.
      bands.push([at(r0, A(r0) - 0.01), at(r0, B(r0) + 0.01), at(r1, B(r1) + 0.01), at(r1, A(r1) - 0.01)]);
    }
  }

  let geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3));
  geometry.setAttribute('feature', new THREE.BufferAttribute(new Uint16Array(fid), 1));
  geometry = mergeVertices(geometry, 1e-4);
  const albedo = new Float32Array(geometry.attributes.color.array);
  const ids = new Uint16Array(geometry.attributes.feature.array);
  geometry.deleteAttribute('color');
  geometry.deleteAttribute('feature');

  // Bands by 4 m cell, for the ground cut.
  const CELL = 4, cells = new Map();
  bands.forEach((poly, i) => {
    const xs = poly.map((p) => p.x), zs = poly.map((p) => p.z);
    for (let cx = Math.floor(Math.min(...xs) / CELL); cx <= Math.floor(Math.max(...xs) / CELL); cx++) {
      for (let cz = Math.floor(Math.min(...zs) / CELL); cz <= Math.floor(Math.max(...zs) / CELL); cz++) {
        const c = `${cx},${cz}`;
        if (!cells.has(c)) cells.set(c, []);
        cells.get(c).push(i);
      }
    }
  });
  const cutsGround = (a, b, c) => {
    const t = [a, b, c];
    const xs = t.map((p) => p.x), zs = t.map((p) => p.z);
    const cand = new Set();
    for (let cx = Math.floor(Math.min(...xs) / CELL); cx <= Math.floor(Math.max(...xs) / CELL); cx++) {
      for (let cz = Math.floor(Math.min(...zs) / CELL); cz <= Math.floor(Math.max(...zs) / CELL); cz++) {
        for (const i of cells.get(`${cx},${cz}`) ?? []) cand.add(i);
      }
    }
    for (const i of cand) if (overlaps(t, bands[i])) return true;
    return false;
  };

  // The walkable lanes for the life layer: each chord with its side offsets and channel side.
  const lanes = chains.flatMap((c) => c.chords.filter((k) => !k.ext).map((k) => ({ a: k.a, b: k.b, oL: k.oL, oR: k.oR, side: k.side, name: c.name })));
  return {
    geometry, albedo, features: { keys, ids }, cutsGround, lanes,
    summary: `streets: ${chains.length} chains, ${channelMetres.toFixed(0)} m of open channel, sides on traced walls: ${
      chains.flatMap((c) => c.chords.filter((k) => !k.ext).flatMap((k) => [k.oL, k.oR])).filter((o) => o !== halfStreet).map((o) => o.toFixed(2)).join(' ')}`,
  };
}
