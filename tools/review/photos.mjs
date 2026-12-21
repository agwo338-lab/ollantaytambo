// Photographs as views: a research run's photo list (a fenced JSON block after
// a "## Photo list" heading, research/<site>/*-photo-sources.md) turned into
// views that shoot.mjs renders from the photographer's place, and the
// photographs fetched for comparison.
//
//   node tools/review/photos.mjs views <photo-list.md> <views.json> [--site machu-picchu] [--ids IH1,MP1]
//     Adds a view per photo (name = id in lower case) at the list's estimate:
//     lat/lon to the site's scene frame, bearing as given, standing eye, a
//     fov from the photograph's EXIF when fetched (else 60°). Views already in
//     the file (fitted) are kept as they are.
//   node tools/review/photos.mjs fit <views.json> <shots-dir> [--only a,b] [--free bearing,tilt,x,z,y,fov] [--prior 20]
//     Fits each view's pose to its control points: `points: [{ px: [u, v],
//     at: [x, z, y?] | { lon, lat, y? }, up?, what }]`, u and v the point's
//     place in the photograph as fractions of its width and height (0,0 top
//     left), `at` where it is in the site's frame; a point without y stands
//     `up` (default 0) over the ground shoot.mjs found under it, as do the
//     eye's `up`, so shoot the views once first (<shots-dir>/shots.json).
//     Least squares over the free parameters (default: bearing and tilt, and
//     with three points or more x, z and y too; fov only when named), with
//     the position held to its start by a weak prior (--prior, m); writes
//     the pose back and prints the residuals in pixels of a 1280 px shot.
//     A point may instead lie anywhere on a vertical edge (`vertical: true`,
//     at: [x, z]: a building's corner; its residual is the distance across the
//     edge's image) or on a line (`line: [[x, z, y], [x, z, y]]`: a wall's head).
//     Points may be switched off (`off: true`); each gets its residualPx. With
//     six points or more the fit is a perspective-n-point solve: position,
//     bearing, tilt, roll and focal length (add k1, cx, cy by --free).
//     Control points for it are best the model's wall corners where the scan
//     measures them (llaqta.mjs --lines numbers the candidates; overlay
//     --corners shows them): `at: [x, z, y]` with y given needs no shots.
//   node tools/review/photos.mjs overlay <views.json> <lines-dir> <out-dir> [--only a,b] [--crop u0,v0,u1,v1] [--corners [w|b]] [--cclass scan,osm] [--width 1600] [--max 500] [--skip face]
//     The model's edges (llaqta.mjs --lines) over each photograph through its
//     fitted camera, hidden where the model hides them, walls coloured by
//     what placed their line; control points as crosses (photograph) and
//     rings (pose). --crop zooms; --corners numbers the candidate corners (w:
//     the walls' head corners only; b: the buildings' corners only). --on
//     <shots-dir>: over the model's shot of the view instead (shoot.mjs).
//   node tools/review/photos.mjs grid <views.json> <name> <out.png> [--crop u0,v0,u1,v1] [--step 0.01]
//     A crop of the photograph with a grid in fractions, to read points off.
//   node tools/review/photos.mjs plan <views.json> <lines-dir> <out.png> --box x0,z0,x1,z1 [--only a] [--corners w] [--scan | --built] [--range lo,hi] [--traced]
//     (--scan: the scan's ground under it, hue by height over the box (or
//     --range), violet low to red high; --built: the model's ground the same
//     way (llaqta.mjs --lines with --box);
//     --traced: the traced lines the network starts from, dashed, labelled;
//     --bare: without the model's edges)
//   node tools/review/photos.mjs pick <views.json> <name> u,v[;u,v..] [--y h]
//     where each photo point's ray from the fitted pose meets the scan (and,
//     with --y, where it crosses the level h).
//   node tools/review/photos.mjs scan x,z[;x,z..] [--r 2]
//     prints the scan round each point (ground/top and mask per 0.5 m cell,
//     model frame): the heights for control points.
//     The plan in a box with the buildings' numbered corners and the cameras.
//   node tools/review/photos.mjs vary <views.json> <name> <out.json> --at x,z[,up];x,z[,up];...
//     Candidate positions for one view (named <name>~1, ~2, ...), to shoot,
//     fit and compare side by side when the place is uncertain; the best
//     goes back into the view file by hand.
//   node tools/review/photos.mjs search <out.json> --at lon,lat[;lon,lat...] [--radius 150] [--site machu-picchu]
//     Geotagged Wikimedia Commons files within --radius m of each point (the
//     camera's place as the file records it), openly licensed ones only (CC0,
//     CC BY, CC BY-SA, public domain), with their size, licence, author,
//     date, the camera's place in the site's frame and its heading where
//     recorded; sorted by distance. One request a second. A list to look at,
//     not views: pick from it and add views by hand or with `views`.
//   node tools/review/photos.mjs fetch <views.json> [--width 1600]
//     Downloads each view's photograph from Wikimedia Commons (through the
//     API's thumbnail, about --width px) into data/raw/photos/<site>/<ID>.jpg
//     (gitignored: photographs are never committed) with its EXIF in
//     meta.json beside it. One request a second, a generic User-Agent.
//
// A photo view is an ordinary view (README.md) plus
//   photo: { id, page, author, licence, licenceUrl, date, file }
//   bearing (deg clockwise from north; instead of yaw), tilt (deg, up +),
//   fov (horizontal, deg), size ("WxH", the photograph's aspect),
//   fit: { quality: good | fair | rough | none, note }  (how well the pose was fitted).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { args } from './lib.mjs';

const A = args(process.argv.slice(2), ['scan', 'traced', 'built', 'bare']);
const [cmd, ...rest] = A._;
const UA = 'tawantinsuyu-review/1.0 (three.js reconstruction of Inca sites; photo comparison; read-only)';
const API = 'https://commons.wikimedia.org/w/api.php';
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const titleOf = (page) => decodeURIComponent(page.split('/wiki/')[1]).replace(/_/g, ' ');

