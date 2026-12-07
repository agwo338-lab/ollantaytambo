// DOM input for the player: pointer-lock mouse look, keyboard, wheel.
//
//   WASD / arrows   move              Space        jump; double-tap: fly
//   double-tap W    sprint            Shift        sneak / fly down
//   mouse wheel     flight speed      Esc          release the mouse
//
// Call engage() from a click to capture the mouse. Where the browser refuses
// pointer lock (some embedded frames), it falls back to drag-to-look.
//
// Ctrl is not used for sprint (Minecraft's default) because Ctrl+W closes the
// browser tab.

import { PLAYER, pressJump } from './physics.js';

const KEYS = {
  KeyW: 'forward', ArrowUp: 'forward',
  KeyS: 'back', ArrowDown: 'back',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  Space: 'up',
  ShiftLeft: 'down', ShiftRight: 'down',
};

export class PlayerControls {
  constructor(player, element) {
    this.player = player;
    this.element = element;
    this.input = { forward: false, back: false, left: false, right: false, up: false, down: false };
    this.active = false; // receiving input (pointer locked, or drag fallback)
    this.dragMode = false;
    this.sensitivity = 0.0022;
    this.lastForwardPress = -Infinity;
    this.onActiveChange = () => {};

    element.addEventListener('click', () => { if (!this.active) this.engage(); });
    document.addEventListener('pointerlockchange', () => {
      const locked = document.pointerLockElement === element;
      if (locked) this.dragMode = false;
      if (!this.dragMode) this.#setActive(locked);
    });
    document.addEventListener('pointerlockerror', () => this.#fallBack());
    document.addEventListener('mousemove', (e) => this.#look(e));
    document.addEventListener('keydown', (e) => this.#key(e, true));
    document.addEventListener('keyup', (e) => this.#key(e, false));
    element.addEventListener('wheel', (e) => this.#wheel(e), { passive: false });
  }

  engage() {
    if (this.dragMode) { this.#setActive(true); return; }
    try {
      const request = this.element.requestPointerLock();
      if (request && request.catch) request.catch(() => this.#fallBack());
    } catch {
      this.#fallBack();
    }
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
    const f = e.deltaY < 0 ? 1.25 : 0.8;
    p.flyScale = Math.min(PLAYER.maxFlyScale, Math.max(PLAYER.minFlyScale, p.flyScale * f));
  }
}
