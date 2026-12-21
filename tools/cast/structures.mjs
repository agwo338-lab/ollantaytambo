// The walls, terrace edges and stairs the CAST 2005 scan shows and
// OpenStreetMap does not (data/sites/machu-picchu/levels/cast-structures.geojson),
// as a feature layer the llaqta's level network builds on
// (data/sites/machu-picchu/features/llaqta-cast.geojson).
//
//   BAKE_SITE=machu-picchu node tools/cast/structures.mjs
//
// - Kept: the high-confidence terrace edges and stair candidates (clean
//   lines; the medium ones are ragged lines along lawn and rock edges and data
//   holes, and the "walls" are tops with no ground seen either side, which do
//   not say which levels they part).
// - Moved into OpenStreetMap's frame by the sector shifts (../bake/measured.mjs,
//   shiftAt), as the levels are read.
// - Cut where they run through a traced building outline (a wall top or floor
//   edge inside a house), pieces under 3 m dropped; stairs more than half
//   inside one are dropped.
// - Dropped as duplicates where most of the line runs within 2 m of a traced
//   wall and parallel to it (within 25°, facing the same way): OpenStreetMap's
//   wall a few metres off the scan's.
// - Snapped by connectivity: an end within 4 m of a traced wall, and pointing
//   at it (within 70°) or within 1.5 m of it, moves onto it, so the scan's
//   wall meets the traced one rather than stopping short; `use` from the
//   nearest traced wall within 30 m.
// - Then the terrace edges of the denser pass on the Intihuatana hill and its
//   flanks and the eastern flank (../levels/cast-steps.geojson,
//   tools/cast/steps.py), the same way but for the treads there, 1.5-3 m
//   deep: a duplicate is a line within 1 m and 15° of a traced wall or of a
//   scan line kept above (the wall network's own merge, plan.merge), except
//   beside a traced wall the scan sees running along a tread (its ground
//   0.25-1 m either side level within 0.3 m): that wall stands for neither
//   riser, and the network makes it yield to them (plan.between). An end is
//   snapped only within 1.5 m of a wall (the network closes the rest,
//   plan.close).
// - Then the lines read off the ground grid by hand where photographs show a
//   structure the detectors miss (../levels/cast-photo-lines.geojson, its
//   method there): moved into OpenStreetMap's frame and kept as they are.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { lonLatToScene, sceneToLonLat, SITE_DATA } from '../../src/shared/config.js';
import { inRing, loadFeatures, ringDistance } from '../bake/features.mjs';
import { loadMeasured } from '../bake/measured.mjs';
import { validateLayer } from '../../src/shared/features/schema.js';

const SRC = `${SITE_DATA}/levels/cast-structures.geojson`, STEPS = `${SITE_DATA}/levels/cast-steps.geojson`, PHOTO = `${SITE_DATA}/levels/cast-photo-lines.geojson`, OUT = `${SITE_DATA}/features/llaqta-cast.geojson`;
const M = loadMeasured();
const cast = JSON.parse(readFileSync(SRC, 'utf8'));
const F = loadFeatures().features.filter((f) => f.layer.startsWith('llaqta') && f.layer !== 'llaqta-cast');
const walls = F.filter((f) => f.kind === 'terrace');
const claims = F.filter((f) => f.kind === 'claim' && f.ring);
const segs = walls.flatMap((f) => f.points.slice(1).map((b, i) => ({ f, a: f.points[i], b })));
const nearestSeg = (x, z, list = segs) => {
  let best = null;
  for (const s of list) {
    const ex = s.b.x - s.a.x, ez = s.b.z - s.a.z, l2 = ex * ex + ez * ez || 1;
    const t = Math.min(1, Math.max(0, ((x - s.a.x) * ex + (z - s.a.z) * ez) / l2));
    const qx = s.a.x + ex * t, qz = s.a.z + ez * t, d = Math.hypot(x - qx, z - qz);
    if (!best || d < best.d) best = { d, q: { x: qx, z: qz }, s, dir: { x: ex / Math.sqrt(l2), z: ez / Math.sqrt(l2) } };
  }
  return best;
};
const len = (p) => p.slice(1).reduce((s, q, i) => s + Math.hypot(q.x - p[i].x, q.z - p[i].z), 0);
const dense = (p, step = 0.5) => {
  const out = [];
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1], b = p[i], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / step));
    for (let k = 0; k < n; k++) out.push({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n, i });
  }
  out.push({ ...p.at(-1), i: p.length - 1 });
  return out;
};
const inside = (q) => claims.some((c) => inRing(c.ring, q.x, q.z) || ringDistance(c.ring, q.x, q.z) < 0.3);

