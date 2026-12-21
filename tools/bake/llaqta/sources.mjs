// The source plan of the llaqta (baked/<site>/llaqta-sources.svg): every
// built wall coloured by what placed its line, every face of the plan and
// every node of the hillside by what set its level, from the provenance the
// build carries (./build.mjs). It reads the build and changes nothing.
//
// Walls (each span segment, by the network edge it stands on):
// - a traced terrace line: OpenStreetMap's or the scan's (llaqta-cast; a line
//   read on the scan where a posed photograph shows it, cast-photo-N, is its
//   own class, as is a stair drawn from one), or a
//   design tie-break where the line won a merge decided by plan.oblique,
//   plan.tread ('riser') or plan.flight ('flight', 'straight') over the
//   other line drawn for the same wall (./network.mjs records the rule);
// - a line fitted to a step in the scan (`split`, ./faces.mjs fitSteps);
// - an outline (a building platform's, a plaza's);
// - a closure the network drew (corner, run-on, return, tread back);
// - an untraced edge walled by the hillside and rock rules (cut, return,
//   rock walls).
// - drawn dashed, not built: the stretches of OpenStreetMap lines that lie
//   on a tread between two of the scan's risers and yield to them
//   (plan.between), each titled with its line and the riser it yields to.
// Ground:
// - a levelled face by the data its level was solved from (./faces.mjs,
//   solveLevels: levelFrom, riserHeld, tied): the scan over the face or
//   across its walls, a plaza's or floor's measured level; the design rules
//   (least risers, a tread shared behind one wall, a platform set into the
//   slope); else only the hillside prior, which in the scan's holes is the
//   elevation model;
// - the hillside per node (1 m): rock, a bank's reach, the scan's ground
//   (within a metre of ground it sees), else the elevation model under its
//   holes; a class the edits file sets (a surface edit) is the edit's.

import { SOURCES } from '../../../src/shared/sources.js';
import { inRing } from '../features.mjs';
import { slicePts } from './network.mjs';
import { closestOnSeg, SegGrid } from './planar.mjs';
import { HILL } from './hillside.mjs';

// Okabe–Ito's colour-blind-safe set; area tints are the same hues mixed with
// white. The scan is blue and OpenStreetMap green, as measured and sourced
// are in the evidence overlay (src/render/evidence.js); rules are orange.
const OI = { orange: '#E69F00', sky: '#56B4E9', green: '#009E73', yellow: '#F0E442', blue: '#0072B2', vermillion: '#D55E00', purple: '#CC79A7', black: '#000000' };
const tint = (hex, t) => `#${[1, 3, 5].map((i) => Math.round(255 - (255 - parseInt(hex.slice(i, i + 2), 16)) * t).toString(16).padStart(2, '0')).join('')}`;

export const WALL_SOURCES = {
  osm: { label: 'OpenStreetMap trace', colour: OI.green },
  scan: { label: 'Edge traced in the laser scan', colour: OI.blue },
  fitted: { label: 'Line fitted to a step in the scan', colour: OI.sky },
  photo: { label: 'Read on the scan where a posed photograph shows it', colour: OI.yellow },
  design: { label: 'Inca design tie-break (oblique, tread, flight)', colour: OI.vermillion },
  closure: { label: 'Closure: corner, run-on, return, tread back', colour: OI.orange },
  hill: { label: 'Hillside and rock rules: cut, return, rock wall', colour: OI.purple },
  outline: { label: 'Outline of a building platform or plaza', colour: '#3a3a3a' },
};
export const GROUND_SOURCES = {
  scan: { label: 'Level measured by the scan', colour: tint(OI.blue, 0.42) },
  scanHill: { label: 'Hillside on the scan’s ground', colour: tint(OI.blue, 0.16) },
  design: { label: 'Level set by Inca design rules', colour: tint(OI.orange, 0.5) },
  edit: { label: 'Level or surface set by the edits file (a photograph)', colour: tint(OI.yellow, 0.7) },
  dem: { label: 'Elevation model under the scan’s holes', colour: 'url(#src-dem)', swatch: 'url(#src-dem-legend)' },
  bank: { label: 'Bank from a face’s open edge (hillside rule)', colour: tint(OI.purple, 0.3) },
  rock: { label: 'Granite outcrop (rock rule)', colour: tint(OI.purple, 0.75) },
  beyond: { label: 'Beyond the plan: elevation model on the scan', colour: '#f6f5f1' },
};
const STAIR = '#9a6534';
const DESIGN_RULES = (rule) => rule === 'riser' || rule === 'flight' || rule === 'straight' || rule?.startsWith('oblique/');

