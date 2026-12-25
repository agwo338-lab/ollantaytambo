// The maize harvest on Machu Picchu's farm terraces, 20 May 1520: stubble on
// the cut treads, stooks, the maize not yet cut, the ears brought down to dry
// (states ../llaqta/harvest.mjs; measures and evidence MP_TRAPPINGS.harvest).
import { existsSync, readFileSync } from 'node:fs';
import { SITE_DATA } from '../../../src/shared/config.js';
import { LIFE, values } from '../../../src/shared/params/index.js';
import { MP_TRAPPINGS } from '../../../src/shared/params/sites/machu-picchu/trappings.js';
import * as objects from '../life/objects.mjs';
import { fieldstone } from '../llaqta/fixtures.mjs';
import { shelter } from '../llaqta/shelter.mjs';
import { heap, strands } from '../llaqta/strands.mjs';
import { mix3, noise, scale3 } from '../terraces.mjs';
import { collector } from './temple.mjs';

const FILE = `${SITE_DATA}/harvest.json`;
const V = values(MP_TRAPPINGS), H = V.harvest, L = values(LIFE);
const lerp = (a, b, t) => a + (b - a) * t;
const random = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const seedOf = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h | 0; };
const entry = (key, label, ref, evidence = 'choice') => ({ key: `harvest:${key}`, label, kind: 'part', evidence, source: 'guamanPoma1615', ref });

/**
 * @param o.llaqta the built terraces (./llaqta.mjs)
 * @returns parts
 */