const report = { kept: [], duplicate: [], onTread: [], insideHouse: [], short: [], snapped: 0, medium: 0, walls: 0, steps: 0 };
const out = [];
const toScene = (f) => f.geometry.coordinates.map(([lon, lat]) => { const p = lonLatToScene(lon, lat), s = M.shiftAt(p.x, p.z); return { x: p.x + s.x, z: p.z + s.z }; });
// Whether the scan sees a riser across a traced wall at q (along dir): the
// medians of its ground (edge cells included) 0.25-1 m either side over 2 m
// along differ by RISER or more ('riser'), lie within LEVEL ('level': the
// line runs along a tread), or the scan cannot say (null).
const RISER = 0.5, LEVEL = 0.3;
function across(q, dir) {
  const side = (o0, o1) => {
    const v = [];
    for (let t = -1; t <= 1; t += 0.25) for (let o = o0; o <= o1 + 1e-9; o += 0.25) {
      const y = M.atAll(q.x + dir.x * t - dir.z * o, q.z + dir.z * t + dir.x * o);
      if (Number.isFinite(y)) v.push(y);
    }
    v.sort((a, b) => a - b);
    return v.length >= 4 ? v[v.length >> 1] : NaN;
  };
  const a = side(-1, -0.25), b = side(0.25, 1);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  const d = Math.abs(a - b);
  return d >= RISER ? 'riser' : d < LEVEL ? 'level' : null;
}
function take(features, { dup = [2, 25], against = segs, snap = [4, 1.5, 70], tread = false } = {}) {
  for (const f of features) {
    const pr = f.properties;
    if (pr.confidence !== 'high') { report.medium++; continue; }
    if (pr.kind === 'wall') { report.walls++; continue; }
    const pts = toScene(f);
    const d = dense(pts);
    if (pr.kind === 'path') {
      if (d.filter(inside).length > d.length / 2) { report.insideHouse.push(pr.id); continue; }
      out.push({ pr, pieces: [pts] });
      continue;
    }
    // Duplicates of traced walls.
    let n2 = 0, nTread = 0;
    for (let k = 1; k < d.length; k++) {
      const q = d[k], p = d[k - 1], l = Math.hypot(q.x - p.x, q.z - p.z) || 1, dir = { x: (q.x - p.x) / l, z: (q.z - p.z) / l };
      const n = nearestSeg(q.x, q.z, against);
      if (!(n && n.d < dup[0] && dir.x * n.dir.x + dir.z * n.dir.z > Math.cos((dup[1] * Math.PI) / 180))) continue;
      // (Dense pass: a traced wall that runs along the tread between two of
      // the scan's risers does not stand for either; the network makes it
      // yield to them, plan.between.)
      if (tread && n.s.f && across(n.q, n.dir) === 'level') { nTread++; continue; }
      n2++;
    }
    if (n2 > 0.5 * (d.length - 1)) { report.duplicate.push(pr.id); continue; }
    if (nTread > 0.5 * (d.length - 1)) report.onTread.push(pr.id);
    // Pieces outside the building outlines.
    const pieces = [];
    let cur = [];
    for (const q of d) {
      if (inside(q)) { if (cur.length) pieces.push(cur); cur = []; } else cur.push({ x: q.x, z: q.z });
    }
    if (cur.length) pieces.push(cur);
    const kept = pieces.filter((p) => p.length > 1 && len(p) >= 3).map((p) => simplify(p, 0.2));
    if (!kept.length) { (pieces.length > 1 ? report.insideHouse : report.short).push(pr.id); continue; }
    // Snap ends onto traced walls they point at.
    for (const p of kept) {
      for (const end of [0, 1]) {
        const e = end ? p.at(-1) : p[0], g = end ? p.at(-2) : p[1];
        const l = Math.hypot(e.x - g.x, e.z - g.z) || 1, dir = { x: (e.x - g.x) / l, z: (e.z - g.z) / l };
        const n = nearestSeg(e.x, e.z);
        if (!n || n.d > snap[0] || n.d < 0.05) continue;
        const v = { x: (n.q.x - e.x) / n.d, z: (n.q.z - e.z) / n.d };
        if (n.d > snap[1] && v.x * dir.x + v.z * dir.z < Math.cos((snap[2] * Math.PI) / 180)) continue;
        if (end) p.push(n.q); else p.unshift(n.q);
        report.snapped++;
      }
    }
    out.push({ pr, pieces: kept });
  }
}
take(cast.features);
// The denser pass on the Intihuatana hill: duplicates within the network's
// merge of a traced wall or of a scan line kept above; ends snapped within 1.5 m only.
if (existsSync(STEPS)) {
  const steps = JSON.parse(readFileSync(STEPS, 'utf8'));
  const keptSegs = out.flatMap(({ pieces }) => pieces.flatMap((p) => p.slice(1).map((b, i) => ({ a: p[i], b }))));
  const n0 = out.length;
  take(steps.features, { dup: [1, 15], against: [...segs, ...keptSegs], snap: [1.5, 1.5, 0], tread: true });
  report.steps = out.length - n0;
}
// Lines read by hand where photographs show what the detectors miss: as they are.
if (existsSync(PHOTO)) for (const f of JSON.parse(readFileSync(PHOTO, 'utf8')).features) out.push({ pr: f.properties, pieces: [toScene(f)] });

