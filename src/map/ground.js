// The map's ground: a few pictures of the relief (tools/map/), the finer over
// the coarser, drawn as textures. Each fades in as the zoom reaches it and
// towards its edges, and all were toned alike, so there is no step from one to
// the next. A picture is fetched and decoded when it first comes into view, off
// the main thread, and handed to the graphics card in strips, one a frame.
import SHEETS from './ground/sheets.json';

const URLS = import.meta.glob('./ground/*.avif', { eager: true, query: '?url', import: 'default' });
const STRIP = 256;        // rows uploaded a frame
const FADE = [0.17, 0.36]; // px of the screen to one of the sheet, between which it fades in
const FEATHER = 0.075;    // of the sheet's shorter side
const DEPTH = 2.2;        // the closest zoom: css px to one of the sheet

const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const feather = (s) => FEATHER * Math.min(s.east - s.west, s.north - s.south);
const inset = (s, x, y) => Math.min(x - s.west, s.east - x, s.north - y, y - s.south);

/** What is left of a box [west, south, east, north] outside another, in up to four boxes. */
function around([w, s, e, n], [w1, s1, e1, n1]) {
  const s2 = Math.max(s, s1), n2 = Math.min(n, n1);
  if (w1 >= e || e1 <= w || s2 >= n2) return [[w, s, e, n]];
  return [[w, s, e, s2], [w, n2, e, n], [w, s2, Math.min(e, w1), n2], [Math.max(w, e1), s2, e, n2]].filter(([a, b, c, d]) => a < c && b < d);
}

export const EXTENT = SHEETS[0];
export const GROUND_FILES = SHEETS.map((s) => URLS[`./ground/${s.id}.avif`]);
/** The closest zoom (log2 px per degree) the ground at a place bears: its finest sheet's, eased in from the sheet's edge. */
export function deepest(x, y) {
  let k = Math.log2(SHEETS[0].density * 5);
  for (const s of SHEETS.slice(1)) {
    const d = inset(s, x, y);
    if (d > 0) k = Math.max(k, k + (Math.log2(s.density * DEPTH) - k) * smooth(0, 1.5 * feather(s), d));
  }
  return k;
}