/** The photo list: the fenced json block after "## Photo list", or a bare JSON array. */
function photoList(file) {
  const text = readFileSync(file, 'utf8');
  if (file.endsWith('.json')) return JSON.parse(text);
  const m = text.split(/^## Photo list/m)[1]?.match(/```json\n([\s\S]*?)```/);
  if (!m) throw new Error(`${file}: no fenced json block after "## Photo list"`);
  return JSON.parse(m[1]);
}

// Cameras whose EXIF lacks FocalLengthIn35mmFormat: crop factor (35 mm
// diagonal over the sensor's) and the sensor's aspect, from the makers'
// specifications (wide end in 35 mm terms over the actual focal length).
const CAMERAS = {
  'DMC-TZ10': { crop: 25 / 4.1, aspect: 4 / 3 },
  'DMC-TZ20': { crop: 24 / 4.3, aspect: 4 / 3 },
  'DMC-TZ61': { crop: 24 / 4.3, aspect: 4 / 3 },
  'Canon PowerShot SX30 IS': { crop: 24 / 4.3, aspect: 4 / 3 },
  'DSC-W120': { crop: 35 / 5.35, aspect: 4 / 3 },
  'iPhone 14 Pro Max': { crop: 24 / 6.86, aspect: 4 / 3 },
  'Canon EOS 50D': { crop: 1.6, aspect: 3 / 2 },
  'NIKON D90': { crop: 1.52, aspect: 3 / 2 },
  'SAMSUNG GX10': { crop: 1.53, aspect: 3 / 2 },
};
const num = (v) => { const [a, b] = String(v).split('/').map(Number); return b ? a / b : a; };

/**
 * Horizontal field of view (deg) from EXIF, or null: the 35 mm equivalent
 * focal length (given, or from the camera's crop factor) over the width of a
 * 43.27 mm diagonal at the sensor's aspect; a portrait frame takes the short side.
 */
export function fovFromExif(meta, width, height) {
  const cam = CAMERAS[String(meta?.Model ?? '').trim()];
  const f35 = Number(meta?.FocalLengthIn35mmFormat) || (cam && meta?.FocalLength ? num(meta.FocalLength) * cam.crop : 0);
  if (!f35) return null;
  const a = cam?.aspect ?? Math.max(width, height) / Math.min(width, height);
  const long = 43.27 * a / Math.hypot(a, 1);
  const across = width >= height ? long : long / a;
  return +(2 * Math.atan(across / (2 * f35)) * 180 / Math.PI).toFixed(1);
}

async function views([listFile, out]) {
  if (!listFile || !out) throw new Error('usage: photos.mjs views <photo-list.md> <views.json> [--site id] [--ids a,b]');
  const site = A.site ?? 'machu-picchu';
  const { SITES, lonLatToFrame } = await import('../../src/shared/config.js');
  const ids = A.ids ? new Set(A.ids.split(',')) : null;
  const doc = existsSync(out) ? JSON.parse(readFileSync(out, 'utf8')) : { site, note: '', views: [] };
  const metaFile = join('data/raw/photos', site, 'meta.json');
  const meta = existsSync(metaFile) ? JSON.parse(readFileSync(metaFile, 'utf8')) : {};
  let added = 0;
  for (const p of photoList(listFile)) {
    if (ids && !ids.has(p.id)) continue;
    const name = p.id.toLowerCase();
    if (doc.views.some((v) => v.name === name)) continue;
    const q = lonLatToFrame(SITES[site].origin, p.camera.lon, p.camera.lat);
    const m = meta[p.id];
    const fov = m ? fovFromExif(m.exif, m.width, m.height) : null;
    doc.views.push({
      name,
      photo: { id: p.id, page: p.page, author: p.author, licence: p.licence, licenceUrl: p.licenceUrl, date: p.date, file: `data/raw/photos/${site}/${p.id}.jpg` },
      x: +q.x.toFixed(1), z: +q.z.toFixed(1), up: 1.6, bearing: p.bearing, tilt: 0,
      fov: fov ?? 60, size: m ? sizeFor(m.width, m.height) : '1200x800',
      fit: { quality: 'none', note: `estimate from the photo list (${p.camera.basis}); fov ${fov ? 'from EXIF' : 'guessed'}` },
    });
    added++;
  }
  writeFileSync(out, `${JSON.stringify(doc, null, 1)}\n`);
  console.log(`${out}: ${added} views added, ${doc.views.length} in all`);
}

/** A shot size near 1280 px wide at the photograph's aspect. */
const sizeFor = (w, h) => `1280x${2 * Math.round((1280 * h) / w / 2)}`;

async function fetchPhotos([file]) {
  if (!file) throw new Error('usage: photos.mjs fetch <views.json> [--width 1600]');
  const doc = JSON.parse(readFileSync(file, 'utf8'));
  const width = Number(A.width ?? 1600);
  const list = doc.views.filter((v) => v.photo);
  const site = doc.site;
  const dir = join('data/raw/photos', site);
  mkdirSync(dir, { recursive: true });
  const metaFile = join(dir, 'meta.json');
  const meta = existsSync(metaFile) ? JSON.parse(readFileSync(metaFile, 'utf8')) : {};
  // Image info for up to 50 files a request.
  const todo = list.filter((v) => !meta[v.photo.id] || !existsSync(join(dir, `${v.photo.id}.jpg`)));
  for (let i = 0; i < todo.length; i += 50) {
    const batch = todo.slice(i, i + 50);
    const u = new URL(API);
    Object.entries({ action: 'query', format: 'json', prop: 'imageinfo', iiprop: 'url|size|metadata', iiurlwidth: String(width), titles: batch.map((v) => titleOf(v.photo.page)).join('|') })
      .forEach(([k, val]) => u.searchParams.set(k, val));
    const res = await fetch(u, { headers: { 'User-Agent': UA } });
    if (!res.ok) throw new Error(`${u}: ${res.status}`);
    const json = await res.json();
    const norm = new Map((json.query.normalized ?? []).map((n) => [n.to, n.from]));
    for (const pg of Object.values(json.query.pages)) {
      const info = pg.imageinfo?.[0];
      const asked = norm.get(pg.title) ?? pg.title;
      const v = batch.find((b) => titleOf(b.photo.page) === asked || titleOf(b.photo.page) === pg.title);
      if (!v || !info) { console.warn(`no image info for ${pg.title}`); continue; }
      const exif = Object.fromEntries((info.metadata ?? []).filter((e) => typeof e.value !== 'object').map((e) => [e.name, e.value]));
      const keep = ['Make', 'Model', 'FocalLength', 'FocalLengthIn35mmFormat', 'DateTimeOriginal', 'Orientation', 'GPSLatitude', 'GPSLongitude'];
      meta[v.photo.id] = { page: v.photo.page, width: info.width, height: info.height, thumb: info.thumburl, exif: Object.fromEntries(keep.filter((k) => k in exif).map((k) => [k, exif[k]])) };
    }
    await pause(1000);
  }
  for (const v of list) {
    const m = meta[v.photo.id];
    const out = join(dir, `${v.photo.id}.jpg`);
    if (!m?.thumb || existsSync(out)) continue;
    let res;
    for (let tries = 0; tries < 4; tries++) {
      res = await fetch(m.thumb, { headers: { 'User-Agent': UA } });
      if (res.status !== 429) break;
      console.warn(`${v.photo.id}: 429, waiting`);
      await pause(10000 * (tries + 1));
    }
    if (!res.ok) { console.warn(`${v.photo.id}: ${res.status} ${m.thumb}`); continue; }
    writeFileSync(out, Buffer.from(await res.arrayBuffer()));
    const fov = fovFromExif(m.exif, m.width, m.height);
    console.log(`${v.photo.id}: ${out} (${m.width}x${m.height} original; ${m.exif.Model ?? '?'}, ${m.exif.FocalLength ?? '?'} mm${fov ? `, ${fov}° across` : ''})`);
    await pause(1000);
  }
  writeFileSync(metaFile, `${JSON.stringify(meta, null, 1)}\n`);
}

const DEG = Math.PI / 180;

/**
 * Where scene point P falls in the photograph of a camera at pose q: [u, v]
 * as fractions of its width and height (0,0 top left), or null behind it.
 * q: x, y, z (eye, m), bearing (deg from north), tilt (deg, up +), fov
 * (horizontal, deg), and optionally roll (deg, the frame turned clockwise
 * about its axis, so the horizon falls to the right), k1 (radial distortion:
 * a point r focal lengths off the axis lands at r(1 + k1 r²)) and cx, cy
 * (the principal point's offset from the centre, fractions of the width and
 * height: a cropped photograph). The viewer draws q without roll, k1, cx and cy.
 */
export function project(q, aspect, P) {
  const b = q.bearing * DEG, t = q.tilt * DEG, r = (q.roll ?? 0) * DEG;
  const F = [Math.sin(b) * Math.cos(t), Math.sin(t), -Math.cos(b) * Math.cos(t)];
  const R0 = [Math.cos(b), 0, Math.sin(b)];
  const U0 = [R0[1] * F[2] - R0[2] * F[1], R0[2] * F[0] - R0[0] * F[2], R0[0] * F[1] - R0[1] * F[0]];
  const d = [P.x - q.x, P.y - q.y, P.z - q.z];
  const dot = (a, c) => a[0] * c[0] + a[1] * c[1] + a[2] * c[2];
  const f = dot(d, F);
  if (f <= 0) return null;
  const a0 = dot(d, R0) / f, b0 = dot(d, U0) / f;
  // The frame turned clockwise by r: a point's image turns anticlockwise.
  const xn = a0 * Math.cos(r) + b0 * Math.sin(r), yn = -a0 * Math.sin(r) + b0 * Math.cos(r);
  const s = 1 + (q.k1 ?? 0) * (xn * xn + yn * yn);
  const k = 1 / (2 * Math.tan(q.fov * DEG / 2));
  return [0.5 + (q.cx ?? 0) + xn * s * k, 0.5 + (q.cy ?? 0) - yn * s * k * aspect];
}

/** Levenberg–Marquardt over `free` keys of q; residuals(q) -> array. */
function solve(q0, free, residuals, steps) {
  let q = { ...q0 }, r = residuals(q), cost = r.reduce((s, v) => s + v * v, 0), lambda = 1e-3;
  for (let it = 0; it < 200; it++) {
    const J = free.map((k) => { const qq = { ...q, [k]: q[k] + steps[k] }; return residuals(qq).map((v, i) => (v - r[i]) / steps[k]); });
    const n = free.length;
    const A = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => J[i].reduce((s, v, m) => s + v * J[j][m], 0)));
    const g = J.map((col) => col.reduce((s, v, m) => s + v * r[m], 0));
    let improved = false;
    for (let tries = 0; tries < 10 && !improved; tries++) {
      const M = A.map((row, i) => row.map((v, j) => v + (i === j ? lambda * (A[i][i] || 1) : 0)));
      const delta = gauss(M, g.map((v) => -v));
      const qn = { ...q };
      free.forEach((k, i) => { qn[k] += delta[i]; });
      const rn = residuals(qn), cn = rn.reduce((s, v) => s + v * v, 0);
      if (cn < cost) { q = qn; r = rn; improved = cost - cn > 1e-14; cost = cn; lambda /= 3; } else lambda *= 4;
    }
    if (!improved) break;
  }
  return q;
}

