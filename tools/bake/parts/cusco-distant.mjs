// The city of Cusco as it shows from Saqsaywaman, 250 m above it: thatched
// halls round courts between the Saphi and the Tullumayu, with the double
// plaza left open. Round it lie the districts Garcilaso names, as loose hamlets. Only the plaza, the two rivers and the bearing of the
// streets are the real ones (OpenStreetMap; Calle Loreto); which hall stood
// where is a choice, to be replaced area by area as the city is built.

import * as THREE from 'three';
import { CU_CITY, TOWN, values } from '../../../src/shared/params/index.js';
import { rnd } from '../llaqta/ashlar.mjs';
import { loadTerrain } from './terrain.mjs';
import { collector } from './temple.mjs';

const P = values(CU_CITY), { thatch: [, THATCH] } = values(TOWN).albedo;
const inside = (ring, x, z) => { let r = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [ax, az] = ring[i], [bx, bz] = ring[j]; if ((az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax) r = !r; } return r; };

/** taken(x, z): true where the site builds its own. */
export function distantCity(taken = () => false) {
  const { ground: g } = loadTerrain(), out = collector();
  const entry = { key: 'cusco-city', label: 'The city of Cusco', kind: 'building', evidence: 'choice', source: 'osm', ref: 'Stands in for the city: its plaza, rivers and the bearing of its streets are real, the single halls are not' };
  const a = P.bearing * (Math.PI / 180), u = [Math.cos(a), Math.sin(a)], v = [-Math.sin(a), Math.cos(a)];
  let halls = 0;
  const hall = (cx, cz, along, across, turned, eave, seed) => {
    const [e, f] = turned ? [v, u.map((q) => -q)] : [u, v], L = along / 2, W = across / 2;
    const at = (s, t, y) => [cx + e[0] * s + f[0] * t, y, cz + e[1] * s + f[1] * t];
    const H = [[-L, -W], [L, -W], [L, W], [-L, W]].map(([s, t]) => { const p = at(s, t, 0); return g.heightAt(p[0], p[2]); }), least = Math.min(...H), low = least - 0.5, y = (Math.max(...H) + H.reduce((p, q) => p + q, 0) / 4) / 2 + eave;
    if (Math.max(...H) - least > P.across || H.some((_, k) => { const p = at(...[[-L, -W], [L, -W], [L, W], [-L, W]][k], 0); return taken(p[0], p[2]); })) return;
    const o = 0.5, rise = (W + o) * Math.tan(P.pitch * (Math.PI / 180)), R = Math.max(0.2, L - W * 0.75);
    const C = [[-L, -W], [L, -W], [L, W], [-L, W]], E = C.map(([s, t]) => [s + Math.sign(s) * o, t + Math.sign(t) * o]);
    const add = (pts, colour) => { // facing outwards and up
      const g3 = new THREE.BufferGeometry(), [p, q, r] = pts, n = new THREE.Vector3(...q).sub(new THREE.Vector3(...p)).cross(new THREE.Vector3(...r).sub(new THREE.Vector3(...p))).normalize();
      const m = pts.reduce((s, w) => s.map((k, i) => k + w[i] / pts.length), [0, 0, 0]), way = n.x * (m[0] - cx) + n.z * (m[2] - cz) + n.y * 0.01 < 0;
      if (way) n.negate();
      g3.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3)); g3.setAttribute('normal', new THREE.Float32BufferAttribute(pts.flatMap(() => [n.x, n.y, n.z]), 3));
      g3.setIndex((pts.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]).reduce((l, k, i, all) => (i % 3 ? l : [...l, ...(way ? [all[i], all[i + 2], all[i + 1]] : [all[i], all[i + 1], all[i + 2]])]), []));
      out.add(g3, colour, entry); };
    const tone = 0.78 + 0.4 * rnd(`${seed}|t`), grey = rnd(`${seed}|g`), roof = THATCH.map((k, i) => k * tone * [1 - 0.1 * grey, 1 - 0.04 * grey, 1 + 0.12 * grey][i]), wall = P.wall.map((k) => k * (0.85 + 0.3 * rnd(`${seed}|w`)));
    for (let k = 0; k < 4; k++) { const [c, d] = [C[k], C[(k + 1) % 4]]; add([at(...c, low), at(...d, low), at(...d, y + 0.3), at(...c, y + 0.3)], wall); }
    const ridge = [at(-R, 0, y + rise), at(R, 0, y + rise)], q = E.map(([s, t]) => at(s, t, y));
    add([q[0], q[1], ridge[1], ridge[0]], roof); add([q[2], q[3], ridge[0], ridge[1]], roof); add([q[1], q[2], ridge[1]], roof); add([q[3], q[0], ridge[0]], roof);
    halls++;
  };
  const [bu, bv] = P.block, [cx, cz] = P.plaza.centre;
  for (let i = -30; i <= 30; i++) for (let j = -30; j <= 30; j++) {
    const s = i * bu, t = j * bv, x = cx + u[0] * s + v[0] * t, z = cz + u[1] * s + v[1] * t;
    if (!inside(P.core, x, z) || (s > P.plaza.open[0] && s < P.plaza.open[1] && t > P.plaza.open[2] && t < P.plaza.open[3])) continue;
    if (Math.hypot(g.heightAt(x + 8, z) - g.heightAt(x - 8, z), g.heightAt(x, z + 8) - g.heightAt(x, z - 8)) / 16 > P.steepest) continue;
    const id = `city|${i}|${j}`, w = bu - P.lane, d = bv - P.lane, D = 6 + 1.5 * rnd(id), h = (k) => 3 + 1.2 * rnd(`${id}|${k}`), put = (k, a_, b_, ...r) => { if (rnd(`${id}|have|${k}`) < 0.93) hall(x + u[0] * a_ + v[0] * b_, z + u[1] * a_ + v[1] * b_, ...r, h(k), `${id}|${k}`); };
    put(0, 0, -(d - D) / 2, w - 1, D, false); put(1, 0, (d - D) / 2, w - 1, D, false);
    put(2, -(w - D) / 2, 0, d - 2 * D - 2.5, D, true); put(3, (w - D) / 2, 0, d - 2 * D - 2.5, D, true);
  }
  // The districts round the city: houses about courts, loosely, among the fields.
  const inner = halls;
  for (const [name, x0, z0, r] of P.districts) for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) {
    const id = `${name}|${i}|${j}`, turn = 0.5 * (rnd(`${name}|a`) - 0.5) + a, c = Math.cos(turn), q = Math.sin(turn), S = P.scatter;
    const s = (i + 0.5 * (rnd(`${id}|x`) - 0.5)) * S, t = (j + 0.5 * (rnd(`${id}|z`) - 0.5)) * S, x = x0 + c * s - q * t, z = z0 + q * s + c * t;
    if (Math.hypot(s, t) > r || inside(P.core, x, z) || taken(x, z) || rnd(`${id}|have`) > 0.8 - 0.35 * (Math.hypot(s, t) / r)) continue;
    const long = 9 + 5 * rnd(`${id}|l`), gap = 7.5 + 2 * rnd(`${id}|g`), n = 1 + Math.floor(3 * rnd(`${id}|n`)), h = (k) => 2.5 + 0.7 * rnd(`${id}|h${k}`);
    [[0, -gap, false], [0, gap, false], [-long / 2 - 2, 0, true]].slice(0, n).forEach(([p, w, turned], k) => hall(x + u[0] * p + v[0] * w, z + u[1] * p + v[1] * w, turned ? 8 : long, 5, turned, h(k), `${id}|${k}`));
  }
  console.log(`Cusco from afar: ${inner} halls, ${halls - inner} houses in the districts`);
  return [{ name: 'cusco-distant', label: 'The city of Cusco', article: 'saqsaywaman', evidence: 'choice', ...out.build(), collide: 'solid', footprint: 1, bias: 0.05, sky: 0.3, minor: true, tile: 250 }];
}
