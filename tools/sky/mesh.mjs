// The far land's mesh (tools/sky/land.py makes its heights and its picture).
//
//   node tools/sky/mesh.mjs [--error 0.3]
//
// Between the corridor's outer edge and the horizon: its innermost vertices
// are the corridor's own edge vertices (45 m apart, the same heights, which
// every level of the corridor keeps), so the two share their seam, with a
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
import { REGIONS, regionBox } from '../../src/shared/config.js';

const A = args(), ERROR = Number(A.error ?? 0.3), SECTORS = 10, SKIRT = 60, CELLS = 120;
const G = JSON.parse(readFileSync('src/sky/data/land.json'));
const { width: W, height: H, s0: S0, k: K, outer: OUTER } = G, B = regionBox(REGIONS.urubamba);
const y0 = new Float32Array(readFileSync('data/raw/sky/land.f32').buffer.slice(0));
const meta = JSON.parse(readFileSync('data/regions/urubamba/terrain/heightmap.json'));
const buf = readFileSync('data/regions/urubamba/terrain/heightmap.f32'), rim = new Float32Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));

// The mesh's lines: the corridor's over its box, the grid's beyond (from a whole step outside).
const axis = (n, m, count) => {
  const out = [];
  for (let q = OUTER; q > 0.5; q -= 1) out.push({ q: OUTER - q });
  for (let i = 0; i < count; i++) out.push({ q: OUTER + (i * meta.spacing) / S0, own: i });
  for (let q = 1; q < OUTER; q += 1) out.push({ q: OUTER + m + q });
  return out.filter((p) => p.q <= n - 1);
};
const us = axis(W, (B.x1 - B.x0) / S0, meta.width), vs = axis(H, (B.z1 - B.z0) / S0, meta.height);
const out = (q, m) => { const d = q < OUTER ? OUTER - q : Math.max(0, q - OUTER - m); return S0 * Math.exp(K * d); };
const MX = (B.x1 - B.x0) / S0, MZ = (B.z1 - B.z0) / S0;
const heightAt = (u, v) => {
  const c = Math.min(W - 2, Math.floor(u)), r = Math.min(H - 2, Math.floor(v)), a = u - c, b = v - r, i = r * W + c;
  return (y0[i] * (1 - a) + y0[i + 1] * a) * (1 - b) + (y0[i + W] * (1 - a) + y0[i + W + 1] * a) * b;
};
const cols = us.length, rows = vs.length, id = new Int32Array(cols * rows).fill(-1);
const inside = (c, r) => us[c].own > 0 && us[c].own < meta.width - 1 && vs[r].own > 0 && vs[r].own < meta.height - 1;
const P = [], Y = [], lock = [];
for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
  if (inside(c, r)) continue;
  const edge = us[c].own !== undefined && vs[r].own !== undefined, u = us[c].q, v = vs[r].q;
  const y = edge ? rim[vs[r].own * meta.width + us[c].own] : heightAt(u, v);
  id[r * cols + c] = Y.length;
  Y.push(y); lock.push(edge ? 1 : 0);
  // Measured against the spacing there: the error allowed is an angle.
  P.push(u, (y - 3500) / Math.max(out(u, MX), out(v, MZ)), v);
}
const index = [];
for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols - 1; c++) {
  const a = id[r * cols + c], b = id[(r + 1) * cols + c], d = id[r * cols + c + 1], e = id[(r + 1) * cols + c + 1];
  if (a < 0 || b < 0 || d < 0 || e < 0) continue;
  if (us[c].own !== undefined && us[c + 1].own !== undefined && vs[r].own !== undefined && vs[r + 1].own !== undefined) continue; // the corridor's
  // The diagonal along the lesser break keeps ridges whole.
  if (Math.abs(Y[a] - Y[e]) < Math.abs(Y[b] - Y[d])) index.push(a, b, e, a, e, d); else index.push(a, b, d, d, b, e);
}
console.log(`grid ${cols} x ${rows}: ${Y.length} vertices, ${index.length / 3} triangles`);
await MeshoptSimplifier.ready; await MeshoptEncoder.ready;
const none = new Float32Array(Y.length);
const [simple, err] = MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(index), Float32Array.from(P), 3, none, 1, [0], Uint8Array.from(lock), 0, ERROR, ['ErrorAbsolute']);
console.log(`simplified to ${simple.length / 3} triangles, error ${err.toFixed(3)}`);

// Vertices as 16-bit steps: u and v of 1/32 of the spacing, y of 0.1 m.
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
const loop = [];
const at = (c, r) => id[r * cols + c], c0 = us.findIndex((p) => p.own === 0), r0 = vs.findIndex((p) => p.own === 0), c1 = c0 + meta.width - 1, r1 = r0 + meta.height - 1;
for (let c = c0; c < c1; c++) loop.push(at(c, r0));
for (let r = r0; r < r1; r++) loop.push(at(c1, r));
for (let c = c1; c > c0; c--) loop.push(at(c, r1));
for (let r = r1; r > r0; r--) loop.push(at(c0, r));
const low = new Map();
const down = (i) => { if (!low.has(i)) { low.set(i, Y.length); Y.push(Y[i] - SKIRT); P.push(P[i * 3], 0, P[i * 3 + 2]); } return low.get(i); };
loop.forEach((a, i) => {
  const b = loop[(i + 1) % loop.length], da = down(a), db = down(b);
  sectors[sectorOf((X(a) + X(b)) / 2, (Z(a) + Z(b)) / 2)].push(a, da, b, b, da, db);
});
const head = { note: 'Written by tools/sky/mesh.mjs.', step: [1 / 32, 0.1], vertices: 0, indices: 0, sectors: [] };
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
    if (!remap.has(v)) { remap.set(v, pos.length / 3); pos.push(Math.round(P[v * 3] * 32), Math.round(P[v * 3 + 2] * 32), Math.max(0, Math.round(Y[v] * 10))); }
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
writeFileSync('data/raw/sky/land-mesh.f32', Float32Array.from({ length: n * 3 }, (_, i) => { const k = (i / 3) | 0; return i % 3 === 0 ? metres(pos[k * 3] / 32, B.x0, B.x1, MX) : i % 3 === 1 ? pos[k * 3 + 2] / 10 : metres(pos[k * 3 + 1] / 32, B.z0, B.z1, MZ); }));
writeFileSync('data/raw/sky/land-mesh.u32', Uint32Array.from(tri));
