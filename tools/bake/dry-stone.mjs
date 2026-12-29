// Laying walls of fitted stones (./megalith.mjs) with the blocks that close
// them: jambs, sills, lintels, niches and flights of steps (Cusco's sites).

import * as THREE from 'three';
import { inward, megaliths, wallTop } from './megalith.mjs';
import { roundedBox } from './temple/stone.mjs';

const lerp = (a, b, t) => a + (b - a) * t;

/** A stone with worn edges about its own middle. */
export function block(w, h, d, r) { const g = roundedBox(w, h, d, r, { step: 0.6 }); g.translate(-w / 2, -h / 2, -d / 2); g.computeVertexNormals(); return g; }

/** `g` (local x along u, z along n) set at `at` [x, z] and height y. */
export function placed(g, at, u, n, y) {
  if (u[0] * n[1] - u[1] * n[0] < 0) u = [-u[0], -u[1]]; // (never mirrored)
  const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(u[0], 0, u[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(n[0], 0, n[1]));
  m.setPosition(at[0], y, at[1]);
  return g.applyMatrix4(m);
}

/**
 * @param stones a collector (./parts/temple.mjs)
 * @param look { colour, tone: [darkest, brightest], joint, swell, name: (a stone of ./megalith.mjs) => a key of its own, or null }
 */
export function mason(stones, look) {
  let count = 0;
  const lay = (list, key, col = look.colour) => { for (const s of list) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(s.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(s.nor, 3));
    g.setIndex(s.idx);
    const t = lerp(look.tone[0], look.tone[1], s.tone), warm = ((s.tone * 7.3) % 1) - 0.5;
    stones.add(g, [col[0] * t * (1 + 0.05 * warm), col[1] * t, col[2] * t * (1 - 0.07 * warm)], look.name?.(s) ?? key); count++;
  } };
  /** A free-standing length: its two faces and its top. `all`: [{ p, foot, held, head?, jamb? }]. */
  const wall = (id, all, { thick, lean, courses, grade, breast, bury, back, key, topKey = key, colour, ...rest }) => {
    // Corners too near one another become one; the ends stay, or the next piece would stand apart.
    const C = [], apart = (a, b) => Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1]) > 0.22;
    for (const [i, c] of all.entries()) {
      if (!C.length || apart(c, C.at(-1))) C.push(c);
      else if (i === all.length - 1 && C.length > 1) { C.pop(); if (apart(c, C.at(-1))) C.push(c); }
    }
    if (C.length < 2) return;
    const points = C.map((c) => c.p), foot = C.map((c) => c.foot - bury), head = C.map((c) => c.head ?? c.held + breast);
    lay(megaliths({ id, points, foot, head, lean, courses, grade, joint: look.joint, swell: look.swell, ...rest }), key, colour);
    // Top and back run from jamb to jamb, square to the wall.
    const B = C.filter((c) => !c.jamb), bp = B.map((c) => c.p), top = B.map((c) => c.head ?? c.held + breast);
    if (B.length < 2) return;
    lay(wallTop({ id, points: bp, foot: B.map((c) => c.foot - bury), head: top, lean, thick }), topKey, colour);
    if (back) lay(megaliths({ id: `${id}|back`, points: inward(bp, thick).reverse(), foot: B.map((c) => Math.max(c.held - 0.4, c.foot - bury)).reverse(), head: top.reverse(), lean: 0.02, courses: 3, grade: 0.85, joint: 0.06, swell: 0.04, great: 0.15, plain: true }), key, colour);
  };
  /**
   * A wall with niches or doorways let into it, each framed in dressed blocks.
   * openings: [{ s (m along the line), width: [at the sill, at the lintel], height, sill (m over the foot), depth, double, frame (width of the dressed blocks), door }].
   * Returns the doorways as { at, u, n, foot, held }.
   */
  const pierced = (id, C, run, openings, { colour, key }) => {
    const doors = [], lean = run.lean;
    let rest = [...C], done = 0; // what is left of the line, and the length laid
    openings = [...openings].sort((a, b) => a.s - b.s);
    openings.forEach((o, k) => {
      const inner = o.double ? 0.2 : 0, half = o.width[0] / 2 + inner + o.frame, chain = [];
      const walk = (s) => { // moves the laid part up to s
        for (;;) {
          const [a, b] = rest, L = Math.hypot(b.p[0] - a.p[0], b.p[1] - a.p[1]);
          if (done + L < s && rest.length > 2) { chain.push(a); rest = rest.slice(1); done += L; continue; }
          const f = (s - done) / L, m = { p: [lerp(a.p[0], b.p[0], f), lerp(a.p[1], b.p[1], f)], foot: lerp(a.foot, b.foot, f), held: lerp(a.held, b.held, f) };
          chain.push(a); rest = [m, ...rest.slice(1)]; done = s; return m;
        }
      };
      const l = walk(o.s - half); chain.push(l);
      wall(`${id}|${k}`, chain, run);
      const r = walk(o.s + half), W = Math.hypot(r.p[0] - l.p[0], r.p[1] - l.p[1]), u = [(r.p[0] - l.p[0]) / W, (r.p[1] - l.p[1]) / W], n = [-u[1], u[0]];
      const mid = [(l.p[0] + r.p[0]) / 2, (l.p[1] + r.p[1]) / 2], foot = Math.min(l.foot, r.foot), held = Math.max(l.held, r.held), base = foot - run.bury, sill = foot + o.sill, top = sill + o.height;
      const put = (w, h, d, a, b, y, t = 1) => { if (w > 0.03 && h > 0.03) stones.add(placed(block(w, h, d, Math.min(0.03, w / 5, h / 5)), [mid[0] + u[0] * a + n[0] * (b + lean * (y - base)), mid[1] + u[1] * a + n[1] * (b + lean * (y - base))], u, n, y), colour.map((v) => v * t), key); };
      const shade = (i) => 0.9 + 0.2 * (((i * 0.618 + k * 0.37) % 1 + 1) % 1), thick = run.thick, open = (y) => lerp(o.width[0], o.width[1], (y - sill) / o.height) / 2;
      if (o.sill > 0.05) put(W, sill - base, thick, 0, thick / 2, (sill + base) / 2, shade(1));
      const rows = Math.max(3, Math.round(o.height / 0.42)), h = o.height / rows;
      for (let i = 0; i < rows; i++) for (const m of [-1, 1]) {
        const y = sill + (i + 0.5) * h, w = open(y), e = W / 2 - w - inner;
        put(e, h - 0.008, thick, m * (w + inner + e / 2), thick / 2, y, shade(i * 2 + m));
        if (inner) put(inner, h - 0.008, thick - 0.13, m * (w + inner / 2), 0.13 + (thick - 0.13) / 2, y, shade(i * 3 + m + 7));
      }
      const w1 = open(top);
      if (inner) put(2 * (w1 + inner) + 0.04, 0.24, thick - 0.13, 0, 0.13 + (thick - 0.13) / 2, top + 0.12 - 0.02, shade(11));
      const over = top + (inner ? 0.2 : 0), slab = 0.42;
      put(W, slab, thick, 0, thick / 2, over + slab / 2, shade(5));
      if (!o.door) put(o.width[0] + 0.3, o.height + 0.2, 0.3, 0, o.depth + 0.15, sill + o.height / 2, 0.86);
      else doors.push({ at: mid, u, n, foot: sill, held, width: o.width[0] });
      const y1 = over + slab, head = held + run.breast; // the wall goes on over the lintel
      if (head - y1 > 0.15) {
        const q = lean * (y1 - base), side = (e) => ({ p: [e.p[0] + n[0] * q, e.p[1] + n[1] * q], foot: y1 + run.bury, held, head });
        wall(`${id}|over|${k}`, [side(l), side(r)], { ...run, thick: thick - q, courses: Math.max(1, Math.round((head - y1) / 0.4)) });
      }
    });
    wall(`${id}|end`, rest, run);
    return doors;
  };
  /** Steps along a wall's outer face, from the ground at its foot up to its head at `top` ([x, z]); `run`: the way they climb along the wall, `n` into it. */
  const flight = ({ top, run, n, foot, head, width, tread, riser, key, colour = look.colour, groundAt }) => {
    const k = Math.max(1, Math.round((head - foot) / riser)), h = (head - foot) / k;
    for (let i = 0; i < k; i++) {
      const back = (k - 1 - i) * tread, x = top[0] - run[0] * back - n[0] * (width / 2 - 0.12), z = top[1] - run[1] * back - n[1] * (width / 2 - 0.12);
      const y = foot + (i + 1) * h, low = Math.min(foot, groundAt(x, z), groundAt(x - n[0] * width * 0.5, z - n[1] * width * 0.5)) - 0.35;
      stones.add(placed(block(tread + 0.06, y - low, width + 0.24, 0.03), [x, z], run, n, (y + low) / 2), colour.map((v) => v * (0.84 + 0.2 * ((i * 0.618) % 1))), key);
    }
    return k * tread;
  };
  /** One step of a stair: its middle, the way it climbs, its width and tread, from `low` up to `y`. */
  const step = (at, run, u, width, tread, y, low, colour, key) => stones.add(placed(block(width, y - low, tread + 0.08, 0.03), at, u, run, (y + low) / 2), colour.map((v) => v * 0.92), key);
  return { lay, wall, pierced, flight, step, get count() { return count; } };
}
