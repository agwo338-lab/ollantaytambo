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
//   node tools/review/photos.mjs vary <views.json> <name> <out.json> --at x,z[,up];x,z[,up];...
//     Candidate positions for one view (named <name>~1, ~2, ...), to shoot,
//     fit and compare side by side when the place is uncertain; the best
//     goes back into the view file by hand.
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

const A = args();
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

/** Where scene point P falls in a pinhole camera at pose q (no roll): [u, v] as fractions, or null behind. */
export function project(q, aspect, P) {
  const b = q.bearing * DEG, t = q.tilt * DEG;
  const F = [Math.sin(b) * Math.cos(t), Math.sin(t), -Math.cos(b) * Math.cos(t)];
  const R = [Math.cos(b), 0, Math.sin(b)];
  const U = [R[1] * F[2] - R[2] * F[1], R[2] * F[0] - R[0] * F[2], R[0] * F[1] - R[1] * F[0]];
  const d = [P.x - q.x, P.y - q.y, P.z - q.z];
  const dot = (a, c) => a[0] * c[0] + a[1] * c[1] + a[2] * c[2];
  const f = dot(d, F);
  if (f <= 0) return null;
  const k = 1 / (2 * Math.tan(q.fov * DEG / 2));
  return [0.5 + (dot(d, R) / f) * k, 0.5 - (dot(d, U) / f) * k * aspect];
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
  if (!file || !shotsDir) throw new Error('usage: photos.mjs fit <views.json> <shots-dir> [--only a,b] [--free keys] [--prior m]');
  const doc = JSON.parse(readFileSync(file, 'utf8'));
  const { SITES, lonLatToFrame } = await import('../../src/shared/config.js');
  const shots = Object.fromEntries(JSON.parse(readFileSync(join(shotsDir, 'shots.json'), 'utf8')).views.map((v) => [v.name, v]));
  const only = A.only ? new Set(A.only.split(',')) : null;
  const prior = Number(A.prior ?? 20);
  const steps = { x: 0.05, z: 0.05, y: 0.05, bearing: 0.01, tilt: 0.01, fov: 0.01 };
  for (const v of doc.views) {
    if (!v.points?.length || (only && !only.has(v.name))) continue;
    const shot = shots[v.name];
    if (!shot) { console.warn(`${v.name}: not in ${shotsDir}/shots.json; shoot it first`); continue; }
    const local = (p) => (Array.isArray(p) ? { x: p[0], z: p[1], y: p[2] } : { ...lonLatToFrame(SITES[doc.site].origin, p.lon, p.lat), y: p.y });
    const P = v.points.map((p, i) => {
      const l = local(p.at);
      const y = l.y ?? (shot.points?.[i] ?? NaN) + (p.up ?? 0);
      if (!Number.isFinite(y)) throw new Error(`${v.name} point ${i}: no height (give y, or shoot the view again)`);
      return { x: l.x, z: l.z, y, px: p.px, what: p.what ?? `#${i}` };
    });
    const [W, H] = v.size.split('x').map(Number), aspect = W / H;
    const q0 = { x: shot.x, z: shot.z, y: shot.eye, bearing: v.bearing, tilt: v.tilt ?? 0, fov: v.fov };
    const free = A.free ? A.free.split(',') : P.length >= 3 ? ['bearing', 'tilt', 'x', 'z', 'y'] : ['bearing', 'tilt'];
    const res = (q) => [
      ...P.flatMap((p) => { const uv = project(q, aspect, p); return uv ? [uv[0] - p.px[0], (uv[1] - p.px[1]) / aspect] : [1, 1]; }),
      ...['x', 'z', 'y'].filter((k) => free.includes(k)).map((k) => (0.002 * (q[k] - q0[k])) / prior),
    ];
    const q = solve(q0, free, res, steps);
    const px = P.map((p) => { const uv = project(q, aspect, p); return uv ? Math.hypot(uv[0] - p.px[0], (uv[1] - p.px[1]) / aspect) * 1280 : Infinity; });
    const rms = Math.sqrt(px.reduce((s, d) => s + d * d, 0) / px.length);
    v.bearing = +(((q.bearing % 360) + 360) % 360).toFixed(2);
    v.tilt = +q.tilt.toFixed(2);
    if (free.includes('fov')) v.fov = +q.fov.toFixed(2);
    if (free.includes('x') || free.includes('z')) { v.x = +q.x.toFixed(2); v.z = +q.z.toFixed(2); }
    if (free.includes('y')) { v.y = +q.y.toFixed(2); delete v.up; }
    v.fit = { ...v.fit, residualPx: +rms.toFixed(1) };
    console.log(`${v.name}: ${P.length} points, free ${free.join(',')}; rms ${rms.toFixed(1)} px (of 1280); moved ${Math.hypot(q.x - q0.x, q.z - q0.z).toFixed(1)} m, eye ${q.y.toFixed(1)} m; bearing ${v.bearing}°, tilt ${v.tilt}°, fov ${q.fov.toFixed(1)}°`);
    P.forEach((p, i) => console.log(`   ${p.what}: ${px[i].toFixed(1)} px`));
  }
  writeFileSync(file, `${JSON.stringify(doc, null, 1)}\n`);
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

if (cmd === 'views') await views(rest);
else if (cmd === 'vary') vary(rest);
else if (cmd === 'fit') await fit(rest);
else if (cmd === 'fetch') await fetchPhotos(rest);
else {
  console.error('usage: node tools/review/photos.mjs views <photo-list.md> <views.json> | fit <views.json> <shots-dir> | vary <views.json> <name> <out.json> --at x,z;.. | fetch <views.json>');
  process.exit(2);
}
