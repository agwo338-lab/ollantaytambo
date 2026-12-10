// The water works at the foot of Temple Hill
// (encyclopedia/water-works-of-temple-hill.md): the Princess Fountain (Baño
// de la Ñusta) and the Upper Fountain in their paved court, the Fountain
// House (Templo del Agua) with the King's Bath, the Rock Fountain, the
// Manyaraki canal along the foot of the hill, and the Inkamisana with its
// carved rock face and the Upper and Lower Misana fountains
// (../water/inkamisana.mjs). Values from src/shared/params/sites/ollantaytambo/water.js, places
// from the traced layer data/sites/ollantaytambo/features/waterworks.geojson.
//
// The Princess complex is laid out in the frame of its fountain wall: u
// metres along the wall to the north-east, v metres out of the fountains'
// faces (south-east), heights above sea level. It stands on its own ground
// patch, cut into the near terrain (`holes`, ./terrain.mjs), so that the
// court, the terrace behind the wall, the sunk basins and the paved canal
// keep their edges. Ground cells under the open basins and channels are
// dropped and the paving round them covers the cut.

import * as THREE from 'three';
import { LANDCOVER, TOWN, WATER, values } from '../../../src/shared/params/index.js';
import { inRing, loadFeatures, ringDistance } from '../features.mjs';
import { prism } from '../temple/stone.mjs';
import { boxIn, landing, localFrame, plateIn, polyline, sheet, slab, splash, splitAt, trapezoid } from '../water/shapes.mjs';
import { inkamisanaParts } from '../water/inkamisana.mjs';
import { collector, nearNormalAt } from './temple.mjs';
import { loadTerrain, NEAR, nearHeightAt } from './terrain.mjs';

/** The feature layer this part builds (the surveyed structures leave it alone). */
export const WATER_LAYER = 'waterworks';

const W = values(WATER);
const A = W.albedo;
const ARTICLE = 'water-works-of-temple-hill';
const STEP = 0.5; // ground patch spacing (m)
const G = 9.81;

const smooth = (t) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };
const lerp = (a, b, t) => a + (b - a) * t;
const mix3 = (a, b, t) => [0, 1, 2].map((k) => lerp(a[k], b[k], t));
const scale3 = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const mul3 = (c, d) => [c[0] * d[0], c[1] * d[1], c[2] * d[2]];
function noise(a, b, seed = 0) {
  const h = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7 + seed * 74.7) * 43758.5453; return s - Math.floor(s); };
  const i = Math.floor(a), j = Math.floor(b), fa = a - i, fb = b - j;
  const sa = fa * fa * (3 - 2 * fa), sb = fb * fb * (3 - 2 * fb);
  return lerp(lerp(h(i, j), h(i + 1, j), sa), lerp(h(i, j + 1), h(i + 1, j + 1), sa), sb);
}
/** Distance outside an axis-aligned rectangle [u0, u1] × [v0, v1] (0 inside). */
const rectDist = (u, v, [u0, u1], [v0, v1]) => Math.hypot(Math.max(u0 - u, 0, u - u1), Math.max(v0 - v, 0, v - v1));

/** Inline feature-table entry for pieces the layer does not trace one by one. */
const entry = (key, label, evidence, source, ref, extra = {}) => ({ key: `water:${key}`, label, kind: 'stone', evidence, source, ref, ...extra });

/** Initial speed of a sheet that falls `drop` while moving `throwDist` out. */
const speedFor = (throwDist, drop) => throwDist / Math.sqrt((2 * drop) / G);

