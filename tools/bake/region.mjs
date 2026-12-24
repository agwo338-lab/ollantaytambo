// Helpers shared by a region's corridor (./corridor.mjs) and the ground
// round a member site that its bake shades itself with
// (./parts/surroundings.mjs).
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { joinedRegions, regionBox, siteFrame, SITES, tileHalf } from '../../src/shared/config.js';

export function readHeights(dir) {
  const meta = JSON.parse(readFileSync(`${dir}/terrain/heightmap.json`, 'utf8'));
  const buf = readFileSync(`${dir}/terrain/heightmap.f32`);
  return { meta, heights: new Float32Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length)) };
}

/**
 * The regions drawn as one land with `region` that lie beside it: they share
 * the grid's vertices along a line of x (an east edge on a west edge).
 * [{ region, meta, heights, x (the line), east (whether it lies to the east),
 * z0, z1 (the stretch shared) }]
 */
export function beside(region) {
  const a = regionBox(region);
  return joinedRegions(region).filter((r) => r !== region).flatMap((r) => {
    const b = regionBox(r), east = b.x0 === a.x1, z0 = Math.max(a.z0, b.z0), z1 = Math.min(a.z1, b.z1);
    if ((!east && b.x1 !== a.x0) || z1 <= z0) return [];
    return [{ region: r, ...readHeights(`data/regions/${r.id}`), x: east ? a.x1 : a.x0, east, z0, z1 }];
  });
}

/**
 * The normals along the line shared with a region beside: from the triangles
 * on both sides of it, the same whichever region asks. `own`: { meta, heights }.
 * Returns the normal at each shared vertex, from z0 on: [[x, y, z], ...].
 */
export function seamNormals(own, other) {
  const s = own.meta.spacing, rows = Math.round((other.z1 - other.z0) / s) + 1;
  const at = ({ meta: m, heights: h }, dx, k) => h[Math.round((other.z0 - m.originZ) / s + k) * m.width + Math.round((other.x + dx * s - m.originX) / s)];
  const [west, east] = other.east ? [own, other] : [other, own];
  const pos = new Float32Array(rows * 9), index = [];
  for (let k = 0; k < rows; k++) [[west, -1], [own, 0], [east, 1]].forEach(([g, dx], c) => pos.set([dx * s, at(g, dx, k), k * s], (k * 3 + c) * 3));
  for (let k = 0; k < rows - 1; k++) for (let c = 0; c < 2; c++) { const i = k * 3 + c; index.push(i, i + 3, i + 1, i + 1, i + 3, i + 4); }
  const strip = new THREE.BufferGeometry();
  strip.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  strip.setIndex(index);
  strip.computeVertexNormals();
  const n = strip.attributes.normal.array;
  return Array.from({ length: rows }, (_, k) => [...n.subarray((k * 3 + 1) * 3, (k * 3 + 2) * 3)]);
}

/**
 * A member's tile edge in the region's frame: its terrain grid's border
 * vertices, once round, counter-clockwise seen from above (x east, z
 * south), with the member's own heights (loop), and the same in the site's
 * own frame (local). Each point carries the normal the site's terrain grid
 * has there (n: from its own triangles, as tools/bake/parts/terrain.mjs
 * computes them), so the seam is shaded alike from both sides.
 * `cut` { n, lift(x, z) in the region's frame }: what the member's ground does
 * beyond its grid (a river's channel); a side of a cell it changes is cut in n.
 */