function gauss(M, b) {
  const n = b.length, a = M.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(a[r][c]) > Math.abs(a[p][c])) p = r;
    [a[c], a[p]] = [a[p], a[c]];
    for (let r = c + 1; r < n; r++) { const f = a[r][c] / a[c][c]; for (let k = c; k <= n; k++) a[r][k] -= f * a[c][k]; }
  }
  const x = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) x[r] = (a[r][n] - a[r].slice(r + 1, n).reduce((s, v, i) => s + v * x[r + 1 + i], 0)) / a[r][r];
  return x;
}

async function fit([file, shotsDir]) {
  if (!file) throw new Error('usage: photos.mjs fit <views.json> [<shots-dir>] [--only a,b] [--free keys] [--prior m]');
  const doc = JSON.parse(readFileSync(file, 'utf8'));
  const { SITES, lonLatToFrame } = await import('../../src/shared/config.js');
  const shots = shotsDir && existsSync(join(shotsDir, 'shots.json'))
    ? Object.fromEntries(JSON.parse(readFileSync(join(shotsDir, 'shots.json'), 'utf8')).views.map((v) => [v.name, v])) : {};
  const only = A.only ? new Set(A.only.split(',')) : null;
  const prior = Number(A.prior ?? 20);
  const steps = { x: 0.05, z: 0.05, y: 0.05, bearing: 0.01, tilt: 0.01, roll: 0.01, fov: 0.01, k1: 0.002, cx: 0.0005, cy: 0.0005 };
  for (const v of doc.views) {
    if (!v.points?.length || (only && !only.has(v.name))) continue;
    const shot = shots[v.name];
    const local = (p) => (Array.isArray(p) ? { x: p[0], z: p[1], y: p[2] } : { ...lonLatToFrame(SITES[doc.site].origin, p.lon, p.lat), y: p.y });
    const used = v.points.map((p, i) => ({ p, i })).filter(({ p }) => !p.off);
    const P = used.map(({ p, i }) => {
      if (p.line) {
        const [a, b] = p.line.map((q) => ({ x: q[0], z: q[1], y: q[2] }));
        return { ...a, b, px: p.px, what: p.what ?? `#${i}`, i, line: true };
      }
      const l = local(p.at);
      if (p.vertical) return { x: l.x, z: l.z, y: l.y ?? v.y - 20, px: p.px, what: p.what ?? `#${i}`, i, vertical: true };
      const y = l.y ?? (shot?.points?.[i] ?? NaN) + (p.up ?? 0);
      if (!Number.isFinite(y)) throw new Error(`${v.name} point ${i}: no height (give y, or shoot the view and pass its folder)`);
      return { x: l.x, z: l.z, y, px: p.px, what: p.what ?? `#${i}`, i };
    });
    if (!shot && !Number.isFinite(v.y)) { console.warn(`${v.name}: no absolute eye height (y) and no shot; shoot it first`); continue; }
    const [W, H] = v.size.split('x').map(Number), aspect = W / H;
    const q0 = { x: shot?.x ?? v.x, z: shot?.z ?? v.z, y: Number.isFinite(v.y) ? v.y : shot.eye, bearing: v.bearing, tilt: v.tilt ?? 0, roll: v.roll ?? 0, fov: v.fov, k1: v.k1 ?? 0, cx: v.cx ?? 0, cy: v.cy ?? 0 };
    // Two points: bearing and tilt; three to five: the position too; six or
    // more (a perspective-n-point fit): roll and focal length as well.
    const nObs = P.reduce((s, p) => s + (p.vertical || p.line ? 1 : 2), 0) / 2;
    const free = A.free ? A.free.split(',') : nObs >= 6 ? ['bearing', 'tilt', 'roll', 'x', 'z', 'y', 'fov'] : P.length >= 3 ? ['bearing', 'tilt', 'x', 'z', 'y'] : ['bearing', 'tilt'];
    // A point on a vertical edge (a building's corner): its distance from the edge's image.
    const pxOf = (q, p) => {
      const uv = project(q, aspect, p);
      if (!uv) return [1280, 1280];
      if (!p.vertical && !p.line) return [(uv[0] - p.px[0]) * 1280, ((uv[1] - p.px[1]) * 1280) / aspect];
      const up = project(q, aspect, p.line ? p.b : { ...p, y: p.y + 4 });
      if (!up) return [1280];
      const ex = up[0] - uv[0], ey = (up[1] - uv[1]) / aspect, l = Math.hypot(ex, ey) || 1;
      return [((p.px[0] - uv[0]) * ey - ((p.px[1] - uv[1]) / aspect) * ex) / l * 1280];
    };
    const res = (q) => [
      ...P.flatMap((p) => pxOf(q, p).map((d) => d / 1280)),
      ...['x', 'z', 'y'].filter((k) => free.includes(k)).map((k) => (0.002 * (q[k] - q0[k])) / prior),
    ];
    const q = solve(q0, free, res, steps);
    const err = P.map((p) => Math.hypot(...pxOf(q, p)));
    const rms = Math.sqrt(err.reduce((s, d) => s + d * d, 0) / err.length);
    const med = [...err].sort((a, b) => a - b)[Math.floor(err.length / 2)];
    v.bearing = +(((q.bearing % 360) + 360) % 360).toFixed(3);
    v.tilt = +q.tilt.toFixed(3);
    for (const k of ['roll', 'fov', 'k1', 'cx', 'cy']) if (free.includes(k)) v[k] = +q[k].toFixed(k === 'k1' || k === 'cx' || k === 'cy' ? 4 : 3);
    if (free.includes('x') || free.includes('z')) { v.x = +q.x.toFixed(2); v.z = +q.z.toFixed(2); }
    if (free.includes('y')) { v.y = +q.y.toFixed(2); delete v.up; }
    v.fit = { ...v.fit, residualPx: +rms.toFixed(1), points: P.length, free: free.join(',') };
    v.points.forEach((p) => { delete p.residualPx; });
    P.forEach((p, n) => { v.points[p.i].residualPx = +err[n].toFixed(1); });
    console.log(`${v.name}: ${P.length} points, free ${free.join(',')}; rms ${rms.toFixed(1)} px, median ${med.toFixed(1)} px (of 1280); moved ${Math.hypot(q.x - q0.x, q.z - q0.z).toFixed(1)} m, eye ${q.y.toFixed(2)} m at ${q.x.toFixed(1)},${q.z.toFixed(1)}; bearing ${v.bearing}°, tilt ${v.tilt}°, roll ${q.roll.toFixed(2)}°, fov ${q.fov.toFixed(2)}°${free.includes('k1') ? `, k1 ${q.k1.toFixed(3)}` : ''}`);
    P.forEach((p, n) => console.log(`   ${String(p.i).padStart(2)} ${p.what}: ${err[n].toFixed(1)} px${err[n] > 3 * med && err[n] > 4 ? '  <- outlier' : ''}`));
  }
  writeFileSync(file, `${JSON.stringify(doc, null, 1)}\n`);
}

