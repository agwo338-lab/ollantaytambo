// Figures for the encyclopedia that come from the model:
// - encyclopedia/machu-picchu/figures/llaqta-flow.svg, the flow from Machu
//   Picchu's sources through the llaqta's build steps (tools/bake/llaqta/)
//   to what each step produces and the evidence status it carries, drawn
//   from the lists below;
// - encyclopedia/machu-picchu/figures/llaqta-sources.svg, a copy of the
//   source plan the bake writes (baked/machu-picchu/llaqta-sources.svg,
//   tools/bake/llaqta/sources.mjs), when a bake has written it.
//
//   node tools/figures.mjs        (npm run figures)

import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';

const OUT = 'encyclopedia/machu-picchu/figures';

// Sources, left to right; colours as the source plan's (blue the scan, green
// OpenStreetMap, orange the rules).
const SOURCES = [
  { id: 'scan', title: 'Laser scan, 2005', colour: '#0072B2', lines: ['INC, CAST, Cotsen;', '79 million points;', 'ground seen in 4.2', 'of 11.5 ha'] },
  { id: 'osm', title: 'OpenStreetMap', colour: '#009E73', lines: ['terrace walls, stairs,', 'building outlines,', 'the site’s outline'] },
  { id: 'dem', title: 'Elevation model', colour: '#8a857b', lines: ['Copernicus GLO-30:', '30 m cells, canopy', 'included'] },
  { id: 'pub', title: 'Published work', colour: '#3a3a3a', lines: ['Astete, Puelles,', 'Wright and Valencia:', 'plazas, building order,', 'masonry'] },
  { id: 'design', title: 'Inca design', colour: '#D55E00', lines: ['straight walls, level', 'treads, terraces ended', 'in returns'] },
];

// Evidence statuses, in the evidence overlay's colours (src/render/evidence.js).
const STATUS = { measured: '#458fdb', sourced: '#40b06b', inferred: '#e6a333', choice: '#d1528c' };

// The build's steps, in order (tools/bake/llaqta/build.mjs), each with the
// sources it reads and what it produces, by status.
const STEPS = [
  { title: 'Clean the traced lines into one network', note: 'straighten; merge a wall drawn twice; close loose ends', uses: ['scan', 'osm', 'design'],
    out: 'Wall lines', status: [['sourced', 'traced'], ['measured', 'scan edges'], ['inferred', 'closures']] },
  { title: 'Settle two lines drawn for one wall', note: 'the scan’s step edge first; then oblique, tread, flight', uses: ['scan', 'osm', 'design'],
    out: 'One line per wall', status: [['measured', 'scan fit'], ['inferred', 'tie-breaks']] },
  { title: 'Split the plan into faces', note: 'treads, lanes, plazas, building platforms', uses: ['osm', 'pub', 'design'],
    out: 'Faces of the plan', status: [['sourced', 'outlines'], ['inferred', 'platforms, lanes']] },
  { title: 'Read one level per face', note: 'scan over the face and across its walls; least risers', uses: ['scan', 'dem', 'design'],
    out: 'Levels of treads, plazas, floors', status: [['measured', 'scan'], ['inferred', 'rules, holes']] },
  { title: 'Fit lines to steps inside faces', note: 'where the scan shows one face on two levels', uses: ['scan'],
    out: 'Step lines', status: [['inferred', 'from the scan']] },
  { title: 'Wall every edge between levels', note: 'as high as the step; cut, return, rock walls', uses: ['scan', 'pub', 'design'],
    out: 'Retaining walls', status: [['sourced', 'traced, masonry'], ['inferred', 'heights, untraced']] },
  { title: 'Lay the stairs', note: 'traced axes; landings, flights, side walls', uses: ['scan', 'osm', 'pub'],
    out: 'Stairs', status: [['sourced', 'axes'], ['measured', 'scan axes'], ['inferred', 'steps, sides']] },
  { title: 'Fit the hillside', note: 'to the scan’s ground; held between wall feet and heads', uses: ['scan', 'dem'],
    out: 'Ground between the works', status: [['measured', 'where seen'], ['inferred', 'in the holes']] },
  { title: 'Classify the surface', note: 'grass, bank, granite outcrop, lane; crops', uses: ['scan', 'pub', 'design'],
    out: 'Surfaces', status: [['inferred', 'classes'], ['choice', 'colours, crop']] },
];

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const F = 'font-family="Helvetica, Arial, sans-serif"';

