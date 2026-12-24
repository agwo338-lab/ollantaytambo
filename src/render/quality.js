// How finely the scene is drawn, fitted to the machine. When frames run long
// the picture goes down a ladder: first fewer pixels, which also bring each
// tile's simplified levels nearer in step (src/main.js, placeTile), then
// shapes simplified a little sooner than the pixels would hide. It climbs
// back when there is headroom. The step a machine settles on is kept for its
// next visit, so a slow one does not begin each time with a minute of
// stutter; a machine that went far down also gets no multisampling then,
// which costs integrated graphics the most and cannot be changed while the
// page is open.
//
// G goes round Auto, Low and High (?quality=auto|low|high sets it as well).

// res: pixels against the screen's, across; detail: the levels' distances,
// and how far small things are drawn, against what the pixels ask for.
const LADDER = [
  { res: 1, detail: 1 },
  { res: 0.9, detail: 1 },
  { res: 0.8, detail: 0.9 },
  { res: 0.7, detail: 0.8 },
  { res: 0.6, detail: 0.7 },
  { res: 0.5, detail: 0.55 },
];
const LOW = 4, ROUGH = 3; // the step of Low; from ROUGH on, no multisampling at the next visit
const SLOW = 24, FAST = 14; // ms a frame
const KEY = 'quality';

export function createQuality() {
  const params = new URLSearchParams(location.search);
  const fixed = params.get('res') === 'fixed';
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { /* no storage */ }
  let mode = params.get('quality') ?? (fixed ? 'high' : saved.mode) ?? 'auto';
  if (!['auto', 'low', 'high'].includes(mode)) mode = 'auto';
  if (fixed && mode === 'auto') mode = 'high';
  const startOf = () => (mode === 'high' ? 0 : mode === 'low' ? LOW : Math.min(LADDER.length - 1, Math.max(0, saved.step | 0)));
  let at = startOf();
  const q = {
    fixed,
    smooth: mode === 'high' || (mode === 'auto' && !saved.rough),
    get step() { return LADDER[at]; },
    get mode() { return mode; },
    /** On Low, chosen or come down to, rivers stand still, and with them the picture while nobody moves. */
    get still() { return at >= LOW; },
    onChange: () => {},
    /** Auto, Low, High in turn; returns what to tell the player. */
    next() {
      if (fixed) return 'Graphics: fixed by the address';
      mode = { auto: 'low', low: 'high', high: 'auto' }[mode];
      if (mode === 'auto') saved = {};
      set(startOf());
      keep();
      frames = time = fast = 0; full = Infinity; held = 0;
      return { auto: 'Graphics: auto', low: 'Graphics: low', high: 'Graphics: high' }[mode];
    },
    frame,
  };
  function keep() {
    if (fixed) return;
    try { localStorage.setItem(KEY, JSON.stringify({ mode, step: saved.step, rough: saved.rough })); } catch { /* no storage */ }
  }
  function set(step) {
    if (step === at) return;
    at = step;
    q.onChange();
  }

  // Measured over half a second at a time. Each change reallocates the
  // drawing buffer (a hitch, and the image sharpens or softens), so it
  // changes rarely: down after a slow half second, up only after 4 s of fast
  // frames, and never up within 10 s of going down.
  let frames = 0, time = 0, fast = 0, hold = 0, held = 0, full = Infinity;
  function frame(dt) {
    if (mode !== 'auto') return;
    // A pause (a hidden tab) is not a slow machine.
    if (dt > 3) { frames = time = 0; return; }
    frames++; time += dt;
    if (time < 0.5) return;
    const ms = (time / frames) * 1000, now = performance.now();
    frames = time = 0;
    let to = at;
    if (ms > SLOW) {
      fast = 0;
      if (at === 0) full = ms;
      if (now < held) return;
      hold = now + 10000;
      if (at < LADDER.length - 1) to = at + 1;
      // Drawing less helps only where drawing is the limit. When the last
      // step is no faster than the first was (a display or a battery saver
      // capped at 30 Hz, a busy processor), the sharpness comes back and
      // stays for five minutes.
      else if (ms > 0.9 * full) { to = 0; held = now + 300000; }
    } else if (ms < FAST && now > hold) {
      if (++fast >= 8) { to = Math.max(0, at - 1); fast = 0; }
    } else fast = 0;
    if (to === at) return;
    set(to);
    // Back at the top, the slowness was passing: smoothing gets another try.
    saved = { mode, step: to, rough: to >= ROUGH || (to > 0 && !!saved.rough) };
    keep();
  }
  return q;
}
