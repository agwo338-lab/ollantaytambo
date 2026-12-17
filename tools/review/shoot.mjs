// Screenshots of named views from the running viewer (vite dev or preview).
//
//   node tools/review/shoot.mjs <views.json> <outdir> [--url http://localhost:5173/]
//     [--query terrain=v2] [--scale 1|2] [--size 1280x720] [--only name,name]
//     [--stats] [--labels] [--readout] [--press KeyU] [--timeout 120]
//
// Views (tools/review/views/*.json; format in tools/review/README.md) are in a site's own scene
// coordinates and are placed in the frame the page draws (a region's) with
// siteFrame. The page is loaded once per region (or lone site) and the camera
// moved between views; each shot waits until the viewer reports nothing in
// flight (world.busy()) and the eye's adaptation has settled, then draws at
// full density. Writes <name>.png and shots.json (where each view landed,
// how long it took to settle; with --stats the overlay's frame time and draw
// numbers measured over a few seconds, and the draw alone, waited for:
// drawMs). --press: keys pressed once the page
// is ready (KeyU: the evidence overlay). Exits 1 on page errors.
// --hide a,b hides the scene's objects of those names (e.g. 'vegetation far')
// before each shot, to see what one part of the scene costs.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { args, launch } from './lib.mjs';

const A = args(process.argv.slice(2), ['stats', 'labels', 'readout']);
const [file, outdir] = A._;
if (!file || !outdir) {
  console.error('usage: node tools/review/shoot.mjs <views.json> <outdir> [--url U] [--query k=v&..] [--scale 1|2] [--size WxH] [--only a,b] [--stats] [--labels] [--readout] [--timeout s]');
  process.exit(2);
}
const url = new URL(A.url ?? 'http://localhost:5173/');
const scale = Number(A.scale ?? 1);
const [W, H] = (A.size ?? '1280x720').split('x').map(Number);
const timeout = Number(A.timeout ?? 120) * 1000;
const STAND = 1.6; // default eye (and target) height above the ground, m
const DEG = Math.PI / 180;

const { SITES, lonLatToFrame, regionOf, siteFrame } = await import('../../src/shared/config.js');

// --- Views, resolved to the drawn frame ---------------------------------------
const raw = JSON.parse(readFileSync(file, 'utf8'));
const list = Array.isArray(raw) ? raw : raw.views;
const only = A.only ? new Set(A.only.split(',')) : null;
const views = list.filter((v) => !only || only.has(v.name)).map((v) => {
  const site = v.site ?? raw.site;
  if (!SITES[site]) throw new Error(`view ${v.name}: unknown site ${site}`);
  const f = siteFrame(site);
  const local = (p) => (p.lon !== undefined ? lonLatToFrame(SITES[site].origin, p.lon, p.lat) : { x: p.x, z: p.z });
  const toFrame = (p) => { const l = local(p); return { x: f.x + f.scaleX * l.x, z: f.z + l.z }; };
  const at = toFrame(v);
  const look = v.look && (Array.isArray(v.look) ? { x: v.look[0], z: v.look[1], y: v.look[2] } : v.look);
  return {
    name: v.name, site, page: regionOf(site)?.id ?? site, local: local(v), at,
    y: v.y ?? null, up: v.up ?? STAND,
    look: look ? { ...toFrame(look), y: look.y ?? null, up: v.lookUp ?? STAND } : null,
    // Photo views (photos.mjs) give a compass bearing and tilt in degrees, a horizontal fov and the photo's size.
    yaw: v.bearing !== undefined ? -v.bearing * DEG : v.yaw ?? 0,
    pitch: v.tilt !== undefined ? v.tilt * DEG : v.pitch ?? 0,
    size: v.size ? v.size.split('x').map(Number) : [W, H],
    fov: v.fov ?? null,
    // Control points of a photo view (photos.mjs fit): the ground under each is recorded.
    points: (v.points ?? []).map((p) => (p.line ? toFrame({ x: p.line[0][0], z: p.line[0][1] }) : toFrame(Array.isArray(p.at) ? { x: p.at[0], z: p.at[1] } : p.at))),
  };
});
if (only) for (const n of only) if (!views.some((v) => v.name === n)) console.warn(`no view named ${n}`);
mkdirSync(outdir, { recursive: true });

// --- The page -----------------------------------------------------------------
const browser = await launch();
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: scale });
const errors = [];
page.on('pageerror', (e) => { errors.push(e.message); console.error(`page error: ${e.message}`); });
page.on('console', (m) => { if (m.type() === 'error') console.warn(`console: ${m.text().slice(0, 300)}`); });

