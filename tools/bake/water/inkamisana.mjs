// The Inkamisana (encyclopedia/water-works-of-temple-hill.md): the carved
// rock face at the foot of Cerro Bandolista with its two benches, the slots
// of niches in the back of the lower bench, beds for wall courses and the
// courses laid on them, pegs and small cones; the Upper Misana esplanade in
// front of it in level sections, with the cascade of Fountains 1–3 and the
// channel cut along the rock edge to 4A and the unfinished 4B and 4C; and
// the three Lower Misana platforms stepping down by 1 m drops to the paired
// fountains on the last riser. Built as solids on the near terrain (no
// ground patch): the rock dives under the hill behind, the platforms stand
// on fieldstone retaining walls down to the ground.
//
// The face's frame: u metres along the foot of the face from its
// south-west end, v metres out of the face (towards the esplanade); the
// rock lies at v < 0.

import * as THREE from 'three';
import { LANDCOVER, values } from '../../../src/shared/params/index.js';
import { collector } from '../parts/temple.mjs';
import { nearHeightAt } from '../parts/terrain.mjs';
import { boxIn, flatIndexed, landing, localFrame, sheet, splash } from './shapes.mjs';

const G = 9.81;
const smooth = (t) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };
const lerp = (a, b, t) => a + (b - a) * t;
const scale3 = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const mix3 = (a, b, t) => [0, 1, 2].map((k) => lerp(a[k], b[k], t));
const speedFor = (throwDist, drop) => throwDist / Math.sqrt((2 * drop) / G);

// Bench levels above the esplanade (choice; Protzen, Fig. E.8, gives no
// dimensions): the lower bench, the upper bench, the head of the smooth back
// wall, and how far each bench reaches into the rock.
const LOWER = 1.0, UPPER = 2.3, BACK = 3.4, D1 = 1.8, D2 = 3.4;
const DEPTH = 11; // how far behind the face the rock is built before it dives under the hill
const ESPLANADE = 5; // depth of the esplanade in front of the face
const SECTIONS = 6;