export function llaqtaHarvest({ llaqta }) {
  if (!existsSync(FILE) || !llaqta.crops.size) return [];
  const D = JSON.parse(readFileSync(FILE, 'utf8')), { crops, groundAt, wayAt, plans } = llaqta, designed = llaqta.debug.designed;
  const near = collector(), tall = collector(), things = collector();
  const ROW = H.hills[0], GAP = H.hills[1], [HEIGHT, LEAF, THICK] = H.plant;
  const STRAW = H.leaf, tone = (rand, lo = 0.75, hi = 1.15) => scale3(STRAW, lerp(lo, hi, rand()));
  const STUB = entry('stubble', 'Maize stubble', 'May is the month of the maize harvest (manuscript p. 1153). That these terraces stood in maize and are cut is a choice');
  const STOOK = entry('stooks', 'Stalks of maize set up to dry', 'After the custom of the valley today; how the stalks were dried at Machu Picchu is not recorded');
  const STAND = entry('plants', 'Ripe maize', 'The last fields to be cut, a choice; maize was grown and eaten here (Burger and others 2003)');

  // The ground the things below stand on.
  const spots = [...(D.ears ?? []).map((c) => [c.at, 1.15]), ...(D.husks ?? []).map((c) => [c.at, c.r + 0.2]), ...(D.sacks ?? []).map((c) => [c.at, 0.9]), ...(D.watch ?? []).map((c) => [c.at, H.shelter[0] + 0.5])];
  const taken = (x, z) => spots.some(([p, r]) => Math.hypot(p[0] - x, p[1] - z) < r);
  // Where a field's ground lies free: on its own tread, off the walls and the worn ways.
  const free = (key, x, z, off) => { const G = designed(x, z); return G && !G.stair && G.plan?.key === key && G.masonry >= off && wayAt(x, z) < 0.25 && !(off && taken(x, z)) ? G : null; };
  const count = { stubble: 0, stooks: 0, plants: 0 };
  for (const p of plans) for (const l of p.levels) {
    const state = crops.get(l.key);
    if (!state) continue;
    const rand = random(seedOf(l.key));
    // The tread's cells, and the way it runs.
    const cells = [], seen = new Set(), todo = [[Math.round(l.at.x * 2), Math.round(l.at.z * 2)]], S = 0.5;
    if (!free(l.key, todo[0][0] * S, todo[0][1] * S, 0)) for (let r = 1; r < 9 && todo.length < 2; r++) for (let a = 0; a < 16; a++) { const x = l.at.x + r * 0.5 * Math.cos(a * 0.3927), z = l.at.z + r * 0.5 * Math.sin(a * 0.3927); if (free(l.key, x, z, 0)) { todo.push([Math.round(x / S), Math.round(z / S)]); break; } }
    while (todo.length) {
      const [i, j] = todo.pop(), k = `${i},${j}`;
      if (seen.has(k)) continue;
      seen.add(k);
      const G = designed(i * S, j * S);
      if (G?.plan?.key !== l.key || G.stair) { if (cells.length) continue; } else cells.push([i * S, j * S]);
      if (cells.length || seen.size < 40) todo.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
    }
    if (cells.length < 12) continue;
    // Rows follow the wall that holds the tread; without one, the tread's long axis.
    const mx = cells.reduce((s, c) => s + c[0], 0) / cells.length, mz = cells.reduce((s, c) => s + c[1], 0) / cells.length;
    let xx = 0, xz = 0, zz = 0;
    for (const [x, z] of cells) { xx += (x - mx) ** 2; xz += (x - mx) * (z - mz); zz += (z - mz) ** 2; }
    const axis = 0.5 * Math.atan2(2 * xz, xx - zz), hills = [];
    const wall = (l.along ?? []).map((q) => q.map(([x, z]) => [x, z])).sort((a, b) => b.length - a.length)[0];
    const put = (x, z, d) => { const jx = x + 0.1 * (rand() - 0.5), jz = z + 0.1 * (rand() - 0.5); if (free(l.key, jx, jz, 0.55)) hills.push([jx, jz, d]); };
    if (wall && wall.length > 1) {
      const held = new Set(), at = (x, z) => `${Math.floor(x / 0.45)},${Math.floor(z / 0.45)}`;
      for (const side of [-1, 1]) for (let row = 0; row < 40; row++) {
        const off = side * (0.6 + row * ROW); let any = false;
        for (let i = 1; i < wall.length; i++) {
          const [a, b] = [wall[i - 1], wall[i]], len = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
          // (Run on a little at the bends: the cells taken keep hills from standing twice.)
          for (let s = -0.4 * Math.abs(off); s < len + 0.4 * Math.abs(off); s += GAP) { const x = a[0] + u[0] * s - u[1] * off, z = a[1] + u[1] * s + u[0] * off, k = at(x, z); if (held.has(k)) continue; const n = hills.length; put(x, z, Math.atan2(u[1], u[0])); if (hills.length > n) { held.add(k); any = true; } }
        }
        if (!any && row > 6) break;
      }
    } else {
      const c = Math.cos(axis), s = Math.sin(axis), R = cells.reduce((m, q) => Math.max(m, Math.hypot(q[0] - mx, q[1] - mz)), 0);
      for (let v = -Math.floor(R / ROW) * ROW; v <= R; v += ROW) for (let u = -Math.floor(R / GAP) * GAP; u <= R; u += GAP) put(mx + u * c - v * s, mz + u * s + v * c, axis);
    }

    if (state === 'standing') {
      const stems = strands(), leaves = strands(), ears = strands();
      for (const [hx, hz] of hills) {
        if (rand() < 0.08) continue;
        const inner = designed(hx, hz).masonry > 1.5; // (deep in the field one stalk stands for the hill)
        for (let k = 0; k < (inner ? 1 : H.hills[2]); k++) {
          const x = hx + 0.16 * (rand() - 0.5), z = hz + 0.16 * (rand() - 0.5), y = groundAt(x, z), h = HEIGHT * lerp(0.8, 1.12, rand()), a = 6.283 * rand(), lean = 0.05 + 0.13 * rand() ** 2, dx = Math.cos(a) * lean, dz = Math.sin(a) * lean;
          const on = (t) => [x + dx * h * t * t, y + h * t, z + dz * h * t * t];
          stems.stalk([on(-0.02), on(0.55), on(1)], [THICK / 2, THICK * 0.36, 0.004]);
          // Leaves hang dry from the joints, two and two.
          let b = 6.283 * rand();
          for (let i = 0; i < 4; i++) {
            const t = 0.22 + 0.18 * i + 0.04 * rand(), o = on(t), c = [Math.cos(b), Math.sin(b)], n = LEAF * lerp(0.7, 1.1, rand()), up = 0.1 + 0.12 * rand();
            const drop = 0.2 + 0.35 * rand(), tw = 0.25 * (rand() - 0.5);
            leaves.leaf([o, [o[0] + c[0] * n * 0.2, o[1] + n * up, o[2] + c[1] * n * 0.2], [o[0] + c[0] * n * 0.4 - c[1] * tw * n * 0.5, o[1] + n * (up - 0.5 * drop), o[2] + c[1] * n * 0.4 + c[0] * tw * n * 0.5], [o[0] + c[0] * n * 0.46 - c[1] * tw * n, o[1] - n * drop, o[2] + c[1] * n * 0.46 + c[0] * tw * n]], [0.012, 0.021, 0.017, 0.003], [-c[1], 0, c[0]], [c[0] * 0.5, 0.75, c[1] * 0.5]);
            b += Math.PI + 0.7 * (rand() - 0.5);
          }
          if (rand() < 0.8) { const o = on(0.5 + 0.08 * rand()), c = [Math.cos(b), Math.sin(b)]; ears.stalk([o, [o[0] + c[0] * 0.07, o[1] + 0.05, o[2] + c[1] * 0.07], [o[0] + c[0] * 0.11, o[1] - 0.12, o[2] + c[1] * 0.11]], [0.012, 0.032, 0.006]); }
        }
        count.plants++;
      }
      const shade = (k, s) => (x, y, z) => scale3(STRAW, k * (0.8 + 0.4 * noise(x * s, z * s + y, 81)));
      for (const [g, c] of [[stems, shade(0.72, 5)], [leaves, shade(0.95, 6)], [ears, shade(1.25, 7)]]) if (g.count) tall.add(g.geometry(), c, STAND);
      continue;
    }

    const stooks = [];
    if (state === 'stooked') {
      const n = Math.max(1, Math.round(cells.length * S * S / H.stook[3]));
      for (let i = 0; i < 60 * n && stooks.length < n; i++) {
        const [x, z] = cells[Math.floor(rand() * cells.length)];
        if (!free(l.key, x, z, 0.95) || stooks.some((q) => Math.hypot(q[0] - x, q[1] - z) < 0.62 * Math.sqrt(H.stook[3]))) continue;
        stooks.push([x, z]);
      }
      const st = strands(), lf = strands();
      for (const [x0, z0] of stooks) {
        const y0 = groundAt(x0, z0), h = H.stook[0] * lerp(0.88, 1.12, rand()), r = H.stook[1] / 2, tie = 0.66 * h, turn = 6.283 * rand();
        for (let i = 0; i < H.stook[2]; i++) {
          const a = turn + (i / H.stook[2]) * 6.283 + 0.25 * (rand() - 0.5), f = r * lerp(0.8, 1.1, rand()), top = h * lerp(0.86, 1.1, rand()), b = a + 0.5 * (rand() - 0.5), q = 0.16 + 0.14 * rand();
          const fx = x0 + Math.cos(a) * f, fz = z0 + Math.sin(a) * f, foot = [fx, groundAt(fx, fz) - 0.02, fz], mid = [x0 + Math.cos(a) * 0.12, y0 + tie, z0 + Math.sin(a) * 0.12], end = [x0 + Math.cos(b) * q, y0 + top, z0 + Math.sin(b) * q];
          st.stalk([foot, mid, end], [0.016, 0.013, 0.005]);
          for (let k = 0; k < 2; k++) {
            const t = 0.25 + 0.6 * rand(), o = t < 0.66 ? foot.map((v, c) => lerp(v, mid[c], t / 0.66)) : mid.map((v, c) => lerp(v, end[c], (t - 0.66) / 0.34)), g = a + 1.6 * (rand() - 0.5), n = 0.28 + 0.25 * rand(), c = [Math.cos(g), Math.sin(g)];
            lf.leaf([o, [o[0] + c[0] * n * 0.25, o[1] - n * 0.15, o[2] + c[1] * n * 0.25], [o[0] + c[0] * n * 0.3, o[1] - n, o[2] + c[1] * n * 0.3]], [0.013, 0.024, 0.004], [-c[1], 0, c[0]], [c[0] * 0.8, 0.5, c[1] * 0.8]);
          }
        }
        // The leaves packed within, and the tie of twisted stalk.
        const core = heap({ at: [x0, z0], a: r, b: r, step: 0.2, groundAt, h: (u, v) => { const d = Math.hypot(u, v); return d < r * 0.86 ? tie * (1 - d / (r * 0.86)) ** 0.85 : -1; } });
        tall.add(core, (x, y, z) => scale3(STRAW, (0.32 + 0.3 * noise(x * 22, z * 22 + y * 3, 82)) * (0.7 + 0.3 * (y - y0) / tie)), STOOK);
        const ring = Array.from({ length: 9 }, (_, i) => [x0 + 0.15 * Math.cos(i * 0.785), y0 + tie + 0.02 * Math.sin(i * 2.1), z0 + 0.15 * Math.sin(i * 0.785)]);
        st.stalk(ring, ring.map(() => 0.02));
      }
      if (stooks.length) {
        tall.add(st.geometry(), (x, y, z) => scale3(STRAW, 0.7 + 0.45 * noise(x * 9, z * 9, 83)), STOOK);
        tall.add(lf.geometry(), (x, y, z) => scale3(STRAW, 0.75 + 0.5 * noise(x * 7 + y * 2, z * 7, 84)), STOOK);
      }
      count.stooks += stooks.length;
    }
    // Stubble: what the blade left of each hill.
    const stubs = strands();
    for (const [hx, hz] of hills) {
      if (rand() < 0.12 || stooks.some((q) => Math.hypot(q[0] - hx, q[1] - hz) < 0.62)) continue;
      const n = rand() < 0.45 ? 2 : 1;
      for (let k = 0; k < n; k++) {
        const x = hx + 0.12 * (rand() - 0.5), z = hz + 0.12 * (rand() - 0.5), h = lerp(...H.stub, rand()), a = 6.283 * rand(), t = 0.25 * rand(), y = groundAt(x, z);
        stubs.stalk([[x, y - 0.01, z], [x + Math.cos(a) * t * h, y + h, z + Math.sin(a) * t * h]], [0.014, 0.012]);
        if (rand() < 0.3) { const c = [Math.cos(a), Math.sin(a)], n2 = 0.2 + 0.15 * rand(); stubs.leaf([[x, y + h * 0.5, z], [x + c[0] * n2 * 0.5, y + h * 0.7, z + c[1] * n2 * 0.5], [x + c[0] * n2, y + 0.015, z + c[1] * n2]], [0.012, 0.02, 0.004], [-c[1], 0, c[0]]); }
      }
      count.stubble++;
    }
    if (stubs.count) near.add(stubs.geometry(), (x, y, z) => scale3(STRAW, 0.65 + 0.5 * noise(x * 5, z * 5, 85)), STUB);
  }

  // --- What has been brought in ---------------------------------------------------------------------------------------
  const EARS = entry('ears', 'Ears of maize drying on cloths', 'Maize was used once dried (Cobo); that it was spread here, and on cloths, is a choice');
  const SACKS = entry('sacks', 'Sacks and baskets of the harvest', 'Carried down to the storehouses (Cobo on the llama sacks); their place is a choice');
  const rand = random(4711), lay = (list, x, z, turn, key) => { const c = Math.cos(turn), s = Math.sin(turn); for (const g of list) { const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const px = p.getX(i), pz = p.getZ(i), X = x + px * c - pz * s, Z = z + px * s + pz * c; p.setXYZ(i, X, p.getY(i) + groundAt(X, Z), Z); const a = n.getX(i), b = n.getZ(i); n.setXYZ(i, a * c - b * s, n.getY(i), a * s + b * c); } const col = g.attributes.color.array; let k = 0; things.add(g, () => { const o = k++ * 3; return [col[o], col[o + 1], col[o + 2]]; }, key); } };
  // A filled sack for a llama's back, lying on its side: undyed wool with stripes along it, sewn shut.
  const sack = (x, z, turn) => {
    const l = 0.36, r = 0.17 + 0.03 * rand(), base = L.loom.colours[1 + Math.floor(rand() * 2)], other = L.loom.colours[rand() < 0.5 ? 0 : 2], c = Math.cos(turn), s = Math.sin(turn), y = groundAt(x, z) + r * 0.82, k = 0.8 + 0.3 * rand();
    things.add(fieldstone([x, y, z], [l, r * 0.85, r], turn, rand, 3, 2.7), (X, Y, Z) => { const v = Math.atan2(Y - y, -(X - x) * s + (Z - z) * c), u = (X - x) * c + (Z - z) * s; return scale3(Math.abs(Math.sin(v * 3.5)) > 0.86 ? other : base, k * (Math.abs(u) > l * 0.88 ? 0.7 : 1)); }, SACKS);
  };
  for (const c of D.ears ?? []) {
    const [W, LEN] = H.cloth, [cl, cd] = L.maize.cob, turn = (c.turn * Math.PI) / 180, cloth = scale3(L.loom.colours[c.cloth ?? 0], 0.7), kind = L.maize.colours[c.kind ?? 0].slice(0, 3), list = [], cs = Math.cos(turn), sn = Math.sin(turn);
    things.add(heap({ at: c.at, a: W / 2, b: LEN / 2, dir: turn, step: 0.07, groundAt, h: (u, v, x, z) => 0.014 + 0.012 * noise(x * 5, z * 5, 89) }), (x, y, z) => { const u = Math.abs((x - c.at[0]) * cs + (z - c.at[1]) * sn); return Math.abs(u - W * 0.42) < 0.036 ? mix3(cloth, L.loom.colours[c.cloth === 2 ? 0 : 2], 0.75) : cloth; }, EARS);
    for (let i = 0; i < Math.floor(LEN / (cd * 1.5)); i++) for (let j = 0; j < Math.floor(W / (cl * 1.12)); j++) {
      if (rand() < 0.12) continue;
      list.push(objects.cob(cl * lerp(0.8, 1.05, rand()), cd * 1.2, scale3(rand() < 0.12 ? L.maize.colours[Math.floor(rand() * 4)].slice(0, 3) : kind, 0.5 + 0.4 * rand())).rotateY(2.4 * (rand() - 0.5)).translate(-W / 2 + (j + 0.5 + 0.5 * (rand() - 0.5)) * cl * 1.12 + 0.03, 0.022 + cd * (0.5 + 0.45 * rand()), -LEN / 2 + (i + 0.7 + 0.9 * (rand() - 0.5)) * cd * 1.5));
    }
    lay(list, c.at[0], c.at[1], turn, EARS);
  }
  for (const c of D.sacks ?? []) for (let i = 0; i < c.count; i++) { const a = 2.4 * i, r = 0.27 * Math.sqrt(i); sack(c.at[0] + 1.5 * r * Math.cos(a), c.at[1] + 1.5 * r * Math.sin(a), 0.6 * (rand() - 0.5) + 0.65); }
  for (const c of D.husks ?? []) things.add(heap({ at: c.at, a: c.r * 1.2, b: c.r * 1.2, step: 0.1, groundAt, h: (u, v, x, z) => c.r * 0.42 * (1 - Math.hypot(u, v) / c.r) + 0.14 * (noise(x * 9, z * 9, 86) - 0.5) }), (x, y, z) => scale3(STRAW, 0.75 + 0.6 * noise(x * 24, z * 24 + y * 9, 87)), entry('husks', 'Husks heaped for fuel', 'Where ears are husked before drying; a choice'));
  for (const w of D.watch ?? []) {
    const WATCH = entry('watch', 'Shelter of the field watch', 'Guards kept the maize from sowing to ripening against birds, animals and thieves (manuscript pp. 1141–1162); that they had a shelter, its form and its place are a choice');
    const g = shelter({ at: w.at, open: (w.open * Math.PI) / 180, size: H.shelter, groundAt, rand });
    for (const q of g.poles) { things.add(q.bark, scale3(V.wood, 0.9), WATCH); things.add(q.ends, scale3(V.wood, 1.2), WATCH); }
    for (const q of [g.thatch, g.tufts, g.floor]) things.add(q, (x, y, z) => scale3(STRAW, 0.5 + 0.55 * noise((x + z) * 19, y * 3, 88)), WATCH);
  }
  console.log(`llaqta-harvest: ${count.stubble} hills of stubble, ${count.stooks} stooks, ${count.plants} hills standing`);
  const common = { article: 'machu-picchu', evidence: 'choice', collide: false, bias: 0.01 };
  return [
    { name: 'llaqta-stubble', label: 'Maize stubble', ...common, ...near.build(), footprint: 0.03, sky: 1 / 6, group: 'life', tile: 25, step: [0.002, 0.002, 0.002], minor: true,
      // A stub is a few triangles and cannot be made simpler: with distance fewer of them stand.
      lod: [{ far: 22, keep: 0.6 }, { far: 42, keep: 0.33 }, { far: 65, keep: 0.16 }] },
    { name: 'llaqta-maize', label: 'Maize in stooks and standing', ...common, ...tall.build(), footprint: 0.04, sky: 1 / 6, step: [0.002, 0.002, 0.002],
      // Stems and leaves are thinner than a wall's stones: they may go sooner.
      tile: 20, lod: [{ far: 0, error: 0.002, light: 0.01 }, { far: 18, error: 0.03 }, { far: 70, error: 0.08 }, { far: 180, error: 0.2 }, { far: 650, error: 0.5 }] },
    { name: 'llaqta-harvest', label: 'The harvest brought in', ...common, ...things.build(), footprint: 0.03, sky: 1 / 4, group: 'life', tile: 25, step: [0.002, 0.002, 0.002] },
  ];
}
