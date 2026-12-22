// Ways between the llaqta's levels where neither the scan nor a photograph
// shows one: a terrace nobody can step up to was never farmed, a court nobody
// can enter never used. From a walk of the site (tools/review/walk.mjs, built
// without links: LINKS=0) it grows the network of what can be walked from the
// gate outwards, one crossing of a wall at a time, each time the easiest one
// that reaches new ground, near where the last came up, so that climbs follow
// one another up a flight of terraces. Two forms, both Inca:
//   flying   stones let into the wall's face as steps, along the wall (the
//            terraces; Bingham 1913 saw them there)
//   flight   a short stair between side walls, let into the terrace above, or
//            standing out on the ground below where that is deeper (courts,
//            lanes and lawns)
// The result, data/sites/machu-picchu/links.json, is frozen: the bake builds
// what it says (tools/bake/llaqta/links.mjs), and it may be edited by hand. A
// link with "hand": true is kept as it is by later runs.
//
//   LINKS=0 node tools/review/walk.mjs <dir> && node tools/cast/plan/links.mjs <dir> [--dry]
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2], dry = process.argv.includes('--dry');
const SITE = new URL('../../../data/sites/machu-picchu/', import.meta.url).pathname, OUT = `${SITE}links.json`;
const FIELDS = new Set(['farm', 'guardhouse', 'gate-terraces', 'west-terraces', 'east-terraces', 'condor-lower', 'north-lawn']);
const RISE = 0.28, RUN = 0.38, STONE = 0.46, OUTWARD = 0.55; // m: the flying steps (tools/bake/llaqta/links.mjs draws them so)
const SLOPE = 0.8, SIDE = 0.4; // of a flight; its side walls
const HIGH = { flying: 4.4, flight: 4.2 }; // m: the highest wall each climbs
const LEAST = 12; // m²: ground smaller than this is no place to go

const plans = readdirSync(`${SITE}plan`).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(`${SITE}plan/${f}`, 'utf8')));
const walk = JSON.parse(readFileSync(join(dir, 'walk.json'), 'utf8')), walls = JSON.parse(readFileSync(join(dir, 'walls.json'), 'utf8'));
const b = readFileSync(join(dir, 'cells.bin')), ab = b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
const [W, H, X0, Z0, C] = new Float64Array(ab, 0, 5), Y = new Float32Array(ab, 40, W * H), comp = new Int32Array(ab, 40 + 4 * W * H, W * H);
const at = (x, z) => { const i = Math.floor((x - X0) / C), j = Math.floor((z - Z0) / C); return i < 0 || j < 0 || i >= W || j >= H ? -1 : j * W + i; };
const median = (v) => v.sort((p, q) => p - q)[v.length >> 1];
const inRing = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [p, q] = r[i], [s, t] = r[j]; if ((q > z) !== (t > z) && x < ((s - p) * (z - q)) / (t - q) + p) c = !c; } return c; };
const areaAt = (x, z) => plans.find((p) => inRing(p.ring.points ?? p.ring, x, z))?.sector ?? null;
const areaOf = new Map(walk.pieces.map((p) => [p.id, p]));
const segDist = (x, z, [ax, az], [bx, bz]) => { const ex = bx - ax, ez = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1))); return Math.hypot(x - ax - ex * t, z - az - ez * t); };
const flights = plans.flatMap((p) => (p.stairs ?? []).map((s) => s.points));
// What a link may not run into: the houses, the walls standing free, the monuments' walls (within half their thickness and a little).
const monuments = readdirSync(`${SITE}monuments`).flatMap((f) => JSON.parse(readFileSync(`${SITE}monuments/${f}`, 'utf8')).chains ?? []).map((c) => c.points ?? c.line).filter(Boolean);
const rings = plans.flatMap((p) => (p.houses ?? []).map((h) => h.ring));
const standing = [...plans.flatMap((p) => (p.free ?? []).map((w) => ({ pts: w.points, t: Math.max(...w.offsets.map(Math.abs)) }))), ...monuments.map((pts) => ({ pts, t: 0.5 })), ...rings.map((r) => ({ pts: [...r, r[0]], t: 0.1 }))].flatMap(({ pts, t }) => pts.slice(1).map((q, i) => [pts[i], q, t]));
const barred = (a, c, half) => { for (let k = 0, m = Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / 0.2); k <= m; k++) { const x = a[0] + ((c[0] - a[0]) * k) / m, z = a[1] + ((c[1] - a[1]) * k) / m; if (rings.some((r) => inRing(r, x, z)) || standing.some(([p, q, t]) => segDist(x, z, p, q) < half + t)) return true; } return false; };
const doors = walk.doors.map((d) => [d.x + d.out[0] * 0.6, d.z + d.out[1] * 0.6]);
const old = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : { links: [] };

