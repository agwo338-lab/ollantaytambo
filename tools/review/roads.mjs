// The Inca roads in numbers, without a bake: plans a site's or the region's
// roads as the bake does and measures each along its line.
//
//   node tools/review/roads.mjs [--site machu-picchu|urubamba] [--every 1]
//     [--build] [--dump out.json] [--walk views.json --step 400] [--worst 8]
//
// Per road: length, climb, gradients, the hillside's cross-slope, how far
// the bed stands above or below the hillside at its middle and uphill edge
// (fill and cut), wall heights, the sharpest turns, dips and rises within
// 30 m, distance from the traced line, what each end meets; then the worst
// places. --build makes the geometry too and prints its size. --dump writes every station; --walk writes views at eye height
// along the roads for shoot.mjs, one every --step m, looking along.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { args, LOD } from './lib.mjs';

process.chdir(fileURLToPath(new URL('../..', import.meta.url)));
const A = args(process.argv.slice(2), ['log', 'build']);
const SITE_ID = A.site ?? 'machu-picchu';
process.env.BAKE_SITE = SITE_ID;
if (SITE_ID === 'machu-picchu') process.env.BAKE_TERRAIN = 'v2';
else delete process.env.BAKE_TERRAIN;

const { lonLatToScene, SITE_DATA } = await import('../../src/shared/config.js');
const lines = [];
const log = console.log;
if (!A.log) console.log = (...a) => lines.push(a.join(' '));
const site = (await import(['urubamba', 'chinchero'].includes(SITE_ID) ? '../bake/corridor.mjs' : `../bake/sites/${SITE_ID}.mjs`)).siteParts({ LOD, only: A.build ? 'roads' : 'plan' });
console.log = log;
const plan = site.roads.plan, nat = site.roads.nat;
if (A.build) for (const p of site.roads.parts) {
  const n = p.geometry.attributes.position.count, bad = p.geometry.attributes.position.array.some((v) => !Number.isFinite(v)) || p.geometry.attributes.normal.array.some((v) => !Number.isFinite(v)) || p.albedo.some((v) => !Number.isFinite(v));
  console.log(`${p.name}: ${n} vertices, ${p.geometry.index.count / 3} triangles${bad ? ', NOT FINITE' : ''}`);
}
const traced = JSON.parse(readFileSync(`${SITE_DATA}/features/inca-roads.geojson`, 'utf8')).features
  .map((f) => ({ key: `inca-roads:${f.properties.id}`, pts: f.geometry.coordinates.map(([lon, lat]) => lonLatToScene(lon, lat)) }));
