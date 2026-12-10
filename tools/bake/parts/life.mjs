// The life layer: articles of daily life in the houses and courtyards of the
// kanchas, so that the town reads as lived in on a May morning in the harvest. Placed on
// the anchors the town and surveyed builders record (houses with their doors
// and rooms, courtyards with their outlines), with a seeded random choice per
// house and court. What each object is and how large comes from
// src/shared/params/life.js; where it stands follows the sources where they
// say (the stove behind the door: Cobo) and is a choice where they do not.
// Each object type is one entry in the feature table, so the readout names
// it and the evidence overlay shows its status.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { HOUSEHOLDS, LIFE, TOWN, values } from '../../../src/shared/params/index.js';
import { inRing, loadFeatures } from '../features.mjs';
import * as O from '../life/objects.mjs';
import * as Dc from '../life/decor.mjs';
import * as T from '../life/tasks.mjs';
import { makeHuman, populate } from '../life/people.mjs';
import { camelid } from '../life/figures.mjs';
import { householdScenes } from '../life/scenes.mjs';
import { sunlight } from '../life/sunlight.mjs';
import { loadTerrain } from './terrain.mjs';

const V = values(LIFE);
const HS = values(HOUSEHOLDS);
const DIM = values(TOWN);
const LEAN = Math.tan(DIM.batter.outer * Math.PI / 180);
const ARTICLE = 'daily-life-in-the-kanchas';