export function waterParts() {
  const terrain = loadTerrain();
  const F = loadFeatures();
  const feat = (id) => {
    const f = F.features.find((x) => x.key === `${WATER_LAYER}:${id}`);
    if (!f) throw new Error(`water: feature ${WATER_LAYER}:${id} missing`);
    return f;
  };
  const key = (id) => `${WATER_LAYER}:${id}`;

  const stone = collector(); // dressed and fieldstone, paving, channels
  const house = collector(); // the Fountain House walls
  const water = collector(); // sheets, standing water, splashes
  const cuts = []; // (x, z) => true where the ground patch drops its cells
  const flats = []; // ground edits: { at(x, z) => { h, w } | null }

  const andesite = A.andesite, fs = A.fieldstone, flag = A.flagstone;
  const wetStone = (c) => mul3(scale3(c, A.wet), [0.92, 1.0, 0.9]);
  const footDirt = (c, y0) => (x, y) => scale3(c, 0.82 + 0.18 * smooth((y - y0) / 0.5));

  // --- The Princess complex --------------------------------------------------
  const pf = feat('princess-fountain');
  const P = localFrame(pf.points[0], pf.attr('facing') - 90);
  const S = P.S;
  const Lc = terrain.ground.heightAt(P.xz(3.5, 1.6).x, P.xz(3.5, 1.6).z); // court
  const Lb = Lc - 0.25; // basin floors
  const Lt = Lb + 1.75; // terrace behind the wall
  const wallTop = Lb + 1.9;
  const court = { u: [-2.9, 9.9], v: [-0.8, 3.7] };
  const paved = { u: [-2.3, 9.3], v: [0, 3.2] };

  // A fountain: block, spout, sheet, basin. `carved` makes the Princess
  // Fountain's stepped frames; the block's front is at v = 0.
  const fountain = ({ u, F: Fr = P, floor, faceW = 0, top = 0, lip = 0, slotW = 0, sheetD = 0, drop = 0, throwDist = 0, depth = 0, basin, carved = false, fkey, running = true, rim = 0.12, basinOnly = false }) => {
    const [bw, bd, bh] = basin; // inner width, depth out, rim height
    const half = faceW / 2;
    const recess = carved ? 3 * W.princess.frames[2] : 0; // the panel lies this far behind the face
    const nPanel = -recess;
    const [ptop, pfoot] = W.princess.panel;
    const inPanel = (s, t) => carved ? Math.abs(s) < lerp(pfoot / 2, ptop / 2, Math.min(1, Math.max(0, t / lip))) + 0.02 && t < lip + 0.02 : Math.abs(s) < slotW / 2 + 0.06 && t < lip;
    const bodyColour = (x, y, z) => {
      const { u: uu, v: vv } = Fr.uv(x, z);
      const s = uu - u, t = y - floor;
      if (running && vv > nPanel - 0.01 && inPanel(s, t)) return mix3(wetStone(andesite), [0.06, 0.07, 0.05], 0.25);
      if (running && t > lip - 0.01 && Math.abs(s) < slotW / 2 + 0.01) return wetStone(andesite);
      return scale3(andesite, (0.9 + 0.12 * noise(x * 3.1, y * 3.1, 7)) * (0.86 + 0.14 * smooth((t - bh) / 0.4)));
    };
    // Body to the notch floor, caps either side of the notch.
    const ys = [lip - 0.3, lip - 0.15, lip - 0.05].filter((y) => y > 0);
    const sb = (a, b) => [u + a, u + b];
    if (!basinOnly) {
    stone.add(boxIn(Fr, sb(-half, half), [floor - 0.35, floor + lip], [nPanel - depth, nPanel], 0.008, { step: 0.1, ys: ys.map((y) => y + 0.35) }), bodyColour, fkey);
    stone.add(boxIn(Fr, sb(-half, -slotW / 2), [floor + lip, floor + top], [nPanel - depth, nPanel], 0.008, { step: 0.1 }), bodyColour, fkey);
    stone.add(boxIn(Fr, sb(slotW / 2, half), [floor + lip, floor + top], [nPanel - depth, nPanel], 0.008, { step: 0.1 }), bodyColour, fkey);
    if (carved) {
      // Two stepped frames round a trapezoidal panel, each band one step
      // (frames[2]) proud of the next: three plates, each the face minus
      // an outline open at the foot and cut by the notch at the head.
      const d = W.princess.frames[2], sl = slotW / 2, tb = -0.3;
      const stepped = (s0, shoulder, ds, dt, head) => {
        const out = [[s0, tb], [s0, shoulder]];
        let s = s0, t = shoulder;
        for (let k = 0; k < W.princess.frames[1]; k++) { s -= ds; out.push([s, t]); if (k < W.princess.frames[1] - 1) { t += dt; out.push([s, t]); } }
        out.push([s, head], [sl, head]);
        return out;
      };
      const outlines = [
        [[pfoot / 2 + 0.005, tb], [pfoot / 2, 0], [ptop / 2, lip], [sl, lip]], // the panel
        stepped(0.54, 0.98, 0.07, 0.1, 1.41), // inner frame
        stepped(0.68, 0.92, 0.07, 0.12, 1.48), // outer frame
      ];
      outlines.forEach((o, k) => {
        for (const side of [1, -1]) {
          const pts = [...o, [sl, top], [half, top], [half, tb]].map(([s, t]) => [u + side * s, floor + t]);
          stone.add(plateIn(Fr, pts, nPanel + k * d, d), (x, y, z) => scale3(bodyColour(x, y, z), 1.02), fkey);
        }
      });
    }
    // Water: a film on the notch floor, the sheet, a film on the basin floor and a splash.
    const out = Fr.f;
    if (running) {
      const lipP = Fr.S(u, floor + lip + sheetD / 2, nPanel);
      water.add(boxIn(Fr, sb(-slotW / 2 + 0.004, slotW / 2 - 0.004), [floor + lip, floor + lip + sheetD], [nPanel - depth * 0.6, nPanel + 0.005], 0.003, { step: 0.2 }), A.water, fkey);
      const v0 = speedFor(throwDist, drop);
      water.add(sheet({ lip: lipP, out, width: slotW * 0.95, thick: sheetD, v0, drop: lip + sheetD / 2 - 0.012 }), A.jet, fkey);
      const land = landing(lipP, out, v0, lip + sheetD / 2 - 0.012);
      water.add(splash(land, 0.075, 0.035, u * 3), A.foam, fkey);
    }
    }
    // Basin: floor slab, side and front slabs, the drain.
    const bu = [u - bw / 2 - rim, u + bw / 2 + rim], bv = [nPanel, bd + rim];
    stone.add(boxIn(Fr, bu, [floor - 0.12, floor], bv, 0.01, { step: 0.2 }), running ? wetStone(scale3(andesite, 0.9)) : scale3(andesite, 0.85), fkey);
    const slabC = (x, y) => (running && y < floor + 0.08 ? wetStone(andesite) : scale3(andesite, 0.92));
    stone.add(boxIn(Fr, [u - bw / 2 - rim, u - bw / 2], [floor - 0.05, floor + bh], [0, bd + rim], 0.015, { step: 0.2 }), slabC, fkey);
    stone.add(boxIn(Fr, [u + bw / 2, u + bw / 2 + rim], [floor - 0.05, floor + bh], [0, bd + rim], 0.015, { step: 0.2 }), slabC, fkey);
    stone.add(boxIn(Fr, [u - bw / 2, u + bw / 2], [floor - 0.05, floor + bh], [bd, bd + rim], 0.015, { step: 0.2 }), slabC, fkey);
    if (running && !basinOnly) {
      water.add(boxIn(Fr, [u - bw / 2 + 0.002, u + bw / 2 - 0.002], [floor - 0.01, floor + 0.008], [nPanel + 0.002, bd - 0.002], 0.002, { step: 0.3 }), A.water, fkey);
      // The drain: an orifice at the front corner of the floor.
      stone.add(boxIn(Fr, [u - bw / 2 + 0.05, u - bw / 2 + 0.14], [floor + 0.008, floor + 0.012], [bd - 0.14, bd - 0.05], 0.002, { step: 0.2 }), [0.015, 0.015, 0.015], fkey);
    }
    // The ground under the open basin is cut away; the paving covers the rim of the cut.
    cuts.push((x, z) => { const q = Fr.uv(x, z); return rectDist(q.u, q.v, bu, [bv[0] - 0.3, bv[1]]) < 0.5; });
    return { bu, bv };
  };

  const princess = fountain({
    u: 0, floor: Lb, faceW: W.princess.face[0], top: W.princess.face[1], lip: W.spout.drop + W.spout.sheet / 2, slotW: W.spout.width,
    sheetD: W.spout.sheet, drop: W.spout.drop, throwDist: W.spout.throw, depth: W.princess.depth, basin: W.princess.basin, carved: true, fkey: key('princess-fountain'),
  });
  const uf = feat('upper-fountain');
  const uU = P.uv(uf.points[0].x, uf.points[0].z).u;
  const [usW, usD, usDrop, usThrow] = W.upper.spout;
  const upper = fountain({
    u: uU, floor: Lb, faceW: 1.0, top: usDrop + usD / 2 + 0.14, lip: usDrop + usD / 2, slotW: usW, sheetD: usD, drop: usDrop, throwDist: usThrow,
    depth: 0.7, basin: W.upper.basin, fkey: key('upper-fountain'),
  });

  // The fountain wall: fieldstone in clay mortar, the blocks set in it.
  const wallKey = entry('princess-wall', 'Fieldstone wall of the Princess Fountain', 'inferred', 'protzen2014',
    'Fieldstone in clay mortar meets the block\'s upper corners in photographs; height and length a choice', { pattern: 'fieldstone' });
  const fsC = (x, y, z) => scale3(footDirt(fs, Lc)(x, y), 0.9 + 0.2 * noise(x * 1.7, z * 1.7 + y, 3));
  const pw = W.princess.face[0] / 2;
  const wallPieces = [[court.u[0], -pw], [pw, uU - 0.5], [uU + 0.5, court.u[1]]];
  for (const [a, b] of wallPieces) stone.add(boxIn(P, [a, b], [Lb - 0.5, wallTop], [-0.8, 0], 0.03, { step: 0.3 }), fsC, wallKey);
  stone.add(boxIn(P, [-pw, pw], [Lb + W.princess.face[1], wallTop], [-0.8, -0.25], 0.03, { step: 0.3 }), fsC, wallKey);
  stone.add(boxIn(P, [uU - 0.5, uU + 0.5], [Lb + usDrop + usD / 2 + 0.14, wallTop], [-0.8, -0.2], 0.03, { step: 0.3 }), fsC, wallKey);
  // Side walls of the court and the low front wall with its narrow entrance.
  const courtKey = entry('princess-court-walls', 'Walls of the Princess Fountain court', 'choice', 'protzen2014',
    'Inca fountains stand in a small enclosed space with a narrow entrance (MacLean, via Protzen ch. 3); walls a choice', { pattern: 'fieldstone' });
  const groundOut = Math.min(...[-1.5, 1, 3.5, 6, 9].map((u) => terrain.ground.heightAt(P.xz(u, 4.4).x, P.xz(u, 4.4).z)));
  stone.add(boxIn(P, [court.u[0], paved.u[0]], [Lc - 0.6, Lc + 1.1], [0, court.v[1]], 0.03, { step: 0.3 }), fsC, courtKey);
  stone.add(boxIn(P, [paved.u[1], court.u[1]], [Lc - 0.6, Lc + 1.1], [0, court.v[1]], 0.03, { step: 0.3 }), fsC, courtKey);
  const gate = [-0.6, 0.6];
  stone.add(boxIn(P, [paved.u[0], gate[0]], [Math.min(groundOut, Lc) - 0.4, Lc + 0.15], [paved.v[1], court.v[1]], 0.03, { step: 0.3 }), fsC, courtKey);
  stone.add(boxIn(P, [gate[1], paved.u[1]], [Math.min(groundOut, Lc) - 0.4, Lc + 0.15], [paved.v[1], court.v[1]], 0.03, { step: 0.3 }), fsC, courtKey);
  // Paving of the court, round the basins; threshold and a step at the entrance.
  const pavingKey = entry('princess-paving', 'Paving of the Princess Fountain court', 'inferred', 'protzen2014',
    'Fountain floors are paved in the comparative record (Machu Picchu, Tipón); stones a choice', { pattern: 'paving' });
  const flagC = (x, y, z) => scale3(flag, 0.9 + 0.2 * noise(x * 2.3, z * 2.3, 11));
  const pave = (F2, [u0, u1], [v0, v1], top, k = pavingKey) => { if (u1 - u0 > 0.02 && v1 - v0 > 0.02) stone.add(boxIn(F2, [u0, u1], [top - 0.12, top], [v0, v1], 0.008, { step: 0.4 }), flagC, k); };
  pave(P, [paved.u[0], princess.bu[0]], paved.v, Lc);
  pave(P, princess.bu, [princess.bv[1], paved.v[1]], Lc);
  pave(P, [princess.bu[1], upper.bu[0]], paved.v, Lc);
  pave(P, upper.bu, [upper.bv[1], paved.v[1]], Lc);
  pave(P, [upper.bu[1], paved.u[1]], paved.v, Lc);
  pave(P, gate, [paved.v[1], court.v[1]], Lc);
  const stepTop = (Lc + Math.max(groundOut, Lc - 0.6)) / 2;
  stone.add(boxIn(P, [gate[0] - 0.05, gate[1] + 0.05], [stepTop - 0.25, stepTop], [court.v[1], court.v[1] + 0.4], 0.02, { step: 0.3 }), flagC, pavingKey);

  // --- The Manyaraki canal and the buried feeds -------------------------------
  const C = values(WATER).channels;
  const [mainW, mainD] = C.feed[0];
  const canalF = feat('manyaraki-canal');
  const canalLine = polyline(canalF.points);
  const slate = A.slate, green = A.greenAndesite;
  // The patch (defined below) must be known to choose each segment's build.
  const snap = (v, o, up) => o + (up ? Math.ceil((v - o) / NEAR.step) : Math.floor((v - o) / NEAR.step)) * NEAR.step;
  // The patch: near-mesh cells round the complex, less those south-west of
  // the Fountain House that the Pumatallis terraces' ground reaches into.
  const BOX = { x0: snap(-240, NEAR.x0, false), x1: snap(-187.5, NEAR.x0, true), z0: snap(-157.5, NEAR.z0, false), z1: snap(-105, NEAR.z0, true) };
  const ST = NEAR.step;
  const ncx = Math.round((BOX.x1 - BOX.x0) / ST), ncz = Math.round((BOX.z1 - BOX.z0) / ST);
  const cellIn = (c, r) => {
    if (c < 0 || r < 0 || c >= ncx || r >= ncz) return false;
    const x = BOX.x0 + (c + 0.5) * ST, z = BOX.z0 + (r + 0.5) * ST;
    return !((x < -225 && z < -150) || (x < -232.5 && z < -142.5));
  };
  const outsideCells = [];
  for (let r = -1; r <= ncz; r++) for (let c = -1; c <= ncx; c++) if (!cellIn(c, r)) outsideCells.push([BOX.x0 + c * ST, BOX.z0 + r * ST]);
  const EDGE = 5;
  const edgeWeight = (x, z) => {
    let d = Infinity;
    for (const [cx, cz] of outsideCells) {
      const dx = Math.max(cx - x, 0, x - cx - ST), dz = Math.max(cz - z, 0, z - cz - ST);
      if (dx < EDGE && dz < EDGE) d = Math.min(d, Math.hypot(dx, dz));
    }
    return smooth(Math.min(d, EDGE) / EDGE);
  };
  const holes = [];
  for (let r = 0; r < ncz; r++) {
    for (let c = 0; c < ncx;) {
      if (!cellIn(c, r)) { c++; continue; }
      let e = c;
      while (e < ncx && cellIn(e, r)) e++;
      holes.push({ x0: BOX.x0 + c * ST, x1: BOX.x0 + e * ST, z0: BOX.z0 + r * ST, z1: BOX.z0 + (r + 1) * ST });
      c = e;
    }
  }
  const inside = (p) => p.x > BOX.x0 && p.x < BOX.x1 && p.z > BOX.z0 && p.z < BOX.z1 && edgeWeight(p.x, p.z) >= 1;
  // Floors: fixed in the court's terrace, else 5 cm above the ground drawn,
  // then made to fall downstream all the way (at least 0.4 %).
  const nPts = canalLine.pts.length;
  const T0 = Lt + 0.02; // channel head flush with the terrace at the split
  const floors = canalLine.pts.map((p, i) => (inside(p) ? null : nearHeightAt(p.x, p.z) + 0.05));
  floors[nPts - 1] = T0 - mainD;
  for (let i = nPts - 2; i >= 0; i--) {
    const need = floors[i + 1] + (floors[i] === null ? C.slope : 0.004) * canalLine.seg[i].l;
    floors[i] = floors[i] === null ? need : Math.max(floors[i], need);
  }
  const canalKey = key('manyaraki-canal');
  const waterKey = entry('canal-water', 'Water in the Manyaraki canal', 'inferred', 'doranThesis', 'Channels run about half full (Doran computed capacities at 50–80 % depth)');
  const canalSegs = [];
  canalLine.seg.forEach((sg, i) => {
    const a = canalLine.pts[i], b = canalLine.pts[i + 1];
    const pavedSeg = inside(a) && inside(b);
    const f = (s) => lerp(floors[i], floors[i + 1], s / sg.l);
    const frame = (s, o, y) => { const q = canalLine.at(i, s, o); return [q.x, y, q.z]; };
    const run = (o0, o1, foot, top, colour, k, step = 0.5) => stone.add(prism(0, sg.l, { frame, foot, top, outer: () => o1, inner: () => o0, step, rise: 0.4 }), colour, k);
    const w2 = mainW / 2, t = pavedSeg ? 0.06 : 0.25;
    run(-w2 - t, w2 + t, (s) => f(s) - 0.08, f, i >= nPts - 3 ? green : slate, canalKey);
    const wallC = pavedSeg ? scale3(slate, 1.1) : fsC;
    const wallK = pavedSeg ? canalKey : entry('canal-walls', 'Fieldstone banks of the Manyaraki canal', 'choice', 'doranThesis', 'Lined with slate on three sides (Doran); built up in fieldstone where it runs above the ground (choice)', { pattern: 'fieldstone' });
    run(w2, w2 + t, (s) => f(s) - (pavedSeg ? 0.08 : 0.6), (s) => f(s) + mainD + (pavedSeg ? 0 : 0.04), wallC, wallK);
    run(-w2 - t, -w2, (s) => f(s) - (pavedSeg ? 0.08 : 0.6), (s) => f(s) + mainD + (pavedSeg ? 0 : 0.04), wallC, wallK);
    if (pavedSeg) {
      run(w2 + t, 1.1, (s) => f(s) + mainD - 0.12, (s) => f(s) + mainD, flagC, pavingKey);
      run(-1.1, -w2 - t, (s) => f(s) + mainD - 0.12, (s) => f(s) + mainD, flagC, pavingKey);
    }
    water.add(prism(0, sg.l, { frame, foot: (s) => f(s) - 0.02, top: (s) => f(s) + mainD * 0.5, outer: () => w2 - 0.003, inner: () => -w2 + 0.003, step: 0.6, rise: 1 }), A.water, waterKey);
    canalSegs.push({ i, pavedSeg, f });
  });
  const canalTopAt = (x, z) => {
    const n = canalLine.nearest(x, z);
    const sg = canalSegs[n.i];
    return { ...n, paved: sg.pavedSeg, top: sg.f(n.s) + mainD };
  };
  cuts.push((x, z) => { const n = canalTopAt(x, z); return n.paved && n.d < mainW / 2 + 0.5; });
  // Buried feeds: a line of cover slabs over each, and the box where they split.
  const coverKey = entry('feed-covers', 'Cover slabs of the buried feeds', 'inferred', 'doranThesis', 'Buried channels are slab-lined on four sides (Doran); their line on the terrace a choice');
  for (const id of ['princess-feed', 'upper-feed']) {
    const pl = polyline(feat(id).points);
    pl.seg.forEach((sg, i) => {
      const n = Math.max(1, Math.round(sg.l / 0.6));
      for (let k = 0; k < n; k++) {
        const s0 = (sg.l * k) / n + 0.01, s1 = (sg.l * (k + 1)) / n - 0.01;
        const frame = (s, o, y) => { const q = pl.at(i, s, o); return [q.x, y, q.z]; };
        stone.add(prism(s0, s1, { frame, foot: () => Lt - 0.1, top: () => Lt + 0.03 + 0.01 * noise(k, i, 5), outer: () => 0.2, inner: () => -0.2, step: 0.6, rise: 1 }), scale3(fs, 1.05 + 0.15 * noise(k * 1.3, i, 2)), coverKey);
      }
    });
  }
  {
    const q = P.uv(canalLine.pts.at(-1).x, canalLine.pts.at(-1).z);
    stone.add(boxIn(P, [q.u - 0.4, q.u + 0.4], [Lt - 0.1, Lt + 0.06], [q.v - 0.4, q.v + 0.4], 0.02, { step: 0.4 }), scale3(fs, 1.1), coverKey);
  }

  // --- The Fountain House and the King's Bath -------------------------------
  const fh = feat('fountain-house');
  const ring = fh.ring.map((p) => P.uv(p.x, p.z));
  const hu = [Math.min(...ring.map((q) => q.u)), Math.max(...ring.map((q) => q.u))];
  const hv = [Math.min(...ring.map((q) => q.v)), Math.max(...ring.map((q) => q.v))];
  const hc = P.xz((hu[0] + hu[1]) / 2, (hv[0] + hv[1]) / 2);
  const Fh = terrain.ground.heightAt(hc.x, hc.z);
  const TH = 0.75, base = 1.1, height = 3.3;
  const plaster = values(TOWN).albedo.plaster[0];
  const fhKey = key('fountain-house');
  const foundKey = entry('fountain-house-foundation', 'Stone foundation of the Fountain House', 'sourced', 'protzen2014',
    'Ch. 15: adobe on foundations of semi-dressed stone; height a choice', { pattern: 'fieldstone' });
  const plasterC = (x, y, z) => scale3(plaster, (0.92 + 0.1 * noise(x * 0.8, z * 0.8 + y * 0.5, 4)) * (y < Fh + base + 0.6 ? 0.9 : 1));
  const foundC = (x, y, z) => scale3(footDirt(scale3(fs, 1.12), Fh)(x, y), 0.9 + 0.2 * noise(x * 1.7, z * 1.7 + y, 8));
  // A wall in frame Fw from u0 to u1 (its outer face at v = 0, looking +v),
  // with double-framed niches holding a window, and doors.
  const houseWall = (Fw, [u0, u1], { niches = [], doors = [] }) => {
    const y0 = Fh - 0.45, y1 = Fh + height;
    const rect = [[u0, y0], [u1, y0], [u1, y1], [u0, y1]];
    const door = (at) => trapezoid(at, 0.95, 0.8, Fh, Fh + 2.0);
    const layers = [
      [[-0.12, 0], niches.map((at) => trapezoid(at, 1.3, 1.1, Fh, Fh + 2.35))],
      [[-0.24, -0.12], niches.map((at) => trapezoid(at, 1.0, 0.85, Fh, Fh + 2.15))],
      [[-TH, -0.24], niches.map((at) => trapezoid(at, 0.5, 0.42, Fh + 1.0, Fh + 1.7))],
    ];
    for (const [vv, holes] of layers) {
      const g = slab(Fw, rect, [...holes, ...doors.map(door)], vv, 0.5);
      const [lo, hi] = splitAt(g, Fh + base);
      if (lo) house.add(lo, foundC, foundKey);
      if (hi) house.add(hi, plasterC, fhKey);
    }
  };
  {
    const front = localFrame(P.xz(0, hv[1]), pf.attr('facing') - 90);
    houseWall(front, [hu[0], hu[1]], { niches: [hu[0] + 1.8, hu[1] - 1.8], doors: [(hu[0] + hu[1]) / 2] });
    const back = localFrame(P.xz(0, hv[0]), pf.attr('facing') + 90);
    houseWall(back, [-hu[1], -hu[0]], {});
    const ne = localFrame(P.xz(hu[1], hv[1]), pf.attr('facing') - 180);
    houseWall(ne, [TH, hv[1] - hv[0] - TH], { niches: [(hv[1] - hv[0]) / 2] });
    const sw = localFrame(P.xz(hu[0], hv[0]), pf.attr('facing'));
    houseWall(sw, [TH, hv[1] - hv[0] - TH], {});
  }
  // The King's Bath against the inside of the back wall, a step below the floor.
  const kb = feat('kings-bath');
  const kq = P.uv(kb.points[0].x, kb.points[0].z);
  const KP = localFrame(P.xz(0, kq.v + 0.35), pf.attr('facing') - 90);
  const kbDrop = kb.attr('drop'), kbFloor = Fh - 0.3;
  const kings = fountain({
    F: KP, u: kq.u, floor: kbFloor, faceW: 1.0, top: kbDrop + 0.15, lip: kbDrop + 0.01, slotW: kb.attr('spoutWidth'), sheetD: 0.015, drop: kbDrop, throwDist: 0.35,
    depth: 0.34, basin: [0.95, 0.6, 0.38], fkey: key('kings-bath'),
  });
  // Its paved floor, round the basin.
  const fhPave = entry('fountain-house-floor', 'Paved floor round the King\'s Bath', 'choice', null, 'A paved fountain floor, as at the Princess Fountain', { pattern: 'paving' });
  {
    const iu = [hu[0] + TH, hu[1] - TH];
    pave(KP, [iu[0], kings.bu[0]], [-0.32, 1.9], Fh, fhPave);
    pave(KP, kings.bu, [kings.bv[1], 1.9], Fh, fhPave);
    pave(KP, [kings.bu[1], iu[1]], [-0.32, 1.9], Fh, fhPave);
  }

  // --- The Rock Fountain ------------------------------------------------------
  const rf = feat('rock-fountain');
  const rq = P.uv(rf.points[0].x, rf.points[0].z);
  const [nJets, jetW, jetDrop] = W.rockFountain;
  const apronTop = terrain.ground.heightAt(P.xz(rq.u, rq.v + 1).x, P.xz(rq.u, rq.v + 1).z);
  const Lr = apronTop - 0.22;
  const rfKey = key('rock-fountain');
  {
    const ru = [rq.u - 1.3, rq.u + 1.3], rv = [rq.v - 1.7, rq.v];
    const rockC = (x, y, z) => scale3(mix3(andesite, A.rock, 0.35), (0.85 + 0.2 * noise(x * 2.3, z * 2.3 + y, 21)) * (0.85 + 0.15 * smooth((y - Lr - 0.2) / 0.5)));
    const W0 = ru[1] - ru[0], H0 = Lr + jetDrop - (Lr - 0.3), D0 = rv[1] - rv[0];
    const rough = (x, y, z) => {
      const k = smooth((H0 - 0.08 - y) / 0.3); // the cut top stays flat
      const nx = 0.09 * (noise(y * 1.9, z * 1.9, 31) - 0.5) * k, nz = 0.09 * (noise(x * 1.9, y * 1.9, 37) - 0.5) * k;
      // Swelling sides: the rock bulges at mid-height.
      const bulge = 0.08 * Math.sin((Math.PI * y) / H0) * k;
      const sx = x < W0 / 2 ? -bulge : bulge, sz = z < D0 / 2 ? -bulge : bulge;
      return [x + nx + sx, y, z + nz + sz];
    };
    stone.add(boxIn(P, ru, [Lr - 0.3, Lr + jetDrop], rv, 0.12, { step: 0.15, warp: rough }), rockC, rfKey);
    // The three channels cut in its top: ridges between them, the spout lips at the front.
    const xs = Array.from({ length: nJets }, (_, k) => rq.u + (k - (nJets - 1) / 2) * 0.6);
    const edges = [ru[0] + 0.12, ...xs.flatMap((x) => [x - jetW / 2, x + jetW / 2]), ru[1] - 0.12];
    for (let k = 0; k < edges.length; k += 2) stone.add(boxIn(P, [edges[k], edges[k + 1]], [Lr + jetDrop - 0.02, Lr + jetDrop + 0.1], [rv[0] + 0.15, rv[1] - 0.05], 0.015, { step: 0.15 }), rockC, rfKey);
    const v0 = speedFor(0.3, jetDrop);
    for (const x of xs) {
      const lipP = S(x, Lr + jetDrop + 0.008, rv[1] - 0.05);
      water.add(boxIn(P, [x - jetW / 2 + 0.003, x + jetW / 2 - 0.003], [Lr + jetDrop - 0.005, Lr + jetDrop + 0.016], [rv[0] + 0.2, rv[1] - 0.045], 0.002, { step: 0.3 }), A.water, rfKey);
      water.add(sheet({ lip: lipP, out: P.f, width: jetW * 0.9, thick: 0.014, v0, drop: jetDrop - 0.004 }), A.jet, rfKey);
      water.add(splash(landing(lipP, P.f, v0, jetDrop - 0.004), 0.06, 0.03, x * 7), A.foam, rfKey);
    }
    // Basin in front, sunk; apron round it.
    const RP = localFrame(P.xz(0, rv[1]), pf.attr('facing') - 90);
    const rb = fountain({ F: RP, u: rq.u, floor: Lr, basin: [2.0, 0.7, 0.3], fkey: rfKey, basinOnly: true });
    water.add(boxIn(RP, [rq.u - 0.998, rq.u + 0.998], [Lr - 0.01, Lr + 0.01], [0.002, 0.698], 0.002, { step: 0.3 }), A.water, rfKey);
    const apronKey = entry('rock-fountain-apron', 'Paving round the Rock Fountain', 'choice', null, 'As at the Princess Fountain', { pattern: 'paving' });
    pave(RP, [rq.u - 2.2, rb.bu[0]], [-0.8, 2.0], apronTop, apronKey);
    pave(RP, [rb.bu[1], rq.u + 2.2], [-0.8, 2.0], apronTop, apronKey);
    pave(RP, rb.bu, [rb.bv[1], 2.0], apronTop, apronKey);
  }

  // --- Ground patch -------------------------------------------------------------
  const hRing = fh.ring;
  const groundAt = (x, z) => {
    let h = terrain.ground.heightAt(x, z);
    const w = edgeWeight(x, z);
    if (w < 1) h = lerp(nearHeightAt(x, z), h, w);
    if (w <= 0) return h;
    const { u, v } = P.uv(x, z);
    const set = (target, d, blend) => { h = lerp(h, target, w * (1 - smooth(d / blend))); };
    // The terrace behind the fountain wall, the court, the Fountain House floor.
    set(Lt - 0.02, rectDist(u, v, [court.u[0] - 1, court.u[1] + 3], [-7, -0.8]), 3);
    set(Lc - 0.04, rectDist(u, v, court.u, [-0.8, court.v[1] - 0.3]), 1.2);
    if (rectDist(u, v, court.u, [court.v[1] - 0.3, court.v[1] + 1.5]) === 0) h = Math.min(h, Math.min(groundOut, Lc - 0.15));
    set(Fh - 0.03, inRing(hRing, x, z) ? 0 : ringDistance(hRing, x, z), 3);
    set(apronTop - 0.04, rectDist(u, v, [rq.u - 2.2, rq.u + 2.2], [rq.v - 0.8, rq.v + 2.0]), 1.5);
    // Along the paved canal, level with its paving.
    const n = canalTopAt(x, z);
    if (n.paved) set(n.top - 0.03, Math.max(0, n.d - 1.1), 1.6);
    return h;
  };

  const groundPart = (() => {
    const nx = Math.round((BOX.x1 - BOX.x0) / STEP) + 1, nz = Math.round((BOX.z1 - BOX.z0) / STEP) + 1;
    const n = nx * nz;
    const pos = new Float32Array(n * 3), alb = new Float32Array(n * 3), ids = new Uint16Array(n);
    const courtKey2 = key('princess-court');
    const keys = [null, courtKey2, fhKey];
    const earth = values(LANDCOVER).albedo.bareSoil;
    for (let r = 0; r < nz; r++) {
      for (let c = 0; c < nx; c++) {
        const i = r * nx + c;
        const x = c === nx - 1 ? BOX.x1 : BOX.x0 + c * STEP, z = r === nz - 1 ? BOX.z1 : BOX.z0 + r * STEP;
        pos.set([x, groundAt(x, z), z], i * 3);
        const { u, v } = P.uv(x, z);
        ids[i] = inRing(hRing, x, z) ? 2 : rectDist(u, v, court.u, court.v) === 0 ? 1 : 0;
        // Trodden earth round the works, damp near the water, fading into the cover.
        const near = 1 - smooth((Math.min(rectDist(u, v, court.u, [-7, court.v[1]]), inRing(hRing, x, z) ? 0 : ringDistance(hRing, x, z)) - 1) / 8);
        const base = terrain.albedoAt(x, z, STEP, true);
        const j = 0.9 + 0.2 * noise(x * 1.9, z * 1.9, 13);
        alb.set(mix3(base, scale3(earth, j), 0.85 * near * edgeWeight(x, z)), i * 3);
      }
    }
    const index = [];
    const P3 = (k) => [pos[k * 3], pos[k * 3 + 2]];
    const cut = (a, b, cc) => {
      const [ax, az] = P3(a), [bx, bz] = P3(b), [cx, cz] = P3(cc);
      const mx = (ax + bx + cx) / 3, mz = (az + bz + cz) / 3;
      if (!cellIn(Math.floor((mx - BOX.x0) / ST), Math.floor((mz - BOX.z0) / ST))) return true;
      return cuts.some((f) => f(mx, mz));
    };
    for (let r = 0; r < nz - 1; r++) {
      for (let c = 0; c < nx - 1; c++) {
        const i = r * nx + c;
        if (!cut(i, i + nx, i + 1)) index.push(i, i + nx, i + 1);
        if (!cut(i + 1, i + nx, i + nx + 1)) index.push(i + 1, i + nx, i + nx + 1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(index), 1));
    g.computeVertexNormals();
    const nor = g.attributes.normal.array;
    const wt = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = pos[i * 3], z = pos[i * 3 + 2], w = (wt[i] = edgeWeight(x, z));
      if (w >= 1) continue;
      const m = nearNormalAt(terrain, x, z), q = [0, 1, 2].map((k) => lerp(m[k], nor[i * 3 + k], w));
      const l = Math.hypot(...q);
      nor.set(q.map((v) => v / l), i * 3);
    }
    // A skirt under the patch's outer edges hides hairline cracks against the near mesh.
    const sk = skirtEdges(g, alb, ids, (i) => wt[i] === 0);
    return { name: 'water-ground', label: 'Foot of Temple Hill', article: ARTICLE, evidence: 'measured', geometry: sk.geometry, albedo: sk.albedo,
      features: { keys, ids: sk.ids }, collide: 'ground', footprint: STEP * 0.4, bias: 0.05, sunTexture: { texel: 0.15, k: 2 }, surface: 'earth' };
  })();

  const misana = inkamisanaParts({ feat, key, entry, A, W, water, noise, article: ARTICLE });

  const solid = { surface: 'stone', collide: 'solid', article: ARTICLE };
  return {
    holes,
    groundAt,
    parts: [
      groundPart,
      { name: 'water-stone', label: 'Fountains of the Princess Fountain complex', evidence: 'inferred', ...stone.build(), ...solid,
        footprint: 0.05, bias: 0.01, sky: 0.5, atlas: { texel: 0.03, k: 2 }, smooth: 0.6 },
      { name: 'water-house', label: 'Fountain House (Templo del Agua)', evidence: 'choice', ...house.build(), ...solid, surface: 'plaster',
        footprint: 0.12, bias: 0.02, sky: 0.5, atlas: { texel: 0.06, k: 2 }, smooth: 1.0 },
      { name: 'water-water', label: 'Water of the fountains', evidence: 'inferred', ...water.build(), collide: false, article: ARTICLE,
        footprint: 0.02, bias: 0.005, sky: 0.3 },
      ...misana,
    ],
  };
}

