// Where the map looks and how it moves there: position in Mercator degrees
// (x is longitude), zoom as the logarithm of pixels per degree. Pure state,
// stepped by the frame's time, so that everything eases the same at any frame
// rate. Limits are soft: a drag past one meets resistance and springs back.

export const mercator = (lat) => (Math.atanh(Math.sin((lat * Math.PI) / 180)) * 180) / Math.PI;
export const cosLat = (y) => 1 / Math.cosh((y * Math.PI) / 180);

const ZOOM = 0.085, SPRING = 0.11, GLIDE = 0.3; // time constants, s
const PULL = 0.35; // how far past a limit a drag goes, of what the hand asks
const TOP = 46;    // degrees of latitude's ordinate in the widest view: the empire from Pasto to Santiago

const clamp = (v, a, b) => (a > b ? (a + b) / 2 : Math.min(b, Math.max(a, v)));
const soft = (v, a, b) => { const c = clamp(v, a, b); return c + (v - c) * PULL; };
const toward = (dt, tau) => 1 - Math.exp(-dt / tau);

// box: { west, east, north, south } the ground reaches; deepest(x, y): the
// closest zoom the ground at a place bears.
export function createCamera(box, deepest) {
  const c = { x: 0, y: 0, k: 5, width: 1, height: 1 };
  let hold = null, glide = null, zoom = null, flight = null;

  const scale = () => 2 ** c.k;
  const widest = () => Math.log2(Math.max(c.height / TOP, c.width / (box.east - box.west)));
  const near = (x, y) => Math.max(widest(), deepest(x, y));
  const xs = () => { const h = c.width / 2 / scale(); return [box.west + h, box.east - h]; };
  const ys = () => { const h = c.height / 2 / scale(); return [box.south + h, box.north - h]; };

  c.scale = scale;
  c.toX = (x) => c.width / 2 + (x - c.x) * scale();
  c.toY = (y) => c.height / 2 - (y - c.y) * scale();
  c.fromX = (px) => c.x + (px - c.width / 2) / scale();
  c.fromY = (py) => c.y - (py - c.height / 2) / scale();
  c.clampZoom = (k, x = c.x, y = c.y) => clamp(k, widest(), near(x, y));

  // Puts the place (gx, gy) under the pixel (px, py).
  function pin(gx, gy, px, py) {
    c.x = gx - (px - c.width / 2) / scale();
    c.y = gy + (py - c.height / 2) / scale();
  }
  const keepIn = (how) => { c.x = how(c.x, ...xs()); c.y = how(c.y, ...ys()); };

  c.resize = (w, h) => { c.width = w; c.height = h; c.k = c.clampZoom(c.k); keepIn(clamp); };
  c.jump = (x, y, k) => { c.stop(); c.x = x; c.y = y; c.k = c.clampZoom(k, x, y); keepIn(clamp); };
  c.stop = () => { glide = zoom = flight = null; };

  // The hand: `at` is the middle of the fingers, `spread` their distance (0 for one).
  c.grab = (px, py, spread = 0) => { c.stop(); hold = { x: c.fromX(px), y: c.fromY(py), k: c.k, px, py, spread, now: spread }; };
  c.drag = (px, py, spread = 0) => { if (hold) { hold.px = px; hold.py = py; hold.now = spread; } };
  // Let go, at so many pixels a second.
  c.release = (vx = 0, vy = 0) => { hold = null; if (Math.hypot(vx, vy) > 60) glide = { vx, vy }; };
  c.zoomBy = (dk, px = c.width / 2, py = c.height / 2) => {
    flight = glide = null;
    // The limit is that of the place under the cursor, where the zoom leads.
    zoom = { k: clamp((zoom?.k ?? c.k) + dk, widest(), near(c.fromX(px), c.fromY(py))), px, py };
  };
  c.push = (vx, vy) => { flight = null; glide = { vx, vy }; };

  // Out, across and in again in one curve (van Wijk and Nuij 2003).
  c.fly = (x, y, k, time) => {
    c.stop(); hold = null;
    k = c.clampZoom(k, x, y);
    const rho = 1.3, w0 = c.width / scale(), w1 = c.width / 2 ** k, dx = x - c.x, dy = y - c.y, d = Math.hypot(dx, dy), from = { x: c.x, y: c.y, k: c.k };
    let path, S;
    if (d < 1e-3 * w0) {
      S = Math.abs(Math.log(w1 / w0)) / rho;
      path = (t) => [t, from.k + (k - from.k) * t];
    } else {
      const b = (end) => { const w = end ? w1 : w0, q = (w1 * w1 - w0 * w0 + (end ? -1 : 1) * rho ** 4 * d * d) / (2 * w * rho * rho * d); return Math.log(Math.sqrt(q * q + 1) - q); };
      const r0 = b(false), r1 = b(true);
      S = (r1 - r0) / rho;
      path = (t) => {
        const r = rho * S * t + r0, u = (w0 / (rho * rho * d)) * (Math.cosh(r0) * Math.tanh(r) - Math.sinh(r0));
        return [u, Math.log2(c.width / ((w0 * Math.cosh(r0)) / Math.cosh(r)))];
      };
    }
    flight = { t: 0, time: time ?? clamp(0.55 + 0.42 * S, 0.5, 2.6), path, from, dx, dy, end: { x, y, k } };
  };

  /** One frame of `dt` seconds; whether anything still moves. */
  c.step = (dt) => {
    if (flight) {
      flight.t = Math.min(1, flight.t + dt / flight.time);
      const t = flight.t, e = t * t * t * (t * (6 * t - 15) + 10), [u, k] = flight.path(e);
      c.x = flight.from.x + flight.dx * u; c.y = flight.from.y + flight.dy * u; c.k = k;
      if (t === 1) { Object.assign(c, flight.end); flight = null; keepIn(clamp); }
      return !!flight;
    }
    if (hold) {
      const asked = hold.k + (hold.spread ? Math.log2(hold.now / hold.spread) : 0);
      c.k = soft(asked, widest(), near(hold.x, hold.y));
      pin(hold.x, hold.y, hold.px, hold.py);
      keepIn(soft);
      return true;
    }
    let moving = false;
    if (zoom) {
      const gx = c.fromX(zoom.px), gy = c.fromY(zoom.py);
      c.k += (zoom.k - c.k) * toward(dt, ZOOM);
      if (Math.abs(zoom.k - c.k) < 0.002) c.k = zoom.k;
      pin(gx, gy, zoom.px, zoom.py);
      if (c.k === zoom.k) zoom = null; else moving = true;
    } else {
      const k = c.clampZoom(c.k);
      if (Math.abs(k - c.k) > 0.002) { c.k += (k - c.k) * toward(dt, 0.2); moving = true; }
    }
    if (glide) {
      const f = toward(dt, GLIDE), s = scale();
      c.x -= (glide.vx * GLIDE * f) / s; c.y += (glide.vy * GLIDE * f) / s;
      glide.vx *= 1 - f; glide.vy *= 1 - f;
      if (Math.hypot(glide.vx, glide.vy) < 6) glide = null; else moving = true;
    }
    for (const [a, [lo, hi]] of [['x', xs()], ['y', ys()]]) {
      const v = clamp(c[a], lo, hi), off = v - c[a];
      if (Math.abs(off) * scale() < 0.3) { c[a] = v; continue; }
      c[a] += off * toward(dt, SPRING);
      moving = true;
    }
    return moving;
  };
  return c;
}