export function flowSvg() {
  // Sources across the top; each feeds a column of dots beside the steps
  // (its line jogs left to it, the rightmost lowest, so none cross); the
  // steps in order down the middle, what each produces to the right.
  const M = 28, SW = 176, SG = 9, SY = 70, SH = 100, n = SOURCES.length;
  const col = (i) => M + 12 + i * 24, stepX = M + 12 + n * 24 + 8, stepW = 362, outX = stepX + stepW + 34;
  const W = M + n * SW + (n - 1) * SG + M, outW = W - M - outX;
  const B = SY + SH, jog = (i) => B + 14 + i * 9, rowY = (k) => B + 96 + k * 64, RH = 52;
  const H = rowY(STEPS.length) + 70;
  const out = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" ${F}>`,
    '<defs><marker id="flow-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z" fill="#555"/></marker></defs>',
    `<rect width="${W}" height="${H}" fill="#ffffff"/>`,
    `<text x="${M}" y="28" font-size="20" fill="#111">Machu Picchu: from the sources to the reconstruction</text>`,
    `<text x="${M}" y="48" font-size="12.5" fill="#444">Each step of the llaqta\u2019s build, the sources it reads (dots) and what it produces, with the evidence status the model records.</text>`];
  // Each source's line: down from its box, left to its column, down to the last step that reads it.
  SOURCES.forEach((s, i) => {
    const last = Math.max(...STEPS.map((st, k) => (st.uses.includes(s.id) ? k : -1))), sx = M + i * (SW + SG) + SW / 2;
    out.push(`<path d="M${sx} ${B}V${jog(i)}H${col(i)}V${rowY(last) + RH / 2}" fill="none" stroke="${s.colour}" stroke-width="3" stroke-opacity="0.6"/>`);
  });
  SOURCES.forEach((s, i) => {
    const x = M + i * (SW + SG);
    out.push(`<rect x="${x}" y="${SY}" width="${SW}" height="${SH}" rx="6" fill="#ffffff" stroke="${s.colour}" stroke-width="2"/>`,
      `<rect x="${x}" y="${SY}" width="${SW}" height="26" rx="6" fill="${s.colour}"/><rect x="${x}" y="${SY + 14}" width="${SW}" height="12" fill="${s.colour}"/>`,
      `<text x="${x + 9}" y="${SY + 18}" font-size="13.5" font-weight="bold" fill="#ffffff">${esc(s.title)}</text>`,
      ...s.lines.map((l, j) => `<text x="${x + 9}" y="${SY + 43 + j * 16}" font-size="12" fill="#222">${esc(l)}</text>`));
  });
  out.push(`<text x="${stepX}" y="${rowY(0) - 12}" font-size="14" font-weight="bold" fill="#111">Steps of the build</text>`,
    `<text x="${outX}" y="${rowY(0) - 12}" font-size="14" font-weight="bold" fill="#111">What it produces, and its status</text>`);
  STEPS.forEach((st, k) => {
    const y = rowY(k), cy = y + RH / 2;
    const first = Math.min(...st.uses.map((u) => SOURCES.findIndex((s) => s.id === u)));
    out.push(`<line x1="${col(first)}" y1="${cy}" x2="${stepX}" y2="${cy}" stroke="#9a968e" stroke-width="1.2"/>`);
    for (const u of st.uses) { const i = SOURCES.findIndex((s) => s.id === u); out.push(`<circle cx="${col(i)}" cy="${cy}" r="6.5" fill="${SOURCES[i].colour}" stroke="#ffffff" stroke-width="1.5"/>`); }
    out.push(`<rect x="${stepX}" y="${y}" width="${stepW}" height="${RH}" rx="5" fill="#f4f2ed" stroke="#8d877c" stroke-width="1.2"/>`,
      `<circle cx="${stepX + 20}" cy="${cy}" r="12" fill="#3a3a3a"/><text x="${stepX + 20}" y="${cy + 4.5}" font-size="13" font-weight="bold" text-anchor="middle" fill="#ffffff">${k + 1}</text>`,
      `<text x="${stepX + 42}" y="${y + 21}" font-size="14" fill="#111">${esc(st.title)}</text>`,
      `<text x="${stepX + 42}" y="${y + 39}" font-size="11.5" fill="#555">${esc(st.note)}</text>`);
    if (k + 1 < STEPS.length) out.push(`<line x1="${stepX + 20}" y1="${y + RH}" x2="${stepX + 20}" y2="${rowY(k + 1) - 1}" stroke="#555" stroke-width="1.5" marker-end="url(#flow-arrow)"/>`);
    out.push(`<line x1="${stepX + stepW}" y1="${cy}" x2="${outX - 2}" y2="${cy}" stroke="#555" stroke-width="1.5" marker-end="url(#flow-arrow)"/>`,
      `<rect x="${outX}" y="${y}" width="${outW}" height="${RH}" rx="5" fill="#ffffff" stroke="#8d877c" stroke-width="1.2"/>`,
      `<text x="${outX + 10}" y="${y + 20}" font-size="14" fill="#111">${esc(st.out)}</text>`);
    let cx = outX + 10;
    for (const [status, what] of st.status) {
      const label = `${status}: ${what}`, w = label.length * 5.75 + 12;
      out.push(`<rect x="${cx.toFixed(0)}" y="${y + 29}" width="${w.toFixed(0)}" height="17" rx="8.5" fill="${STATUS[status]}"/>`,
        `<text x="${(cx + 6).toFixed(0)}" y="${y + 41.5}" font-size="10.5" fill="#111">${esc(label)}</text>`);
      cx += w + 5;
    }
    if (cx > outX + outW) throw new Error(`figures: the statuses of step ${k + 1} overrun their box`);
  });
  const ly = rowY(STEPS.length) + 8;
  out.push(`<text x="${M}" y="${ly + 12}" font-size="12.5" fill="#333">Evidence status, in the colours of the model\u2019s evidence overlay:</text>`);
  let lx = M + 400;
  for (const [s, c] of Object.entries(STATUS)) { out.push(`<rect x="${lx}" y="${ly}" width="16" height="16" rx="8" fill="${c}"/><text x="${lx + 22}" y="${ly + 12.5}" font-size="12.5" fill="#111">${s}</text>`); lx += 100; }
  out.push(`<text x="${M}" y="${ly + 36}" font-size="11.5" fill="#555">Measured: read from the scan. Sourced: from a trace or a publication. Inferred: from comparative evidence or a rule of Inca building.</text>`,
    `<text x="${M}" y="${ly + 52}" font-size="11.5" fill="#555">Choice: the model\u2019s own.</text>`);
  out.push('</svg>');
  return out.join('\n');
}

mkdirSync(OUT, { recursive: true });
writeFileSync(`${OUT}/llaqta-flow.svg`, flowSvg());
console.log(`Wrote ${OUT}/llaqta-flow.svg`);
const plan = ['baked/machu-picchu/llaqta-sources.svg', 'baked/machu-picchu-t2/llaqta-sources.svg'].find((f) => existsSync(f)) ?? 'baked/machu-picchu/llaqta-sources.svg';
if (existsSync(plan)) { copyFileSync(plan, `${OUT}/llaqta-sources.svg`); console.log(`Copied ${plan} to ${OUT}/`); }
else console.log(`${plan} not found: bake Machu Picchu first (BAKE_SITE=machu-picchu node tools/bake.mjs --quick)`);
