import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPlayer, flightBoost, PLAYER, pressJump, slideMove, stepPlayer } from '../src/player/physics.js';
import { planGlide } from '../src/player/glide.js';
import { planRoute, roadGraph } from '../src/player/route.js';

const flat = (h) => () => h;
const bounds = { minX: -1e4, maxX: 1e4, minZ: -1e4, maxZ: 1e4, maxY: 1e4 };
const none = { forward: false, back: false, left: false, right: false, up: false, down: false };
const run = (p, input, seconds, ground = flat(0)) => {
  for (let t = 0; t < seconds; t += 1 / 60) stepPlayer(p, input, 1 / 60, ground, bounds);
};

test('double-tap Space toggles flight; slow taps do not', () => {
  const p = createPlayer();
  pressJump(p, 0);
  pressJump(p, 500);
  assert.equal(p.flying, false);
  pressJump(p, 700);
  assert.equal(p.flying, true);
  pressJump(p, 1000);
  pressJump(p, 1100);
  assert.equal(p.flying, false);
});

test('flight holds altitude when no vertical key is held', () => {
  const p = createPlayer({ y: 50 });
  p.flying = true;
  run(p, { ...none, up: true }, 1);
  const y = p.position.y;
  assert.ok(y > 50);
  run(p, none, 0.3);
  const settled = p.position.y;
  assert.ok(settled - y < 0.5, 'stops promptly');
  run(p, { ...none, forward: true }, 3);
  assert.equal(p.position.y, settled, 'altitude is exactly sticky');
});

test('looking down while flying forward does not change altitude', () => {
  const p = createPlayer({ y: 50 });
  p.flying = true;
  p.pitch = -1.2;
  run(p, { ...none, forward: true }, 2);
  assert.equal(p.position.y, 50);
  assert.ok(p.position.z < -10, 'moved north (yaw 0 faces -z)');
});

test('walking falls under gravity and lands on the ground', () => {
  const p = createPlayer({ y: 10 });
  run(p, none, 2);
  assert.equal(p.position.y, 0);
  assert.equal(p.onGround, true);
});

test('flying into the ground stops on it but keeps flying', () => {
  const p = createPlayer({ y: 3 });
  p.flying = true;
  run(p, { ...none, down: true }, 2);
  assert.equal(p.flying, true);
  assert.equal(p.position.y, 0);
  run(p, { ...none, up: true }, 0.5);
  assert.ok(p.position.y > 0.5, 'rises straight off the ground');
});

test('jump reaches roughly the configured height', () => {
  const p = createPlayer();
  run(p, none, 0.1);
  let peak = 0;
  for (let t = 0; t < 1; t += 1 / 120) {
    stepPlayer(p, { ...none, up: t === 0 }, 1 / 120, flat(0), bounds);
    peak = Math.max(peak, p.position.y);
  }
  assert.ok(peak > 1.1 && peak < 1.35, `peak ${peak}`);
});

test('a player left inside terrain is put back on the surface', () => {
  const p = createPlayer({ y: 5 });
  p.flying = true;
  // Ground at 100 m: the probe from just above the feet finds nothing.
  const ground = (x, z, fromY) => (fromY >= 100 ? 100 : null);
  stepPlayer(p, none, 1 / 60, ground, bounds);
  assert.equal(p.position.y, 100);
});

test('walls stop sideways movement and the player slides along them', () => {
  // A wall occupying x >= 5 (feet-level obstacle model: clip the move).
  const collide = (x, y, z, dx, dz) => [x + dx > 4.7 ? Math.max(0, 4.7 - x) : dx, dz];
  const p = createPlayer();
  p.yaw = -Math.PI / 4; // facing north-east
  for (let t = 0; t < 3; t += 1 / 60) stepPlayer(p, { ...none, forward: true }, 1 / 60, flat(0), bounds, collide);
  assert.ok(Math.abs(p.position.x - 4.7) < 1e-9, 'stopped at the wall');
  assert.ok(p.position.z < -5, 'kept moving along it');
});

test('the player slides along walls at any bearing, round door jambs, and never through', () => {
  const deg = Math.PI / 180;
  for (let turn = 0; turn < 360; turn += 23) {
    const c = Math.cos(turn * deg), s = Math.sin(turn * deg);
    const at = (u, v) => [u * c - v * s, u * s + v * c]; // the wall lies along u, its open side towards +v
    const piece = (a, b, n) => [...at(...a), ...at(...b), ...at(...n)];
    // A wall 0.6 m thick with a door 0.7 m wide round u = 0.
    const walls = [-1, 1].flatMap((k) => [
      ...piece([k * 0.35, 0], [k * 9, 0], [0, 1]), ...piece([k * 0.35, -0.6], [k * 9, -0.6], [0, -1]), ...piece([k * 0.35, 0], [k * 0.35, -0.6], [-k, 0]),
    ]);
    const walk = (from, heading, seconds) => {
      const [x, z] = at(...from), [hx, hz] = at(Math.sin(heading * deg), -Math.cos(heading * deg)); // 0: straight at the wall
      const p = createPlayer({ x, z, yaw: Math.atan2(-hx, -hz) });
      for (let t = 0; t < seconds; t += 1 / 60) stepPlayer(p, { ...none, forward: true }, 1 / 60, flat(0), bounds, (px, py, pz, dx, dz) => slideMove(px, pz, dx, dz, walls));
      return [p.position.x * c + p.position.z * s, -p.position.x * s + p.position.z * c];
    };
    const [u, v] = walk([1.5, 1], 50, 2);
    assert.ok(Math.abs(v - PLAYER.radius) < 0.01, `in the wall or off it: ${v}`);
    assert.ok(u > 1.5 + 0.7 * 2 * PLAYER.walkSpeed * Math.sin(50 * deg), `stuck at ${u}`);
    assert.ok(walk([0.25, 1], 0, 2)[1] < -2, 'caught on the jamb of a door met off centre');
    assert.ok(walk([-1, 1.3], 40, 2)[1] < -1, 'caught in a door entered aslant');
    assert.ok(Math.abs(walk([3, 1], 0, 2)[1] - PLAYER.radius) < 0.01, 'through the wall');
  }
});

