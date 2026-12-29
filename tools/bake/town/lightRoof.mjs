import * as THREE from 'three';
import { CUT } from './thatch.mjs';

const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (t) => { const c = clamp(t, 0, 1); return c * c * (3 - 2 * c); };
export function noise(a, b, seed = 0) {
  const h = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7 + seed * 74.7) * 43758.5453; return s - Math.floor(s); };
  const i = Math.floor(a), j = Math.floor(b), u = smooth(a - i), v = smooth(b - j);
  return lerp(lerp(h(i, j), h(i + 1, j), u), lerp(h(i, j + 1), h(i + 1, j + 1), u), v);
}

/**
 * A hipped roof of thatch of about a thousand triangles, for a city of them (./thatch.mjs's takes five times as
 * many): slopes of 1.1 m cells, lumpy but still along the hips, an eave that curls over to its cut, straw folded over ridge and hips; the
 * straw is the viewer's (attribute slope: fall, wear, course). In the building's frame, ridge along x.
 */
export function lightRoof({ length: L, span, eave, pitch, over = 0.5, thick = [0.32, 0.2], wear, seed, grain = 1, below = true }) {
  const tan = Math.tan(pitch), a = L / 2 + over, b = span / 2 + over, run = Math.max(0, a - b), cx = L / 2, cz = span / 2, up = (d) => (thick[0] + (thick[1] - thick[0]) * (d / b)) / Math.cos(pitch), under = (d) => eave + (d - over) * tan, top = (d) => under(d) + up(d);
  const rows = Math.max(grain < 1.3 ? 3 : 2, Math.round(b / Math.cos(pitch) / (1.05 * grain))), out = { top: [], cut: [], cap: [] };
  const push = (list, p, f, c) => list.push({ p, f, c }), quad = (list, A, B, C, D, want) => { for (const [q, r, t] of [[A, B, C], [A, C, D]]) { const u = [0, 1, 2].map((k) => r.p[k] - q.p[k]), v = [0, 1, 2].map((k) => t.p[k] - q.p[k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (Math.hypot(...n) < 1e-5) continue; if (n[0] * want[0] + n[1] * want[1] + n[2] * want[2] >= 0) list.push(q, r, t); else list.push(q, t, r); } };
  // The ridge gives a little between the hips, more on an old roof, and is nowhere quite straight.
  const deep = Math.min(0.2, (0.03 + 0.12 * wear) * (0.6 + 0.8 * noise(3.3, 9.1, seed)) * (run / 4)), sag = (x) => { const t = run > 0.1 ? clamp((x - cx + run) / (2 * run), 0, 1) : 0; return deep * Math.sin(Math.PI * t) + 0.07 * wear * Math.sin(Math.PI * t) * (noise(x / 1.9, 4, seed + 9) - 0.5); };
  // Each slope: from its eave corner along e, o outwards.
  for (const [k, [ex, ez, ox, oz, len]] of [[1, 0, 0, -1, 2 * a], [0, 1, 1, 0, 2 * b], [-1, 0, 0, 1, 2 * a], [0, -1, -1, 0, 2 * b]].entries()) {
    const corner = [cx + (k === 0 || k === 3 ? -a : a), cz + (k < 2 ? -b : b)], cols = Math.max(2, Math.round(len / (1.15 * grain))), sin = Math.sin(pitch), f = [ox * sin, oz * sin];
    const P = (u, d, y) => { const s = lerp(d, len - d, u); return [corner[0] + ex * s - ox * d, y, corner[1] + ez * s - oz * d]; };
    const free = (u) => clamp(Math.min(u, 1 - u) * 8, 0, 1), lump = (u, d) => free(u) * (0.09 * (noise(u * len / 1.7 + 31 * k, d / 1.5, seed) - 0.5) - 0.06 * wear * Math.sin(Math.PI * u) * (1 - d / b));
    const row = (j, y) => Array.from({ length: cols + 1 }, (_, i) => { const u = i / cols, d = (b * j) / rows; const p = P(u, d, y ? y(d) + lump(u, d) : 0); p[1] -= sag(p[0]) * (d / b); return { p, f, c: 0.5 + (d / Math.cos(pitch)) / 0.95 }; });
    let lo = row(0, top); const want = [ox * sin, Math.cos(pitch), oz * sin];
    for (let j = 1; j <= rows; j++) { const hi = row(j, top); for (let i = 0; i < cols; i++) quad(out.top, lo[i], lo[i + 1], hi[i + 1], hi[i], want); lo = hi; }
    // The eave: over the lip, and back to the foot of the cut, which hangs unevenly, with a tuft here and there.
    const edge = row(0, top), m = 3 * cols, at = (d, y) => Array.from({ length: m + 1 }, (_, i) => ({ p: P(i / m, d, y(i / m)), f, c: CUT })), foot = (u) => under(0) - 0.04 - 0.1 * free(u) * noise((u * len) / 0.45 + 53 * k, 2, seed);
    const lip = Array.from({ length: cols + 1 }, (_, i) => ({ p: P(i / cols, -0.035, lerp(top(0), under(0) - 0.05, 0.36)), f, c: CUT })), low = at(0, foot);
    for (let i = 0; i < cols; i++) {
      quad(out.cut, edge[i], edge[i + 1], lip[i + 1], lip[i], [ox, 0.5, oz]); // steep, so its sun is traced: the roof's shadow texture ends at its edge
      const L = low.slice(3 * i, 3 * i + 4), want = [ox, 0, oz], tri = (A, B, C) => quad(out.cut, A, B, C, C, want);
      tri(lip[i], L[1], L[0]); tri(lip[i], lip[i + 1], L[1]); tri(lip[i + 1], L[2], L[1]); tri(lip[i + 1], L[3], L[2]);
      const w = noise(i * 3.7, k + 5, seed), q = L[w > 0.5 ? 2 : 1], z = [0, 1, 2].map((v) => q.p[v] + (v === 1 ? -0.05 - 0.08 * w : 0)), side = (v) => ({ ...q, p: [q.p[0] + ex * v, q.p[1] + 0.03, q.p[2] + ez * v] });
      if (grain < 1.3) tri(side(-0.035), side(0.035), { ...q, p: z });
    }
    const n = Math.max(1, Math.round(len / 4)), V = (u, d) => { const p = P(u, d, under(d)); p[1] -= sag(p[0]) * (d / b); return { p, f, c: 0 }; };
    if (below) for (let i = 0; i < n; i++) quad(out.cut, V(i / n, 0), V((i + 1) / n, 0), V((i + 1) / n, b), V(i / n, b), [-ox * sin, -Math.cos(pitch), -oz * sin]);
  }
  // The caps: straw folded over each line, lying on the slope to either side, its edge sunk into it.
  // (It runs out flat: a steep edge turns from the sun where the slope is only just lit, and draws a dotted dark line along the ridge.)
  const face = Math.atan((top(b) - top(0)) / b), sin = Math.sin(face), cos = Math.cos(face);
  const cap = (A, B, sides) => {
    const e = [0, 1, 2].map((q) => B[q] - A[q]), l = Math.hypot(...e), n = Math.max(1, Math.round(l / (1.1 * grain ** 1.4)));
    for (const [ox, oz] of sides) {
      const N = [ox * sin, cos, oz * sin], f = [ox * Math.sin(pitch), oz * Math.sin(pitch)];
      let D = [N[1] * e[2] - N[2] * e[1], N[2] * e[0] - N[0] * e[2], N[0] * e[1] - N[1] * e[0]].map((v) => v / l); if (D[0] * ox + D[2] * oz < 0) D = D.map((v) => -v);
      const ring = (q) => { const w = 0.05 * (noise(q * 0.9, l, seed + 5) - 0.5); return [[0, 0.04 + w], [0.1, 0.045 + w], [0.56 + 2 * w, -0.05]].map(([d, h]) => ({ p: [0, 1, 2].map((v) => lerp(A[v], B[v], q / n) + D[v] * d + (d ? N[v] : +(v === 1)) * h - (v === 1 ? sag(lerp(A[0], B[0], q / n)) : 0)), f, c: 0.5 })); };
      let r0 = ring(0); for (let q = 1; q <= n; q++) { const r1 = ring(q); for (let v = 0; v < 2; v++) quad(out.cap, r0[v], r0[v + 1], r1[v + 1], r1[v], N); r0 = r1; }
    }
  };
  const R = [[cx - run, top(b), cz], [cx + run, top(b), cz]]; if (run > 0.1) cap(...R, [[0, 1], [0, -1]]);
  for (const [r, sx, sz] of [[R[0], -1, -1], [R[1], 1, -1], [R[1], 1, 1], [R[0], -1, 1]]) cap([cx + sx * (a - 0.05), top(0.05), cz + sz * (b - 0.05)], r, [[sx, 0], [0, sz]]);
  // The caps wear first and are laid anew more often than the slopes: on two old roofs of three they are of newer straw.
  const CAP = wear > 0.35 && noise(5.5, 2.5, seed + 3) > 0.42 ? [1.24, 1.15, 1.02] : [0.88, 0.88, 0.9];
  return Object.entries(out).map(([name, v]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(v.flatMap((q) => q.p)), 3)); g.setAttribute('slope', new THREE.BufferAttribute(Float32Array.from(v.flatMap((q) => [q.f[0], q.f[1], wear, q.c])), 4)); g.setAttribute('tint', new THREE.BufferAttribute(Float32Array.from({ length: v.length * 3 }, (_, i) => (name === 'cut' ? 0.9 : name === 'cap' ? CAP[i % 3] : 1)), 3)); g.userData = { smooth: name !== 'cut' }; return g; });
}
