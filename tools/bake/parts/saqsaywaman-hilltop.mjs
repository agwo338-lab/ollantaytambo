// The buildings on Saqsaywaman's hilltop, on the foundations the laser survey
// shows (data/sites/cusco/plan/hilltop.json): the round tower and the square
// ones, stepped bodies one on another, and thatched halls built with the
// town's kit (./town.mjs).

import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { SITE_DATA } from '../../../src/shared/config.js';
import { CU_SAQSAYWAMAN, TOWN, values } from '../../../src/shared/params/index.js';
import { hipRoof, EAVE_LIGHT } from '../town/thatch.mjs';
import { addBuilding, Collector, roofLook, SCENE_FRAME } from './town.mjs';
import { collector } from './temple.mjs';
import { mason } from '../dry-stone.mjs';

const P = values(CU_SAQSAYWAMAN).hilltop, { thatch: [CORD, THATCH] } = values(TOWN).albedo, ROOF = values(TOWN).roof;
const RAD = Math.PI / 180, lerp = (a, b, t) => a + (b - a) * t;
export const HILLTOP = JSON.parse(readFileSync(`${SITE_DATA}/plan/hilltop.json`, 'utf8'));
const E = (key, label, evidence, ref, extra = {}) => ({ key: `saqsaywaman:${key}`, label, kind: 'building', evidence, source: 'marBeltran2014', ref, ...extra });

/** An upright face from a to b ([x, z] each, with the wall's lean and normals), with a tapering window let through it if `win`. */
function panel(out, { at, y0, y1, win = null, inside }) {
  // at(t, y) => { p: [x, y, z], n: [x, y, z] }
  const quad = (t0, t1, a0, a1) => { // corners in (t, y); a0, a1: t at the lower and the upper edge where they differ
    const ny = Math.max(1, Math.round((a1 - a0) / 1.1)), nx = Math.max(1, Math.round((Math.max(t1[0], t1[1]) - Math.min(t0[0], t0[1])) * 2));
    const base = out.pos.length / 3;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const v = j / ny, l = lerp(t0[0], t0[1], v), r = lerp(t1[0], t1[1], v), q = at(lerp(l, r, i / nx), lerp(a0, a1, v));
      out.pos.push(...q.p); out.nor.push(...(inside ? q.n.map((k) => -k) : q.n));
    }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = base + j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; if (inside) out.idx.push(a, b, d, a, d, c); else out.idx.push(a, d, b, a, c, d); }
  };
  if (!win) { quad([0, 0], [1, 1], y0, y1); return; }
  const { sill, height, half } = win, w0 = half, w1 = half * 0.8, top = sill + height;
  if (sill > y0 + 0.02) quad([0, 0], [1, 1], y0, sill);
  quad([0, 0], [0.5 - w0, 0.5 - w1], sill, top); quad([0.5 + w0, 0.5 + w1], [1, 1], sill, top);
  quad([0, 0], [1, 1], top, y1);
}