/** The ground over a box beside a wall (along u from s0 to s1, out along n from t0 to t1): its level and piece if it is one level floor of one piece, else null. */
const floor = (p, u, n, s0, s1, t0, t1, slack = 0.5, part = 0.9) => {
  const ys = [], ids = new Map(); let all = 0;
  for (let s = s0; s <= s1 + 1e-6; s += 0.25) for (let t = t0; t <= t1 + 1e-6; t += 0.25) {
    const k = at(p[0] + u[0] * s + n[0] * t, p[1] + u[1] * s + n[1] * t); all++;
    if (k < 0 || comp[k] < 0) continue;
    ys.push(Y[k]); ids.set(comp[k], (ids.get(comp[k]) ?? 0) + 1);
  }
  if (ys.length < all * part) return null;
  const [id, count] = [...ids].sort((a, c) => c[1] - a[1])[0];
  if (count < all * part) return null;
  const y = median(ys);
  return ys.filter((v) => Math.abs(v - y) > slack).length > all * (1 - part) ? null : { y, id };
};

// Every place a link could stand: each wall at every half metre.
const spots = [];
for (const pts of walls) {
  let S = 0; const len = pts.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]), 0);
  for (let i = 1; i < pts.length; i++) {
    const [a, c] = [pts[i - 1], pts[i]], l = Math.hypot(c[0] - a[0], c[1] - a[1]);
    if (l < 0.6) { S += l; continue; }
    const u = [(c[0] - a[0]) / l, (c[1] - a[1]) / l];
    for (let s = 0.3; s < l; s += 0.5) {
      const p = [a[0] + u[0] * s, a[1] + u[1] * s], ends = Math.min(S + s, len - S - s), seg = [s, l - s];
      for (const side of [1, -1]) {
        const n = [-u[1] * side, u[0] * side], lo = floor(p, u, n, -0.5, 0.5, 0.5, 1), hi = floor(p, u, [-n[0], -n[1]], -0.5, 0.5, 0.75, 1.25);
        if (!lo || !hi || lo.id === hi.id) continue;
        const h = hi.y - lo.y; if (h < 0.35 || h > 4.4) continue;
        const area = areaAt(p[0] - n[0], p[1] - n[1]) ?? areaAt(p[0] + n[0], p[1] + n[1]); if (!area) continue;
        const busy = Math.min(...flights.flatMap((f) => f.slice(1).map((q, k) => segDist(p[0], p[1], f[k], q))));
        const door = Math.min(9, ...doors.map((d) => Math.hypot(d[0] - p[0], d[1] - p[1])));
        if (busy < 1.8) continue;
        const field = FIELDS.has(area), base = { p, u, n, h, lo: lo.id, hi: hi.id, yl: lo.y, yh: hi.y, area, ends, door };
        // Flying steps, up along the wall one way or the other from here.
        const N = Math.max(1, Math.ceil(h / RISE) - 1), run = (N - 1) * RUN + STONE;
        if (h <= HIGH.flying && door > 1) for (const w of [1, -1]) {
          if ((w > 0 ? seg[1] : seg[0]) < run + 0.4 || ends < 0.8) continue;
          const uw = [u[0] * w, u[1] * w], under = floor(p, uw, n, -0.75, run, 0.5, 1, 0.3), over = floor(p, uw, [-n[0], -n[1]], run - 0.5, run + 0.25, 0.75, 1.25);
          if (!under || under.id !== lo.id || !over || over.id !== hi.id) continue;
          if (barred([p[0] + n[0] * 0.5, p[1] + n[1] * 0.5], [p[0] + uw[0] * run + n[0] * 0.5, p[1] + uw[1] * run + n[1] * 0.5], 0.3) || barred([p[0] + uw[0] * run - n[0] * 0.9, p[1] + uw[1] * run - n[1] * 0.9], [p[0] + uw[0] * (run - 0.4) - n[0] * 0.9, p[1] + uw[1] * (run - 0.4) - n[1] * 0.9], 0.3)) continue;
          spots.push({ ...base, form: 'flying', dir: w, steps: N, run, cost: 0.9 + h * 0.8 + (field ? 0 : 2.2) });
        }
        // A flight straight through the wall: let into the ground above, else out on the ground below, else half and half.
        if (h <= HIGH.flight && door > 1.6) {
          const L = Math.max(0.55, h / SLOPE), wide = !field && area !== 'torreon' && walk.pieces.some((q) => (q.id === lo.id || q.id === hi.id) && q.area > 900) ? 1.8 : 1.2, half = wide / 2 + SIDE + 0.1;
          for (const [k, share] of [[0, 1], [0.7, 0], [0.4, 0.5]]) {
            const inT = 0.25 + (L - 0.25) * share, outT = L - inT + 0.3; // from the wall: head behind it, foot before it
            const up = floor(p, u, [-n[0], -n[1]], -half, half, 0.75, inT + 0.9), down = floor(p, u, n, -half, half, 0.5, outT + 0.9);
            if (!up || !down || up.id !== hi.id || down.id !== lo.id || Math.min(...seg) < half) continue;
            if (barred([p[0] + n[0] * (outT + 0.8), p[1] + n[1] * (outT + 0.8)], [p[0] - n[0] * (inT + 0.8), p[1] - n[1] * (inT + 0.8)], half)) continue;
            spots.push({ ...base, form: 'flight', width: wide, inT, outT: outT, cost: 1 + h * 0.7 + k + (field ? 1.6 : 0) });
            break;
          }
        }
      }
    }
    S += l;
  }
}

