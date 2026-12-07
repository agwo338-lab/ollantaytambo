import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPlayer, pressJump, stepPlayer } from '../src/player/physics.js';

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

test('descending onto the ground while flying lands the player', () => {
  const p = createPlayer({ y: 3 });
  p.flying = true;
  run(p, { ...none, down: true }, 2);
  assert.equal(p.flying, false);
  assert.equal(p.position.y, 0);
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