const HIDE = ['#overlay', '#keyhint', '#flyspeed', ...(A.readout ? [] : ['#hud', '#lookat', '#minimap', '#crosshair', '#review-stats']), ...(A.labels ? [] : ['#landmarks'])];
let loaded = null;
async function open(v) {
  const u = new URL(url);
  u.searchParams.set('site', v.site);
  u.searchParams.set('res', 'fixed'); // the viewer leaves the density to us
  for (const [k, val] of new URLSearchParams(A.query ?? '')) u.searchParams.set(k, val);
  if (A.stats) u.hash = 'stats';
  const t = Date.now();
  await page.goto(u.href);
  await page.waitForFunction(() => document.getElementById('overlay')?.classList.contains('ready'), null, { timeout: 600000 });
  await page.addStyleTag({ content: `${HIDE.join(', ')} { display: none !important; }` });
  // Each view is placed and settled at half density (quicker frames), then drawn at full.
  await page.evaluate(() => {
    const s = [...document.body.children].find((e) => e.tagName === 'DIV' && !e.id && e.style.font.includes('monospace'));
    if (s) s.id = 'review-stats';
    window.dispatchEvent(new Event('resize')); // the minimap measures its (now hidden) box again
    window.__app.renderer.setPixelRatio(0.5 * Math.min(devicePixelRatio, 2));
  });
  // Check the frame against the viewer's own (world.toFrame), on this view.
  const got = await page.evaluate(({ site, local }) => {
    const rec = window.__app.world.records.get(site);
    return rec ? window.__app.world.toFrame(rec, local.x, local.z) : null;
  }, v);
  if (!got || Math.hypot(got.x - v.at.x, got.z - v.at.z) > 0.01) throw new Error(`frame mismatch for ${v.site}: viewer ${JSON.stringify(got)}, siteFrame ${JSON.stringify(v.at)}`);
  for (const key of A.press ? A.press.split(',') : []) await page.keyboard.press(key);
  console.log(`loaded ${u.href} in ${((Date.now() - t) / 1000).toFixed(0)} s`);
  loaded = v.page;
}

// Places the camera for a view from the ground the viewer has now; returns the eye.
const FOV = 70; // the viewer's own vertical field of view (src/main.js)
const place = (v) => page.evaluate(({ v, FOV }) => {
  const { player, camera, groundAt, world } = window.__app;
  // A horizontal fov (deg) becomes the camera's vertical one at the shot's aspect.
  const aspect = v.size[0] / v.size[1];
  const fov = v.fov ? 2 * Math.atan(Math.tan(v.fov * Math.PI / 360) / aspect) * 180 / Math.PI : FOV;
  if (Math.abs(camera.fov - fov) > 1e-6) { camera.fov = fov; camera.updateProjectionMatrix(); }
  const eyeOffset = camera.position.y - player.position.y; // eye height over the feet
  const g = groundAt(v.at.x, v.at.z, 10000);
  const eye = v.y ?? (g ?? 3000) + v.up;
  let { yaw, pitch } = v;
  if (v.look) {
    const tg = groundAt(v.look.x, v.look.z, 10000);
    const ty = v.look.y ?? (tg ?? eye) + v.look.up;
    const dx = v.look.x - v.at.x, dz = v.look.z - v.at.z;
    yaw = Math.atan2(-dx, -dz);
    pitch = Math.atan2(ty - eye, Math.hypot(dx, dz));
  }
  player.flying = true;
  player.velocity.x = player.velocity.y = player.velocity.z = 0;
  player.position.x = v.at.x; player.position.y = eye - eyeOffset; player.position.z = v.at.z;
  player.yaw = yaw; player.pitch = pitch;
  world.update({ x: v.at.x, y: eye, z: v.at.z });
  return { eye, ground: g, yaw, pitch };
}, { v, FOV });

// Waits until nothing is in flight and the exposure holds, over three polls.
async function settle() {
  const t0 = Date.now();
  let calm = 0, last = null;
  const frames = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
  await frames();
  while (Date.now() - t0 < timeout) {
    await page.waitForTimeout(250);
    await frames();
    const s = await page.evaluate(() => ({ busy: window.__app.world.busy(), exposure: window.__app.adaptation?.exposure ?? 1 }));
    const steady = last && Math.abs(s.exposure / last.exposure - 1) < 0.003;
    calm = s.busy === 0 && steady ? calm + 1 : 0;
    last = s;
    if (calm >= 3) return { ms: Date.now() - t0, settled: true };
  }
  return { ms: Date.now() - t0, settled: false };
}