export function memberEdge(id, region, cut = null) {
  const site = SITES[id];
  const { meta, heights } = readHeights(`data/sites/${id}`);
  const n = meta.size, f = siteFrame(id, region);
  if (Math.abs(meta.originX + tileHalf(site)) > 1e-6) throw new Error(`${id}: heightmap does not match its tile`);
  const grid = new THREE.BufferGeometry();
  const gp = new Float32Array(n * n * 3);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) gp.set([meta.originX + c * meta.spacing, heights[r * n + c], meta.originZ + r * meta.spacing], (r * n + c) * 3);
  const gi = [];
  for (let r = 0; r < n - 1; r++) for (let c = 0; c < n - 1; c++) { const i = r * n + c; gi.push(i, i + n, i + 1, i + 1, i + n, i + n + 1); }
  grid.setAttribute('position', new THREE.BufferAttribute(gp, 3));
  grid.setIndex(gi);
  grid.computeVertexNormals();
  const gn = grid.attributes.normal.array;
  const local = (c, r) => { const i = r * n + c; return { x: meta.originX + c * meta.spacing, z: meta.originZ + r * meta.spacing, y: heights[i], n: [gn[i * 3], gn[i * 3 + 1], gn[i * 3 + 2]] }; };
  const at = (c, r) => { const p = local(c, r); return { x: f.x + f.scaleX * p.x, z: f.z + p.z, y: p.y, n: p.n }; };
  const loop = [], own = [];
  // North edge west to east is clockwise seen from above with z south; walk
  // the other way: west edge north to south, south edge west to east, east
  // edge south to north, north edge east to west.
  const walk = [];
  for (let r = 0; r < n - 1; r++) walk.push([0, r]);
  for (let c = 0; c < n - 1; c++) walk.push([c, n - 1]);
  for (let r = n - 1; r > 0; r--) walk.push([n - 1, r]);
  for (let c = n - 1; c > 0; c--) walk.push([c, 0]);
  for (const [c, r] of walk) { loop.push(at(c, r)); own.push(local(c, r)); }
  if (cut) {
    const all = loop.splice(0);
    all.forEach((a, i) => {
      const b = all[(i + 1) % all.length], side = Array.from({ length: cut.n }, (_, k) => {
        const t = k / cut.n, m = (u, v) => u + (v - u) * t, p = { x: m(a.x, b.x), z: m(a.z, b.z), n: a.n.map((v, q) => m(v, b.n[q])) }, l = cut.lift(p.x, p.z);
        return { ...p, y: m(a.y, b.y) + l, l };
      });
      const changed = side.some((p) => p.l !== 0) || cut.lift(b.x, b.z) !== 0;
      for (const { l, ...p } of changed ? side : side.slice(0, 1)) loop.push(p);
    });
  }
  return { id, loop, local: own, frame: f, tile: { x0: at(0, 0).x, x1: at(n - 1, 0).x, z0: at(0, 0).z, z1: at(0, n - 1).z } };
}

/** The border vertices of a rectangle of grid cells, counter-clockwise seen from above from its north-west corner. */
export function border(h, vertex) {
  const out = [];
  for (let r = h.r0; r < h.r1; r++) out.push(vertex(h.c0, r));
  for (let c = h.c0; c < h.c1; c++) out.push(vertex(c, h.r1));
  for (let r = h.r1; r > h.r0; r--) out.push(vertex(h.c1, r));
  for (let c = h.c1; c > h.c0; c--) out.push(vertex(c, h.r0));
  return out;
}

/**
 * Triangulates the band between two closed loops of vertex indices, one
 * inside the other, both counter-clockwise seen from above and starting at
 * their north-west corners: zipped by angle about (cx, cz), triangles facing
 * up. `pos`: flat x, y, z positions; triangles are pushed onto `out`.
 */
export function zip(outer, inner, pos, cx, cz, out) {
  // With z south, angles that grow counter-clockwise seen from above.
  const angle = (v) => Math.atan2(-(pos[v * 3 + 2] - cz), pos[v * 3] - cx);
  const a0 = angle(outer[0]);
  const unwrap = (list) => {
    let prev = -Math.PI;
    return list.map((v) => {
      let a = angle(v) - a0;
      while (a < prev - Math.PI) a += 2 * Math.PI;
      while (a > prev + Math.PI) a -= 2 * Math.PI;
      prev = a;
      return a;
    });
  };
  const ao = unwrap(outer), ai = unwrap(inner);
  const no = outer.length, ni = inner.length;
  let i = 0, j = 0;
  while (i < no || j < ni) {
    const nextO = i < no ? (i + 1 < no ? ao[i + 1] : ao[0] + 2 * Math.PI) : Infinity;
    const nextI = j < ni ? (j + 1 < ni ? ai[j + 1] : ai[0] + 2 * Math.PI) : Infinity;
    if (nextO <= nextI) { out.push(outer[i % no], outer[(i + 1) % no], inner[j % ni]); i++; }
    else { out.push(outer[i % no], inner[(j + 1) % ni], inner[j % ni]); j++; }
  }
}