test('flight speed holds while a movement key is held and returns to 1 when they are let go', () => {
  const p = createPlayer({ y: 50 });
  p.flying = true;
  p.flyScale = 4;
  run(p, none, 1);
  assert.equal(p.flyScale, 4, 'set at rest, kept until moving');
  run(p, { ...none, forward: true }, 1);
  assert.equal(p.flyScale, 4);
  run(p, none, 1 / 60);
  assert.equal(p.flyScale, 1, 'reset on the first frame without a key, while still coasting');
  assert.equal(p.position.y, 50);
});

test('boosted flight away from the sites is faster and still holds altitude exactly', () => {
  assert.equal(flightBoost(400, 0), 1, 'no boost inside a near region');
  assert.equal(flightBoost(10, 5000), 1, 'none close to the ground');
  const boost = flightBoost(400, 5000);
  assert.ok(boost > 5 && boost <= PLAYER.maxBoost);
  const p = createPlayer({ y: 500 });
  p.flying = true;
  for (let t = 0; t < 2; t += 1 / 60) stepPlayer(p, { ...none, forward: true }, 1 / 60, flat(100), bounds, null, boost);
  assert.equal(p.position.y, 500);
  assert.ok(-p.position.z > PLAYER.flySpeed * boost * 1.2, 'covers the boosted distance');
});

test('a flight to a place clears the mountains between and ends before it', () => {
  // A ridge of 1,600 m half way, a wall of 500 m close to the start, a valley floor at 2,000 m.
  const ground = (x) => 2000 + 1600 * Math.exp(-(((x - 15000) / 2500) ** 2)) + 500 * Math.exp(-(((x - 1500) / 500) ** 2));
  const g = planGlide({ x: 0, y: 2001, z: 0, yaw: 3, pitch: 0 }, { x: 30000, z: 0 }, ground);
  let last = 0;
  for (let i = 0; i <= 2000; i++) {
    const p = g.at((g.duration * i) / 2000);
    assert.ok(p.y >= ground(p.x) - 1e-6, `under the ground at x ${p.x}`);
    assert.ok(p.x >= last - 1e-9, 'turns back'); last = p.x;
  }
  const e = g.at(g.duration);
  assert.ok(Math.abs(e.x - 29600) < 1 && e.pitch < 0 && Math.abs(Math.sin(e.yaw) + 1) < 1e-6);
});

test('a flight along the roads keeps to them across a gap, over the ground, and turns gently', () => {
  // Two roads round a mountain, their ends 100 m apart; the straight way leads over its summit.
  const arc = (a, b) => Array.from({ length: 200 }, (_, i) => { const t = a + ((b - a) * i) / 199; return { x: -6000 * Math.cos(t), z: 6000 * Math.sin(t) }; });
  const graph = roadGraph([arc(0, Math.PI / 2 - 0.008), arc(Math.PI, Math.PI / 2 + 0.008)]);
  const ground = (x, z) => 3000 + 1500 * Math.exp(-((Math.hypot(x, z) / 2500) ** 2)) + 60 * Math.sin(x / 300);
  const from = { x: -6050, z: 0, y: ground(-6050, 0), yaw: 1, pitch: 0 }, place = { x: 6000, z: 0 };
  const g = planRoute(graph, from, place, ground);
  assert.ok(g && g.road > 18000);
  let last = g.at(0);
  assert.ok(Math.hypot(last.x - from.x, last.y - from.y, last.z - from.z) < 1 && Math.abs(last.yaw - 1) < 0.05);
  for (let t = 1 / 30; t < g.duration; t += 1 / 30) {
    const p = g.at(t), over = p.y - ground(p.x, p.z);
    assert.ok(over > (t < 8 ? -1e-6 : 50) && (t < 12 || over < 260), `${over.toFixed(0)} m over the ground at ${t.toFixed(1)} s`);
    if (t > 8 && t < g.duration - 4) assert.ok(Math.abs(Math.hypot(p.x, p.z) - 6000) < 40, 'off the road');
    assert.ok(Math.abs(p.yaw - last.yaw) * 30 < 0.5, 'jerks');
    last = p;
  }
  assert.ok(Math.hypot(last.x - 6000, last.z) < 340);
  assert.equal(planRoute(graph, from, { x: -9000, z: -3000 }, ground), null, 'no road leads there');
});