/** Whether two links would stand in each other's way. */
const line = (s) => { const n = s.n, u = s.u; if (s.form === 'flying') return [s.p, [s.p[0] + u[0] * s.dir * s.run, s.p[1] + u[1] * s.dir * s.run]]; return [[s.p[0] + n[0] * s.outT, s.p[1] + n[1] * s.outT], [s.p[0] - n[0] * s.inT, s.p[1] - n[1] * s.inT]]; };
const crowd = (s, t) => { const [a, c] = line(s), [e, f] = line(t), need = s.form === 'flight' && t.form === 'flight' ? 3 : 1.6; for (let k = 0; k <= 8; k++) if (segDist(a[0] + ((c[0] - a[0]) * k) / 8, a[1] + ((c[1] - a[1]) * k) / 8, e, f) < need || segDist(e[0] + ((f[0] - e[0]) * k) / 8, e[1] + ((f[1] - e[1]) * k) / 8, a, c) < need) return true; return false; };

// Grown from the gate.
const into = new Map(); // piece -> where it is come into
const add = (id, q) => (into.get(id) ?? into.set(id, []).get(id)).push(q);
for (const s of walk.stairs) { add(s.pieces[0], s.foot); add(s.pieces[2], s.head); }
const group = new Map(walk.pieces.map((p) => [p.id, p.id])), find = (i) => { while (group.has(i) && group.get(i) !== i) i = group.get(i); return i; };
const kept = (old.links ?? []).filter((l) => l.hand), chosen = [];
const worth = (id) => { const p = areaOf.get(id); return p && (p.houses.length || (p.area >= LEAST && p.faces.length)); };
const end = (s, top) => { const t = top ? -(s.inT ?? 0.6) : (s.outT ?? 0.6), q = s.form === 'flying' && top ? s.run * s.dir : 0; return [s.p[0] + s.n[0] * t + s.u[0] * q, s.p[1] + s.n[1] * t + s.u[1] * q]; };
for (;;) {
  const home = find(walk.home); let best = null;
  for (const s of spots) {
    const a = find(s.lo), c = find(s.hi); if ((a === home) === (c === home)) continue;
    const other = a === home ? s.hi : s.lo; if (!worth(other)) continue;
    const here = a === home ? s.lo : s.hi, q = end(s, a !== home), d = Math.min(25, ...(into.get(here) ?? []).map((e) => Math.hypot(e[0] - q[0], e[1] - q[1])));
    const cost = s.cost + 0.06 * d + (s.ends > 2.5 ? 0 : 0.3);
    if ((!best || cost < best.cost) && !chosen.some((t) => crowd(s, t))) best = { ...s, cost };
  }
  if (!best) break;
  chosen.push(best); add(best.lo, end(best, false)); add(best.hi, end(best, true));
  group.set(find(best.lo) === find(walk.home) ? find(best.hi) : find(best.lo), find(walk.home));
}

