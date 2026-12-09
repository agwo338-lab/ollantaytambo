// Compass and minimap, top right. The map is the scene itself, drawn once
// from straight above with the baked lighting (after each group loads) into
// an image; each frame the image is turned so that the way the player faces
// is up, and the compass letters ride the rim.
import * as THREE from 'three';

const SPAN = 1536; // m of ground in the map image, centred on the town
const PIXELS = 2048; // its size in pixels (0.75 m a pixel)
const VIEW = 180; // m across the shown disc while walking
const FLYING_VIEW = 420; // and while flying
const LETTERS = [['N', 0], ['E', 90], ['S', 180], ['W', 270]];
const POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

export function createMinimap(el) {
  const canvas = document.createElement('canvas');
  el.append(canvas);
  const heading = document.createElement('div');
  heading.className = 'heading';
  el.append(heading);
  const ctx = canvas.getContext('2d');
  let image = null;
  let view = VIEW;
  let lastText = '';

  return {
    /**
     * Draws the scene from above into the map image. `show(true)` makes every
     * tile draw its full mesh, `show(false)` restores the viewer's culling.
     */
    snapshot(renderer, scene, show) {
      const target = new THREE.WebGLRenderTarget(PIXELS, PIXELS, { depthBuffer: true });
      target.texture.colorSpace = THREE.SRGBColorSpace; // the same pixels as on screen
      const h = SPAN / 2;
      const top = new THREE.OrthographicCamera(-h, h, h, -h, 10, 6000);
      top.position.set(0, 5000, 0);
      top.up.set(0, 0, -1); // north up
      top.lookAt(0, 0, 0);
      top.updateMatrixWorld();
      show(true);
      renderer.setRenderTarget(target);
      renderer.render(scene, top);
      renderer.setRenderTarget(null);
      show(false);
      const pixels = new Uint8Array(PIXELS * PIXELS * 4);
      renderer.readRenderTargetPixels(target, 0, 0, PIXELS, PIXELS, pixels);
      target.dispose();
      // Rows come bottom first.
      const data = new ImageData(PIXELS, PIXELS);
      const row = PIXELS * 4;
      for (let r = 0; r < PIXELS; r++) data.data.set(pixels.subarray(r * row, (r + 1) * row), (PIXELS - 1 - r) * row);
      image ??= document.createElement('canvas');
      image.width = image.height = PIXELS;
      image.getContext('2d').putImageData(data, 0, 0);
    },

    update(x, z, yaw, flying) {
      const dpr = Math.min(window.devicePixelRatio, 2);
      const size = el.clientWidth;
      if (canvas.width !== Math.round(size * dpr)) canvas.width = canvas.height = Math.round(size * dpr);
      const R = canvas.width / 2;
      // Compass bearing of the view: yaw turns to the left, from north.
      const bearing = ((-yaw * 180) / Math.PI % 360 + 360) % 360;
      view += ((flying ? FLYING_VIEW : VIEW) - view) * 0.08;

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.save();
      ctx.beginPath();
      ctx.arc(R, R, R - 1, 0, Math.PI * 2);
      ctx.fillStyle = '#1b1712';
      ctx.fill();
      ctx.clip();
      if (image) {
        const k = (2 * R) / view; // canvas pixels per metre
        const m = SPAN / PIXELS; // metres per image pixel
        ctx.translate(R, R);
        ctx.rotate((-bearing * Math.PI) / 180);
        ctx.scale(k * m, k * m);
        ctx.drawImage(image, -(x + SPAN / 2) / m, -(z + SPAN / 2) / m);
      }
      ctx.restore();

      // The player: an arrowhead pointing the way they face, always up.
      ctx.setTransform(dpr, 0, 0, dpr, R, R);
      ctx.beginPath();
      ctx.moveTo(0, -7); ctx.lineTo(5, 5); ctx.lineTo(0, 2.5); ctx.lineTo(-5, 5); ctx.closePath();
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = '#000a';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fill();

      // Rim and compass letters.
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.beginPath();
      ctx.arc(R, R, R - dpr, 0, Math.PI * 2);
      ctx.strokeStyle = '#e8c88aaa';
      ctx.lineWidth = 1.5 * dpr;
      ctx.stroke();
      ctx.font = `600 ${12 * dpr}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const [letter, b] of LETTERS) {
        const a = ((b - bearing) * Math.PI) / 180;
        const r = R - 10 * dpr;
        const px = R + Math.sin(a) * r, py = R - Math.cos(a) * r;
        ctx.lineWidth = 3 * dpr;
        ctx.strokeStyle = '#000b';
        ctx.strokeText(letter, px, py);
        ctx.fillStyle = letter === 'N' ? '#e8c88a' : '#fff';
        ctx.fillText(letter, px, py);
      }

      const text = `${Math.round(bearing) % 360}° ${POINTS[Math.round(bearing / 45) % 8]}`;
      if (text !== lastText) heading.textContent = lastText = text;
    },
  };
}