/** What set a levelled face's level (null for the hillside, which is per node). */
export function faceSource(f) {
  if (!f.level) return f.rock ? 'rock' : null;
  switch (f.levelFrom) {
    case 'scan': case 'plaza': case 'pad-measured': case 'profile': case 'rock-surface': return 'scan';
    case 'edit': return 'edit';
    case 'pad-fitted': return 'design';
    default: return f.riserHeld || f.tied ? 'design' : 'dem';
  }
}

/**
 * @param o.merged the lines of every network the build drew (./network.mjs: each with the stretches it yielded, `cut`, and the rule that decided)
 * @param o.faces; o.chains (with spanPts, spanS); o.wallAt (chain, s) → its wall edge there
 * @param o.grid { nx, nz, X, Z, S, used(k), own (owner per node), hill(k), cls, bankW, seen (distance to ground the scan sees, m) }
 * @param o.reach how far a merge reaches (m): the kept line lies within it of the yielded stretch
 * @param o.labels [{ name, x, z }]
 * @returns {{ svg, walls: { [cat]: m }, ground: { [cat]: m² }, text }}
 */
export function sourcePlan({ area, faces, chains, wallAt, stairs, claims = [], merged, grid, reach, labels = [] }) {
  // Stretches yielded in merges a design rule decided, by the kept line's key.
  const tie = new SegGrid(4);
  for (const l of merged) for (const r of l.cut ?? []) {
    if (!DESIGN_RULES(r.rule)) continue;
    const pts = slicePts(l.pts, r.s0, r.s1);
    for (let k = 1; k < pts.length; k++) tie.add({ key: r.by.key, a: pts[k - 1], b: pts[k] }, pts[k - 1], pts[k]);
  }
  // Stretches of OpenStreetMap lines that lie on a tread between two of the
  // scan's risers and yielded to them (./network.mjs, plan.between): drawn
  // dashed, each titled with its line and the risers it yielded to.
  // (Each network the build drew yields them again: per line, the one where it yields most.)
  const most = new Map();
  for (const l of merged) {
    const m = (l.cut ?? []).filter((r) => r.rule === 'between').reduce((a, r) => a + r.s1 - r.s0, 0);
    if (m > 0 && !(most.get(l.key)?.m >= m)) most.set(l.key, { l, m });
  }
  const between = new Map();
  for (const { l } of most.values()) for (const r of l.cut) if (r.rule === 'between') between.set(`${l.key}|${r.s0}`, { key: l.key, by: r.by.key, pts: slicePts(l.pts, r.s0, r.s1), length: r.s1 - r.s0 });
  const tieBroken = (key, p) => { for (const s of tie.near(p, reach)) if (s.key === key && closestOnSeg(p, s.a, s.b).d <= reach) return true; return false; };
  const wallSource = (w, p) => {
    const t = w.tag;
    if (t) {
      if (t.cls === 'plan') return 'scan';
      if (t.cls === 'pad' || t.cls === 'plaza') return 'outline';
      if (tieBroken(t.key, p)) return 'design';
      if (t.cls === 'split') return 'fitted';
      if (String(t.key).includes('cast-photo-')) return 'photo';
      return t.src === 'cast' ? 'scan' : 'osm';
    }
    return w.kind === 'cut' || w.kind === 'rock' || w.kind === 'return' ? 'hill' : 'closure';
  };
  // Walls: runs of one source along each span.
  const wallRuns = [], wallLen = Object.fromEntries(Object.keys(WALL_SOURCES).map((k) => [k, 0]));
  for (const c of chains) (c.spanPts ?? []).forEach((pts, n) => {
    const ss = c.spanS[n];
    let run = null;
    for (let k = 1; k < pts.length; k++) {
      const a = pts[k - 1], b = pts[k], mid = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
      const cat = wallSource(wallAt(c, (ss[k - 1] + ss[k]) / 2), mid);
      wallLen[cat] += Math.hypot(b.x - a.x, b.z - a.z);
      if (run && run.cat === cat) run.pts.push(b);
      else { run = { cat, pts: [a, b] }; wallRuns.push(run); }
    }
  });
  // Ground: per node of the 0.5 m grid inside the outline; the hillside drawn at 1 m.
  const { nx, nz, X, Z, S, used, own, hill, cls, bankW, seen, forced } = grid;
  const nodeSource = (k) => (forced?.[k] ? 'edit' : cls[k] === HILL.ROCK ? 'rock' : bankW[k] > 0.5 ? 'bank' : seen[k] <= 1 ? 'scanHill' : 'dem');
  const fcat = faces.map(faceSource);
  const ground = Object.fromEntries([...Object.keys(GROUND_SOURCES), 'stair'].map((k) => [k, 0]));
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i;
    if (!inRing(area, X(i), Z(j))) continue;
    const o = own[k];
    const cat = o >= 0 ? fcat[o] : o <= -2 ? 'stair' : used(k) && hill(k) ? nodeSource(k) : 'beyond';
    ground[cat ?? 'beyond'] += S * S;
  }

  // --- Drawing ---------------------------------------------------------------
  // The view: the levelled faces and the stairs, 12 m round.
  const boxes = [...faces.filter((f) => f.level).map((f) => f.box), ...stairs.map((s) => s.box)];
  const x0 = Math.floor(Math.min(...boxes.map((b) => b.x0)) - 12), x1 = Math.ceil(Math.max(...boxes.map((b) => b.x1)) + 12);
  const z0 = Math.floor(Math.min(...boxes.map((b) => b.z0)) - 12), z1 = Math.ceil(Math.max(...boxes.map((b) => b.z1)) + 12);
  // (Legend and credits below the plan, so the figure keeps a column's width.)
  const K = 2.3, M = 24, TOP = 64;
  const PW = (x1 - x0) * K, PH = (z1 - z0) * K, W = Math.round(M + PW + M);
  const px = (x) => (M + (x - x0) * K).toFixed(1), py = (z) => (TOP + (z - z0) * K).toFixed(1);
  const f1 = (v) => (Math.round(v * 10) / 10).toString();
  const ring = (r) => `M${r.map((p) => `${f1(p.x)} ${f1(p.z)}`).join('L')}Z`;
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const out = [''];
  out.push('<defs>',
    '<pattern id="src-dem" patternUnits="userSpaceOnUse" width="2.4" height="2.4" patternTransform="rotate(45)"><rect width="2.4" height="2.4" fill="#ecebe7"/><rect width="0.5" height="2.4" fill="#a8a49c"/></pattern>',
    '<pattern id="src-dem-legend" patternUnits="userSpaceOnUse" width="5.3" height="5.3" patternTransform="rotate(45)"><rect width="5.3" height="5.3" fill="#ecebe7"/><rect width="1.1" height="5.3" fill="#a8a49c"/></pattern>',
    `<clipPath id="src-plan"><rect x="${x0}" y="${z0}" width="${x1 - x0}" height="${z1 - z0}"/></clipPath>`,
    '</defs>',
    `<rect width="100%" height="100%" fill="#ffffff"/>`,
    `<text x="${M}" y="30" font-size="21" fill="#111">Machu Picchu: what each part of the reconstructed plan comes from</text>`,
    `<text x="${M}" y="51" font-size="13" fill="#444">Walls coloured by what placed their line, ground by what set its level; drawn from the model\u2019s own build data.</text>`,
    `<g transform="translate(${M - x0 * K} ${TOP - z0 * K}) scale(${K})" clip-path="url(#src-plan)">`,
    `<rect x="${x0}" y="${z0}" width="${x1 - x0}" height="${z1 - z0}" fill="#f6f5f1"/>`);
  // The hillside: 1 m cells (every other node), runs per row, one path per source.
  const R = Math.max(1, Math.round(1 / S)), paths = {};
  for (let j = 0; j < nz; j += R) {
    let run = null;
    const flush = () => { if (run) (paths[run.cat] ??= []).push(`M${f1(run.x)} ${f1(Z(j) - S * R / 2)}h${f1(run.w)}v${f1(S * R)}h${f1(-run.w)}z`); run = null; };
    for (let i = 0; i < nx; i += R) {
      const k = j * nx + i, x = X(i);
      if (x < x0 - 1 || x > x1 + 1 || Z(j) < z0 - 1 || Z(j) > z1 + 1 || !used(k) || !hill(k)) { flush(); continue; }
      const cat = nodeSource(k);
      if (run && run.cat === cat) run.w += S * R;
      else { flush(); run = { cat, x: x - S * R / 2, w: S * R }; }
    }
    flush();
  }
  for (const [cat, d] of Object.entries(paths)) out.push(`<path d="${d.join('')}" fill="${GROUND_SOURCES[cat].colour}"/>`);
  // Levelled faces.
  for (const f of faces) {
    const cat = fcat[f.id];
    if (!f.level || !cat) continue;
    out.push(`<path d="${f.rings.map(ring).join('')}" fill="${GROUND_SOURCES[cat].colour}" fill-rule="evenodd" stroke="#ffffff" stroke-width="0.12" stroke-opacity="0.8"/>`);
  }
  out.push(`<path d="${ring(area)}" fill="none" stroke="#555" stroke-width="0.5" stroke-dasharray="3 2"/>`);
  // Stairs, then walls (cased in white), then the buildings' outlines.
  for (const s of stairs) out.push(`<path d="${ring(s.ring)}" fill="${STAIR}" stroke="${String(s.key).includes('cast-photo-') ? WALL_SOURCES.photo.colour : '#5a3515'}" stroke-width="${String(s.key).includes('cast-photo-') ? 0.5 : 0.15}"/>`);
  const poly = (pts) => pts.map((p) => `${f1(p.x)},${f1(p.z)}`).join(' ');
  out.push(`<g fill="none" stroke-linejoin="round" stroke-linecap="butt">`);
  out.push(`<path stroke="#ffffff" stroke-width="1.15" d="${wallRuns.map((r) => `M${poly(r.pts).replace(/ /g, 'L')}`).join('')}"/>`);
  for (const cat of Object.keys(WALL_SOURCES)) {
    const rs = wallRuns.filter((r) => r.cat === cat);
    if (rs.length) out.push(`<path stroke="${WALL_SOURCES[cat].colour}" stroke-width="${cat === 'design' ? 1 : 0.75}" d="${rs.map((r) => `M${poly(r.pts).replace(/ /g, 'L')}`).join('')}"/>`);
  }
  for (const b of between.values()) out.push(`<path stroke="${WALL_SOURCES.osm.colour}" stroke-width="0.45" stroke-dasharray="1.2 0.8" d="M${poly(b.pts).replace(/ /g, 'L')}"><title>${esc(`${b.key.split(':').at(-1)} yields to ${b.by.split(':').at(-1)}: on a tread between the scan's risers`)}</title></path>`);
  out.push('</g>');
  out.push(`<path d="${claims.map((c) => ring(c.ring)).join('')}" fill="#ffffff" fill-opacity="0.45" stroke="#111" stroke-width="0.3"/>`);
  out.push('</g>');
  // Labels, in pixels, with a white halo; one that would overlap an earlier one is left out.
  const placed = [];
  for (const l of labels) {
    if (l.x < x0 || l.x > x1 || l.z < z0 || l.z > z1) continue;
    const w = l.name.length * 6.6, bx = +px(l.x) - w / 2, by = +py(l.z) - 12;
    if (placed.some((q) => bx < q.x + q.w && q.x < bx + w && by < q.y + 16 && q.y < by + 16)) continue;
    placed.push({ x: bx, y: by, w });
    out.push(`<text x="${px(l.x)}" y="${py(l.z)}" font-size="12" text-anchor="middle" fill="#111" stroke="#ffffff" stroke-width="3" stroke-opacity="0.85" paint-order="stroke">${esc(l.name)}</text>`);
  }
  out.push(`<rect x="${M}" y="${TOP}" width="${PW.toFixed(1)}" height="${PH.toFixed(1)}" fill="none" stroke="#999" stroke-width="1"/>`);
  // Scale bar and north arrow, in the plan's bottom-left corner.
  const sb = 50 * K, sx = M + 16, sy = TOP + PH - 22, nxp = sx + sb + 44, nyp = sy - 14;
  out.push(`<rect x="${sx - 6}" y="${sy - 44}" width="${sb + 76}" height="56" fill="#ffffff" fill-opacity="0.85"/>`,
    `<g transform="translate(${nxp} ${nyp})"><path d="M0 -14L8 10L0 5L-8 10Z" fill="#111"/><text x="0" y="28" font-size="13" text-anchor="middle" font-weight="bold" fill="#111">N</text></g>`,
    `<rect x="${sx}" y="${sy}" width="${sb / 2}" height="5" fill="#111"/><rect x="${sx + sb / 2}" y="${sy}" width="${sb / 2}" height="5" fill="#fff" stroke="#111" stroke-width="1"/>`,
    ...[0, 25, 50].map((m) => `<text x="${(sx + m * K).toFixed(1)}" y="${sy - 5}" font-size="11" text-anchor="middle" fill="#111">${m}${m === 50 ? ' m' : ''}</text>`));
  // Legend: walls and the rest on the left, ground on the right.
  const wrap = (t, n) => t.split(' ').reduce((ls, w) => { if (ls.length && (ls.at(-1) + ' ' + w).length <= n) ls[ls.length - 1] += ' ' + w; else ls.push(w); return ls; }, []);
  const top = TOP + PH + 26;
  let lx = M, ly = top;
  const totalWall = Object.values(wallLen).reduce((a, b) => a + b, 0), totalGround = Object.values(ground).reduce((a, b) => a + b, 0);
  const head = (t) => { out.push(`<text x="${lx}" y="${ly + 12}" font-size="14" font-weight="bold" fill="#111">${esc(t)}</text>`); ly += 24; };
  const share = (v, all, unit) => `${unit === 'km' ? (v / 1000).toFixed(2) + ' km' : (v / 1e4).toFixed(2) + ' ha'}, ${Math.round((100 * v) / all)} %`;
  const row = (swatch, label, note) => {
    out.push(swatch, `<text x="${lx + 34}" y="${ly + 11}" font-size="12" fill="#111">${esc(label)}</text>`);
    if (note) out.push(`<text x="${lx + 34}" y="${ly + 26}" font-size="11" fill="#555">${esc(note)}</text>`);
    ly += note ? 34 : 22;
  };
  head('Walls: what placed the line');
  for (const [cat, s] of Object.entries(WALL_SOURCES)) row(`<rect x="${lx}" y="${ly + 3}" width="24" height="7" fill="${s.colour}"/>`, s.label, share(wallLen[cat], totalWall, 'km'));
  ly += 8;
  head('Also');
  row(`<rect x="${lx}" y="${ly}" width="24" height="16" fill="#ffffff" fill-opacity="0.45" stroke="#111" stroke-width="1.2"/>`, 'Building outline (OpenStreetMap)');
  row(`<line x1="${lx}" y1="${ly + 8}" x2="${lx + 24}" y2="${ly + 8}" stroke="#555" stroke-width="1.5" stroke-dasharray="6 4"/>`, 'Outline of the site (OpenStreetMap)');
  if (between.size) {
    const keys = new Set([...between.values()].map((b) => b.key)), m = [...between.values()].reduce((a, b) => a + b.length, 0);
    row(`<line x1="${lx}" y1="${ly + 8}" x2="${lx + 24}" y2="${ly + 8}" stroke="${WALL_SOURCES.osm.colour}" stroke-width="1.5" stroke-dasharray="3 2"/>`, 'OpenStreetMap line yielded to the scan\u2019s risers (on a tread between them)', `${keys.size} lines, ${m.toFixed(0)} m; not built`);
  }
  const leftEnd = ly;
  lx = M + Math.round(PW / 2) + 6; ly = top;
  head('Ground: what set its level');
  for (const [cat, s] of Object.entries(GROUND_SOURCES)) {
    if (cat === 'edit' && !ground.edit) continue;
    row(`<rect x="${lx}" y="${ly}" width="24" height="16" fill="${s.swatch ?? s.colour}" stroke="#bbb" stroke-width="0.5"/>`, s.label, `${share(ground[cat], totalGround, 'ha')} of the outline`);
  }
  row(`<rect x="${lx}" y="${ly}" width="24" height="16" fill="${STAIR}"/>`, 'Stair (traced axis), with its side walls', `${share(ground.stair, totalGround, 'ha')} of the outline`);
  if (stairs.some((st) => String(st.key).includes('cast-photo-'))) row(`<rect x="${lx}" y="${ly}" width="24" height="16" fill="${STAIR}" stroke="${WALL_SOURCES.photo.colour}" stroke-width="3"/>`, 'Stair whose axis a posed photograph placed on the scan');
  lx = M; ly = Math.max(ly, leftEnd) + 10;
  const chars = Math.floor((W - 2 * M) / 5.5);
  const notes = `Shares are of ${(totalWall / 1000).toFixed(1)} km of built wall and of the ${(totalGround / 1e4).toFixed(1)} ha inside the site's outline. A traced line is coloured by its source; where two traced lines stood for one wall and a design rule chose between them, by the tie-break. Profiles across a face\u2019s walls count as the scan; a face with no scan data of its own that least risers or a shared tread hold is levelled by design rules.`;
  for (const t of wrap(notes, chars)) { out.push(`<text x="${lx}" y="${ly + 11}" font-size="11" fill="#444">${esc(t)}</text>`); ly += 15; }
  ly += 8;
  // Credits.
  const credit = [
    `Laser scan of the llaqta, July 2005: ${SOURCES.cast2005.attribution.replace(/^[^:]*:\s*/, '').replace(/\.$/, '')} (tDAR doi:10.6067/XCV8H70GPJ).`,
    'Walls, stairs, building and site outlines: © OpenStreetMap contributors, ODbL 1.0. Main Plaza outline after Astete (2020).',
    SOURCES.copernicusDem.attribution,
  ];
  for (const t of credit.flatMap((c) => wrap(c, chars))) { out.push(`<text x="${M}" y="${ly + 11}" font-size="11" fill="#333">${esc(t)}</text>`); ly += 15; }
  const H = Math.round(ly + 14);
  out[0] = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="Helvetica, Arial, sans-serif">`;
  out.push('</svg>');
  const fmtW = Object.entries(wallLen).map(([k, v]) => `${k} ${v.toFixed(0)} m (${((100 * v) / totalWall).toFixed(0)} %)`).join(', ');
  const fmtG = Object.entries(ground).filter(([, v]) => v > 0).map(([k, v]) => `${k} ${v.toFixed(0)} m² (${((100 * v) / totalGround).toFixed(0)} %)`).join(', ');
  const counts = {};
  for (const f of faces) if (f.level) counts[fcat[f.id]] = (counts[fcat[f.id]] ?? 0) + 1;
  const fmtF = Object.entries(counts).map(([k, v]) => `${v} ${k}`).join(', ');
  return { svg: out.join('\n'), walls: wallLen, ground, faces: counts, text: `sources: walls ${fmtW}; levelled faces ${fmtF}; ground in the outline ${fmtG}` };
}