// More of them where two levels side by side are still a long walk apart: long terraces had several ways up. Only on
// the farm terraces and round the big lawns: where the scan sees a court or a temple whole, no stair seen is no stair.
const AGAIN = new Set(['farm', 'guardhouse', 'gate-terraces', 'west-terraces', 'east-terraces', 'condor-lower', 'north-lawn', 'plaza-north', 'west-lawns']);
const FAR = 110; // m
const jumps = new Map(), hook = (s) => { // the link's two ends, a step apart
  const e = [end(s, false), end(s, true)].map(([x, z], i) => { for (let r = 0; r < 5; r++) for (let q = -r; q <= r; q++) for (let p = -r; p <= r; p++) { const k = at(x + p * C, z + q * C); if (k >= 0 && comp[k] === (i ? s.hi : s.lo)) return k; } return -1; });
  if (e[0] < 0 || e[1] < 0) return;
  for (const [p, q] of [e, [e[1], e[0]]]) (jumps.get(p) ?? jumps.set(p, []).get(p)).push(q);
};
chosen.forEach(hook);
const mark = new Int32Array(W * H).fill(-1); let turn = 0;
/** Whether b is within `far` metres' walk of a. */
const walkable = (a, c, far) => {
  turn++; let q = [a]; mark[a] = turn;
  const goal = [X0 + ((c % W) + 0.5) * C, Z0 + (Math.floor(c / W) + 0.5) * C];
  for (let d = 0; q.length && d < far; d += C * 1.2) {
    const next = [];
    for (const k of q) {
      if (k === c || (comp[k] === comp[c] && Math.hypot(X0 + ((k % W) + 0.5) * C - goal[0], Z0 + (Math.floor(k / W) + 0.5) * C - goal[1]) < 1)) return true;
      for (const l of [k + 1, k - 1, k + W, k - W, k + W + 1, k + W - 1, k - W + 1, k - W - 1]) if (comp[l] === comp[k] && mark[l] !== turn && Math.abs(Y[l] - Y[k]) <= 0.6) { mark[l] = turn; next.push(l); }
      for (const l of jumps.get(k) ?? []) if (mark[l] !== turn) { mark[l] = turn; next.push(l); }
    }
    q = next;
  }
  return false;
};
const tree = chosen.length, tried = [];
for (const s of [...spots].sort((p, q) => p.cost + (p.ends > 2.5 ? 0 : 0.3) - q.cost - (q.ends > 2.5 ? 0 : 0.3))) {
  if (!AGAIN.has(s.area) || !worth(s.lo) || !worth(s.hi) || tried.some((q) => Math.hypot(q[0] - s.p[0], q[1] - s.p[1]) < 5)) continue;
  tried.push(s.p);
  const e = [end(s, false), end(s, true)].map(([x, z]) => at(x, z)); if (comp[e[0]] !== s.lo || comp[e[1]] !== s.hi || chosen.some((t) => crowd(s, t)) || walkable(e[0], e[1], FAR)) continue;
  chosen.push(s); hook(s);
}
const r2 = (v) => +v.toFixed(2);
const links = chosen.map((s, k) => {
  const base = { name: `${s.area} ${k + 1}`, area: s.area, form: s.form, evidence: 'inferred' };
  if (s.form === 'flying') return { ...base, points: [[r2(s.p[0]), r2(s.p[1])], [r2(s.p[0] + s.u[0] * s.dir * s.run), r2(s.p[1] + s.u[1] * s.dir * s.run)]], out: [r2(s.n[0]), r2(s.n[1])], steps: s.steps, foot: r2(s.yl), head: r2(s.yh) };
  return { ...base, points: [end(s, false).map(r2), end(s, true).map(r2)], width: s.width, side: SIDE, foot: r2(s.yl), head: r2(s.yh) };
});
const left = walk.pieces.filter((p) => worth(p.id) && find(p.id) !== find(walk.home));
console.log(`${spots.length} places; ${links.length} links (${links.filter((l) => l.form === 'flying').length} flying; ${tree} to reach everything, ${links.length - tree} to shorten a way of more than ${FAR} m), ${kept.length} kept by hand; still cut off: ${left.length} pieces, ${left.reduce((s, p) => s + p.area, 0)} m²`);
for (const p of left) console.log(`  ${p.area} m² at ${p.at} y ${p.y}: ${[...p.faces, ...p.houses].slice(0, 5).join(', ')}; ${p.gaps.slice(0, 3).map((g) => `drop ${g.drop} at ${g.x},${g.z}`).join('; ')}`);
if (!dry) writeFileSync(OUT, `{\n "note": ${JSON.stringify('Ways up and down between the levels of the llaqta where the scan and the photographs show none: placed by tools/cast/plan/links.mjs, frozen here. Points run from foot to head; heights in metres above sea level.')},\n "links": [\n${[...kept, ...links].map((l) => `  ${JSON.stringify(l)}`).join(',\n')}\n ]\n}\n`);