// Feature table entries, one per object type.
const ENTRIES = {
  hearth: { label: 'Clay stove and fuel', evidence: 'inferred', source: 'cobo1895', ref: 'Bk. 14 ch. 4: a closed clay stove a palmo high, behind the door' },
  pottery: { label: 'Pottery: aryballos, cooking pots, plates', evidence: 'inferred', source: 'bingham1915', ref: 'Machu Picchu types 1, 2, 11; Met 310520, Penn 31016' },
  kero: { label: 'Wooden cups (kero)', evidence: 'inferred', source: 'metCollection', ref: 'Met 319487, 313267' },
  batan: { label: 'Grinding stones (maray)', evidence: 'inferred', source: 'cobo1895', ref: 'Bk. 14 ch. 4: half-moon rocker on a flat slab' },
  pirua: { label: 'Clay grain bin (pirua)', evidence: 'inferred', source: 'garcilaso1609', ref: 'Bk. V ch. V; Rowe 1946, p. 220' },
  stalks: { label: 'Bundled maize stalks', evidence: 'choice', source: null },
  loom: { label: 'Staked ground loom', evidence: 'inferred', source: 'cobo1895', ref: 'Bk. 14 ch. 11: set up outside the doors or in the patios' },
  bedding: { label: 'Sleeping mat and blanket (chusi)', evidence: 'inferred', source: 'cobo1895', ref: 'Bk. 14 ch. 4; Rowe 1946, p. 224' },
  sack: { label: 'Sacks of stores', evidence: 'choice', source: null },
  hurdle: { label: 'Cane door hurdle', evidence: 'inferred', source: 'cobo1895', ref: 'Bk. 14 ch. 3: doorways closed with cane or wicker hurdles propped with stones' },
  niche: { label: 'Goods in a wall niche', evidence: 'choice', source: 'cobo1895', ref: 'Bk. 14 ch. 4: goods kept in jars, no chests or cupboards' },
  potato: { label: 'Potatoes of the harvest', evidence: 'inferred', source: 'cobo1895', ref: 'Potatoes harvested in May and June' },
  mamasara: { label: 'Small bin (pirua) of the Mamasara', evidence: 'inferred', source: 'cobo1895', ref: 'Bk. 13 ch. 27: the best maize, wrapped in fine cloth, kept in a small bin' },
  people: { label: 'Townspeople at their work', evidence: 'choice', source: 'cobo1895', ref: 'Dress after Cobo Bk. 14 ch. 2; postures after Guaman Poma pp. 217, 225, 227, 1157; stature Verano 2003' },
  soldier: { label: 'Armed man: checkerboard tunic, cane helmet, mace and shield', evidence: 'inferred', source: 'cobo1895', ref: 'Bk. 14 ch. 9; Rowe 1946, pp. 274–276; Guaman Poma p. 196' },
  official: { label: 'Official of the estate', evidence: 'choice', source: 'guamanPoma1615', ref: 'Ear spools of rank (Rowe 1946, p. 235); inspection of stores, pp. [247], 249; tunic designs pp. 196, 1163' },
  llama: { label: 'Llamas', evidence: 'inferred', source: 'cobo1895', ref: 'Bk. 9 ch. 57; sizes of modern k\'ara llamas (Condor et al. 2022; Cano et al. 2012); loads after Garcilaso Bk. VIII ch. XVI' },
  alpaca: { label: 'Alpacas', evidence: 'inferred', source: 'butkiewicz2023', ref: 'Huacaya alpacas 0.87–0.92 m at the withers; Cobo Bk. 9 ch. 57' },
  cuy: { label: 'Guinea pigs (cuy) on the house floor', evidence: 'inferred', source: 'cobo1895', ref: 'Bk. 9 ch. 46: kept inside the houses; Rowe 1946, p. 219' },
  dog: { label: 'Dog', evidence: 'inferred', source: 'rowe1946', ref: 'p. 219: medium, pointed face, short legs, tail curled over the back' },
  insignia: { label: 'Emblem of the household\'s trade at the door', evidence: 'inferred', source: 'betanzos1551', ref: 'Pt. 1 ch. 22: Pachacuti\'s rule that each house hang the insignia of its trade at its door (llama jaw, feathers and eggs, the farmer\'s or hunter\'s gear)' },
  maizecult: { label: 'Cloth and cobs on a grain bin', evidence: 'choice', source: 'cobo1895', ref: 'Bk. 13 ch. 27: the best maize wrapped in rich cloth in a bin; Arriaga 1621 ch. 3 (comparison): cobs set on the bins' },
  stores: { label: 'Stored pots and jars along the wall', evidence: 'inferred', source: 'cobo1895', ref: 'Bk. 14 ch. 4: "gran cantidad de cántaros grandes y pequeños"; clothes and maize kept in jars, no chests or cupboards. Cooking pots outnumber aryballoi five to one in an excavated Machu Picchu room (Bastante et al. 2020, p. 176); wide jar after Bingham 1915 type 8A' },
  apartadijo: { label: 'Maize stored behind a low wall in a corner (apartadijo)', evidence: 'inferred', source: 'cobo1895', ref: 'Bk. 14 ch. 4: stores kept "en algun apartadijo que para esto hacen"' },
  peggoods: { label: 'Things hung on the stone pegs between the niches', evidence: 'choice', source: 'protzen2014', ref: 'Ch. 2: pegs between the niches of house C' },
  conopa: { label: 'Household stone (conopa) in a niche', evidence: 'inferred', source: 'arriaga1621', ref: 'Ch. 3 (1621, comparison): every household kept its conopas, called chancas in Cuzco; form after Met 314823' },
  duho: { label: 'Duho, the stool of a lord, on a rush mat', evidence: 'inferred', source: 'cobo1895', ref: 'Bk. 14 ch. 4: one-piece wooden bench, two palmos long, one high, beast-shaped; Pizarro ch. 12: red wood, covered with a fine mantle' },
  dung: { label: 'Dung cakes stacked for fuel', evidence: 'choice', source: 'sillar2000', ref: 'Modern Cusco and Puno ethnography: llama dung the preferred stove fuel' },
  firewood: { label: 'Bundle of firewood set down', evidence: 'choice', source: null },
  clothline: { label: 'Cloth on a cord between the court\'s stone rings', evidence: 'choice', source: 'protzen2014', ref: 'Ch. 2: rings at 1.8–2 m on the court fronts; residents today hang washing ring to ring' },
  cantuta: { label: 'Cantuta bush', evidence: 'choice', source: 'cobo1895', ref: 'Bk. 5 ch. 37: the "flor del Inca", a bush two estados high' },
  tuft: { label: 'Grass at the wall foot', evidence: 'choice', source: null, ref: 'Patches along wall feet and in corners, where feet and brooms do not reach' },
  duck: { label: 'Domestic duck (ñuñuma)', evidence: 'inferred', source: 'garcilaso1609', ref: 'Bk. VIII ch. XIX; read as the Muscovy duck' },
  // Households at their tasks (../life/scenes.mjs; research/empire/2026-12-08-daily-round.md, -activity-traces.md).
  meal: { label: 'The morning meal ending by the door', evidence: 'inferred', source: 'cobo1895', ref: 'Bk. 14 ch. 5: the meal at eight or nine, on the bare ground, knees drawn up; the woman serves from her pots, back to back with her husband; maize boiled (mote), stews (locro), toasted maize (cancha) in clay dishes; Garcilaso Bk. VI ch. 1' },
  textile: { label: 'Spinning and weaving at the door', evidence: 'inferred', source: 'cobo1895', ref: 'Bk. 14 ch. 11: looms set up outside the doors or in the patios; spinning seated with the spindle resting in a small dish; Poma p. [1153]: community cloth woven in May; Garcilaso Bk. IV ch. 13: women spin in company' },
  grinding: { label: 'Grinding maize and sifting the flour', evidence: 'inferred', source: 'cobo1895', ref: 'Bk. 14 ch. 4: the half-moon stone rocked on a broad slab; Bk. 4: flour sifted by hand on a cloth; girls help (Poma p. 232)' },
  harvest: { label: 'Husking, shelling and sorting the maize harvest', evidence: 'sourced', source: 'guamanPoma1615', ref: 'P. [1153]: in May the maize heaped, husked, shelled and sorted into four lots; p. [247]: carried to house and store (Aymoray); Cobo Bk. 4: maize colours and cob sizes, kernels pulled by hand, cores burned as fuel' },
  brewing: { label: 'Brewing chicha', evidence: 'inferred', source: 'cobo1895', ref: 'Bk. 14 ch. 4: four to six arrobas brewed about weekly; Bk. 4: ordinary chicha of chewed maize, old women and boys chewing; sprouted-maize sora banned by the Incas (Garcilaso Bk. VIII); a fire in the court after Cane 2011' },
  chicha: { label: 'Fermenting jars of chicha', evidence: 'inferred', source: 'cobo1895', ref: 'Bk. 14 ch. 4: the largest jars of four to six arrobas, chicha the only liquid kept in the house; half sunk and stone-ringed after modern Cusco brewers (Vargas Faulbaum 2019, comparison)' },
  fire: { label: 'Fire in the court', evidence: 'choice', source: 'cane2011', ref: 'A patio hearth with ash and llama dung in two of 28 excavated Mantaro compounds; fuel used sparingly (Cobo Bk. 14 ch. 4)' },
  childcare: { label: 'Minding the small children', evidence: 'inferred', source: 'guamanPoma1615', ref: 'Pp. 209, 232: girls of five to nine rock the cradles and carry the small ones on their backs; Cobo Bk. 14 ch. 6: never carried in the arms' },
  cradle: { label: 'Cradle (quirau)', evidence: 'sourced', source: 'cobo1895', ref: 'Bk. 14 ch. 6: a boat-shaped bed of rods on four feet, the head pair a palmo high, two crossed hoops over the head and one over the feet, a mantle over them; set on its feet beside the mother at work' },
  pit: { label: 'A toddler in the play pit', evidence: 'sourced', source: 'garcilaso1609', ref: 'Bk. IV ch. 12: the crawling child put in a hole chest-deep, lined with old rags, toys set before it, instead of being carried' },
  repair: { label: 'Cord work and re-thatching', evidence: 'inferred', source: 'guamanPoma1615', ref: 'Ropes of ichu (Cobo Bk. 4); old men twist cord (p. 199); roofing is June work (p. 1156), so rare in May' },
  rest: { label: 'Resting at the house wall', evidence: 'inferred', source: 'cobo1895', ref: 'Bk. 14 ch. 5: sitting on the ground, knees drawn up, through whole days' },
  visit: { label: 'A neighbour come with her spinning', evidence: 'inferred', source: 'garcilaso1609', ref: 'Bk. IV ch. 13: women went visiting with their yarn, spinning and twisting as they talked' },
  elders: { label: 'An old person at the door', evidence: 'inferred', source: 'guamanPoma1615', ref: 'Pp. 199–201, 220–222: the old keep the door, mind the children, twist cord, keep the guinea pigs and ducks' },
  play: { label: 'Children at play', evidence: 'choice', source: 'guamanPoma1615', ref: 'P. 209: boys of five to nine play and serve at home' },
  water: { label: 'Water carried in from the channels', evidence: 'inferred', source: 'cobo1895', ref: 'Bk. 14 ch. 4: no water kept in the house, so fetched as needed; girls fetch water (Poma p. 232); jar and strap after the aryballos' },
  inspection: { label: 'Officials counting a household\'s stores', evidence: 'inferred', source: 'guamanPoma1615', ref: 'P. [247]: in May the stores and herds are inspected; p. 249: officials take account of each house\'s food, herbs, firewood, straw, guinea pigs and ducks; the count kept on a khipu' },
  sweep: { label: 'The door front swept this morning', evidence: 'inferred', source: 'guamanPoma1615', ref: 'Pp. 228, 232: girls clean the house each day. Broom of ichu' },
  fodder: { label: 'Fodder for the guinea pigs', evidence: 'inferred', source: 'cobo1895', ref: 'Bk. 4: maize leaves "maravilloso pasto"; guinea pigs kept indoors (Bk. 9 ch. 46); maize leaves plentiful in the harvest' },
  taclla: { label: 'Foot plough (taclla) by the door', evidence: 'sourced', source: 'cobo1895', ref: 'Cobo (1890–95 ed., vol. IV p. 190): a staff thick as the wrist, a little over two cubits, hooked handle, footrest, hardwood point' },
  midden: { label: 'Ash and sweepings at the wall foot', evidence: 'inferred', source: 'cane2011', ref: 'Excavated Mantaro compounds: refuse along patio walls and in corners, never in the middle; kept small (choice)' },
  // Households of rank and kanchas given over to one work (research/ollantaytambo/2026-12-09-rank-and-specialist-kanchas.md).
  lord: { label: 'The head of a household of rank at his meal, served', evidence: 'inferred', source: 'cobo1895', ref: 'Bk. 14 ch. 4: the duho only for lords; ch. 5: the meal at eight or nine. Protzen p. 118 (after Niles): the kanchas\' fitted stone and double-jambed gates mark a class of high status. Which kancha housed a lord is a choice (nearest the plaza)' },
  accounts: { label: 'Accountants (khipukamayuq) at work before the administrator', evidence: 'choice', source: 'protzen2014', ref: 'P. 118: administrators, accountants and specialists among the possible occupants of the kanchas; khipu and counting stones after Guaman Poma p. 337 and Acosta; storage jars after Morris 2013 p. 41. Not attested at Ollantaytambo' },
  weavers: { label: 'Women weaving and brewing for the estate', evidence: 'choice', source: 'morris2013', ref: 'Pp. 72–77: Huánuco Pampa unit VB5, a walled compound with one entrance, hundreds of spindle whorls and weaving tools and tonnes of large-jar sherds, read as aqllakuna making cloth and chicha. Not attested at Ollantaytambo' },
  painted: { label: 'Painted pottery (Cuzco-Inca polychrome)', evidence: 'inferred', source: 'metCollection', ref: 'Layouts measured off Met 1978.412.68 (fern panel), 1979.206.1094 (rhomb band), 1970.246.7 (zigzag), 66.30.6 (roundels); plates after Bingham type 11 with a banded interior (choice). More in households of rank: Morris 2013 pp. 40–42 finds little paint in ordinary houses; shares by tier are choices' },
  paintedband: { label: 'Black band painted across the walls and niches of the principal house', evidence: 'inferred', source: 'protzen2014', ref: 'Ch. 13: a black band across walls and niches at the Qorikancha and the Choqana fort; Cobo Bk. 14 ch. 3: chiefs\' houses painted, ordinary ones not. Only in the principal house of the highest-ranking kancha (choice)' },
  lodging: { label: 'Bedding and gear of people lodged in the great hall', evidence: 'choice', source: 'protzen2014', ref: 'Protzen pp. 119–120: the hall of block 15 probably not for public use; Morris (Huánuco Pampa) reads such halls as lodging for soldiers and corvée workers. In the harvest of 1520 most bays hold the gear of people on their labour turn, out at work at 09:00' },
  // Work outside the town on 20 May 1520 (crews: ../parts/temple.mjs, ../parts/pumatallis.mjs).
  masons: { label: 'Masons dressing stone with hammerstones', evidence: 'inferred', source: 'protzen2014', ref: 'Ch. 8 and 10: quartzite hammerstones, blocks dressed in place; the works most probably still in progress in 1520 (research works-1520); number and places a choice' },
  labourers: { label: 'Labourers carrying water and chips at the works', evidence: 'choice', source: 'protzen2014', ref: 'Mit\'a labour at the Temple works (ch. 1, 5); tasks and number a choice' },
  overseer: { label: 'Overseer of the works', evidence: 'choice', source: 'protzen2014', ref: 'The works governed for Pachacuti\'s descent group (ch. 15); a choice' },
  harvesters: { label: 'Reaping the maize', evidence: 'inferred', source: 'guamanPoma1615', ref: 'P. [1154], May: the reaper crouched in the standing maize; men and women reap together (Rowe 1946 p. 213). Number and places a choice' },
  huskers: { label: 'Husking the ears from the heap', evidence: 'inferred', source: 'guamanPoma1615', ref: 'P. [1153]: the ears plucked and heaped in the field (t\'ipiy, arkuy). Number and places a choice' },
  carriers: { label: 'Carrying the harvest down from the terraces', evidence: 'inferred', source: 'guamanPoma1615', ref: 'Pp. [246], [1154]: the harvest carried in back-cloths to the house and the store; llamas loaded at the foot of the flight' },
  empty: { label: 'Doorway shut: nobody at home', evidence: 'sourced', source: 'cobo1895', ref: 'Bk. 14 ch. 3: no fixed doors; the doorway closed with a cane hurdle and stones propped against it to show nobody is home' },
};
const KEYS = Object.keys(ENTRIES);

