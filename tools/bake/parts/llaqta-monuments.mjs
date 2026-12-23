// The temples of Machu Picchu's sacred core, stone by stone
// (../llaqta/ashlar.mjs, data/sites/machu-picchu/monuments/*.json): the
// Principal Temple with its Sacristy, the Temple of the Three Windows and
// the Torreón on its rock. The ground they stand on is their areas' plan's
// (../llaqta/plan.mjs).
//
// Roofs. The Principal Temple has none: its gables were never built and its
// inner faces were still being dressed (Bingham 1922; Cabada, Tomo II
// pp. 103-104). The Three Windows' wings end in gables with the thatch's
// slope, and a pillar on the plaza's side stands ready for a beam: a thatched
// gable roof, open to the plaza (Puelles, Tomo I p. 444). For the Torreón no
// source fixes a roof and its walls show no seat for one: left open, a
// choice (research/machu-picchu/2026-12-12-sacred-core-and-outcrops.md).

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { SITE_DATA } from '../../../src/shared/config.js';
import { MP_BUILDINGS, MP_TERRACES, TERRAIN, TOWN, values } from '../../../src/shared/params/index.js';
import { mix3, noise, scale3, smooth } from '../terraces.mjs';
import { chainFaces, rnd, stonesOf } from '../llaqta/ashlar.mjs';
import { carved } from '../llaqta/carved.mjs';
import { eaveHead, eaveSection, gableFrame, place, pole } from '../town/shapes.mjs';
import { gableRoof } from '../town/thatch.mjs';
import { collector } from './temple.mjs';
import { roofLook, SCENE_FRAME } from './town.mjs';

const GRANITE = values(MP_TERRACES).albedo.granite;
const ROCK = values(TERRAIN).cover.rockGranite; // rock as it lies, crusted: darker than the dressed stone
// One boulder, without the ledges' joints: grey granite with warm dark crusts
// that run down the face from its head and thin out below, their edges broad
// (photograph TS2 shows both).
const boulder = (x, y, z) => {
  const s = (x + z) * 0.8, crust = smooth((noise(s * 0.9, y * 0.35, 61) * 0.6 + noise(s * 2.7, y * 1.2, 62) * 0.4 - 0.22) / 0.6);
  const a = mix3([ROCK[0] * 1.14, ROCK[1] * 1.16, ROCK[2] * 1.2], [ROCK[0] * 0.86, ROCK[1] * 0.83, ROCK[2] * 0.78], crust);
  return scale3(a, 0.93 + 0.14 * noise(x * 4 + y * 3, z * 4 - y * 2, 63));
};
const { thatch: [, THATCH], timber: [TIMBER, UNDER] } = values(TOWN).albedo;
const ARTICLE = 'machu-picchu';
const DIR = `${SITE_DATA}/monuments`;

const load = () => (existsSync(DIR) ? readdirSync(DIR).filter((f) => f.endsWith('.json')).sort().map((f) => JSON.parse(readFileSync(`${DIR}/${f}`, 'utf8'))) : []);
const lerp = (a, b, t) => a + (b - a) * t;
/** Unevenness below the 12 cm at which the scan was read, a hand's breadth across. */
const relief = (u, y) => 0.05 * (noise(u * 2.6, y * 2.2, 71) - 0.5) + 0.03 * (noise(u * 6.5, y * 5.5, 72) - 0.5);