/** A tower of stepped bodies: `ring(d, y)`: the outer line `d` m inside the first body's as [{ p, n }], per corner segment pairs. */
function tower(t, C, X, turn) {
  const { stones, roofs } = C, key = E(t.id, t.label, 'inferred', t.ref, { pattern: 'ashlar' }), stone = { ...key, key: `${key.key}-stone`, pattern: 'pecked' }, floorKey = E(`${t.id}-terrace`, 'Flat roof of the tower\'s step', 'choice', 'Flat roofs as terraces, after the second of Mar and Beltrán-Caballero\'s alternatives', { pattern: 'pecked' });
  const thick = P.tower.thick, lean = P.tower.lean, colour = P.andesite, round = !!t.round;
  const centre = round ? X(...t.round) : null, base = 3500 + t.floor;
  const [cu, su] = [Math.cos(turn), Math.sin(turn)];
  /** The segments of a body's outline, `d` m inside it: { a, b (scene), na, nb }. */
  const outline = (size, d) => {
    if (round) { const n = Math.max(20, Math.round((2 * Math.PI * size) / 1.7)), q = (i) => { const w = (i / n) * 2 * Math.PI; return [Math.cos(w), Math.sin(w)]; };
      return Array.from({ length: n }, (_, i) => { const a = q(i), b = q((i + 1) % n), r = size - d; return { a: [centre[0] + a[0] * r, centre[1] + a[1] * r], b: [centre[0] + b[0] * r, centre[1] + b[1] * r], na: a, nb: b }; }); }
    const [L, W] = t.size, i = size + d, corners = [[i, i], [L - i, i], [L - i, W - i], [i, W - i]].map(([u, v]) => X(t.at[0] + cu * u - su * v, t.at[1] + su * u + cu * v));
    return corners.flatMap((a, k) => { const b = corners[(k + 1) % 4], l = Math.hypot(b[0] - a[0], b[1] - a[1]), full = (k % 2 ? W : L) - 2 * size, n = Math.max(2, Math.round(full / 1.9)), nn = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l], pn = [nn[1], -nn[0]], qn = [-nn[1], nn[0]]; // (its neighbours' faces: the corners are mitred)
      return Array.from({ length: n }, (_, j) => ({ a: [lerp(a[0], b[0], j / n), lerp(a[1], b[1], j / n)], b: [lerp(a[0], b[0], (j + 1) / n), lerp(a[1], b[1], (j + 1) / n)], na: nn, nb: nn, oa: j ? nn : [nn[0] + pn[0], nn[1] + pn[1]], ob: j < n - 1 ? nn : [nn[0] + qn[0], nn[1] + qn[1]] })); });
  };
  const put = (out, col, k) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(out.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(out.nor, 3)); g.setIndex(out.idx); stones.add(g, col, k); };
  const off = (s, f) => [0, 1].map((k) => lerp((s.oa ?? s.na)[k], (s.ob ?? s.nb)[k], f));
  let y = base;
  const doorDir = [Math.cos(t.door * RAD), Math.sin(t.door * RAD)];
  t.bodies.forEach(([size, height], b) => {
    const last = b === t.bodies.length - 1, y0 = b ? y - 0.1 : base - 1.2, head = y + height + (last ? 0 : P.tower.parapet), S = outline(size, 0);
    const doorAt = S.map((s, i) => [(s.na[0] + s.nb[0]) * doorDir[0] + (s.na[1] + s.nb[1]) * doorDir[1], i, s]);
    const best = Math.max(...doorAt.map((q) => q[0])), same = doorAt.filter((q) => q[0] > best - 1e-3), door = same[same.length >> 1][1];
    const face = { pos: [], nor: [], idx: [] }, inner = { pos: [], nor: [], idx: [] }, trim = { pos: [], nor: [], idx: [] };
    const holes = [];
    S.forEach((s, i) => {
      const L = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]), isDoor = i === door;
      const win = isDoor ? { sill: y + 0.02, height: Math.min(2.2, height - 0.7), half: 0.55 / L } : (i - door + 400) % 2 === 0 && !(b === 0 && !P.tower.windowsBelow) ? { sill: y + P.window.sill, height: Math.min(P.window.height, height - P.window.sill - 0.6), half: P.window.width / 2 / L } : null;
      const outer = (f, yy) => { const n = [lerp(s.na[0], s.nb[0], f), lerp(s.na[1], s.nb[1], f)], o = off(s, f), l = Math.hypot(...n) || 1, d = lean * (yy - y0); return { p: [lerp(s.a[0], s.b[0], f) - o[0] * d, yy, lerp(s.a[1], s.b[1], f) - o[1] * d], n: [n[0] / l, 0, n[1] / l] }; };
      const back = (f, yy) => { const n = [lerp(s.na[0], s.nb[0], f), lerp(s.na[1], s.nb[1], f)], o = off(s, f), l = Math.hypot(...n) || 1; return { p: [lerp(s.a[0], s.b[0], f) - o[0] * thick, yy, lerp(s.a[1], s.b[1], f) - o[1] * thick], n: [n[0] / l, 0, n[1] / l] }; };
      if (!round) panel(face, { at: outer, y0, y1: head, win, inside: false });
      panel(inner, { at: back, y0, y1: head, win, inside: true });
      if (win && round) holes.push({ s: (i + 0.5) * L, width: [win.half * 2 * L, win.half * 1.6 * L], height: win.height, sill: win.sill - y0, frame: isDoor ? 0.3 : 0.34, door: true });
      if (win && !round) { // the reveals: sill, jambs, lintel
        const { sill, height: h, half } = win, q = [[0.5 - half, sill], [0.5 + half, sill], [0.5 + half * 0.8, sill + h], [0.5 - half * 0.8, sill + h]], mid = [0.5, sill + h / 2];
        for (let k = 0; k < 4; k++) { const [c, d] = [q[k], q[(k + 1) % 4]], v = [outer(...c).p, outer(...d).p, back(...d).p, back(...c).p], m = outer(...mid).p, o = trim.pos.length / 3;
          const u = [0, 1, 2].map((e) => v[1][e] - v[0][e]), w = [0, 1, 2].map((e) => v[3][e] - v[0][e]); let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const l = Math.hypot(...n); n = n.map((e) => e / l);
          const flip = n.reduce((a, e, i2) => a + e * (m[i2] - v[0][i2]), 0) < 0; if (flip) n = n.map((e) => -e);
          for (const p of v) { trim.pos.push(...p); trim.nor.push(...n); } trim.idx.push(...(flip ? [o, o + 2, o + 1, o, o + 3, o + 2] : [o, o + 1, o + 2, o, o + 2, o + 3])); } }
      // The head of the wall.
      if (round) return;
      const o = trim.pos.length / 3, v = [outer(0, head).p, outer(1, head).p, back(1, head).p, back(0, head).p];
      for (const p of v) { trim.pos.push(...p); trim.nor.push(0, 1, 0); }
      trim.idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
    });
    if (round) { // the curved face stone by stone, its courses level
      const ring = [...S, S[0]].map((q) => ({ p: q.a, foot: y0, held: head }));
      const m = mason(stones, { colour, tone: [0.9, 1.08], joint: 0.02, swell: 0.02 });
      m.pierced(`${t.id}|${b}`, ring, { thick, lean, courses: Math.round((head - y0) / P.tower.course), grade: 0.985, breast: 0, bury: 0, back: false, key: stone, even: 1, great: 0.04, aspect: [1.3, 2.2], plain: true, colour }, holes, { colour, key: stone });
    } else put(face, colour, key); put(inner, colour.map((v) => v * 0.95), key); put(trim, colour, key);
    y += height;
    if (!last) { // the terrace on its walls, seen from above and, through the windows, from below
      const slab = { pos: [], nor: [], idx: [] }, c = round ? centre : X(t.at[0] + (cu * t.size[0] - su * t.size[1]) / 2, t.at[1] + (su * t.size[0] + cu * t.size[1]) / 2), R = outline(size, thick * 0.8), steps = 7;
      for (const [yy, n] of [[y, 1], [y - 0.45, -1]]) for (const s of R) for (let k = 0; k < steps; k++) {
        const q = (p, f) => [lerp(c[0], p[0], f), yy, lerp(c[1], p[1], f)], f0 = k / steps, f1 = (k + 1) / steps, o = slab.pos.length / 3;
        for (const p of [q(s.a, f0), q(s.b, f0), q(s.b, f1), q(s.a, f1)]) { slab.pos.push(...p); slab.nor.push(0, n, 0); }
        slab.idx.push(...(n > 0 ? [o, o + 1, o + 2, o, o + 2, o + 3] : [o, o + 2, o + 1, o, o + 3, o + 2]));
      }
      put(slab, P.andesite.map((v, k) => v * [1.12, 1.05, 0.95][k]), floorKey);
    } else {
      // The thatch: a hipped roof; over a round body the same bent to a cone.
      const L = round ? 2 * size : t.size[0] - 2 * size, W = round ? 2 * size : t.size[1] - 2 * size, long = L >= W, len = Math.max(L, W), span = Math.min(L, W), look = roofLook(977 + t.id.length, 0.35, THATCH);
      const h = hipRoof({ length: len, span, eave: 0.1, pitch: P.tower.pitch * RAD, overhang: 0.6, thickness: ROOF.thatch, look, seed: 41 + t.id.length });
      const detail = round ? h.detail.slice(0, h.detail.length - 8) : h.detail;
      const o = round ? null : [t.at[0] + cu * t.size[0] / 2 - su * t.size[1] / 2, t.at[1] + su * t.size[0] / 2 + cu * t.size[1] / 2], c = round ? centre : X(...o), a = round ? 0 : turn + (long ? 0 : Math.PI / 2);
      const place = (g) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i) - len / 2, z = p.getZ(i) - span / 2; if (round) { const f = Math.max(Math.abs(x), Math.abs(z)) / (Math.hypot(x, z) || 1); x *= f; z *= f; }
        p.setXYZ(i, c[0] + Math.cos(a) * x - Math.sin(a) * z, p.getY(i), c[1] + Math.sin(a) * x + Math.cos(a) * z); } return g; };
      roofs.add('roofs', SCENE_FRAME, [...h.thatch, ...detail].map(place), THATCH, head, E(`${t.id}-roof`, 'Thatched roof of the tower', 'choice', 'Thatch on the uppermost body; Guaman Poma draws the round "suntor uaci" of Cusco with a pointed roof', { kind: 'roof' }));
      if (!round) roofs.add('timber', SCENE_FRAME, h.cords.map(place), CORD, head, E(`${t.id}-roof`, 'Thatched roof of the tower', 'choice', '', { kind: 'roof' }));
    }
  });
}