function rng(seed) {
  let s = (Math.floor(seed) * 2654435761) >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
const sub = (a, b) => ({ x: a.x - b.x, z: a.z - b.z });
const dot = (a, b) => a.x * b.x + a.z * b.z;
const unit = (v) => { const l = Math.hypot(v.x, v.z); return { x: v.x / l, z: v.z / l }; };

/**
 * A house anchor's frame: origin and unit axes for directions, and positions
 * through the anchor's own map. The block maps are bilinear and stretch a
 * building by up to a tenth in the trapezoidal blocks, so a rigid frame would
 * put things at its far end up to a metre off, into or through its walls.
 * `local` inverts the map by Newton's method from the origin.
 */
function houseFrame(h) {
  const o = h.map(0, 0);
  const c = h.map(h.L / 2, h.depth / 2), reach = Math.hypot(h.L, h.depth) * 0.6 + 2;
  const local = (p) => {
    let u = 0, v = 0;
    for (let k = 0; k < 3; k++) {
      const q = h.map(u, v), r = sub(p, q), a = sub(h.map(u + 1, v), q), b = sub(h.map(u, v + 1), q);
      const det = a.x * b.z - a.z * b.x;
      u += (r.x * b.z - r.z * b.x) / det;
      v += (a.x * r.z - a.z * r.x) / det;
    }
    return { u, v };
  };
  return { o, ex: unit(sub(h.map(1, 0), o)), ez: unit(sub(h.map(0, 1), o)), world: (x, z) => h.map(x, z), local, near: (p, m) => Math.hypot(p.x - c.x, p.z - c.z) < reach + m };
}

/** `ground`: the levelled town ground (./town.mjs), so objects stand on the platforms. */
/**
 * `crews`: people at work outside the town, placed by their parts:
 * { kind, pose, x, y, z, f, feature, hold?, load?, role? } (`hold` names a
 * hand-held tool: 'hammerstone', 'sickle'...).
 */
export function lifePart(anchors, ground = loadTerrain().ground, occluders = null, crews = []) {
  const F = loadFeatures();
  const houses = anchors.filter((a) => a.type === 'house').map((h) => ({ ...h, ...houseFrame(h) }));
  const courts = anchors.filter((a) => a.type === 'kancha');
  const geos = [];
  const spots = { loom: [], batan: [], potato: [], kitchen: [], pirua: [] };
  const counts = Object.fromEntries(KEYS.map((k) => [k, 0]));

  /**
   * Places an object's parts: at world (x, z) facing world direction `f`
   * (the object's +z), standing on the ground at its centre or, with
   * `drape`, with every vertex lifted by the ground under it.
   */
  function put(kind, parts, p, f, { drape = false, y = null, tilt = null, dy = 0 } = {}) {
    const ex = { x: f.z, z: -f.x };
    const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(ex.x, 0, ex.z), new THREE.Vector3(0, 1, 0), new THREE.Vector3(f.x, 0, f.z));
    if (tilt) m.multiply(new THREE.Matrix4().makeRotationX(tilt));
    const base = (y ?? Math.min(...[[0, 0], [0.2, 0], [-0.2, 0], [0, 0.2], [0, -0.2]].map(([a, b]) => ground.heightAt(p.x + a, p.z + b))) - 0.01) + dy;
    const id = KEYS.indexOf(kind) + 1;
    let reach = 0;
    for (const g of parts) {
      g.applyMatrix4(m);
      const pos = g.attributes.position.array;
      for (let i = 0; i < pos.length; i += 3) {
        pos[i] += p.x; pos[i + 2] += p.z;
        pos[i + 1] += drape ? ground.heightAt(pos[i], pos[i + 2]) + 0.012 : base;
        reach = Math.max(reach, Math.hypot(pos[i] - p.x, pos[i + 2] - p.z));
      }
      g.setAttribute('feature', new THREE.BufferAttribute(new Uint16Array(pos.length / 3).fill(id), 1));
      geos.push(g);
    }
    counts[kind]++;
    if (process.env.LIFE_WHERE?.split(',').includes(kind)) console.log(`life: ${kind} at ${p.x.toFixed(1)} ${p.z.toFixed(1)} facing ${f.x.toFixed(2)} ${f.z.toFixed(2)}`);
    taken.add(p, Math.min(reach, 3));
  }
  // Ground already taken, for placing people and animals clear of objects and each other.
  const taken = {
    cells: new Map(),
    add(p, r) { const k = `${Math.floor(p.x / 4)},${Math.floor(p.z / 4)}`; if (!this.cells.has(k)) this.cells.set(k, []); this.cells.get(k).push({ x: p.x, z: p.z, r }); },
    clear(p, r) {
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        for (const o of this.cells.get(`${Math.floor(p.x / 4) + i},${Math.floor(p.z / 4) + j}`) ?? []) if (Math.hypot(o.x - p.x, o.z - p.z) < o.r + r) return false;
      }
      return true;
    },
  };

  // --- Free ground in the courtyards ---------------------------------------
  const inHouse = (p, margin) => houses.some((h) => {
    if (!h.near(p, margin)) return false;
    const { u, v } = h.local(p);
    if (u > -margin && u < h.L + margin && v > -margin && v < h.depth + margin) return true;
    // Keep the ground before doorways clear.
    const doorways = [...h.front.map((d0) => [d0, h.depth, 1]), ...(h.frontBoth ? h.backDoors.map((d0) => [d0, 0, -1]) : [])];
    return doorways.some(([d0, face, s]) => Math.abs(u - (h.t + d0.at)) < d0.width / 2 + 0.6 && (v - face) * s > 0 && (v - face) * s < 1.8);
  });
  const edgeDistance = (ring, p) => Math.min(...ring.map((a, i) => {
    const b = ring[(i + 1) % ring.length], e = sub(b, a), l2 = dot(e, e);
    const t = Math.max(0, Math.min(1, dot(sub(p, a), e) / l2));
    return Math.hypot(p.x - a.x - e.x * t, p.z - a.z - e.z * t);
  }));
  const free = (court, p, margin = 0.3) => inRing(court.ring, p.x, p.z) && edgeDistance(court.ring, p) > margin
    && !inHouse(p, margin) && F.nearestWall(p.x, p.z) > 0.5 + margin
    && !(court.claimedOut && F.claimed('town', p.x, p.z));
  /** Whether a w × l rectangle at p, along unit a, is all free. */
  const freeRect = (court, p, a, w, l) => [[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1]].every(([i, j]) =>
    free(court, { x: p.x + (a.z * i * w) / 2 + (a.x * j * l) / 2, z: p.z - (a.x * i * w) / 2 + (a.z * j * l) / 2 }));

  // --- Rank and use of each court --------------------------------------------
  // Southern kanchas by tier, nearest the plaza first (HOUSEHOLDS.rank); two
  // of the official tier given over to one work (HOUSEHOLDS.special).
  for (const h of houses) {
    const d = h.front.find((e) => e.width <= 1.5) ?? (h.frontBoth ? h.backDoors[0] : null);
    if (!d) continue;
    const pr = h.world(h.t + d.at, h.depth + 1.2);
    h.court = courts.find((c) => inRing(c.ring, pr.x, pr.z)) ?? null;
  }
  {
    const pq = anchors.filter((a) => a.type === 'plaza').flatMap((a) => a.quads).flat();
    const pc = pq.length ? { x: pq.reduce((s, p) => s + p.x, 0) / pq.length, z: pq.reduce((s, p) => s + p.z, 0) / pq.length } : { x: 0, z: 0 };
    const centre = (c) => ({ x: c.ring.reduce((s, p) => s + p.x, 0) / c.ring.length, z: c.ring.reduce((s, p) => s + p.z, 0) / c.ring.length });
    const homesIn = (c) => houses.filter((h) => h.use === 'house' && h.court === c).length;
    const south = courts.filter((c) => c.zone !== 'north' && homesIn(c) > 0)
      .map((c) => ({ c, d: Math.hypot(centre(c).x - pc.x, centre(c).z - pc.z) })).sort((a, b) => a.d - b.d).map((e) => e.c);
    const [tl, to] = HS.rank.tiers;
    south.forEach((c, i) => { const u = (i + 0.5) / south.length; c.rank = u < tl ? 'lord' : u < tl + to ? 'official' : 'retainer'; });
    for (const c of courts) if (!c.rank) c.rank = c.zone === 'north' ? 'north' : 'retainer';
    if (south[0]) south[0].top = true; // the highest-ranking kancha: its principal house is painted
    // The accountants nearest the plaza and its stores; the weavers mid-town,
    // in a court with room for their looms (three houses or more).
    const officials = south.filter((c) => c.rank === 'official');
    const acc = officials.find((c) => homesIn(c) >= 2);
    if (acc && HS.special.accounting) acc.special = 'accounting';
    const roomy = officials.filter((c) => c !== acc && homesIn(c) >= 3);
    const wv = roomy[Math.floor(roomy.length / 2)];
    if (wv && HS.special.weaving) wv.special = 'weaving';
    const tally = {};
    for (const c of courts) { const k = c.special ?? c.rank; tally[k] = (tally[k] ?? 0) + 1; }
    console.log(`life: courts by rank and use: ${Object.entries(tally).map(([k, n]) => `${n} ${k}`).join(', ')}`);
  }

  // --- Courtyards ------------------------------------------------------------
  for (const court of courts) {
    const r = rng(court.seed * 7 + 3);
    const ring = court.ring;
    const xs = ring.map((p) => p.x), zs = ring.map((p) => p.z);
    // Grain bins at the court's corners.
    const bins = V.bin.perKancha[0] + Math.floor(r() * (V.bin.perKancha[1] - V.bin.perKancha[0] + 1));
    const centre = { x: xs.reduce((s, v) => s + v, 0) / xs.length, z: zs.reduce((s, v) => s + v, 0) / zs.length };
    let placed = 0;
    for (const c of [...ring].sort(() => r() - 0.5)) {
      if (placed >= bins) break;
      const toC = unit(sub(centre, c));
      for (const d of [0.9, 1.4, 2.0]) {
        const p = { x: c.x + toC.x * d, z: c.z + toC.z * d };
        if (free(court, p, 0.5)) { put('pirua', O.pirua(r), p, toC); spots.pirua.push({ p, f: toC }); placed++; break; }
      }
    }
  }

  // --- Houses ------------------------------------------------------------------
  for (const [hi, h] of houses.entries()) {
    const r = rng(hi * 31 + 17 + Math.round(h.o.x * 10) + Math.round(h.o.z * 100));
    const world = h.world;
    const dir = (dx, dz) => unit({ x: h.ex.x * dx + h.ez.x * dz, z: h.ex.z * dx + h.ez.z * dz });
    const x0 = h.t + 0.1, x1 = h.L - h.t - 0.1;
    if (x1 - x0 < 1.5) continue;

    // Outside: hurdles by the doors, stalks against the front.
    const faces = [{ doors: h.front, z: h.depth, s: 1 }, ...(h.frontBoth ? [{ doors: h.backDoors, z: 0, s: -1 }] : [])];
    for (const face of faces) {
      for (const d of face.doors) {
        if (d.width > 1.5) continue; // open hall fronts
        const dx = h.t + d.at;
        if (r() < V.house.hurdle) {
          const side = r() < 0.5 ? -1 : 1, x = dx + side * (d.width / 2 + 0.6);
          if (x > 0.6 && x < h.L - 0.6) put('hurdle', O.hurdle(r), world(x, face.z + face.s * 0.3), dir(0, -face.s), { tilt: 0.14 });
        }
      }
      if (r() < 0.35) {
        const busy = [...face.doors.map((d) => [h.t + d.at, d.width / 2 + 0.5]), ...h.rings.map((a) => [h.t + a, 0.5])];
        for (let i = 0; i < 6; i++) {
          const x = x0 + 0.4 + r() * (x1 - x0 - 0.8);
          if (busy.some(([c, w]) => Math.abs(x - c) < w)) continue;
          put('stalks', O.stalks(r), world(x, face.z + face.s * 0.42), dir(0, -face.s), { tilt: 0.2 });
          break;
        }
      }
    }
    // Goods in the wall niches (house floors are level: niches sit at level + sill).
    const rn = rng(hi * 53 + 11);
    h.empty = [];
    for (const n of h.niches ?? []) {
      if (rn() >= V.niche.fill) { h.empty.push(n); continue; }
      const p = world(n.x, n.z);
      put('niche', O.nicheGoods(rn, n.width), p, dir(n.open.x, n.open.z), { y: h.level + n.sill + 0.005 });
    }
    // Things hung on the pegs between the niches (none in the great halls).
    if (h.L <= 20) for (const pg of h.pegs ?? []) if (rn() < HS.stores.pegGoods) put('peggoods', T.pegGoods(rn), world(pg.x, pg.z), dir(pg.out.x, pg.out.z), { y: h.level + pg.y });
    if (h.use === 'hall') {
      // The great halls on the plaza: lodging for people on their labour turn,
      // away (rank research §5.1): bedding rolled or spread and bundles of
      // gear along the back wall, in a few bays.
      if (h.L > 20) {
        const zb = h.back + 0.6;
        for (let x = x0 + 1.5; x < x1 - 1.5; x += 2.2 + 1.5 * r()) {
          if (r() > HS.rank.hallLodged) continue;
          put('lodging', O.bedding(r), world(x, zb + 0.4), dir(0, 1));
          if (r() < 0.7) put('lodging', O.sack(r), world(x + 0.9, zb - 0.1), dir(0, 1));
          if (r() < 0.4) put('lodging', O.foldedCloth(r, 0.4, 0.3), world(x - 0.8, zb), dir(0, 1));
        }
        continue;
      }
      // Entrance halls: chicha jars and sacks along the back (choice).
      const zb = h.back + 0.5;
      for (let k = 0; k < 2; k++) if (r() < 0.6) put('pottery', O.urpu(V.urpu.large * (0.85 + 0.2 * r()), r), world(x0 + 0.6 + r() * (x1 - x0 - 1.2), zb), dir(0, 1), { tilt: 0.08 });
      for (let k = 0; k < 3; k++) if (r() < 0.6) put('sack', O.sack(r), world(x0 + 0.4 + r() * (x1 - x0 - 0.8), zb - 0.1), dir(0, 1));
      continue;
    }

    // Painted wares by the court's tier (HOUSEHOLDS.rank.painted).
    const [pl, po, pr] = HS.rank.painted;
    const paintShare = { lord: pl, official: po }[h.court?.rank] ?? pr;
    // Inside, per room: the stove beside the first door, the household's
    // pots by it, the bedding along the far wall, stores in the corners.
    const rooms = h.divider
      ? [{ z0: h.back, z1: h.depth / 2 - h.divider / 2, door: h.back, s: 1, doors: h.backDoors },
        { z0: h.depth / 2 + h.divider / 2, z1: h.depth - h.t, door: h.depth - h.t, s: -1, doors: h.front }]
      : [{ z0: h.back, z1: h.depth - h.t, door: h.depth - h.t, s: -1, doors: h.front }];
    for (const room of rooms) {
      if (room.z1 - room.z0 < 1.6) continue;
      let hearthX = null;
      const far = room.s < 0 ? room.z0 : room.z1; // the wall opposite the doors
      const inward = room.s; // from the door wall into the room, in z'
      const doors = [...room.doors].sort((a, b) => a.at - b.at);
      if (doors.length) {
        const [L, W] = V.hearth.size;
        const d = doors[0];
        const dx = h.t + d.at;
        const sides = [-1, 1].map((s) => dx + s * (d.width / 2 + 0.2 + L / 2)).filter((x) => x - L / 2 > x0 && x + L / 2 < x1);
        if (sides.length) {
          const hx = sides[Math.floor(r() * sides.length)];
          hearthX = hx;
          const hz = room.door + inward * (W / 2 + 0.06);
          const p = world(hx, hz), f = dir(0, inward);
          const st = O.hearth(r);
          put('hearth', st.parts, p, f);
          spots.kitchen.push({ hearth: p, f, room: [x0, x1, Math.min(room.z0, room.z1), Math.max(room.z0, room.z1)], world, level: h.level });
          const y = Math.min(...[[0, 0], [0.2, 0], [-0.2, 0], [0, 0.2], [0, -0.2]].map(([a, b]) => ground.heightAt(p.x + a, p.z + b))) - 0.01;
          // A pot set in a hole; Rowe: cooking pots usually had covers.
          const hole = st.holes[Math.floor(r() * st.holes.length)];
          const ph = Math.min(0.23, V.olla.height[0] + r() * (V.olla.height[1] - V.olla.height[0]));
          const ex = { x: f.z, z: -f.x };
          put('pottery', O.olla(ph, r, r() < 0.5), { x: p.x + ex.x * hole.x + f.x * hole.z, z: p.z + ex.z * hole.x + f.z * hole.z }, f, { y: y + st.H - 0.05 });
          // Fuel on the far side from the door, vessels before the stove.
          const side = Math.sign(hx - dx);
          put('hearth', O.fuel(r), world(hx + side * (L / 2 + 0.25), hz), f);
          if (r() < V.house.jar) put('pottery', O.urpu(V.urpu.medium[0] + r() * (V.urpu.medium[1] - V.urpu.medium[0]), r), world(hx + side * (L / 2 + 0.6), room.door + inward * 0.3), dir(0, inward), { tilt: 0.1 });
          const fz = hz + inward * (W / 2 + 0.35);
          put('pottery', O.olla(V.olla.height[0], r, false), world(hx - side * 0.15, fz), f);
          const plates = 1 + Math.floor(r() * 3);
          const fine = r() < paintShare;
          put(fine ? 'painted' : 'pottery', Array.from({ length: plates }, (_, i) => (fine ? O.paintedPlate(r) : O.plate(r)).map((g) => g.translate(0, i * 0.02, 0))).flat(), world(hx + side * 0.2, fz + inward * 0.1), dir(r() - 0.5, inward));
          if (r() < 0.6) for (const s of [-1, 1]) put('kero', O.kero(V.kero, r), world(hx + side * 0.45 + s * 0.09, fz), f);
        }
      }
      // The far corners: maize behind a low wall, or sacks, at the first; the
      // Mamasara bin, or sacks, at the other.
      const [cL, cD] = HS.stores.partitionSize;
      const corner = x1 - x0 > 4 && r() < HS.stores.partition;
      if (corner) put('apartadijo', T.maizeCorner(r), world(x0 - 0.08 + cL / 2, far), dir(0, -inward));
      const mamasara = room === rooms.at(-1);
      if (mamasara) put('mamasara', O.mamasara(r), world(x1 - 0.45, far - inward * 0.35), dir(0, -inward));
      const sacks = V.house.sacks[0] + Math.floor(r() * (V.house.sacks[1] - V.house.sacks[0] + 1));
      for (let k = 0, a = 0, b = 0; k < sacks; k++) {
        const left = corner ? false : mamasara ? true : k % 2 === 0;
        const x = left ? x0 + 0.3 + 0.35 * a++ : x1 - 0.3 - 0.35 * b++;
        put('sack', O.sack(r), world(x, far - inward * (mamasara && !left ? 0.85 : 0.3)), dir(0, -inward));
      }
      // Bedding along the far wall, clear of the corners.
      const b0 = x0 + 1.1 + (corner ? cL + 0.1 : 0), b1 = x1 - 1.1 - (mamasara ? 0.4 : 0);
      if (b1 >= b0) put('bedding', O.bedding(r), world(b0 + r() * (b1 - b0), far - inward * 0.55), dir(0, -inward));
      // The household's vessels in a row along the side wall away from the
      // stove, from the far corner towards the door wall: Cobo's "gran
      // cantidad de cántaros", a jar of clothes among them.
      const vessels = HS.stores.vessels[0] + Math.floor(r() * (HS.stores.vessels[1] - HS.stores.vessels[0] + 1));
      const sideX = hearthX == null ? (r() < 0.5 ? x0 : x1) : (hearthX - x0 > x1 - hearthX ? x0 : x1);
      const sx = sideX === x0 ? 1 : -1;
      let clothes = r() < HS.stores.clothes;
      const zEnd = room.door + inward * 0.6;
      let z = far - inward * (sideX === x0 && corner ? cD + 0.35 : 1.0);
      // Not a rank: gaps vary, some stand a step out from the wall, and a
      // small pot sometimes sits before a bigger one.
      for (let k = 0, placed = 0; k < 16 && placed < vessels && (zEnd - z) * inward < 0; k++, z -= inward * (0.28 + 0.3 * r())) {
        const p = world(sideX + sx * (0.26 + (r() < 0.25 ? 0.25 : 0.08) * r()), z);
        if (!taken.clear(p, 0.14)) continue;
        const v = T.storedVessel(r, clothes, paintShare);
        clothes = false;
        put(v.painted ? 'painted' : 'stores', v.parts, p, dir(sx * (r() - 0.5), inward), { tilt: v.tilt });
        placed++;
        if (r() < 0.2) {
          const q = world(sideX + sx * 0.75, z + inward * 0.1 * (r() - 0.5));
          const h = V.olla.height[0] * (0.9 + 0.3 * r());
          if (taken.clear(q, 0.1)) put('stores', O.olla(h, r, r() < 0.5, 7), q, dir(r() - 0.5, inward), { tilt: 0.04 });
        }
      }
    }
  }

  // The households and their tasks at 09:00 (../life/scenes.mjs), before the
  // decor and the animals, which take what room is left.
  const human = makeHuman(put, taken);
  const sun = occluders?.length ? sunlight(occluders) : null;
  const homes = householdScenes({ put, human, taken, houses, courts, ground, free, inHouse, edgeDistance, sun, spots, rng });
  const cards = {};
  for (const h of homes) cards[h.card] = (cards[h.card] ?? 0) + 1;
  console.log(`life: ${homes.length} households; ${Object.entries(cards).map(([k, n]) => `${n} ${k}`).join(', ')}`);

  // The principal house of the highest-ranking kancha: one black band across
  // its inner walls and niches (painted-wares research §2.2, option A).
  {
    const top = courts.find((c) => c.top);
    const principal = houses.filter((h) => h.use === 'house' && h.court === top && !h.divider).sort((a, b) => b.L * b.depth - a.L * a.depth)[0];
    if (principal) put('paintedband', paintedBand(principal), { x: 0, z: 0 }, { x: 0, z: 1 }, { y: 0 });
    if (principal && process.env.LIFE_WHERE) { const c = principal.world(principal.L / 2, principal.depth / 2), d = principal.world(principal.L / 2, principal.depth + 3); console.log(`life: principal house centre ${c.x.toFixed(1)} ${c.z.toFixed(1)} door side ${d.x.toFixed(1)} ${d.z.toFixed(1)} L ${principal.L.toFixed(1)} depth ${principal.depth.toFixed(1)} level ${principal.level.toFixed(2)}`); }
  }

  decorate({ put, taken, houses, courts, anchors, ground, free, spots, edgeDistance, inHouse, counts });

  populate({ put, taken, houses, courts, anchors, ground, free, freeRect, inHouse, spots, rng });

  if (crews.length) {
    const human = makeHuman(put, taken), rc = (() => { let s = 1520; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; })();
    const HOLDS = { hammerstone: T.holdHammerstone, stalks: T.holdStalks, cobs: T.holdCobs };
    for (const c of crews) {
      if (c.kind === 'llama') { put('llama', camelid({ rng: rc, load: c.load !== false, rest: !!c.rest }), { x: c.x, z: c.z }, c.f, { y: c.y }); taken.add({ x: c.x, z: c.z }, 0.7); continue; }
      human(rc, c.kind, c.pose, { x: c.x, z: c.z }, c.f, { feature: c.feature, y: c.y, role: c.role, load: c.load, hold: c.hold ? HOLDS[c.hold](rc) : undefined });
    }
  }

  if (!geos.length) return null;
  for (const g of geos) for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color', 'feature'].includes(k)) g.deleteAttribute(k);
  const geometry = mergeGeometries(geos);
  const albedo = new Float32Array(geometry.attributes.color.array);
  const ids = new Uint16Array(geometry.attributes.feature.array);
  geometry.deleteAttribute('color');
  geometry.deleteAttribute('feature');
  const keys = [null, ...KEYS.map((k) => ({ key: `life:${k}`, kind: 'life', ...ENTRIES[k] }))];
  console.log(`life: ${houses.length} houses, ${courts.length} courts; ${Object.entries(counts).map(([k, n]) => `${n} ${k}`).join(', ')}`);
  // Places for the reader (Q): each court and house by its court's rank or
  // use, the great halls, the plaza and the streets get their own article.
  const places = [];
  {
    const ARTICLES = { lord: 'lords-compounds', official: 'officials-compounds', retainer: 'officials-compounds', north: 'northern-compounds',
      accounting: 'accountants-compound', weaving: 'weavers-compound' };
    const TITLES = { lord: 'Compound of a lord', official: 'Compound of an official household', retainer: 'Compound of a retainer household',
      north: 'Northern compound', accounting: 'Compound of the khipu-keepers', weaving: 'Compound of the weavers and brewers' };
    const R = (pts) => pts.map((p) => ({ x: p.x, z: p.z }));
    courts.forEach((c, i) => {
      const k = c.special ?? c.rank;
      if (ARTICLES[k]) places.push({ key: `place:court-${i}`, label: TITLES[k], article: ARTICLES[k], evidence: 'choice', ring: R(c.ring) });
    });
    houses.forEach((h, i) => {
      const ring = R([h.world(0, 0), h.world(h.L, 0), h.world(h.L, h.depth), h.world(0, h.depth)]);
      if (h.L > 20) places.push({ key: `place:hall-${i}`, label: 'Great hall', article: 'great-halls', evidence: 'inferred', ring });
      else if (h.court) {
        const k = h.court.special ?? h.court.rank;
        if (ARTICLES[k]) places.push({ key: `place:house-${i}`, label: TITLES[k], article: ARTICLES[k], evidence: 'choice', ring });
      }
    });
    anchors.filter((a) => a.type === 'plaza').flatMap((a) => a.quads)
      .forEach((q, i) => places.push({ key: `place:plaza-${i}`, label: 'Plaza', article: 'main-plaza', evidence: 'inferred', ring: R(q) }));
    anchors.filter((a) => a.type === 'street').forEach((l, i) => {
      const t = unit(sub(l.b, l.a)), n = { x: t.z, z: -t.x };
      const at = (p, u) => ({ x: p.x + n.x * u, z: p.z + n.z * u });
      places.push({ key: `place:street-${i}`, label: l.name, article: 'streets-and-channels', evidence: 'inferred',
        ring: [at(l.a, -l.oL), at(l.b, -l.oL), at(l.b, l.oR), at(l.a, l.oR)] });
    });
  }

  return {
    name: 'life', label: 'Articles of daily life', article: ARTICLE, evidence: 'choice', sky: 1 / 3, places, soft: { radius: 0.05, cos: 0.5 }, minor: true,
    geometry, albedo, features: { keys, ids }, collide: false, footprint: 0.08, bias: 0.01, tile: 25, step: [0.002, 0.002, 0.002], // small tiles: the viewer culls them by distance
  };
}

