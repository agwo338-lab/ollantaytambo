// Lays out the villages of common people round Ollantaytambo and writes their
// plans (data/regions/urubamba/villages/*.json):
//
//     node tools/villages/layout.mjs [id …]
//
// No measured plan of any of them is published openly. What their excavators
// and surveyors report in words and numbers (how many houses, how large, how
// far apart, which way their doors look, what stands where) is kept, and the
// single houses are strewn by those rules from a fixed seed; Pumamarka's walls
// are those OpenStreetMap traces. Coordinates are metres of Ollantaytambo's
// frame (x east, z south). Sources: research/empire/2026-12-24-*.md.

import { writeFileSync } from 'node:fs';
import { walk } from '../bake/village/ground.mjs';
import { padOf, toward } from '../bake/village/houses.mjs';
import { corners, depthIn, toLine } from '../bake/village/plan.mjs';

const random = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const lerp = (a, b, t) => a + (b - a) * t, dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), round = (v) => Math.round(v * 100) / 100, bearing = (a, b) => ((Math.atan2(b[0] - a[0], -(b[1] - a[1])) * 180) / Math.PI + 360) % 360;
const OUT = 'data/regions/urubamba/villages';

/** Points strewn over an area no nearer to each other than `apart(p)`; `ok(p)` says where. */
function strew({ box: [x0, z0, x1, z1], apart, ok, count, rand }) {
  const out = [];
  for (let k = 0; k < 40000 && out.length < count; k++) { const p = [lerp(x0, x1, rand()), lerp(z0, z1, rand())]; if (ok(p) && out.every((q) => dist(p, q) > apart(p))) out.push(p); }
  return out;
}

/** A path bent round the yards, courts and buildings in its way, its ends kept. */
function bendRound(line, width, plan) {
  const blocks = [...plan.houses.map((h) => padOf(h)), ...plan.courts.filter((c) => !c.sloping).map((c) => c.outline), ...plan.buildings.map((b) => corners(b, 1))], free = width / 2 + 0.5;
  const deep = (p) => Math.max(...blocks.map((r) => depthIn(r, ...p))) + free;
  if (walk(line, 1).slice(1, -1).every((p) => deep(p) <= 0.1)) return line;
  let L = walk(line, 2.5);
  for (let k = 0; k < 160; k++) {
    if (k < 130) L = L.map((p, i) => (i && i < L.length - 1 ? [0, 1].map((c) => 0.5 * p[c] + 0.25 * (L[i - 1][c] + L[i + 1][c])) : p));
    L = L.map((p, i) => {
      const d = deep(p);
      if (!i || i === L.length - 1 || d <= 0) return p;
      const e = 0.05, g = [deep([p[0] + e, p[1]]) - deep([p[0] - e, p[1]]), deep([p[0], p[1] + e]) - deep([p[0], p[1] - e])], l = Math.hypot(...g) || 1;
      return [p[0] - (g[0] / l) * d, p[1] - (g[1] / l) * d];
    });
  }
  return L.map((p) => p.map(round));
}

