// Shader programs, compiled once and kept. three.js drops a program with the
// last material that uses it, so a site streamed out took its programs along
// and the next one compiled them again in flight, half a second and more in
// one frame. Here one stand-in material per variant (its defines) stays alive
// and is drawn once on a triangle of no size, to the screen and to a texture,
// since some drivers finish a program only when it first draws.
import * as THREE from 'three';

/**
 * A target the screen's programs draw into (the minimap). For a plain one
 * three.js compiles a second set, whose output is linear; this one says it
 * takes the screen's encoding, and stores what it is given. Its texture then
 * holds sRGB values and is read as such, without decoding.
 */
export function screenTarget(width, height, options = {}) {
  const t = new THREE.WebGLRenderTarget(width, height, { ...options, colorSpace: THREE.SRGBColorSpace, internalFormat: 'RGBA8' });
  t.isXRRenderTarget = true; // what three.js calls a target that stands in for the screen
  return t;
}

export function createPrograms(renderer, camera) {
  const kept = new Map(); // variant -> stand-in mesh
  const scene = new THREE.Scene();
  scene.matrixWorldAutoUpdate = false;
  const target = screenTarget(1, 1);
  let fresh = [];
  const triangle = (names) => {
    const g = new THREE.BufferGeometry();
    for (const [name, size] of Object.entries(names)) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(3 * size), size));
    return g;
  };
  const keyOf = (m) => JSON.stringify([m.defines, m.polygonOffset, m.side, m.transparent]) + m.vertexShader + m.fragmentShader;

  /** Resolves when each { material, attributes: { name: size } } has its programs; at once for variants already kept. */
  async function prepare(list) {
    const added = [];
    for (const { material, attributes } of list) {
      const key = keyOf(material);
      if (kept.has(key)) continue;
      // The same shader, without holding on to the part's shadow texture.
      const m = new THREE.ShaderMaterial();
      THREE.Material.prototype.copy.call(m, material);
      Object.assign(m, { defines: { ...material.defines }, vertexShader: material.vertexShader, fragmentShader: material.fragmentShader, glslVersion: material.glslVersion });
      m.uniforms = { ...material.uniforms, sunMap: { value: null } };
      const mesh = new THREE.Mesh(triangle(attributes), m);
      mesh.frustumCulled = false;
      kept.set(key, mesh);
      added.push(mesh);
    }
    if (!added.length) return;
    const group = new THREE.Group();
    group.children = added;
    await renderer.compileAsync(group, camera, scene);
    fresh.push(...added);
  }

  /** Resolves once the GPU has done all it was given so far, without holding this thread. */
  async function done() {
    const gl = renderer.getContext(), sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    do await new Promise((r) => setTimeout(r, 50)); while (gl.clientWaitSync(sync, 0, 0) === gl.TIMEOUT_EXPIRED);
    gl.deleteSync(sync);
  }

  return {
    prepare,
    done,
    /** Draws the programs new since the last call; right before a frame is drawn, which covers it, or while the canvas is not shown yet. */
    flush() {
      if (!fresh.length) return;
      scene.children = fresh;
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
      scene.children = [];
      fresh = [];
    },
    get count() { return kept.size; },
  };
}
