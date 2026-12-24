// The far land's mesh (tools/sky/land.py makes its heights and its picture).
//
//   node tools/sky/mesh.mjs [--error 0.3]
//
// Between the corridors' outer edge and the horizon: its innermost vertices
// are the corridors' own edge vertices (45 m apart, the same heights, which
// every level of a corridor keeps), so the two share their seam, with a
// skirt below it. Outwards the grid of tools/sky/grid.py, simplified to an
// error of `--error` of the grid's spacing at the place: about the same angle
// in the eye everywhere. Cut into SECTORS by bearing, each one draw.
// Writes src/sky/data/land.bin, read by src/sky/farLand.js:
//   Uint32 length of a JSON header, the header { vertices, sectors: [{ start,
//   count (indices), boxes: [x0, x1, z0, z1, top, low] }] , ... }, then deflated: u, v, y as differences from
//   the vertex before in byte planes, and the indices as meshoptimizer packs them.
import { deflateRawSync } from 'node:zlib';
import { readFileSync, writeFileSync } from 'node:fs';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { args } from '../review/lib.mjs';
import { joinedRegions, REGIONS, regionBox } from '../../src/shared/config.js';

const A = args(), ERROR = Number(A.error ?? 0.3), SECTORS = 16, SKIRT = 60, CELLS = 120;
const G = JSON.parse(readFileSync('src/sky/data/land.json'));
const { width: W, height: H, s0: S0, k: K, outer: OUTER, step: STEP, box: B } = G;
const y0 = new Float32Array(readFileSync('data/raw/sky/land.f32').buffer.slice(0));
// The corridors' own ground: their boxes in steps of their common grid over the box round them all.
const CELL = REGIONS.urubamba.spacing, NX = Math.round((B.x1 - B.x0) / CELL) + 1, NZ = Math.round((B.z1 - B.z0) / CELL) + 1;
const own = joinedRegions(REGIONS.urubamba).map((r) => {
  const b = regionBox(r), dir = `data/regions/${r.id}/terrain/heightmap`, meta = JSON.parse(readFileSync(`${dir}.json`)), buf = readFileSync(`${dir}.f32`);
  return { c0: Math.round((b.x0 - B.x0) / CELL), r0: Math.round((b.z0 - B.z0) / CELL), w: meta.width, h: meta.height, y: new Float32Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength)) };
});
/** Whether a cell of that grid (its lower corner) is a corridor's. */
const theirs = (i, j) => own.some((o) => i >= o.c0 && j >= o.r0 && i < o.c0 + o.w - 1 && j < o.r0 + o.h - 1);
const rimAt = (i, j) => { const o = own.find((q) => i >= q.c0 && j >= q.r0 && i < q.c0 + q.w && j < q.r0 + q.h); return o.y[(j - o.r0) * o.w + i - o.c0]; };

