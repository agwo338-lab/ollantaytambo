// What stands about a village's houses and fields: a stone-lined canal, the
// things a household keeps by its door, stalks of maize set up to dry.

import { firewood, dungStack } from '../life/decor.mjs';
import * as objects from '../life/objects.mjs';
import { basket, broom, fuelAtHand } from '../life/tasks.mjs';
import { heap, strands } from '../llaqta/strands.mjs';
import { walk } from './ground.mjs';
import { toward } from './houses.mjs';

const lerp = (a, b, t) => a + (b - a) * t;

/** A canal along a line on the ground: { stone: [quads], water: [quads] }, faces as ./ground.mjs `sheets` takes them. */
export function canal({ line, section: [wide, deep, thick], heightAt }) {
  const L = walk(line, 0.7), stone = [], water = [];
  const cut = L.map((p, i) => {
    const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / d, (b[0] - a[0]) / d];
    const at = (o, y) => [p[0] + n[0] * o, y, p[1] + n[1] * o], ys = [-1, 0, 1].map((k) => heightAt(p[0] + n[0] * k * (wide / 2 + thick), p[1] + n[1] * k * (wide / 2 + thick))), high = Math.max(...ys);
    // Its bed lies on the ground, its walls' heads level across, the stones uneven.
    const top = high + deep + 0.05 + 0.03 * Math.sin(i * 2.3), h = wide / 2, f = Math.min(...ys) - 0.25;
    return { n, bed: top - deep, side: [1, -1].map((s) => ({ foot: at(s * (h + thick), f), out: at(s * (h + thick * (0.9 + 0.1 * Math.sin(i * 1.7 + s))), top - 0.02), in: at(s * h, top), low: at(s * h, top - deep - 0.05) })), wet: [at(h, top - deep * 0.45), at(-h, top - deep * 0.45)] };
  });
  for (let i = 0; i + 1 < cut.length; i++) {
    const A = cut[i], B = cut[i + 1];
    [1, -1].forEach((s, k) => { const a = A.side[k], b = B.side[k], out = [A.n[0] * s, 0, A.n[1] * s]; stone.push([[a.foot, b.foot, b.out, a.out], out], [[a.out, b.out, b.in, a.in], [0, 1, 0]], [[a.low, b.low, b.in, a.in], out.map((v) => -v)]); });
    water.push([[A.wet[0], B.wet[0], B.wet[1], A.wet[1]], [0, 1, 0]]);
  }
  return { stone, water };
}

/**
 * The steps where a path crosses a wall: a flight of rough blocks set before
 * it, along the path, from the lower ground up to its head. Faces as ./ground.mjs `sheets` takes them.
 * @param heightAt the built ground @param rise the most one step rises, m
 */
export function flights({ line, width }, heightAt, rise = 0.28) {
  const L = walk(line, 0.1), out = [], w = Math.min(width, 1.3) / 2;
  for (let i = 1; i + 1 < L.length; i++) {
    const h0 = heightAt(...L[i - 1]), h1 = heightAt(...L[i]);
    if (Math.abs(h1 - h0) < 0.42) continue;
    const s = h1 > h0 ? -1 : 1, d = Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]) || 1, u = [((L[i][0] - L[i - 1][0]) / d) * s, ((L[i][1] - L[i - 1][1]) / d) * s], n = [-u[1], u[0]], o = [(L[i][0] + L[i - 1][0]) / 2, (L[i][1] + L[i - 1][1]) / 2];
    const at = (a, b, y) => [o[0] + u[0] * a + n[0] * b, y, o[1] + u[1] * a + n[1] * b], ground = (a) => heightAt(o[0] + u[0] * a, o[1] + u[1] * a), top = Math.max(h0, h1), low = ground(0.3), count = Math.ceil((top - low) / rise) - 1;
    if (count < 1) continue;
    // As deep as the tread below leaves room for, at most a foot's length.
    let room = 0.4; while (room < count * 0.32 + 0.4 && Math.abs(ground(room) - low) < 0.4) room += 0.1;
    const tread = Math.max(0.17, Math.min(0.32, (room - 0.45) / count)), r = (top - low) / (count + 1), side = [n[0], 0, n[1]], front = [u[0], 0, u[1]];
    for (let k = 1; k <= count; k++) {
      const a = k === 1 ? -0.15 : 0.12 + (k - 1) * tread, b = 0.12 + k * tread + 0.02 * Math.sin(k * 2.7 + i), y = top - k * r, foot = Math.min(low, ground(b)) - 0.3, l = w + 0.05 * Math.sin(k * 1.9 + i), m = w + 0.05 * Math.sin(k * 2.3 + 1);
      out.push([[at(a, -m, y), at(b, -m, y), at(b, l, y), at(a, l, y)], [0, 1, 0]], [[at(b, -m, k === count ? foot : y - r - 0.05), at(b, l, k === count ? foot : y - r - 0.05), at(b, l, y), at(b, -m, y)], front]);
      out.push([[at(a, l, foot), at(b, l, foot), at(b, l, y), at(a, l, y)], side], [[at(a, -m, foot), at(b, -m, foot), at(b, -m, y), at(a, -m, y)], side.map((v) => -v)]);
    }
  }
  return out;
}