function simplify(pts, tol) {
  if (pts.length < 3) return pts;
  const a = pts[0], b = pts.at(-1), l = Math.hypot(b.x - a.x, b.z - a.z) || 1e-9;
  let worst = -1, wd = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const dd = Math.abs((b.x - a.x) * (a.z - pts[i].z) - (a.x - pts[i].x) * (b.z - a.z)) / l;
    if (dd > wd) { wd = dd; worst = i; }
  }
  if (wd <= tol) return [a, b];
  return simplify(pts.slice(0, worst + 1), tol).slice(0, -1).concat(simplify(pts.slice(worst), tol));
}

const features = [];
for (const { pr, pieces } of out) {
  pieces.forEach((p, i) => {
    const id = pieces.length > 1 ? `${pr.id}-${String.fromCharCode(97 + i)}` : pr.id;
    const coordinates = p.map((q) => { const { lon, lat } = sceneToLonLat(q.x, q.z); return [+lon.toFixed(8), +lat.toFixed(8)]; });
    const foot = pr.id.startsWith('cast-foot-');
    const props = { id, kind: pr.kind, label: (pr.id.startsWith('cast-photo-') && pr.label) || (pr.kind === 'path' ? 'Stair, from the laser scan' : foot ? 'Foot of a slope above a terrace, from the laser scan' : 'Retaining wall or platform edge, from the laser scan'), article: pr.article,
      source: pr.source, ref: `${pr.ref}; moved into OpenStreetMap's frame by its sector's shift${pr.id.startsWith('cast-photo-') ? '' : ' and joined to the traced walls it meets'} (tools/cast/structures.mjs)`, evidence: pr.evidence };
    const attributes = { ...(pr.attributes ?? {}) };
    if (pr.kind === 'terrace') {
      const note = attributes.riser?.note ?? '';
      const m = note.match(/([\d.]+) above, ([\d.]+) below/);
      const behind = pr.id.startsWith('cast-step-') ? '0.4–1 m' : '1.5 m';
      // (A slope's foot holds no tread: the hillside above it keeps its ground.)
      if (m && !foot) attributes.top = { value: +m[1], status: 'measured', source: 'cast2005', note: `Level of the ground ${behind} behind the edge (the tread it holds), m a.s.l.` };
      const mid = p[Math.floor(p.length / 2)], n = nearestSeg(mid.x, mid.z);
      attributes.use = { value: n && n.d < 30 ? n.s.f.attr('use', 'platform') : 'platform', status: 'inferred', note: 'The use of the nearest traced wall' };
    }
    props.attributes = attributes;
    features.push({ type: 'Feature', geometry: { type: 'LineString', coordinates }, properties: props });
    report.kept.push(id);
  });
}
const layer = {
  type: 'FeatureCollection',
  layer: { ...cast.layer, title: 'Retaining walls, platform edges and stairs from the CAST 2005 laser scan that OpenStreetMap does not trace (high confidence)',
    method: `${cast.layer.method} Then (tools/cast/structures.mjs): high confidence only; moved by the sector shifts into OpenStreetMap's frame; cut where they cross a traced building outline; dropped where they duplicate a traced wall (within 2 m and 25° over most of their length); ends within 4 m of a traced wall they point at (or 1.5 m of any) joined to it. On the Intihuatana hill and its flanks and on the eastern flank, the terrace edges of a denser pass (../levels/cast-steps.geojson, tools/cast/steps.py), taken on the same way, but dropped as duplicates only within 1 m and 15° of a traced wall (unless the scan sees that wall running along a tread, level within 0.3 m 0.25–1 m either side) or of a line kept above, and their ends joined only within 1.5 m; its feet of slopes (cast-foot-N) carry no tread level. Last, lines read off the ground grid by hand where an openly licensed photograph shows a structure the detectors miss (cast-photo-N, ../levels/cast-photo-lines.geojson: drawn only along ground cells that carry it, the photograph saying what it is), moved by the sector shifts and kept as they are.`,
    georeference: { transform: 'sector shifts (tools/bake/measured.mjs)', note: cast.layer.georeference?.note }, notes: 'Read by the bake: the llaqta\'s level network (tools/bake/parts/llaqta.mjs).' },
  features,
};
const errors = validateLayer(layer, 'llaqta-cast.geojson');
if (errors.length) throw new Error(errors.join('\n'));
writeFileSync(OUT, JSON.stringify(layer, null, 1) + '\n');
console.log(`llaqta-cast: ${features.length} features (${report.kept.filter((k) => k.includes('stair')).length} stairs, ${report.kept.filter((k) => k.startsWith('cast-step-')).length} edges and ${report.kept.filter((k) => k.startsWith('cast-foot-')).length} feet of slopes from the hill's pass) from ${cast.features.length}; dropped ${report.medium} medium, ${report.walls} walls, ${report.duplicate.length} duplicates (${report.duplicate.join(', ')}), kept ${report.onTread.length} beside traced walls that run on the scan's treads (${report.onTread.join(', ')}), ${report.insideHouse.length} inside buildings (${report.insideHouse.join(', ')}), ${report.short.length} short; ${report.snapped} ends snapped`);
