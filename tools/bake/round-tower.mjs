// A round house of dressed stone under a cone of thatch, as the eyewitnesses saw them on Cusco's plaza
// (parts/cusco-streets.mjs): a wall of flat facets between which the stones' pattern runs on, one door, windows round
// it, rafters and rings under the straw, if asked a flat ceiling half-way up and a spear on the roof.

import * as THREE from 'three';
import { dirOf, wallRun } from './coursed-wall.mjs';
import { rnd } from './llaqta/ashlar.mjs';
import { lightRoof } from './town/lightRoof.mjs';
import { place } from './town/shapes.mjs';

const TAU = 2 * Math.PI, GORES = 28, lerp = (a, b, t) => a + (b - a) * t, scale3 = (a, k) => a.map((v) => v * k);

/** The cone: a square hipped roof (./town/lightRoof.mjs) drawn in to a circle, with a cap of its own in place of the hips'. `r`: the wall's outer radius. */
export function coneRoof({ r, eave, pitch, over, thick, wear, seed }) {
  const [top, cut] = lightRoof({ length: 2 * r, span: 2 * r, eave, pitch, over, thick: [thick, thick * 0.8], wear, seed, below: false }), sin = Math.sin(pitch), out = [top, cut];
  for (const g of out) {
    const p = g.attributes.position.array, f = g.attributes.slope.array;
    for (let i = 0; i < p.length / 3; i++) {
      const x = p[3 * i] - r, z = p[3 * i + 2] - r, h = Math.hypot(x, z), k = h > 1e-6 ? Math.max(Math.abs(x), Math.abs(z)) / h : 1;
      p[3 * i] = x * k; p[3 * i + 2] = z * k;
    }
    // The straw falls one way over each narrow gore: a frame that turned from point to point would draw its pattern out into nothing.
    for (let i = 0; i < p.length / 9; i++) { const a = Math.round((Math.atan2((p[9 * i + 2] + p[9 * i + 5] + p[9 * i + 8]), (p[9 * i] + p[9 * i + 3] + p[9 * i + 6])) / TAU) * GORES) * (TAU / GORES); for (let v = 0; v < 3; v++) { f[12 * i + 4 * v] = Math.cos(a) * sin; f[12 * i + 4 * v + 1] = Math.sin(a) * sin; } }
  }
  // The straw drawn together over the point, bound twice.
  const apex = eave + r * Math.tan(pitch) + (thick * 0.8) / Math.cos(pitch), t = Math.tan(pitch), prof = [[0.95, -0.95 * t + 0.07], [0.62, -0.62 * t + 0.1], [0.3, -0.3 * t + 0.16], [0.17, 0.12], [0.22, 0.3], [0.13, 0.5], [0.0, 0.56]], pos = [], slope = [], tint = [], low = [], fall = [], dim = [], n = 14;
  for (let j = 0; j + 1 < prof.length; j++) for (let i = 0; i < n; i++) {
    const v = (q, k) => { const a = ((k % n) / n) * TAU; const m = ((i + 0.5) / n) * TAU; return { p: [prof[q][0] * Math.cos(a), apex + prof[q][1], prof[q][0] * Math.sin(a)], f: [Math.cos(m) * sin, Math.sin(m) * sin] }; }, A = v(j, i), B = v(j, i + 1), C = v(j + 1, i + 1), D = v(j + 1, i);
    for (const q of j + 2 === prof.length ? [A, D, B] : [A, C, B, A, D, C]) { pos.push(...q.p); slope.push(...q.f, wear, 0.5); tint.push(0.8, 0.78, 0.76); }
  }
  // Its underside, over the rafters.
  for (let j = 0; j < 4; j++) for (let i = 0; i < 28; i++) {
    const V = (k, h) => { const q = ((r + over) * (4 - h)) / 4, a = ((k % 28) / 28) * TAU; return [q * Math.cos(a), eave + (r - q) * t, q * Math.sin(a)]; }, m = ((i + 0.5) / 28) * TAU, A = V(i, j), B = V(i + 1, j), C = V(i + 1, j + 1), D = V(i, j + 1);
    for (const q of j === 3 ? [A, B, D] : [A, B, C, A, C, D]) { low.push(...q); fall.push(Math.cos(m) * sin, Math.sin(m) * sin, wear, 0); dim.push(0.9, 0.9, 0.9); }
  }
  const cap = new THREE.BufferGeometry(); for (const [k, v, m] of [['position', pos, 3], ['slope', slope, 4], ['tint', tint, 3]]) cap.setAttribute(k, new THREE.BufferAttribute(Float32Array.from(v), m)); cap.userData = { smooth: true };
  const under = new THREE.BufferGeometry(); for (const [k, v, m] of [['position', low, 3], ['slope', fall, 4], ['tint', dim, 3]]) under.setAttribute(k, new THREE.BufferAttribute(Float32Array.from(v), m)); under.userData = { smooth: true };
  return { geometry: [...out, cap, under], apex: apex + 0.5 };
}