/** A grid of points (rows × columns, null where there is none) as a smooth surface; `flip` turns it over. */
function sheet(rows, flip = false) {
  const id = new Map(), pos = [], idx = [], far = (a, b) => Math.hypot(pos[3 * a] - pos[3 * b], pos[3 * a + 1] - pos[3 * b + 1], pos[3 * a + 2] - pos[3 * b + 2]) > 1e-4;
  const at = (j, i) => { const k = j * 10000 + i; if (!id.has(k)) { id.set(k, pos.length / 3); pos.push(...rows[j][i]); } return id.get(k); };
  for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i + 1 < rows[j].length; i++) {
    if (![rows[j][i], rows[j][i + 1], rows[j + 1][i], rows[j + 1][i + 1]].every(Boolean)) continue;
    const [a, b, c, d] = [at(j, i), at(j, i + 1), at(j + 1, i + 1), at(j + 1, i)];
    // Rows that end on one point (a rim) leave no slivers.
    for (const [p, q, r] of flip ? [[a, c, b], [a, d, c]] : [[a, b, c], [a, c, d]]) if (far(p, q) && far(q, r) && far(r, p)) idx.push(p, q, r);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * The rock's face under a chain's walls (tools/cast/plan/skirt.py), one
 * surface round their corners: of each skirt, out[j][i] metres out of the
 * face's line at height j and u i.
 */
function skirts(m, chain, list, rim) {
  const runs = chainFaces(m.chains[chain]), y0 = m.chains[chain].y0, DY = 0.12, DU = 0.12;
  const at = (a, t) => a[Math.max(0, Math.min(a.length - 1, t))];
  const outOf = (s, u, y) => {
    const i = Math.max(0, (u - s.u[0]) / s.u[2]), j = Math.max(0, (y - s.y[0]) / s.y[2]), i0 = Math.floor(i), j0 = Math.floor(j);
    if (j > s.out.length - 1) return null; // over the rock's head the wall itself
    return lerp(lerp(at(at(s.out, j0), i0), at(at(s.out, j0), i0 + 1), i - i0), lerp(at(at(s.out, j0 + 1), i0), at(at(s.out, j0 + 1), i0 + 1), i - i0), j - j0);
  };
  const columns = [], edge = []; // (y) -> point; the points along an overhanging `rim`, below which the face is cut away
  const S = [...list].sort((a, b) => +a.face.slice(3) - +b.face.slice(3)), IN = -0.35;
  S.forEach((s, k) => {
    const face = runs[+s.face.slice(3)].out, corner = S[k + 1] && +S[k + 1].face.slice(3) === +s.face.slice(3) + 1;
    const u0 = k ? 0 : s.u[0], u1 = Math.min(face.L, corner ? face.L : s.u[1]), n = Math.max(1, Math.round((u1 - u0) / DU));
    const point = (u, y, o) => { const p = face.at(u, y0, -o); return [p[0], y, p[2]]; };
    if (!k) columns.push((y) => point(u0, y, IN));
    for (let i = k ? 1 : 0; i <= n - (corner ? 1 : 0); i++) {
      const u = u0 + ((u1 - u0) * i) / n;
      const at = (y) => { const o = outOf(s, u, y); return point(u, y, o === null ? IN : o + relief(u + 20 * k, y)); }, low = rim && !k && u >= rim[0][0] ? along(rim, u) : null;
      if (low !== null) edge.push(at(low));
      columns.push(low === null ? at : (y) => at(Math.max(y, low)));
    }
    // Round the corner: out of both faces at once.
    if (corner) {
      const g = runs[+S[k + 1].face.slice(3)].out;
      const at = (y) => { const a = outOf(s, u1, y) ?? IN, b = outOf(S[k + 1], 0, y) ?? IN, p = face.at(face.L, y0, -a), q = g.at(0, y0, 0), r = g.at(0, y0, -b); return [p[0] + r[0] - q[0], y, p[2] + r[2] - q[2]]; }, low = rim && !k ? rim.at(-1)[1] : null;
      if (low !== null) edge.push(at(low));
      columns.push(low === null ? at : (y) => at(Math.max(y, low)));
    } else columns.push((y) => point(u1, y, IN));
  });
  const lo = Math.min(...S.map((s) => s.y[0])) - 0.36, hi = Math.max(...S.map((s) => s.y[1])) + DY, rows = [];
  for (let y = lo; y <= hi + 1e-6; y += DY) rows.push(columns.map((c) => c(y)));
  return { face: sheet(rows), edge };
}
const along = (list, u) => { let i = 1; while (i < list.length - 1 && u > list[i][0]) i++; const [a, b] = [list[i - 1], list[i]]; return lerp(a[1], b[1], Math.max(0, Math.min(1, (u - a[0]) / (b[0] - a[0])))); };

/**
 * The cave under a boulder (monuments/torreon-cave.json `cave`). Its frame:
 * u metres inwards from the mouth, v to the left of who enters, heights over
 * the floor. `edge`: the boulder's rim over the mouth, from its foot at the
 * left to its head at the right; from it the boulder's underside runs in to
 * the back wall: over the floor it stands `slope` × the distance from its
 * foot, `foot` metres left of the middle at the mouth and at the back, up to
 * `head`. Its fitted walls are the monument's chains.
 */
function cave(c, edge) {
  const [ix, iz] = c.in, at = (u, y, v) => [c.at[0] + ix * u + iz * v, c.floor + y, c.at[1] + iz * u - ix * v];
  const uv = ([x, , z]) => { const dx = x - c.at[0], dz = z - c.at[1]; return [dx * ix + dz * iz, dx * iz - dz * ix]; };
  const rough = (u, v, k, a) => a * (noise(u * 1.3 + k, v * 1.3, 81) - 0.5) + 0.4 * a * (noise(u * 4 + k, v * 4, 82) - 0.5);
  const under = (u, v) => {
    const q = Math.max(0, Math.min(1, u / c.back)), h = c.slope * (lerp(...c.foot, q) - v), top = lerp(...c.head, q);
    return Math.max(0, Math.min(h, top) - Math.max(0, 0.8 - Math.abs(h - top)) ** 2 / 3.2) + rough(u, v, 5, 0.12); // the two run into each other
  };
  // The rim goes on a little past the tower's corner, over the fitted wall beside the mouth.
  const [ue, ve] = uv(edge.at(-1)); edge = [...edge, at(ue + 0.05, edge.at(-1)[1] - c.floor - 0.12, ve - 0.4)];
  const n = edge.length - 1, IN = 28;
  const roof = Array.from({ length: IN + 1 }, (_, i) => edge.map((p, k) => {
    const [u0, v0] = uv(p), t = i / IN, u = lerp(u0, c.back, t), v = lerp(v0, lerp(c.foot[1] + 0.15, c.side - 0.35, k / n), smooth(Math.min(1, t * 1.6))), w = smooth(Math.min(1, (u - u0) / 1.1));
    return i ? at(u, lerp(p[1] - c.floor, under(u, v), w), v) : p;
  }));
  // The floor: a sill of rock before the mouth, then the chamber's, damp and uneven.
  const D = 0.2, floor = [];
  for (let u = -1; u <= c.back + 0.2; u += D) { const row = []; for (let v = -1.9; v <= c.foot[1] + 0.3; v += D) {
    const rim = smooth(Math.min(1, (u + 1) / 0.5)), y = lerp(-0.25, lerp(c.sill - c.floor + 0.02, 0, smooth(Math.max(0, Math.min(1, (u - 0.9) / 0.5)))), rim);
    row.push(at(u, y + rough(u, v, 0, 0.06), v));
  } floor.push(row); }
  // Stones carved from it in steps: profiles in v (falling, the way they climb) and height, between two planes across u.
  const solids = c.steps.map(({ u: [a, b], v, y }) => {
    const P = [], F = [], q = (...pts) => { const k = P.length; P.push(...pts); F.push(pts.map((_, i) => k + i)); };
    const B = 0.05, foot = -0.1; // the faces lean in a little
    y.forEach((h, i) => {
      const [l, r] = [v[i], v[i + 1]], below = i ? y[i - 1] : foot, L = (t) => l - B * (t - below), R = r, f = (t) => a + B * t, g = (t) => b - B * t * 0.5;
      const crest = i === y.length - 1 && y.length > 3 ? 0.22 : 0; // the last falls to the wall behind as rock left rough
      q(at(f(foot), foot, l), at(f(below), below, l), at(f(h), h, L(h)), at(f(h - crest), h - crest, R), at(f(foot), foot, R)); // the front
      q(at(g(foot), foot, R), at(g(h - crest), h - crest, R), at(g(h), h, L(h)), at(g(below), below, l), at(g(foot), foot, l)); // the back
      q(at(f(below), below, l), at(g(below), below, l), at(g(h), h, L(h)), at(f(h), h, L(h))); // the riser
      q(at(f(h), h, L(h)), at(g(h), h, L(h)), at(g(h - crest), h - crest, R), at(f(h - crest), h - crest, R)); // the tread
      if (i === y.length - 1) q(at(g(foot), foot, R), at(f(foot), foot, R), at(f(h - crest), h - crest, R), at(g(h - crest), h - crest, R));
    });
    return facets({ v: P, faces: F });
  });
  const boulders = (c.rocks ?? []).map((s) => {
    let g = new THREE.IcosahedronGeometry(1, 5); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const d = [p.getX(i), p.getY(i), p.getZ(i)], k = 0.86 + 0.28 * noise(d[0] * 1.7 + 3, d[1] * 1.5 + d[2] * 1.9, 83) + 0.06 * noise(d[0] * 6, d[1] * 5 + d[2] * 6, 84), box = Math.max(...d.map(Math.abs)) ** -0.45;
      p.setXYZ(i, s.at[0] + d[0] * k * box * s.r[0], s.y + d[1] * k * box * s.r[1], s.at[1] + d[2] * k * box * s.r[2]);
    }
    g.computeVertexNormals();
    return g;
  });
  return { rock: [sheet(roof, true), sheet(floor, true), ...boulders], carved: solids };
}

