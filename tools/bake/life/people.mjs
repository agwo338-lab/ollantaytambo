// People and animals of the life layer (../parts/life.mjs), placed on the
// town's courts, streets and plaza for 09:00 on 11 June 1536.
//
// With the adult men mostly away with the army at Cuzco (Titu Cusi; Pedro
// Pizarro), the town is women, children, old people and the men who stayed:
// craftsmen, storekeepers, a few officials and sentries
// (src/shared/params/people.js). In the courts women weave at the staked
// looms, grind at the grinding stones and sort the potato harvest; children
// play; someone spins, sits with a baby, carries a load. In the streets
// people walk carrying bundles or spinning, and a girl drives llamas
// (Guaman Poma p. 227). In the plaza a small llama train has halted. Guinea
// pigs run on the kitchen floors, dogs lie in the courts and streets, ducks
// keep to the courts. Counts and places are choices; each figure is one
// draw from the seeded generator, so the scene is the same at every bake.

import { ANIMALS, LIFE, PEOPLE, values } from '../../../src/shared/params/index.js';
import { camelid, cuy, dog, duck, person } from './figures.mjs';
import { loadTerrain } from '../parts/terrain.mjs';
import { inRing } from '../features.mjs';

const P = values(PEOPLE);
const A = values(ANIMALS);
const LOOM = values(LIFE).loom;
const TAU = Math.PI * 2;
const sub = (a, b) => ({ x: a.x - b.x, z: a.z - b.z });
const unit = (v) => { const l = Math.hypot(v.x, v.z) || 1; return { x: v.x / l, z: v.z / l }; };
const turn = (f, a) => ({ x: f.x * Math.cos(a) - f.z * Math.sin(a), z: f.x * Math.sin(a) + f.z * Math.cos(a) });
const off = (p, f, along, side = 0) => ({ x: p.x + f.x * along + f.z * side, z: p.z + f.z * along - f.x * side });
const between = (r, [a, b]) => a + r() * (b - a);
const count = (r, [a, b]) => a + Math.floor(r() * (b - a + 1));

/** A person's draw: sex, stature and child status for a role. */
function body(r, kind) {
  const [sm, ss] = P.stature.man, [sw, sws] = P.stature.woman;
  const g = () => (r() + r() + r() - 1.5) * 1.15; // about unit variance
  if (kind === 'child') return { sex: r() < 0.5 ? 'woman' : 'man', child: true, stature: between(r, P.stature.child) };
  if (kind === 'woman') return { sex: 'woman', stature: sw + g() * sws };
  if (kind === 'old') { const w = r() < 0.55; return { sex: w ? 'woman' : 'man', old: true, stature: (w ? sw : sm) - 0.03 + g() * 0.03 }; }
  return { sex: 'man', stature: sm + g() * ss };
}