/**
 * @param to { stone, floor (meshes of ./coursed-wall.mjs), steps, roofs (collectors), frame }
 * @param t { id, at: [x, z], y (floor), foot (lowest ground), inside (m across), wall, thick, lean, pitch (radians), over, straw, wear, hue,
 *   door: [sill, lintel, height], facing: [x, z], window: [sill, lintel, height, sill's height], windows, plinth: [out, high], ceiling (height or null), spear: [length, thickness] or null,
 *   keys: { wall, floor, roof, spear }, colour, earth, timber, metal, pole }
 */
export function roundTower({ stone, floor, steps, roofs, frame }, t) {
  const R = t.inside / 2 + t.thick, [cx, cz] = t.at, first = Math.atan2(t.facing[1], t.facing[0]), wide = (w) => 2 * Math.asin(w / 2 / R);
  // The facets, from the door's on, by the angle each takes: the openings' as wide as they need, the rest some 0.8 m.
  const door = wide(t.door[0] + 0.95), win = wide(t.window[0] + 0.5), gap = (TAU - door - t.windows * win) / (t.windows + 1), n = Math.max(1, Math.round((gap * R) / 0.8)), facets = [{ w: door, door: true }];
  for (let k = 0; k <= t.windows; k++) { for (let i = 0; i < n; i++) facets.push({ w: gap / n }); if (k < t.windows) facets.push({ w: win, window: true }); }
  // Walked so that the open air lies to the right (x east, z south): against the sun.
  let a = first + door / 2; const at = (q) => [cx + R * Math.cos(q), cz + R * Math.sin(q)];
  for (const f of facets) { f.a = at(a); a -= f.w; f.b = at(a); f.l = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]); }
  const D = facets.map((f) => dirOf(f.a, f.b)), whole = facets.reduce((s, f) => s + f.l, 0), m = facets.length; let run = 0;
  facets.forEach((f, i) => {
    const [ws, wl, wh, sill] = t.window, doors = f.door ? [{ at: f.l / 2, w: t.door.slice(0, 2), sill: t.y, h: t.door[2], jamb: true }] : f.window ? [{ at: f.l / 2, w: [ws, wl], sill: t.y + sill, h: wh }] : [];
    wallRun(stone, { a: f.a, b: f.b, prev: D[(i + m - 1) % m], next: D[(i + 1) % m], y0: t.y, foot: [t.foot, t.foot], line: [t.y, t.y], top: [t.y + t.wall, t.y + t.wall], thick: t.thick, lo: t.lean, doors, key: t.keys.wall, colour: t.colour, seed: t.id, along: [whole - run - f.l, run], centre: t.at });
    run += f.l;
  });
  const disc = (r, y, up, colour, key, rings = 3) => floor.grid(28, rings, (u, v) => ({ p: [cx + r * (1 - v) * Math.cos(u * TAU), y, cz + r * (1 - v) * Math.sin(u * TAU)], n: [0, up, 0] }), colour, key);
  disc(R - 0.12, t.y, 1, t.earth, t.keys.floor);
  // The facets' courses do not end at the same heights: a strip within the wall closes the hairs between them.
  for (const f of facets) { const [dx, dz] = [f.a[0] - cx, f.a[1] - cz].map((v) => v / R), r = R - t.thick / 2; for (const o of [1, -1]) floor.grid(1, 1, (u, v) => ({ p: [cx + dx * r - dz * 0.24 * (u - 0.5) * o, lerp(t.foot, t.y + t.wall - 0.05, v), cz + dz * r + dx * 0.24 * (u - 0.5) * o], n: [dx * o, 0, dz * o] }), scale3(t.colour, 0.6), t.keys.wall); }
  // A low step of two courses round the foot.
  const [pw, ph] = t.plinth, count = 28, foot = (k) => [cx + (R + pw) * Math.cos((-k / count) * TAU), cz + (R + pw) * Math.sin((-k / count) * TAU)], round = (TAU * (R + pw)) / count, step = (k) => dirOf(foot(k), foot(k + 1));
  for (let k = 0; k < count; k++) wallRun(stone, { a: foot(k), b: foot(k + 1), prev: step(k - 1), next: step(k + 1), y0: t.y - ph, foot: [t.y - ph - 0.4, t.y - ph - 0.4], line: [t.y - ph, t.y - ph], top: [t.y - 0.02, t.y - 0.02], thick: pw + 0.3, lo: 0.03, inn: false, key: t.keys.wall, colour: t.colour, seed: `${t.id}|foot`, along: [round * (count - k - 1), round * k], centre: t.at });
  // The roof and what carries it.
  const tan = Math.tan(t.pitch), roof = coneRoof({ r: R - t.lean * t.wall, eave: t.wall, pitch: t.pitch, over: t.over, thick: t.straw, wear: t.wear, seed: t.seed }), V = (q, r, y) => new THREE.Vector3(r * Math.cos(q), y, r * Math.sin(q)), under = (r) => t.wall + (R - t.lean * t.wall - r) * tan - 0.1, wood = [], many = 14;
  roofs.add('roofs', frame, roof.geometry.map((g) => place(g, { x: cx, z: cz, theta: 0 })), t.hue, t.y, t.keys.roof);
  for (let i = 0; i < many; i++) { const q = ((i + 0.5) / many) * TAU, e = R + t.over - 0.35; wood.push(t.pole(V(q, e, under(e)), V(q, 0.12, under(0.12)), 0.07)); }
  for (const f of [0.86, 0.58, 0.3]) for (let i = 0; i < many; i++) { const r = R * f, y = under(r) - 0.1; wood.push(t.pole(V(((i + 0.5) / many) * TAU, r, y), V(((i + 1.5) / many) * TAU, r, y), 0.045)); }
  if (t.ceiling) { // beams side by side, earth on them
    const r = R - t.thick + 0.25, k = Math.round((2 * r) / 0.5); for (let i = 0; i < k; i++) { const x = -r + ((i + 0.5) * 2 * r) / k, h = Math.sqrt(Math.max(0, r * r - x * x)); if (h > 0.3) wood.push(t.pole(new THREE.Vector3(x, t.ceiling - 0.14, -h), new THREE.Vector3(x, t.ceiling - 0.14, h), 0.12)); }
    disc(r, t.y + t.ceiling, 1, t.earth, t.keys.floor); disc(r, t.y + t.ceiling - 0.03, -1, scale3(t.earth, 0.7), t.keys.floor);
  }
  if (t.spear) {
    const [long, w] = t.spear, y = roof.apex - 1.4; wood.push(t.pole(new THREE.Vector3(0, y, 0), new THREE.Vector3(0, y + long + 0.4, 0), w / 2));
    const g = new THREE.LatheGeometry([[w * 0.62, 0], [w * 0.62, 0.3], [w * 0.5, 0.34], [w * 1.25, 0.62], [w * 0.8, 1.05], [0, 1.5]].map(([r, h]) => new THREE.Vector2(r, h)), 14); g.translate(cx, t.y + y + long, cz); steps.add(g, t.metal, t.keys.spear);
  }
  roofs.add('timber', frame, wood.map((g) => place(g, { x: cx, z: cz, theta: 0 })), t.timber, t.y, t.keys.roof);
  return { radius: R, high: roof.apex + (t.spear ? t.spear[0] : 0) };
}
