// Stones carved from the living rock whose form is known in outline: the
// condor on the floor of its temple, the two round mortars, the Sacred Rock. Their places
// and measures are data (data/sites/machu-picchu/monuments/*.json, `carve`);
// the forms between them follow photographs.

import * as THREE from 'three';
import { jointed, rockMesh, smax, weathered } from '../rock.mjs';

/** Signed distance in plan to a ring of points, negative inside. */
function toRing(ring, x, z) {
  let d = Infinity, inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[j], [bx, bz] = ring[i], ux = bx - ax, uz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz)));
    d = Math.min(d, Math.hypot(x - ax - t * ux, z - az - t * uz));
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
  }
  return inside ? -d : d;
}

/**
 * The condor: `ring` its body in plan, `top` [y at the head, y at the tail];
 * `head` { at, r, point: [x, z] (the beak's tip) }, an almond standing in a
 * groove; `ruff` { r: [inner, outer], half (degrees to either side of the
 * beak), top }, in two halves that meet before the beak.
 */
function condor({ floor, ring, top, head, ruff }) {
  const [hx, hz] = head.at, L = Math.hypot(head.point[0] - hx, head.point[1] - hz), e = [(head.point[0] - hx) / L, (head.point[1] - hz) / L];
  const grain = weathered(0.006, 5), tail = Math.max(...ring.map(([x, z]) => (hx - x) * e[0] + (hz - z) * e[1]));
  // The almond: round behind, its sides straight to the beak.
  const sin = head.r / L, cos = Math.sqrt(1 - sin * sin);
  const almond = (s, o) => { const a = Math.abs(o); return s * cos > a * sin ? s * sin + a * cos - head.r : Math.hypot(s, a) - head.r; };
  const field = (x, y, z) => {
    const s = (x - hx) * e[0] + (z - hz) * e[1], o = -(x - hx) * e[1] + (z - hz) * e[0], rho = Math.hypot(s, o);
    const t = Math.max(0, Math.min(1, -s / tail)), a = almond(s, o);
    // The body's back falls a little to its edges and has the head's groove cut into it.
    const side = toRing(ring, x, z), back = top[0] + (top[1] - top[0]) * Math.min(1, t * 1.8) - 0.05 * Math.max(0, 1 + side / 0.35) ** 2 - 0.055 * Math.max(0, 1 - Math.abs(a - 0.02) / 0.05);
    const body = smax(side + 0.35 * (y - floor) - 0.05, y - back, 0.07);
    const crown = smax(a + 0.2 * (y - floor), y - top[0] - 0.02 + 1.2 * rho * rho, 0.05);
    const [r0, r1] = ruff.r, turn = Math.abs(Math.atan2(o, s)) - (ruff.half * Math.PI) / 180;
    const band = Math.max(Math.abs(rho - (r0 + r1) / 2) - (r1 - r0) / 2 + 0.25 * (y - floor), turn * rho);
    const collar = smax(band, y - ruff.top + (s > 0 ? 0.03 * Math.max(0, 1 - Math.abs(o) / 0.035) : 0), 0.08);
    return Math.min(body, crown, collar) + grain(x, y, z);
  };
  const xs = [...ring.map((p) => p[0]), hx - ruff.r[1], hx + ruff.r[1]], zs = [...ring.map((p) => p[1]), hz - ruff.r[1], hz + ruff.r[1]], m = 0.2;
  return rockMesh({ box: { x0: Math.min(...xs) - m, x1: Math.max(...xs) + m, z0: Math.min(...zs) - m, z1: Math.max(...zs) + m, y0: floor - 0.12, y1: Math.max(...top, ruff.top) + 0.15 }, cell: 0.04, field });
}

/** A round mortar: a ring standing out of the floor's rock, its bowl shallow. */
function mortar({ at: [x, z], floor, r: [inner, outer], height, bowl }) {
  const w = outer - inner, bed = outer + 0.32; // the swell of rock it is cut from
  const line = [[bed, -0.03], [outer + 0.12, 0.025], [outer + 0.03, 0.04], [outer, height * 0.55], [outer - 0.012, height - 0.02], [outer - 0.3 * w, height], [inner + 0.3 * w, height], [inner + 0.01, height - 0.02], [inner - 0.02, height - bowl * 0.6], [inner * 0.6, height - bowl * 0.95], [0, height - bowl]];
  const N = 40, pos = [], idx = [], grain = weathered(0.007, 9);
  line.forEach(([q, y]) => { for (let i = 0; i < N; i++) { const a = (i / N) * 2 * Math.PI, k = q > outer + 0.05 ? 1 + 0.16 * Math.sin(2 * a + x) + 0.1 * Math.sin(3 * a + z) : 1, px = x + q * k * Math.cos(a), pz = z + q * k * Math.sin(a); pos.push(px, floor + y + grain(px, y, pz), pz); } });
  for (let j = 0; j + 1 < line.length; j++) for (let i = 0; i < N; i++) {
    const a = j * N + i, b = j * N + ((i + 1) % N), c = b + N, d = a + N;
    idx.push(a, d, b); if (j + 2 < line.length) idx.push(b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * A slab standing on edge: `line` its foot in plan, `front` metres from it to
 * the flat face on the line's right, `back` [at the crest, at the foot] to the
 * rough one behind; `crest` [metres along the line, height] points.
 */
function slab({ line: [a, b], foot, front, back, crest }) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), e = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], top = Math.max(...crest.map((q) => q[1]));
  const grain = weathered(0.07, 3), flakes = jointed({ dir: Math.atan2(e[1], e[0]), size: [2.6, 1.6, 1.7], tilt: [0.2, 0.1], step: 0.22, open: [0.05, 0.25], arris: 0.2, seed: 31 });
  const head = (s) => { const i = Math.max(0, Math.min(crest.length - 2, crest.findIndex((q) => q[0] > s) - 1 + (s >= crest.at(-1)[0] ? crest.length : 0))), [p, q] = [crest[i], crest[i + 1]]; return p[1] + ((q[1] - p[1]) * (s - p[0])) / (q[0] - p[0]); };
  const field = (x, y, z) => {
    const s = (x - a[0]) * e[0] + (z - a[1]) * e[1], o = (z - a[1]) * e[0] - (x - a[0]) * e[1], t = (top - y) / (top - foot); // o: metres to the line's right, seen from above with north up
    const face = o - front - 0.12 * t, rear = -o - back[0] - (back[1] - back[0]) * t + flakes(x, y, z), over = (y - head(s)) * 0.8;
    return smax(smax(face, rear, 0.2), over, 0.28) + grain(x, y, z);
  };
  const m = 0.6, w = Math.max(front + 0.12, back[1]) + m, xs = [a[0], b[0]], zs = [a[1], b[1]];
  return rockMesh({ box: { x0: Math.min(...xs) - w, x1: Math.max(...xs) + w, z0: Math.min(...zs) - w, z1: Math.max(...zs) + w, y0: foot, y1: top + 0.4 }, cell: 0.13, field });
}

/** The geometries of a monument's `carve`. */
export const carved = (c) => [...(c.condor ? [condor(c.condor)] : []), ...(c.mortars ?? []).map(mortar), ...(c.slab ? [slab(c.slab)] : [])];
