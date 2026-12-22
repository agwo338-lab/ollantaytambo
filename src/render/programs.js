// Shader programs, compiled once and kept. three.js drops a program with the
// last material that uses it, so a site streamed out took its programs along
// and the next one compiled them again in flight, half a second and more in
// one frame; and it compiles a second set for drawing into a texture (the
// minimap). Here one stand-in material per variant (its defines) stays alive,
// compiled for the screen and for a texture, and is drawn once on a triangle
// of no size, since some drivers finish a program only when it first draws.
import * as THREE from 'three';

export function createPrograms(renderer, camera) {
  const kept = new Map(); // variant -> stand-in mesh
  const scene = new THREE.Scene();
  scene.matrixWorldAutoUpdate = false;
  const target = new THREE.WebGLRenderTarget(1, 1);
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
    for (const t of [null, target]) {
      const before = renderer.getRenderTarget();
      renderer.setRenderTarget(t);
      const ready = renderer.compileAsync(group, camera, scene); // the programs are made before it returns
      renderer.setRenderTarget(before);
      await ready;
    }
    fresh.push(...added);
  }

  return {
    prepare,
    /** Draws the programs new since the last call; right before a frame is drawn, which covers it. */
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
