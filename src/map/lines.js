// The map's lines: shores, rivers and roads, drawn on a canvas at the
// screen's own resolution. Lines are kept as Mercator degrees with their
// bounds, and only those in view are walked.
import riversUrl from './ground/rivers.json?url';
import roadsUrl from './ground/roads.json?url';
import shoresUrl from './ground/shores.json?url';
import surveyed from 'virtual:inca-roads';
import { PATHS } from './places.js';
import { mercator } from './camera.js';

export const LINE_FILES = [riversUrl, shoresUrl, roadsUrl];
/** Below this zoom (px per degree) roads of a guessed course are drawn whole: the dashes would be finer than the guess. */
export const WHOLE = 110;
const WATER = '78, 108, 126', SHORE = 'rgba(38, 58, 70, .75)';
const COCHINEAL = '#96202a', CASING = 'rgba(247, 239, 222, .8)';

const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

function line(points, extra) {
  let w = Infinity, e = -Infinity, s = Infinity, n = -Infinity;
  for (let i = 0; i < points.length; i += 2) {
    w = Math.min(w, points[i]); e = Math.max(e, points[i]); s = Math.min(s, points[i + 1]); n = Math.max(n, points[i + 1]);
  }
  return { points, w, e, s, n, ...extra };
}
// Steps from point to point, in units of 1/`unit` degree.
function unfold(steps, unit, from = 0) {
  const p = new Float64Array(steps.length - from);
  let x = 0, y = 0;
  for (let i = from; i < steps.length; i += 2) { x += steps[i]; y += steps[i + 1]; p[i - from] = x / unit; p[i - from + 1] = y / unit; }
  return p;
}

// Rivers and shores come from grids ever finer over ever smaller boxes; each
// takes over within its box about this zoom (px per degree).
const TAKES_OVER = { continent: 0, andes: 48, 'cusco-titicaca': 230, cusco: 720, urubamba: 2100 };
const layers = (data, make) => Object.entries(TAKES_OVER).filter(([id]) => data[id]).map(([id, from]) => ({ from, box: data[id].box, lines: data[id].lines.map((l) => make(l, data[id].unit)) }));

