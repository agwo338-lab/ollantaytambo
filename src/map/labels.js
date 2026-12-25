// Names on the map: which are shown, and where, so that none lies on another
// or on a mark. The first in the list wins; a name keeps its side of its
// point while that is free, and comes and goes by fading.

const FACE = "'Alegreya Sans', system-ui, sans-serif";
const INK = '#1b1512', HALO = 'rgba(245, 237, 219, .82)', DEEP = '#1f3a4a';
const FADE = 0.16; // s

/** items: { name, x, y (Mercator degrees), from, to, size, bold, kind, gap, of }: `of` the mark it names. */
export function createLabels(items) {
  const labels = items.map((i) => ({ size: 14.5, from: 0, to: Infinity, gap: 6, ...i, alpha: 0, side: 0, width: 0 }));
  const font = (l) => `${l.bold ? 700 : 400} ${l.size}px ${FACE}`;
  const spacing = (l) => (l.kind === 'suyu' ? 0.16 * l.size : 0);
  // Where the name's box may stand about its point: right, left, above, below.
  const places = (l, x, y) => {
    const w = l.width, h = l.size;
    if (l.kind) return [[x - w / 2, y - h / 2]];
    return [[x + l.gap, y - h / 2], [x - l.gap - w, y - h / 2], [x - w / 2, y - l.gap - h], [x - w / 2, y + l.gap]];
  };
  return {
    /** Draws the names; `marks` and `chrome` are boxes [x0, y0, x1, y1] to keep clear, `first` the mark whose name shows whatever stands in its way. Whether any is still fading. */
    draw(ctx, c, dt, marks, chrome, still, first = null) {
      const scale = c.scale(), taken = [];
      const hits = (b, m) => (t) => b[0] - m < t[2] && b[2] + m > t[0] && b[1] - m < t[3] && b[3] + m > t[1];
      // A name that is up may stand close to another; one that would come up needs a little more room, so that none flickers.
      const free = (b, m) => !marks.some(hits(b, 1)) && !chrome.some(hits(b, 4)) && !taken.some(hits(b, m));
      let fading = false;
      const shown = [];
      const lead = first && labels.find((l) => l.of === first);
      for (const l of lead ? [lead, ...labels.filter((m) => m !== lead)] : labels) {
        const x = c.toX(l.x), y = c.toY(l.y);
        let at = null;
        if ((l === lead || scale >= l.from) && scale <= l.to && x > -150 && x < c.width + 150 && y > -20 && y < c.height + 20) {
          if (!l.width) { ctx.font = font(l); l.width = ctx.measureText(l.name).width + spacing(l) * l.name.length; }
          const margin = l.alpha > 0 ? 1 : 5;
          const sides = places(l, x, y).map(([bx, by], side) => ({ side, box: [bx, by, bx + l.width, by + l.size] }));
          const all = [...sides.slice(l.side), ...sides.slice(0, l.side)].filter((s) => l === lead || free(s.box, margin));
          // Whole within the window if any side allows it, else cut by its edge.
          const best = all.find(({ box }) => box[0] >= 2 && box[2] <= c.width - 2) ?? all[0];
          // While a name is up it does not jump to its other side; it goes, and comes back there.
          if (best && (l.alpha === 0 || best.side === l.side)) { at = best.box; l.side = best.side; }
        }
        if (at) taken.push(at);
        const goal = at ? 1 : 0;
        l.alpha = still ? goal : goal > l.alpha ? Math.min(1, l.alpha + dt / FADE) : Math.max(0, l.alpha - dt / FADE);
        if (l.alpha !== goal) fading = true;
        if (l.alpha > 0) { const [bx, by] = at ?? places(l, x, y)[l.side]; shown.push([l, bx, by]); }
      }
      ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.lineJoin = 'round';
      for (const [l, x, y] of shown.reverse()) {
        ctx.font = font(l);
        ctx.letterSpacing = `${spacing(l)}px`;
        ctx.globalAlpha = l.alpha * (l.kind === 'suyu' ? 0.85 : 1);
        ctx.lineWidth = l.kind ? 2.5 : 3.5; ctx.strokeStyle = l.kind === 'water' ? 'rgba(200, 214, 220, .45)' : l.kind ? 'rgba(245, 237, 219, .6)' : HALO;
        const ty = y + l.size * 0.54;
        ctx.strokeText(l.name, x, ty);
        ctx.fillStyle = l.kind === 'water' ? DEEP : INK;
        ctx.fillText(l.name, x, ty);
      }
      ctx.letterSpacing = '0px';
      ctx.globalAlpha = 1;
      return fading;
    },
  };
}