function simapuqio() {
  const rand = random(1451);
  const road = [[-2098, 338], [-2060, 352], [-2024, 364], [-1960, 377], [-1890, 387], [-1835, 397], [-1795, 424], [-1772, 470], [-1752, 512], [-1722, 548], [-1690, 568], [-1645, 577], [-1590, 580], [-1540, 583], [-1490, 588], [-1452, 594], [-1414, 612]];
  const canal = [[-2060, 622], [-2044, 604], [-2010, 530], [-1975, 460], [-1945, 398], [-1933, 374]];
  // The way up through the houses, and one across them.
  const ways = [{ id: 'inca-road', width: 2.6, line: road, ref: 'The Inca road passes between the houses of Sector B (Hunter 2021 pp. 62, 65); its line is that of the path OpenStreetMap maps' },
    { id: 'up', width: 1.1, line: [[-1912, 383], [-1922, 412], [-1941, 440], [-1950, 470], [-1970, 502], [-1980, 532], [-2002, 560], [-2014, 590]] }, { id: 'across', width: 1, line: [[-2052, 470], [-2030, 482], [-2008, 484], [-1996, 503], [-1980, 508], [-1955, 520], [-1930, 548], [-1908, 552]] },
    { id: 'terraces', width: 1.6, line: [[-1330, 486], [-1312, 500], [-1290, 530]] }];
  const centre = [-1972, 505], houses = strew({
    box: [-2060, 400, -1870, 612], count: 58, rand,
    // Five to fifteen metres between houses, closer about the middle and the canal.
    apart: (p) => 9.6 + 5 * Math.min(1, dist(p, centre) / 110) + 3 * rand() * rand(),
    ok: (p) => { const u = (p[0] - centre[0]) * 0.55 + (p[1] - centre[1]) * 0.835, v = (p[0] - centre[0]) * 0.835 - (p[1] - centre[1]) * 0.55; return (u / 118) ** 2 + (v / 66) ** 2 < 1 && toLine(canal, ...p) > 4.4 && ways.every((w) => toLine(w.line, ...p) > 4.2); },
  }).map((at, i) => { const big = rand() < 0.12; return { id: `a${i + 1}`, at: at.map(round), r: round(big ? lerp(2.35, 2.75, rand()) : lerp(1.75, 2.05, rand())), door: Math.round(88 + 70 * (rand() - 0.5)), ...(rand() < 0.35 ? { back: round(lerp(0.62, 0.8, rand())) } : {}) }; });
  houses.push({ id: 'b-round', at: [-1462, 572], r: 4.7, door: 170 });
  const box8 = (c, r) => [22.5, 67.5, 112.5, 157.5, 202.5, 247.5, 292.5, 337.5].map((b) => { const t = toward(b); return [round(c[0] + t[0] * r), round(c[1] + t[1] * r)]; });
  const B = (id, c, l, w, turn, more) => ({ id, c, l, w, turn, height: 2.5, thick: 0.75, roof: 'gable', doors: [['front', 0.5]], ...more });
  const field = [[-1634, 555], [-1616, 547], [-1586, 466], [-1603, 445], [-1626, 437], [-1662, 400], [-1667, 372], [-1700, 370], [-1713, 369], [-1750, 408], [-1753, 418], [-1744, 439], [-1726, 484], [-1708, 491], [-1690, 484]];
  const slope = [[-1323, 430], [-1346, 467], [-1354, 503], [-1327, 542], [-1301, 563], [-1290, 594], [-1252, 638], [-1235, 664], [-1218, 689], [-1211, 715], [-1206, 738], [-1122, 738], [-1122, 430]];
  return {
    id: 'simapuqio', name: 'Simapuqio-Muyupata', article: 'villages-of-common-people', source: 'hunter2021', frame: 'ollantaytambo', at: [-1540, 580],
    ground: [{ x0: -2100, x1: -1410, z0: 330, z1: 660 }, { x0: -1380, x1: -1110, z0: 420, z1: 750 }],
    notes: {
      houses: 'Sector A: about sixty round and D-shaped houses of rough stone, 3 to 3.5 m across, on platforms cut into the slope, their doors mostly to the east, 5 to 15 m apart about the canal (Hunter 2021 pp. 108–111). The single houses are strewn by these rules; that they stood lived in in May 1520 is inferred',
      buildings: 'Sectors B and C: rectangular houses in groups round patios by the Inca road and on the terraces (Hunter 2021 pp. 62–65, 193–195); sizes and places to about 10 m, heights and roofs inferred',
      terraces: 'Bench terraces with walls of 1 to over 3 m (Hunter 2021 pp. 193–195), drawn here along the contours of the elevation model', canals: 'The last reach of the canal of Kachiqhata, 0.5 m wide between walls of large flat-faced stones, paved with thin slabs, falls straight through the houses to the reservoir (Hunter 2021 pp. 196–199); that it ran on this day is a choice',
      pools: 'About 220 m², 1.5 m deep, with double-faced walls a metre thick and outlets to two sides (Hunter 2021 p. 196)', fields: 'Maize suits these terraces; which stood cut, which lay fallow on 20 May is a choice',
    },
    houses,
    buildings: [B('b1', [-1557, 561], 15, 6, 95), B('b2', [-1538.5, 563], 17, 6, 95, { doors: [['front', 0.3], ['front', 0.72]] }), B('b8', [-1523, 573], 6, 5, 185), B('b10', [-1592, 563], 15, 5, 93, { doors: [['front', 0.2], ['front', 0.5], ['front', 0.8]] }),
      B('b5', [-1566, 593], 7, 5, 273), B('b6', [-1548, 596], 6.5, 5, 275), B('b7', [-1520, 599], 8, 5, 276), B('b11', [-1492, 603], 7, 5.5, 277),
      B('c1', [-1163, 596], 10, 5, 325, { doors: [['front', 0.25], ['front', 0.75]] }), B('c2', [-1151, 607], 6.5, 5, 235)].map((b) => ({ ...b, apron: 1.2 })),
    courts: [], walls: [],
    pools: [{ id: 'reservoir', outline: box8([-1927, 356], 8.6), depth: 1.5, wall: 1, free: 0.35 }],
    canals: [{ id: 'kachiqhata', line: canal }],
    ways, fields: [{ id: 'b', outline: field, riser: 3.2, states: ['stooked', 'stubble', 'stooked'] }, { id: 'c', outline: slope, riser: 2.2, states: ['stooked', 'stubble', 'fallow', 'stooked', 'stubble', 'stubble', 'fallow'] }],
  };
}

