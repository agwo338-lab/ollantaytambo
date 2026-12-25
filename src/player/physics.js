// Player movement, modelled on Minecraft's walking and creative flight.
// Pure functions over plain objects, so it can be unit-tested without a DOM.
//
// Flight: horizontal movement follows the view's yaw only (looking down does
// not make you descend); Space rises, Shift sinks, and with neither held the
// altitude stays where it is. Double-tap Space toggles flight, and only that
// ends it: unlike Minecraft, touching the ground does not land you, you
// skim over it. Flight passes through walls but not through the ground;
// where flight ends inside a wall the caller moves the player out
// (main.js). The flight speed set with the wheel holds while a movement key
// is held and returns to 1 as soon as they are all let go, or flight ends.
//
// Crouching (Ctrl or Shift on the ground) slows the walk, lowers the eye and
// passes low doors (the caller tests sideways moves at crouchHeight).
//
// Travel: away from the sites (in a region's corridor) flight speeds up with
// the height above the ground (flightBoost), so that the 30 km between two
// sites take a minute or two rather than an hour; the caller passes the
// factor to stepPlayer.

export const PLAYER = {
  eyeHeight: 1.6,
  crouchDrop: 0.55, // m the eye lowers when crouching
  crouchHeight: 1.2, // m: under the villages' doors, 1.25 m high
  crouchResponse: 12,
  walkSpeed: 4.3,
  sprintSpeed: 5.6,
  sneakSpeed: 1.3,
  flySpeed: 11,
  flySprintSpeed: 22,
  flyVerticalSpeed: 8,
  gravity: 24,
  jumpHeight: 1.25,
  stepHeight: 0.6,
  radius: 0.25, // m: about half a shoulder breadth, so the 0.7 m gates of block 7 pass
  height: 1.7, // m: a little over the eye, and under the lintels of doors about 1.7 m high
  doubleTapMs: 300,
  // Response rates (1/s) for velocity smoothing.
  groundResponse: 14,
  airResponse: 3,
  flyResponse: 5,
  flyVerticalResponse: 20,
  minFlyScale: 0.25,
  maxFlyScale: 50, // 5000 %
  // Flight boost away from the sites: one more times the flight speed for
  // every `boostHeight` m above the ground, up to `maxBoost`, reached over
  // `boostRamp` m beyond a site's near region (none within it).
  boostHeight: 40,
  maxBoost: 12,
  boostRamp: 1500,
};

/** The flight speed's factor: the wheel's scale times the boost, up to the wheel's own maximum. */
export function flightScale(flyScale, boost) {
  return Math.max(flyScale, Math.min(flyScale * boost, PLAYER.maxFlyScale));
}

/**
 * The flight speed factor at `clearance` m above the ground and `away` m
 * from the nearest site's near region (0 inside it): 1 near the sites and
 * close to the ground, growing with the height above it out in the open.
 */
export function flightBoost(clearance, away) {
  const ramp = Math.min(1, Math.max(0, away / PLAYER.boostRamp));
  const byHeight = Math.min(PLAYER.maxBoost, Math.max(1, clearance / PLAYER.boostHeight));
  return 1 + (byHeight - 1) * ramp;
}

export function createPlayer({ x = 0, y = 0, z = 0, yaw = 0, pitch = 0 } = {}) {
  return {
    position: { x, y, z }, // feet
    velocity: { x: 0, y: 0, z: 0 },
    yaw,
    pitch,
    flying: false,
    sprinting: false,
    onGround: false,
    flyScale: 1,
    flyMoved: false, // a movement key held since the flight speed was last set back
    crouch: 0, // 0 standing … 1 crouched
    lastJumpPress: -Infinity,
  };
}

/** Space pressed (not a key repeat). Double-tap toggles flight. */
export function pressJump(state, timeMs) {
  if (timeMs - state.lastJumpPress < PLAYER.doubleTapMs) {
    state.flying = !state.flying;
    state.velocity.y = 0;
    if (!state.flying) { state.flyScale = 1; state.flyMoved = false; }
    state.lastJumpPress = -Infinity;
    return true;
  }
  state.lastJumpPress = timeMs;
  return false;
}

const approach = (v, target, rate, dt) => v + (target - v) * (1 - Math.exp(-rate * dt));

/**
 * A walker's move among walls: the body is a disc of radius `r` that is pushed
 * out of every wall it touches, square to that wall. So it slides along walls
 * at any bearing, and round the corner of a door it meets off centre.
 * @param walls flat array, six numbers a wall piece: its ends (ax, az, bx, bz)
 *   and the horizontal direction its open side faces (nx, nz). A piece holds
 *   the body only from that side, so that nobody is locked inside a wall.
 * @returns [dx, dz] the move that is possible
 */
export function slideMove(x, z, dx, dz, walls, r = PLAYER.radius) {
  // The deepest the disc at (px, pz) reaches into a wall, and the way out.
  const out = { depth: 0, x: 0, z: 0 };
  const touch = (px, pz) => {
    out.depth = 0;
    for (let i = 0; i < walls.length; i += 6) {
      const ax = walls[i], az = walls[i + 1], ex = walls[i + 2] - ax, ez = walls[i + 3] - az;
      if ((px - ax) * walls[i + 4] + (pz - az) * walls[i + 5] <= 0) continue;
      const t = Math.min(1, Math.max(0, ((px - ax) * ex + (pz - az) * ez) / (ex * ex + ez * ez || 1)));
      const cx = px - ax - ex * t, cz = pz - az - ez * t, d = Math.hypot(cx, cz);
      if (r - d <= out.depth || d < 1e-9) continue;
      out.depth = r - d; out.x = cx / d; out.z = cz / d;
    }
    return out.depth;
  };
  const before = touch(x, z);
  // Steps shorter than the body, so that no thin wall is passed over.
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (r * 0.4)));
  let px = x, pz = z;
  for (let s = 0; s < steps; s++) {
    let qx = px + dx / steps, qz = pz + dz / steps;
    for (let k = 0; k < 8 && touch(qx, qz) > 1e-5; k++) { qx += out.x * out.depth; qz += out.z * out.depth; }
    // A gap narrower than the body: stay in front of it.
    if (touch(qx, qz) > Math.max(1e-3, before)) break;
    px = qx; pz = qz;
  }
  return [px - x, pz - z];
}