// The mesh's lines: the corridor's over its box, the grid's beyond (from a whole step outside).
const axis = (n, m, count) => {
  const out = [];
  for (let q = OUTER; q > 0.5; q -= 1) out.push({ q: OUTER - q });
  for (let i = 0; i < count; i++) out.push({ q: OUTER + (i * CELL) / S0, own: i });
  for (let q = 1; q < OUTER; q += 1) out.push({ q: OUTER + m + q });
  return out.filter((p) => p.q <= n - 1);
};
const us = axis(W, (B.x1 - B.x0) / S0, NX), vs = axis(H, (B.z1 - B.z0) / S0, NZ);
const out = (q, m) => { const d = q < OUTER ? OUTER - q : Math.max(0, q - OUTER - m); return S0 * Math.exp(K * d); };
const MX = (B.x1 - B.x0) / S0, MZ = (B.z1 - B.z0) / S0;
// Within the box, how far a place is from the nearest corridor, m.
const off = (u, v) => { const i = ((u - OUTER) * S0) / CELL, j = ((v - OUTER) * S0) / CELL; return CELL * Math.min(...own.map((o) => Math.hypot(Math.max(0, o.c0 - i, i - o.c0 - o.w + 1), Math.max(0, o.r0 - j, j - o.r0 - o.h + 1)))); };
const heightAt = (u, v) => {
  const c = Math.min(W - 2, Math.floor(u)), r = Math.min(H - 2, Math.floor(v)), a = u - c, b = v - r, i = r * W + c;
  return (y0[i] * (1 - a) + y0[i + 1] * a) * (1 - b) + (y0[i + W] * (1 - a) + y0[i + W + 1] * a) * b;
};
const cols = us.length, rows = vs.length, id = new Int32Array(cols * rows).fill(-1);
// How many of the four cells round a vertex are a corridor's: none, some (its edge) or all.
const around = (c, r) => { const i = us[c].own, j = vs[r].own; return i === undefined || j === undefined ? 0 : theirs(i - 1, j - 1) + theirs(i, j - 1) + theirs(i - 1, j) + theirs(i, j); };
const P = [], Y = [], lock = [];
for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
  const n = around(c, r);
  if (n === 4) continue;
  const edge = n > 0, u = us[c].q, v = vs[r].q;
  const y = edge ? rimAt(us[c].own, vs[r].own) : heightAt(u, v);
  id[r * cols + c] = Y.length;
  Y.push(y); lock.push(edge ? 1 : 0);
  // Measured against the spacing there: the error allowed is an angle.
  P.push(u, (y - 3500) / Math.max(out(u, MX), out(v, MZ), S0 + K * off(u, v)), v);
}
const index = [];
for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols - 1; c++) {
  const a = id[r * cols + c], b = id[(r + 1) * cols + c], d = id[r * cols + c + 1], e = id[(r + 1) * cols + c + 1];
  if (a < 0 || b < 0 || d < 0 || e < 0) continue;
  if (us[c].own !== undefined && us[c + 1].own !== undefined && vs[r].own !== undefined && vs[r + 1].own !== undefined && theirs(us[c].own, vs[r].own)) continue; // a corridor's
  // The diagonal along the lesser break keeps ridges whole.
  if (Math.abs(Y[a] - Y[e]) < Math.abs(Y[b] - Y[d])) index.push(a, b, e, a, e, d); else index.push(a, b, d, d, b, e);
}
console.log(`grid ${cols} x ${rows}: ${Y.length} vertices, ${index.length / 3} triangles`);
await MeshoptSimplifier.ready; await MeshoptEncoder.ready;
const none = new Float32Array(Y.length);
const [simple, err] = MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(index), Float32Array.from(P), 3, none, 1, [0], Uint8Array.from(lock), 0, ERROR, ['ErrorAbsolute']);
console.log(`simplified to ${simple.length / 3} triangles, error ${err.toFixed(3)}`);

