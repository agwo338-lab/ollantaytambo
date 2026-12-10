// Floating place names over the sites of interest, to help the player find
// their way. Each label hangs a few metres over its site, fades in with
// distance (hidden when you stand in the place itself), hides when the
// ground or a wall stands between it and the eye, and gives way to labels of
// higher rank when two would overlap on screen. L toggles them.
//
// Positions are WGS84 (research/ollantaytambo/2026-12-07-landmark-coordinates.md and the
// traced layers in data/sites/ollantaytambo/features/); the main plaza is the model's plaza.

import * as THREE from 'three';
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
};
const FAR = 3500; // labels fade out towards this distance (m)

export function createLandmarks(container, groundAt, colliders) {
  const items = (LANDMARKS[SITE.id] ?? []).map((s) => {
    const { x, z } = lonLatToScene(s.lon, s.lat);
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
    return ray.intersectObjects(colliders, false).length > 0;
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
        v.copy(it.pos).project(camera);
        const x = (v.x * 0.5 + 0.5) * width, y = (0.5 - v.y * 0.5) * height;
        let ok = v.z < 1 && d > it.near && d < FAR && !HIDE.has(it) && x > -50 && x < width + 50 && y > 0 && y < height;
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