/**
 * The model drawn over each photograph (overlay): the edges llaqta.mjs
 * --lines wrote, projected through the view's fitted camera (roll and
 * distortion included), cut where the model's own surfaces hide them, coloured
 * by what placed each wall's line; the control points as crosses (where the
 * photograph shows them) joined to rings (where the pose puts them).
 */
async function overlay([file, linesDir, outDir]) {
  if (!file || !linesDir || !outDir) throw new Error('usage: photos.mjs overlay <views.json> <lines-dir> <out-dir> [--only a,b] [--crop u0,v0,u1,v1] [--corners] [--width 1600] [--max 500] [--skip face,building]');
  const THREE = await import('three');
  const { MeshBVH } = await import('three-mesh-bvh');
  const doc = JSON.parse(readFileSync(file, 'utf8'));
  const only = A.only ? new Set(A.only.split(',')) : null;
  const L = JSON.parse(readFileSync(join(linesDir, 'lines.json'), 'utf8'));
  const tri = new Float32Array(readFileSync(join(linesDir, 'occluder.bin')).buffer.slice(0));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(tri, 3));
  const t0 = Date.now();
  const bvh = new MeshBVH(g);
  console.log(`occluder: ${(tri.length / 9 / 1e6).toFixed(2)} M triangles, BVH in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  const ray = new THREE.Ray();
  const skip = new Set((A.skip ?? '').split(',').filter(Boolean));
  const maxD = Number(A.max ?? 500);
  const crop = A.crop ? A.crop.split(',').map(Number) : [0, 0, 1, 1];
  const outW = Number(A.width ?? 1600);
  mkdirSync(outDir, { recursive: true });
  const { launch } = await import('./lib.mjs');
  const browser = await launch();
  for (const v of doc.views) {
    if (!v.photo || (only && !only.has(v.name))) continue;
    if (!Number.isFinite(v.y)) { console.warn(`${v.name}: no fitted eye (y); fit it first`); continue; }
    const [W, H] = v.size.split('x').map(Number), aspect = W / H;
    // --on <shots-dir>: over the model's own shot of the view (which has no roll, distortion or offset).
    const q = A.on ? { ...v, roll: 0, k1: 0, cx: 0, cy: 0 } : { ...v };
    const eye = new THREE.Vector3(q.x, q.y, q.z);
    const visible = (x, y, z) => {
      const d = Math.hypot(x - q.x, y - q.y, z - q.z);
      ray.origin.copy(eye);
      ray.direction.set(x - q.x, y - q.y, z - q.z).divideScalar(d);
      const hit = bvh.raycastFirst(ray, THREE.DoubleSide, 0, d);
      return !hit || hit.distance > d - (0.12 + 0.004 * d);
    };
    const inCrop = (uv) => uv && uv[0] >= crop[0] - 0.02 && uv[0] <= crop[2] + 0.02 && uv[1] >= crop[1] - 0.02 && uv[1] <= crop[3] + 0.02;
    const runs = {};
    let n = 0;
    for (const [cls, , x0, y0, z0, x1, y1, z1] of L.segs) {
      if (skip.has(cls)) continue;
      const dm = Math.hypot((x0 + x1) / 2 - q.x, (z0 + z1) / 2 - q.z);
      if (dm > maxD) continue;
      const a = project(q, aspect, { x: x0, y: y0, z: z0 }), b = project(q, aspect, { x: x1, y: y1, z: z1 });
      if (!inCrop(a) && !inCrop(b)) continue;
      const len = Math.hypot(x1 - x0, y1 - y0, z1 - z0), step = Math.max(0.15, 0.0018 * Math.max(dm, 1));
      const k = Math.max(1, Math.ceil(len / step));
      let run = null;
      for (let i = 0; i <= k; i++) {
        const t = i / k, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, z = z0 + (z1 - z0) * t;
        const uv = project(q, aspect, { x, y, z });
        n++;
        if (uv && visible(x, y, z)) { (run ??= []).push(uv); } else if (run) { if (run.length > 1) (runs[cls] ??= []).push(run); run = null; }
      }
      if (run?.length > 1) (runs[cls] ??= []).push(run);
    }
    // The control points, and (with --corners) the numbered candidates in view.
    const cps = (v.points ?? []).map((p, i) => {
      if (p.line) {
        const [a, b] = p.line.map((r) => project(q, aspect, { x: r[0], z: r[1], y: r[2] }));
        return { i, px: p.px, uv: a, top: b, seg: true, off: !!p.off };
      }
      const at = Array.isArray(p.at) ? { x: p.at[0], z: p.at[1], y: p.at[2] } : null;
      const base = at && (Number.isFinite(at.y) ? at : p.vertical ? { ...at, y: q.y - 20 } : null);
      return { i, px: p.px, uv: base ? project(q, aspect, base) : null, top: p.vertical && base ? project(q, aspect, { ...base, y: base.y + 4 }) : null, off: !!p.off };
    });
    const shown = (c) => c.uv && c.uv[0] >= crop[0] && c.uv[0] <= crop[2] && c.uv[1] >= crop[1] && c.uv[1] <= crop[3];
    const corners = A.corners && A.corners !== 'b' ? L.corners.map(([x, z, y, cls], i) => ({ i, cls, uv: Math.hypot(x - q.x, z - q.z) <= maxD ? project(q, aspect, { x, y, z }) : null, x, y, z }))
      .filter((c) => shown(c) && (!A.cclass || A.cclass.split(',').includes(c.cls)) && visible(c.x, c.y, c.z)) : [];
    // Building corners: their vertical edge from the floor up 3 m, labelled b<n>.
    const bcorners = A.corners && A.corners !== 'w' ? (L.buildings ?? []).map(([x, z, y], i) => ({ i, x, z, y: y ?? q.y - 20, uv: Math.hypot(x - q.x, z - q.z) <= maxD ? project(q, aspect, { x, y: y ?? q.y - 20, z }) : null, top: project(q, aspect, { x, y: (y ?? q.y - 20) + 3, z }) }))
      .filter((c) => shown(c) && c.top) : [];
    // Draw: the crop of the photograph at outW px, the lines over it.
    const cw = crop[2] - crop[0], ch = crop[3] - crop[1];
    const outH = Math.round((outW * ch * H) / (cw * W));
    const X = (u) => (((u - crop[0]) / cw) * outW).toFixed(1), Y = (vv) => (((vv - crop[1]) / ch) * outH).toFixed(1);
    const sw = Math.max(1, Math.min(2.5, 1.2 / Math.sqrt(cw)));
    const svg = [`<svg xmlns="http://www.w3.org/2000/svg" width="${outW}" height="${outH}" style="position:absolute;left:0;top:0">`];
    for (const [cls, rs] of Object.entries(runs)) {
      const thin = cls === 'face';
      svg.push(`<path fill="none" stroke="${L.classes[cls]}" stroke-width="${(thin ? 0.6 : 1) * sw}" stroke-opacity="${thin ? 0.55 : 0.95}"${cls === 'face' ? ' stroke-dasharray="3 3"' : ''} d="${rs.map((r) => `M${r.map((p) => `${X(p[0])},${Y(p[1])}`).join('L')}`).join('')}"/>`);
    }
    for (const c of corners) svg.push(`<circle cx="${X(c.uv[0])}" cy="${Y(c.uv[1])}" r="3" fill="#ff2" stroke="#000"/><text x="${+X(c.uv[0]) + 4}" y="${+Y(c.uv[1]) - 3}" font-size="11" fill="#ff2" stroke="#000" stroke-width="2.5" paint-order="stroke">${c.i}</text>`);
    for (const c of bcorners) svg.push(`<line x1="${X(c.uv[0])}" y1="${Y(c.uv[1])}" x2="${X(c.top[0])}" y2="${Y(c.top[1])}" stroke="#f6f" stroke-width="1.5"/><text x="${+X(c.top[0]) + 3}" y="${+Y(c.top[1])}" font-size="11" fill="#f6f" stroke="#000" stroke-width="2.5" paint-order="stroke">b${c.i}</text>`);
    for (const c of cps) {
      const [u, vv] = c.px, col = c.off ? '#aaa' : '#f0f';
      svg.push(`<path d="M${+X(u) - 6},${Y(vv)}h12M${X(u)},${+Y(vv) - 6}v12" stroke="${col}" stroke-width="2"/><text x="${+X(u) + 6}" y="${+Y(vv) + 14}" font-size="12" fill="${col}" stroke="#000" stroke-width="2.5" paint-order="stroke">${c.i}</text>`);
      if (c.seg && c.uv && c.top) svg.push(`<line x1="${X(c.uv[0])}" y1="${Y(c.uv[1])}" x2="${X(c.top[0])}" y2="${Y(c.top[1])}" stroke="#0ff" stroke-width="2"/>`);
      else if (c.uv && c.top) svg.push(`<line x1="${X(c.uv[0] + (c.top[0] - c.uv[0]) * -3)}" y1="${Y(c.uv[1] + (c.top[1] - c.uv[1]) * -3)}" x2="${X(c.uv[0] + (c.top[0] - c.uv[0]) * 4)}" y2="${Y(c.uv[1] + (c.top[1] - c.uv[1]) * 4)}" stroke="#0ff" stroke-width="1"/>`);
      else if (c.uv) svg.push(`<circle cx="${X(c.uv[0])}" cy="${Y(c.uv[1])}" r="5" fill="none" stroke="#0ff" stroke-width="1.5"/><line x1="${X(u)}" y1="${Y(vv)}" x2="${X(c.uv[0])}" y2="${Y(c.uv[1])}" stroke="#0ff" stroke-width="1"/>`);
    }
    svg.push('</svg>');
    const legend = Object.keys(runs).map((c) => `<span style="color:${L.classes[c]}">■ ${c}</span>`).join(' ');
    const bg = A.on ? join(A.on, `${v.name}.png`) : v.photo.file;
    const img = readFileSync(bg).toString('base64');
    const html = `<body style="margin:0;background:#000"><div style="position:relative;width:${outW}px;height:${outH}px;overflow:hidden">
      <img src="data:image/${A.on ? 'png' : 'jpeg'};base64,${img}" style="position:absolute;left:${(-crop[0] / cw) * outW}px;top:${(-crop[1] / ch) * outH}px;width:${outW / cw}px;height:${outH / ch}px">${svg.join('')}</div>
      <div style="font:13px system-ui;color:#eee;padding:3px 6px;background:#111">${v.name} · ${v.photo.author}, ${v.photo.licence} · fit ${v.fit?.residualPx ?? '?'} px rms (${v.fit?.points ?? 0} points) · ${legend}</div></body>`;
    const page = await browser.newPage({ viewport: { width: outW, height: outH + 24 } });
    await page.setContent(html);
    const out = join(outDir, `${v.name}${A.on ? '-model' : ''}${A.crop ? `-${crop.map((c) => Math.round(c * 100)).join('-')}` : ''}.png`);
    await page.screenshot({ path: out, fullPage: true });
    await page.close();
    console.log(`${v.name}: ${n} samples, ${corners.length} corners, ${bcorners.length} building corners -> ${out}`);
  }
  await browser.close();
}

/**
 * A plan of the edges (llaqta.mjs --lines) in a box, with the buildings'
 * numbered corners (b<n>), the walls' head corners (with --corners w) and the
 * views' cameras and fields of view: to tell which corner a photograph shows.
 */
async function plan([file, linesDir, out]) {
  if (!file || !linesDir || !out || !A.box) throw new Error('usage: photos.mjs plan <views.json> <lines-dir> <out.png> --box x0,z0,x1,z1 [--only a,b] [--corners w] [--scale 8]');
  const [x0, z0, x1, z1] = A.box.split(',').map(Number), K = Number(A.scale ?? 8);
  const L = JSON.parse(readFileSync(join(linesDir, 'lines.json'), 'utf8'));
  const doc = JSON.parse(readFileSync(file, 'utf8'));
  const only = A.only ? new Set(A.only.split(',')) : null;
  const inb = (x, z) => x >= x0 && x <= x1 && z >= z0 && z <= z1;
  const X = (x) => ((x - x0) * K).toFixed(1), Z = (z) => ((z - z0) * K).toFixed(1);
  const svg = [`<svg xmlns="http://www.w3.org/2000/svg" width="${(x1 - x0) * K}" height="${(z1 - z0) * K}" style="background:#f4f1ea;font:10px sans-serif">`];
  // --scan / --built: the scan's ground or the model's (llaqta.mjs --lines --box) under the lines, on one colour ramp (--range lo,hi).
  let ramp = A.range ? A.range.split(',').map(Number) : null;
  const shade = (get, R) => {
    if (!ramp) {
      const ys = [];
      for (let z = z0; z < z1; z += R) for (let x = x0; x < x1; x += R) { const y = get(x + R / 2, z + R / 2); if (Number.isFinite(y)) ys.push(y); }
      ys.sort((a, b) => a - b);
      ramp = [ys[Math.floor(ys.length * 0.02)] ?? 0, ys[Math.floor(ys.length * 0.98)] ?? 1];
    }
    const [lo, hi] = ramp;
    svg.push(`<text x="4" y="${(z1 - z0) * K - 6}" fill="#333">${A.built ? 'model' : 'scan'} ${lo.toFixed(1)} m (violet) to ${hi.toFixed(1)} m (red)</text>`);
    for (let z = z0; z < z1; z += R) for (let x = x0; x < x1; x += R) {
      const y = get(x + R / 2, z + R / 2);
      if (!Number.isFinite(y)) continue;
      const yw = get(x - R / 2, z + R / 2), yn = get(x + R / 2, z - R / 2);
      const sh = Number.isFinite(yw) && Number.isFinite(yn) ? Math.max(-1, Math.min(1, ((y - yw) + (y - yn)) / 1.5)) : 0;
      const hue = 270 * (1 - Math.max(0, Math.min(1, (y - lo) / (hi - lo || 1)))), light = 70 + 12 * sh;
      svg.push(`<rect x="${X(x)}" y="${Z(z)}" width="${R * K + 0.5}" height="${R * K + 0.5}" fill="hsl(${hue.toFixed(0)},45%,${light.toFixed(0)}%)"/>`);
    }
  };
  if (A.built) {
    const G = L.ground;
    if (!G) throw new Error('plan --built: run llaqta.mjs --lines with --box');
    shade((x, z) => { const i = Math.floor((x - G.x0) / G.res), j = Math.floor((z - G.z0) / G.res); return i < 0 || j < 0 || i >= G.w || j >= G.h ? NaN : G.y[j * G.w + i]; }, G.res);
  } else if (A.scan) {
    process.env.BAKE_SITE ??= 'machu-picchu';
    const { loadMeasured } = await import('../bake/measured.mjs');
    const M = loadMeasured();
    shade((x, z) => M.atAll(x, z), 0.5);
  }
  for (let x = Math.ceil(x0 / 10) * 10; x <= x1; x += 10) svg.push(`<line x1="${X(x)}" y1="0" x2="${X(x)}" y2="${(z1 - z0) * K}" stroke="#ccc"/><text x="${+X(x) + 2}" y="10" fill="#999">${x}</text>`);
  for (let z = Math.ceil(z0 / 10) * 10; z <= z1; z += 10) svg.push(`<line x1="0" y1="${Z(z)}" x2="${(x1 - x0) * K}" y2="${Z(z)}" stroke="#ccc"/><text x="2" y="${+Z(z) - 2}" fill="#999">${z}</text>`);
  for (const [cls, , ax, ay, az, bx, by, bz] of A.bare ? [] : L.segs) {
    if (cls === 'building' || cls === 'face' || (!inb(ax, az) && !inb(bx, bz)) || Math.hypot(bx - ax, bz - az) < 0.05) continue;
    svg.push(`<line x1="${X(ax)}" y1="${Z(az)}" x2="${X(bx)}" y2="${Z(bz)}" stroke="${cls === 'outline' ? '#999' : L.classes[cls]}" stroke-width="1"/>`);
  }
  if (A.traced) {
    // The traced lines the network starts from, dashed and labelled: OpenStreetMap's green, the scan's blue.
    process.env.BAKE_SITE ??= 'machu-picchu';
    const { loadFeatures } = await import('../bake/features.mjs');
    for (const f of loadFeatures().features) {
      if (f.kind !== 'terrace' || !f.layer.startsWith('llaqta') || !f.points.some((q) => inb(q.x, q.z))) continue;
      const c = f.layer === 'llaqta-cast' ? L.classes.scan : L.classes.osm;
      svg.push(`<polyline points="${f.points.map((q) => `${X(q.x)},${Z(q.z)}`).join(' ')}" fill="none" stroke="${c}" stroke-width="1.5" stroke-dasharray="5 3"/>`);
      const m = f.points[f.points.length >> 1];
      svg.push(`<text x="${+X(m.x) + 3}" y="${Z(m.z)}" fill="${c}" font-size="9">${f.id.replace('cast-step-', 's').replace('cast-terrace-', 't').replace(/^w14608772/, 'w')}</text>`);
    }
  }
  (L.buildings ?? []).forEach(([x, z, y, key], i) => {
    if (!inb(x, z)) return;
    svg.push(`<circle cx="${X(x)}" cy="${Z(z)}" r="2.5" fill="#d0d"/><text x="${+X(x) + 3}" y="${+Z(z) - 3}" fill="#a0a">b${i}</text>`);
  });
  if (A.corners === 'w') L.corners.forEach(([x, z, y], i) => { if (inb(x, z)) svg.push(`<circle cx="${X(x)}" cy="${Z(z)}" r="1.5" fill="#f80"/><text x="${+X(x) + 2}" y="${+Z(z) + 9}" fill="#c60" font-size="8">${i} ${y.toFixed(1)}</text>`); });
  for (const v of doc.views) {
    if (only && !only.has(v.name)) continue;
    const r = 400, b = v.bearing * DEG, h = (v.fov / 2) * DEG;
    const ray = (a) => `${X(v.x + r * Math.sin(a))},${Z(v.z - r * Math.cos(a))}`;
    svg.push(`<path d="M${X(v.x)},${Z(v.z)}L${ray(b - h)}M${X(v.x)},${Z(v.z)}L${ray(b + h)}" stroke="#06c" stroke-dasharray="4 3"/><circle cx="${X(v.x)}" cy="${Z(v.z)}" r="4" fill="#06c"/><text x="${+X(v.x) + 5}" y="${Z(v.z)}" fill="#06c">${v.name}</text>`);
  }
  svg.push('</svg>');
  const { launch } = await import('./lib.mjs');
  const browser = await launch();
  const page = await browser.newPage({ viewport: { width: (x1 - x0) * K, height: (z1 - z0) * K } });
  await page.setContent(`<body style="margin:0">${svg.join('')}</body>`);
  await page.screenshot({ path: out });
  await browser.close();
  console.log(out);
}

/** A crop of a photograph, enlarged, with a grid in fractions of its width and height (to read control points off). */
async function grid([file, name, out]) {
  if (!file || !name || !out) throw new Error('usage: photos.mjs grid <views.json> <name> <out.png> [--crop u0,v0,u1,v1] [--width 1400] [--step 0.01]');
  const doc = JSON.parse(readFileSync(file, 'utf8'));
  const v = doc.views.find((w) => w.name === name);
  const crop = A.crop ? A.crop.split(',').map(Number) : [0, 0, 1, 1];
  const [W, H] = v.size.split('x').map(Number);
  const outW = Number(A.width ?? 1400), cw = crop[2] - crop[0], ch = crop[3] - crop[1], outH = Math.round((outW * ch * H) / (cw * W));
  const step = Number(A.step ?? (cw > 0.5 ? 0.05 : cw > 0.2 ? 0.02 : 0.01));
  const lines = [];
  const dec = step < 0.01 ? 3 : 2;
  for (let u = Math.ceil(crop[0] / step) * step; u <= crop[2] + 1e-9; u += step) {
    const x = ((u - crop[0]) / cw) * outW;
    lines.push(`<line x1="${x}" y1="0" x2="${x}" y2="${outH}" stroke="#ff0" stroke-opacity="0.5"/><text x="${x + 2}" y="12" font-size="11" fill="#ff0" stroke="#000" stroke-width="2" paint-order="stroke">${u.toFixed(dec)}</text>`);
  }
  for (let t = Math.ceil(crop[1] / step) * step; t <= crop[3] + 1e-9; t += step) {
    const y = ((t - crop[1]) / ch) * outH;
    lines.push(`<line x1="0" y1="${y}" x2="${outW}" y2="${y}" stroke="#ff0" stroke-opacity="0.5"/><text x="2" y="${y - 2}" font-size="11" fill="#ff0" stroke="#000" stroke-width="2" paint-order="stroke">${t.toFixed(dec)}</text>`);
  }
  const img = readFileSync(v.photo.file).toString('base64');
  const { launch } = await import('./lib.mjs');
  const browser = await launch();
  const page = await browser.newPage({ viewport: { width: outW, height: outH } });
  await page.setContent(`<body style="margin:0"><div style="position:relative;width:${outW}px;height:${outH}px;overflow:hidden"><img src="data:image/${A.on ? 'png' : 'jpeg'};base64,${img}" style="position:absolute;left:${(-crop[0] / cw) * outW}px;top:${(-crop[1] / ch) * outH}px;width:${outW / cw}px;height:${outH / ch}px"><svg width="${outW}" height="${outH}" style="position:absolute;left:0;top:0">${lines.join('')}</svg></div></body>`);
  await page.screenshot({ path: out });
  await browser.close();
  console.log(out);
}

function vary([file, name, out]) {
  if (!file || !name || !out || !A.at) throw new Error('usage: photos.mjs vary <views.json> <name> <out.json> --at x,z[,up];...');
  const doc = JSON.parse(readFileSync(file, 'utf8'));
  const v = doc.views.find((w) => w.name === name);
  if (!v) throw new Error(`no view ${name}`);
  const views = A.at.split(';').map((s, i) => {
    const [x, z, up] = s.split(',').map(Number);
    const c = { ...v, name: `${name}~${i + 1}`, x, z, up: up ?? v.up ?? 1.6 };
    delete c.y;
    return c;
  });
  writeFileSync(out, `${JSON.stringify({ site: doc.site, views }, null, 1)}\n`);
  console.log(`${out}: ${views.length} candidates for ${name}`);
}

async function search([out]) {
  if (!out || !A.at) throw new Error('usage: photos.mjs search <out.json> --at lon,lat[;lon,lat] [--radius 150]');
  const site = A.site ?? 'machu-picchu';
  const { SITES, lonLatToFrame } = await import('../../src/shared/config.js');
  const radius = Number(A.radius ?? 150);
  const found = new Map();
  const get = async (params) => {
    const u = new URL(API);
    Object.entries({ format: 'json', ...params }).forEach(([k, v]) => u.searchParams.set(k, v));
    for (let tries = 0; ; tries++) {
      const res = await fetch(u, { headers: { 'User-Agent': UA } });
      await pause(1000);
      if (res.ok) return res.json();
      if (res.status !== 429 || tries >= 4) throw new Error(`${u}: ${res.status}`);
      console.warn(`429, waiting ${15 * (tries + 1)} s`);
      await pause(15000 * (tries + 1));
    }
  };
  for (const at of A.at.split(';')) {
    const [lon, lat] = at.split(',').map(Number);
    const geo = await get({ action: 'query', list: 'geosearch', gscoord: `${lat}|${lon}`, gsradius: String(radius), gsnamespace: '6', gslimit: '500', gsprop: 'type|name' });
    for (const g of geo.query?.geosearch ?? []) if (!found.has(g.title)) found.set(g.title, { title: g.title, lat: g.lat, lon: g.lon });
  }
  const titles = [...found.keys()];
  const OPEN = /^(cc0|cc[- ]by(-sa)?[- ][\d.]+|public domain|pd)/i;
  for (let i = 0; i < titles.length; i += 25) {
    const json = await get({ action: 'query', prop: 'imageinfo|coordinates', iiprop: 'size|extmetadata', coprop: 'type|dim|heading', coprimary: 'all', titles: titles.slice(i, i + 25).join('|') });
    for (const pg of Object.values(json.query?.pages ?? {})) {
      const f = found.get(pg.title), info = pg.imageinfo?.[0], m = info?.extmetadata ?? {};
      if (!f || !info) continue;
      const strip = (s) => String(s ?? '').replace(/<[^>]*>/g, '').trim();
      Object.assign(f, { width: info.width, height: info.height, licence: strip(m.LicenseShortName?.value), author: strip(m.Artist?.value).slice(0, 80),
        date: strip(m.DateTimeOriginal?.value).slice(0, 10), heading: pg.coordinates?.find((c) => c.primary !== undefined)?.heading ?? pg.coordinates?.[0]?.heading ?? null });
    }
  }
  const list = [...found.values()].filter((f) => f.licence && OPEN.test(f.licence) && Math.max(f.width, f.height) >= 1500).map((f) => {
    const q = lonLatToFrame(SITES[site].origin, f.lon, f.lat);
    return { ...f, page: `https://commons.wikimedia.org/wiki/${encodeURIComponent(f.title.replace(/ /g, '_'))}`, x: +q.x.toFixed(1), z: +q.z.toFixed(1) };
  }).sort((a, b) => a.title.localeCompare(b.title));
  writeFileSync(out, `${JSON.stringify(list, null, 1)}\n`);
  console.log(`${out}: ${list.length} openly licensed geotagged files of ${found.size} found`);
}