export function inkamisanaParts({ feat, key, entry, A, W, water, noise, article }) {
  const rock = collector(); // the rock, masonry, spouts, basins, retaining walls
  const top = collector(); // walking surfaces of the esplanade and platforms
  const Tn = (x, z) => nearHeightAt(x, z);

  // --- The face's frame and the esplanade sections ---------------------------
  const esp = feat('upper-misana');
  const [a0, b0] = esp.ring;
  const L = Math.hypot(b0.x - a0.x, b0.z - a0.z);
  const M = localFrame(a0, (Math.atan2(b0.x - a0.x, -(b0.z - a0.z)) * 180) / Math.PI);
  const T = (u, v) => { const q = M.xz(u, v); return Tn(q.x, q.z); };
  const bounds = Array.from({ length: SECTIONS + 1 }, (_, k) => (L * k) / SECTIONS);
  // Each section is levelled at the mean ground near the face: soil still
  // banks against the foot of the rock, and the front stands on a low wall.
  const E = bounds.slice(0, -1).map((u0, k) => {
    let sum = 0, n = 0;
    for (let u = u0; u <= bounds[k + 1] + 1e-6; u += 0.5) for (let v = 0; v <= 2.5; v += 0.5) { sum += T(u, v); n++; }
    return sum / n + 0.1;
  });
  const sectionOf = (u) => Math.min(SECTIONS - 1, Math.max(0, Math.floor((u / L) * SECTIONS)));
  const Eat = (u) => E[sectionOf(u)];

  const espKey = key('upper-misana'), rockKey = key('inkamisana-rock');
  const fsKey = entry('misana-walls', 'Retaining walls of the Misana platforms', 'choice', 'protzen2014',
    'Fieldstone in clay mortar, as in the terrace walls of the sector (Protzen ch. 6)', { pattern: 'fieldstone' });
  const fs = A.fieldstone;
  const fsC = (x, y, z) => scale3(fs, 0.88 + 0.24 * noise(x * 1.7, z * 1.7 + y, 13));
  const LC = values(LANDCOVER).albedo;
  const earthC = (x, y, z) => scale3(LC.bareSoil, 0.9 + 0.15 * noise(x * 0.7, z * 0.7, 17));
  const grassC = (x, y, z) => scale3(LC.terrace, 0.9 + 0.2 * noise(x * 0.5, z * 0.5, 19));

  // A level platform: fieldstone retaining walls down to the ground, a
  // walking surface on top.
  const platform = (Fp, us, vs, level, colour, k, wallKey = fsKey) => {
    let lo = Infinity;
    for (let u = us[0]; u <= us[1] + 1e-6; u += 0.75) for (let v = vs[0]; v <= vs[1] + 1e-6; v += 0.75) { const q = Fp.xz(u, v); lo = Math.min(lo, Tn(q.x, q.z)); }
    rock.add(boxIn(Fp, us, [lo - 0.4, level - 0.1], vs, 0.03, { step: 0.5 }), fsC, wallKey);
    top.add(boxIn(Fp, [us[0] + 0.005, us[1] - 0.005], [level - 0.12, level], [vs[0] + 0.005, vs[1] - 0.005], 0.01, { step: 0.5 }), colour, k);
  };
  // A catch basin of slabs standing on a surface: inner width w (along u), depth d (out along v from v0).
  const basin = (Fb, u, v0, floor, [w, d], rimH, k, running = true) => {
    const r = 0.1;
    rock.add(boxIn(Fb, [u - w / 2 - r, u + w / 2 + r], [floor - 0.14, floor], [v0, v0 + d + r], 0.008, { step: 0.25 }), scale3(A.andesite, running ? 0.6 : 0.85), k);
    for (const [uu, vv] of [[[u - w / 2 - r, u - w / 2], [v0, v0 + d + r]], [[u + w / 2, u + w / 2 + r], [v0, v0 + d + r]], [[u - w / 2, u + w / 2], [v0 + d, v0 + d + r]]]) {
      rock.add(boxIn(Fb, uu, [floor - 0.02, floor + rimH], vv, 0.012, { step: 0.25 }), (x, y) => scale3(A.andesite, y < floor + 0.08 && running ? A.wet : 0.9), k);
    }
    if (running) {
      water.add(boxIn(Fb, [u - w / 2 + 0.002, u + w / 2 - 0.002], [floor - 0.01, floor + 0.01], [v0 + 0.002, v0 + d - 0.002], 0.002, { step: 0.3 }), A.water, k);
      rock.add(boxIn(Fb, [u + w / 2 - 0.13, u + w / 2 - 0.04], [floor + 0.01, floor + 0.013], [v0 + d - 0.13, v0 + d - 0.04], 0.002, { step: 0.2 }), [0.015, 0.015, 0.015], k);
    }
  };
  // A falling sheet from a lip into whatever lies `drop` below, with its splash.
  const fall = (Fs, u, lipY, v, width, thick, drop, throwDist, k) => {
    const lip = Fs.S(u, lipY, v);
    const v0 = speedFor(throwDist, drop);
    water.add(sheet({ lip, out: Fs.f, width, thick, v0, drop: drop - 0.01 }), A.jet, k);
    water.add(splash(landing(lip, Fs.f, v0, drop - 0.01), 0.06 + width * 0.4, 0.03, u * 5 + lipY), A.foam, k);
  };
  // A film of running water over a level rectangle (a runnel on a bench).
  const film = (Ff, us, y, vs, k) => water.add(boxIn(Ff, us, [y - 0.004, y + 0.012], vs, 0.003, { step: 0.4 }), A.water, k);

  // --- Places along the face -------------------------------------------------
  const fu = (id) => M.uv(feat(id).points[0].x, feat(id).points[0].z).u;
  const [u1, u2, u3] = ['fountain-1', 'fountain-2', 'fountain-3'].map(fu);
  const [u4a, u4b, u4c] = ['fountain-4a', 'fountain-4b', 'fountain-4c'].map(fu);
  const groove = [Math.min(u4a, u4b, u4c) - 0.3, Math.min(u4a + 3.5, bounds[sectionOf(u4a) + 1] - 0.3)]; // the channel cut along the rock edge
  const gv = [-0.3, -0.12], gd = 0.1; // its place across the lower bench, and its depth
  const notchDepth = (u) => {
    if (Math.abs(u - u4a) < 0.06) return gd;
    return [u4b, u4c].some((s) => Math.abs(u - s) < 0.06) ? gd * 0.5 : 0; // roughed out, not cut through
  };
  // Niche slots in the back of the lower bench (Protzen, Fig. E.8), clear of
  // the spouts, the cascade and the steps between esplanade sections.
  const niches = [];
  for (let s = 2.2; s < u3 - 1.5; s += 1.9) {
    if ([u4a, u4b, u4c].every((f) => Math.abs(s - f) > 1) && bounds.every((b) => Math.abs(s - b) > 0.6)) niches.push([s - 0.32, s + 0.32]);
  }
  const inNiche = (u) => niches.some(([n0, n1]) => u > n0 && u < n1);

  // --- The rock: a swept cross-section, changing along the face ---------------
  const rough = (u, v, y) => y + 0.3 * (noise(u * 0.8, v * 0.8, 41) - 0.5) + 0.12 * (noise(u * 2.3, v * 2.3, 43) - 0.5);
  const section = (u) => {
    // Beyond the ends the carved profile sinks into the hill.
    const out = u < 0 ? smooth(-u / 2.5) : u > L ? smooth((u - L) / 2.5) : 0;
    const e = Eat(Math.min(L - 1e-6, Math.max(0, u)));
    const r = inNiche(u) ? 0.42 : 0;
    const g = u > groove[0] && u < groove[1] ? gd : 0.002;
    const n = notchDepth(u);
    const pts = [
      [0, e - 0.6],
      [0, e + LOWER - n], [gv[1], e + LOWER - n], [gv[1], e + LOWER - Math.max(g, n)], [gv[0], e + LOWER - Math.max(g, n)], [gv[0], e + LOWER],
      [-D1 - r, e + LOWER], [-D1 - r, e + UPPER], [-D2, e + UPPER], [-D2, e + BACK],
      [-3.9, rough(u, -3.9, e + BACK + 0.6)], [-5.0, rough(u, -5, e + BACK + 1.2)],
      [-7.0, rough(u, -7, Math.max(e + BACK + 0.8, T(u, -7) + 0.5))], [-9.0, rough(u, -9, Math.max(e + BACK + 0.2, T(u, -9) + 0.3))],
      [-DEPTH, T(u, -DEPTH) - 0.6],
    ];
    pts.push([-DEPTH, Math.min(e - 0.6, pts.at(-1)[1] - 0.2)]);
    if (out > 0) for (const p of pts) p[1] = lerp(p[1], Math.min(p[1], T(u, p[0]) - 0.5), out);
    return pts;
  };
  {
    const us = new Set();
    for (let u = -2.5; u <= L + 2.5 + 1e-6; u += 0.5) us.add(+u.toFixed(3));
    for (const b of bounds.slice(1, -1)) { us.add(b - 0.01); us.add(b + 0.01); }
    for (const [n0, n1] of niches) { us.add(n0 - 0.01); us.add(n0 + 0.01); us.add(n1 - 0.01); us.add(n1 + 0.01); }
    for (const g of groove) { us.add(g - 0.01); us.add(g + 0.01); }
    for (const s of [u4a, u4b, u4c]) for (const d of [-0.07, -0.05, 0.05, 0.07]) us.add(s + d);
    us.add(0); us.add(L);
    const U = [...us].sort((p, q) => p - q);
    const secs = U.map(section);
    const rows = secs.map((sec, i) => sec.map(([v, y]) => M.S(U[i], y, v)));
    const np = rows[0].length;
    const pos = [];
    const tri = (p, q, r) => {
      const e1 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], e2 = [r[0] - p[0], r[1] - p[1], r[2] - p[2]];
      if (Math.hypot(e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]) < 2e-5) return;
      pos.push(...p, ...q, ...r);
    };
    // Profile from the front foot over the top to the back; u to the north-east.
    for (let i = 0; i + 1 < rows.length; i++) {
      for (let j = 0; j + 1 < np; j++) {
        const a = rows[i][j], b = rows[i + 1][j], c = rows[i + 1][j + 1], d = rows[i][j + 1];
        tri(a, b, d); tri(b, c, d);
      }
    }
    // End caps: the cross-section at each end, facing -u and +u.
    for (const [i, sign] of [[0, -1], [rows.length - 1, 1]]) {
      const tris = THREE.ShapeUtils.triangulateShape(secs[i].map(([v, y]) => new THREE.Vector2(v, y)), []);
      for (const [p, q, r] of tris) {
        const [P, Q, R] = [rows[i][p], rows[i][q], rows[i][r]];
        const nx = (Q[1] - P[1]) * (R[2] - P[2]) - (Q[2] - P[2]) * (R[1] - P[1]);
        const nz = (Q[0] - P[0]) * (R[1] - P[1]) - (Q[1] - P[1]) * (R[0] - P[0]);
        if ((nx * M.a.x + nz * M.a.z) * sign > 0) tri(P, Q, R); else tri(P, R, Q);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    let geo = flatIndexed(g);
    // The sides' winding: the lower bench top must face up (else flip the sides).
    {
      const p = geo.attributes.position.array, ix = geo.index.array, nor = geo.attributes.normal.array;
      let up = 0;
      for (let t = 0; t < ix.length; t += 3) {
        const q = M.uv(p[ix[t] * 3], p[ix[t] * 3 + 2]);
        if (q.v < -0.5 && q.v > -1.6 && q.u > 0.5 && q.u < L - 0.5) up += nor[ix[t] * 3 + 1];
      }
      if (up < 0) throw new Error('inkamisana: rock sides wound inwards');
    }
    const cut = scale3(A.rock, 1.2);
    const rockC = (x, y, z) => {
      const q = M.uv(x, z);
      const e = Eat(Math.min(L - 1e-6, Math.max(0, q.u)));
      const dressed = q.v > -D2 - 0.05 && y < e + BACK + 0.05 && q.u > -0.05 && q.u < L + 0.05;
      const n = noise(x * 1.3, z * 1.3 + y * 1.3, 47), m = noise(x * 0.35, z * 0.35 + y * 0.2, 53);
      const base = dressed ? scale3(cut, 0.92 + 0.12 * n) : scale3(mix3(A.rock, [0.1, 0.105, 0.075], 0.4 * smooth((m - 0.5) / 0.25)), 0.7 + 0.3 * n);
      return scale3(base, 0.8 + 0.2 * smooth((y - e - 0.05) / 0.6)); // soil and splash at the foot
    };
    rock.add(geo, rockC, rockKey);
  }

  // --- The esplanade ---------------------------------------------------------
  E.forEach((e, k) => platform(M, [bounds[k] - (k ? 0 : 0.3), bounds[k + 1] + (k === SECTIONS - 1 ? 0.3 : 0)], [0, ESPLANADE], e, earthC, espKey));

  // --- Wall courses on the beds of the upper bench, empty beds, pegs, cones --
  const masonry = entry('misana-masonry', 'Fitted wall courses on the carved beds', 'inferred', 'protzen2014',
    'The stair-like cuts are beds for the first courses of walls (Protzen, Epilogue); wedge-shaped fitted stones at Inkamisana (Fig. 11.12), green andesite and rhyolitic breccia (ch. 3, 6). Course heights and lengths a choice', { pattern: 'ashlar' });
  const courses = (us, colour, seed) => {
    const e = Eat((us[0] + us[1]) / 2);
    let y = e + UPPER;
    [0.42, 0.37, 0.31].forEach((h, c) => {
      const back = 0.03 * c; // a slight batter
      let u = us[0] + (c % 2 ? 0.25 : 0);
      if (c % 2) rock.add(boxIn(M, [us[0], u - 0.008], [y + 0.004, y + h - 0.004], [-D2, -D2 + 0.85 - back], 0.03, { step: 0.3 }), colour(seed), masonry);
      let i = 0;
      while (u < us[1] - 0.05) {
        const len = Math.min(us[1] - u, 0.5 + 0.45 * noise(i * 1.7, c * 3.1, seed));
        const tilt = 0.04 * (noise(i * 2.3, c, seed + 1) - 0.5); // wedge: the top edge off the level
        rock.add(boxIn(M, [u + 0.004, u + len - 0.004], [y + 0.004, y + h - 0.004 + tilt], [-D2, -D2 + 0.85 - back], 0.035, { step: 0.3 }), colour(seed + i * 7 + c), masonry);
        u += len; i++;
      }
      y += h;
    });
  };
  const green = (s) => scale3(A.greenAndesite, 0.88 + 0.24 * noise(s, 0.5, 61));
  const breccia = (s) => scale3(A.breccia, 0.85 + 0.3 * noise(s, 0.5, 67));
  courses([bounds[0] + 0.8, bounds[1] - 0.8], green, 3);
  courses([bounds[2] + 0.6, Math.min(bounds[3] - 0.6, u1 - 0.6)], breccia, 5);
  {
    // Empty beds stepping up against the back wall: cuts for courses never laid.
    const s0 = bounds[1] + 1.0, e = Eat(s0 + 1);
    [0, 1, 2].forEach((k) => rock.add(boxIn(M, [s0 + 0.45 * k, s0 + 3.2], [e + UPPER - 0.05, e + UPPER + 0.3 * (k + 1)], [-D2, -D2 + 0.7 - 0.22 * k], 0.01, { step: 0.3 }), scale3(A.rock, 1.3), rockKey));
  }
  const pegKey = entry('misana-pegs', 'Pegs and cones carved on the rock', 'sourced', 'protzen2014',
    'Short cylindrical pegs on the higher parts and conical bumps on platform tops (Protzen, Epilogue; Rowe: miniature usnu). Places a choice');
  for (const s of [bounds[1] + 0.6, bounds[2] - 1.2, bounds[2] + 0.4, bounds[3] + 0.8]) {
    const e = Eat(s);
    const c = new THREE.CylinderGeometry(0.065, 0.075, 0.22, 10, 1);
    c.rotateX(Math.PI / 2);
    c.rotateY(Math.atan2(M.f.x, M.f.z));
    const q = M.S(s, e + BACK - 0.3, -D2 + 0.09);
    c.translate(q[0], q[1], q[2]);
    rock.add(flatIndexed(c), scale3(A.rock, 1.3), pegKey);
  }
  for (const s of [bounds[1] + 3.6, bounds[2] + 1.8]) {
    const e = Eat(s);
    const c = new THREE.ConeGeometry(0.22, 0.3, 12, 1);
    const q = M.S(s, e + UPPER + 0.15, -2.15);
    c.translate(q[0], q[1], q[2]);
    rock.add(flatIndexed(c), scale3(A.rock, 1.3), pegKey);
  }
  {
    // The large flat stone at the foot of the face (Protzen, Fig. E.8).
    const s = bounds[0] + 2.2, e = Eat(s);
    rock.add(boxIn(M, [s - 1.2, s + 1.2], [e - 0.02, e + 0.26], [1.4, 2.6], 0.04, { step: 0.4 }), scale3(A.rock, 1.25),
      entry('misana-slab', 'Large flat stone at the foot of the face', 'sourced', 'protzen2014', 'Fig. E.8: perhaps a lintel of a doorway or part of an awning (Protzen); size and place a choice'));
  }

  // --- Fountains 1–3: a cascade down the benches -----------------------------
  {
    const e = Eat(u2), k1 = key('fountain-1'), k2 = key('fountain-2'), k3 = key('fountain-3');
    const w = 0.12, th = 0.012;
    // Fountain 1: a spout stone on the head of the back wall.
    rock.add(boxIn(M, [u1 - 0.17, u1 + 0.17], [e + BACK - 0.08, e + BACK + 0.12], [-D2 - 0.5, -D2 + 0.18], 0.015, { step: 0.2 }), scale3(A.andesite, 0.95), k1);
    film(M, [u1 - w / 2, u1 + w / 2], e + BACK + 0.12, [-D2 - 0.45, -D2 + 0.18], k1);
    fall(M, u1, e + BACK + 0.125, -D2 + 0.18, w, th, BACK - UPPER + 0.125, 0.2, k1);
    // Runnels on the upper bench to Fountain 2 at its edge, and on the lower bench to Fountain 3.
    film(M, [u1 - w / 2, u1 + w / 2], e + UPPER, [-D2 + 0.18, -2.1], k1);
    film(M, [u2 - w / 2, u1 + w / 2], e + UPPER, [-2.1 - w, -2.1], k2);
    film(M, [u2 - w / 2, u2 + w / 2], e + UPPER, [-2.1, -D1], k2);
    fall(M, u2, e + UPPER + 0.012, -D1, w, th, UPPER - LOWER + 0.012, 0.18, k2);
    film(M, [u2 - w / 2, u2 + w / 2], e + LOWER, [-D1, -0.6], k2);
    film(M, [u3 - w / 2, u2 + w / 2], e + LOWER, [-0.6 - w, -0.6], k3);
    film(M, [u3 - w / 2, u3 + w / 2], e + LOWER, [-0.6, 0], k3);
    fall(M, u3, e + LOWER + 0.012, 0, w, th, LOWER - 0.03 + 0.012, 0.22, k3);
    basin(M, u3, 0, e + 0.03, [0.7, 0.55], 0.22, k3);
  }

  // --- Fountain 4A and the unfinished 4B, 4C --------------------------------
  {
    const k4 = key('fountain-4a'), e = Eat(u4a);
    film(M, [u4a - 0.04, groove[1]], e + LOWER - gd + 0.035, [gv[0] + 0.003, gv[1] - 0.003], k4);
    film(M, [u4a - 0.04, u4a + 0.04], e + LOWER - gd + 0.035, [gv[1] - 0.003, 0.0], k4);
    fall(M, u4a, e + LOWER - gd + 0.045, 0, 0.08, 0.014, LOWER - gd + 0.015, 0.28, k4);
    basin(M, u4a, 0, e + 0.03, [0.8, 0.6], 0.25, k4);
    for (const [s, id] of [[u4b, 'fountain-4b'], [u4c, 'fountain-4c']]) basin(M, s, 0, Eat(s) + 0.03, [0.8, 0.6], 0.25, key(id), false);
  }

  // --- The Lower Misana ------------------------------------------------------
  const Pf = localFrame({ x: 0, z: 0 }, 90); // u east (x), v south (z)
  const plats = [1, 2, 3].map((n) => {
    const f = feat(`lower-misana-${n}`);
    const xs = f.ring.map((p) => p.x), zs = f.ring.map((p) => p.z);
    return { key: key(`lower-misana-${n}`), us: [Math.min(...xs), Math.max(...xs)], vs: [Math.min(...zs), Math.max(...zs)] };
  });
  const drop = W.platformDrop;
  // Levels 1 m apart, set so that each platform lies a little above the mean ground under it.
  const meanT = (p) => { let s = 0, n = 0; for (let x = p.us[0]; x <= p.us[1]; x += 0.75) for (let z = p.vs[0]; z <= p.vs[1]; z += 0.75) { s += Tn(x, z); n++; } return s / n; };
  const L1 = Math.max(...plats.map((p, k) => meanT(p) + 0.35 + k * drop));
  plats.forEach((p, k) => { p.level = L1 - k * drop; platform(Pf, p.us, p.vs, p.level, grassC, p.key); });
  // Drop structures D3, D4 (platform 1 to 2) and D5 (2 to 3): an outlet stone, a 1 m fall, a basin.
  const dKey = entry('misana-drops', 'Drop structures between the Lower Misana platforms', 'sourced', 'doranThesis',
    'Doran p. 14: D3 and D4 between platforms 1 and 2, D5 between 2 and 3, each falling about 1 m into a basin; places a choice');
  for (const [pk, x] of [[0, plats[0].us[0] + 6], [0, plats[0].us[1] - 6], [1, (plats[1].us[0] + plats[1].us[1]) / 2]]) {
    const p = plats[pk], z = p.vs[1];
    rock.add(boxIn(Pf, [x - 0.12, x + 0.12], [p.level - 0.22, p.level - 0.06], [z - 0.4, z + 0.16], 0.012, { step: 0.2 }), scale3(A.andesite, 0.95), dKey);
    film(Pf, [x - 0.045, x + 0.045], p.level - 0.06, [z - 0.4, z + 0.16], dKey);
    fall(Pf, x, p.level - 0.055, z + 0.16, 0.09, 0.015, drop - 0.08, 0.3, dKey);
    basin(Pf, x, z, p.level - drop + 0.03, [0.7, 0.6], 0.22, dKey);
  }
  {
    // The Sacred Rock on the middle platform (Doran).
    const p = plats[1], cx = p.us[0] + 5.5, cz = (p.vs[0] + p.vs[1]) / 2;
    const Wd = 3.0, H = 1.7, D = 2.2;
    const warp = (x, y, z) => {
      const k = smooth((H - 0.05 - y) / 0.4) * 0.5 + 0.5;
      const bx = 0.25 * Math.sin((Math.PI * y) / (H * 1.2)) * k, nx = 0.18 * (noise(y * 1.3, z * 1.3, 71) - 0.5), nz = 0.18 * (noise(x * 1.3, y * 1.3, 73) - 0.5);
      return [x + nx + (x < Wd / 2 ? -bx : bx) * 0.6, y + 0.12 * (noise(x * 1.1, z * 1.1, 79) - 0.5) * smooth((y - 0.3) / 0.5), z + nz + (z < D / 2 ? -bx : bx) * 0.6];
    };
    rock.add(boxIn(Pf, [cx - Wd / 2, cx + Wd / 2], [p.level - 0.3, p.level + H], [cz - D / 2, cz + D / 2], 0.35, { step: 0.3, warp }),
      (x, y, z) => scale3(A.rock, 0.85 + 0.3 * noise(x * 1.5, z * 1.5 + y, 83)),
      entry('sacred-rock', 'Sacred Rock of the Lower Misana', 'sourced', 'doranThesis', 'Doran: a large Sacred Rock among the platforms; form and place a choice'));
  }
  {
    // Fountain pairs on the last riser, facing south, over shared catch basins.
    const p = plats[2], z = p.vs[1];
    const lw = W.inkamisana.lower; // [width, drop] for 6A, 6B, 7A, 7B
    const spec = { 5: null, 6: [lw[0], lw[1]], 7: [lw[2], lw[3]] };
    for (const n of [5, 6, 7]) {
      const fa = feat(`fountain-${n}a`), fb = feat(`fountain-${n}b`);
      const xa = fa.points[0].x, xb = fb.points[0].x, xc = (xa + xb) / 2;
      let floor = -Infinity;
      for (let x = xc - 0.8; x <= xc + 0.8; x += 0.2) for (let dz = 0; dz <= 0.9; dz += 0.2) floor = Math.max(floor, Tn(x, z + dz));
      floor += 0.04;
      const running = !!spec[n];
      basin(Pf, xc, z, floor, [1.1, 0.7], 0.25, fa.key, running);
      [[xa, fa, 0], [xb, fb, 1]].forEach(([x, f, i]) => {
        const [wd, dr] = running ? spec[n][i] : [0.1, 1.1];
        const lipY = floor + dr;
        const spoutC = running ? scale3(A.andesite, 0.95) : (x2, y2, z2) => scale3(A.andesite, 0.85 + 0.25 * noise(x2 * 9, y2 * 9 + z2 * 9, 89));
        // The spout stone, set in the wall and standing out of it; the unfinished ones are left rough.
        rock.add(boxIn(Pf, [x - wd / 2 - 0.04, x + wd / 2 + 0.04], [lipY - 0.14, lipY], [z - 0.45, z + 0.2], running ? 0.01 : 0.04, { step: 0.2 }), spoutC, f.key);
        if (running) {
          for (const side of [[x - wd / 2 - 0.04, x - wd / 2], [x + wd / 2, x + wd / 2 + 0.04]]) {
            rock.add(boxIn(Pf, side, [lipY, lipY + 0.06], [z - 0.45, z + 0.2], 0.006, { step: 0.2 }), spoutC, f.key);
          }
          film(Pf, [x - wd / 2, x + wd / 2], lipY + 0.004, [z - 0.45, z + 0.2], f.key);
          fall(Pf, x, lipY + 0.012, z + 0.2, wd * 0.9, 0.014, dr + 0.012, 0.3, f.key);
        }
      });
    }
  }

  return [
    { name: 'water-misana', label: 'Inkamisana', evidence: 'inferred', ...rock.build(), surface: 'stone', collide: 'solid', article,
      footprint: 0.06, bias: 0.015, sky: 0.5, atlas: { texel: 0.05, k: 2 }, smooth: 0.6 },
    { name: 'water-misana-ground', label: 'Upper and Lower Misana platforms', evidence: 'choice', ...top.build(), surface: 'earth', collide: 'ground', article,
      footprint: 0.2, bias: 0.03, sky: 0.5, sunTexture: { texel: 0.15, k: 2 } },
  ];
}
