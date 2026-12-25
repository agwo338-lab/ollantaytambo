// A region's corridor terrain (REGIONS in src/shared/config.js): the ground
// round and between its member sites' tiles, baked as its own target
// (BAKE_SITE=<region>, baked/<region>/) and drawn by the viewer with the
// members' scenes placed at their offsets in the region's frame.
//
// - The surface: the Copernicus GLO-30 heights on the region's grid
//   (data/regions/<region>/terrain/, tools/fetch-dem.mjs), coloured by land
//   cover on the same grid (data/regions/<region>/landcover/), read by the
//   region's rules (each cell by one member's rules, by where it lies;
//   src/shared/params/regions/<region>.js). No plants.
// - Holes: the grid cells that overlap a member's tile are left out. A ring
//   of triangles joins the grid's hole edge to the tile's own edge vertices,
//   with the member's heights there (data/sites/<id>/terrain/), so the two
//   meshes share their seam; a skirt hangs 20 m below the seam, taking the
//   ring's light, so that quantization (the two bakes round to different
//   grids) or a member's own height edits leave no gap to the sky.
// - The hole cells themselves are traced as occluders only, so the corridor
//   next to a tile is shaded and sky-lit as if the tile's ground were there.
//   The members are not relit: their tiles keep the light of their own bakes.
// - Stops of the Inca Trail that lie here (./stops.mjs; the plans whose frame
//   is the region): the cells their ground reaches are drawn finer, as a part
//   of their own that meets the grid along whole cells, and what stands on
//   them is the group `town`, streamed by the distance from it.
// - Regions beside each other in one frame (joinedRegions) meet along a line
//   of shared vertices: the same heights and normals on both, the colours read
//   against the same medians, and each traced against the other's ground.
// - The rivers (./river.mjs): their channel cut into cells drawn finer, their
//   water, shores and boulders with the roads.

import * as THREE from 'three';
import { frameToLonLat, lonLatToFrame, regionBox, REGIONS, SITE, SITE_DATA, siteFrame, SITES } from '../../src/shared/config.js';
import { HeightField } from '../../src/shared/heightfield.js';
import { COVER_RULES, ROADS, TOWN, values } from '../../src/shared/params/index.js';
import { groundImages } from './groundImages.mjs';
import { drape, gridLocator, STRIP_LOD } from './drape.mjs';
import { benchRoads } from './parts/inca-roads.mjs';
import { stopParts } from './parts/stops.mjs';
import { villageParts, villagePaths } from './parts/villages.mjs';
import { loadVillages, toLine } from './village/plan.mjs';
import { groundCover } from './parts/terrain.mjs';
import { lakeParts } from './lakes.mjs';
import { ALBEDO, COVER, coverage, fbm, loadLandcover, RULES, tentFilter } from './landcover.mjs';
import { beside, border, memberEdge, readHeights, seamNormals, zip } from './region.mjs';
import { refinement } from './refine.mjs';
import { gravelled, meshed, river, riverParts } from './river.mjs';
import { loadStops, stopEnds, stopGround, stopWays } from './stops.mjs';

const EARTH = values(TOWN).albedo.earth;
const SKIRT = 20; // m below the seam
const FINE = 20; // parts of a cell's side where a stop's ground is drawn (2.25 m)
const RIVER = [5, 10]; // … where a great river's channel is (9 m), a side river's (4.5 m)
const EDGE = 4; // … of a member's own cells there, 30 m wide (./parts/terrain.mjs)
const BESIDE = 8000; // m: how far the ground of a region beside this one is traced against (as ./parts/surroundings.mjs)
/**
 * Which site's rules read a cell of a region's land cover: between two sites'
 * a transition along a line of longitude or latitude (`transition`), in patches.
 */
const SETS = { urubamba: ['lon', 'ollantaytambo', 'machu-picchu'], chinchero: ['lat', 'ollantaytambo', 'cusco'] };
function rulesOf(region) {
  const [axis, first, second] = SETS[region.id], A = values(COVER_RULES[first]), B = values(COVER_RULES[second]), [from, to] = values(COVER_RULES[region.id]).transition;
  return (x, z) => {
    const t = Math.min(1, Math.max(0, (frameToLonLat(region.origin, x, z)[axis] - from) / (to - from)));
    return t + 0.3 * fbm(x, z, { minWave: 200, maxWave: 3000, seed: 41 }) > 0.5 ? B : A;
  };
}

