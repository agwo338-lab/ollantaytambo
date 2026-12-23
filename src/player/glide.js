// The flight to a place looked at (E): a smooth arc over whatever stands
// between, that slows down in front of the place and leaves the player
// hovering there, looking at it. Pure functions of the ground's heights, like
// physics.js; main.js puts the player on it.

export const GLIDE = {
  short: 400, // m before the place it ends …
  above: 170, // … and over the ground there
  over: 220, // m, least height over the ground on the way
  climb: 0.1, // least height of the arc, as a share of the way (up to `crest`)
  crest: 1600, // m
  steps: 160, // samples of the ground
  seconds: [5, 34], // a flight's length, for no way at all and for one of `long` metres
  long: 34000, // m
  look: 0.16, // share of the way by which the view has turned into the flight, and from whose mirror it turns to the place
  ahead: 16, // s before its end from which the place is loaded
  dip: -0.16, // rad, the view's pitch on the way
};

const smooth = (t) => { const x = Math.min(1, Math.max(0, t)); return x * x * x * (x * (6 * x - 15) + 10); };
const mix = (a, b, t) => a + (b - a) * t;
const turn = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;

/**
 * @param from { x, y, z, yaw, pitch }: the player's feet and view
 * @param place { x, z }
 * @param heightAt (x, z) => ground height, or null where unknown
 * @returns { duration, end { x, y, z }, at(seconds) → { x, y, z, yaw, pitch } }
 */
export function planGlide(from, place, heightAt) {
  const G = GLIDE, dx = place.x - from.x, dz = place.z - from.z, D = Math.hypot(dx, dz) || 1, ux = dx / D, uz = dz / D;
  // Nearer than it would stop, it only rises to look from where it is.
  const way = Math.max(0, D - G.short), end = { x: from.x + ux * way, z: from.z + uz * way };
  const foot = heightAt(place.x, place.z) ?? from.y, endGround = heightAt(end.x, end.z) ?? foot;
  end.y = Math.max(foot, endGround) + G.above;
  // Up steeply, level, and down: 0 at both ends, 1 between.
  const arc = (s) => 1 - Math.abs(2 * s - 1) ** 4;
  let lift = Math.min(G.crest, G.climb * way);
  for (let i = 1; i < G.steps; i++) {
    const s = i / G.steps, g = heightAt(mix(from.x, end.x, s), mix(from.z, end.z, s));
    // Close to the ends the arc has no height to give: there it asks for less.
    if (g !== null) lift = Math.max(lift, (g + G.over * Math.min(1, arc(s) * 2) - mix(from.y, end.y, s)) / Math.max(0.25, arc(s)));
  }
  const heading = Math.atan2(-dx, -dz), last = Math.atan2(foot + 10 - end.y, Math.max(60, Math.hypot(place.x - end.x, place.z - end.z)));
  const duration = mix(G.seconds[0], G.seconds[1], Math.min(1, way / G.long) ** 0.6);
  return {
    duration, end,
    at(seconds) {
      const t = Math.min(1, Math.max(0, seconds / duration)), s = smooth(t);
      const into = smooth(t / (2 * G.look)), out = smooth((t - 1 + 2 * G.look) / (2 * G.look));
      return {
        x: mix(from.x, end.x, s), y: mix(from.y, end.y, s) + lift * arc(s), z: mix(from.z, end.z, s),
        yaw: turn(from.yaw, heading, into), pitch: mix(mix(from.pitch, way > 1500 ? G.dip : last, into), last, out),
      };
    },
  };
}