// The scan round points (model frame): ground (with wall feet and steps), wall
// top and mask class per 0.5 m cell over a small window, for control points'
// heights; only scan-measured heights should pin a pose.
async function scan([pts]) {
  if (!pts) throw new Error('usage: photos.mjs scan x,z[;x,z..] [--r cells]');
  process.env.BAKE_SITE ??= 'machu-picchu';
  const { loadMeasured } = await import('../bake/measured.mjs');
  const { decodeGreyPng } = await import('../bake/png.mjs');
  const { SITE_DATA } = await import('../../src/shared/config.js');
  const M = loadMeasured(), G = M.json.grid, dir = `${SITE_DATA}/levels`;
  const top = decodeGreyPng(readFileSync(`${dir}/${G.files.top}`)), ground = decodeGreyPng(readFileSync(`${dir}/${G.files.ground}`)), mask = decodeGreyPng(readFileSync(`${dir}/${G.files.mask}`));
  const r = Number(A.r ?? 2), code = '.gewvo';
  for (const s of pts.split(';')) {
    const [x, z] = s.split(',').map(Number), sh = M.shiftAt(x, z);
    console.log(`scan at ${x},${z} (shift ${sh.x.toFixed(2)},${sh.z.toFixed(2)}); rows north to south, x west to east, ground/top (mask g ground, e edge, w wall top, v plants)`);
    for (let b = -r; b <= r; b++) {
      const row = [];
      for (let a = -r; a <= r; a++) {
        const i = Math.floor((x - sh.x - G.x0) / G.res) + a, j = Math.floor((z - sh.z - G.z0) / G.res) + b, k = j * G.width + i;
        const g = ground.data[k] ? (G.base + ground.data[k] / 100).toFixed(2) : '-', t = top.data[k] ? (G.base + top.data[k] / 100).toFixed(2) : '-';
        row.push(`${code[mask.data[k]] ?? '?'}${g}/${t}`.padEnd(17));
      }
      console.log(`${(z + b * G.res).toFixed(1).padStart(7)} ${row.join('')}`);
    }
  }
}