/**
 * A bridge of stone slabs where a path crosses a river's channel: the slabs side
 * by side along the river, on corbels in its walls. Faces as ./ground.mjs `sheets` takes them.
 * @param way { line, width } @param reaches ./plan.mjs, channelOf @param width the river's
 */
export function slabs(way, { reaches, width }) {
  const out = [], cross = (a, b, c, d) => { const r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]], k = r[0] * s[1] - r[1] * s[0]; if (Math.abs(k) < 1e-9) return null; const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / k, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / k; return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [a[0] + r[0] * t, a[1] + r[1] * t] : null; };
  for (let i = 0; i + 1 < way.line.length; i++) for (const q of reaches) {
    const mid = (e) => [(e[0][0] + e[1][0]) / 2, (e[0][1] + e[1][1]) / 2], A = mid(q.a), B = mid(q.b), o = cross(way.line[i], way.line[i + 1], A, B);
    if (!o) continue;
    const d = Math.hypot(B[0] - A[0], B[1] - A[1]), f = [(B[0] - A[0]) / d, (B[1] - A[1]) / d], n = [-f[1], f[0]], half = way.width / 2 + 0.5, many = Math.max(3, Math.round((2 * half) / 0.8)), reach = width / 2 + 0.75, top = q.bank + 0.16;
    const at = (s, t, y) => [o[0] + f[0] * s + n[0] * t, y, o[1] + f[1] * s + n[1] * t], F = [f[0], 0, f[1]], N = [n[0], 0, n[1]], box = (s0, s1, t0, t1, y0, y1) => out.push(
      [[at(s0, t0, y1), at(s1, t0, y1), at(s1, t1, y1), at(s0, t1, y1)], [0, 1, 0]], [[at(s0, t0, y0), at(s1, t0, y0), at(s1, t1, y0), at(s0, t1, y0)], [0, -1, 0]],
      [[at(s0, t0, y0), at(s0, t1, y0), at(s0, t1, y1), at(s0, t0, y1)], F.map((v) => -v)], [[at(s1, t0, y0), at(s1, t1, y0), at(s1, t1, y1), at(s1, t0, y1)], F],
      [[at(s0, t0, y0), at(s1, t0, y0), at(s1, t0, y1), at(s0, t0, y1)], N.map((v) => -v)], [[at(s0, t1, y0), at(s1, t1, y0), at(s1, t1, y1), at(s0, t1, y1)], N]);
    for (let k = 0; k < many; k++) { const s0 = -half + (2 * half * k) / many, s1 = -half + (2 * half * (k + 1)) / many - 0.03, e = 0.12 * Math.sin(k * 2.4 + o[0]), y = top + 0.02 * Math.sin(k * 3.1); box(s0, s1, -reach + e, reach + 0.5 * e, y - 0.28, y); for (const t of [-1, 1]) box(s0 + 0.12, s1 - 0.12, t > 0 ? width / 2 - 0.5 : -width / 2 - 0.3, t > 0 ? width / 2 + 0.3 : -width / 2 + 0.5, y - 0.56, y - 0.28); }
  }
  return out;
}

/**
 * Slabs over a stretch of a river that is led under the ground, from `from` to the mouth of its channel: side by side across it.
 * @param r the plan's river @param reaches as for `slabs` @param base (x, z) → ground
 */
export function deck(r, reaches, base) {
  const q = reaches[0], b = [(q.a[0][0] + q.a[1][0]) / 2, (q.a[0][1] + q.a[1][1]) / 2], a = r.from, l = Math.hypot(b[0] - a[0], b[1] - a[1]), f = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], n = [-f[1], f[0]], half = r.width / 2 + 0.7, many = Math.round(l / 0.85), out = [];
  // The ground beside the far end, where the channel beyond may have cut into it.
  const round = Array.from({ length: 16 }, (_, k) => base(a[0] + (half + 2.5) * Math.cos(k * 0.3927), a[1] + (half + 2.5) * Math.sin(k * 0.3927))).sort((p, q) => p - q), y0 = round[9];
  const y1 = q.bank, P = (s, t, y) => [a[0] + f[0] * s + n[0] * t, y, a[1] + f[1] * s + n[1] * t], F = [f[0], 0, f[1]], N = [n[0], 0, n[1]], up = (v) => v.map((c) => -c);
  for (let k = 0; k < many; k++) {
    const s0 = (l * k) / many, s1 = (l * (k + 1)) / many - 0.03, e = 0.14 * Math.sin(k * 2.7 + a[0]), y = y0 + (y1 - y0) * ((k + 0.5) / many) + 0.12 + 0.02 * Math.sin(k * 3.7), t0 = -half + e, t1 = half + 0.6 * e, d = y - 1.3;
    out.push([[P(s0, t0, y), P(s1, t0, y), P(s1, t1, y), P(s0, t1, y)], [0, 1, 0]], [[P(s0, t0, d), P(s0, t1, d), P(s0, t1, y), P(s0, t0, y)], up(F)], [[P(s1, t0, d), P(s1, t1, d), P(s1, t1, y), P(s1, t0, y)], F],
      [[P(s0, t0, d), P(s1, t0, d), P(s1, t0, y), P(s0, t0, y)], up(N)], [[P(s0, t1, d), P(s1, t1, d), P(s1, t1, y), P(s0, t1, y)], N]);
  }
  return out;
}

