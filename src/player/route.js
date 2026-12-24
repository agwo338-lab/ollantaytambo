// The flight along the Inca roads (E): the shortest way over the roads to the
// place looked at, flown about a hundred metres above them, bends and all;
// off the roads only where none leads. Pure, like glide.js, which plans the
// straight flights and is used where no road helps.

export const ROUTE = {
  above: 85, // m over the highest of the road near by, which comes to about a hundred over the road itself, and …
  least: 60, // … over the ground beneath the flight, whatever the smoothing does
  off: 3, // a metre off the roads counts as this many on them
  join: 220, // m, within which one road's end reaches another road (a yard, a ford, a town between them)
  worth: 600, // m of road a way must have to be flown along
  cell: 10, // m between the samples of the flight
  ground: 60, // m between the samples of the ground
  bend: 110, // m, how far a bend is rounded (standard deviation along the way)
  rise: 170, // m, the same for the climbs
  cruise: 300, // m/s
  turn: 0.32, // rad/s, the fastest the view turns: bends are flown slower
  ahead: 3, // s: the ground this far ahead is looked at again on the way (where it was not loaded when the flight was planned)
  start: 55, // m/s², speeding up and slowing down
  view: 260, // m ahead: where the view points
  short: 320, // m before the place the flight ends
  rest: 8, // m/s at both ends
};

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const lerp = (a, b, t) => a + (b - a) * t;
const near = (a, b) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)); // b, by the turn nearest to a

/**
 * The roads as a graph. lines: [[{ x, z, y? }, …]] in the drawn frame, y the ground's height where it is known.
 * Returns { points: [{ x, z, y }], links: [[index, length], …] per point }.
 */
export function roadGraph(lines, join = ROUTE.join) {
  const points = [], links = [], ends = [], own = [];
  const link = (a, b, w) => { links[a].push([b, w]); links[b].push([a, w]); };
  lines.forEach((line, l) => {
    line.forEach((p, i) => {
      points.push({ x: p.x, z: p.z, y: p.y ?? null }); links.push([]); own.push(l);
      if (i) link(points.length - 2, points.length - 1, dist(line[i - 1], p));
    });
    ends.push(points.length - line.length, points.length - 1);
  });
  for (const e of ends) { // to the nearest point of every other road within reach
    const best = new Map();
    points.forEach((p, i) => { if (own[i] === own[e]) return; const d = dist(p, points[e]); if (d <= join && d < (best.get(own[i])?.d ?? Infinity)) best.set(own[i], { i, d }); });
    for (const { i, d } of best.values()) link(e, i, d * 1.5 + 0.01);
  }
  return { points, links };
}

/** The way from a to b: { line: [{ x, z }], road: metres of it on the roads }. */
export function findWay({ points, links }, a, b, off = ROUTE.off) {
  const n = points.length, D = new Float64Array(n + 1).fill(Infinity), from = new Int32Array(n + 1).fill(-2), done = new Uint8Array(n + 1);
  // Dijkstra by a binary heap; index n is the place.
  const heap = [], up = (i) => { while (i) { const q = (i - 1) >> 1; if (heap[q][0] <= heap[i][0]) break; [heap[q], heap[i]] = [heap[i], heap[q]]; i = q; } };
  const pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; for (let i = 0; ;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[i], heap[c]] = [heap[c], heap[i]]; i = c; } } return t; };
  const reach = (i, d, f) => { if (d < D[i]) { D[i] = d; from[i] = f; heap.push([d, i]); up(heap.length - 1); } };
  reach(n, dist(a, b) * off, -1);
  for (let i = 0; i < n; i++) reach(i, dist(a, points[i]) * off, -1);
  while (heap.length) {
    const [d, i] = pop();
    if (done[i]) continue;
    done[i] = 1;
    if (i === n) break;
    for (const [j, w] of links[i]) reach(j, d + w, i);
    reach(n, d + dist(points[i], b) * off, i);
  }
  const line = [{ x: b.x, z: b.z }];
  let road = 0;
  for (let i = from[n], last = null; i >= 0; i = from[i]) { line.push(points[i]); if (last !== null) road += dist(points[i], points[last]); last = i; }
  line.push({ x: a.x, z: a.z });
  return { line: line.reverse(), road };
}