export function populate({ put, taken, houses, courts, anchors, ground, free, spots, rng }) {
  const raw = loadTerrain().ground; // the streets lie on the natural fall
  const lanes = anchors.filter((a) => a.type === 'street');
  const plazas = anchors.filter((a) => a.type === 'plaza');

  const human = (r, kind, pose, p, f, o = {}) => {
    const role = o.role ?? null;
    const feature = role === 'soldier' ? 'soldier' : role === 'official' ? 'official' : 'people';
    const b = body(r, kind);
    if (pose === 'sit' && b.sex === 'man' && !b.child) pose = 'squat';
    // Women take the shawl off to work; men keep the cloak on a cold morning.
    const working = ['weave', 'grind', 'squat', 'kneel'].includes(pose);
    const shawl = b.sex === 'woman' && !b.child && (working ? r() > P.shawlOff : r() < 0.7);
    const cloak = b.sex === 'man' && !b.child && r() < 0.6;
    put(feature, person({ ...b, pose, rng: r, shawl, cloak, ...o }), p, f, o.y != null ? { y: o.y } : {});
    taken.add(p, 0.35);
  };
  const spot = (p, rad = 0.4) => taken.clear(p, rad);

  // --- Courts ------------------------------------------------------------------
  const courtOf = (p) => courts.find((c) => inRing(c.ring, p.x, p.z));
  const busy = new Map(); // court -> people placed
  const inc = (c) => busy.set(c, (busy.get(c) ?? 0) + 1);
  {
    const r = rng(9001);
    for (const { p, a, court } of spots.loom) {
      if (r() > 0.75) continue;
      // The weaver kneels at the woven end, facing the warp (Guaman Poma p. 217).
      const end = off(p, a, LOOM.warp / 2 + 0.3);
      human(r, 'woman', 'weave', end, { x: -a.x, z: -a.z });
      inc(court);
    }
    for (const { p, f } of spots.batan) {
      if (r() > 0.5) continue;
      // Kneeling at the end of the slab, rocking the upper stone away from her.
      const side = { x: f.z, z: -f.x };
      const q = off(p, side, -0.62);
      human(r, 'woman', 'grind', q, side);
      const c = courtOf(q); if (c) inc(c);
    }
    for (const { p, court } of spots.potato) {
      if (r() > 0.6) continue;
      const a = r() * TAU, d = { x: Math.cos(a), z: Math.sin(a) };
      const q = off(p, d, 1.05);
      if (!free(court, q, 0.2)) continue;
      human(r, r() < 0.8 ? 'woman' : 'old', r() < 0.6 ? 'squat' : 'kneel', q, { x: -d.x, z: -d.z });
      inc(court);
      if (r() < 0.3) { // a child beside her
        const q2 = off(p, turn(d, 0.7), 1.1);
        if (free(court, q2, 0.2) && spot(q2, 0.3)) { human(r, 'child', 'squat', q2, unit(sub(p, q2))); inc(court); }
      }
    }
  }
  for (const court of courts) {
    const r = rng(court.seed * 17 + 101);
    const xs = court.ring.map((p) => p.x), zs = court.ring.map((p) => p.z);
    const sample = () => ({ x: Math.min(...xs) + r() * (Math.max(...xs) - Math.min(...xs)), z: Math.min(...zs) + r() * (Math.max(...zs) - Math.min(...zs)) });
    const find = (rad = 0.45, margin = 0.35) => { for (let i = 0; i < 40; i++) { const p = sample(); if (free(court, p, margin) && spot(p, rad)) return p; } return null; };
    const dirAny = () => { const a = r() * TAU; return { x: Math.cos(a), z: Math.sin(a) }; };
    const want = count(r, P.density.court) - (busy.get(court) ?? 0);
    const roles = [
      [0.2, () => { const p = find(); if (p) human(r, 'woman', 'spin', p, dirAny(), { spinning: true }); }],
      [0.15, () => { const p = find(); if (p) human(r, 'woman', 'sit', p, dirAny(), { load: r() < 0.5 ? 'baby' : null }); }],
      [0.25, () => { // children playing, in twos and threes
        const p = find(); if (!p) return;
        const n = 1 + Math.floor(r() * 3);
        for (let i = 0; i < n; i++) {
          const q = i ? off(p, dirAny(), 0.6 + r() * 0.6) : p;
          if (i && !(free(court, q, 0.2) && spot(q, 0.3))) continue;
          human(r, 'child', ['squat', 'stand', 'stride', 'sit'][Math.floor(r() * 4)], q, unit(sub(p, q).x || sub(p, q).z ? sub(p, q) : dirAny()));
        }
      }],
      [0.15, () => { const p = find(); if (p) human(r, r() < 0.5 ? 'woman' : 'man', 'carry', p, dirAny(), { load: r() < 0.6 ? 'bundle' : 'sack' }); }],
      [0.13, () => { // two talking
        const p = find(0.8); if (!p) return;
        const f = dirAny(), q = off(p, f, 0.85);
        human(r, r() < 0.6 ? 'woman' : 'old', r() < 0.5 ? 'talk' : 'stand', p, f);
        if (free(court, q, 0.2)) human(r, r() < 0.7 ? 'woman' : 'man', 'stand', q, { x: -f.x, z: -f.z });
      }],
      [0.12, () => { const p = find(); if (p) human(r, 'old', 'sit', p, dirAny(), { spinning: false }); }],
    ];
    for (let k = 0; k < want; k++) {
      let u = r() * roles.reduce((s, [w]) => s + w, 0);
      for (const [w, fn] of roles) { if ((u -= w) <= 0) { fn(); break; } }
    }
    // Ducks and dogs.
    for (let k = 0; k < count(r, A.duck.perCourt); k++) { const p = find(0.3, 0.3); if (p) { put('duck', duck(r), p, dirAny()); taken.add(p, 0.3); } }
    for (let k = 0; k < count(r, [A.dog.perCourt[0], A.dog.perCourt[1]]); k++) { if (r() < 0.65) continue; const p = find(0.5, 0.4); if (p) { put('dog', dog(r, { lying: r() < 0.6 }), p, dirAny()); taken.add(p, 0.5); } }
  }

  // --- Kitchens: guinea pigs on the floor round the stove -------------------
  {
    const r = rng(777);
    for (const k of spots.kitchen) {
      const n = count(r, A.cuy.perHouse);
      const [x0, x1, z0, z1] = k.room;
      for (let i = 0; i < n; i++) {
        const p = k.world(x0 + 0.2 + r() * (x1 - x0 - 0.4), z0 + 0.2 + r() * (z1 - z0 - 0.4));
        if (!spot(p, 0.08)) continue;
        const a = r() * TAU;
        put('cuy', cuy(r), p, { x: Math.cos(a), z: Math.sin(a) }, { y: k.level - 0.005 });
      }
    }
  }

  // --- Streets ---------------------------------------------------------------
  const onStreet = (p) => raw.heightAt(p.x, p.z) + 0.03;
  {
    const r = rng(4242);
    let dogs = 0;
    for (const lane of lanes) {
      const t = unit(sub(lane.b, lane.a));
      const L = Math.hypot(lane.b.x - lane.a.x, lane.b.z - lane.a.z);
      // Lateral room, keeping off the channel side.
      let lo = -(lane.oL - 0.5), hi = lane.oR - 0.5;
      if (lane.side === 'L') lo += 0.6;
      if (lane.side === 'R') hi -= 0.6;
      const n = Math.round((L / 100) * between(r, P.density.street));
      for (let i = 0; i < n; i++) {
        const s = 2 + r() * (L - 4);
        let u = lo + r() * (hi - lo);
        if (lane.side === 'C' && Math.abs(u) < 0.35) u = Math.sign(u || 1) * 0.45;
        const p = { x: lane.a.x + t.x * s + t.z * u, z: lane.a.z + t.z * s - t.x * u };
        if (!spot(p, 0.6)) continue;
        const f = r() < 0.5 ? t : { x: -t.x, z: -t.z };
        const y = onStreet(p);
        const w = r();
        if (w < 0.33) human(r, 'woman', 'spinWalk', p, f, { spinning: true, y });
        else if (w < 0.62) human(r, r() < 0.65 ? 'woman' : 'man', 'carry', p, f, { load: r() < 0.7 ? 'bundle' : 'sack', y });
        else if (w < 0.76) human(r, r() < 0.5 ? 'man' : 'old', 'walk', p, f, { y });
        else if (w < 0.84) human(r, 'child', r() < 0.5 ? 'walk' : 'stride', p, f, { y });
        else if (w < 0.89) human(r, 'man', 'stride', p, f, { y }); // a runner
        else {
          // A girl driving llamas, spinning as she walks (Guaman Poma p. 227).
          const k = count(r, A.herd);
          let ok = true;
          const pts = Array.from({ length: k }, (_, j) => off(p, f, 1.6 + j * 1.5, (j % 2 ? 0.35 : -0.35)));
          for (const q of pts) ok &&= spot(q, 0.6) && q && Math.abs((q.x - lane.a.x) * t.z - (q.z - lane.a.z) * t.x) < Math.max(lane.oL, lane.oR);
          human(r, 'child', 'spinWalk', p, f, { spinning: true, load: 'bundle', stature: 1.3, y });
          if (ok) for (const q of pts) { put(r() < 0.2 ? 'alpaca' : 'llama', camelid({ rng: r, load: r() < 0.3 }), q, turn(f, (r() - 0.5) * 0.3), { y: onStreet(q) }); taken.add(q, 0.7); }
          if (r() < 0.5) { const q = off(p, f, -0.9, 0.3); put('dog', dog(r), q, f, { y: onStreet(q) }); taken.add(q, 0.4); dogs++; }
        }
      }
      if (dogs < A.dog.perCourt[2] && r() < 0.15) {
        const p = { x: lane.a.x + t.x * L * r(), z: lane.a.z + t.z * L * r() };
        const q = { x: p.x + t.z * (hi - 0.2), z: p.z - t.x * (hi - 0.2) };
        if (spot(q, 0.5)) { put('dog', dog(r, { lying: true }), q, t, { y: onStreet(q) }); taken.add(q, 0.5); dogs++; }
      }
    }
  }

  // --- Plaza -----------------------------------------------------------------
  {
    const r = rng(1536);
    const quads = plazas.flatMap((pl) => pl.quads);
    if (quads.length) {
      const pts = quads.flat();
      const xs = pts.map((p) => p.x), zs = pts.map((p) => p.z);
      const inside = (p, m = 1.5) => quads.some((q) => inRing(q, p.x, p.z) && q.every((a, i) => {
        const b = q[(i + 1) % q.length], e = sub(b, a), l = Math.hypot(e.x, e.z);
        return Math.abs((p.x - a.x) * e.z - (p.z - a.z) * e.x) / l > m;
      }));
      const sample = () => ({ x: Math.min(...xs) + r() * (Math.max(...xs) - Math.min(...xs)), z: Math.min(...zs) + r() * (Math.max(...zs) - Math.min(...zs)) });
      const find = (rad = 0.6, m = 1.5) => { for (let i = 0; i < 60; i++) { const p = sample(); if (inside(p, m) && spot(p, rad)) return p; } return null; };
      const dirAny = () => { const a = r() * TAU; return { x: Math.cos(a), z: Math.sin(a) }; };
      const a0 = unit(sub(quads[0][1], quads[0][0]));
      // A small llama train halted, some lying with their loads on (Garcilaso), two drivers.
      const [t0, t1, drivers] = A.llama.train;
      const nT = count(r, [t0, t1]);
      const c = find(4, 6);
      if (c) {
        for (let i = 0; i < nT; i++) {
          const q = off(c, a0, (i % 5) * 1.6 - 3.2, Math.floor(i / 5) * 1.4 - 1.4);
          if (!spot(q, 0.5)) continue;
          put('llama', camelid({ rng: r, load: true, rest: r() < 0.4 }), q, turn(a0, (r() - 0.5) * 0.6));
          taken.add(q, 0.7);
        }
        for (let d = 0; d < drivers; d++) {
          const q = off(c, a0, 4.6 + d * 0.8, d ? 0.6 : -0.4);
          if (spot(q, 0.4)) human(r, 'man', d ? 'talk' : 'stand', q, d ? { x: -a0.x, z: -a0.z } : turn(a0, 2.5), { load: d ? null : 'bundle' });
        }
      }
      // Officials before the great hall, and the armed men.
      const across = { x: -a0.z, z: a0.x };
      for (let i = 0; i < 2; i++) { const p = find(0.8); if (p) human(r, 'man', i ? 'talk' : 'stand', p, dirAny(), { role: 'official' }); }
      const armed = count(r, P.weapons.armed);
      for (let i = 0; i < armed; i++) { const p = find(0.6, 1.2); if (p) human(r, 'man', 'guard', p, r() < 0.5 ? across : { x: -across.x, z: -across.z }, { role: 'soldier' }); }
      // Groups talking or seated, people crossing.
      let n = count(r, P.density.plaza) - 2 - armed - drivers;
      while (n > 0) {
        const p = find(1.2); if (!p) break;
        const kind = r();
        if (kind < 0.35) { // a group of two to four, standing
          const g = 2 + Math.floor(r() * 3);
          for (let j = 0; j < g && n > 0; j++, n--) {
            const a = (j / g) * TAU, q = { x: p.x + Math.cos(a) * 0.6, z: p.z + Math.sin(a) * 0.6 };
            human(r, ['woman', 'woman', 'old', 'man', 'child'][Math.floor(r() * 5)], r() < 0.4 ? 'talk' : 'stand', q, unit(sub(p, q)));
          }
        } else if (kind < 0.55) { // seated, spinning or minding a child
          const g = 1 + Math.floor(r() * 3);
          for (let j = 0; j < g && n > 0; j++, n--) human(r, j ? 'woman' : 'old', 'sit', off(p, a0, j * 0.7), turn(a0, (r() - 0.5) * 1.5), { load: r() < 0.3 ? 'baby' : null });
        } else {
          const pose = r() < 0.4 ? 'carry' : r() < 0.5 ? 'spinWalk' : 'walk';
          human(r, ['woman', 'woman', 'man', 'child', 'old'][Math.floor(r() * 5)], pose, p, dirAny(), { load: pose === 'spinWalk' ? null : 'bundle', spinning: pose === 'spinWalk' });
          n--;
        }
      }
      for (let i = 0; i < 2; i++) { const p = find(0.5); if (p) { put('dog', dog(r, { lying: r() < 0.5 }), p, dirAny()); taken.add(p, 0.5); } }
    }
  }
}