const results = [];
const tStart = Date.now();
let size = [W, H];
for (const v of views) {
  if (loaded !== v.page) await open(v);
  if (v.size[0] !== size[0] || v.size[1] !== size[1]) {
    size = v.size;
    await page.setViewportSize({ width: size[0], height: size[1] }); // the viewer's resize handler sets the aspect
  }
  let where = await place(v);
  let s = await settle();
  // The ground may have come in meanwhile (a town's platforms over the terrain): place again.
  const again = await place(v);
  if (Math.abs(again.eye - where.eye) > 0.01 || Math.abs(again.pitch - where.pitch) > 1e-3) {
    const s2 = await settle();
    s = { ms: s.ms + s2.ms, settled: s2.settled };
  }
  where = again;
  const pointGround = v.points.length ? await page.evaluate((ps) => ps.map((p) => window.__app.groundAt(p.x, p.z, 10000)), v.points) : null;
  if (!s.settled) console.warn(`${v.name}: not settled after ${timeout / 1000} s; shot anyway`);
  await page.evaluate(() => new Promise((r) => {
    window.__app.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => r())));
  }));
  if (A.hide) await page.evaluate((names) => window.__app.scene.traverse((o) => { if (names.includes(o.name)) o.visible = false; }), A.hide.split(','));
  const png = join(outdir, `${v.name}.png`);
  await page.screenshot({ path: png });
  let stats = null;
  if (A.stats) {
    stats = await page.evaluate(async () => {
      // Frame intervals over 3 s at full density, and the #stats overlay's last reading.
      const ts = [];
      await new Promise((res) => { const t0 = performance.now(); const f = (t) => { ts.push(t); if (t - t0 < 3000) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
      const d = ts.slice(1).map((t, i) => t - ts[i]).sort((a, b) => a - b);
      const q = (p) => +d[Math.min(d.length - 1, Math.floor(p * d.length))].toFixed(1);
      const text = document.getElementById('review-stats')?.textContent ?? '';
      const m = text.match(/(\d+) draws\s+(\d+)k tris/);
      // The draw itself, waited for: the scene rendered and one pixel read back (which waits for
      // the GPU), ten times after two to warm up; its median has no display's frame quantum in it.
      const { renderer, scene, camera } = window.__app, gl = renderer.getContext(), px = new Uint8Array(4), dr = [];
      for (let k = 0; k < 12; k++) {
        const t = performance.now();
        renderer.render(scene, camera);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        if (k >= 2) dr.push(performance.now() - t);
      }
      dr.sort((a, b) => a - b);
      const rec = window.__app.world.active;
      return { frames: d.length, median: q(0.5), p95: q(0.95), drawMs: +dr[dr.length >> 1].toFixed(1), overlay: text, draws: m ? +m[1] : null, ktris: m ? +m[2] : null,
        terrain2: rec.terrain2?.stats().tiles ?? null, vegetation: rec.vegetation?.stats() ?? null };
    });
    console.log(`  ${v.name}: ${stats.median} ms median, ${stats.p95} ms p95, draw ${stats.drawMs} ms, ${stats.draws} draws, ${stats.ktris}k tris`);
  }
  await page.evaluate(() => window.__app.renderer.setPixelRatio(0.5 * Math.min(devicePixelRatio, 2)));
  results.push({ name: v.name, site: v.site, x: +v.local.x.toFixed(2), z: +v.local.z.toFixed(2), eye: +where.eye.toFixed(2),
    ground: where.ground === null ? null : +where.ground.toFixed(2), yaw: +where.yaw.toFixed(4), pitch: +where.pitch.toFixed(4),
    settleMs: s.ms, settled: s.settled, stats,
    ...(pointGround ? { points: pointGround.map((g) => (g === null ? null : +g.toFixed(2))) } : {}) });
  console.log(`${v.name}: ${s.settled ? 'settled' : 'NOT settled'} in ${(s.ms / 1000).toFixed(1)} s -> ${png}`);
}
writeFileSync(join(outdir, 'shots.json'), JSON.stringify({ url: url.href, query: A.query ?? '', scale, views: results }, null, 1));
await browser.close();
console.log(`${results.length} views in ${((Date.now() - tStart) / 1000).toFixed(0)} s${errors.length ? `; ${errors.length} page errors` : ''}`);
process.exit(errors.length ? 1 : 0);
