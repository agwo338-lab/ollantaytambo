// Households and what each is doing at 09:00 on 20 May 1520 (the life
// layer's courts). Every person and object in a court belongs to a household
// and to a task in progress or just done, after the scene cards of
// research/empire/2026-12-08-daily-round.md and the steps and traces of
// 2026-12-08-activity-traces.md; where things stand follows
// 2026-12-08-household-activity-areas.md: work before the door of its house,
// the court's middle left for passage, refuse at wall feet and in corners,
// fuel and tools at hand. Shares are in src/shared/params/households.js.
//
// A household is a dwelling (a house with a narrow door into a court). Its
// members at home are drawn first (the woman, children, an old person, now and
// then a man: in the harvest most adults are at the fields); then one scene card,
// which places its people and things as a unit in the strip of court before
// the door, choosing sun or shade as the task wants (./sunlight.mjs); then
// the traces of the morning (swept ground, water just carried in, fodder,
// fuel at hand, the foot plough by the door). Members the card leaves free
// sit by the wall (the old) or play and fetch (children).

import { HOUSEHOLDS, LIFE, PEOPLE, values } from '../../../src/shared/params/index.js';
import { inRing } from '../features.mjs';
import * as O from './objects.mjs';
import * as T from './tasks.mjs';
import { duho } from './decor.mjs';

const H = values(HOUSEHOLDS);
const V = values(LIFE);
const P = values(PEOPLE);
const TAU = Math.PI * 2;
const unit = (v) => { const l = Math.hypot(v.x, v.z) || 1; return { x: v.x / l, z: v.z / l }; };
const between = (r, [a, b]) => a + r() * (b - a);

/** Picks a key from { key: weight }. */
function pick(r, weights) {
  const total = Object.values(weights).reduce((s, w) => s + w, 0);
  let u = r() * total;
  for (const [k, w] of Object.entries(weights)) if ((u -= w) <= 0) return k;
  return Object.keys(weights)[0];
}

/**
 * ctx: { put, human, taken, houses, courts, ground, free, inHouse, edgeDistance, sun, spots, rng }.
 * `human(r, kind, pose, p, f, o)` places a person (o.feature names the task).
 * Returns the households, for the life part's report.
 */
