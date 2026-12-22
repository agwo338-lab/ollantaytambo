// The map's rivers and long roads, from the grids of tools/map/fetch.py:
//
//   node tools/map/lines.mjs [rivers|roads]
//
// Rivers: water run downhill over each grid (depressions filled from their
// rims), sized by the run-off of the ground above, so that every river lies
// in the valley the relief draws at that zoom; a finer grid takes what enters
// at its edge from the coarser one. Roads: src/map/places.js names the places
// a road joined; between two of them this is the quickest way on foot over
// the relief (Tobler's hiking function), on the finest grid that holds both.
// Writes src/map/ground/rivers.json and roads.json: integer steps from point
// to point, in 1/`unit` of a degree of Mercator; a river's first number is its
// rank by size, and each grid's rivers come with its box (west, north, east, south).
import { readFileSync, writeFileSync } from 'node:fs';
import { PATHS } from '../../src/map/places.js';

const RAW = 'data/raw/map', OUT = 'src/map/ground';
const mercator = (lat) => (Math.atanh(Math.sin((lat * Math.PI) / 180)) * 180) / Math.PI;
const cosAt = (y) => 1 / Math.cosh((y * Math.PI) / 180); // cos(lat) from the Mercator ordinate

function load(name) {
  const g = JSON.parse(readFileSync(`${RAW}/${name}.json`, 'utf8'));
  const f = readFileSync(`${RAW}/${name}.f32`), b = readFileSync(`${RAW}/${name}.u8`), n = g.width * g.height;
  const z = new Float32Array(f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength));
  return { name, ...g, n, z, runoff: b.subarray(0, n), water: b.subarray(n, 2 * n),
    x: (i) => g.x0 + ((i % g.width) + 0.5) / g.density, y: (i) => g.y0 - (Math.floor(i / g.width) + 0.5) / g.density,
    cell: (row) => (111.3195 * cosAt(g.y0 - (row + 0.5) / g.density)) / g.density }; // km
}

// A binary heap of cell numbers by a key each.
function heap(n) {
  const at = new Int32Array(n), key = new Float64Array(n);
  let size = 0;
  return {
    get size() { return size; },
    push(i, k) {
      let c = size++;
      for (let p; c > 0 && key[(p = (c - 1) >> 1)] > k; c = p) { at[c] = at[p]; key[c] = key[p]; }
      at[c] = i; key[c] = k;
    },
    pop() {
      const top = at[0], i = at[--size], k = key[size];
      let c = 0;
      for (let d; (d = 2 * c + 1) < size; c = d) {
        if (d + 1 < size && key[d + 1] < key[d]) d++;
        if (key[d] >= k) break;
        at[c] = at[d]; key[c] = key[d];
      }
      at[c] = i; key[c] = k;
      return top;
    },
  };
}

// Basins without a way to the sea (lon, lat): water ends there rather than
// spilling over the rim. Poopó, Coipasa, Uyuni, Atacama, Arizaro, Mar Chiquita,
// Ambargasta, Pipanaco.
const SINKS = [[-67.05, -18.8], [-68.1, -19.4], [-67.6, -20.2], [-68.3, -23.5], [-67.7, -24.7], [-62.6, -30.7], [-64.4, -29.2], [-66.35, -28.1]];

const D8 = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]];