/** Three passes of a running mean, which near a Gaussian of `sd` samples; the ends stay. */
function rounded(v, sd) {
  const r = Math.max(1, Math.round((Math.sqrt(4 * sd * sd + 1) - 1) / 2)), n = v.length;
  let a = Float64Array.from(v);
  // Beyond the ends the way is mirrored through them, which keeps them in place.
  const at = (q, i) => (i < 0 ? 2 * q[0] - q[Math.min(n - 1, -i)] : i >= n ? 2 * q[n - 1] - q[Math.max(0, 2 * (n - 1) - i)] : q[i]);
  for (let k = 0; k < 3; k++) {
    const b = new Float64Array(n);
    let s = 0;
    for (let i = -r; i <= r; i++) s += at(a, i);
    for (let i = 0; i < n; i++) { b[i] = s / (2 * r + 1); s += at(a, i + r + 1) - at(a, i - r); }
    a = b;
  }
  return a;
}

/**
 * The flight, or null where the roads do not lead there (then planGlide).
 * @param from { x, y, z, yaw, pitch }: the player's feet and view
 * @param place { x, z }
 * @param heightAt (x, z) => ground height, or null where unknown
 * @returns { duration, end, at(seconds) → { x, y, z, yaw, pitch }, road }
 */
export function planRoute(graph, from, place, heightAt) {
  const R = ROUTE, way = findWay(graph, from, place);
  if (way.road < R.worth) return null;
  // Samples along the way, up to where it comes within `short` of the place for good.
  let line = [];
  for (let i = 1; i < way.line.length; i++) {
    const a = way.line[i - 1], b = way.line[i], n = Math.max(1, Math.round(dist(a, b) / R.cell));
    for (let k = 0; k < n; k++) line.push({ x: lerp(a.x, b.x, k / n), z: lerp(a.z, b.z, k / n), y: a.y != null && b.y != null ? lerp(a.y, b.y, k / n) : null });
  }
  let last = line.length - 1;
  while (last > 8 && dist(line[last], place) < R.short) last--;
  line = line.slice(0, last + 1);
  const n = line.length;
  if (n < 60) return null;
  const X = rounded(line.map((p) => p.x), R.bend / R.cell), Z = rounded(line.map((p) => p.z), R.bend / R.cell);

  // The height: over the road and over what lies beneath the flight, the highest near by; then smooth, and lifted
  // again where the smoothing came too close.
  const step = Math.round(R.ground / R.cell), m = Math.ceil((n - 1) / step) + 1, G = new Float64Array(m);
  let known = from.y;
  for (let j = 0; j < m; j++) { const i = Math.min(n - 1, j * step), h = heightAt(X[i], Z[i]), y = line[i].y; G[j] = known = h === null ? y ?? known : Math.max(h, y ?? h); }
  const groundAt = (i) => { const f = Math.min(m - 1.000001, i / step), j = Math.floor(f); return lerp(G[j], G[Math.min(m - 1, j + 1)], f - j); };
  const wide = Array.from({ length: m }, (_, j) => Math.max(G[Math.max(0, j - 2)], G[Math.max(0, j - 1)], G[j], G[Math.min(m - 1, j + 1)], G[Math.min(m - 1, j + 2)]));
  let H = wide.map((g) => g + R.above);
  for (let k = 0; k < 12; k++) {
    const S = rounded(H, R.rise / R.ground), low = S.map((h, j) => Math.max(0, G[j] + R.least - h));
    if (k === 11 || Math.max(...low) < 1) { H = Array.from(S, (h, j) => h + low[j]); break; }
    H = H.map((h, j) => h + 1.5 * Math.max(low[j], low[Math.max(0, j - 1)], low[Math.min(m - 1, j + 1)]));
  }
  const foot = heightAt(place.x, place.z) ?? G[m - 1];
  // Up from where the player stands within the first kilometre, or half the way, however high or low that is.
  const climb = Math.min(100, Math.floor(n / 2)), ease = (t) => t * t * (3 - 2 * t);
  const Y = Float64Array.from(X, (_, i) => {
    const f = Math.min(m - 1.000001, i / step), j = Math.floor(f), h = lerp(H[j], H[Math.min(m - 1, j + 1)], f - j);
    if (i >= climb) return h;
    // From below straight up out of it; from above down as gently as it goes.
    return Math.max(lerp(from.y, h, ease(i / climb)), Math.min(from.y + i * 3 * R.cell, groundAt(i) + R.least));
  });
  const S = rounded(Y, 6); for (let i = 0; i < n; i++) Y[i] = Math.max(S[i], Math.min(Y[i], groundAt(i) + R.least));
  Y[0] = from.y;

  // The view: to a point further along; into it from the player's own, out of it to the place.
  const ahead = Math.round(R.view / R.cell), yaw = new Float64Array(n), pitch = new Float64Array(n), out = Math.min(60, Math.floor(n / 3));
  for (let i = 0; i < n; i++) {
    const j = Math.min(n - 1, i + ahead), over = i + ahead - j; // near the end the point ahead moves on to the place
    const tx = lerp(X[j], place.x, over / ahead), tz = lerp(Z[j], place.z, over / ahead);
    const a = Math.atan2(-(tx - X[i]), -(tz - Z[i])), d = Math.max(60, Math.hypot(tx - X[i], tz - Z[i]));
    yaw[i] = near(i ? yaw[i - 1] : from.yaw, a);
    const slope = Math.atan2(Y[j] - Y[i], d) * 0.6 - 0.2;
    pitch[i] = lerp(slope, Math.atan2(foot + 8 - Y[i], Math.max(60, dist({ x: X[i], z: Z[i] }, place))), ease(Math.max(0, 1 - (n - 1 - i) / out)));
  }
  const into = Math.min(40, Math.floor(n / 4));
  for (let i = 0; i <= into; i++) { const t = ease(i / into); yaw[i] = lerp(from.yaw, yaw[i], t); pitch[i] = lerp(from.pitch, pitch[i], t); }
  const YAW = rounded(yaw, 7), PITCH = rounded(pitch, 9);

  // Its speed: the cruise, less in the bends, and so that it can be reached and left again.
  const v = new Float64Array(n), len = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), l = Math.hypot(X[b] - X[a], Y[b] - Y[a], Z[b] - Z[a]);
    v[i] = Math.min(R.cruise, (R.turn * l) / Math.max(1e-6, Math.abs(YAW[b] - YAW[a]), 0.7 * Math.abs(PITCH[b] - PITCH[a])));
    if (i) len[i] = Math.hypot(X[i] - X[i - 1], Y[i] - Y[i - 1], Z[i] - Z[i - 1]);
  }
  v[0] = v[n - 1] = R.rest;
  for (let i = 1; i < n; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] ** 2 + 2 * R.start * len[i]));
  for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * R.start * len[i + 1]));
  const V = rounded(v, 4).map((q, i) => Math.max(R.rest, Math.min(q, v[i]))), T = new Float64Array(n);
  for (let i = 1; i < n; i++) T[i] = T[i - 1] + (2 * len[i]) / (V[i] + V[i - 1]);
  let k = 1;
  return {
    duration: T[n - 1], road: way.road, end: { x: X[n - 1], y: Y[n - 1], z: Z[n - 1] },
    at(seconds) {
      const t = Math.min(T[n - 1], Math.max(0, seconds));
      if (t < T[k - 1]) k = 1;
      while (k < n - 1 && T[k] < t) k++;
      const d = Math.max(1e-9, T[k] - T[k - 1]), q = Math.min(d, Math.max(0, t - T[k - 1])), f = len[k] ? (V[k - 1] * q + ((V[k] - V[k - 1]) * q * q) / (2 * d)) / len[k] : 1, g = (A) => lerp(A[k - 1], A[k], f);
      return { x: g(X), y: g(Y), z: g(Z), yaw: g(YAW), pitch: g(PITCH) };
    },
  };
}
