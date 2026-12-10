// The levels of the town's esplanade on its western side, and the retaining
// walls that take the drop to the Patakancha (src/shared/params/town.js,
// esplanade; research/ollantaytambo/2026-12-08-esplanade-levels.md).
//
// The 30 m elevation model is good along the streets but smears the river's
// bank across the western block column, which it tilts by 12–13 % towards
// Pata Calle. Here the column between Chaupi Calle and Pata Calle's west
// kerb becomes a plane falling from Chaupi Calle (the crown, taken from the
// model, smoothed) to Pata Calle by `pataBelowChaupi`. West of the kerb the
// ground steps down in terraces, each held by a fieldstone wall of at most
// `wallHeight`, until it reaches the river flat; past the last wall it
// blends back into the model. Ends of the grid fade over FADE metres.
//
// Frame: u along the long streets (north), v across them (east-south-east),
// as in ./town/grid.mjs; u = p·U, v = p·V.

import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TOWN, values } from '../../src/shared/params/index.js';
import { loadGrid, STREET_WIDTH } from './town/grid.mjs';
import { subdivide } from './town/shapes.mjs';

const E = values(TOWN).esplanade;
const BATTER = Math.tan((values(TOWN).batter.outer * Math.PI) / 180);
const FADE = 15; // m beyond the grid's ends
const CROWN = 6; // m east of Chaupi Calle over which the plane meets the model
const WALLS = 3; // at most, below Pata Calle
// The ground mesh near the town has 1 m cells, so a step in it smears over
// about 1.4 m either side of the line where it drops. The drop is placed
// STEPIN inside each wall's inner face, so the smear stays inside the wall
// below and under a strip of earth on the wall top above (CAP wide; for the
// first wall, under its cap, which runs in to the compound walls).
const STEPIN = 0.45, STEP = 0.05, CAP = 2.0;
const BLEND = 10; // m past the last wall over which the ground returns to the model
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

/** Piecewise-linear v(u) through points sorted by u, extended at the ends. */
function lineOf(points) {
  const p = [...points].sort((a, b) => a.u - b.u).filter((q, i, arr) => i === 0 || q.u - arr[i - 1].u > 0.5);
  return (u) => {
    let i = 0;
    while (i < p.length - 2 && u > p[i + 1].u) i++;
    const a = p[i], b = p[i + 1];
    return a.v + ((b.v - a.v) * (u - a.u)) / (b.u - a.u);
  };
}

/**
 * Wraps `ground` ({ heightAt, normalAt, touches }) with the esplanade.
 * Returns the same interface plus `walls()`, the retaining walls in scene
 * coordinates.
 */
