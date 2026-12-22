// The index list of the clipmap's rings (./index.js), ordered so that one
// draw call takes only the quads in view: each ring's quads go by the bearing
// of their centres from the ring's centre, in SECTORS sectors, and the list
// stands twice in a row, so any arc, across north too, is one range of it.
// The view's arc is widened by what a quad and the eye may lie off those
// bearings: the eye stays within 1.5 quads of the ring's centre, a quad's
// corner 0.71 from its own, and a ring with a hole has no quad nearer than
// RING / 4 − 1. The finest ring drawn has no hole and is drawn whole.
import * as THREE from 'three';
import { RING } from '../shared/terrain2.js';

const SECTORS = 128, SECTOR = (2 * Math.PI) / SECTORS;
const WIDEN = Math.asin(2.3 / (RING / 4 - 1)) + 0.005;

/**
 * { indices, whole, holed }: the lists of the whole grid and of the nine
 * rings whose hole is shifted by (ox, oz) = −1..1 quads, holed[(oz + 1) * 3 + ox + 1],
 * each { start, count, offsets } (of the sectors, over both copies).
 */
export function ringIndices() {
  const G = RING + 1, indices = [];
  const list = (keep) => {
    const sectors = Array.from({ length: SECTORS }, () => []);
    for (let j = 0; j < RING; j++) for (let i = 0; i < RING; i++) {
      if (!keep(i, j)) continue;
      const v = j * G + i, a = Math.atan2(j + 0.5 - RING / 2, i + 0.5 - RING / 2);
      sectors[Math.min(SECTORS - 1, Math.floor((a + Math.PI) / SECTOR))].push(v, v + G, v + 1, v + 1, v + G, v + G + 1);
    }
    const start = indices.length, offsets = [];
    for (let copy = 0; copy < 2; copy++) for (const s of sectors) { offsets.push(indices.length); for (const v of s) indices.push(v); }
    offsets.push(indices.length);
    return { start, count: (indices.length - start) / 2, offsets };
  };
  // The whole grid is never cut: one copy would do, but it is small.
  const whole = list(() => true), holed = [], q = RING / 4;
  for (let oz = -1; oz <= 1; oz++) for (let ox = -1; ox <= 1; ox++) {
    holed.push(list((i, j) => !(i >= q + ox && i < 3 * q + ox && j >= q + oz && j < 3 * q + oz)));
  }
  return { indices: new Uint16Array(indices), whole, holed };
}

const corner = new THREE.Vector3(), q = new THREE.Quaternion();
/** The bearings a camera sees, { from, width } (atan2(z, x), radians), or null for all of them. */
export function viewArc(camera) {
  if (!camera.isPerspectiveCamera) return null;
  camera.getWorldQuaternion(q);
  const th = Math.tan((camera.fov * Math.PI) / 360) / camera.zoom, tw = th * camera.aspect;
  // Straight up or down in view: every bearing is.
  corner.set(0, 1, 0).applyQuaternion(q.invert());
  const z = Math.abs(corner.z);
  if (Math.abs(corner.x) <= tw * z && Math.abs(corner.y) <= th * z) return null;
  q.invert();
  corner.set(0, 0, -1).applyQuaternion(q);
  const mid = Math.atan2(corner.z, corner.x);
  let lo = 0, hi = 0;
  for (let k = 0; k < 4; k++) {
    corner.set(k & 1 ? tw : -tw, k & 2 ? th : -th, -1).applyQuaternion(q);
    let a = Math.atan2(corner.z, corner.x) - mid;
    if (a > Math.PI) a -= 2 * Math.PI; else if (a < -Math.PI) a += 2 * Math.PI;
    if (a < lo) lo = a; if (a > hi) hi = a;
  }
  const width = hi - lo + 2 * WIDEN;
  return width >= 2 * Math.PI ? null : { from: mid + lo - WIDEN, width };
}

/** The range of `list` that covers the arc (null: all of it): [start, count]. */
export function arcRange(list, arc) {
  if (!arc) return [list.start, list.count];
  let from = (arc.from + Math.PI) % (2 * Math.PI);
  if (from < 0) from += 2 * Math.PI;
  const s = Math.floor(from / SECTOR) % SECTORS, n = Math.floor((from + arc.width) / SECTOR) - s + 1;
  if (n >= SECTORS) return [list.start, list.count];
  return [list.offsets[s], list.offsets[s + n] - list.offsets[s]];
}
