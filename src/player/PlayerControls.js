// DOM input for the player: pointer-lock mouse look, keyboard, wheel.
//
//   WASD / arrows   move              Space        jump; double-tap: fly
//   F, double-tap W sprint            Ctrl, Shift  crouch / fly down
//   mouse wheel     flight speed      Esc          release the mouse
//
// Call engage() from a click to capture the mouse. Where the browser refuses
// pointer lock (some embedded frames), it falls back to drag-to-look.
//
// Browsers (notably Chrome) occasionally report a single mousemove with a huge
// bogus movement under pointer lock, which made the view jump. Raw
// (unaccelerated) input avoids it where supported, and outliers are dropped.
//
// Ctrl crouches. Browsers do not let a page catch Ctrl+W, which closes the
// tab, so main.js asks before the page is left while the mouse is captured.

import { PLAYER, pressJump } from './physics.js';

const KEYS = {
  KeyW: 'forward', ArrowUp: 'forward',
  KeyS: 'back', ArrowDown: 'back',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  Space: 'up',
  ShiftLeft: 'down', ShiftRight: 'down',
  ControlLeft: 'down', ControlRight: 'down',
  KeyF: 'sprint',
};

export class PlayerControls {
  constructor(player, element) {
    this.player = player;
    this.element = element;
    this.input = { forward: false, back: false, left: false, right: false, up: false, down: false, sprint: false };
    this.active = false; // receiving input (pointer locked, or drag fallback)
    this.dragMode = false;
    this.sensitivity = 0.00187;
    this.maxMovement = 200; // px per event; larger is treated as a glitch
    this.skipMoves = 0;
    this.lastForwardPress = -Infinity;
    this.onActiveChange = () => {};
    this.onFlySpeed = () => {};

    element.addEventListener('click', () => { if (!this.active) this.engage(); });
    this.everLocked = false; // a lock has worked in this page
    this.lastExit = -Infinity; // when the lock last ended
    this.retry = 0;
    document.addEventListener('pointerlockchange', () => {
      const locked = document.pointerLockElement === element;
      if (locked) { this.dragMode = false; this.everLocked = true; this.skipMoves = 2; }
      else this.lastExit = performance.now();
      if (!this.dragMode) this.#setActive(locked);
    });
    document.addEventListener('pointerlockerror', () => this.#failed());
    document.addEventListener('mousemove', (e) => this.#look(e));
    document.addEventListener('keydown', (e) => this.#key(e, true));
    document.addEventListener('keyup', (e) => this.#key(e, false));
    element.addEventListener('wheel', (e) => this.#wheel(e), { passive: false });
  }

  engage() {
    if (this.dragMode) { this.#setActive(true); return; }
    // Browsers refuse a new lock for about a second after the user left
    // one with Esc: wait that out (the click's activation lasts longer).
    clearTimeout(this.retry);
    const wait = this.lastExit + 1300 - performance.now();
    if (wait > 0) { this.retry = setTimeout(() => this.#request(), wait); return; }
    this.#request();
  }

  #request() {
    if (document.pointerLockElement === this.element) return;
    const plain = () => {
      try {
        const request = this.element.requestPointerLock();
        if (request && request.catch) request.catch(() => this.#failed());
      } catch {
        this.#failed();
      }
    };
    let raw;
    try {
      raw = this.element.requestPointerLock({ unadjustedMovement: true });
    } catch {
      plain();
      return;
    }
    // Browsers without raw input reject with NotSupportedError: retry plainly.
    if (raw && raw.catch) raw.catch((err) => (err && err.name === 'NotSupportedError' ? plain() : this.#failed()));
  }

  /**
   * A lock request failed. Once a lock has worked in this page the failure
   * is passing (too soon after Esc, focus elsewhere): stay released, and the
   * next click tries again. Only a page that has never locked falls back to
   * dragging to look.
   */
  #failed() {
    if (this.everLocked) { this.#setActive(false); return; }
    this.#fallBack();
  }

  /** Releases the mouse, e.g. before opening another page. */
  disengage() {
    if (document.pointerLockElement === this.element) document.exitPointerLock();
    else this.#setActive(false);
  }

  #fallBack() {
    this.dragMode = true;
    this.#setActive(true);
  }

  #setActive(active) {
    if (active === this.active) return;
    this.active = active;
    if (!active) for (const k in this.input) this.input[k] = false;
    this.onActiveChange(active, this.dragMode);
  }

  #look(e) {
    if (!this.active) return;
    // In drag mode, look only while the left button is held.
    if (this.dragMode && !(e.buttons & 1)) return;
    // The first events after locking can carry the cursor's jump to centre.
    if (this.skipMoves > 0) { this.skipMoves--; return; }
    if (Math.abs(e.movementX) > this.maxMovement || Math.abs(e.movementY) > this.maxMovement) return;
    const p = this.player;
    p.yaw -= e.movementX * this.sensitivity;
    p.pitch -= e.movementY * this.sensitivity;
    const lim = Math.PI / 2 - 0.01;
    p.pitch = Math.max(-lim, Math.min(lim, p.pitch));
  }

  #key(e, down) {
    if (this.dragMode && this.active && down && e.code === 'Escape') {
      this.#setActive(false);
      return;
    }
    const action = KEYS[e.code];
    if (!action || !this.active) return;
    e.preventDefault();
    if (down && !e.repeat) {
      if (action === 'up') pressJump(this.player, e.timeStamp);
      if (action === 'forward') {
        if (e.timeStamp - this.lastForwardPress < PLAYER.doubleTapMs) this.player.sprinting = true;
        this.lastForwardPress = e.timeStamp;
      }
    }
    this.input[action] = down;
  }

  #wheel(e) {
    if (!this.active) return;
    e.preventDefault();
    const p = this.player;
    const f = e.deltaY < 0 ? 1.375 : 1 / 1.375; // 37.5 % a notch
    p.flyScale = Math.min(PLAYER.maxFlyScale, Math.max(PLAYER.minFlyScale, p.flyScale * f));
    this.onFlySpeed(p.flyScale);
  }
}
