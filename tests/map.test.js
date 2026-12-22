import test from 'node:test';
import assert from 'node:assert/strict';
import { createCamera } from '../src/map/camera.js';

const BOX = { west: -112, east: -28, north: 15, south: -70 };
const make = () => { const c = createCamera(BOX, () => 12); c.resize(1000, 600); c.jump(-72, -13, 9); return c; };
const rest = (c, each = () => {}) => { let n = 0; while (c.step(1 / 60)) { each(); assert.ok(++n < 1000, 'comes to rest'); } };

test('map: a zoom keeps the place under the cursor, at any frame rate', () => {
  const c = make(), x = c.fromX(830), y = c.fromY(90);
  c.zoomBy(1.5, 830, 90);
  rest(c, () => { assert.ok(Math.abs(c.toX(x) - 830) < 1e-6); assert.ok(Math.abs(c.toY(y) - 90) < 1e-6); });
  assert.ok(Math.abs(c.k - 10.5) < 1e-9);
});

test('map: past its limits the map resists and springs back', () => {
  const c = make();
  c.zoomBy(-10);
  rest(c);
  c.grab(500, 300); c.drag(2500, 300); c.step(1 / 60);
  assert.ok(c.fromX(0) < BOX.west);
  c.release(3000, 0);
  rest(c);
  assert.ok(c.fromX(0) > BOX.west - 0.5 / c.scale() && c.toX(BOX.east) >= 1000 - 0.5);
});

test('map: a flight is unbroken and ends where it was sent', () => {
  const c = make();
  c.fly(-70.6, -35, 8);
  let [x, y, k] = [c.x, c.y, c.k];
  rest(c, () => {
    // No frame moves the picture by more than a fraction of the window.
    assert.ok(Math.hypot(c.x - x, c.y - y) * c.scale() < 250 && Math.abs(c.k - k) < 0.2);
    [x, y, k] = [c.x, c.y, c.k];
  });
  assert.deepEqual([c.x, c.y, c.k], [-70.6, -35, 8]);
});
