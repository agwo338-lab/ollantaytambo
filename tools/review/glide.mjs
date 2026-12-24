// A flight by the E key (src/player/glide.js) through the running viewer.
//
//   node tools/review/glide.mjs <outdir> [--url http://localhost:5173/] [--from x,z,up] [--to name]
//     [--shots 6] [--size 640x360] [--query k=v&..]
//
// Puts the player hovering at --from (the region's frame; default over
// Ollantaytambo), looking at the place, starts the flight as the key does and
// steps it by the page's own frames. Prints the time of planning, the flight's
// length, the least, usual and greatest height over the ground on the way, the road it follows (m), how far from the place
// it ended and what was still loading then; writes --shots pictures.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { args, enter, launch } from './lib.mjs';

const A = args(process.argv.slice(2)), out = A._[0];
if (!out) { console.error('usage: node tools/review/glide.mjs <outdir> [--url U] [--from x,z,up] [--to name] [--shots n] [--size WxH] [--query k=v&..]'); process.exit(2); }
mkdirSync(out, { recursive: true });
const [x, z, up] = (A.from ?? '150,150,120').split(',').map(Number), to = A.to ?? 'Machu Picchu', shots = Number(A.shots ?? 6);
const [width, height] = (A.size ?? '640x360').split('x').map(Number);
const browser = await launch(), page = await browser.newPage({ viewport: { width, height } });
page.on('pageerror', (e) => console.error(`page error: ${e.message}`));
const u = new URL(A.url ?? 'http://localhost:5173/');
u.searchParams.set('site', A.site ?? 'ollantaytambo');
u.searchParams.set('res', 'fixed');
for (const [k, v] of new URLSearchParams(A.query ?? '')) u.searchParams.set(k, v);
await page.goto(u.href);
await enter(page);
const plan = await page.evaluate(async ({ x, z, up, to }) => {
  const app = window.__app, P = app.player, wait = (n) => new Promise((r) => { const f = () => (n-- > 0 ? requestAnimationFrame(f) : r()); f(); });
  const eye = app.camera.position.y - P.position.y;
  P.flying = true;
  P.position.x = x; P.position.z = z; P.position.y = (app.groundAt(x, z, 10000) ?? 2800) + up;
  // Look at the place until its name is the one nearest the crosshair.
  const there = app.landmarks.find(to), seen = new Set();
  if (!there) return { error: 'no place of that name' };
  for (let k = 0; k < 30 && app.landmarks.aimed?.name !== to; k++) {
    P.yaw = Math.atan2(-(there.x - x), -(there.z - z)); P.pitch = 0; P.velocity.x = P.velocity.y = P.velocity.z = 0;
    app.camera.position.set(x, P.position.y + eye, z);
    await wait(2);
    if (app.landmarks.aimed) seen.add(app.landmarks.aimed.name);
  }
  const aimed = app.landmarks.aimed;
  if (aimed?.name !== to) return { error: `it cannot be looked at from there, only ${[...seen].join(', ')}` };
  app.controls.active = true;
  const t0 = performance.now();
  app.startGlide();
  const ms = performance.now() - t0, g = app.glide;
  if (!g) return { error: 'no flight' };
  let least = Infinity, at = 0;
  const over = [];
  for (let i = 5; i < 100; i++) { const p = g.at((g.duration * i) / 100), h = p.y - (app.groundAt(p.x, p.z, 10000) ?? -Infinity); over.push(h); if (h < least) { least = h; at = i / 100; } }
  over.sort((a, b) => a - b);
  return { place: aimed, ms: +ms.toFixed(1), seconds: +g.duration.toFixed(1), least: +least.toFixed(0), at, usual: +over[over.length >> 1].toFixed(0), most: +over.at(-1).toFixed(0), road: g.road ? +g.road.toFixed(0) : 0 };
}, { x, z, up, to });
console.log(JSON.stringify(plan));
if (!plan.error) {
  for (let i = 0; i < shots; i++) {
    // Forward by the glide's own clock to the next picture's moment.
    await page.evaluate(({ s }) => { const g = window.__app.glide; if (g) g.t = Math.max(g.t, g.duration * s); }, { s: i === shots - 1 ? 0.999 : (i + 0.5) / shots });
    await page.waitForTimeout(700);
    await page.screenshot({ path: join(out, `glide-${i + 1}.png`) });
  }
  await page.waitForFunction(() => !window.__app.glide, null, { timeout: 60000 });
  const end = await page.evaluate((p) => { const q = window.__app.player.position; return { ended: +Math.hypot(q.x - p.x, q.z - p.z).toFixed(0), loading: window.__app.world.busy() }; }, plan.place);
  console.log(JSON.stringify(end));
  await page.waitForFunction(() => window.__app.world.busy() === 0, null, { timeout: 120000, polling: 300 }).catch(() => console.log('still loading after 120 s'));
  await page.waitForTimeout(1000);
  await page.screenshot({ path: join(out, `glide-${shots + 1}.png`) });
}
await browser.close();