const KITS = {
  wood: (r) => [...firewood(r).map((g) => g.rotateX(-0.24)), ...firewood(r).map((g) => g.rotateX(-0.26).rotateZ(0.07).translate(0.24, 0, 0.02))],
  dung: (r) => dungStack(r).map((g) => g.scale(0.75, 0.8, 0.7).translate(0, 0, 0.2)),
  jars: (r) => [...objects.urpu(0.55, r, 10).map((g) => g.rotateX(-0.1).translate(0, -0.03, 0.15)), ...objects.olla(0.3, r, true, 8).map((g) => g.translate(0.38, 0, 0.2))],
  broom: (r) => [...broom(r).map((g) => g.rotateX(-0.24)), ...basket(r, 'cobs').map((g) => g.translate(0.4, 0, 0.25))],
  cook: (r) => [...objects.batan(r).map((g) => g.scale(0.85, 1, 0.85).translate(0, 0, 0.35)), ...fuelAtHand(r).map((g) => g.translate(0.62, 0, 0.25))],
};

/** What stands beside a round house's door, set down: geometries with their colours. */
export function byTheDoor(h, y, outer, rand) {
  const names = Object.keys(KITS), kit = KITS[names[Math.floor(rand() * names.length)]](rand), side = rand() < 0.5 ? 1 : -1;
  const a = ((h.door + side * (38 + 260 / (outer * 6))) * Math.PI) / 180, out = toward((a * 180) / Math.PI), x0 = h.at[0] + out[0] * (outer + 0.08), z0 = h.at[1] + out[1] * (outer + 0.08);
  return place(kit, x0, y, z0, Math.atan2(-out[0], out[1]));
}
/** Kits face +z; turned about the upright and set at a point. */
export function place(list, x0, y0, z0, turn) {
  const c = Math.cos(turn), s = Math.sin(turn);
  for (const g of list) { const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), u = n.getX(i), v = n.getZ(i); p.setXYZ(i, x0 + x * c - z * s, y0 + p.getY(i), z0 + x * s + z * c); n.setXYZ(i, u * c - v * s, n.getY(i), u * s + v * c); } }
  return list;
}

/** Stalks of maize set up in a cone and tied: { stalks, leaves, core }, geometries without colours. */
export function stook([x0, z0], y0, [height, foot, count], rand) {
  const st = strands(), lf = strands(), h = height * lerp(0.86, 1.12, rand()), r = foot / 2, tie = 0.66 * h, turn = 6.283 * rand();
  for (let i = 0; i < count; i++) {
    const a = turn + (i / count) * 6.283 + 0.3 * (rand() - 0.5), f = r * lerp(0.8, 1.1, rand()), top = h * lerp(0.86, 1.1, rand()), b = a + 0.5 * (rand() - 0.5), q = 0.16 + 0.14 * rand();
    const p = [x0 + Math.cos(a) * f, y0 - 0.02, z0 + Math.sin(a) * f], mid = [x0 + Math.cos(a) * 0.12, y0 + tie, z0 + Math.sin(a) * 0.12], end = [x0 + Math.cos(b) * q, y0 + top, z0 + Math.sin(b) * q];
    st.stalk([p, mid, end], [0.02, 0.016, 0.006]);
    const t = 0.25 + 0.6 * rand(), o = t < 0.66 ? p.map((v, c) => lerp(v, mid[c], t / 0.66)) : mid.map((v, c) => lerp(v, end[c], (t - 0.66) / 0.34)), g = a + 1.6 * (rand() - 0.5), n = 0.3 + 0.25 * rand(), c = [Math.cos(g), Math.sin(g)];
    lf.leaf([o, [o[0] + c[0] * n * 0.25, o[1] - n * 0.15, o[2] + c[1] * n * 0.25], [o[0] + c[0] * n * 0.3, o[1] - n, o[2] + c[1] * n * 0.3]], [0.02, 0.034, 0.005], [-c[1], 0, c[0]], [c[0] * 0.8, 0.5, c[1] * 0.8]);
  }
  const core = heap({ at: [x0, z0], a: r, b: r, step: 0.25, groundAt: () => y0, h: (u, v) => { const d = Math.hypot(u, v); return d < r * 0.88 ? tie * (1 - d / (r * 0.88)) ** 0.85 : -1; } });
  return { stalks: st.geometry(), leaves: lf.geometry(), core, tie };
}
