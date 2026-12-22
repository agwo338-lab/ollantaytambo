// Floating place names over the sites of interest, to help the player find
// their way. Each label hangs a few metres over its site, fades in with
// distance (hidden when you stand in the place itself), hides when the
// ground or a wall stands between it and the eye, and gives way to labels of
// higher rank when two would overlap on screen. L toggles them.
//
// Positions are WGS84, per site: for Ollantaytambo from
// research/ollantaytambo/2026-12-07-landmark-coordinates.md and the traced
// layers in data/sites/ollantaytambo/features/ (the main plaza is the model's
// plaza); for Machu Picchu each entry names its source.

import * as THREE from 'three';
import { castFirst } from './cast.js';
import { SITE, lonLatToScene } from './shared/config.js';

// Per site. rank: lower wins when labels overlap. near: closer than this (m)
// the label is hidden; lift: height over the ground (m).
const LANDMARKS = {
  ollantaytambo: [
    { name: 'Inca town', lat: -13.2581, lon: -72.2633, rank: 0, near: 90, lift: 22 },
    { name: 'Temple of the Sun', lat: -13.25735, lon: -72.26715, rank: 0, near: 25, lift: 10 },
    { name: 'Main plaza', lat: -13.25731, lon: -72.26277, rank: 1, near: 35, lift: 8 },
    { name: 'Mañaraki plaza', lat: -13.25743, lon: -72.26555, rank: 1, near: 30, lift: 8 },
    { name: 'Pumatallis terraces', lat: -13.25616, lon: -72.26566, rank: 1, near: 40, lift: 14 },
    { name: 'Baño de la Ñusta', lat: -13.2569, lon: -72.26526, rank: 2, near: 12, lift: 5 },
    { name: 'Inkamisana', lat: -13.255895, lon: -72.264851, rank: 2, near: 20, lift: 6 },
    { name: 'Inkawatana', lat: -13.2553, lon: -72.26705, rank: 2, near: 20, lift: 6 },
    { name: 'Pinkuylluna storehouses', lat: -13.25625, lon: -72.26107, rank: 1, near: 30, lift: 10 },
    { name: 'Kachiqhata quarries', lat: -13.26603, lon: -72.29355, rank: 1, near: 80, lift: 30 },
  ],
  // research/machu-picchu/2026-12-10-machu-picchu-sources.md §2.2: OpenStreetMap
  // nodes and ways, with Wikidata where it agrees (to 3–15 m). Names are the
  // modern ones.
  'machu-picchu': [
    { name: 'Huayna Picchu', lat: -13.15666, lon: -72.54599, rank: 0, near: 60, lift: 25 }, // OSM node 1696000048, WD Q845427
    { name: 'Main plaza', lat: -13.162872, lon: -72.545275, rank: 0, near: 40, lift: 10 }, // centre of the OSM lawn between the western and eastern groups (derived)
    { name: 'Temple of the Sun (Torreón)', lat: -13.164084, lon: -72.544746, rank: 0, near: 20, lift: 8 }, // OSM node 874540057, WD Q65491063
    { name: 'Intihuatana', lat: -13.163067, lon: -72.545680, rank: 1, near: 20, lift: 8 }, // OSM node 874540036, WD Q76737966
    { name: 'Sacred Plaza', lat: -13.163667, lon: -72.545328, rank: 1, near: 20, lift: 8 }, // OSM node 5852235125
    { name: 'Principal Temple', lat: -13.163557, lon: -72.545409, rank: 2, near: 12, lift: 6 }, // OSM node 4621573692, WD Q64906504
    { name: 'Temple of the Three Windows', lat: -13.163617, lon: -72.545258, rank: 2, near: 12, lift: 6 }, // OSM node 4621576989, WD Q65490599
    { name: 'Royal Residence', lat: -13.163861, lon: -72.544856, rank: 2, near: 15, lift: 6 }, // OSM node 4621571190
    { name: 'Temple of the Condor', lat: -13.163573, lon: -72.544532, rank: 1, near: 15, lift: 6 }, // OSM node 874540061, WD Q65490709
    { name: 'Group of the Mortars', lat: -13.163253, lon: -72.544675, rank: 2, near: 15, lift: 6 }, // OSM way 844865413
    { name: 'Three Doorways group', lat: -13.162681, lon: -72.544956, rank: 2, near: 15, lift: 6 }, // OSM way 844988184
    { name: 'Sacred Rock', lat: -13.161708, lon: -72.545839, rank: 1, near: 15, lift: 6 }, // OSM node 9726879350
    { name: 'Main gate', lat: -13.164764, lon: -72.545037, rank: 2, near: 12, lift: 5 }, // OSM node 874540069
    { name: 'Guardhouse', lat: -13.165258, lon: -72.544663, rank: 1, near: 15, lift: 6 }, // OSM way 1591393591
    { name: 'Agricultural terraces', lat: -13.165697, lon: -72.544482, rank: 1, near: 40, lift: 10 }, // OSM way 942151331 (derived centre)
    // The water (data/sites/machu-picchu/water.json).
    { name: 'Stair of the Fountains', lat: -13.163981, lon: -72.544610, rank: 1, near: 15, lift: 6 },
    { name: 'First fountain', lat: -13.164047, lon: -72.544826, rank: 2, near: 8, lift: 4 },
    { name: 'Dry Moat', lat: -13.164334, lon: -72.544518, rank: 2, near: 20, lift: 6 },
    { name: 'Spring of the canal', lat: -13.168548, lon: -72.540320, rank: 2, near: 15, lift: 6 },
    { name: 'Huchuy Picchu', lat: -13.16097, lon: -72.54671, rank: 2, near: 25, lift: 10 }, // OSM node 3675820727
    { name: 'Sun Gate (Intipunku)', lat: -13.16964, lon: -72.53393, rank: 1, near: 30, lift: 10 }, // OSM node 257715976
    { name: 'Inca bridge', lat: -13.17078, lon: -72.54383, rank: 1, near: 25, lift: 8 }, // OSM node 2283176602
    { name: 'Putucusi', lat: -13.15727, lon: -72.53476, rank: 2, near: 80, lift: 25 }, // OSM node 966961221
    // On the Inca Trail (tools/osm-roads.mjs, research/empire/2026-12-10-urubamba-inca-roads.md §4.1);
    // the last three stand on the corridor's terrain, beyond the tile.
    { name: 'Wiñay Wayna', lat: -13.192952, lon: -72.536558, rank: 1, near: 40, lift: 14 }, // OSM way 153870610 (centre)
    { name: 'Phuyupatamarka', lat: -13.206222, lon: -72.531681, rank: 1, near: 40, lift: 14 }, // OSM way 770646875 (centre)
    { name: 'Sayacmarca', lat: -13.227991, lon: -72.516989, rank: 1, near: 40, lift: 14 }, // OSM node 1112551949
    { name: 'Runkurakay', lat: -13.228401, lon: -72.501455, rank: 1, near: 30, lift: 12 }, // OSM way 474039357 (centre)
    { name: 'Abra Warmiwañusca', lat: -13.2430205, lon: -72.4839996, rank: 1, near: 60, lift: 20 }, // OSM node 10278519440
    { name: 'Patallaqta', lat: -13.231227, lon: -72.425032, rank: 1, near: 60, lift: 18 }, // OSM way 157865854 (centre)
  ],
};
const FAR = 3500; // labels fade out towards this distance (m)