/** Adds a 0.5 m skirt below the boundary edges of a mesh whose both ends pass `onEdge`. */
function skirtEdges(g, alb, ids, onEdge) {
  const pos = g.attributes.position.array, nor = g.attributes.normal.array, index = Array.from(g.index.array);
  const count = new Map();
  for (let t = 0; t < index.length; t += 3) {
    for (let k = 0; k < 3; k++) {
      const a = index[t + k], b = index[t + (k + 1) % 3];
      const kk = a < b ? `${a},${b}` : `${b},${a}`;
      const e = count.get(kk);
      if (e) e.n++; else count.set(kk, { n: 1, a, b });
    }
  }
  const edges = [...count.values()].filter((e) => e.n === 1 && onEdge(e.a) && onEdge(e.b));
  const n0 = pos.length / 3;
  const extra = new Map();
  const P = Array.from(pos), N = Array.from(nor), Al = Array.from(alb), I = Array.from(ids);
  const low = (i) => {
    if (!extra.has(i)) {
      extra.set(i, n0 + extra.size);
      P.push(pos[i * 3], pos[i * 3 + 1] - 0.5, pos[i * 3 + 2]); N.push(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]);
      Al.push(alb[i * 3], alb[i * 3 + 1], alb[i * 3 + 2]); I.push(ids[i]);
    }
    return extra.get(i);
  };
  for (const { a, b } of edges) { const la = low(a), lb = low(b); index.push(a, b, la, b, lb, la); }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
  out.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3));
  out.setIndex(new THREE.BufferAttribute(new Uint32Array(index), 1));
  return { geometry: out, albedo: new Float32Array(Al), ids: new Uint16Array(I) };
}