// Photograph points back onto the scan: each pixel's ray from the fitted
// pose, marched (0.05 m) until it passes under the scan's ground (wall feet
// and steps included, model frame); prints where. For reading where a
// photographed structure lies in plan from one well-posed view.
async function pick([file, name, pts]) {
  if (!pts) throw new Error('usage: photos.mjs pick <views.json> <name> u,v[;u,v..] (fractions of the photo)');
  process.env.BAKE_SITE ??= 'machu-picchu';
  const { loadMeasured } = await import('../bake/measured.mjs');
  const M = loadMeasured();
  const v = JSON.parse(readFileSync(file, 'utf8')).views.find((w) => w.name === name);
  const [W, H] = v.size.split('x').map(Number), aspect = W / H;
  const b = v.bearing * DEG, t = (v.tilt ?? 0) * DEG, r = (v.roll ?? 0) * DEG, k = 1 / (2 * Math.tan(v.fov * DEG / 2));
  const F = [Math.sin(b) * Math.cos(t), Math.sin(t), -Math.cos(b) * Math.cos(t)], R0 = [Math.cos(b), 0, Math.sin(b)];
  const U0 = [R0[1] * F[2] - R0[2] * F[1], R0[2] * F[0] - R0[0] * F[2], R0[0] * F[1] - R0[1] * F[0]];
  for (const s of pts.split(';')) {
    const [u, w] = s.split(',').map(Number);
    const xn = (u - 0.5 - (v.cx ?? 0)) / k, yn = -(w - 0.5 - (v.cy ?? 0)) / (k * aspect);
    const a0 = xn * Math.cos(r) - yn * Math.sin(r), b0 = xn * Math.sin(r) + yn * Math.cos(r);
    const d = [0, 1, 2].map((i) => F[i] + a0 * R0[i] + b0 * U0[i]), n = Math.hypot(...d);
    let hit = null, last = null;
    for (let m = 1; m < 400 && !hit; m += 0.05) {
      const x = v.x + (d[0] / n) * m, y = v.y + (d[1] / n) * m, z = v.z + (d[2] / n) * m, g = M.atAll(x, z);
      if (Number.isFinite(g) && y <= g) hit = { x, z, y: g, m, gap: last && m - last > 0.3 };
      if (Number.isFinite(g)) last = m;
    }
    // --y h: also where the ray crosses the level h (a step or tread whose height is known but the scan does not see).
    const lv = A.y !== undefined && Math.abs(d[1]) > 1e-9 ? (Number(A.y) - v.y) / (d[1] / n) : NaN;
    const at = lv > 0 ? `; level ${Number(A.y).toFixed(2)} at x ${(v.x + (d[0] / n) * lv).toFixed(2)} z ${(v.z + (d[2] / n) * lv).toFixed(2)} (${lv.toFixed(1)} m)` : '';
    console.log(`${name} ${u},${w}: ${hit ? `x ${hit.x.toFixed(2)} z ${hit.z.toFixed(2)} scan ${hit.y.toFixed(2)} at ${hit.m.toFixed(1)} m${hit.gap ? ' (after a gap in the scan)' : ''}` : 'no scan ground hit'}${at}`);
  }
}

if (cmd === 'views') await views(rest);
else if (cmd === 'pick') await pick(rest);
else if (cmd === 'scan') await scan(rest);
else if (cmd === 'search') await search(rest);
else if (cmd === 'overlay') await overlay(rest);
else if (cmd === 'grid') await grid(rest);
else if (cmd === 'plan') await plan(rest);
else if (cmd === 'vary') vary(rest);
else if (cmd === 'fit') await fit(rest);
else if (cmd === 'fetch') await fetchPhotos(rest);
else {
  console.error('usage: node tools/review/photos.mjs views <photo-list.md> <views.json> | fit <views.json> <shots-dir> | vary <views.json> <name> <out.json> --at x,z;.. | fetch <views.json>');
  process.exit(2);
}
