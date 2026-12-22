// The map (M): the Andes from Quito to Santiago with the Inca roads, the
// sites of the model, and where the player stands. Drag to pan, wheel to
// zoom, click a site for what it is. Two base images (tools/make-map.py):
// Natural Earth relief for the Andes and, zoomed in, the Urubamba valley
// from the Copernicus DEM. Equirectangular, with longitudes shortened by
// cos(13.5°) so the Cusco region is undistorted.

import { MAP_IMAGES, PLACES, ROADS, SITES } from './places.js';
import { SITE, SITE_IDS } from '../shared/config.js';
import andesUrl from './andes.jpg';
import urubambaUrl from './urubamba.jpg';

const URLS = { andes: andesUrl, urubamba: urubambaUrl };
const COS = Math.cos((13.5 * Math.PI) / 180);
const KM_PER_DEG = 111.32;
const MIN_SCALE = 14, MAX_SCALE = 9000; // px per degree of latitude
const FACE = "'Alegreya Sans', system-ui, sans-serif";
const START_SCALE = 1500; // Ollantaytambo and Machu Picchu both on screen

// where(): the player's { lon, lat, yaw }; here(): the id of the site the
// player is at; nearby(id): whether a site is in the scene already (the same
// region), so that travel(id) can move the player there without a reload.
export function createAndesMap(root, { where, onClose, here = () => SITE.id, nearby = () => false, travel = null }) {
  root.innerHTML = `
    <canvas></canvas>
    <div class="map-title">Tawantinsuyu <span>the Inca roads and the sites of the model</span></div>
    <div class="map-card" hidden></div>
    <div class="map-help">Drag to pan · wheel to zoom · M or Esc to close</div>
    <button class="map-close" title="Close (M)">×</button>`;
  const canvas = root.querySelector('canvas');
  const card = root.querySelector('.map-card');
  const ctx = canvas.getContext('2d');
  // Detail images are feathered at their edges so they blend into the
  // relief below; the sea colour is taken from the Andes image's corner.
  let sea = '#7fa6c4';
  const images = MAP_IMAGES.map((m) => {
    const entry = { ...m, img: null };
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const g = c.getContext('2d');
      g.drawImage(img, 0, 0);
      if (m.fadeIn) {
        const f = Math.round(Math.min(c.width, c.height) * 0.08);
        g.globalCompositeOperation = 'destination-out';
        const edge = (x0, y0, x1, y1, rx, ry, rw, rh) => {
          const gr = g.createLinearGradient(x0, y0, x1, y1);
          gr.addColorStop(0, '#000');
          gr.addColorStop(1, '#0000');
          g.fillStyle = gr;
          g.fillRect(rx, ry, rw, rh);
        };
        edge(0, 0, f, 0, 0, 0, f, c.height);
        edge(c.width, 0, c.width - f, 0, c.width - f, 0, f, c.height);
        edge(0, 0, 0, f, 0, 0, c.width, f);
        edge(0, c.height, 0, c.height - f, 0, c.height - f, c.width, f);
      } else {
        const [r, gg, b] = g.getImageData(2, 2, 1, 1).data;
        sea = `rgb(${r},${gg},${b})`;
      }
      entry.img = c;
      draw();
    };
    img.src = URLS[m.id];
    return entry;
  });
  const view = { lon: 0, lat: 0, scale: START_SCALE };
  let open = false, drag = null, selected = null, dpr = 1;

  const toX = (lon) => canvas.width / 2 + (lon - view.lon) * COS * view.scale * dpr;
  const toY = (lat) => canvas.height / 2 - (lat - view.lat) * view.scale * dpr;
  const toLon = (x) => view.lon + (x * dpr - canvas.width / 2) / (COS * view.scale * dpr);
  const toLat = (y) => view.lat - (y * dpr - canvas.height / 2) / (view.scale * dpr);

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(root.clientWidth * dpr);
    canvas.height = Math.round(root.clientHeight * dpr);
  }

  function draw() {
    if (!open) return;
    const W = canvas.width, H = canvas.height;
    ctx.fillStyle = sea;
    ctx.fillRect(0, 0, W, H);
    ctx.imageSmoothingQuality = 'high';
    for (const m of images) {
      if (!m.img) continue;
      const a = m.fadeIn ? Math.min(1, Math.max(0, (view.scale - m.fadeIn[0]) / (m.fadeIn[1] - m.fadeIn[0]))) : 1;
      if (a <= 0) continue;
      const [w, n, e, s] = m.bounds;
      ctx.globalAlpha = a;
      ctx.drawImage(m.img, toX(w), toY(n), toX(e) - toX(w), toY(s) - toY(n));
    }
    ctx.globalAlpha = 1;

    // Roads: trunk roads always, valley roads and trails once zoomed in.
    ctx.lineCap = ctx.lineJoin = 'round';
    for (const r of ROADS) {
      if (view.scale < (r.minScale ?? 0) || view.scale > (r.maxScale ?? Infinity)) continue;
      const trunk = r.kind === 'trunk';
      ctx.beginPath();
      r.points.forEach(([lon, lat], i) => (i ? ctx.lineTo(toX(lon), toY(lat)) : ctx.moveTo(toX(lon), toY(lat))));
      ctx.strokeStyle = '#fff8';
      ctx.lineWidth = (trunk ? 4 : 3) * dpr;
      ctx.stroke();
      ctx.strokeStyle = trunk ? '#8a2a14' : '#9a4a26';
      ctx.lineWidth = (trunk ? 2 : 1.5) * dpr;
      ctx.setLineDash(r.kind === 'trail' ? [5 * dpr, 4 * dpr] : []);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.textBaseline = 'middle';
    const taken = [];
    const free = (x, y, w, h) => {
      if (taken.some((b) => x < b[2] && x + w > b[0] && y < b[3] && y + h > b[1])) return false;
      taken.push([x, y, x + w, y + h]);
      return true;
    };
    const label = (text, x, y, size, color, weight = 400) => {
      ctx.font = `${weight} ${size * dpr}px ${FACE}`;
      const w = ctx.measureText(text).width;
      const lx = x + 8 * dpr, ly = y - size * dpr * 0.6;
      if (!free(lx, ly, w, size * dpr * 1.2)) return;
      ctx.lineWidth = 3 * dpr;
      ctx.strokeStyle = '#0009';
      ctx.strokeText(text, lx, y);
      ctx.fillStyle = color;
      ctx.fillText(text, lx, y);
    };

    // The model's sites first, so they win any overlap; where the player
    // stands on one, the arrow takes the square's place.
    const me = where();
    for (const s of SITES) {
      const x = toX(s.lon), y = toY(s.lat);
      const here = SITE_IDS.includes(s.id);
      // One square of cloth: dyed where the site is built.
      if (!me || Math.hypot(toX(me.lon) - x, toY(me.lat) - y) > 12 * dpr) {
        ctx.fillStyle = '#f1e7d4';
        ctx.fillRect(x - 7 * dpr, y - 7 * dpr, 14 * dpr, 14 * dpr);
        ctx.fillStyle = here ? '#96202a' : '#1b1512';
        ctx.fillRect(x - 5 * dpr, y - 5 * dpr, 10 * dpr, 10 * dpr);
      }
      free(x - 7 * dpr, y - 7 * dpr, 14 * dpr, 14 * dpr);
      label(s.name, x + 3 * dpr, y, 18, '#fff', 700);
    }
    for (const p of PLACES) {
      if (view.scale < p.minScale || view.scale > (p.maxScale ?? Infinity)) continue;
      const x = toX(p.lon), y = toY(p.lat);
      if (x < -50 || y < -20 || x > W + 50 || y > H + 20) continue;
      if (p.kind !== 'region') {
        ctx.beginPath();
        ctx.arc(x, y, 2.5 * dpr, 0, Math.PI * 2);
        ctx.fillStyle = '#2b2118';
        ctx.fill();
        label(p.name, x, y, 14, '#fff');
      } else {
        ctx.font = `italic 400 ${14 * dpr}px Georgia, serif`;
        const w = ctx.measureText(p.name).width;
        if (!free(x - w / 2, y - 9 * dpr, w, 18 * dpr)) continue;
        ctx.lineWidth = 3 * dpr;
        ctx.strokeStyle = '#0006';
        ctx.strokeText(p.name, x - w / 2, y);
        ctx.fillStyle = '#fffd';
        ctx.fillText(p.name, x - w / 2, y);
      }
    }

    // The player: an arrow along the view.
    if (me) {
      const x = toX(me.lon), y = toY(me.lat);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-me.yaw);
      ctx.beginPath();
      ctx.moveTo(0, -11 * dpr);
      ctx.lineTo(7 * dpr, 8 * dpr);
      ctx.lineTo(0, 4 * dpr);
      ctx.lineTo(-7 * dpr, 8 * dpr);
      ctx.closePath();
      ctx.fillStyle = '#fff';
      ctx.fill();
      ctx.lineWidth = 1.5 * dpr;
      ctx.strokeStyle = '#1b1512';
      ctx.stroke();
      ctx.restore();
    }
    ctx.save();
    drawScale(W, H);
    drawNorth(W);
    ctx.restore();
  }

  // A scale bar of a round number of kilometres, about 120 px long.
  function drawScale(W, H) {
    const pxPerKm = (view.scale * dpr) / KM_PER_DEG;
    const target = 120 * dpr / pxPerKm;
    const pow = 10 ** Math.floor(Math.log10(target));
    const km = [1, 2, 5, 10].map((m) => m * pow).filter((v) => v <= target).pop() || pow;
    const len = km * pxPerKm, x = 20 * dpr, y = H - 24 * dpr;
    ctx.shadowColor = '#000';
    ctx.shadowBlur = 4 * dpr;
    ctx.fillStyle = '#fff';
    ctx.fillRect(x, y, len, 3 * dpr);
    ctx.fillRect(x, y - 5 * dpr, 2 * dpr, 8 * dpr);
    ctx.fillRect(x + len - 2 * dpr, y - 5 * dpr, 2 * dpr, 8 * dpr);
    ctx.font = `${14 * dpr}px ${FACE}`;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(`${km >= 1 ? km : km.toFixed(1)} km`, x + len + 8 * dpr, y + 4 * dpr);
  }

  function drawNorth(W) {
    const x = W - 22 * dpr, y = 74 * dpr;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(x, y - 16 * dpr);
    ctx.lineTo(x + 7 * dpr, y + 6 * dpr);
    ctx.lineTo(x, y + 1 * dpr);
    ctx.lineTo(x - 7 * dpr, y + 6 * dpr);
    ctx.closePath();
    ctx.fill();
    ctx.font = `700 ${14 * dpr}px ${FACE}`;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('N', x - 4 * dpr, y + 21 * dpr);
  }

  function zoomAt(px, py, factor) {
    const lon = toLon(px), lat = toLat(py);
    view.scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, view.scale * factor));
    // Keep the point under the cursor where it was.
    view.lon = lon - (px * dpr - canvas.width / 2) / (COS * view.scale * dpr);
    view.lat = lat + (py * dpr - canvas.height / 2) / (view.scale * dpr);
    draw();
  }

  function siteAt(px, py) {
    return SITES.find((s) => Math.hypot(toX(s.lon) - px * dpr, toY(s.lat) - py * dpr) < 12 * dpr);
  }

  function showCard(s, px, py) {
    selected = s;
    if (!s) { card.hidden = true; return; }
    // A site in the same region is reached by flying, or at once from here,
    // without a reload; another built site is its own scene, loaded anew.
    const go = s.id === here() ? '<p class="map-here">You are here.</p>'
      : nearby(s.id) && travel ? `<p><a href="#" data-travel="${s.id}">Travel to ${s.name}</a></p><p class="map-here">Same valley: no reload; or fly there.</p>`
      : SITE_IDS.includes(s.id) ? `<p><a href="?site=${s.id}">Travel to ${s.name}</a></p>`
      : '<p class="map-here">Not built yet.</p>';
    card.innerHTML = `<b>${s.name}</b><p>${s.text}</p>${go}`;
    card.querySelector('[data-travel]')?.addEventListener('click', (e) => { e.preventDefault(); travel(s.id); });
    card.hidden = false;
    card.style.left = `${Math.min(px + 14, root.clientWidth - 280)}px`;
    card.style.top = `${Math.min(py + 14, root.clientHeight - 140)}px`;
  }

  canvas.addEventListener('pointerdown', (e) => {
    drag = { x: e.clientX, y: e.clientY, lon: view.lon, lat: view.lat, moved: false };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) {
      canvas.style.cursor = siteAt(e.offsetX, e.offsetY) ? 'pointer' : 'grab';
      return;
    }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.hypot(dx, dy) > 3) drag.moved = true;
    view.lon = drag.lon - dx / (COS * view.scale);
    view.lat = drag.lat + dy / view.scale;
    canvas.style.cursor = 'grabbing';
    draw();
  });
  canvas.addEventListener('pointerup', (e) => {
    if (drag && !drag.moved) showCard(siteAt(e.offsetX, e.offsetY), e.offsetX, e.offsetY);
    else if (selected) card.hidden = true;
    drag = null;
  });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    zoomAt(e.offsetX, e.offsetY, Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0015)));
  }, { passive: false });
  canvas.addEventListener('dblclick', (e) => zoomAt(e.offsetX, e.offsetY, 2));
  root.querySelector('.map-close').addEventListener('click', () => onClose());
  window.addEventListener('resize', () => { if (open) { resize(); draw(); } });

  return {
    get open() { return open; },
    show() {
      open = true;
      root.hidden = false;
      resize();
      const me = where();
      if (me) { view.lon = me.lon; view.lat = me.lat; }
      view.scale = START_SCALE;
      card.hidden = true;
      draw();
    },
    hide() {
      open = false;
      root.hidden = true;
    },
  };
}