/** The hilltop's parts; X: scan metres to scene. `more`: halls in other frames, [{ X, turn (°), halls }]. */
export function hilltopParts(X, common, more = []) {
  const turn = HILLTOP.turn * RAD, stones = collector(), roofs = new Collector({ heightAt: () => roofs.level ?? 0 }, () => false, () => Infinity);
  const C = { stones, roofs };
  for (const t of HILLTOP.towers) tower(t, C, X, turn);
  for (const { h, X: Xh, a } of [{ X, turn: HILLTOP.turn, halls: HILLTOP.halls }, ...more].flatMap((m) => m.halls.map((h) => ({ h, X: m.X, a: m.turn * RAD })))) {
    const cu = Math.cos(a), su = Math.sin(a), [lu, lv] = h.size, corner = (u, v) => Xh(h.at[0] + cu * u - su * v, h.at[1] + su * u + cu * v);
    // The building's frame: from o along e, the front `depth` to its right.
    const [o, q, L, depth] = { s: [corner(0, 0), corner(lu, 0), lu, lv], n: [corner(lu, lv), corner(0, lv), lu, lv], w: [corner(lu, 0), corner(lu, lv), lv, lu], e: [corner(0, lv), corner(0, 0), lv, lu] }[h.front];
    const l = Math.hypot(q[0] - o[0], q[1] - o[1]), e = { x: (q[0] - o[0]) / l, z: (q[1] - o[1]) / l }, t = P.hall.thick, run = L - 2 * t, D = P.hall.door;
    const front = Array.from({ length: h.doors }, (_, i) => ({ at: (run * (i + 0.5)) / h.doors, width: D[0], topWidth: D[1], height: D[2], doubleJamb: true }));
    const level = 3500 + h.floor, storey = 4.1;
    const windows = { front: Array.from({ length: h.windows ?? 0 }, (_, i) => ({ at: (run * (i + 0.5)) / h.windows, bottom: h.sill ?? storey + 0.7, width: h.window?.[0] ?? 0.7, topWidth: h.window?.[1] ?? 0.56, height: h.window?.[2] ?? 1.1 })), back: [], ends: [[], []] };
    const walls = E(h.id, h.label, 'inferred', h.ref, { pattern: 'ashlar' }), plaster = E('plaster', 'Clay plaster inside', 'choice', 'As in the houses of Ollantaytambo and Machu Picchu; none is reported here', { source: null });
    const room = (c, n) => { if (Math.abs(n.y) > 0.7 || c.y > h.eave) return null; const x = c.x, z = c.z; return x > t * 0.6 && x < L - t * 0.6 && z > t * 0.6 && z < depth - t * 0.6 && !(x < t + 0.02 && n.x < -0.5) && !(z > depth - t - 0.02 && n.z > 0.5) && !(z < t + 0.02 && n.z < -0.5) && !(x > L - t - 0.02 && n.x > 0.5) ? { entry: plaster, colour: P.plaster } : null; };
    roofs.level = level;
    addBuilding(roofs, SCENE_FRAME, { theta: Math.atan2(-e.z, e.x), x: o[0], z: o[1] }, { L, depth, thickness: t, eave: h.eave, roof: 'hip', pitch: P.hall.pitch * RAD, front, back: { doors: [] },
      fit: { backNiches: h.windows ? 0 : Math.max(1, Math.floor(run / 1.9)), endNiches: [1, 1], windows, legs: false }, use: 'hall', entries: { walls }, zones: { slices: [], classify: room } }, P.andesite, walls, level);
    for (const [k, p] of (h.piers ?? []).entries()) { const [x, z] = Xh(...p), g = new THREE.BoxGeometry(1.5, h.eave + 0.6, 3.6, 2, 5, 3); g.rotateY(-turn); g.translate(x, level + (h.eave + 0.6) / 2 - 0.3, z); stones.add(g, P.andesite, { ...walls, key: `${walls.key}-pier${k}` }); }
  }
  const col = (k) => roofs.build(k), parts = [
    { name: 'hilltop-towers', label: 'Towers of Saqsaywaman', ...common, ...stones.build(), surface: 'stone', collide: 'solid', footprint: 0.4, bias: 0.02, sky: 0.5, atlas: { texel: 0.12, k: 2, central: true }, smooth: { radius: 1.6, vertical: 0.4 } },
    { name: 'hilltop-walls', label: 'Halls of Saqsaywaman', ...common, ...col('walls'), surface: 'plaster', collide: 'solid', footprint: 0.6, bias: 0.02, sky: 0.5, atlas: { texel: 0.1, k: 2, central: true }, smooth: { radius: 2.4, vertical: 0.4 }, skyFootprint: 0.5 },
    { name: 'hilltop-roofs', label: 'Thatched roofs of Saqsaywaman', ...common, ...col('roofs'), surface: 'thatch', collide: 'solid', footprint: 1.25, bias: 0.02, sunTexture: { texel: 0.25, k: 3 }, atlas: { texel: 0.12, central: true }, smooth: { radius: 1.6, cos: 0.85, offset: 0.3 } },
    { name: 'hilltop-fringe', label: 'Thatched roofs of Saqsaywaman', ...common, ...col('fringe'), surface: 'thatch', collide: false, smooth: EAVE_LIGHT, footprint: 0.05, bias: 0.01, sky: 1 / 3 },
    { name: 'hilltop-timber', label: 'Roof frames of Saqsaywaman', ...common, ...col('timber'), collide: false, footprint: 0.05, bias: 0.01, sky: 1 / 3 },
  ];
  // (A sliver of the eave's stones has no direction of its own.)
  for (const { geometry } of parts) { const n = geometry?.attributes.normal.array; for (let i = 0; n && i < n.length; i += 3) if (!Number.isFinite(n[i] + n[i + 1] + n[i + 2])) { n[i] = 0; n[i + 1] = 1; n[i + 2] = 0; } }
  return parts.filter((p) => p.geometry);
}

/** Level ground under the buildings and on the plaza: (scan X, Y) => m a.s.l. or null. */
export function hilltopLevel(Xs, Ys) {
  const a = HILLTOP.turn * RAD, cu = Math.cos(a), su = Math.sin(a);
  for (const t of HILLTOP.towers) if (t.round && Math.hypot(Xs - t.round[0], Ys - t.round[1]) < t.bodies[0][0] + 0.4) return 3500 + t.floor - 0.02;
  for (const b of [...HILLTOP.towers, ...HILLTOP.halls]) {
    if (!b.at) continue;
    const x = Xs - b.at[0], y = Ys - b.at[1], u = cu * x + su * y, v = -su * x + cu * y;
    if (u > -0.3 && v > -0.3 && u < b.size[0] + 0.3 && v < b.size[1] + 0.3) return 3500 + b.floor - 0.02;
  }
  for (const { ring, y } of HILLTOP.levels) { let inside = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [ax, ay] = ring[i], [bx, by] = ring[j]; if ((ay > Ys) !== (by > Ys) && Xs < ((bx - ax) * (Ys - ay)) / (by - ay) + ax) inside = !inside; } if (inside) return 3500 + y; }
  return null;
}
