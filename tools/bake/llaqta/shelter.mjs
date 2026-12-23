// A shelter of poles and thatch, half a cone, open on one side: the huts of
// the stone-cutters and of the watch in the fields.
import { log } from './fixtures.mjs';
import { heap, strands } from './strands.mjs';
import * as THREE from 'three';

/**
 * @param o.at the middle of its open side; `open` the way it looks (radians, x towards z); `size` [radius, height]
 * @returns {{ poles: [{ bark, ends }], thatch, tufts, floor }}
 */
export function shelter({ at: [x0, z0], open, size: [R, H], groundAt, rand }) {
  // t: round the back, 0 at one end of the open side to 1 at the other; s: up the slope from the foot to the crown.
  const ground = Math.min(...[-0.8, 0, 0.8].map((k) => groundAt(x0 - Math.sin(open) * R * k, z0 + Math.cos(open) * R * k)));
  const at = (t, s, out = 0) => {
    const a = open + Math.PI / 2 + Math.PI * t, r = (R + out) * (1 - s * 0.94) * (1 + 0.1 * Math.sin(Math.PI * Math.min(1, s * 1.1))), x = x0 + Math.cos(a) * r, z = z0 + Math.sin(a) * r;
    return [x, (1 - s) * groundAt(x, z) + s * ground + H * Math.max(0, s) ** 0.92 + out * 0.6, z];
  };
  const poles = [], n = 8;
  for (let i = 0; i <= n; i++) {
    const t = Math.min(0.985, Math.max(0.015, i / n + (rand() - 0.5) * 0.04)), a = at(t, -0.02, -0.07), b = at(t, 1, -0.05), over = 0.12 + 0.2 * rand();
    poles.push(log([a[0], a[1] - 0.15, a[2]], [b[0] + (b[0] - a[0]) * over * 0.3, b[1] + over, b[2] + (b[2] - a[2]) * over * 0.3], [0.036, 0.022], { seed: 100 * rand(), bend: 0.03 }));
  }
  for (const s of [0.28, 0.58]) for (let i = 0; i < 5; i++) poles.push(log(at(i / 5, s, -0.045), at((i + 1) / 5, s + 0.02 * (rand() - 0.5), -0.045), [0.017, 0.013], { seed: 100 * rand(), bend: 0.02 }));
  // The thatch in courses, each hanging over the one below, inside and outside.
  const NT = 36, C = 6, pos = [], idx = [], push = (p) => pos.push(...p) / 3 - 1;
  const rag = Array.from({ length: C }, () => Array.from({ length: NT + 1 }, () => rand()));
  const lay = (a, b, flip) => { for (let i = 0; i < NT; i++) { const q = [a[i], a[i + 1], b[i + 1], b[i]]; if (flip) q.reverse(); idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); } };
  for (let c = 0; c < C; c++) {
    const s0 = c / C, s1 = (c + 1.25) / C, row = (f) => Array.from({ length: NT + 1 }, (_, i) => push(f(i / NT, rag[c][i])));
    const foot = (t, h) => at(t, Math.max(0.012, s0 - 0.05 + 0.05 * h), 0.13 + 0.035 * h), head = (t, h) => at(t, Math.min(1, s1), 0.03 + 0.02 * h), under = (t, h) => at(t, Math.max(0.012, s0 - 0.02 + 0.03 * h), 0.02);
    lay(row(foot), row(head), true); lay(row(under), row(foot), true);
  }
  lay(Array.from({ length: NT + 1 }, (_, i) => push(at(i / NT, 0.012, 0))), Array.from({ length: NT + 1 }, (_, i) => push(at(i / NT, 1, 0))), false);
  const thatch = new THREE.BufferGeometry();
  thatch.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); thatch.setIndex(idx); thatch.computeVertexNormals();
  // Loose stems over the courses' feet and the open side's edges.
  const st = strands();
  for (let i = 0; i < 420; i++) {
    const c = Math.floor(rand() * C), edge = rand() < 0.3, t = edge ? (rand() < 0.5 ? 0 : 1) : rand(), s = edge ? rand() : (c + 0.35 * rand()) / C, l = 0.12 + 0.1 * rand();
    const a = at(t, Math.min(1, s + l), 0.1), b = at(t, Math.max(0.01, s), 0.15 + 0.03 * rand()), d = at(t, Math.max(0, s - 0.07 - 0.05 * rand()), 0.17 + 0.05 * rand()), g = open + Math.PI / 2 + Math.PI * t, k = (rand() - 0.5) * 0.08;
    const off = (p, m) => [p[0] - Math.sin(g) * k * m, p[1], p[2] + Math.cos(g) * k * m];
    st.leaf([a, off(b, 0.6), off(d, 1.4)], [0.012, 0.016, 0.004], [-Math.sin(g), 0, Math.cos(g)], [Math.cos(g) * 0.7, 0.7, Math.sin(g) * 0.7]);
  }
  // Straw to lie on.
  const c = Math.cos(open), s = Math.sin(open), floor = heap({ at: [x0 - c * R * 0.45, z0 - s * R * 0.45], a: R * 0.5, b: R * 0.75, dir: open, step: 0.12, groundAt, h: (u, v) => 0.14 * (1 - (u / (R * 0.46)) ** 2 - (v / (R * 0.7)) ** 2) + 0.05 * (rand() - 0.5) });
  return { poles, thatch, tufts: st.geometry(), floor };
}