function markaqocha() {
  const rand = random(2207);
  const river = [[6024, -4166], [6030, -4157], [6038, -4135], [6057, -4080], [6078, -4062], [6090, -4026], [6085, -3996], [6102, -3981], [6115, -3969], [6116, -3947], [6150, -3905], [6175, -3907], [6202, -3876], [6226, -3819], [6257, -3815]];
  const up = [[6009, -4068], [6040, -4040], [6052, -3995], [6036, -3930], [6030, -3890], [6012, -3885], [5986, -3897], [5964, -3907], [5949, -3915]], along = [[6012, -3885], [6040, -3862], [6072, -3838], [6100, -3814], [6128, -3796]], east = [[6186, -4134], [6197, -4096], [6212, -4044], [6227, -4010], [6229, -3966], [6236, -3949], [6248, -3912]];
  const ridge = [[5912, -3982], [5958, -3990], [5992, -3932], [6010, -3902], [6062, -3858], [6110, -3824], [6150, -3802], [6142, -3776], [6096, -3778], [6048, -3812], [5996, -3848], [5958, -3874], [5916, -3906]];
  const hall = [6024, -3862], groups = strew({ box: [5905, -3995, 6155, -3770], count: 26, rand, apart: () => 19 + 3 * rand(), ok: (p) => depthIn(ridge, ...p) > 6.5 && toLine(up, ...p) > 9 && toLine(along, ...p) > 8 && dist(p, hall) > 19 && dist(p, [6096, -3806]) > 12 });
  const houses = [], courts = [];
  groups.forEach((c, i) => {
    // A patio, uneven round, with two to four houses at its edge that look into it.
    const n = 2 + Math.floor(3 * rand()), R = lerp(3.6, 4.8, rand()), t0 = 360 * rand();
    courts.push({ id: `patio${i + 1}`, outline: Array.from({ length: 9 }, (_, k) => { const t = toward(k * 40 + 8 * rand()), r = R * lerp(0.85, 1.12, rand()); return [round(c[0] + t[0] * r), round(c[1] + t[1] * r)]; }) });
    for (let k = 0; k < n; k++) {
      const b = t0 + (k * 330) / n + 14 * (rand() - 0.5), r = lerp(2.0, 2.9, rand()), t = toward(b), at = [c[0] + t[0] * (R + r + 0.5), c[1] + t[1] * (R + r + 0.5)];
      if (houses.some((h) => dist(h.at, at) < h.r + r + 1.1) || depthIn(ridge, ...at) < 1 || toLine(along, ...at) < r + 1.4 || toLine(up, ...at) < r + 1.4 || dist(at, hall) < 15) continue;
      houses.push({ id: `h${houses.length + 1}`, at: at.map(round), r: round(r), door: Math.round((b + 180 + 20 * (rand() - 0.5)) % 360), ...(rand() < 0.4 ? { back: round(lerp(0.65, 0.85, rand())) } : {}) });
    }
  });
  const B = (id, c, l, w, turn, more) => ({ id, c, l, w, turn, height: 2.8, thick: 0.95, roof: 'gable', doors: [['front', 0.5]], ...more });
  const wall = (id, line, closed) => ({ id, line, closed, height: 2.6, thick: 0.9 });
  const plaza = { c: [6181, -4024], l: 38, w: 30, turn: 165 }, second = { c: [6190, -3991], l: 26, w: 28, turn: 165 };
  // Walls round two plazas, with an opening to the west in each.
  const ring = (id, b) => { const [A, C, D, E] = corners(b), m = (p, q, t) => [round(lerp(p[0], q[0], t)), round(lerp(p[1], q[1], t))]; return [wall(id, [m(A, C, 0.55), C, D, E, A, m(A, C, 0.47)].map((p) => p.map(round)))]; };
  return {
    id: 'markaqocha', name: 'Markaqocha', article: 'villages-of-common-people', source: 'hunter2021', frame: 'urubamba', at: [6050, -3950],
    ground: [{ x0: 5895, x1: 6255, z0: -4140, z1: -3735 }],
    notes: {
      houses: 'Sector B, the old town on the ridge, about 300 by 70 m: mostly round and D-shaped houses of rough stone, 4 to 6 m across, set round patios; Killke and Inca pottery lie together on their floors, so they were lived in under the Inca (Hunter 2021 pp. 57–61, 92–96). The single groups are strewn by these rules',
      buildings: 'Three Inca buildings with thick walls and niches stand among the houses of the ridge, the largest about 6 by 16 m, and three gabled ones in a row on the west bank of the river (Hunter 2021 pp. 59–60, 92, 98–99; the row\'s outlines OpenStreetMap). Places on the ridge are a choice, heights and roofs inferred',
      walls: 'Large niched walls round plazas east of the river, with houses (Hunter 2021 pp. 59–60, 98–99): lodgings of officials or of the caravans, Hunter supposes; their size and line are read from the description', terraces: 'Terraces and field walls lie on both sides of the river (Hunter 2021 pp. 57–61); drawn here along the contours of the elevation model, but where the hillside is too steep for them',
      fields: 'About nine hectares near the town suit maize (Hunter 2021 p. 57); which lay cut or fallow on 20 May is a choice', tombs: 'Tombs stand on terraces about the town (Hunter 2021 p. 59); these on the edge of the ridge are a choice',
    },
    houses: [...houses, ...[[5937, -3994], [5945, -3997], [5952, -3999], [6146, -3812], [6153, -3806]].map((at, i) => ({ id: `t${i + 1}`, at, r: round(0.95 + 0.25 * rand()), door: 80 + 15 * i, high: 1.45, tomb: true }))],
    buildings: [B('ridge-hall', [6018, -3860], 16, 6, 132, { doors: [['front', 0.65], ['right', 0.5]], on: 'hall' }), B('ridge-room', [6030, -3872], 8, 6, 312, { on: 'hall' }), B('ridge-east', [6096, -3806], 9, 6, 125),
      ...[[6037.5, -4075.7], [6049, -4067.5], [6061, -4056]].map((c, i) => B(`river${i + 1}`, c, 10.8, 6.7, 314, { height: 3, windows: [['left', 0.5, 3.6, 0.5, 0.7], ['right', 0.5, 3.6, 0.5, 0.7]] })),
      B('plaza-a', [6192, -4021], 12, 6, 345, { on: 'plaza' }), B('plaza-b', [6201, -3989], 11, 5.5, 345, { on: 'second' })].map((b) => ({ ...b, apron: 1.4 })),
    courts: [{ id: 'hall', outline: corners({ c: [6024.5, -3866], l: 21, w: 23, turn: 132 }).map((p) => p.map(round)) }, { id: 'plaza', outline: corners(plaza).map((p) => p.map(round)) }, { id: 'second', outline: corners(second).map((p) => p.map(round)) }, ...courts],
    walls: [...ring('plaza', plaza), ...ring('second', second)], ways: [{ id: 'up', width: 1.4, line: up }, { id: 'along', width: 1.3, line: along }, { id: 'east', width: 2.2, line: east, ref: 'The way up the valley to Willoq' }],
    fields: [{ id: 'east', outline: [[6122, -3958], [6158, -3896], [6182, -3896], [6212, -3866], [6238, -3808], [6247, -3806], [6247, -3920], [6225, -3950], [6200, -3966], [6160, -3976]], riser: 1.5, states: ['stooked', 'stubble', 'fallow'] },
      { id: 'under-ridge', outline: [[6046, -3990], [6076, -3988], [6104, -3966], [6106, -3946], [6138, -3906], [6120, -3862], [6070, -3868], [6042, -3892], [6046, -3930], [6060, -3990]], riser: 2.1, states: ['fallow', 'stubble', 'fallow', 'fallow'], keepOut: [] }],
    river,
  };
}