const VERTEX = `#version 300 es
uniform vec4 at, uv;
out vec2 p;
void main() {
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  p = mix(uv.xy, uv.zw, c);
  gl_Position = vec4(mix(at.xy, at.zw, c), 0., 1.);
}`;
// Enlarged, a sheet is read with a Catmull-Rom filter (Sigg and Hadwiger's
// way, in five samples, without the corners' small share), which keeps ridges round and sharp where the card's
// own would show the pixels' grid.
const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D map;
uniform vec2 size, soft;
uniform float alpha, enlarged, edged;
in vec2 p;
out vec4 colour;
vec3 rounded(vec2 q) {
  vec2 s = q * size, c = floor(s - .5) + .5, f = s - c;
  vec2 w0 = f * (-.5 + f * (1. - .5 * f)), w1 = 1. + f * f * (-2.5 + 1.5 * f), w2 = f * (.5 + f * (2. - 1.5 * f)), w3 = f * f * (-.5 + .5 * f);
  vec2 m = w1 + w2, a = (c - 1.) / size, b = (c + w2 / m) / size, d = (c + 2.) / size;
  vec4 t = vec4(textureLod(map, b, 0.).rgb, 1.) * m.x * m.y
    + vec4(textureLod(map, vec2(b.x, a.y), 0.).rgb, 1.) * m.x * w0.y + vec4(textureLod(map, vec2(b.x, d.y), 0.).rgb, 1.) * m.x * w3.y
    + vec4(textureLod(map, vec2(a.x, b.y), 0.).rgb, 1.) * w0.x * m.y + vec4(textureLod(map, vec2(d.x, b.y), 0.).rgb, 1.) * w3.x * m.y;
  return clamp(t.rgb / t.a, 0., 1.);
}
void main() {
  float a = alpha;
  if (edged > .5) { vec2 e = smoothstep(vec2(0.), soft, min(p, 1. - p)); a *= e.x * e.y; }
  colour = vec4((enlarged > .5 ? rounded(p) : texture(map, p).rgb) * a, a);
}`;

/** The ground on `canvas`; `redraw()` is called when a sheet has come in. */
export function createGround(canvas, redraw) {
  const sheets = SHEETS.map((s, i) => ({ ...s, url: GROUND_FILES[i], texture: null, state: 'none', strip: 0, shown: 0, first: i === 0 }));
  let gl, program, at = {};

  function start() {
    gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
    if (!gl) return;
    const shader = (type, code) => { const s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s); return s; };
    program = gl.createProgram();
    gl.attachShader(program, shader(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, shader(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(`map: ${gl.getProgramInfoLog(program)}`);
    gl.useProgram(program);
    at = Object.fromEntries(['at', 'uv', 'size', 'soft', 'alpha', 'enlarged', 'edged'].map((n) => [n, gl.getUniformLocation(program, n)]));
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    // The sea, where nothing has come in yet.
    gl.clearColor(0.24, 0.335, 0.4, 1);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  }
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); gl = null; });
  canvas.addEventListener('webglcontextrestored', () => {
    for (const s of sheets) Object.assign(s, { texture: null, state: 'none', shown: 0 });
    start(); redraw();
  });

  async function load(s) {
    s.state = 'loading';
    try {
      const file = await fetch(s.url);
      if (!file.ok) throw new Error(`${file.status} ${s.url}`);
      const picture = await createImageBitmap(await file.blob(), { colorSpaceConversion: 'none' });
      const strips = [];
      for (let y = 0; y < picture.height; y += STRIP) strips.push(createImageBitmap(picture, 0, y, picture.width, Math.min(STRIP, picture.height - y)));
      s.strips = await Promise.all(strips);
      s.width = picture.width; s.height = picture.height; s.strip = 0;
      picture.close();
      s.state = 'coming';
    } catch (e) {
      s.state = 'failed';
      console.warn(`map: ${s.id}:`, e);
    }
    redraw();
  }
  function upload(s) {
    if (!s.texture) {
      s.texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, s.texture);
      gl.texStorage2D(gl.TEXTURE_2D, 1 + Math.floor(Math.log2(Math.max(s.width, s.height))), gl.RGBA8, s.width, s.height);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    }
    gl.bindTexture(gl.TEXTURE_2D, s.texture);
    if (s.strip < s.strips.length) {
      const b = s.strips[s.strip];
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, STRIP * s.strip++, gl.RGBA, gl.UNSIGNED_BYTE, b);
      b.close();
    } else {
      gl.generateMipmap(gl.TEXTURE_2D);
      s.strips = null; s.state = 'ready';
    }
  }

  start();
  return {
    resize(w, h) { canvas.width = w; canvas.height = h; },
    /** Draws the camera's view, `dpr` px of the screen to one of its own; whether more is on its way. */
    draw(c, dt, dpr, still) {
      if (!gl) return false;
      const scale = c.scale(), view = { west: c.fromX(0), east: c.fromX(c.width), north: c.fromY(0), south: c.fromY(c.height) };
      let busy = false, wanted = [];
      for (const s of sheets) {
        const fade = s.first ? 1 : smooth(...FADE, (scale * dpr) / s.density);
        const seen = fade > 0 && s.west < view.east && s.east > view.west && s.south < view.north && s.north > view.south;
        if (!seen) { if (s.state === 'ready') s.shown = 0; continue; }
        wanted.push([s, fade]);
      }
      // Sheets hidden by a finer one over the whole view are neither loaded nor drawn.
      for (let i = wanted.length - 1; i > 0; i--) {
        const [s, fade] = wanted[i], f = feather(s);
        if (fade * s.shown === 1 && view.west > s.west + f && view.east < s.east - f && view.south > s.south + f && view.north < s.north - f) { wanted = wanted.slice(i); break; }
      }
      // First any sheet at all, then the finest.
      const waiting = wanted.map(([s]) => s).filter((s) => s.state === 'coming'), coming = wanted.some(([s]) => s.state === 'ready') ? waiting.at(-1) : waiting[0];
      if (coming) { upload(coming); busy = true; }
      for (const [s] of wanted) if (s.state === 'none') load(s);

      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      const X = (x) => (2 * c.toX(x)) / c.width - 1, Y = (y) => 1 - (2 * c.toY(y)) / c.height;
      const ready = wanted.filter(([s]) => s.state === 'ready');
      for (const [s] of ready) if (s.shown < 1) { s.shown = still ? 1 : Math.min(1, s.shown + dt / 0.25); busy ||= s.shown < 1; }
      ready.forEach(([s, fade], i) => {
        // The widest sheet is the map's own edge: nothing lies under it.
        const W = s.east - s.west, H = s.north - s.south, f = s.first ? 1e-6 : feather(s);
        gl.uniform2f(at.size, s.width, s.height);
        gl.uniform2f(at.soft, f / W, f / H);
        gl.uniform1f(at.alpha, fade * s.shown);
        gl.uniform1f(at.enlarged, scale * dpr > s.density ? 1 : 0);
        gl.bindTexture(gl.TEXTURE_2D, s.texture);
        // Only the part in view, so that the corners stay exact far in, and
        // round what a finer sheet covers, so that few pixels are drawn twice.
        const over = ready.slice(i + 1).filter(([t, g]) => g * t.shown === 1).at(-1)?.[0], g = over ? feather(over) : 0;
        const part = [Math.max(s.west, view.west), Math.max(s.south, view.south), Math.min(s.east, view.east), Math.min(s.north, view.north)];
        for (const [w, b, e, n] of over ? around(part, [over.west + g, over.south + g, over.east - g, over.north - g]) : [part]) {
          gl.uniform1f(at.edged, !s.first && (w < s.west + f || e > s.east - f || b < s.south + f || n > s.north - f) ? 1 : 0);
          gl.uniform4f(at.at, X(w), Y(n), X(e), Y(b));
          gl.uniform4f(at.uv, (w - s.west) / W, (s.north - n) / H, (e - s.west) / W, (s.north - b) / H);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }
      });
      return busy;
    },
  };
}