/**
 * A black band painted round the inside of house `h`, across its niches,
 * built in world coordinates (place at the origin with y 0): strips on the
 * four inner faces at mid-niche height, broken at the doorways, and the same
 * band on the back of each niche it crosses. Faces are subdivided so that
 * the baked light varies along them.
 */
function paintedBand(h) {
  const B = HS.rank.band;
  const y0 = h.level + B.centre - B.width / 2, y1 = h.level + B.centre + B.width / 2;
  const x0 = h.t, x1 = h.L - h.t, z0 = h.back, z1 = h.depth - h.t, eps = 0.006;
  const out = [];
  const strip = (pa, pb) => { // pa, pb: [u, v] in the house frame
    const len = Math.hypot(pb[0] - pa[0], pb[1] - pa[1]);
    if (len < 0.05) return;
    const n = Math.max(1, Math.ceil(len / 0.4)), pos = [], idx = [];
    for (let i = 0; i <= n; i++) {
      const u = pa[0] + ((pb[0] - pa[0]) * i) / n, v = pa[1] + ((pb[1] - pa[1]) * i) / n;
      const w = h.world(u, v);
      pos.push(w.x, y0, w.z, w.x, y1, w.z);
      if (i) { const k = 2 * i; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    // Face the room: flip if the normal points away from the house's middle.
    const c = h.world(h.L / 2, h.depth / 2), m = h.world((pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2), nn = g.attributes.normal.array;
    if (nn[0] * (c.x - m.x) + nn[2] * (c.z - m.z) < 0) { g.setIndex(idx.map((_, i) => idx[i - (i % 3) + [0, 2, 1][i % 3]])); g.computeVertexNormals(); }
    out.push(O.paint(g, B.colour));
  };
  // Gaps for the doorways taller than the band's foot, along each face.
  const gaps = (doors) => doors.filter((d) => (d.height ?? 2) > B.centre - B.width).map((d) => [h.t + d.at - d.width / 2, h.t + d.at + d.width / 2]);
  const run = (a, b, holes, at) => {
    let s = a;
    for (const [g0, g1] of holes.sort((p, q) => p[0] - q[0])) { if (g1 <= s || g0 >= b) continue; if (g0 > s) at(s, g0); s = Math.max(s, g1); }
    if (s < b) at(s, b);
  };
  run(x0, x1, gaps(h.front), (a, b) => strip([a, z1 - eps], [b, z1 - eps]));
  run(x0, x1, h.frontBoth ? gaps(h.backDoors) : [], (a, b) => strip([b, z0 + eps], [a, z0 + eps]));
  strip([x0 + eps, z0], [x0 + eps, z1]);
  strip([x1 - eps, z1], [x1 - eps, z0]);
  // Across each niche at the band's height: on its back, 0.22 m behind the point on its floor.
  for (const n of h.niches ?? []) {
    if (n.sill + n.height < B.centre - B.width / 2 || n.sill > B.centre + B.width / 2) continue;
    const back = { x: n.x - n.open.x * 0.22, z: n.z - n.open.z * 0.22 }, along = { x: n.open.z, z: -n.open.x }, hw = (n.width * 0.9) / 2;
    strip([back.x - along.x * hw, back.z - along.z * hw], [back.x + along.x * hw, back.z + along.z * hw]);
  }
  return out;
}

/**
 * The decorative and ritual things (../life/decor.mjs), after the placing
 * the 2026-12-08 decor research proposes: emblems on court-facing house
 * doors only, never on street faces or at the kancha gates; the household
 * stone alone in a niche; one duho in the town; fuel in a court's corner;
 * cloth only between rings that face each other across a court without a
 * loom. Each kind draws from its own seeded stream, so adding one leaves the
 * others where they were.
 */
function decorate({ put, taken, houses, courts, anchors, ground, free, spots, edgeDistance, inHouse }) {
  const D = V.decor;
  const F = loadFeatures();
  const frame = (h) => ({
    world: h.world,
    dir: (dx, dz) => unit({ x: h.ex.x * dx + h.ez.x * dz, z: h.ex.z * dx + h.ez.z * dz }),
  });

  // Emblems of the trade at the house door, and household stones in the niches.
  for (const [hi, h] of houses.entries()) {
    const r = rng(hi * 71 + 29 + Math.round(h.o.x * 10));
    const { world, dir } = frame(h);
    const doors = h.front.filter((d) => d.width <= 1.5);
    if (h.use === 'house' && doors.length && r() < D.insignia) {
      const d = doors[0];
      const side = r() < 0.5 ? -1 : 1;
      const x = h.t + d.at + side * (d.width / 2 + 0.28);
      const y = D.insigniaHeight[0] + r() * (D.insigniaHeight[1] - D.insigniaHeight[0]);
      // The front leans in: the hook sits on the face at its height.
      const u = r();
      const kind = u < 0.35 ? 'jaw' : u < 0.7 ? 'cobs' : u < 0.85 ? 'feathers' : 'sling';
      if (x > 0.4 && x < h.L - 0.4) put('insignia', Dc.insignia(r, kind), world(x, h.depth - y * LEAN + 0.01), dir(0, 1), { y: h.level + y });
    }
    for (const n of h.empty ?? []) {
      if (r() < D.conopa) put('conopa', Dc.conopa(r), world(n.x, n.z), dir(n.open.x, n.open.z), { y: h.level + n.sill + 0.005 });
    }
  }

  // The maize cult on the court bins.
  {
    const r = rng(9091);
    for (const b of spots.pirua) if (r() < D.binCloth) put('maizecult', Dc.binCloth(r), b.p, b.f);
  }

  // The duho stands only before the houses of lords (../life/scenes.mjs).

  // Per court: dung cakes in a corner, a cantuta against a wall, cloth between facing rings.
  const rings = houses.flatMap((h) => {
    const { world, dir } = frame(h);
    const y = DIM.ring;
    return (h.rings ?? []).map((at) => ({ p: world(h.t + at, h.depth - y * LEAN), n: dir(0, 1), y: h.level + y }));
  });
  for (const court of courts) {
    const r = rng(court.seed * 19 + 7);
    const xs = court.ring.map((p) => p.x), zs = court.ring.map((p) => p.z);
    const centre = { x: xs.reduce((s, v) => s + v, 0) / xs.length, z: zs.reduce((s, v) => s + v, 0) / zs.length };
    const axis = unit(sub(court.ring[1], court.ring[0]));
    if (r() < D.dung) {
      done: for (const c of [...court.ring].sort(() => r() - 0.5)) {
        const toC = unit(sub(centre, c));
        for (const dd of [1.0, 1.4, 1.9]) {
          const p = { x: c.x + toC.x * dd, z: c.z + toC.z * dd };
          if (free(court, p, 0.7) && taken.clear(p, 0.6)) { put('dung', Dc.dungStack(r), p, axis); break done; }
        }
      }
    }
    if (r() < D.cantuta) {
      for (let i = 0; i < 60; i++) {
        const p = { x: Math.min(...xs) + r() * (Math.max(...xs) - Math.min(...xs)), z: Math.min(...zs) + r() * (Math.max(...zs) - Math.min(...zs)) };
        const e = inRing(court.ring, p.x, p.z) ? edgeDistance(court.ring, p) : 0;
        if (e < 1.0 || e > 1.5 || !free(court, p, 0.9) || !taken.clear(p, 1.1)) continue;
        put('cantuta', Dc.cantuta(r), p, axis);
        break;
      }
    }
    if (r() < D.clothLine && !spots.loom.some((l) => l.court === court)) {
      const mine = rings.filter((g) => inRing(court.ring, g.p.x + g.n.x * 0.6, g.p.z + g.n.z * 0.6));
      let best = null;
      for (const a of mine) for (const b of mine) {
        if (a === b || a.n.x * b.n.x + a.n.z * b.n.z > -0.95) continue;
        const L = Math.hypot(b.p.x - a.p.x, b.p.z - a.p.z);
        const t = unit(sub(b.p, a.p));
        if (L < 5 || L > 16 || t.x * a.n.x + t.z * a.n.z < 0.95) continue;
        if (!best || L < best.L) best = { a, b, L, t };
      }
      if (best) {
        const { a, b, L, t } = best;
        // put() places the object's +z along f; the line runs from ring a to ring b.
        put('clothline', Dc.clothLine(r, L, a.y, b.y, 0.25 + 0.15 * r()), a.p, t, { y: 0 });
        // The cloth hangs to head height: people keep clear of it.
        for (let k = 1; k < 8; k++) taken.add({ x: a.p.x + t.x * (L * k) / 8, z: a.p.z + t.z * (L * k) / 8 }, 0.6);
      }
    }
  }

  // Firewood set down against the street walls, on the side away from the channel.
  {
    const raw = loadTerrain().ground;
    const r = rng(777);
    for (const lane of anchors.filter((a) => a.type === 'street')) {
      const t = unit(sub(lane.b, lane.a));
      const L = Math.hypot(lane.b.x - lane.a.x, lane.b.z - lane.a.z);
      let n = Math.floor((L / 100) * D.firewood + r());
      while (n-- > 0) {
        const right = lane.side === 'L' ? true : lane.side === 'R' ? false : r() < 0.5;
        const u = right ? lane.oR - 0.3 : -(lane.oL - 0.3);
        const s = 2 + r() * (L - 4);
        const p = { x: lane.a.x + t.x * s + t.z * u, z: lane.a.z + t.z * s - t.x * u };
        if (!taken.clear(p, 0.5)) continue;
        const toWall = right ? { x: t.z, z: -t.x } : { x: -t.z, z: t.x };
        put('firewood', Dc.firewood(r), p, toWall, { y: raw.heightAt(p.x, p.z) - 0.02, tilt: 0.22 });
      }
    }
  }

  // Grass at the wall feet of the courts and their houses, in patches, and
  // always in the corners: walk each wall foot a hand's breadth out, turning
  // patches on and off, and keep tufts only inside a court and where nothing
  // else is (not before doorways, under objects).
  {
    const r = rng(4242);
    const feet = [];
    for (const court of courts) {
      const ring = court.ring;
      for (let i = 0; i < ring.length; i++) feet.push({ a: ring[i], b: ring[(i + 1) % ring.length] });
    }
    for (const h of houses) {
      const c = [[0, 0], [h.L, 0], [h.L, h.depth], [0, h.depth]].map(([u, v]) => h.world(u, v));
      for (let i = 0; i < 4; i++) feet.push({ a: c[i], b: c[(i + 1) % 4] });
    }
    const on = D.tufts / (1 - D.tufts); // patch : gap length
    for (const { a, b } of feet) {
      const L = Math.hypot(b.x - a.x, b.z - a.z);
      if (L < 0.5) continue;
      const t = unit(sub(b, a));
      for (const side of [1, -1]) {
        const n = { x: -t.z * side, z: t.x * side };
        let patch = r() < D.tufts, left = (patch ? 1.2 : 1.2 / on) * (0.3 + 1.4 * r());
        for (let s = 0.1; s < L - 0.1; s += 0.3 + 0.25 * r()) {
          if ((left -= 0.3) < 0) { patch = !patch; left = (patch ? 1.2 : 1.2 / on) * (0.3 + 1.4 * r()); }
          const corner = s < 0.6 || s > L - 0.6;
          if (!patch && !corner) continue;
          const o = 0.06 + 0.12 * r();
          const p = { x: a.x + t.x * s + n.x * o, z: a.z + t.z * s + n.z * o };
          const court = courts.find((k) => inRing(k.ring, p.x, p.z));
          if (!court || inHouse(p, 0.02) || !taken.clear(p, 0.15)) continue;
          put('tuft', Dc.tuft(r), p, { x: Math.cos(r() * 6.3), z: Math.sin(r() * 6.3) }, { y: ground.heightAt(p.x, p.z) - 0.01 });
        }
      }
    }
  }
}
