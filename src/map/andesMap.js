// The map (M): the Andes from Quito to Santiago with the Inca roads, the
// sites and smaller places of the model, and where the player stands. Two canvases, the ground
// (ground.js, WebGL) under the lines, marks and names (2D, at the screen's
// resolution), a panel that
// lists the sites and the places near them, and a card at the mark picked. A frame is drawn only while
// something moves: the camera (camera.js), a name or a sheet fading in.
//
// This module and all it reads are fetched when the map is first opened, or
// ahead of that when the page is idle (index.js).
import { PLACES, REGIONS, SITES } from './places.js';
import { SITE_IDS } from '../shared/config.js';
import { LANDMARKS } from '../landmarks.js';
import { cosLat, createCamera, mercator } from './camera.js';
import { createGround, deepest, EXTENT, GROUND_FILES } from './ground.js';
import { createLabels } from './labels.js';
import { LINE_FILES, loadLines, WHOLE } from './lines.js';

const INK = '#1b1512', IVORY = '#f1e7d4', COCHINEAL = '#96202a';
const KM_PER_DEG = 111.32;
const CLOSE = [2200, 6500]; // px per degree it opens at: so that the nearest places are in the picture, within these
const SPOTS = 700;       // … from which on the smaller places show
const TAP = 6;           // px a finger may stray in a tap
const PAN = 900;         // px a second the arrow keys move
const sites = SITES.map((s) => ({ ...s, x: s.lon, y: mercator(s.lat), built: SITE_IDS.includes(s.id) }));
// The smaller places, each with the site nearest to it (the panel lists them there).
const apart = (a, b) => KM_PER_DEG * Math.hypot((a.lon - b.lon) * Math.cos((a.lat * Math.PI) / 180), a.lat - b.lat);
const allSpots = Object.entries(LANDMARKS).flatMap(([id, list]) => list.filter((l) => l.about).map((l) => ({
  ...l, id, spot: true, name: l.map ?? l.name, text: l.about, x: l.lon, y: mercator(l.lat), built: true,
  by: sites.reduce((a, b) => (apart(l, b) < apart(l, a) ? b : a)) })));
const places = PLACES.map((p) => ({ ...p, x: p.lon, y: mercator(p.lat) }));

/** Fetches the map's files, one after another, for the browser to keep. */
export async function prefetch() {
  for (const url of [...LINE_FILES, ...GROUND_FILES]) await fetch(url, { priority: 'low' }).then((r) => r.arrayBuffer());
}