/**
 * Advance the player by dt seconds.
 * @param input {forward, back, left, right, up, down}
 * @param groundAt (x, z, fromY) => ground height below fromY, or null
 * @param bounds {minX, maxX, minZ, maxZ, maxY}
 * @param collide optional (x, y, z, dx, dz) => [dx, dz]: what is possible of a
 *   horizontal move from feet position (x, y, z) among solid obstacles, the
 *   slide along them included (slideMove).
 * @param boost flight speed factor (flightBoost), horizontal and vertical
 */
export function stepPlayer(state, input, dt, groundAt, bounds, collide = null, boost = 1) {
  const p = state.position, v = state.velocity;

  // Wish direction on the horizontal plane, from yaw only.
  const fwd = (input.forward ? 1 : 0) - (input.back ? 1 : 0);
  const side = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (input.sprint && fwd > 0) state.sprinting = true;
  if (fwd <= 0) state.sprinting = false;
  const sin = Math.sin(state.yaw), cos = Math.cos(state.yaw);
  let wx = -sin * fwd + cos * side;
  let wz = -cos * fwd - sin * side;
  const wl = Math.hypot(wx, wz);
  if (wl > 0) { wx /= wl; wz /= wl; }

  if (state.flying) {
    const scale = flightScale(state.flyScale, boost);
    const speed = (state.sprinting ? PLAYER.flySprintSpeed : PLAYER.flySpeed) * scale;
    v.x = approach(v.x, wx * speed, PLAYER.flyResponse, dt);
    v.z = approach(v.z, wz * speed, PLAYER.flyResponse, dt);
    const vertical = (input.up ? 1 : 0) - (input.down ? 1 : 0);
    const vTarget = vertical * PLAYER.flyVerticalSpeed * Math.max(1, scale);
    v.y = approach(v.y, vTarget, PLAYER.flyVerticalResponse, dt);
    // Sticky altitude: once the keys are released and the residual velocity is
    // tiny, stop exactly rather than creeping.
    if (vertical === 0 && Math.abs(v.y) < 0.05) v.y = 0;
    // Back to the normal flight speed as soon as the movement keys are let go.
    if (wl > 0 || vertical !== 0) state.flyMoved = true;
    else if (state.flyMoved) {
      state.flyMoved = false;
      state.flyScale = 1;
    }
  } else {
    const speed = input.down ? PLAYER.sneakSpeed : state.sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
    const rate = state.onGround ? PLAYER.groundResponse : PLAYER.airResponse;
    v.x = approach(v.x, wx * speed, rate, dt);
    v.z = approach(v.z, wz * speed, rate, dt);
    if (state.onGround && input.up) {
      v.y = Math.sqrt(2 * PLAYER.gravity * PLAYER.jumpHeight);
      state.onGround = false;
    } else {
      v.y -= PLAYER.gravity * dt;
    }
  }

  state.crouch = approach(state.crouch, !state.flying && input.down ? 1 : 0, PLAYER.crouchResponse, dt);

  const wasOnGround = state.onGround;
  let dx = v.x * dt, dz = v.z * dt;
  // Walls stop the walker only: flight passes through them.
  if (collide && !state.flying && (dx || dz)) {
    const [mx, mz] = collide(p.x, p.y, p.z, dx, dz);
    // The speed into the wall is lost, the speed along it kept.
    if (mx !== dx || mz !== dz) {
      const k = dt > 0 ? Math.min(1, Math.hypot(dx, dz) / (Math.hypot(mx, mz) || 1)) / dt : 0;
      v.x = mx * k; v.z = mz * k;
    }
    dx = mx; dz = mz;
  }
  p.x = Math.min(bounds.maxX, Math.max(bounds.minX, p.x + dx));
  p.z = Math.min(bounds.maxZ, Math.max(bounds.minZ, p.z + dz));
  p.y = Math.min(bounds.maxY, p.y + v.y * dt);

  // Ground contact. While walking downhill, stay glued to the slope instead of
  // launching off it.
  // Probe from above the feet by a step height plus enough to catch rising
  // slopes at any speed (but below door lintels); if that finds nothing, the
  // player has ended up inside terrain, so probe from the top of the world
  // and put them back on the surface.
  const climb = PLAYER.stepHeight + Math.hypot(v.x, v.z) * dt * 3;
  let ground = groundAt(p.x, p.z, p.y + climb);
  if (ground === null) {
    ground = groundAt(p.x, p.z, bounds.maxY);
    if (ground !== null && ground < p.y) ground = null; // genuinely off the edge
  }
  state.onGround = false;
  if (ground !== null) {
    const snap = !state.flying && wasOnGround && v.y <= 0 ? Math.hypot(v.x, v.z) * dt * 1.5 + 0.05 : 0;
    if (p.y <= ground + snap) {
      p.y = ground;
      if (v.y < 0) v.y = 0;
      state.onGround = true;
    }
  }
}