function pumamarka() {
  /** The rectangle through four traced corners, its front at the side nearest `door`. */
  const fit = (id, pts, door, more = {}) => {
    const c = [0, 1].map((k) => pts.reduce((s, p) => s + p[k] / 4, 0)), side = (i) => [pts[i], pts[(i + 1) % 4]], mid = ([a, b]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], len = ([a, b]) => dist(a, b);
    const f = [0, 1, 2, 3].sort((i, j) => dist(mid(side(i)), door) - dist(mid(side(j)), door))[0], l = (len(side(f)) + len(side((f + 2) % 4))) / 2, w = (len(side((f + 1) % 4)) + len(side((f + 3) % 4))) / 2, m = mid(side(f));
    const out = bearing(c, m), turn = (out + 270) % 360, e = toward(turn), k = Math.min(0.72, Math.max(0.28, 0.5 + ((door[0] - c[0]) * e[0] + (door[1] - c[1]) * e[1]) / l));
    return { id, c: c.map(round), l: round(l), w: round(w), turn: round(turn), height: 3, thick: 0.75, roof: 'hip', pitch: 48, niches: true, doors: [['front', round(k)]], evidence: 'inferred', apron: 0.8, door: [0.95, 1.7], ...more };
  };
  const tall = { height: 4.8, windows: [['back', 0.33, 3.2, 0.45, 0.6], ['back', 0.67, 3.2, 0.45, 0.6]] }, store = (id, pts, door) => fit(id, pts, door, { height: 3.6, niches: false, thick: 0.7, doors: [['front', 0.5]], door: [0.8, 1.3], apron: 0.9, windows: [['back', 0.22, 0.12, 0.28, 0.3], ['back', 0.5, 0.12, 0.28, 0.3], ['back', 0.78, 0.12, 0.28, 0.3]],
    ref: 'One of four long buildings in a row outside the wall (outline: OpenStreetMap), read as storehouses: photographs show small openings at the foot of the lower side and no door in it; the door above is supposed' });
  const west = [[3723, -2976.5], [3720.6, -2978], [3698.1, -2974], [3659.2, -3024.7], [3679.3, -3048], [3665.8, -3056.8], [3673.4, -3066.1], [3666.9, -3074.2], [3673.9, -3083.2], [3666.5, -3090.9], [3675.8, -3098.9], [3667.4, -3107.3], [3675.3, -3116.5], [3666.5, -3126.7], [3673.7, -3134.4], [3663.7, -3145], [3670.9, -3153.6], [3659.7, -3163.1], [3665.8, -3181.1],
    [3671.5, -3180.9], [3677.9, -3178.3], [3687.4, -3173.5], [3692.5, -3171.4], [3696.9, -3174.2], [3703.5, -3166.3], [3708.6, -3168.4], [3711.6, -3163.1], [3717, -3165.8], [3727.2, -3116.5], [3729.3, -3103.1], [3731.5, -3088.8], [3737.2, -3089.5], [3738.4, -3075.6], [3743.7, -3076.3], [3743.3, -3064.7], [3747.9, -3065.2], [3753.3, -3050.6], [3753.1, -3035.5], [3755.7, -3027.2], [3757.7, -3020.5], [3760.6, -3018.4]];
  const W = (id, line) => ({ id, line, height: 2.2, thick: 0.9, source: 'osm', evidence: 'inferred' });
  return {
    id: 'pumamarka', name: 'Pumamarka', article: 'villages-of-common-people', source: 'osm', frame: 'ollantaytambo', at: [3735, -3000], plaster: true,
    ground: [{ x0: 3510, x1: 3870, z0: -3240, z1: -2850 }],
    notes: {
      buildings: 'Outline: OpenStreetMap. Buildings of nearly square plan, of rough stone under orange mud plaster, some of two storeys (photographs); Niles read them as the houses of the local lords before the Inca. Which were the tall ones, and the hipped roofs over their level walls, are a choice',
      walls: 'Line: OpenStreetMap, with the zigzag of the western side. One to two metres stand today; its height is inferred',
      terraces: 'Broad flights of terraces lie below the walls (photographs), some older than the Inca (Kendall); drawn here along the contours of the elevation model', fields: 'What grew here in May 1520 is a choice',
    },
    houses: [], courts: [{ id: 'town', sloping: true, outline: [[3700, -2972], [3723, -2976], [3740, -2953], [3752, -2957], [3767, -2974], [3764, -3014], [3752, -3036], [3744, -3066], [3730, -3084], [3722, -3080], [3722, -3040], [3712, -3018], [3690, -3000]] }],
    buildings: [
      fit('a', [[3747.6, -2956.9], [3744.4, -2950.1], [3737.8, -2953.2], [3740.8, -2960.3]], [3744.2, -2958.6], tall), fit('b', [[3732.8, -2964.5], [3727.5, -2960.5], [3722.7, -2965.4], [3728, -2969.1]], [3730.4, -2966.9]),
      fit('c', [[3720.6, -2978], [3728, -2982.2], [3731.5, -2977.3], [3724.1, -2973.8]], [3728.4, -2975.7]), fit('d', [[3729.4, -2986.6], [3734.5, -2979.2], [3746.4, -2985.1], [3741.6, -2992.7]], [3735.5, -2990]),
      fit('e', [[3768.4, -2981.8], [3765.1, -2988.4], [3758.5, -2985.2], [3761.7, -2978.9]], [3764.5, -2980]), fit('f', [[3749.1, -2989], [3745.4, -2995.3], [3753.6, -2998.5], [3757, -2991.8]], [3752.6, -2990.2], tall),
      fit('g', [[3758.7, -2993.6], [3756.5, -2999.6], [3764.4, -3001.3], [3765.6, -2996.5]], [3761.6, -2994.8]), fit('h', [[3744.7, -3008.8], [3751.6, -3009.7], [3753.6, -3003.8], [3746.2, -3002.3]], [3745.4, -3005.5], tall),
      fit('i', [[3736.6, -3014.1], [3738, -3007.9], [3745, -3009.9], [3743.6, -3015.9]], [3740.8, -3015.3]), fit('j', [[3733.2, -3020.8], [3731.1, -3026.7], [3737.4, -3028.9], [3740.4, -3023]], [3737.2, -3022], tall),
      fit('k', [[3745.4, -3026.2], [3752.1, -3028.2], [3749.8, -3034.1], [3743.5, -3032.4]], [3744.5, -3029.3]), fit('m', [[3784.1, -2908.3], [3788.9, -2909.4], [3786, -2917.4], [3781.4, -2916.1]], [3782.6, -2911.3]),
      fit('n', [[3751.4, -2921.2], [3760.1, -2924.8], [3757.2, -2930.2], [3749.5, -2925.8]], [3755.7, -2923]), fit('o', [[3728.9, -3082.3], [3724.1, -3079.7], [3726.7, -3075.3], [3731.8, -3077.2]], [3726.5, -3081]),
      store('q1', [[3791.2, -3145.4], [3797.2, -3135.3], [3801.4, -3137.8], [3795.4, -3147.9]], [3799, -3143]), store('q2', [[3800.8, -3128.3], [3804.4, -3130.6], [3810.5, -3121.2], [3806.9, -3118.9]], [3808, -3126]),
      store('q3', [[3807.6, -3116.6], [3811.6, -3119.4], [3816.5, -3112.3], [3812.6, -3109.5]], [3814.5, -3116]), store('q4', [[3830, -3076.8], [3833.7, -3078.3], [3829.9, -3087.3], [3826.2, -3085.8]], [3832, -3083])],
    // (The south-eastern wall's last 2.5 m are left out for the way in, beside the building in the gap.)
    walls: [W('round', west), W('east', [[3764.1, -3016], [3766.7, -3001.9], [3767.1, -2995.6], [3765.4, -2989.2]]), W('south-east', [[3768, -2981.2], [3768.6, -2978.5], [3766, -2976.8], [3768.1, -2974.6], [3750.7, -2954.3]]), W('south', [[3737.6, -2953.6], [3727.9, -2960.2]]), W('south-west', [[3727.4, -2969.6], [3724.4, -2973.4]]),
      { ...W('field', [[3715.7, -3012.2], [3680.6, -3046.8]]), height: 1.6 }],
    ways: [{ id: 'gate', width: 1.6, line: [[3780, -2852], [3764, -2856], [3759, -2893], [3757, -2906], [3743, -2927], [3743, -2940], [3748.4, -2947], [3748.6, -2958], [3752, -2972], [3752, -2981], [3743, -2997], [3730, -3003], [3724, -3032], [3728, -3067], [3714, -3094], [3699, -3122]] },
      { id: 'stores', width: 1.2, line: [[3757, -2906], [3782, -2921.5], [3793, -2953], [3806, -3016], [3829, -3050], [3837, -3078], [3822, -3108], [3814, -3125], [3804, -3142]] }, { id: 'sendero', width: 1.4, line: [[3743, -2927], [3716, -2920], [3685, -2940], [3668, -2954], [3647, -2958], [3633, -2964], [3620, -2952], [3606, -2930], [3594, -2924], [3578, -2901], [3570, -2878], [3548, -2861]], ref: 'The path to Ollantaytambo, by OpenStreetMap' }],
    fields: [{ id: 'west', outline: [[3645, -3168], [3618, -3172], [3556, -3040], [3524, -2960], [3522, -2862], [3560, -2862], [3640, -2874], [3700, -2884], [3738, -2893], [3724, -2920], [3690, -2962], [3650, -3012]], riser: 1.7, states: ['stubble', 'fallow', 'stooked', 'fallow'], ways: 2 }],
  };
}

const PLANS = { simapuqio, markaqocha, pumamarka };
for (const id of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(PLANS)) {
  const { river, ...p } = PLANS[id]();
  if (river) for (const f of p.fields) f.keepOut = [...river.map((q, i) => [q, river[i + 1]]).filter(([, b]) => b).map(([a, b]) => corners({ c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], l: dist(a, b) + 14, w: 16, turn: bearing(a, b) }).map((c) => c.map(round)))];
  if (!p.walls.length || id === 'markaqocha') p.ways = p.ways.map((w) => ({ ...w, line: bendRound(w.line, w.width, p) }));
  // One item a line.
  const text = `{\n${Object.entries(p).map(([k, v]) => ` ${JSON.stringify(k)}: ${Array.isArray(v) && v.length && typeof v[0] === 'object' ? `[\n${v.map((q) => `  ${JSON.stringify(q)}`).join(',\n')}\n ]` : JSON.stringify(v)}`).join(',\n')}\n}\n`;
  writeFileSync(`${OUT}/${id}.json`, text);
  console.log(`${id}: ${p.houses.length} houses, ${p.buildings.length} buildings, ${p.courts.length} courts`);
}