export function esplanade(ground) {
  const grid = loadGrid();
  const { U, V } = grid;
  const uv = (p) => ({ u: p.x * U.x + p.z * U.z, v: p.x * V.x + p.z * V.z });
  const west = grid.blocks.filter((b) => b.col === 0);
  const pata = lineOf(west.flatMap((b) => [uv(b.corners[0]), uv(b.corners[3])]));
  const chaupi = lineOf(west.flatMap((b) => [uv(b.corners[1]), uv(b.corners[2])]));
  const us = west.flatMap((b) => b.corners.map((c) => uv(c).u));
  const uS = Math.min(...us), uN = Math.max(...us);
  const half = STREET_WIDTH / 2;
  const at = (u, v) => ({ x: u * U.x + v * V.x, z: u * U.z + v * V.z });
  const N = (u, v) => { const p = at(u, v); return ground.heightAt(p.x, p.z); };

  // Tables at 1 m along u.
  const u0 = Math.floor(uS - FADE), n = Math.ceil(uN + FADE) - u0 + 1;
  const rows = Array.from({ length: n }, (_, i) => {
    const u = u0 + i, vc = chaupi(u), vp = pata(u);
    return { u, vc, vp, vw: vp - half - 0.05 };
  });
  const mean = (i, r, f) => { let s = 0, k = 0; for (let j = Math.max(0, i - r); j <= Math.min(n - 1, i + r); j++) { s += f(rows[j]); k++; } return s / k; };
  const crown = rows.map((r) => N(r.u, r.vc));
  // The river flat: the lowest model height 8–30 m west of the kerb.
  const flat = rows.map((r) => { let m = Infinity; for (let d = 8; d <= 30; d += 2) m = Math.min(m, N(r.u, r.vw - d)); return m; });
  rows.forEach((r, i) => {
    r.hc = mean(i, 10, (q) => crown[q.u - u0]);
    const t = Math.min(1, Math.max(0, (r.u - uS) / (uN - uS)));
    r.off = E.pataBelowChaupi[1] + (E.pataBelowChaupi[0] - E.pataBelowChaupi[1]) * t;
    r.fall = r.off / (r.vc - r.vp); // cross-fall of the plane, m/m
    r.sw = r.hc - r.fall * (r.vc - r.vw); // the plane at the kerb
    const D = Math.max(0, r.sw - mean(i, 15, (q) => flat[q.u - u0]));
    // Wall k: inner face at x[k], height h[k]; level[k] below it.
    r.x = [], r.h = [], r.level = [];
    let y = r.sw;
    for (let k = 0; k < WALLS; k++) {
      const h = Math.min(E.wallHeight, Math.max(0, D - k * E.wallHeight));
      r.x.push(r.vw - k * E.tread); r.h.push(h); y -= h; r.level.push(y);
    }
  });
  const rowAt = (u) => {
    const f = Math.min(n - 1, Math.max(0, u - u0)), i = Math.min(n - 2, Math.floor(f)), t = f - i;
    const a = rows[i], b = rows[i + 1];
    const l = (p, q) => p + (q - p) * t;
    return { vc: l(a.vc, b.vc), vp: l(a.vp, b.vp), vw: l(a.vw, b.vw), hc: l(a.hc, b.hc), fall: l(a.fall, b.fall),
      x: a.x.map((x, k) => l(x, b.x[k])), level: a.level.map((y, k) => l(y, b.level[k])), sw: l(a.sw, b.sw) };
  };
  const vMin = Math.min(...rows.map((r) => r.vw)) - (WALLS - 1) * E.tread - E.wallTop - BLEND - 2;
  const vMax = Math.max(...rows.map((r) => r.vc)) + CROWN + 1;
  const inside = (u, v) => u > uS - FADE && u < uN + FADE && v > vMin && v < vMax;

  const heightAt = (x, z) => {
    const h = ground.heightAt(x, z);
    const { u, v } = uv({ x, z });
    if (!inside(u, v)) return h;
    const r = rowAt(u);
    if (v > r.vc + CROWN) return h;
    let target;
    if (v >= r.vc) target = r.hc + (h - r.hc) * smooth((v - r.vc) / CROWN);
    else if (v >= r.x[0] + STEPIN + STEP) target = r.hc - r.fall * (r.vc - v);
    else {
      // Below the walls: on the terrace below the last step line v lies
      // beyond; past the last wall, back to the model.
      const line = (k) => r.x[k] + STEPIN;
      let k = 0;
      while (k < WALLS - 1 && v <= line(k + 1)) k++;
      const upper = k ? r.level[k - 1] : r.hc - r.fall * (r.vc - line(0) - STEP), lower = r.level[k];
      const foot = r.x[k] - E.wallTop - 0.3;
      if (v > line(k)) target = upper + ((lower - upper) * (line(k) + STEP - v)) / STEP;
      else if (k < WALLS - 1 || v > foot) target = lower;
      else {
        const cut = Math.min(h, lower);
        target = cut + (h - cut) * smooth((foot - v) / BLEND);
      }
    }
    const w = 1 - smooth(Math.max(uS - u, u - uN, 0) / FADE);
    return h + (target - h) * w;
  };
  const touches = (x, z) => { const { u, v } = uv({ x, z }); return inside(u, v) || ground.touches(x, z); };
  const normalAt = (x, z) => {
    const { u, v } = uv({ x, z });
    if (!inside(u, v)) return ground.normalAt(x, z);
    const d = 0.5;
    const dx = (heightAt(x + d, z) - heightAt(x - d, z)) / (2 * d);
    const dz = (heightAt(x, z + d) - heightAt(x, z - d)) / (2 * d);
    const l = Math.hypot(dx, 1, dz);
    return [-dx / l, 1 / l, -dz / l];
  };

  // Retaining walls, where they hold more than 5 cm: a battered outer face
  // and a top level with the terrace above, ends capped; on the terrace
  // walls, a strip of earth on the uphill side of the top (see CAP).
  // Returns [{ index, geometry, earth }] (earth: null or the strip).
  const walls = () => {
    const out = [];
    const P = (u, v, y) => { const p = at(u, v); return [p.x, y, p.z]; };
    const finish = (tri) => {
      if (!tri.length) return null;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(tri.flat()), 3));
      const sub = subdivide(g, 1.2); // dense enough to carry the bake's light
      sub.computeVertexNormals();
      return mergeVertices(sub, 1e-4);
    };
    for (let k = 0; k < WALLS; k++) {
      const runs = [];
      let run = null;
      // Heights come from the ground itself, either side of the step line,
      // so the walls die away with it past the grid's ends.
      for (const r of rows) {
        const line = r.x[k] + STEPIN;
        const p = at(r.u, line + STEP + 0.02), q = at(r.u, line - 0.02);
        const top = heightAt(p.x, p.z), foot = heightAt(q.x, q.z);
        if (top - foot < 0.05) { run = null; continue; }
        if (!run) runs.push((run = []));
        run.push({ r, top, foot });
      }
      const tri = [], earth = [];
      const quad = (list, a, b, c, d) => list.push(a, b, c, a, c, d);
      for (const rs of runs) {
        if (rs.length < 2) continue;
        // Cross-section: inner top, outer top, outer foot, inner foot.
        const sec = rs.map(({ r, top: t, foot: f }) => {
          const top = t + 0.03, foot = f - 0.4;
          // The first wall's top runs in to the foot of the compound walls:
          // the walk along them is its cap, over the step in the ground
          // (left open, the step showed as a trench between the two walls).
          const xi = k ? r.x[k] : r.vp - 0.05, xo = r.x[k] - E.wallTop;
          return [P(r.u, xi, top), P(r.u, xo, top), P(r.u, xo - BATTER * (top - foot), foot), P(r.u, xi, foot)];
        });
        // The earth strip: from the inner face uphill, and a lip down.
        const cap = rs.map(({ r, top: t }) => [P(r.u, r.x[k] + CAP, t + 0.02), P(r.u, r.x[k], t + 0.02), P(r.u, r.x[k] + CAP, t - 0.6)]);
        for (let i = 0; i + 1 < sec.length; i++) {
          const s = sec[i], t = sec[i + 1];
          quad(tri, s[0], t[0], t[1], s[1]); // top
          quad(tri, s[1], t[1], t[2], s[2]); // outer face
          quad(tri, s[2], t[2], t[3], s[3]); // underside (closes the solid)
          quad(tri, s[3], t[3], t[0], s[0]); // inner face, buried
          if (k) {
            const a = cap[i], b = cap[i + 1];
            quad(earth, a[0], b[0], b[1], a[1]);
            quad(earth, a[2], b[2], b[0], a[0]);
          }
        }
        const [a, b] = [sec[0], sec.at(-1)];
        quad(tri, a[0], a[1], a[2], a[3]);
        quad(tri, b[3], b[2], b[1], b[0]);
      }
      const geometry = finish(tri);
      if (geometry) out.push({ index: k, geometry, earth: finish(earth) });
    }
    return out;
  };

  return { heightAt, normalAt, touches, walls, rows: () => rows };
}