const offLine = (key, p) => {
  let best = Infinity;
  for (const f of traced) if (!key || f.key === key) for (let i = 0; i + 1 < f.pts.length; i++) {
    const a = f.pts[i], b = f.pts[i + 1], dx = b.x - a.x, dz = b.z - a.z, t = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(p.x - a.x - t * dx, p.z - a.z - t * dz));
  }
  return best;
};
const q = (a, p) => { const s = [...a].sort((u, v) => u - v); return s[Math.min(s.length - 1, Math.floor(p * s.length))] ?? 0; };
const f1 = (v) => (+v).toFixed(1), f2 = (v) => (+v).toFixed(2);
// Terrain v2: the drawn ground, 1 m nodes and anti-diagonal triangles (src/terrain2/), and how far it stands over the paving.
const node = new Map(), nodeAt = (i, j) => { const k = `${i},${j}`; if (!node.has(k)) node.set(k, plan.designed(i, j)?.y ?? nat(i, j)); return node.get(k); };
const drawn = (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = nodeAt(i + 1, j), b = nodeAt(i, j + 1); return u + v <= 1 ? nodeAt(i, j) * (1 - u - v) + a * u + b * v : nodeAt(i + 1, j + 1) * (u + v - 1) + a * (1 - v) + b * (1 - u); };
const every = Number(A.every ?? 1), worstN = Number(A.worst ?? 6), dump = {}, views = [];
for (const r of plan.roads) {
  const { level, upAt } = r.profile, n = Math.max(2, Math.round(r.L / every)), rows = [];
  const heading = (s) => { const a = r.xz(s - 1), b = r.xz(s + 1); return Math.atan2(b.x - a.x, b.z - a.z); };
  for (let k = 0; k <= n; k++) {
    const s = (r.L * k) / n, p = r.xz(s), y = level(s), up = upAt(s), W = 0.45;
    const e = r.xz(s, up * r.hw * 0.6), lo = r.xz(s, -up * (r.hw + W + 0.6)), hi = r.xz(s, up * (r.hw + W + 0.6));
    const a = r.xz(s, up * 8), b = r.xz(s, -up * 8);
    let dh = heading(s + 2) - heading(s - 2); dh = Math.abs(Math.atan2(Math.sin(dh), Math.cos(dh)));
    const h1 = level(Math.min(r.L, s + 5)), h0 = level(Math.max(0, s - 5)), len = Math.min(r.L, s + 5) - Math.max(0, s - 5);
    rows.push({
      s, x: p.x, z: p.z, y, key: r.key(s), g: (h1 - h0) / len, cross: Math.abs(nat(a.x, a.z) - nat(b.x, b.z)) / 16,
      mid: y - nat(p.x, p.z), upEdge: y - nat(e.x, e.z), down: r.walls[-up](s) ? y - nat(lo.x, lo.z) : 0, upWall: r.walls[up](s) ? y - nat(hi.x, hi.z) : 0,
      turn: (dh * 180) / Math.PI, off: offLine(null, p), stair: r.profile.pieceAt(s).type === 'stair',
    });
  }
  // Dips and rises: how far the bed falls below (or stands above) the chord of 15 m either side.
  const m = Math.round(15 / every);
  rows.forEach((v, k) => { const a = rows[Math.max(0, k - m)], b = rows[Math.min(rows.length - 1, k + m)]; v.dip = (a.y + b.y) / 2 - v.y; });
  dump[r.name] = rows;
  const col = (c) => rows.map((v) => v[c]), abs = (c) => rows.map((v) => Math.abs(v[c]));
  let climb = 0, fall = 0;
  for (let k = 1; k < rows.length; k++) { const d = rows[k].y - rows[k - 1].y; if (d > 0) climb += d; else fall -= d; }
  console.log(`\n${r.name}: ${f1(r.L)} m, ${rows[0].y.toFixed(0)} to ${rows.at(-1).y.toFixed(0)} m a.s.l., +${climb.toFixed(0)} / -${fall.toFixed(0)} m; features ${[...new Set(col('key'))].join(', ')}`);
  console.log(`  ends: (${f1(rows[0].x)}, ${f1(rows[0].z)}) and (${f1(rows.at(-1).x)}, ${f1(rows.at(-1).z)})`);
  console.log(`  gradient (10 m): median ${f2(q(abs('g'), 0.5))}, p90 ${f2(q(abs('g'), 0.9))}, most ${f2(q(abs('g'), 1))}; stairs on ${((100 * rows.filter((v) => v.stair).length) / rows.length).toFixed(0)} %`);
  console.log(`  cross-slope of the hill (16 m): median ${f2(q(col('cross'), 0.5))}, p90 ${f2(q(col('cross'), 0.9))}, most ${f2(q(col('cross'), 1))}; over 1.2 (50°) on ${rows.filter((v) => v.cross > 1.2).length * every} m`);
  console.log(`  bed against the hill at its middle: fill p90 ${f1(q(col('mid').map((v) => Math.max(0, v)), 0.9))}, most ${f1(Math.max(...col('mid')))}; cut p90 ${f1(q(col('mid').map((v) => Math.max(0, -v)), 0.9))}, most ${f1(-Math.min(...col('mid')))}`);
  console.log(`  walls: downhill on ${rows.filter((v) => v.down > 0).length * every} m (median ${f1(q(col('down').filter((v) => v > 0), 0.5))}, p90 ${f1(q(col('down').filter((v) => v > 0), 0.9))}, most ${f1(Math.max(...col('down')))}), uphill too on ${rows.filter((v) => v.upWall > 0).length * every} m`);
  console.log(`  turns over 45° in 4 m: ${rows.filter((v) => v.turn > 45).length * every} m; dips over 1 m within 30 m: ${rows.filter((v) => v.dip > 1).length * every} m (most ${f1(Math.max(...col('dip')))}), rises: ${rows.filter((v) => v.dip < -1).length * every} m (most ${f1(-Math.min(...col('dip')))}); off the traced line: median ${f1(q(col('off'), 0.5))}, most ${f1(Math.max(...col('off')))} m`);
  if (process.env.BAKE_TERRAIN === 'v2') {
    for (const v of rows) { v.over = 0; for (const o of [-1, -0.6, 0, 0.6, 1]) { const p = r.xz(v.s, o * (r.hw - 0.05)); v.over = Math.max(v.over, drawn(p.x, p.z) - r.profile.tread(v.s) - 0.03); } }
    console.log(`  ground over the paving by more than 3 cm: ${rows.filter((v) => v.over > 0.03).length * every} m`);
  }
  // The worst places, one per 40 m.
  const worst = (name, f) => {
    const out = [];
    for (const v of [...rows].sort((a, b) => f(b) - f(a))) { if (out.length >= worstN) break; if (out.every((o) => Math.abs(o.s - v.s) > 40)) out.push(v); }
    console.log(`  ${name}: ${out.map((v) => `${f1(f(v))} at s ${v.s.toFixed(0)} (${v.x.toFixed(0)}, ${v.z.toFixed(0)})`).join('; ')}`);
  };
  worst('gradient', (v) => Math.abs(v.g)); worst('wall', (v) => v.down); worst('cut', (v) => -v.mid); worst('fill', (v) => v.mid); worst('dip', (v) => v.dip); worst('off line', (v) => v.off); if (rows[0].over !== undefined) worst('ground over paving', (v) => v.over);
  if (A.walk) {
    const st = Number(A.step ?? 400);
    for (let s = Math.min(20, r.L / 2); s < r.L - 14; s += st) {
      const p = r.xz(s), a = r.xz(s + 14);
      views.push({ name: `walk-${r.name}-${String(Math.round(s)).padStart(5, '0')}`, x: +p.x.toFixed(1), z: +p.z.toFixed(1), y: +(level(s) + 1.6).toFixed(2), look: [+a.x.toFixed(1), +a.z.toFixed(1), +(level(s + 14) + 1).toFixed(2)] });
    }
  }
}
if (A.dump) writeFileSync(A.dump, JSON.stringify(dump));
if (A.walk) writeFileSync(A.walk, `${JSON.stringify({ site: { urubamba: 'ollantaytambo', chinchero: 'cusco' }[SITE_ID] ?? SITE_ID, note: 'Along the roads at eye height (tools/review/roads.mjs --walk).', views }, null, 1)}\n`);