export function householdScenes(ctx) {
  const { put, human, taken, houses, courts, ground, free, inHouse, sun, spots, rng } = ctx;
  const yOf = (p) => ground.heightAt(p.x, p.z);
  const sunShare = (p) => (sun ? sun.share(p, yOf(p), 0.35, 0.6) : 0.5);

  // --- Households: a dwelling, its door into a court, its frame ---------------
  const homes = [];
  for (const [hi, h] of houses.entries()) {
    if (h.use !== 'house') continue;
    const faces = [{ doors: h.front, z: h.depth, s: 1 }, ...(h.frontBoth || !h.front.length ? [{ doors: h.backDoors, z: 0, s: -1 }] : [])];
    for (const face of faces) {
      const d = face.doors.find((e) => e.width <= 1.5);
      if (!d) continue;
      const u0 = h.t + d.at;
      const world = (u, v) => h.world(u, face.z + face.s * v);
      const out = unit({ x: h.ez.x * face.s, z: h.ez.z * face.s });
      const along = { x: h.ex.x, z: h.ex.z };
      const probe = world(u0, 1.2);
      const court = courts.find((c) => inRing(c.ring, probe.x, probe.z));
      if (!court) continue;
      homes.push({ hi, h, court, u0, door: d, world, out, along, kitchen: spots.kitchen.some((k) => Math.hypot(k.hearth.x - world(u0, -0.5).x, k.hearth.z - world(u0, -0.5).z) < Math.max(h.L, h.depth)) });
      break;
    }
  }

  // --- Placing a scene as a unit ------------------------------------------------
  // A scene is built in a local frame at an anchor (u along the wall, v out
  // from it); its pieces are checked for room first, then placed together.
  function scene(home, anchor) {
    const items = [];
    const local = (du, dv) => home.world(anchor.u + du, anchor.v + dv);
    const dirL = (du, dv) => unit({ x: home.along.x * du + home.out.x * dv, z: home.along.z * du + home.out.z * dv });
    return {
      local, dirL,
      obj(kind, parts, du, dv, f, o = {}) { items.push({ type: 'obj', kind, parts, p: local(du, dv), f, o, rad: o.rad ?? 0.3 }); return this; },
      who(kind, pose, du, dv, f, o = {}) { items.push({ type: 'who', kind, pose, p: local(du, dv), f, o, rad: o.rad ?? 0.32 }); return this; },
      fits() {
        return items.every((it) => it.o.free === false || (free(home.court, it.p, 0.1) && !inHouse(it.p, 0.02) && taken.clear(it.p, it.rad * 0.8)));
      },
      place(r) {
        for (const it of items) {
          if (it.type === 'obj') { const parts = typeof it.parts === 'function' ? it.parts() : it.parts; put(it.kind, parts, it.p, it.f, it.o); }
          else human(r, it.kind, it.pose, it.p, it.f, it.o);
        }
        for (const it of items) taken.add(it.p, it.rad);
      },
    };
  }

  /** Candidate anchors in the strip before the door, best first for `want` ('sun', 'shade' or null). */
  function anchors(home, r, { want = null, depth = [1.0, 2.6], reach = 4 } = {}) {
    const { h, u0 } = home;
    const out = [];
    for (let du = -reach; du <= reach; du += 0.5) {
      const u = u0 + du;
      if (u < -1 || u > h.L + 1) continue;
      for (let v = depth[0]; v <= depth[1]; v += 0.4) {
        const p = home.world(u, v);
        if (!free(home.court, p, 0.3) || inHouse(p, 0.1) || !taken.clear(p, 0.5)) continue;
        const s = want ? sunShare(p) : 0.5;
        const score = (want === 'sun' ? s : want === 'shade' ? 1 - s : 0) * 2 - Math.abs(du) * 0.15 - v * 0.1 + r() * 0.4;
        out.push({ u, v, score });
      }
    }
    return out.sort((a, b) => b.score - a.score).slice(0, 12);
  }
  /** Tries each anchor with a scene builder until one fits; places it. */
  function compose(home, r, opts, build) {
    for (const a of anchors(home, r, opts)) {
      const sc = scene(home, a);
      if (build(sc, a) === false) continue;
      if (sc.fits()) { sc.place(r); return a; }
    }
    return null;
  }

  // --- Members ----------------------------------------------------------------
  const members = (r, court) => ({
    woman: r() < H.present.woman * (court.rank === 'north' ? 1 - H.rank.northEmpty : 1),
    children: Array.from({ length: Math.floor(between(r, [H.present.children[0], H.present.children[1] + 1])) }, () => (r() < 0.6 ? 'girl' : 'boy')),
    old: r() < H.present.old,
    man: r() < H.present.man * (court.special === 'accounting' ? 3 : 1),
    infant: r() < H.present.infant ? pick(r, { cradle: H.present.infantPlace[0], back: H.present.infantPlace[1], pit: H.present.infantPlace[2] }) : null,
  });

  // --- Scene cards ------------------------------------------------------------
  // Each takes the household and its members, places a scene and returns the
  // members it used up and where the woman is (for the infant's cradle).
  const towardsDoor = (sc, du, dv, home, a) => unit({ x: home.world(home.u0, 0).x - sc.local(du, dv).x, z: home.world(home.u0, 0).z - sc.local(du, dv).z });

  const CARDS = {
    meal(home, m, r) {
      // The woman kneels with her pots; the others sit before her in an arc,
      // dishes in their hands; a man, if home, sits back to back with her (Cobo Bk. 14 ch. 5).
      const eaters = [...m.children.map(() => 'child'), ...(m.old ? ['old'] : [])].slice(0, 4);
      if (!eaters.length) eaters.push('child');
      const food = r() < 0.5 ? 'mote' : r() < 0.6 ? 'locro' : 'potato';
      const a = compose(home, r, { want: 'sun' }, (sc) => {
        const f = sc.dirL(0, -1); // the woman faces the wall: her family between her and the house
        sc.who('woman', 'serve', 0, 0, f, { feature: 'meal', shawl: true, hold: T.holdServe(r, food), rad: 0.35 });
        sc.obj('pottery', T.servingPot(r), 0.4, -0.15, f, { rad: 0.2 });
        sc.obj('pottery', T.toaster(r, true), -0.42, -0.1, f, { rad: 0.2 });
        eaters.forEach((k, i) => {
          const ang = (i - (eaters.length - 1) / 2) * 0.75;
          const du = Math.sin(ang) * 0.95, dv = -Math.cos(ang) * 0.95;
          sc.who(k, 'eat', du, dv, sc.dirL(-du, -dv), { feature: 'meal', hold: T.holdDish(r, food), rad: 0.3 });
        });
        sc.obj('kero', O.kero(V.kero, r), 0.2, -0.55, f, { rad: 0.1 });
        if (r() < 0.5) sc.obj('pottery', T.halfGourd(r, 0.08), -0.25, -0.5, f, { rad: 0.1 });
        if (m.man) sc.who('man', 'eat', 0, 0.62, sc.dirL(0, 1), { feature: 'meal', hold: T.holdCup(r), rad: 0.32 });
      });
      return a && { used: { woman: true, children: m.children.length, old: m.old, man: m.man }, woman: a, sits: true };
    },

    textile(home, m, r) {
      // The woman weaves at a staked loom, or spins seated, the spindle resting
      // in its dish; an older girl spins beside her; thread and fleece at hand.
      const weave = r() < 0.55;
      const girl = m.children.includes('girl') && r() < 0.7;
      const a = compose(home, r, { want: 'sun', depth: weave ? [1.4, 3.2] : [1.0, 2.6], reach: 5 }, (sc) => {
        if (weave) {
          const f = sc.dirL(1, 0);
          // Loom along the wall; the weaver kneels at the woven end, facing the warp.
          sc.obj('loom', O.loom(r), 0, 0, f, { drape: true, rad: 1.0 });
          sc.who('woman', 'weave', -(V.loom.warp / 2 + 0.3), 0, f, { feature: 'textile', rad: 0.35, free: false });
          sc.obj('textile', T.basket(r, 'balls'), -(V.loom.warp / 2 + 0.2), 0.75, f, { rad: 0.2 });
          if (girl) sc.who('child', 'spin', -(V.loom.warp / 2 + 0.6), -0.9, sc.dirL(0.4, 1), { feature: 'textile', spinning: true, stature: 1.3 });
        } else {
          const f = sc.dirL(0, -1);
          sc.who('woman', 'sit', 0, 0, sc.dirL(r() - 0.5, -1), { feature: 'textile', spinning: true, rad: 0.35 });
          sc.obj('textile', T.spindleInDish(r), 0.35, -0.25, f, { rad: 0.12 });
          sc.obj('textile', T.fleece(r), -0.4, -0.05, f, { rad: 0.15 });
          sc.obj('textile', T.basket(r, 'balls'), -0.35, -0.45, f, { rad: 0.2 });
          if (girl) sc.who('child', 'sit', 0.8, 0.1, sc.dirL(-0.6, -1), { feature: 'textile', spinning: true, stature: 1.3 });
        }
      });
      return a && { used: { woman: true, girl: girl ? 1 : 0 }, woman: a, sits: !weave };
    },

    grind(home, m, r) {
      // Kneeling at the grinding stone by the door, in the shade; a girl
      // sifts the flour on a cloth; the kernels in a basket, the pot by.
      const girl = m.children.includes('girl');
      const a = compose(home, r, { want: 'shade', depth: [1.0, 2.0] }, (sc) => {
        const f = sc.dirL(0, 1);
        sc.obj('batan', O.batan(r), 0, 0, f, { rad: 0.45 });
        sc.who('woman', 'grind', 0.62, 0, sc.dirL(-1, 0), { feature: 'grinding', rad: 0.3, free: false });
        sc.obj('textile', T.basket(r, 'kernels'), -0.7, 0.1, f, { rad: 0.2 });
        sc.obj('pottery', O.olla(0.2, r, false), -0.55, -0.4, f, { rad: 0.15 });
        if (girl) {
          sc.obj('textile', [T.spreadCloth(0.8, 0.8, (x, z) => [0.42, 0.38, 0.3].map((v) => v * (0.92 + 0.12 * Math.abs(Math.sin(x * 23 + z * 17)))), r), T.mound(0.12, 0.03, [0.52, 0.46, 0.33], 6, r)], 0, 1.0, f, { drape: true, rad: 0.4 });
          sc.who('child', 'work', 0, 1.55, sc.dirL(0, -1), { feature: 'grinding', stature: 1.3 });
        }
      });
      return a && { used: { woman: true, girl: girl ? 1 : 0 }, woman: a, sits: true };
    },

    harvest(home, m, r) {
      // Shelling onto a cloth in the sun: the woman rubs two cobs together,
      // an old person and a child sort kernels by colour; the cores and husks
      // heaped at the side; sometimes the potatoes sorted into three piles.
      const potatoes = r() < 0.4;
      const a = compose(home, r, { want: 'sun', depth: [1.3, 3.0], reach: 5 }, (sc) => {
        const f = sc.dirL(0, 1);
        sc.obj('harvest', T.shellingCloth(r), 0, 0, f, { drape: true, rad: 0.6 });
        // With the woman out at the fields, the old person shells.
        sc.who(m.woman ? 'woman' : 'old', 'work', 0, -0.72, sc.dirL(0, 1), { feature: 'harvest', hold: T.holdCobs(r), rad: 0.3 });
        if (m.woman && m.old) sc.who('old', 'work', 0.75, 0.1, sc.dirL(-1, 0), { feature: 'harvest', rad: 0.3 });
        if (m.children.length) sc.who('child', r() < 0.5 ? 'squat' : 'work', -0.72, 0.15, sc.dirL(1, 0), { feature: 'harvest', stature: 1.15 });
        sc.obj('harvest', T.coreHeap(r), -1.0, -0.6, f, { rad: 0.25 });
        sc.obj('harvest', T.huskHeap(r), 1.15, -0.7, f, { rad: 0.4 });
        sc.obj('harvest', T.basket(r, 'cobs'), 0.6, -0.9, f, { rad: 0.2 });
        if (potatoes) {
          sc.obj('potato', O.potatoHeap(r), 0, 1.6, f, { rad: 0.8, y: null });
          sc.obj('potato', T.potatoPiles(r), 0, 2.45, f, { rad: 0.5 });
        }
      });
      return a && { used: { woman: !!m.woman, old: m.old, children: Math.min(1, m.children.length) }, woman: a, sits: true };
    },

    brew(home, m, r) {
      // Chicha: the fermenting jars half sunk against the wall in the shade,
      // the big pot over a fire in the court, the woman tending it, the
      // paddle against the wall; an old woman chews maize for the ferment
      // (Cobo Bk. 4); a girl brings water.
      const a = compose(home, r, { want: 'shade', depth: [0.6, 1.0], reach: 5 }, (sc) => {
        const f = sc.dirL(0, 1);
        sc.obj('chicha', T.brewJar(r), 0, 0, f, { rad: 0.45, y: null });
        if (r() < 0.6) sc.obj('chicha', T.brewJar(r), 0.85, 0.05, f, { rad: 0.45 });
        sc.obj('chicha', T.paddle(r), -0.6, -0.25, sc.dirL(0, -1), { rad: 0.1, tilt: 0.2, free: false });
        sc.obj('fire', T.outdoorFire(r, true), 0.3, 1.9, f, { rad: 0.6 });
        sc.who('woman', 'kneel', 0.3, 2.65, sc.dirL(0, -1), { feature: 'brewing', rad: 0.3 });
        sc.obj('hearth', T.fuelAtHand(r), 1.1, 2.3, f, { rad: 0.25 });
        if (m.old) {
          sc.who('old', 'sit', -1.0, 1.4, sc.dirL(1, 0.2), { feature: 'brewing', hold: T.holdDish(r, 'cancha'), rad: 0.3 });
          sc.obj('textile', T.basket(r, 'kernels'), -1.0, 0.85, f, { rad: 0.2 });
        }
      });
      return a && { used: { woman: true, old: m.old }, woman: null, sits: false };
    },

    childcare(home, m, r) {
      // The grandmother (or the woman) sits in the sun rocking the cradle; a
      // girl carries a smaller child on her back; a toddler in the pit.
      const minder = m.old ? 'old' : 'woman';
      const a = compose(home, r, { want: 'sun', depth: [1.2, 2.8] }, (sc) => {
        const f = sc.dirL(0, 1);
        sc.who(minder, 'work', 0, 0, sc.dirL(0.6, -1), { feature: 'childcare', rad: 0.32 });
        sc.obj('cradle', T.cradle(r), 0.35, -0.55, sc.dirL(1, -0.3), { rad: 0.4 });
        if (m.children.includes('girl')) sc.who('child', 'stand', -0.9, 0.2, sc.dirL(1, -0.3), { feature: 'childcare', load: 'baby', stature: 1.25 });
        if (r() < 0.5) {
          sc.obj('pit', T.pitDecal(r), 1.2, 0.5, f, { drape: true, rad: 0.45 });
          sc.obj('pit', T.pitRim(r), 1.2, 0.5, f, { rad: 0.1, free: false });
          sc.who('child', 'stand', 1.2, 0.5, sc.dirL(-1, 0), { feature: 'pit', stature: 0.82, dy: -0.42, free: false });
        }
      });
      return a && { used: { woman: minder === 'woman', old: m.old, girl: 1 }, woman: minder === 'woman' ? a : null, sits: true, infantDone: true };
    },

    repair(home, m, r) {
      // An old man twists cord between two stakes; or ichu bundles stacked for
      // re-thatching, a coil of cord by them (roofing is Poma's June work, so rare).
      const thatch = r() < 0.45;
      const a = compose(home, r, { want: null, depth: [1.0, 2.2], reach: 5 }, (sc) => {
        const f = sc.dirL(1, 0);
        if (thatch) {
          sc.obj('repair', T.thatchBundles(r), 0, 0, f, { rad: 0.9 });
          sc.who(m.man ? 'man' : 'old', 'stand', 1.3, 0.3, sc.dirL(-1, 0.2), { feature: 'repair' });
          if (m.children.includes('boy')) sc.who('child', 'carry', -1.4, 0.6, sc.dirL(1, 0), { feature: 'repair', load: 'bundle', stature: 1.35 });
        } else {
          sc.obj('repair', T.ropeWork(r, 2.6), 0, 0, f, { rad: 0.9 });
          sc.who(m.man ? 'man' : 'old', 'work', 1.6, 0, sc.dirL(-1, 0), { feature: 'repair' });
        }
      });
      return a && { used: { man: m.man, old: !m.man && m.old }, woman: null, sits: false };
    },

    lord(home, m, r) {
      // The head of a household of rank at his meal (Cobo Bk. 14 ch. 5; the
      // duho Bk. 14 ch. 4): an elder of the house on the duho before his door, in the sun, a mantle laid
      // before him with a painted plate and a cup; a girl kneels to serve,
      // a woman brings the next dish; sometimes an accountant squats by him.
      const nServe = Math.round(between(r, H.rank.servants));
      const visitor = r() < 0.5;
      const build = (full) => (sc) => {
        const f = sc.dirL(0, 1);
        sc.obj('duho', duho(r), 0, 0, f, { rad: 0.4 });
        sc.who('man', 'perch', 0, -0.06, f, { feature: 'lord', role: 'official', old: true, seat: 0.225, rad: 0.3, free: false });
        sc.obj('lord', T.lordsCloth(r), 0, 1.2, f, { drape: true, rad: 0.4 });
        sc.who('child', 'serve', 0.1, 1.75, sc.dirL(0, -1), { feature: 'lord', hold: T.holdServe(r, 'locro'), stature: 1.3, rad: 0.28 });
        if (!full) return;
        if (nServe > 1) sc.who('woman', 'carry', -0.85, 1.45, sc.dirL(0.6, -0.4), { feature: 'lord', hold: T.holdServe(r, 'mote'), rad: 0.3 });
        if (nServe > 2) sc.who('woman', 'stand', 0.9, 0.35, sc.dirL(-0.5, 0.3), { feature: 'lord', shawl: true, rad: 0.3 });
        if (visitor) sc.who('man', 'squat', 0.95, 1.2, sc.dirL(-1, 0.1), { feature: 'accounts', role: 'official', hold: (l, rr) => T.khipuInHand(l, rr, r), rad: 0.3 });
      };
      const opts = { want: 'sun', depth: [0.6, 1.4], reach: 6 };
      const a = compose(home, r, opts, build(true)) ?? compose(home, r, opts, build(false));
      return a && { used: { woman: nServe > 1, girl: 1, man: true }, woman: null, sits: false };
    },

    accounts(home, m, r) {
      // The accountants at work before the administrator (Protzen p. 118
      // "contadores"; Guaman Poma p. 337): he sits on the duho, two or three
      // khipukamayuq squat round a cloth of counting pebbles and laid-out
      // khipu, one holding a khipu up to read it; the storage jars along the
      // wall and bundles of cloth from the store beside them.
      const n = Math.round(between(r, H.special.clerks));
      const build = (full) => (sc) => {
        const f = sc.dirL(0, 1);
        sc.obj('duho', duho(r), 0, 0, f, { rad: 0.4 });
        sc.who('man', 'perch', 0, -0.06, f, { feature: 'accounts', role: 'official', old: true, seat: 0.225, rad: 0.3, free: false });
        sc.obj('accounts', T.countingCloth(r), 0, 1.6, f, { drape: true, rad: 0.5 });
        const k = full ? n : 1;
        for (let i = 0; i < k; i++) {
          const ang = (i - (k - 1) / 2) * 0.95;
          const du = Math.sin(ang) * 0.8, dv = 1.6 + Math.cos(ang) * 0.7;
          sc.who('man', 'squat', du, dv, sc.dirL(-du, 1.6 - dv), { feature: 'accounts', role: i === 0 ? 'official' : null, hold: i === 0 ? (l, rr) => T.khipuInHand(l, rr, r) : null, rad: 0.3 });
        }
        if (!full) return;
        for (let j = 0; j < 3; j++) sc.obj('stores', O.urpu(V.urpu.large * (0.85 + 0.2 * r()), r), -1.3 - j * 0.5, -0.2, f, { rad: 0.22, tilt: 0.04 });
        sc.obj('stores', [...O.foldedCloth(r, 0.4, 0.3), ...O.foldedCloth(r, 0.4, 0.3).map((g) => g.translate(0, 0.09, 0))], 1.2, -0.2, f, { rad: 0.22 });
      };
      const opts = { want: 'sun', depth: [0.6, 1.3], reach: 6 };
      const a = compose(home, r, opts, build(true)) ?? compose(home, r, opts, build(false));
      return a && { used: { man: true }, woman: null, sits: false };
    },

    weaving(home, m, r) {
      // The weavers of the estate (Huánuco Pampa VB5, Morris 2013 pp. 72–77):
      // a loom before every door, the weaver kneeling at it, two or three
      // women and girls spinning seated by her, fleece and thread at hand.
      const spinners = 2 + Math.floor(r() * 2);
      const build = (spinners) => (sc) => {
        const f = sc.dirL(1, 0);
        sc.obj('loom', O.loom(r), 0, 0, f, { drape: true, rad: 1.0 });
        sc.who('woman', 'weave', -(V.loom.warp / 2 + 0.3), 0, f, { feature: 'weavers', rad: 0.35, free: false });
        sc.obj('textile', T.basket(r, 'balls'), -(V.loom.warp / 2 + 0.2), 0.75, f, { rad: 0.2 });
        for (let i = 0; i < spinners; i++) {
          const du = -0.6 + i * 0.85, dv = -1.05 - (i % 2) * 0.25;
          sc.who(i === spinners - 1 && r() < 0.5 ? 'child' : 'woman', 'sit', du, dv, sc.dirL(0.2 * (r() - 0.5), 1), { feature: 'weavers', spinning: true, ...(i === spinners - 1 ? { stature: 1.35 } : {}), rad: 0.32 });
          sc.obj('textile', T.spindleInDish(r), du + 0.3, dv + 0.3, f, { rad: 0.1 });
        }
        sc.obj('textile', T.fleece(r), 0.9, -0.6, f, { rad: 0.15 });
      };
      const opts = { want: 'sun', depth: [1.4, 3.2], reach: 6 };
      const a = compose(home, r, opts, build(spinners)) ?? compose(home, r, opts, build(1));
      return a && { used: { woman: true, girl: 1, children: m.children.length }, woman: a, sits: true };
    },

    brewery(home, m, r) {
      // The weavers' brewery: a row of fermenting jars half sunk along the
      // wall in the shade, the big pot over its fire, two women grinding the
      // sprouted maize at two stones, an old overseer seated by the jars.
      const jars = Math.round(between(r, H.special.jars));
      const build = (full) => (sc) => {
        const f = sc.dirL(0, 1);
        // Two rows against the wall, the back row a step behind the gaps.
        const nj = full ? jars : Math.min(jars, 3), row = Math.ceil(nj / 2);
        for (let k = 0; k < nj; k++) {
          const back = k >= row, i = back ? k - row : k;
          sc.obj('chicha', T.brewJar(r), (i - (row - 1) / 2) * 0.78 + (back ? 0.39 : 0), back ? -0.05 : 0.7, f, { rad: 0.36, y: null, free: !back });
        }
        sc.obj('fire', T.outdoorFire(r, true), 0.3, 2.0, f, { rad: 0.55 });
        sc.obj('chicha', T.paddle(r), -0.35, 1.65, sc.dirL(1, 0), { rad: 0.1 });
        sc.who('woman', 'kneel', 0.3, 2.7, sc.dirL(0, -1), { feature: 'weavers', rad: 0.3 });
        sc.obj('hearth', T.fuelAtHand(r), 1.05, 2.35, f, { rad: 0.22 });
        for (const s of full ? [-1, 1] : [1]) {
          sc.obj('batan', O.batan(r), s * 1.7, 1.85, f, { rad: 0.42 });
          sc.who('woman', 'grind', s * 1.7 + 0.62, 1.85, sc.dirL(-1, 0), { feature: 'weavers', rad: 0.28, free: false });
        }
        if (full) sc.who('old', 'sit', -(row / 2) * 0.78 - 0.55, 1.0, sc.dirL(0.4, 1), { feature: 'weavers', rad: 0.3 });
      };
      const opts = { want: 'shade', depth: [0.5, 0.8], reach: 6 };
      const a = compose(home, r, opts, build(true)) ?? compose(home, r, opts, build(false));
      return a && { used: { woman: true, old: true }, woman: null, sits: false };
    },

    rest(home, m, r) {
      // Resting at the wall in the sun, a neighbour come with her spinning.
      const a = compose(home, r, { want: 'sun', depth: [0.6, 1.4] }, (sc) => {
        sc.who('woman', 'sit', 0, 0, sc.dirL(0.3, 1), { feature: 'rest', load: m.infant === 'back' ? 'baby' : null });
        if (m.old) sc.who('old', 'sit', 0.75, 0.05, sc.dirL(-0.3, 1), { feature: 'rest' });
        sc.who('woman', 'spin', 0.3, 1.05, sc.dirL(0, -1), { feature: 'visit', spinning: true });
      });
      return a && { used: { woman: true, old: m.old }, woman: a, sits: true };
    },
  };

  // --- Per court and household ----------------------------------------------------
  const done = [];
  for (const court of courts) {
    const mine = homes.filter((x) => x.court === court);
    if (!mine.length) continue;
    const rc = rng(court.seed * 37 + 11);
    // One court in about twenty-five: officials counting a household's stores.
    const inspected = !court.special && court.rank !== 'lord' && rc() < H.cards.inspect ? mine[Math.floor(rc() * mine.length)] : null;
    // The court's own card for its principal house (the largest): the lord at
    // his meal, the accountants at work, or the weavers' brewery.
    const byArea = [...mine].sort((a, b) => b.h.L * b.h.depth - a.h.L * a.h.depth);
    const forced = new Map(), handled = new Map();
    if (court.special === 'weaving') mine.forEach((x) => forced.set(x, x === byArea[0] ? 'brewery' : 'weaving'));
    // The lord's or the administrator's scene goes before the first house it fits.
    const principal = court.special === 'accounting' ? 'accounts' : court.rank === 'lord' ? 'lord' : null;
    if (principal) for (const home of byArea) {
      const r = rng(home.hi * 97 + 13 + court.seed);
      const m = members(r, court);
      const res = CARDS[principal](home, m, r);
      if (res) { handled.set(home, { m, r, res }); break; }
    }
    for (const home of mine) {
      if (handled.has(home)) {
        const { m, r, res } = handled.get(home);
        home.card = principal;
        leftovers(home, m, r, res);
        traces(home, m, r, res);
        done.push(home);
        continue;
      }
      const r = rng(home.hi * 97 + 13 + court.seed);
      const m = members(r, court);
      const weights = Object.fromEntries(Object.entries(H.cards).filter(([k]) => k !== 'inspect' && k !== 'empty'));
      // In the harvest an old person left at home shells the maize (Poma pp. 199–201: the old keep the house).
      let card = forced.get(home) ?? (m.woman ? pick(r, weights) : m.old && r() < H.present.oldHusk ? 'harvest' : 'empty');
      let res = null;
      if (home === inspected) res = inspect(home, m, r);
      else if (card !== 'empty') res = CARDS[card](home, m, r);
      if (!res && forced.has(home)) { card = 'textile'; res = CARDS.textile(home, m, r); }
      if (card !== 'empty' && !res && home !== inspected) res = CARDS.rest(home, m, r) && { used: { woman: true, old: m.old }, woman: null, sits: true };
      if (!res && card === 'empty') closeDoor(home, r);
      home.card = home === inspected ? 'inspect' : res ? card : 'empty';
      if (res) leftovers(home, m, r, res);
      traces(home, m, r, res);
      done.push(home);
    }
    courtTraces(court, rc);
  }

  // --- Counting a household's stores (Poma pp. [247], 249) -----------------------
  function inspect(home, m, r) {
    return compose(home, r, { want: null, depth: [1.0, 2.4] }, (sc) => {
      const f = sc.dirL(0, 1);
      // The stores set out before the door: jars, a sack, potatoes, a bundle of fuel.
      sc.obj('pottery', O.urpu(V.urpu.medium[0], r), -0.9, -0.3, f, { rad: 0.25, tilt: 0.05 });
      sc.obj('pottery', O.urpu(V.urpu.medium[1] * 0.9, r), -0.45, -0.35, f, { rad: 0.25 });
      sc.obj('sack', O.sack(r), 0.0, -0.35, f, { rad: 0.25 });
      sc.obj('potato', T.basket(r, 'potatoes'), 0.45, -0.35, f, { rad: 0.2 });
      sc.obj('hearth', T.fuelAtHand(r), 0.9, -0.3, f, { rad: 0.25 });
      sc.who('woman', 'stand', 0.5, 0.25, sc.dirL(-0.4, 1), { feature: 'inspection', shawl: true });
      sc.who('man', 'talk', -0.1, 1.15, sc.dirL(0, -1), { feature: 'inspection', role: 'official' });
      sc.who('man', 'stand', 0.65, 1.3, sc.dirL(-0.4, -1), { feature: 'inspection', hold: (l, rr) => T.khipuInHand(l, rr, r) });
    }) && { used: { woman: true }, woman: null, sits: false };
  }

  // --- Nobody at home: the doorway shut with the hurdle and stones (Cobo Bk. 14 ch. 3) ---
  function closeDoor(home, r) {
    const p = home.world(home.u0, 0.06);
    put('empty', O.hurdle(r), p, home.out, { tilt: -0.04 });
    for (let i = 0; i < 3; i++) put('empty', [O.ellipsoid(0.09 + 0.04 * r(), 0.07, 0.08, [0.2, 0.18, 0.16].map((c) => c * (0.8 + 0.4 * r())), 5)], home.world(home.u0 + (i - 1) * 0.32, 0.18), home.out);
    taken.add(home.world(home.u0, 0.3), 0.6);
  }

  // --- Members the card did not use ------------------------------------------------
  function leftovers(home, m, r, res) {
    const used = res.used;
    // The infant: in its cradle beside a seated mother, on her back, or in the pit.
    if (m.infant && !res.infantDone && res.woman) {
      if (m.infant === 'cradle' && res.sits) {
        compose(home, r, { want: 'sun', depth: [res.woman.v - 0.3, res.woman.v + 0.9], reach: 1.2 }, (sc) => { sc.obj('cradle', T.cradle(r), 0, 0, sc.dirL(1, 0), { rad: 0.4 }); });
      } else if (m.infant === 'pit') {
        compose(home, r, { want: 'sun', depth: [1.0, 2.8], reach: 3 }, (sc) => {
          sc.obj('pit', T.pitDecal(r), 0, 0, sc.dirL(0, 1), { drape: true, rad: 0.45 });
          sc.obj('pit', T.pitRim(r), 0, 0, sc.dirL(0, 1), { rad: 0.1, free: false });
          sc.who('child', 'stand', 0, 0, sc.dirL(r() - 0.5, -1), { feature: 'pit', stature: 0.82, dy: -0.42, free: false });
        });
      }
    }
    // The old person not at the task sits against the house wall in the sun.
    if (m.old && !used.old && r() < 0.75) {
      compose(home, r, { want: 'sun', depth: [0.5, 0.8], reach: 5 }, (sc) => {
        const twist = r() < 0.4;
        sc.who('old', 'sit', 0, 0, sc.dirL((r() - 0.5) * 0.6, 1), { feature: 'elders', spinning: twist });
      });
    }
    // Children not at the task: one fetches water, the others play near the door.
    let kids = m.children.length - (used.children ?? 0) - (used.girl ?? 0);
    if (kids > 0 && r() < 0.35) {
      compose(home, r, { want: null, depth: [1.2, 3.4], reach: 4 }, (sc) => sc.who('child', 'carry', 0, 0, sc.dirL(r() - 0.5, -1), { feature: 'water', load: 'jar', stature: 1.3 }));
      kids--;
    }
    if (kids > 0 && r() < 0.6) {
      compose(home, r, { want: null, depth: [1.8, 3.6], reach: 5 }, (sc) => {
        for (let i = 0; i < Math.min(kids, 3); i++) {
          const a = (i / 3) * TAU + r();
          sc.who('child', ['squat', 'stand', 'stride', 'sit'][Math.floor(r() * 4)], Math.cos(a) * 0.5 * (i > 0), Math.sin(a) * 0.5 * (i > 0), sc.dirL(-Math.cos(a), -Math.sin(a)), { feature: 'play', stature: 0.95 + 0.35 * r() });
        }
      });
    }
  }

  // --- The morning's traces before the door ------------------------------------------
  function traces(home, m, r, res) {
    const { h, u0, door } = home;
    const side = r() < 0.5 ? -1 : 1;
    const beside = (k, v = 0.25) => home.world(u0 + side * k * (door.width / 2 + 0.25), v);
    const room = (p, rad) => taken.clear(p, rad) && !(home.card === 'empty' && Math.hypot(p.x - home.world(u0, 0).x, p.z - home.world(u0, 0).z) < 0.8);
    // Swept this morning: the sweepings at the wall, the broom leaning. (No
    // swept fan: broom marks are too faint to model and a painted patch reads as one.)
    if (r() < H.traces.sweep) {
      const q = home.world(u0 - side * (door.width / 2 + 1.0), 0.3);
      if (room(q, 0.25)) put('sweep', T.sweepings(r), q, home.out);
      const b = home.world(u0 - side * (door.width / 2 + 0.45), 0.12);
      if (room(b, 0.1)) put('sweep', T.broom(r), b, { x: -home.out.x, z: -home.out.z }, { tilt: 0.25 });
    }
    // Water just carried in from the channel, set down by the door with a gourd on it.
    if (res && r() < H.traces.water) {
      const q = beside(1, 0.3);
      if (room(q, 0.22)) put('water', [...O.urpu(V.urpu.medium[0] * 1.05, r, 10), ...T.halfGourd(r, 0.07).map((g) => g.translate(0, V.urpu.medium[0] * 1.02, 0))], q, home.out, { tilt: 0.06 });
    }
    // Fuel at hand at the cooking door.
    if (home.kitchen && r() < 0.7) {
      const q = beside(1.9, 0.25);
      if (room(q, 0.25)) put('hearth', T.fuelAtHand(r), q, home.along);
    }
    // Fodder for the guinea pigs.
    if (r() < H.traces.fodder) {
      const q = beside(-1, 0.3);
      if (room(q, 0.2)) put('fodder', T.fodder(r), q, home.along);
    }
    // The foot plough leaning on the wall by the door.
    if (r() < H.traces.tools) {
      const q = beside(-2.3, 0.1);
      if (room(q, 0.15)) put('taclla', T.taclla(r), q, { x: -home.out.x, z: -home.out.z }, { tilt: 0.28 });
    }
  }

  // --- The court's own: ash and sweepings in a corner, at a wall foot -------------------
  function courtTraces(court, r) {
    const n = Math.floor(between(r, [H.court.midden[0], H.court.midden[1] + 1]));
    const ring = court.ring;
    const cx = ring.reduce((s, p) => s + p.x, 0) / ring.length, cz = ring.reduce((s, p) => s + p.z, 0) / ring.length;
    let placed = 0;
    for (const c of [...ring].sort(() => r() - 0.5)) {
      if (placed >= n) break;
      const toC = unit({ x: cx - c.x, z: cz - c.z });
      for (const d of [0.7, 1.0, 1.4]) {
        const p = { x: c.x + toC.x * d, z: c.z + toC.z * d };
        if (!free(court, p, 0.2) || !taken.clear(p, 0.5)) continue;
        const w = between(r, H.court.middenWidth);
        put('midden', T.middenDecal(r, w * 1.4), p, toC, { drape: true });
        put('midden', T.middenBits(r, w), p, toC);
        taken.add(p, w * 0.5);
        placed++;
        break;
      }
    }
  }

  return done;
}
