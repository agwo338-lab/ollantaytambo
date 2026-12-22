// Screenshots of the interface's states from one page load of the viewer:
// the start card at four window sizes (loading and ready), the readout over
// bright and dark ground with place names, look-at, legend (U), article (Q),
// flight speed, the map (M) with a card, and an article page.
//
//   node tools/review/ui.mjs <outdir> [--url http://localhost:5173/] [--scale 1]
//
// Writes <state>.png; sheet.mjs lays two such folders side by side. Exits 1
// on page errors.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { args, enter, launch } from './lib.mjs';

const A = args();
const [outdir] = A._;
if (!outdir) {
  console.error('usage: node tools/review/ui.mjs <outdir> [--url U] [--scale N]');
  process.exit(2);
}
mkdirSync(outdir, { recursive: true });
const url = new URL(A.url ?? 'http://localhost:5173/');
url.searchParams.set('res', 'fixed');
url.searchParams.set('site', 'ollantaytambo');

const browser = await launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: Number(A.scale ?? 1) });
const errors = [];
page.on('pageerror', (e) => { errors.push(e.message); console.error(`page error: ${e.message}`); });
const shot = async (name) => { await page.screenshot({ path: join(outdir, `${name}.png`), timeout: 120000 }); console.log(name); };
const frames = (n = 3) => page.evaluate((n) => new Promise((r) => { const f = () => (n-- ? requestAnimationFrame(f) : r()); f(); }), n);
const size = async (width, height) => { await page.setViewportSize({ width, height }); await frames(); };

await page.goto(url.href, { waitUntil: 'commit' });
await page.waitForFunction(() => /^Loading [1-9]/.test(document.getElementById('status')?.textContent ?? ''), null, { timeout: 600000, polling: 100 })
  .then(() => shot('card-loading'), () => console.warn('no loading state seen'));
await page.waitForFunction(() => document.getElementById('overlay')?.classList.contains('ready'), null, { timeout: 600000 });
for (const [w, h] of [[1280, 720], [1920, 1080], [900, 600], [420, 800]]) {
  await size(w, h);
  await shot(`card-${w}x${h}`);
  const over = await page.evaluate(() => { const c = document.querySelector('.card'); return { card: c.getBoundingClientRect().height, scroll: c.scrollHeight - c.clientHeight, window: innerHeight }; });
  console.log(`  card ${over.card.toFixed(0)} px of ${over.window}, scrolls ${over.scroll} px`);
}
await size(1280, 720);
await enter(page);

// Stands the player at a point of the site's frame, `up` m over the ground.
const place = async (x, z, bearing, tilt, up = 0, ms = 6000) => {
  const put = () => page.evaluate(({ x, z, bearing, tilt, up }) => {
    const { player, groundAt, world } = window.__app;
    player.flying = up > 0;
    player.velocity.x = player.velocity.y = player.velocity.z = 0;
    player.position.x = x; player.position.z = z;
    player.position.y = (groundAt(x, z, 10000) ?? player.position.y) + up;
    player.yaw = -bearing * Math.PI / 180; player.pitch = tilt * Math.PI / 180;
    world.update({ x, y: player.position.y, z });
  }, { x, z, bearing, tilt, up });
  await put();
  await page.waitForTimeout(ms);
  await put();
  await page.waitForTimeout(1500);
};

// Bright: from above the town, the sunlit ground and sky. Dark: a street.
await place(-60, 80, 50, -12, 50, 15000);
await shot('hud-bright');
await page.evaluate(() => { const f = document.getElementById('flyspeed'); f.textContent = 'Fly speed 200%'; f.classList.add('shown'); });
await shot('flyspeed');
await page.evaluate(() => document.getElementById('flyspeed').classList.remove('shown'));
await place(9, 8, 24, -4);
await shot('hud-street');
await page.keyboard.press('KeyU');
await page.waitForTimeout(3000);
await shot('legend');
await page.keyboard.press('KeyU');
await page.keyboard.press('KeyQ');
await page.waitForTimeout(4000);
await shot('reader');
await size(900, 600);
await page.waitForTimeout(2000);
await shot('reader-900x600');
await size(1280, 720);
await page.keyboard.press('KeyQ');

await page.keyboard.press('KeyM');
await page.waitForTimeout(3000);
await shot('map');
// Machu Picchu's marker, from where the map is centred (START_SCALE px a degree).
const at = await page.evaluate(() => {
  const { player } = window.__app;
  return { x: player.position.x, z: player.position.z };
});
const { SITES, frameToLonLat } = await import('../../src/shared/config.js');

const me = frameToLonLat(SITES.ollantaytambo.origin, at.x, at.z), to = SITES['machu-picchu'].origin;
await page.mouse.click(640 + (to.lon - me.lon) * Math.cos(13.5 * Math.PI / 180) * 1500, 360 - (to.lat - me.lat) * 1500);
await page.waitForTimeout(1000);
await shot('map-card');
await page.keyboard.press('KeyM');

await page.goto(new URL('encyclopedia/inca-architecture.html', url).href);
await shot('article');

await browser.close();
process.exit(errors.length ? 1 : 0);