/** Water over a grid: each cell's way down and what runs through it, km² of a wet forest's run-off. `inflow`: [cell, amount]. */
function drain(g, inflow = []) {
  const { width: W, height: H, n, z } = g;
  const level = new Float32Array(n), seen = new Uint8Array(n), order = new Int32Array(n), down = new Int32Array(n).fill(-1), flow = new Float32Array(n);
  const q = heap(n);
  let m = 0;
  for (let i = 0; i < n; i++) {
    const c = i % W, r = (i / W) | 0, land = z[i] > 0;
    if (!land || c === 0 || r === 0 || c === W - 1 || r === H - 1) { seen[i] = 1; level[i] = Math.max(0, z[i]); if (land) q.push(i, level[i]); }
  }
  for (const [lon, lat] of SINKS) {
    const c = Math.floor((lon - g.x0) * g.density), r = Math.floor((g.y0 - mercator(lat)) * g.density), i = r * W + c;
    if (c > 0 && r > 0 && c < W - 1 && r < H - 1) { seen[i] = 1; level[i] = z[i]; q.push(i, z[i]); }
  }
  // The sea's shore, first of all.
  for (let i = 0; i < n; i++) if (z[i] <= 0) for (const [dc, dr] of D8) {
    const c = (i % W) + dc, r = ((i / W) | 0) + dr, j = r * W + c;
    if (c >= 0 && r >= 0 && c < W && r < H && !seen[j]) { seen[j] = 1; level[j] = z[j]; down[j] = i; q.push(j, level[j]); }
  }
  while (q.size) {
    const i = q.pop(), c0 = i % W, r0 = (i / W) | 0;
    order[m++] = i;
    for (const [dc, dr] of D8) {
      const c = c0 + dc, r = r0 + dr, j = r * W + c;
      if (c < 0 || r < 0 || c >= W || r >= H || seen[j]) continue;
      seen[j] = 1; level[j] = Math.max(z[j], level[i] + 1e-3); down[j] = i;
      q.push(j, level[j]);
    }
  }
  // Steepest way down over the filled ground.
  for (let k = 0; k < m; k++) {
    const i = order[k], c0 = i % W, r0 = (i / W) | 0;
    if (down[i] < 0) continue;
    let best = 0;
    for (const [dc, dr] of D8) {
      const c = c0 + dc, r = r0 + dr;
      if (c < 0 || r < 0 || c >= W || r >= H) continue;
      const j = r * W + c, drop = (level[i] - (z[j] <= 0 ? 0 : level[j])) / (dc && dr ? 1.4142 : 1);
      if (drop > best) { best = drop; down[i] = j; }
    }
  }
  for (let k = 0; k < m; k++) { const a = g.cell((order[k] / W) | 0); flow[order[k]] += (g.runoff[order[k]] / 255) * a * a; }
  for (const [i, amount] of inflow) flow[i] += amount;
  for (let k = m - 1; k >= 0; k--) { const i = order[k]; if (down[i] >= 0) flow[down[i]] += flow[i]; }
  return { down, flow };
}

/** What the rivers of the coarser grid bring into the finer at its edge: [cell of the finer, amount]. */
function entering(g, from, { down, flow }, least) {
  const W = g.width, H = g.height, out = [];
  const col = (i) => (from.x(i) - g.x0) * g.density, row = (i) => (g.y0 - from.y(i)) * g.density;
  const inside = (i) => col(i) >= 0 && row(i) >= 0 && col(i) < W && row(i) < H;
  for (let i = 0; i < from.n; i++) {
    if (flow[i] < least || down[i] < 0 || inside(i) || !inside(down[i])) continue;
    // The lowest cell of the finer grid's edge nearby is the river there.
    const c0 = Math.min(W - 2, Math.max(1, Math.round(col(down[i])))), r0 = Math.min(H - 2, Math.max(1, Math.round(row(down[i])))), reach = Math.ceil((1.6 * g.density) / from.density);
    let best = -1;
    for (let r = Math.max(1, r0 - reach); r <= Math.min(H - 2, r0 + reach); r++) for (let c = Math.max(1, c0 - reach); c <= Math.min(W - 2, c0 + reach); c++) {
      const j = r * W + c;
      if (best < 0 || g.z[j] < g.z[best]) best = j;
    }
    out.push([best, flow[i]]);
  }
  return out;
}