// where(): the player's { lon, lat, yaw }; nearby(id): whether a site is in the
// scene already (the same region), so that travel(site or place) can move the
// player there without a reload.
export function createAndesMap(root, { where, onClose, nearby, travel }) {
  const spots = allSpots.filter((s) => nearby(s.id));
  const marks = [...sites, ...spots]; // what can be picked
  const near = (s) => spots.filter((t) => t.by === s).sort((a, b) => apart(a, s) - apart(b, s));
  const button = (s, i) => `<button type="button" data-mark="${i}"><span class="mark${s.built ? ' built' : ''}"></span>${s.name}</button>`;
  root.innerHTML = `
    <canvas class="ground"></canvas>
    <canvas class="lines" aria-hidden="true"></canvas>
    <section class="map-panel">
      <h2>Tawantinsuyu</h2>
      <ul class="map-sites">${sites.map((s, i) => `<li data-site="${s.id}">${button(s, i)}<ul hidden>${near(s).map((t) => `<li>${button(t, marks.indexOf(t))}</li>`).join('')}</ul></li>`).join('')}</ul>
      <dl><div class="mapped"><dt></dt><dd>Inca road</dd></div><div><dt class="guess"></dt><dd>Inca road, course approximate</dd></div></dl>
    </section>
    <div class="map-card" hidden><h3></h3><p class="far-off"></p><p class="about"></p><a></a></div>
    <div class="map-tools"><button type="button" class="map-close" title="Close (M)" aria-label="Close the map">×</button><button type="button" class="map-in" title="Closer (+)" aria-label="Closer">+</button><button type="button" class="map-out" title="Farther (−)" aria-label="Farther">−</button></div>`;
  const [groundCanvas, canvas] = root.querySelectorAll('canvas');
  const ctx = canvas.getContext('2d');
  const panel = root.querySelector('.map-panel');
  const card = root.querySelector('.map-card');
  const [cardName, cardFar, cardText, cardGo] = card.children;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  const camera = createCamera(EXTENT, deepest);
  const ground = createGround(groundCanvas, () => wake());
  const labels = createLabels([
    ...sites.map((s) => ({ name: s.name, x: s.x, y: s.y, size: 18, bold: true, gap: 13, of: s })),
    ...spots.map((s) => ({ name: s.name, x: s.x, y: s.y, size: 15.5, gap: 10, from: SPOTS, of: s })),
    ...places.filter((p) => p.size), ...REGIONS.map((r) => ({ ...r, x: r.lon, y: mercator(r.lat) })), ...places.filter((p) => !p.size),
  ]);
  let lines = null;
  loadLines().then((l) => { lines = l; wake(); }, (e) => console.warn('map: lines:', e));
  document.fonts.load("700 18px 'Alegreya Sans'").then(() => wake());

  let open = false, dpr = 1, frame = 0, last = 0, me = null, selected = null, over = null, chrome = [], cardSize = [0, 0];
  const keys = new Set();

  // --- drawing ---------------------------------------------------------------

  function wake() {
    if (!open || frame) return;
    last = 0;
    frame = requestAnimationFrame(tick);
  }
  function tick(time) {
    // The first frame after a rest counts as one of 60 a second.
    const dt = last ? Math.min(0.05, (time - last) / 1000) : 1 / 60;
    last = time;
    let moving = steer(dt);
    moving = camera.step(dt) || moving;
    // Without motion the camera goes where it is bound for at once, unless a hand or a key holds it.
    if (calm.matches && !pointers.size && !keys.size) for (let i = 0; i < 200 && moving; i++) moving = camera.step(0.05);
    const loading = ground.draw(camera, dt, dpr, calm.matches);
    const fading = paint(dt);
    frame = moving || loading || fading ? requestAnimationFrame(tick) : 0;
  }

  function resize() {
    const w = root.clientWidth, h = root.clientHeight;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ground.resize(canvas.width, canvas.height);
    camera.resize(w, h);
    measure();
  }
  // The page's own boxes over the map, which names keep clear of; read when they change, not in a frame.
  function measure() {
    chrome = [...root.querySelectorAll('.map-panel, .map-tools')].map((e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; });
  }

  const inView = (x, y, m = 20) => x > -m && y > -m && x < camera.width + m && y < camera.height + m;

  function paint(dt) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, camera.width, camera.height);
    lines?.draw(ctx, camera);
    const scale = camera.scale(), taken = [];
    const box = (x, y, r) => taken.push([x - r, y - r, x + r, y + r]);

    for (const p of places) {
      if (scale < p.from) continue;
      const x = camera.toX(p.x), y = camera.toY(p.y);
      if (!inView(x, y)) continue;
      ctx.beginPath(); ctx.arc(x, y, 3, 0, 2 * Math.PI);
      ctx.fillStyle = IVORY; ctx.fill();
      ctx.lineWidth = 1.4; ctx.strokeStyle = INK; ctx.stroke();
      box(x, y, 2);
    }
    // The player stands on a site's square, or alone where no site is near.
    const px = me ? camera.toX(me.x) : 0, py = me ? camera.toY(me.y) : 0;
    let on = null;
    for (const s of [...marks].reverse()) {
      const x = camera.toX(s.x), y = camera.toY(s.y);
      if (!shows(s) || !inView(x, y, 30)) continue;
      if (me && !s.spot && Math.hypot(px - x, py - y) < 9) on = s;
      const r = on === s ? 12 : (s.spot ? 5 : 7) + (s === over || s === selected ? 2 : 0);
      ctx.fillStyle = INK; ctx.fillRect(x - r - 1, y - r - 1, 2 * r + 2, 2 * r + 2);
      ctx.fillStyle = IVORY; ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
      ctx.fillStyle = s.built ? COCHINEAL : INK; ctx.fillRect(x - r + 2, y - r + 2, 2 * r - 4, 2 * r - 4);
      box(x, y, r - 1);
    }
    if (me && inView(px, py)) {
      const [x, y] = on ? [camera.toX(on.x), camera.toY(on.y)] : [px, py], s = on ? 0.72 : 1;
      ctx.save();
      ctx.translate(x, y); ctx.rotate(-me.yaw); ctx.scale(s, s);
      ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(7.5, 8.5); ctx.lineTo(0, 4.5); ctx.lineTo(-7.5, 8.5); ctx.closePath();
      ctx.lineJoin = 'round';
      if (!on) { ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke(); }
      ctx.fillStyle = '#fff'; ctx.fill();
      ctx.restore();
      box(x, y, 9);
    }
    // Far out every road is drawn whole, and all of them are approximate.
    if (panel.classList.contains('far') !== scale < WHOLE) { panel.classList.toggle('far', scale < WHOLE); measure(); }
    const boxes = [...chrome, scaleBar()];
    if (selected) boxes.push(placeCard());
    return labels.draw(ctx, camera, dt, taken, boxes, calm.matches, over !== selected ? over : null);
  }
  // The card stands over its mark, or under it where there is no room, and within the window.
  function placeCard() {
    const [w, h] = cardSize, x = camera.toX(selected.x), y = camera.toY(selected.y);
    const left = Math.max(8, Math.min(camera.width - w - 8, x - w / 2)), top = y - 16 - h > 8 ? y - 16 - h : Math.min(camera.height - h - 8, y + 16);
    card.style.transform = `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px)`;
    card.style.visibility = inView(x, y, 0) ? '' : 'hidden';
    return [left, top, left + w, top + h];
  }

  // A scale of a round number of kilometres, at the middle of the view.
  function scaleBar() {
    const perKm = camera.scale() / (KM_PER_DEG * cosLat(camera.y)), most = 130 / perKm, pow = 10 ** Math.floor(Math.log10(most));
    const km = [5, 2, 1].map((m) => m * pow).find((v) => v <= most), w = km * perKm;
    const x = camera.width - 20 - w, y = camera.height - 20, text = `${km} km`;
    ctx.font = "14.5px 'Alegreya Sans', system-ui, sans-serif"; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'right';
    const path = () => { ctx.beginPath(); ctx.moveTo(x, y - 5); ctx.lineTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y - 5); };
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(245, 237, 219, .82)'; ctx.lineWidth = 4.5; path(); ctx.stroke();
    ctx.lineWidth = 3.5; ctx.strokeText(text, x + w, y - 11);
    ctx.strokeStyle = ctx.fillStyle = INK; ctx.lineWidth = 1.5; path(); ctx.stroke(); ctx.fillText(text, x + w, y - 11);
    ctx.textAlign = 'left';
    return [x - 6, y - 28, x + w + 6, y + 6];
  }

  // --- sites and places ------------------------------------------------------

  const shows = (s) => !s.spot || s === selected || camera.scale() >= SPOTS;
  function siteAt(px, py, r = 13) {
    let best = null, least = r;
    for (const s of marks) {
      const d = Math.max(Math.abs(camera.toX(s.x) - px), Math.abs(camera.toY(s.y) - py));
      if (shows(s) && d < least) { best = s; least = d; }
    }
    return best;
  }

  // Opens a mark's card; `fly` brings it to the middle, no farther out than the view is.
  function select(s, fly) {
    selected = s;
    card.hidden = !s;
    for (const b of panel.querySelectorAll('[data-mark]')) b.classList.toggle('picked', marks[b.dataset.mark] === s);
    if (s) {
      const d = apart(s, me), here = d < (s.spot ? 0.12 : 0.8);
      cardName.textContent = s.name;
      cardFar.textContent = here ? 'You are here' : `${d < 9.95 ? d.toFixed(1) : Math.round(d)} km from you`;
      cardText.textContent = s.text;
      // What is in the scene already is reached without a reload; another built site is loaded anew.
      cardGo.hidden = here;
      cardGo.className = s.built ? 'go' : '';
      cardGo.textContent = s.built ? 'Travel here' : 'Not built yet';
      if (s.built) cardGo.href = `?site=${s.id}`; else cardGo.removeAttribute('href');
      cardSize = [card.offsetWidth, card.offsetHeight];
      if (fly) camera.fly(s.x, s.y, Math.max(camera.k, Math.log2(closeTo(s, s))));
    }
    wake();
  }
  cardGo.addEventListener('click', (e) => { if (selected && nearby(selected.id)) { e.preventDefault(); travel(selected); } });
  const markOfButton = (e) => { const b = e.target.closest('[data-mark]'); return b ? marks[b.dataset.mark] : null; };
  panel.addEventListener('click', (e) => {
    const s = markOfButton(e);
    if (!s) return;
    // A site opens its list of places, and closes the others'.
    if (!s.spot) unfold(s === selected && panel.querySelector(`[data-site="${s.id}"]`).classList.contains('open') ? null : s);
    select(s, true);
  });
  panel.addEventListener('pointerover', (e) => { const s = markOfButton(e); if (s !== over) { over = s; wake(); } });
  panel.addEventListener('pointerleave', () => { if (over) { over = null; wake(); } });
  function unfold(s) {
    for (const li of panel.querySelectorAll('[data-site]')) {
      const open = li.dataset.site === s?.id;
      li.classList.toggle('open', open);
      li.querySelector('ul').hidden = !open;
    }
    measure();
  }
  const covered = (s) => { const x = camera.toX(s.x), y = camera.toY(s.y); return chrome.some((b) => x > b[0] - 12 && x < b[2] + 12 && y > b[1] - 12 && y < b[3] + 12); };
  const far = (s) => covered(s) || !inView(camera.toX(s.x), camera.toY(s.y), -40);

  // --- hands -----------------------------------------------------------------

  const pointers = new Map(); // id: [x, y]
  let start = null, trail = [], tapped = null;
  const middle = () => { const p = [...pointers.values()]; return [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length, p.length > 1 ? Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) : 0]; };
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button || pointers.size > 1) return;
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, [e.offsetX, e.offsetY]);
    if (pointers.size === 1) start = { x: e.offsetX, y: e.offsetY, moved: false };
    else start.moved = true;
    trail = [];
    camera.grab(...middle());
    wake();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) {
      if (e.pointerType !== 'mouse') return;
      const s = siteAt(e.offsetX, e.offsetY);
      if (s !== over) { over = s; canvas.style.cursor = s ? 'pointer' : ''; wake(); }
      return;
    }
    pointers.set(e.pointerId, [e.offsetX, e.offsetY]);
    if (!start.moved && Math.hypot(e.offsetX - start.x, e.offsetY - start.y) < TAP) return;
    if (!start.moved) { start.moved = true; canvas.style.cursor = 'grabbing'; }
    const [x, y, spread] = middle();
    trail.push([e.timeStamp, x, y]);
    while (trail[0][0] < e.timeStamp - 90) trail.shift();
    camera.drag(x, y, spread);
    wake();
  });
  const lift = (e) => {
    if (!pointers.delete(e.pointerId)) return;
    if (pointers.size) { trail = []; camera.release(); camera.grab(...middle()); return; }
    canvas.style.cursor = '';
    const [a, b] = [trail[0], trail.at(-1)], dt = trail.length > 1 && e.timeStamp - b[0] < 60 ? (b[0] - a[0]) / 1000 : 0;
    camera.release(...(dt > 0.01 && !calm.matches ? [(b[1] - a[1]) / dt, (b[2] - a[2]) / dt] : []));
    wake();
    if (e.type === 'pointercancel' || start.moved) return;
    const { offsetX: x, offsetY: y, timeStamp: t } = e, s = siteAt(x, y, e.pointerType === 'mouse' ? 13 : 22);
    if (s) select(s, far(s));
    else if (tapped && t - tapped.t < 320 && Math.hypot(x - tapped.x, y - tapped.y) < 30) { camera.zoomBy(1, x, y); tapped = null; return; }
    else if (selected) select(null);
    tapped = s ? null : { x, y, t };
  };
  canvas.addEventListener('pointerup', lift);
  canvas.addEventListener('pointercancel', lift);
  canvas.addEventListener('pointerleave', () => { if (over) { over = null; wake(); } });
  // A wheel turns in notches, a trackpad in many small steps; a pinch on one comes as a wheel with Ctrl.
  root.addEventListener('wheel', (e) => {
    if (panel.contains(e.target) && panel.scrollHeight > panel.clientHeight && !e.ctrlKey) return; // its list scrolls
    e.preventDefault();
    if (e.target !== canvas) return;
    const dy = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1);
    camera.zoomBy(Math.max(-1, Math.min(1, -dy * (e.ctrlKey ? 0.012 : 0.0034))), e.offsetX, e.offsetY);
    wake();
  }, { passive: false });
  root.querySelector('.map-close').addEventListener('click', () => onClose());
  root.querySelector('.map-in').addEventListener('click', () => { camera.zoomBy(1); wake(); });
  root.querySelector('.map-out').addEventListener('click', () => { camera.zoomBy(-1); wake(); });

  const ARROWS = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
  function steer(dt) {
    if (!keys.size) return false;
    let x = 0, y = 0;
    for (const k of keys) { x += ARROWS[k][0]; y += ARROWS[k][1]; }
    // The push builds up and, on letting go, glides out as a drag does.
    if (x || y) camera.push(PAN * x, PAN * y);
    return true;
  }
  window.addEventListener('keydown', (e) => {
    if (!open || e.ctrlKey || e.metaKey || e.altKey) return;
    if (ARROWS[e.code]) keys.add(e.code);
    else if (e.key === '+' || e.key === '=') camera.zoomBy(e.repeat ? 0.3 : 0.7);
    else if (e.key === '-' || e.key === '_') camera.zoomBy(e.repeat ? -0.3 : -0.7);
    else return;
    e.preventDefault();
    wake();
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());
  window.addEventListener('resize', () => { if (open) { resize(); wake(); } });

  // --- opening and closing ---------------------------------------------------

  // The scale that shows a point { x, y } with the three places nearest to it (`but` left out).
  function closeTo(at, but = null) {
    const fits = marks.filter((t) => t !== but).map((t) => [Math.abs(t.x - at.x), Math.abs(t.y - at.y)]).sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
    const s = Math.min(...fits.slice(0, 3).map(([dx, dy]) => Math.min((camera.width / 2 - 60) / (dx || 1e-9), (camera.height / 2 - 60) / (dy || 1e-9))));
    return Math.min(CLOSE[1], Math.max(CLOSE[0], s));
  }

  return {
    show() {
      open = true;
      const { lon, lat, yaw } = where();
      me = { x: lon, y: mercator(lat), yaw, lon, lat };
      resize();
      const k = Math.log2(closeTo(me));
      select(null);
      unfold(sites.reduce((a, b) => (apart(me, b) < apart(me, a) ? b : a)));
      // It opens a little farther out and settles on the player.
      camera.jump(me.x, me.y, calm.matches ? k : k - 0.9);
      if (!calm.matches) camera.fly(me.x, me.y, k, 0.9);
      wake();
    },
    /** Stops drawing: the map stays as it is while it fades. */
    hide() {
      open = false;
      pointers.clear(); keys.clear(); camera.release(); camera.stop();
      cancelAnimationFrame(frame);
      frame = 0;
    },
    /** Looks at a place at once: longitude, latitude, px per degree (tools/review/map.mjs). */
    look(lon, lat, scale) { camera.jump(lon, mercator(lat), Math.log2(scale)); wake(); },
    /** Where a site's mark stands (its id), or a smaller place's (its name), in px. */
    markOf(id) { const s = marks.find((t) => (t.spot ? t.name : t.id) === id); return [camera.toX(s.x), camera.toY(s.y)]; },
  };
}