/** { parts, spawn }: the corridor, its skirts and the occluders in its holes. */
export function siteParts({ LOD = {}, only = null } = {}) {
  const { meta, heights } = readHeights(SITE_DATA);
  const nx = meta.width, nz = meta.height, s = meta.spacing, X0 = meta.originX, Z0 = meta.originZ;
  const box = regionBox(SITE);
  if (X0 !== box.x0 || Z0 !== box.z0 || X0 + (nx - 1) * s !== box.x1) throw new Error(`${SITE.id}: heightmap does not match the region's box; run fetch-dem`);
  const hf = new HeightField(heights, meta);
  // The ground with the rivers' channel in it, then the stops' on it.
  const rivers = river((x, z) => hf.heightAt(x, z), box), cut = (x, z) => hf.heightAt(x, z) + rivers.lift(x, z);
  const stops = loadStops(), beds = stops.map((q) => stopGround(q, cut));
  /** A stop's ground stops at a channel's edge. */
  const stopLift = (x, z) => { let y = 0; for (const b of beds) y += b.lift(x, z); return y ? y * Math.min(1, Math.max(0, rivers.clear(x, z) / 2)) : 0; }, lift = (x, z) => rivers.lift(x, z) + stopLift(x, z), groundAt = (x, z) => hf.heightAt(x, z) + lift(x, z);
  if (only === 'ground') return { nat: groundAt };
  const vid = (c, r) => r * nx + c;

  // Normals of the whole grid, holes included, so the rim matches what the
  // members' tiles would have had.
  const full = new THREE.BufferGeometry();
  const gridPos = new Float32Array(nx * nz * 3);
  for (let r = 0; r < nz; r++) for (let c = 0; c < nx; c++) gridPos.set([X0 + c * s, heights[vid(c, r)], Z0 + r * s], vid(c, r) * 3);
  full.setAttribute('position', new THREE.BufferAttribute(gridPos, 3));
  const allCells = [];
  for (let r = 0; r < nz - 1; r++) for (let c = 0; c < nx - 1; c++) { const i = vid(c, r); allCells.push(i, i + nx, i + 1, i + 1, i + nx, i + nx + 1); }
  full.setIndex(allCells);
  full.computeVertexNormals();
  const gridNor = full.attributes.normal.array, sides = beside(SITE);
  for (const q of sides) seamNormals({ meta, heights }, q).forEach((n, k) => gridNor.set(n, vid(q.east ? nx - 1 : 0, Math.round((q.z0 - Z0) / s) + k) * 3));
  const normalAt = (x, z) => {
    const { col, row, u, v } = hf.cell(x, z);
    const N = (c, r) => [0, 1, 2].map((k) => gridNor[vid(c, r) * 3 + k]);
    let o;
    if (u + v <= 1) { const a = N(col, row), b = N(col + 1, row), d = N(col, row + 1); o = a.map((_, k) => a[k] + u * (b[k] - a[k]) + v * (d[k] - a[k])); }
    else { const a = N(col + 1, row + 1), b = N(col, row + 1), d = N(col + 1, row); o = a.map((_, k) => a[k] + (1 - u) * (b[k] - a[k]) + (1 - v) * (d[k] - a[k])); }
    const l = Math.hypot(...o);
    return o.map((q) => q / l);
  };

  // --- Albedo: land cover read by each cell's rules, with the members'
  // sub-grid variation and river channels (as tools/bake/parts/terrain.mjs).
  const rulesAt = rulesOf(SITE);
  // The class medians the imagery is read against: its own, or those of the region whose colours it goes on from.
  const from0 = SITE.beside ? REGIONS[SITE.beside] : null, medians = from0 ? (() => {
    const { meta: m, heights: h } = readHeights(`data/regions/${from0.id}`), own = new HeightField(h, m);
    return loadLandcover(own, () => false, rulesOf(from0), { dir: `data/regions/${from0.id}`, toScene: (lon, lat) => lonLatToFrame(from0.origin, lon, lat), rules: values(COVER_RULES[from0.id]) }, river((x, z) => own.heightAt(x, z), regionBox(from0))).medians;
  })() : null;
  const works = (RULES.modern ?? []).map((ring) => ring.map(([lon, lat]) => lonLatToFrame(SITE.origin, lon, lat)));
  const modern = works.length ? (x, z) => works.some((ring) => { let y = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if ((a.z > z) !== (b.z > z) && x < a.x + ((z - a.z) * (b.x - a.x)) / (b.z - a.z)) y = !y; } return y; }) : null;
  const lc = loadLandcover(hf, () => false, rulesAt, null, rivers, { medians, modern });
  if (lc.n !== nx || lc.rows !== nz || lc.meta.originX !== X0) throw new Error(`${SITE.id}: land cover grid does not match the terrain's; run fetch-landcover`);
  const sample = (raster, x, z) => {
    const fx = Math.min(nx - 1.001, Math.max(0, (x - X0) / s)), fz = Math.min(nz - 1.001, Math.max(0, (z - Z0) / s));
    const c0 = Math.floor(fx), r0 = Math.floor(fz), tx = fx - c0, tz = fz - r0;
    return [0, 1, 2].map((k) => {
      const at = (r, c) => raster[(r * nx + c) * 3 + k];
      return (at(r0, c0) * (1 - tx) + at(r0, c0 + 1) * tx) * (1 - tz) + (at(r0 + 1, c0) * (1 - tx) + at(r0 + 1, c0 + 1) * tx) * tz;
    });
  };
  // The members' ground colour at their tiles' edges, for the blend, and what the river does to their ground there.
  const memberLift = (id) => {
    const { meta: m, heights: h } = readHeights(`data/sites/${id}`), f = siteFrame(id, SITE), own = new HeightField(h, m);
    return river((x, z) => own.heightAt((x - f.x) / f.scaleX, z - f.z), box).lift;
  };
  const edges = SITE.members.map((id) => memberEdge(id, SITE, { n: EDGE, lift: memberLift(id) }));
  const members = edges.map(({ id, tile, frame: f }) => {
    const { meta: m, heights: h } = readHeights(`data/sites/${id}`);
    const own = loadLandcover(new HeightField(h, m), () => false, null,
      { dir: `data/sites/${id}`, toScene: (lon, lat) => lonLatToFrame(SITES[id].origin, lon, lat), rules: values(COVER_RULES[id]) }, { clear: (x, z) => rivers.clear(f.x + f.scaleX * x, f.z + z) });
    // As the member's coarse terrain samples it (tools/bake/parts/terrain.mjs).
    const blurred = tentFilter(own.albedo, own.n, 2);
    const at = (x, z) => {
      const lx = (x - f.x) / f.scaleX, lz = z - f.z, ln = own.n, sp = own.spacing;
      const fx = Math.min(ln - 1.001, Math.max(0, (lx - own.meta.originX) / sp)), fz = Math.min(ln - 1.001, Math.max(0, (lz - own.meta.originZ) / sp));
      const c0 = Math.floor(fx), r0 = Math.floor(fz), tx = fx - c0, tz = fz - r0;
      return [0, 1, 2].map((k) => {
        const v = (r, c) => blurred[(r * ln + c) * 3 + k];
        return (v(r0, c0) * (1 - tx) + v(r0, c0 + 1) * tx) * (1 - tz) + (v(r0 + 1, c0) * (1 - tx) + v(r0 + 1, c0 + 1) * tx) * tz;
      });
    };
    return { tile, at };
  });
  // Within seamBlend of a member's tile the corridor's colour fades into the
  // member's own (its land cover by its rules on its 10 m grid, as its
  // terrain draws it), so that the two meet without a step.
  const classAt = (x, z) => lc.cls[Math.min(nz - 1, Math.max(0, Math.round((z - Z0) / s))) * nx + Math.min(nx - 1, Math.max(0, Math.round((x - X0) / s)))];
  const albedoAt = (x, z) => {
    let a = sample(lc.albedo, x, z);
    for (const m of members) {
      const d = Math.hypot(Math.max(0, m.tile.x0 - x, x - m.tile.x1), Math.max(0, m.tile.z0 - z, z - m.tile.z1));
      if (d >= RULES.seamBlend) continue;
      const t = d / RULES.seamBlend, w = 1 - t * t * (3 - 2 * t), b = m.at(x, z);
      a = a.map((v, k) => v + (b[k] - v) * w);
    }
    const cls = classAt(x, z);
    const amp = cls === COVER.FIELD ? 0.22 : cls === COVER.WATER ? 0.05 : 0.15;
    const lum = Math.exp(amp * fbm(x, z, { minWave: 3, maxWave: 400, scale: s, seed: 11 }));
    const hue = 0.05 * fbm(x, z, { minWave: 25, maxWave: 800, scale: s, seed: 23 });
    a[0] *= lum * (1 + hue); a[1] *= lum; a[2] *= lum * (1 - hue);
    const riv = lc.ways.nearest(x, z, true);
    const w = coverage(riv.dist, riv.width, s);
    if (rivers.clear(x, z) === Infinity) for (let k = 0; k < 3; k++) a[k] += (ALBEDO.water[k] - a[k]) * w;
    return a;
  };

  // --- Holes: grid cells overlapping a member's tile.
  // At least half a metre of ring everywhere (a cell more where a tile's
  // edge falls on a grid line).
  const holes = edges.map(({ tile }) => ({
    c0: Math.floor((tile.x0 - 0.5 - X0) / s), c1: Math.ceil((tile.x1 + 0.5 - X0) / s),
    r0: Math.floor((tile.z0 - 0.5 - Z0) / s), r1: Math.ceil((tile.z1 + 0.5 - Z0) / s),
  }));
  for (const h of holes) {
    // Keep a margin of a cell so the ring has room everywhere.
    if (h.c0 < 1 || h.r0 < 1 || h.c1 > nx - 2 || h.r1 > nz - 2) throw new Error(`${SITE.id}: a member's tile reaches the corridor's edge`);
  }
  const inHole = (c, r) => holes.findIndex((h) => c >= h.c0 && c < h.c1 && r >= h.r0 && r < h.r1);

  // How finely each cell is drawn: where a stop's ground reaches it, where a river's does.
  const fine = new Uint8Array(nx * nz).fill(1), stopCell = new Uint8Array(nx * nz);
  const reach = (b, n, test, mark) => { for (let r = Math.max(0, Math.floor((b.z0 - Z0) / s)); r <= Math.min(nz - 2, (b.z1 - Z0) / s); r++) for (let c = Math.max(0, Math.floor((b.x0 - X0) / s)); c <= Math.min(nx - 2, (b.x1 - X0) / s); c++) {
    if (fine[vid(c, r)] >= n) continue;
    search: for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) if (test(X0 + (c + i / n) * s, Z0 + (r + j / n) * s)) { fine[vid(c, r)] = n; if (mark) stopCell[vid(c, r)] = 1; break search; }
  } };
  for (const side of [false, true]) for (const b of rivers.boxes.filter((q) => q.side === side)) reach(b, RIVER[side ? 1 : 0], (x, z) => rivers.lift(x, z) !== 0, false);
  for (const b of beds) reach(b.box, FINE, (x, z) => Math.abs(stopLift(x, z)) > 1e-3, true);
  for (const h of holes) for (let r = h.r0; r < h.r1; r++) for (let c = h.c0; c < h.c1; c++) { if (stopCell[vid(c, r)]) throw new Error(`${SITE.id}: a stop's ground reaches a member's tile`); fine[vid(c, r)] = 0; }
  // A village brings its own ground (./parts/villages.mjs), which meets the 45 m mesh's edges.
  const villages = loadVillages();
  for (const g of villages.flatMap((v) => v.ground)) for (let r = Math.round((g.z0 - Z0) / s) - 1; r <= Math.round((g.z1 - Z0) / s); r++) for (let c = Math.round((g.x0 - X0) / s) - 1; c <= Math.round((g.x1 - X0) / s); c++) {
    if (fine[vid(c, r)] !== 1) throw new Error(`${SITE.id}: a village's ground meets a member's tile, a stop or a river`);
    if (X0 + (c + 0.5) * s > g.x0 && X0 + (c + 0.5) * s < g.x1 && Z0 + (r + 0.5) * s > g.z0 && Z0 + (r + 0.5) * s < g.z1) fine[vid(c, r)] = 0;
  }
  const cells = refinement({ nx, nz, sub: FINE, level: (c, r) => fine[vid(c, r)] });

  /** The ground as the cells' triangles draw it. */
  const drawnAt = (x, z) => {
    const c = Math.floor((x - X0) / s), r = Math.floor((z - Z0) / s), n = c >= 0 && r >= 0 && c < nx - 1 && r < nz - 1 ? fine[vid(c, r)] : 0;
    return n ? meshed(groundAt, X0, Z0, s / n)(x, z) : groundAt(x, z);
  };

  // Main part: the grid outside the holes, then the rings' inner vertices.
  const keep = new Int32Array(nx * nz).fill(-1);
  const pos = [], nor = [], alb = [], index = [];
  const addVertex = (x, y, z, n, a) => { pos.push(x, y, z); nor.push(...n); alb.push(...a); return pos.length / 3 - 1; };
  const gridVertex = (c, r) => {
    const i = vid(c, r);
    if (keep[i] < 0) {
      const x = X0 + c * s, z = Z0 + r * s;
      keep[i] = addVertex(x, heights[i], z, [gridNor[i * 3], gridNor[i * 3 + 1], gridNor[i * 3 + 2]], albedoAt(x, z));
    }
    return keep[i];
  };
  for (let r = 0; r < nz - 1; r++) {
    for (let c = 0; c < nx - 1; c++) {
      if (!fine[vid(c, r)] || cells.taken(c, r)) continue;
      const a = gridVertex(c, r), b = gridVertex(c, r + 1), d = gridVertex(c + 1, r), e = gridVertex(c + 1, r + 1);
      index.push(a, b, d, d, b, e);
    }
  }
  const ringVertex = (x, z) => addVertex(x, groundAt(x, z), z, normalAt(x, z), albedoAt(x, z));
  // Rings: the hole's grid border (outer) to the tile's edge (inner).
  const gridTriangles = index.length;
  const seams = [];
  edges.forEach(({ loop, tile }, k) => {
    const h = holes[k];
    // (The grid's vertices round the hole, and between them those of the finer cells beside it.)
    const corners = border(h, (c, r) => [c, r]), outer = corners.flatMap(([c, r], i) => {
      const [c2, r2] = corners[(i + 1) % corners.length], n = fine[c2 === c ? vid(c === h.c0 ? c - 1 : c, Math.min(r, r2)) : vid(Math.min(c, c2), r === h.r1 ? r : r - 1)];
      return [n > 1 ? ringVertex(X0 + c * s, Z0 + r * s) : gridVertex(c, r), ...Array.from({ length: Math.max(0, n - 1) }, (_, k) => ringVertex(X0 + (c + ((c2 - c) * (k + 1)) / n) * s, Z0 + (r + ((r2 - r) * (k + 1)) / n) * s))];
    });
    // The tile's edge vertices, with the normals the member's terrain gives them.
    const inner = loop.map((p) => addVertex(p.x, p.y, p.z, p.n, albedoAt(p.x, p.z)));
    seams.push(inner);
    zip(outer, inner, pos, (tile.x0 + tile.x1) / 2, (tile.z0 + tile.z1) / 2, index);
  });
  // Where a river crosses a ring, the ring's triangles, as long as it is wide, would lie across the channel: they are
  // halved edge by edge (whichever triangle asks, an edge gives the same answer; the ring's own borders stay) and drawn with the channel's cells.
  const crossing = [];
  {
    const at = (v) => [pos[v * 3], pos[v * 3 + 2]], id = (a, b) => (a < b ? `${a},${b}` : `${b},${a}`), uses = new Map(), middle = new Map();
    const lifted = (a, b) => { const [ax, az] = at(a), [bx, bz] = at(b), n = Math.ceil(Math.hypot(bx - ax, bz - az) / 5) + 1; for (let k = 0; k <= n; k++) if (rivers.lift(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n) !== 0) return true; return false; };
    let list = [];
    for (let i = gridTriangles; i < index.length; i += 3) { const t = [index[i], index[i + 1], index[i + 2]]; list.push(t); t.forEach((a, k) => { const e = id(a, t[(k + 1) % 3]); uses.set(e, (uses.get(e) ?? 0) + 1); }); }
    const touched = new Set(list.filter((t) => t.some((a, k) => lifted(a, t[(k + 1) % 3]))));
    index.length = gridTriangles;
    for (const t of list) if (!touched.has(t)) index.push(...t);
    list = [...touched];
    // (An edge shared with a triangle left whole stays whole; so do the borders.)
    const shared = new Map();
    for (const t of list) t.forEach((a, k) => { const e = id(a, t[(k + 1) % 3]); shared.set(e, (shared.get(e) ?? 0) + 1); });
    const whole = new Set([...shared].filter(([, n]) => n < 2).map(([e]) => e));
    const half = (a, b) => {
      const e = id(a, b);
      if (whole.has(e)) return -1;
      if (!middle.has(e)) { const [ax, az] = at(a), [bx, bz] = at(b); middle.set(e, Math.hypot(bx - ax, bz - az) > s / RIVER[0] ? ringVertex((ax + bx) / 2, (az + bz) / 2) : -1); }
      return middle.get(e);
    };
    for (let round = 0, more = true; more && round < 8; round++) {
      more = false;
      list = list.flatMap((t) => {
        const m = t.map((a, k) => half(a, t[(k + 1) % 3])), n = m.filter((v) => v >= 0).length;
        if (!n) return [t];
        more = true;
        if (n === 3) return [[t[0], m[0], m[2]], [m[0], t[1], m[1]], [m[2], m[1], t[2]], [m[0], m[1], m[2]]];
        const k = n === 1 ? m.findIndex((v) => v >= 0) : (m.findIndex((v) => v < 0) + 1) % 3; // turned so that the first edge is halved, and the second if two are
        const [a, b, c] = [t[k], t[(k + 1) % 3], t[(k + 2) % 3]], p = m[k], q = m[(k + 1) % 3];
        return n === 1 ? [[a, p, c], [p, b, c]] : [[p, b, q], [a, p, q], [a, q, c]];
      });
    }
    crossing.push(...list);
  }
  const main = new THREE.BufferGeometry();
  main.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  main.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3));
  main.setIndex(new THREE.BufferAttribute(new Uint32Array(index), 1));
  const mainAlbedo = new Float32Array(alb);

  // The cells about the stops, and those along the rivers.
  const patch = beds.length ? finePatch((c, r) => cells.finest(c, r) === FINE) : null;
  const channel = finePatch((c, r) => cells.finest(c, r) !== FINE, crossing);
  /** The finer cells that `which` holds for, and triangles between corners of the main part: { geometry, albedo, cover }. */
  function finePatch(which, more = []) {
    const id = new Map(), P = [], N = [], A = [], C = [], I = [], step = s / FINE, ground = { heightAt: groundAt };
    // On the grid of the parts; the normal the coarse surface's, tilted by what is done to it.
    const vertex = (i, j) => corner(j * nx * FINE + i, X0 + i * step, Z0 + j * step);
    const corner = (k, x, z, y = groundAt(x, z)) => {
      if (!id.has(k)) {
        const n = normalAt(x, z), e = 1, gx = (lift(x + e, z) - lift(x - e, z)) / (2 * e), gz = (lift(x, z + e) - lift(x, z - e)) / (2 * e);
        const q = [n[0] / n[1] - gx, 1, n[2] / n[1] - gz], l = Math.hypot(...q);
        id.set(k, P.length / 3); P.push(x, y, z); N.push(q[0] / l, 1 / l, q[2] / l); A.push(...gravelled(rivers, albedoAt(x, z), x, z)); C.push(...groundCover(ground, x, z, 1 / l, classAt));
      }
      return id.get(k);
    };
    for (let r = 0; r < nz - 1; r++) for (let c = 0; c < nx - 1; c++) if (cells.taken(c, r) && which(c, r)) cells.cell(c, r, vertex, I);
    for (const t of more) I.push(...t.map((v) => corner(`v${v}`, pos[v * 3], pos[v * 3 + 2], pos[v * 3 + 1])));
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3));
    geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(I), 1));
    return { geometry, albedo: new Float32Array(A), cover: new Float32Array(C) };
  }

  // Skirts: down from each seam, both faces, taking the seam vertex's light.
  const sPos = [], sNor = [], sAlb = [], sIdx = [], from = [];
  for (const seam of seams) {
    const base = sPos.length / 3;
    for (const v of seam) {
      for (const dy of [0, -SKIRT]) {
        sPos.push(pos[v * 3], pos[v * 3 + 1] + dy, pos[v * 3 + 2]);
        sNor.push(nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]);
        sAlb.push(alb[v * 3], alb[v * 3 + 1], alb[v * 3 + 2]);
        from.push(v);
      }
    }
    const m = seam.length;
    for (let q = 0; q < m; q++) {
      const t0 = base + q * 2, b0 = t0 + 1, t1 = base + ((q + 1) % m) * 2, b1 = t1 + 1;
      sIdx.push(t0, b0, t1, t1, b0, b1, t0, t1, b0, t1, b1, b0);
    }
  }
  const skirt = new THREE.BufferGeometry();
  skirt.setAttribute('position', new THREE.BufferAttribute(new Float32Array(sPos), 3));
  skirt.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(sNor), 3));
  skirt.setIndex(new THREE.BufferAttribute(new Uint32Array(sIdx), 1));

  // Occluders: the hole cells, on the corridor's grid.
  const oKeep = new Int32Array(nx * nz).fill(-1), oPos = [], oNor = [], oAlb = [], oIdx = [];
  const oVertex = (c, r) => {
    const i = vid(c, r);
    if (oKeep[i] < 0) {
      oKeep[i] = oPos.length / 3;
      oPos.push(X0 + c * s, heights[i], Z0 + r * s);
      oNor.push(gridNor[i * 3], gridNor[i * 3 + 1], gridNor[i * 3 + 2]);
      oAlb.push(lc.albedo[i * 3], lc.albedo[i * 3 + 1], lc.albedo[i * 3 + 2]);
    }
    return oKeep[i];
  };
  // The cells wholly inside each tile, and a ring from the tile's edge to them.
  edges.forEach(({ loop, tile }) => {
    const h = {
      c0: Math.ceil((tile.x0 + 0.5 - X0) / s), c1: Math.floor((tile.x1 - 0.5 - X0) / s),
      r0: Math.ceil((tile.z0 + 0.5 - Z0) / s), r1: Math.floor((tile.z1 - 0.5 - Z0) / s),
    };
    for (let r = h.r0; r < h.r1; r++) {
      for (let c = h.c0; c < h.c1; c++) {
        const a = oVertex(c, r), b = oVertex(c, r + 1), d = oVertex(c + 1, r), e = oVertex(c + 1, r + 1);
        oIdx.push(a, b, d, d, b, e);
      }
    }
    const edge = loop.map((p) => { oPos.push(p.x, p.y, p.z); oNor.push(...normalAt(p.x, p.z)); oAlb.push(...albedoAt(p.x, p.z)); return oPos.length / 3 - 1; });
    zip(edge, border(h, oVertex), oPos, (tile.x0 + tile.x1) / 2, (tile.z0 + tile.z1) / 2, oIdx);
  });
  // … and the ground of the regions beside this one, from the vertices they share.
  for (const { region, meta: m, heights: h, east } of sides) {
    const b = regionBox(region), at = new Map();
    const c0 = east ? 0 : Math.max(0, m.width - 1 - Math.ceil(BESIDE / s)), c1 = east ? Math.min(m.width - 1, Math.ceil(BESIDE / s)) : m.width - 1;
    const r0 = Math.max(0, Math.round((box.z0 - BESIDE - b.z0) / s)), r1 = Math.min(m.height - 1, Math.round((box.z1 + BESIDE - b.z0) / s));
    const V = (c, r) => {
      const i = r * m.width + c;
      if (!at.has(i)) { at.set(i, oPos.length / 3); oPos.push(b.x0 + c * s, h[i], b.z0 + r * s); oNor.push(0, 1, 0); oAlb.push(...ALBEDO.grass); }
      return at.get(i);
    };
    for (let r = r0; r < r1; r++) for (let c = c0; c < c1; c++) { const a = V(c, r), q = V(c, r + 1), d = V(c + 1, r), e = V(c + 1, r + 1); oIdx.push(a, q, d, d, q, e); }
  }
  const occluder = new THREE.BufferGeometry();
  occluder.setAttribute('position', new THREE.BufferAttribute(new Float32Array(oPos), 3));
  occluder.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(oNor), 3));
  occluder.setIndex(new THREE.BufferAttribute(new Uint32Array(oIdx), 1));

  // --- The Inca roads (features/inca-roads.geojson, tools/road-route.mjs):
  // built on the corridor's triangles (./parts/inca-roads.mjs, benchRoads),
  // with a strip draped on them under the road for the eye far off, lit by
  // them (./drape.mjs).
  const R = values(ROADS);
  let trailPart = null, roadParts = [], bridgeEnds = [], roadLines = [];
  {
    // The rings' triangles, bucketed by grid cell, for points between a hole's border and its tile.
    const ringTris = new Map();
    const ring = [...crossing];
    for (let t = gridTriangles; t < index.length; t += 3) ring.push([index[t], index[t + 1], index[t + 2]]);
    for (const v of ring) {
      const xs = v.map((i) => pos[i * 3]), zs = v.map((i) => pos[i * 3 + 2]);
      for (let c = Math.floor((Math.min(...xs) - X0) / s); c <= Math.floor((Math.max(...xs) - X0) / s); c++) {
        for (let r = Math.floor((Math.min(...zs) - Z0) / s); r <= Math.floor((Math.max(...zs) - Z0) / s); r++) {
          const k = r * nx + c;
          if (!ringTris.has(k)) ringTris.set(k, []);
          ringTris.get(k).push(v);
        }
      }
    }
    const onGrid = gridLocator(hf, (c, r) => (c >= 0 && r >= 0 && c < nx && r < nz ? keep[vid(c, r)] : -1));
    const locate = (x, z) => {
      const { col, row } = hf.cell(x, z);
      if (inHole(col, row) < 0) { const L = onGrid(x, z); return L && cells.taken(col, row) ? { ...L, y: groundAt(x, z) } : L; }
      for (const [a, b, c] of ringTris.get(row * nx + col) ?? []) {
        const ax = pos[a * 3], az = pos[a * 3 + 2], bx = pos[b * 3] - ax, bz = pos[b * 3 + 2] - az, cx = pos[c * 3] - ax, cz = pos[c * 3 + 2] - az;
        const det = bx * cz - bz * cx;
        if (Math.abs(det) < 1e-9) continue;
        const u = ((x - ax) * cz - (z - az) * cx) / det, v = (bx * (z - az) - bz * (x - ax)) / det;
        if (u < -1e-3 || v < -1e-3 || u + v > 1 + 1e-3) continue;
        const w = [1 - u - v, u, v];
        return { ids: [a, b, c], w, y: w[0] * pos[a * 3 + 1] + w[1] * pos[b * 3 + 1] + w[2] * pos[c * 3 + 1] };
      }
      return null;
    };
    const clsAt = (x, z) => lc.cls[Math.min(nz - 1, Math.max(0, Math.round((z - Z0) / s))) * nx + Math.min(nx - 1, Math.max(0, Math.round((x - X0) / s)))];
    const roads = benchRoads({ ground: (x, z) => { const L = locate(x, z); return L?.y ?? groundAt(x, z); }, LOD, name: 'corridor-road', tiles: [...edges.map((e) => e.tile), ...(sides.length ? [box] : [])], gates: stopEnds(stops), ways: stopWays(stops), planOnly: only === 'plan' });
    if (only === 'plan' || only === 'roads') return { roads };
    roadLines = roads.lines.map((l) => l.points.map((p) => [p.x, p.z]));
    roadParts = roads.parts; bridgeEnds = roads.spans.flatMap((f) => f.points);
    const D = drape({
      lines: [...roads.lines.map((l) => ({ points: l.points, hw: R.width.trail / 2, verge: R.verge, entry: { key: l.key }, tread: l.tread })),
        // The paths of the common people between villages, fields and road.
        ...villages.flatMap((v) => (v.paths ?? []).map((w) => ({ points: w.line.map(([x, z]) => ({ x, z })), hw: w.width / 2, verge: 0.6, step: 14, entry: villagePaths(v), tread: EARTH })))],
      grid: { x0: X0, z0: Z0, s, heightAt: (x, z) => hf.heightAt(x, z), locate },
      vertexAlbedo: mainAlbedo, vertexNormal: main.attributes.normal.array,
      canopy: (x, z) => (clsAt(x, z) === COVER.FOREST ? 1 : 0), lift: 0.03, step: 5,
    });
    if (D) {
      console.log(`Inca roads on the corridor: ${roads.lines.length} lines, ${D.geometry.attributes.position.count} vertices`);
      trailPart = { name: 'trail-drape', label: 'Inca Trail', article: 'inca-trail', evidence: 'inferred', geometry: D.geometry, albedo: D.albedo,
        features: { keys: D.features.keys.map((k) => (k.label ? k : k.key)), ids: D.features.ids }, collide: false, footprint: 0, decal: true, across: D.across,
        copyLight: { part: 'corridor', ...D.copyLight }, tile: 4000, step: [0.1, 0.05, 0.1], group: 'terrain', lod: STRIP_LOD };
    }
  }

  // Simplified levels: about half a pixel of error at their distance
  // (tools/bake.mjs, LOD); tiles of 2 km, positions on a 5 cm grid (a tile's
  // relief stays within 16 bits of it).
  const step = [0.05, 0.05, 0.05];
  // The land once more in blocks, held where the tiles are not loaded: every piece of the ground, or the others show a hole where it lies.
  const block = { size: 8000, far: 7000, error: 6, lod: [{ far: 16000, error: 14 }], step: [0.25, 0.1, 0.25], own: true };
  const meshAt = meshed(groundAt, X0, Z0, s), settled = villages.flatMap((v) => villageParts(v, { base: meshAt, normalAt, albedoAt, coverAt: (x, z) => groundCover({ heightAt: groundAt }, x, z, normalAt(x, z)[1], classAt), pitch: () => s, block: { ...block, error: 2 }, roads: (x, z) => Math.min(Infinity, ...roadLines.map((l) => toLine(l, x, z))) - 3.5 }));
  if (only === 'villages') return { parts: settled };
  const parts = [
    { name: 'corridor', label: SITE.name, article: SITE.article, evidence: 'measured', geometry: main, albedo: mainAlbedo,
      collide: 'ground', surface: 'land', footprint: s * 0.4, sky: 0.25, tile: 2000, step, group: 'terrain', block,
      lod: [{ far: 2500, error: 2 }, { far: 7000, error: 6 }, { far: 16000, error: 14 }] },
    { name: 'corridor-skirt', label: SITE.name, article: SITE.article, evidence: 'measured', geometry: skirt, albedo: new Float32Array(sAlb),
      collide: false, surface: 'land', footprint: 0, tile: 8000, step, group: 'terrain', copyLight: { part: 'corridor', index: Uint32Array.from(from) } },
    { name: 'corridor-holes', label: SITE.name, evidence: 'measured', geometry: occluder, albedo: new Float32Array(oAlb),
      collide: false, footprint: 0, occluder: true },
    patch && { name: 'corridor-stops', label: SITE.name, article: SITE.article, evidence: 'measured', ...patch,
      collide: 'ground', surface: 'soil', footprint: 1, bias: 0.2, sky: 0.5, sunTexture: { texel: 0.5, k: 2 }, tile: 250, step, group: 'terrain', block, lod: LOD.ground },
    { name: 'corridor-river', label: SITE.name, article: SITE.article, evidence: 'inferred', ...channel,
      collide: 'ground', surface: 'soil', footprint: 3, bias: 0.2, sky: 0.4, tile: 1000, step, group: 'terrain', block: { ...block, error: 3, lod: [{ far: 16000, error: 8 }] }, lod: LOD.ground },
    ...riverParts(rivers, { groundAt: drawnAt, albedoAt, keepOut: (x, z, r) => bridgeEnds.some((p) => Math.hypot(p.x - x, p.z - z) < 4 + r), mine: (x, z) => x > box.x0 && x < box.x1 && z > box.z0 && z < box.z1 && !edges.some(({ tile: t }) => x > t.x0 && x < t.x1 && z > t.z0 && z < t.z1) })
      .map((p) => ({ tile: 200, group: 'roads', lod: LOD.town, ...p })),
    ...lakeParts({ dir: SITE_DATA, toScene: (lon, lat) => lonLatToFrame(SITE.origin, lon, lat), groundAt: (x, z) => hf.heightAt(x, z) }),
    trailPart, ...roadParts, ...stopParts(stops).map((p) => ({ tile: 60, group: 'town', lod: LOD.town, ...p })),
    ...settled.map((p) => (p.collide === 'ground' ? { ...p, step, lod: LOD.ground } : { tile: 60, group: 'town', lod: p.trees ? LOD.vegetation : LOD.town, ...p })),
  ].filter(Boolean);
  const ground = { ...groundImages({ albedoAt, classAt, grass: (x, z) => rulesAt(x, z).grassShrubs, grid: { x0: X0, z0: Z0, spacing: s, width: nx, height: nz } }), near: true };
  return { parts, spawn: { x: 0, z: 0, yaw: 0 }, ground };
}