// Vertices as 16-bit steps: u and v of STEP of the spacing, y of 0.1 m.
const cu = (B.x0 + B.x1) / 2, cv = (B.z0 + B.z1) / 2;
const metres = (q, a, b, m) => (q < OUTER ? a - (S0 * Math.expm1(K * (OUTER - q))) / K : q > OUTER + m ? b + (S0 * Math.expm1(K * (q - OUTER - m))) / K : a + (q - OUTER) * S0);
const X = (i) => metres(P[i * 3], B.x0, B.x1, MX), Z = (i) => metres(P[i * 3 + 2], B.z0, B.z1, MZ);
const sectors = Array.from({ length: SECTORS }, () => []);
const sectorOf = (x, z) => Math.min(SECTORS - 1, Math.floor(((Math.atan2(x - cu, z - cv) / (2 * Math.PI)) + 0.5) * SECTORS));
const pos = [], tri = [];
for (let t = 0; t < simple.length; t += 3) {
  const [a, b, c] = simple.subarray(t, t + 3);
  sectors[sectorOf((X(a) + X(b) + X(c)) / 3, (Z(a) + Z(b) + Z(c)) / 3)].push(a, b, c);
}
// The skirt: down from the corridor's edge, seen from both sides (the viewer draws both).
const rim = [];
const at = (i, j) => id[(j + r0) * cols + i + c0], c0 = us.findIndex((p) => p.own === 0), r0 = vs.findIndex((p) => p.own === 0);
for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
  if (theirs(i, j) !== theirs(i, j - 1) && i < NX - 1) rim.push([at(i, j), at(i + 1, j)]);
  if (theirs(i, j) !== theirs(i - 1, j) && j < NZ - 1) rim.push([at(i, j), at(i, j + 1)]);
}
const low = new Map();
const down = (i) => { if (!low.has(i)) { low.set(i, Y.length); Y.push(Y[i] - SKIRT); P.push(P[i * 3], 0, P[i * 3 + 2]); } return low.get(i); };
rim.forEach(([a, b]) => {
  const da = down(a), db = down(b);
  sectors[sectorOf((X(a) + X(b)) / 2, (Z(a) + Z(b)) / 2)].push(a, da, b, b, da, db);
});
const head = { note: 'Written by tools/sky/mesh.mjs.', step: [STEP, 0.1], vertices: 0, indices: 0, sectors: [] };
const remap = new Map();
for (const s of sectors) {
  // Triangles in the order the vertex cache likes, vertices in order of use (shared across sectors).
  const used = [...new Set(s)], own = new Map(used.map((v, i) => [v, i]));
  const local = Uint32Array.from(s, (v) => own.get(v)), [map] = MeshoptEncoder.reorderMesh(local, true, true);
  const back = new Uint32Array(used.length);
  map.forEach((to, from) => { back[to] = from; });
  // What the viewer asks its horizon about: the ground in squares of the grid, each with its bounds and highest point.
  const start = tri.length, boxes = new Map();
  for (const n of local) {
    const v = used[back[n]];
    if (!remap.has(v)) { remap.set(v, pos.length / 3); pos.push(Math.round(P[v * 3] / STEP), Math.round(P[v * 3 + 2] / STEP), Math.max(0, Math.round(Y[v] * 10))); }
    tri.push(remap.get(v));
  }
  for (let t = 0; t < local.length; t += 3) {
    const v = [0, 1, 2].map((q) => used[back[local[t + q]]]), key = `${Math.floor(P[v[0] * 3] / CELLS)} ${Math.floor(P[v[0] * 3 + 2] / CELLS)}`;
    const b = boxes.get(key) ?? [Infinity, -Infinity, Infinity, -Infinity, -Infinity, Infinity];
    for (const i of v) { const x = X(i), z = Z(i); b[0] = Math.min(b[0], x); b[1] = Math.max(b[1], x); b[2] = Math.min(b[2], z); b[3] = Math.max(b[3], z); b[4] = Math.max(b[4], Y[i]); b[5] = Math.min(b[5], Y[i]); }
    boxes.set(key, b);
  }
  head.sectors.push({ start, count: tri.length - start, boxes: [...boxes.values()].map((b) => b.map(Math.round)) });
}
const n = pos.length / 3;
if (pos.some((v) => v > 65535)) throw new Error('out of 16 bits');
head.vertices = n; head.indices = tri.length;
const planes = new Uint8Array(n * 6);
for (let k = 0; k < 3; k++) for (let i = 0, was = 0; i < n; i++) {
  // Zigzag differences, modulo 65,536.
  const d = ((pos[i * 3 + k] - was) << 16) >> 16, m = (d << 1) ^ (d >> 31);
  was = pos[i * 3 + k];
  planes[k * 2 * n + i] = m & 255; planes[(k * 2 + 1) * n + i] = (m >> 8) & 255;
}
const packed = MeshoptEncoder.encodeIndexBuffer(new Uint8Array(Uint32Array.from(tri).buffer), tri.length, 4);
const a = deflateRawSync(planes, { level: 9 }), b = deflateRawSync(packed, { level: 9 });
Object.assign(head, { bytes: [a.length, b.length], packed: packed.length });
let text = JSON.stringify(head); while ((text.length + 4) % 4) text += ' ';
const size = Buffer.alloc(4); size.writeUInt32LE(text.length);
writeFileSync('src/sky/data/land.bin', Buffer.concat([size, Buffer.from(text), a, b]));
console.log(`${n} vertices, ${tri.length / 3} triangles; ${a.length} + ${b.length} bytes; by sector ${head.sectors.map((s) => Math.round(s.count / 3000) + 'k').join(' ')}`);
writeFileSync('src/sky/data/land.json', JSON.stringify({ ...G, bytes: 4 + text.length + a.length + b.length }));
// For tools/sky/peaks.py: the drawn vertices (x, y, z in the region's frame) and triangles, bare.
writeFileSync('data/raw/sky/land-mesh.f32', Float32Array.from({ length: n * 3 }, (_, i) => { const k = (i / 3) | 0; return i % 3 === 0 ? metres(pos[k * 3] * STEP, B.x0, B.x1, MX) : i % 3 === 1 ? pos[k * 3 + 2] / 10 : metres(pos[k * 3 + 1] * STEP, B.z0, B.z1, MZ); }));
writeFileSync('data/raw/sky/land-mesh.u32', Uint32Array.from(tri));
