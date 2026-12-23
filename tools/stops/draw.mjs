// Draws stop plans to SVG, to set beside the published plans and photographs.
//   node tools/stops/draw.mjs [--out dir] data/regions/urubamba/stops/x.json ...
// Line style gives the evidence of the outline: solid measured, dashed sourced
// or inferred (long dashes sourced), dotted choice. North is up unless
// --local, which keeps the plan's own axes (those of the published figure).
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { basename } from 'node:path';
import { load, toEN, fromLonLat, outlineOf, centroid, LISTS } from './plan.mjs';

const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); if (i < 0) return null; return args.splice(i, 2)[1]; };
const out = opt('--out') ?? 'research/empire/figures/stops';
const li = args.indexOf('--local');
const local = li >= 0 && !!args.splice(li, 1);
mkdirSync(out, { recursive: true });

const DASH = { measured: '', sourced: ' stroke-dasharray="9 3"', inferred: ' stroke-dasharray="4 3"', choice: ' stroke-dasharray="1.5 3"' };
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

for (const file of args) {
  const plan = load(file);
  const P = (p) => (local ? p : toEN(plan, p));
  const all = [];
  for (const l of LISTS) for (const it of plan[l] ?? []) {
    if (l === 'roads' && it.built) continue;
    const pts = it.line ?? (it.from ? [it.from, it.to] : it.at ? [it.at] : outlineOf(it));
    for (const p of pts) all.push(P(p));
  }
  const xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
  const m = 8, x0 = Math.min(...xs) - m, x1 = Math.max(...xs) + m, y0 = Math.min(...ys) - m, y1 = Math.max(...ys) + m;
  const S = Math.min(1500 / (x1 - x0), 1200 / (y1 - y0), 22);
  const W = Math.max(900, Math.round((x1 - x0) * S)), H = Math.round((y1 - y0) * S) + 60;
  const X = (p) => { const q = P(p); return `${((q[0] - x0) * S).toFixed(1)},${((y1 - q[1]) * S + 40).toFixed(1)}`; };
  const path = (pts, close) => `M${pts.map(X).join('L')}${close ? 'Z' : ''}`;
  const s = [`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="sans-serif">`, `<rect width="${W}" height="${H}" fill="#fbfaf6"/>`];
  const FLOOR = { court: '#e9dfc8', plaza: '#e9dfc8', terrace: '#dfe6c8', platform: '#ddd3bd', path: '#e5d2b0' };
  for (const f of plan.floors ?? []) s.push(`<path d="${path(outlineOf(f), true)}" fill="${FLOOR[f.kind] ?? '#eee'}" stroke="#998"${DASH[f.evidence]} stroke-width="0.7"/>`);
  for (const r of plan.roads ?? []) {
    let line = r.line;
    if (r.built) {
      const gj = JSON.parse(readFileSync(r.built.file, 'utf8'));
      const ft = gj.features.find((g) => (g.id ?? g.properties.id ?? g.properties.name) === r.built.id);
      if (!ft) throw new Error(`no road ${r.built.id}`);
      line = ft.geometry.coordinates.map((c) => fromLonLat(plan, c[0], c[1]));
    }
    s.push(`<path d="${path(line, false)}" fill="none" stroke="${r.built ? '#d9822b' : '#c8a064'}" stroke-width="${(r.width ?? 1.8) * S}" stroke-opacity="0.6" stroke-linejoin="round"/>`);
  }
  for (const r of plan.rocks ?? []) s.push(`<path d="${path(outlineOf(r), true)}" fill="#bdbbb4" stroke="#666"${DASH[r.evidence]}/>`);
  for (const w of plan.walls ?? []) {
    const col = w.kind === 'terrace' || w.kind === 'retaining' ? '#6b7d3a' : '#5a4634';
    s.push(`<path d="${path(w.line, false)}" fill="none" stroke="${col}" stroke-width="${Math.max(1.2, w.thick * S)}"${DASH[w.evidence]} stroke-linejoin="round"/>`);
  }
  for (const t of plan.stairs ?? []) {
    const a = P(t.from), b = P(t.to), d = [b[0] - a[0], b[1] - a[1]], len = Math.hypot(...d) || 1, q = [-d[1] / len, d[0] / len];
    const Q = (p) => `${((p[0] - x0) * S).toFixed(1)},${((y1 - p[1]) * S + 40).toFixed(1)}`;
    const n = Math.max(3, Math.min(60, Math.round(len / 0.35)));
    let d2 = '';
    for (let i = 0; i <= n; i++) {
      const c = [a[0] + (d[0] * i) / n, a[1] + (d[1] * i) / n];
      d2 += `M${Q([c[0] - q[0] * t.width / 2, c[1] - q[1] * t.width / 2])}L${Q([c[0] + q[0] * t.width / 2, c[1] + q[1] * t.width / 2])}`;
    }
    s.push(`<path d="${d2}" stroke="#333" stroke-width="0.8" fill="none"/>`);
  }
  for (const b of plan.buildings ?? []) {
    const pts = outlineOf(b);
    s.push(`<path d="${path(pts, true)}" fill="${b.roof?.type === 'none' ? '#f3ecdc' : '#e3c9a8'}" fill-opacity="0.75" stroke="#3b2a1c" stroke-width="${Math.max(1.2, (b.thick ?? 0.7) * S)}" stroke-linejoin="miter"${DASH[b.evidence]}/>`);
    for (const o of b.openings ?? []) {
      const [px, py] = X(o.at).split(',').map(Number);
      const col = o.type === 'door' ? '#d22' : o.type === 'front' ? '#e70' : o.type === 'window' ? '#27c' : '#777';
      const r = o.type === 'niche' ? Math.max(1.5, (o.width * S) / 4) : Math.max(2, (o.width * S) / 2);
      s.push(`<circle cx="${px}" cy="${py}" r="${r.toFixed(1)}" fill="${o.type === 'niche' ? col : 'none'}" stroke="${col}" stroke-width="1.6"/>`);
    }
    const [cx, cy] = X(centroid(pts)).split(',');
    s.push(`<text x="${cx}" y="${cy}" font-size="11" text-anchor="middle">${esc(b.id)}</text>`);
  }
  for (const w of plan.water ?? []) {
    if (w.line) s.push(`<path d="${path(w.line, false)}" fill="none" stroke="#2a8fd0" stroke-width="${Math.max(1.5, w.width * S)}"${DASH[w.evidence]}/>`);
    else if (w.outline) s.push(`<path d="${path(w.outline, true)}" fill="#8cc8ee" stroke="#2a8fd0"/>`);
    else {
      const [px, py] = X(w.at).split(',').map(Number);
      s.push(`<rect x="${px - (w.size[0] * S) / 2}" y="${py - (w.size[1] * S) / 2}" width="${w.size[0] * S}" height="${w.size[1] * S}" fill="#8cc8ee" stroke="#2a8fd0"/>`);
    }
  }
  const step = [1, 2, 5, 10, 20, 50].find((v) => v * S > 70) ?? 100;
  s.push(`<path d="M10,${H - 12}h${step * S}m0,-5v10m${-step * S},-10v10" stroke="#000" fill="none"/><text x="${14 + step * S}" y="${H - 8}" font-size="13">${step} m</text>`);
  const north = local ? -plan.origin.bearing : 0;
  s.push(`<g transform="translate(${W - 34},66) rotate(${north})"><path d="M0,22V-22M-6,-12L0,-22L6,-12" stroke="#000" fill="none" stroke-width="1.5"/><text y="-26" text-anchor="middle" font-size="13">N</text></g>`);
  s.push(`<text x="10" y="18" font-size="15" font-weight="bold">${esc(plan.name)}</text><text x="10" y="34" font-size="11">origin ${plan.origin.lat.toFixed(6)}, ${plan.origin.lon.toFixed(6)}; datum ${plan.origin.datum} m; solid measured, long dash sourced, dash inferred, dot choice; red door, orange open front, blue window, grey niche</text>`);
  s.push('</svg>');
  const to = `${out}/${basename(file, '.json')}${local ? '-local' : ''}.svg`;
  writeFileSync(to, s.join('\n') + '\n');
  console.log(to, W, H);
}
