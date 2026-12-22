// node tools/review/ridges.mjs [count]
// Where Machu Picchu's ground stands up in a blade or falls in a pit: vertices
// of the llaqta's ground at least 0.7 m above (or below) the ground on both
// sides 0.45 m off. Such places come from a scrap of ground, or a stair's
// band, that took the level of the wrong neighbour. Worst first; most of what
// is left lies inside walls. About a minute (builds the parts, bakes nothing).
process.env.BAKE_SITE ??= 'machu-picchu';
process.env.BAKE_TERRAIN ??= 'v2';
const { siteParts } = await import('../bake/sites/machu-picchu.mjs');
const { LOD } = await import('./lib.mjs');

const HIGH = 0.7, BESIDE = 0.45;
const log = console.log;
console.log = () => {};
const s = siteParts({ LOD });
console.log = log;
const { geometry } = s.parts.find((p) => p.name === 'llaqta-ground');
const P = geometry.getAttribute('position').array, I = geometry.index.array, G = s.llaqta.groundAt;
const steep = new Set();
for (let i = 0; i < I.length; i += 3) {
  const y = [0, 1, 2].map((k) => P[3 * I[i + k] + 1]);
  if (Math.max(...y) - Math.min(...y) > HIGH) for (let k = 0; k < 3; k++) steep.add(I[i + k]);
}
const places = [];
for (const v of steep) {
  const [x, y, z] = [P[3 * v], P[3 * v + 1], P[3 * v + 2]];
  let up = 0, down = 0;
  for (let k = 0; k < 4; k++) {
    const dx = BESIDE * Math.cos((k * Math.PI) / 4), dz = BESIDE * Math.sin((k * Math.PI) / 4), a = G(x + dx, z + dz), b = G(x - dx, z - dz);
    if (!Number.isFinite(a) || !Number.isFinite(b)) continue;
    up = Math.max(up, y - Math.max(a, b));
    down = Math.max(down, Math.min(a, b) - y);
  }
  const q = Math.max(up, down);
  if (q < HIGH) continue;
  const near = places.find((p) => Math.hypot(p.x - x, p.z - z) < 2);
  if (!near) places.push({ x, y, z, q, up: up > down, n: 1 });
  else { near.n++; if (q > near.q) Object.assign(near, { q, up: up > down }); }
}
places.sort((a, b) => b.q - a.q);
log(`${places.length} places; x z level, height, vertices`);
for (const p of places.slice(0, +(process.argv[2] ?? 40))) log(`${p.x.toFixed(1)} ${p.z.toFixed(1)}  ${p.y.toFixed(1)}  ${p.up ? 'up' : 'pit'} ${p.q.toFixed(2)}  ${p.n}`);