/** Rock standing inside the walls: a grid of heights, null off it. */
const mound = (s) => sheet(s.h.map((r, j) => r.map((y, i) => (y === null ? null : [s.box[0] + i * s.step, y, s.box[1] + j * s.step]))), true);

/** A carved stone's facets (tools/cast/plan/facets.py), cut small enough to carry the light: crisp between facets, each whole within itself. */
function facets({ v, faces }, most = 0.16) {
  const pos = [], idx = [];
  const P = v.map((p) => new THREE.Vector3(...p));
  for (const f of faces) {
    // (Vertices shared within a facet: its light runs over it instead of breaking at every cut.)
    const own = new Map(), at = (p) => {
      const k = `${p.x.toFixed(4)},${p.y.toFixed(4)},${p.z.toFixed(4)}`;
      if (!own.has(k)) { own.set(k, pos.length / 3); pos.push(p.x, p.y, p.z); }
      return own.get(k);
    };
    const split = (a, b, c) => {
      const l = [a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)], k = l.indexOf(Math.max(...l));
      if (l[k] <= most) { idx.push(at(a), at(b), at(c)); return; }
      const [p, q, r] = [[a, b, c], [b, c, a], [c, a, b]][k], m = p.clone().add(q).multiplyScalar(0.5);
      split(p, m, r); split(m, q, r);
    };
    for (let i = 1; i + 1 < f.length; i++) split(P[f[0]], P[f[i]], P[f[i + 1]]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function llaqtaMonuments() {
  const list = load();
  if (!list.length) return [];
  const col = collector(), rock = collector(), fine = collector();
  let stones = 0;
  for (const m of list) {
    const entry = { key: `llaqta:monument:${m.id}`, label: m.label, kind: 'building', evidence: m.evidence, source: m.source, ref: `${m.ref}. ${m.note}`, pattern: 'dressed' };
    if (m.facets) col.add(facets({ v: m.facets.v.map(([x, z, y]) => [x, y, z]), faces: m.facets.faces }), boulder, { ...entry, kind: 'rock', pattern: 'pecked' });
    if (m.carve) for (const g of carved(m.carve)) (m.pattern ? rock : fine).add(g, boulder, { ...entry, kind: 'rock', pattern: m.pattern ?? 'pecked' });
    if (m.chains) for (const s of stonesOf(m)) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(s.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(s.nor, 3));
      g.setIndex(s.idx);
      col.add(g, GRANITE.map((c) => c * s.tone), s.kind === 'field' ? { ...entry, key: `${entry.key}:field`, pattern: 'house' } : entry);
      stones++;
    }
    const bed = { key: `llaqta:monument-rock:${m.id}`, label: `Rock under the ${m.label}`, kind: 'rock', evidence: 'measured', source: m.source, ref: 'The granite the walls stand on, its surface read off the laser scan; where the scan does not reach its foot, inferred', pattern: 'pecked' };
    for (const c of new Set((m.skirts ?? []).map((s) => s.chain))) {
      const under = c === 0 && list.find((x) => x.cave?.under === m.id), { face, edge } = skirts(m, c, m.skirts.filter((s) => s.chain === c), under?.cave.rim);
      rock.add(face, boulder, bed);
      if (!under) continue;
      const own = { key: `llaqta:monument:${under.id}:rock`, label: under.label, kind: 'rock', evidence: under.evidence, source: under.source, ref: `${under.ref}. ${under.note}`, pattern: 'pecked' }, k = cave(under.cave, edge);
      for (const g of k.rock) rock.add(g, boulder, own);
      for (const g of k.carved) rock.add(g, () => scale3(GRANITE, 0.86), { ...own, key: `llaqta:monument:${under.id}:carved`, label: 'Stepped stones carved from the living rock' });
    }
    for (const s of m.mounds ?? []) rock.add(mound(s), boulder, { ...bed, key: `llaqta:monument-altar:${m.id}`, label: 'Carved rock inside the Torreón', ref: 'Its steps and planes from the 2009 laser scan, at 20 cm', pattern: 'pecked' });
  }
  console.log(`llaqta monuments: ${list.length}, ${stones} stones`);
  const R = rock.build();
  return [
    { name: 'llaqta-monuments', label: 'Temples of the sacred core', article: ARTICLE, evidence: 'measured', ...col.build(), surface: 'plaster', collide: 'solid',
      footprint: 0.4, bias: 0.01, sky: 0.5, atlas: { texel: 0.08, k: 2 }, smooth: { radius: 1.2, vertical: 0.4 }, skyFootprint: 0.3 },
    { name: 'llaqta-monument-rock', label: 'Rock under the temples', article: ARTICLE, evidence: 'measured', ...R, surface: 'stone', collide: 'solid', footprint: 0.3, bias: 0.02 },
    // Reliefs a few centimetres deep: their shadows, and their places, that much finer.
    { name: 'llaqta-carved', label: 'Stones carved from the living rock', article: ARTICLE, evidence: 'measured', ...fine.build(), surface: 'stone', collide: 'solid', footprint: 0.03, bias: 0.006, step: [0.002, 0.002, 0.002] },
  ];
}

const ROOF = {
  thatch: { key: 'llaqta:three-windows-roof', label: 'Thatched gable roof of the Temple of the Three Windows', kind: 'part', evidence: 'inferred', source: 'puelles2020',
    ref: 'The wings end in gables with ventilation windows and slopes for a two-pitch roof (Puelles, Tomo I p. 444); the pitch is the scanned gables\'. Excavation found the building still being worked on (Tomo I p. 195), so whether the thatch was on in 1520 is not certain' },
  timber: { key: 'llaqta:three-windows-frame', label: 'Roof frame: beam on the standing pillar, rafters and ridge pole', kind: 'part', evidence: 'inferred', source: 'puelles2020',
    ref: 'The pillar on the plaza\'s side carried a beam from wing to wing, let into the sockets of the wings' },
};

/** The Three Windows' roof, into the houses' collector (./llaqta-houses.mjs) with their roofs and frames. */
export function monumentRoofs(col, entries) {
  const m = load().find((x) => x.id === 'three-windows');
  if (!m) return;
  const R = { ...values(TOWN).roof, rafterSpacing: values(MP_BUILDINGS).roof.rafterSpacing };
  const [S0, C0, C1, S1] = [3, 2, 1, 0].map((i) => ({ x: m.chains[0].points[i][0], z: m.chains[0].points[i][1] })); // front and back corner of the north-west wing, of the south-east one
  const L = Math.hypot(C1.x - C0.x, C1.z - C0.z), e = { x: (C1.x - C0.x) / L, z: (C1.z - C0.z) / L }, d = { x: -e.z, z: e.x };
  const deep = (a, b) => (a.x - b.x) * d.x + (a.z - b.z) * d.z;
  const eave = m.chains[0].heads.at(-1), lean = m.chains[0].lean[0] * (eave - m.chains[0].y0), t = m.chains[0].thickness;
  const w = [deep(S0, C0) - lean, deep(S1, C1) - lean], span = (w[0] + w[1]) / 2, len = L - 2 * lean;
  const [[ya, sa], [yb, sb]] = m.chains[1].ends.start, pitch = Math.atan((yb - ya) / (sb - sa));
  const seed = 4211, S = eaveSection({ eave: 0, pitch, ledge: 0.04, plate: R.plate, rafter: R.rafterDiameter });
  const look = roofLook(seed, 0.5, THATCH);
  const r = gableRoof({ length: len, span, eave: S.raise, pitch, overhang: R.overhang, thickness: R.thatch, look, seed, under: { rows: [S.plate.in + 0.05, t + 0.05], ends: t + 0.03 } });
  const f = gableFrame({ span, eave: S.raise, pitch, overhang: R.overhang, spacing: R.rafterSpacing, rafter: R.rafterDiameter, ridgePole: R.ridgePole, lash: R.lashing,
    foot: r.soffit + 0.04, length: len, x0: t + 0.2, x1: len - t - 0.2, plates: { y: S.plate.y, r: S.plate.r, in: [S.plate.in, null], ends: t } });
  // The wings are not equally deep: the roof narrows along its length as they do.
  const pl = { theta: Math.atan2(-e.z, e.x), x: C0.x + (e.x + d.x) * lean, z: C0.z + (e.z + d.z) * lean };
  const put = (g) => {
    const p = g.attributes.position.array;
    for (let i = 0; i < p.length; i += 3) p[i + 2] *= lerp(w[0], w[1], Math.max(0, Math.min(1, p[i] / len))) / span;
    return place(g, pl);
  };
  // The beam in front rests on the pillar's head and runs into the wings.
  const top = Math.max(...m.blocks.map((b) => b.y[1])) - eave, br = 0.14, zb = span - 0.42;
  const beam = pole(new THREE.Vector3(t - 0.15, top + br, zb), new THREE.Vector3(len - t + 0.15, top + br, zb), br, 10);
  const upper = pole(new THREE.Vector3(t - 0.15, top + 2.6 * br, zb), new THREE.Vector3(len - t + 0.15, top + 2.6 * br, zb), 0.09, 8);
  col.add('roofs', SCENE_FRAME, [...r.thatch, ...r.detail].map(put), THATCH, eave, ROOF.thatch);
  col.add('timber', SCENE_FRAME, [...f.timber, ...f.plates, beam, upper].map(put), TIMBER, eave, ROOF.timber);
  col.add('timber', SCENE_FRAME, f.cords.map(put), THATCH.map((v) => v * 0.8), eave, entries.lashing);
  col.add('walls', SCENE_FRAME, eaveHead({ eave: 0, section: S, x0: t, x1: len - t, zo: 0, dz: 1, width: t - 0.15 }).map(put), GRANITE, eave, entries.packing);
}
