// Compass and minimap, top right. The map is the scene itself, drawn from
// straight above with the baked lighting into a texture (after the required
// groups load, again when groups come or go, and when the area it covers
// moves), a few tiles a frame: begin, step. It stays on the GPU: each
// frame a disc in the corner of the screen samples it, turned so that the
// way the player faces is up. The compass letters, the rim and the player's
// arrow are drawn over it on a small 2D canvas.
import * as THREE from 'three';
import { screenTarget } from './render/programs.js';

const PIXELS = 2048; // its size in pixels (0.75 m a pixel at Ollantaytambo, 1 m at Machu Picchu)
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
  let view = VIEW;
  // The ground in the map texture: SPAN m square about (cx, cz), the active
  // site's origin in the drawn frame (setArea).
  let SPAN = 1536, cx = 0, cz = 0;
  let lastText = '';
  let box = null;
  window.addEventListener('resize', () => { box = null; });
  let drawn = '';

  // Mipmapped, so the wider flying view does not shimmer.
  const target = new THREE.WebGLRenderTarget(PIXELS, PIXELS, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, colorSpace: THREE.SRGBColorSpace });
  // The map being drawn, a few tiles a frame (begin, step), while the last one shows.
  let next = null;
  const clear = new THREE.Color();
  const batch = new THREE.Scene();
  batch.matrixWorldAutoUpdate = false;
  // From above the highest peak of any site's tile, down to below its lowest ground.
  const top = new THREE.OrthographicCamera(-SPAN / 2, SPAN / 2, SPAN / 2, -SPAN / 2, 10, 8000);
  top.up.set(0, 0, -1); // north up, east right

  // The disc: a quad whose fragments look up the map around the player.
  const uniforms = {
    map: { value: target.texture },
    ready: { value: 0 },
    centre: { value: new THREE.Vector2(0.5, 0.5) }, // the player, in map coordinates
    turn: { value: new THREE.Vector2(1, 0) }, // cos, sin of the bearing
    radius: { value: VIEW / 2 / SPAN }, // the disc's radius, in map coordinates
    edge: { value: 0.01 }, // antialiasing width, in disc radii
  };
  const disc = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    vertexShader: /* glsl */ `
      varying vec2 vP;
      void main() { vP = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D map;
      uniform float ready, radius, edge;
      uniform vec2 centre, turn;
      varying vec2 vP;
      void main() {
        float r = length(vP);
        if (r > 1.0) discard;
        // Screen up is the bearing: east = x cos b + y sin b, north = -x sin b + y cos b.
        vec2 en = vec2(vP.x * turn.x + vP.y * turn.y, -vP.x * turn.y + vP.y * turn.x);
        vec2 uv = centre + en * radius;
        vec3 ground = vec3(0.106, 0.09, 0.07); // #1b1712, beyond the map
        bool inside = all(greaterThanEqual(uv, vec2(0.0))) && all(lessThanEqual(uv, vec2(1.0)));
        vec4 c = vec4(ground, 1.0);
        if (ready > 0.5 && inside) c = texture2D(map, uv);
        gl_FragColor = vec4(c.rgb, 1.0 - smoothstep(1.0 - edge, 1.0, r));
        #include <colorspace_fragment>
      }`,
  }));
  disc.frustumCulled = false;
  const discScene = new THREE.Scene();
  discScene.add(disc);
  // An orthographic camera, not a bare Camera: the renderer rebuilds the
  // projection of every camera it draws with when the depth buffer is reversed.
  const discCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const size = new THREE.Vector2();
  // A finished map, drawn with the screen's programs and so in its encoding
  // (screenTarget), is decoded into the texture the disc reads, which the
  // GPU filters as light.
  const drawing = { map: { value: null } };
  const decode = new THREE.Mesh(disc.geometry, new THREE.ShaderMaterial({
    uniforms: drawing,
    depthTest: false,
    depthWrite: false,
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform sampler2D map;
      void main() { gl_FragColor = vec4(sRGBTransferEOTF(texelFetch(map, ivec2(gl_FragCoord.xy), 0)).rgb, 1.0); }`,
  }));
  decode.frustumCulled = false;
  const decodeScene = new THREE.Scene();
  decodeScene.add(decode);

  return {
    /**
     * Starts a new map: `span` m of ground centred on (x, z), drawn from the
     * `meshes` (hidden or not), after `scene` as it stands when that is given.
     */
    begin(renderer, x, z, span, meshes, scene = null) {
      next?.target.dispose();
      next = { target: screenTarget(PIXELS, PIXELS, { depthBuffer: true, generateMipmaps: false, minFilter: THREE.NearestFilter }), x, z, span, meshes, i: 0 };
      Object.assign(top, { left: -span / 2, right: span / 2, top: span / 2, bottom: -span / 2 });
      top.updateProjectionMatrix();
      top.position.set(x, 7000, z);
      top.lookAt(x, 0, z);
      top.updateMatrixWorld();
      const alpha = renderer.getClearAlpha();
      renderer.getClearColor(clear);
      renderer.setClearColor(0x1b1712, 1); // where nothing is loaded yet
      renderer.setRenderTarget(next.target);
      renderer.clear();
      renderer.setClearColor(clear, alpha);
      if (scene) renderer.render(scene, top);
      renderer.setRenderTarget(null);
    },

    /**
     * Draws the next tiles of the map begun, `count` of them or `bytes` of
     * vertices, whichever comes first (tiles not shown yet are uploaded by
     * it); the new map takes the old one's place with the last of them.
     */
    step(renderer, count, bytes) {
      if (!next) return;
      const from = next.i;
      for (let n = 0; next.i < next.meshes.length && next.i - from < count && n < bytes; next.i++) n += next.meshes[next.i].geometry.getAttribute('position').count * 32;
      const last = next.i >= next.meshes.length;
      const list = next.meshes.slice(from, next.i).filter((o) => !o.userData.gone), shown = list.map((o) => o.visible);
      for (const o of list) o.visible = true;
      batch.children = list;
      const { autoClear } = renderer;
      renderer.autoClear = false;
      renderer.setRenderTarget(next.target);
      renderer.render(batch, top);
      if (last) {
        drawing.map.value = next.target.texture;
        renderer.setRenderTarget(target);
        renderer.render(decodeScene, discCamera);
      }
      renderer.setRenderTarget(null);
      renderer.autoClear = autoClear;
      batch.children = [];
      list.forEach((o, i) => { o.visible = shown[i]; });
      if (!last) return;
      next.target.dispose();
      drawing.map.value = null;
      ({ x: cx, z: cz, span: SPAN } = next);
      uniforms.ready.value = 1;
      next = null;
    },

    /** Whether a map is being drawn. */
    get drawing() { return next !== null; },

    /** Draws the disc over the frame just rendered, then the compass on top. */
    draw(renderer, x, z, yaw, flying) {
      // The disc's place on the page, measured once and again on resizing:
      // reading it every frame forced the page's layout every frame.
      if (!box) { const r = el.getBoundingClientRect(); box = { px: el.clientWidth, left: r.left, top: r.top }; }
      const px = box.px;
      if (!px) { box = null; return; }
      const bearing = ((-yaw * 180) / Math.PI % 360 + 360) % 360;
      view += ((flying ? FLYING_VIEW : VIEW) - view) * 0.08;
      const b = (bearing * Math.PI) / 180;
      uniforms.centre.value.set(0.5 + (x - cx) / SPAN, 0.5 - (z - cz) / SPAN);
      uniforms.turn.value.set(Math.cos(b), Math.sin(b));
      uniforms.radius.value = view / 2 / SPAN;
      uniforms.edge.value = 2 / px;

      const rect = box;
      renderer.getSize(size);
      const autoClear = renderer.autoClear;
      renderer.autoClear = false;
      renderer.setViewport(rect.left, size.y - rect.top - px, px, px);
      renderer.render(discScene, discCamera);
      renderer.setViewport(0, 0, size.x, size.y);
      renderer.autoClear = autoClear;

      // The compass only changes with the bearing.
      const dpr = Math.min(window.devicePixelRatio, 2);
      const key = `${bearing.toFixed(1)}|${px}|${dpr}`;
      if (key === drawn) return;
      drawn = key;
      if (canvas.width !== Math.round(px * dpr)) canvas.width = canvas.height = Math.round(px * dpr);
      const R = canvas.width / 2;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);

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
      for (const [letter, at] of LETTERS) {
        const a = ((at - bearing) * Math.PI) / 180;
        const r = R - 10 * dpr;
        const lx = R + Math.sin(a) * r, ly = R - Math.cos(a) * r;
        ctx.lineWidth = 3 * dpr;
        ctx.strokeStyle = '#000b';
        ctx.strokeText(letter, lx, ly);
        ctx.fillStyle = letter === 'N' ? '#e8c88a' : '#fff';
        ctx.fillText(letter, lx, ly);
      }

      const text = `${Math.round(bearing) % 360}° ${POINTS[Math.round(bearing / 45) % 8]}`;
      if (text !== lastText) heading.textContent = lastText = text;
    },
  };
}