const mean3 = (p, times) => {
  for (let t = 0; t < times; t++) p = p.map((q, i) => (i && i < p.length - 1 ? [(p[i - 1][0] + 2 * q[0] + p[i + 1][0]) / 4, (p[i - 1][1] + 2 * q[1] + p[i + 1][1]) / 4, q[2], q[3]] : q));
  return p;
};
/** Douglas–Peucker: the points that matter to within `eps`. */
function simplify(p, eps) {
  const keep = new Uint8Array(p.length); keep[0] = keep[p.length - 1] = 1;
  const stack = [[0, p.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop(), [ax, ay] = p[a], dx = p[b][0] - ax, dy = p[b][1] - ay, len = dx * dx + dy * dy;
    let far = eps * eps, at = -1;
    for (let i = a + 1; i < b; i++) {
      const t = len ? Math.min(1, Math.max(0, ((p[i][0] - ax) * dx + (p[i][1] - ay) * dy) / len)) : 0;
      const d = (p[i][0] - ax - t * dx) ** 2 + (p[i][1] - ay - t * dy) ** 2;
      if (d > far) { far = d; at = i; }
    }
    if (at > 0) { keep[at] = 1; stack.push([a, at], [at, b]); }
  }
  return p.filter((_, i) => keep[i]);
}
const steps = (p, unit) => { let x = 0, y = 0; return p.flatMap(([a, b]) => { const u = Math.round(a * unit), v = Math.round(b * unit), d = [u - x, v - y]; x = u; y = v; return d; }); };

/** The channels carrying more than `least`, as lines from their head to where they join, each cut where its rank changes. */
function channels(g, { down, flow }, least, unit) {
  const { width: W, height: H, n } = g, main = new Int32Array(n).fill(-1), at = new Map(), lines = [];
  for (let i = 0; i < n; i++) if (flow[i] >= least && down[i] >= 0 && (main[down[i]] < 0 || flow[i] > flow[main[down[i]]])) main[down[i]] = i;
  const isMain = (i) => main[down[i]] === i;
  const mouths = [];
  for (let i = 0; i < n; i++) if (flow[i] >= least && (down[i] < 0 || !isMain(i) || flow[down[i]] < least)) mouths.push(i);
  mouths.sort((a, b) => flow[b] - flow[a]);
  // Where a lake is drawn no river is.
  const reach = Math.ceil(g.density / 450); // cells: water wider than any river here
  const lake = (i) => [0, 1, -1, W, -W].every((d) => (g.water[i + d * reach] ?? 0) > 200);
  const rank = (q) => Math.min(5, Math.floor(Math.log(q / least) / Math.log(4)));
  for (const mouth of mouths) {
    const cells = [];
    for (let i = mouth; i >= 0; i = main[i]) cells.push(i);
    if (cells.length < 6) continue;
    const joins = down[mouth] >= 0 ? at.get(down[mouth]) : null;
    let p = cells.map((i) => [g.x(i), g.y(i), flow[i], lake(i)]);
    if (joins) p.unshift([joins[0], joins[1], flow[mouth], lake(mouth)]);
    p = mean3(p, 5);
    cells.forEach((i, k) => at.set(i, p[k + (joins ? 1 : 0)]));
    p.reverse();
    for (let a = 0; a < p.length - 1;) {
      let b = a + 1;
      while (b < p.length - 1 && rank(p[b][2]) === rank(p[a][2]) && p[b][3] === p[a][3]) b++;
      const s = simplify(p.slice(a, b + 1), 0.35 / g.density);
      const inBox = s.some(([x, y]) => x > g.x0 + 60 / g.density && x < g.x0 + (W - 60) / g.density && y < g.y0 - 60 / g.density && y > g.y0 - (H - 60) / g.density);
      if (inBox && !p[a][3]) lines.push([rank(p[a][2]), ...steps(s, unit)]);
      a = b;
    }
  }
  return lines;
}

function rivers() {
  // Least flow drawn, km² of wet forest, on each grid; a finer grid shows smaller streams.
  const sets = [['continent', 90000], ['andes', 1500], ['cusco-titicaca', 130], ['cusco', 22], ['urubamba', 4]];
  const out = {};
  let before = null;
  for (const [name, least] of sets) {
    const g = load(name), unit = g.density * 4;
    const inflow = before ? entering(g, before.g, before.water, least) : [];
    const water = drain(g, inflow);
    const lines = channels(g, water, least, unit);
    const pad = 64 / g.density;
    out[name] = { unit, box: [g.x0 + pad, g.y0 - pad, g.x0 + g.width / g.density - pad, g.y0 - g.height / g.density + pad], lines };
    // The continent's grid is too coarse to say what enters the Andes'.
    before = name === 'continent' ? null : { g, water };
    console.log(name, lines.length, 'lines', lines.reduce((s, l) => s + (l.length - 1) / 2, 0), 'points', inflow.length, 'flowing in');
  }
  writeFileSync(`${OUT}/rivers.json`, JSON.stringify(out));
}

const MOVES = [...D8, [1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
/** The quickest way on foot from one point to another ([lon, lat]), as Mercator points. */
function walk(g, a, b) {
  const { width: W, height: H, n, z, water } = g;
  const cell = ([lon, lat]) => Math.floor((g.y0 - mercator(lat)) * g.density) * W + Math.floor((lon - g.x0) * g.density);
  const from = cell(a), to = cell(b), time = new Float32Array(n).fill(Infinity), back = new Int32Array(n), done = new Uint8Array(n), q = heap(Math.min(n * 4, 3e7));
  time[from] = 0; q.push(from, 0);
  // Kept to the ground between the two, with room to go round.
  const cols = [from % W, to % W].sort((p, r) => p - r), rows = [(from / W) | 0, (to / W) | 0].sort((p, r) => p - r), room = Math.max(40, 0.6 * Math.max(cols[1] - cols[0], rows[1] - rows[0]));
  while (q.size) {
    const i = q.pop();
    if (done[i]) continue;
    done[i] = 1;
    if (i === to) break;
    const c0 = i % W, r0 = (i / W) | 0, km = g.cell(r0);
    for (const [dc, dr] of MOVES) {
      const c = c0 + dc, r = r0 + dr;
      if (c < cols[0] - room || c > cols[1] + room || r < rows[0] - room || r > rows[1] + room || c < 0 || r < 0 || c >= W || r >= H) continue;
      const j = r * W + c;
      if (done[j] || ((z[j] <= 0 || water[j] > 150) && j !== to)) continue;
      const far = Math.hypot(dc, dr) * km, slope = (z[j] - z[i]) / (far * 1000);
      // Tobler's pace, slower on ice and in the thin air above 4,900 m.
      const pace = 6 * Math.exp(-3.5 * Math.abs(slope + 0.05)) * (z[j] > 4900 ? 0.35 : 1);
      const t = time[i] + far / pace;
      if (t < time[j]) { time[j] = t; back[j] = i; q.push(j, t); }
    }
  }
  if (!done[to]) throw new Error(`no way from ${a} to ${b} on ${g.name}`);
  const p = [];
  for (let i = to; i !== from; i = back[i]) p.push([g.x(i), g.y(i)]);
  p.push([a[0], mercator(a[1])]); p.reverse(); p[p.length - 1] = [b[0], mercator(b[1])];
  return simplify(mean3(p, 3), 0.4 / g.density);
}

function roads() {
  const grids = ['cusco', 'cusco-titicaca', 'andes'].map(load);
  const holds = (g, [lon, lat]) => { const c = (lon - g.x0) * g.density, r = (g.y0 - mercator(lat)) * g.density; return c > 80 && r > 80 && c < g.width - 80 && r < g.height - 80; };
  const unit = 4000;
  const out = PATHS.map(({ id, through }) => {
    const p = [];
    for (let i = 1; i < through.length; i++) {
      const g = grids.find((k) => holds(k, through[i - 1]) && holds(k, through[i]));
      p.push(...walk(g, through[i - 1], through[i]).slice(i > 1 ? 1 : 0));
    }
    console.log(id, p.length, 'points');
    return { id, line: steps(p, unit) };
  });
  writeFileSync(`${OUT}/roads.json`, JSON.stringify({ unit, roads: out }));
}

const [what] = process.argv.slice(2);
if (what !== 'roads') rivers();
if (what !== 'rivers') roads();