/** Loads the lines; draw(ctx, camera, dpr) draws them. */
export async function loadLines() {
  const [rivers, shores, paths] = await Promise.all(LINE_FILES.map((u) => fetch(u).then((r) => r.json())));
  const water = layers(rivers, (l, unit) => line(unfold(l, unit, 1), { rank: l[0] }));
  const coast = layers(shores, (l, unit) => line(unfold(l, unit)));
  const known = surveyed.map((l) => line(Float64Array.from(l, (v, i) => (i % 2 ? mercator(v) : v)), { kind: 'road', from: 200, known: true }));
  // Between two places a road is only guessed at; where one that is mapped joins both, the guess gives way.
  const joins = (x, y) => known.some(({ points: p }) => [0, p.length - 2].some((i) => Math.hypot(p[i] - x, p[i + 1] - y) < 0.012));
  const guessed = paths.roads.map(({ id, line: l }) => line(unfold(l, paths.unit), PATHS.find((p) => p.id === id)))
    .filter(({ points: p }) => !(joins(p[0], p[1]) && joins(p.at(-2), p.at(-1))));
  const roads = [...guessed, ...known];

  let ctx, c, scale, ox, oy, view;
  const seen = (l) => l.w < view.e && l.e > view.w && l.s < view.n && l.n > view.s;
  // Straight runs shorter than about a pixel are passed over.
  function trace({ points: p }) {
    let x0 = p[0] * scale + ox, y0 = oy - p[1] * scale;
    ctx.moveTo(x0, y0);
    for (let i = 2; i < p.length; i += 2) {
      const x = p[i] * scale + ox, y = oy - p[i + 1] * scale;
      if (i < p.length - 2 && Math.abs(x - x0) + Math.abs(y - y0) < 1.2) continue;
      ctx.lineTo(x, y); x0 = x; y0 = y;
    }
  }
  const boxPath = ([w, n, e, s]) => { ctx.rect(w * scale + ox, oy - n * scale, (e - w) * scale, (n - s) * scale); };

  // The finest set within its box, the one below outside it, and both, one
  // giving way to the other, while the zoom passes from one to the next.
  function nested(sets, i, alpha, paint) {
    const next = sets[i + 1], a = next ? smooth(next.from * 0.85, next.from * 1.2, scale) : 0;
    const inView = a > 0 && next.box[0] < view.e && next.box[2] > view.w && next.box[3] < view.n && next.box[1] > view.s;
    if (!inView) { paint(sets[i], alpha); return; }
    const whole = next.box[0] < view.w && next.box[2] > view.e && next.box[3] < view.s && next.box[1] > view.n;
    if (!whole) {
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, c.width, c.height); boxPath(next.box); ctx.clip('evenodd');
      paint(sets[i], alpha);
      ctx.restore();
    }
    ctx.save(); ctx.beginPath(); boxPath(next.box); ctx.clip();
    if (a < 1) paint(sets[i], alpha * (1 - a));
    nested(sets, i + 1, alpha * a, paint);
    ctx.restore();
  }

  // The larger the river and the closer the zoom, the wider the line.
  function paintRivers(set, alpha) {
    const near = scale / Math.max(set.from, 14); // 1 where the set takes over
    for (let rank = 0; rank <= 5; rank++) {
      // Small streams only once there is room for them.
      const show = rank > 1 ? 1 : smooth(0.7 + 0.35 * (2 - rank), 1.2 + 0.7 * (2 - rank), near);
      if (show <= 0) continue;
      ctx.beginPath();
      for (const l of set.lines) if (l.rank === rank && seen(l)) trace(l);
      ctx.strokeStyle = `rgba(${WATER}, ${alpha * show * 0.95})`;
      ctx.lineWidth = Math.min(4.5, (0.7 + 0.42 * rank) * (0.8 + 0.28 * Math.log2(Math.max(1, near))));
      ctx.stroke();
    }
  }
  function paintShores(set, alpha) {
    ctx.beginPath();
    for (const l of set.lines) if (seen(l)) trace(l);
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = SHORE; ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  return {
    draw(context, camera) {
      ctx = context; c = camera; scale = c.scale(); ox = c.width / 2 - c.x * scale; oy = c.height / 2 + c.y * scale;
      const m = 6 / scale;
      view = { w: c.fromX(0) - m, e: c.fromX(c.width) + m, n: c.fromY(0) + m, s: c.fromY(c.height) - m };
      ctx.lineCap = ctx.lineJoin = 'round';
      nested(water, 0, 1, paintRivers);
      nested(coast, 0, 1, paintShores);
      // Roads: a light bed first, so that crossings join; broken where the course is a guess.
      const shown = roads.map((r) => [r, smooth((r.from ?? 0) * 0.8, (r.from ?? 0) * 1.1 + 1e-6, scale)]).filter(([r, a]) => a > 0 && seen(r));
      const wide = 0.85 + 0.22 * Math.min(3.5, Math.max(0, Math.log2(scale / 24)));
      for (const bed of [true, false]) for (const [r, a] of shown) {
        const w = (r.kind === 'trunk' ? 1.7 : 1.15) * wide;
        ctx.beginPath(); trace(r);
        ctx.globalAlpha = a;
        ctx.strokeStyle = bed ? CASING : COCHINEAL;
        ctx.lineWidth = bed ? w + 2 : w;
        // Dashes with round ends, and the gaps closing as the view draws back.
        const gap = 1.6 * w * smooth(WHOLE, 1.5 * WHOLE, scale), dash = 5 * w;
        ctx.setLineDash(r.known || !gap ? [] : bed ? [dash - 2, gap + w + 2] : [dash - 4, gap + w + 4]);
        ctx.lineDashOffset = bed ? 0 : -1;
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    },
  };
}