/**
 * siteIds: the sites whose labels to show (a region's members, or the site);
 * toScene(id, lon, lat): a site's point in the drawn frame.
 */
export function createLandmarks(container, groundAt, colliders, siteIds = [SITE.id],
  toScene = (id, lon, lat) => lonLatToScene(lon, lat)) {
  const items = siteIds.flatMap((id) => (LANDMARKS[id] ?? []).map((s) => ({ ...s, id }))).map((s) => {
    const { x, z } = toScene(s.id, s.lon, s.lat);
    const el = document.createElement('div');
    el.className = 'landmark';
    el.textContent = s.name;
    container.appendChild(el);
    return { ...s, el, pos: new THREE.Vector3(x, NaN, z), shown: false, width: 7 * s.name.length + 16 };
  });
  const ray = new THREE.Raycaster();
  ray.firstHitOnly = true;
  const v = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const HIDE = new Set(); // labels behind the ground or a wall, rechecked round robin
  let next = 0;
  let enabled = true;

  function place(it) {
    const g = groundAt(it.pos.x, it.pos.z, 6000);
    if (g != null) it.pos.y = g + it.lift;
  }

  function occluded(it, eye) {
    dir.subVectors(it.pos, eye);
    const d = dir.length();
    ray.set(eye, dir.divideScalar(d));
    ray.far = d - 2;
    return castFirst(ray, colliders, true) !== null;
  }

  function show(it, on, x, y, opacity) {
    if (on) {
      it.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
      it.el.style.opacity = opacity.toFixed(2);
    } else if (it.shown) it.el.style.opacity = '0';
    it.shown = on;
  }

  return {
    toggle() { enabled = !enabled; container.style.display = enabled ? '' : 'none'; return enabled; },
    update(camera, width, height) {
      if (!enabled) return;
      const eye = camera.position;
      // A few occlusion tests per frame, round robin; place labels lazily
      // once the ground they stand on has loaded.
      for (let k = 0; k < 3; k++) {
        const it = items[next++ % items.length];
        if (Number.isNaN(it.pos.y)) place(it);
        else if (occluded(it, eye)) HIDE.add(it); else HIDE.delete(it);
      }
      const taken = [];
      for (const it of [...items].sort((a, b) => a.rank - b.rank)) {
        if (Number.isNaN(it.pos.y)) { show(it, false); continue; }
        const d = it.pos.distanceTo(eye);
        // In front of the eye, tested in view space: with a reversed depth
        // buffer the projected z of a point behind the camera is not > 1,
        // and such points would land mirrored on the screen.
        v.copy(it.pos).applyMatrix4(camera.matrixWorldInverse);
        const ahead = v.z < -camera.near;
        v.applyMatrix4(camera.projectionMatrix);
        const x = (v.x * 0.5 + 0.5) * width, y = (0.5 - v.y * 0.5) * height;
        let ok = ahead && d > it.near && d < FAR && !HIDE.has(it) && x > -50 && x < width + 50 && y > 0 && y < height;
        if (ok) {
          const r = { x0: x - it.width / 2, x1: x + it.width / 2, y0: y - 22, y1: y };
          ok = !taken.some((t) => r.x0 < t.x1 && r.x1 > t.x0 && r.y0 < t.y1 && r.y1 > t.y0);
          if (ok) taken.push(r);
        }
        // Fade in past `near`, out towards FAR.
        const a = Math.min(1, (d - it.near) / it.near) * Math.min(1, (FAR - d) / (FAR * 0.4));
        show(it, ok, x, y, 0.85 * Math.max(0, a));
      }
    },
  };
}
