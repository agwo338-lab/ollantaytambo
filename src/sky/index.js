// What lies beyond the baked scenes: the land out to the horizon
// (./farLand.js), the clouds (./clouds.js) and the mist in the gorge
// (./mist.js). Everything is made ahead of time by tools/sky/ and loads once
// the site is ready to explore; the shader programs are made with the first
// ones, so that nothing is compiled on arrival. Nothing here moves: the
// viewer draws no frame while the view rests.
import * as THREE from 'three';
import { createClouds } from './clouds.js';
import { createFarLand } from './farLand.js';
import { createMist } from './mist.js';
import { fetchFile } from '../files.js';
import dataUrl from './data/clouds.json?url';
import MIST from './data/mist.json';
import LAND from './data/land.json';

export function createSurroundings({ scene, curvature, lighting, sunDirection, evidence }) {
  const group = new THREE.Group();
  scene.add(group);
  const opts = { group, curvature, exposure: lighting.exposure, toe: lighting.toe, light: { sun: lighting.sunRadiance, sky: LAND.skylight }, sunDirection };
  const parts = [createFarLand({ ...opts, rock: lighting.rock, evidence: evidence.measured }), createMist({ ...opts, evidence: evidence.choice }), createClouds({ ...opts, evidence: evidence.inferred })];
  let loading = false;
  return {
    group,
    materials: parts.map((p) => p.material),
    /** For src/render/programs.js. */
    variants: () => parts.map(({ material, attributes = { position: 3 } }) => ({ material, attributes })),
    get loading() { return loading; },
    /** Fetches and unpacks everything: { textures, show() }, for the viewer to upload and put in the scene. */
    async load() {
      loading = true;
      try {
        const data = fetchFile(dataUrl, MIST.clouds).then((b) => b && JSON.parse(new TextDecoder().decode(b)));
        const got = (await Promise.all(parts.map(async (p) => p.load(p === parts[0] ? null : await data).catch((e) => { console.warn('sky', e); return null; })))).filter(Boolean);
        return { textures: got.flatMap((g) => g.textures), show() { for (const g of got) g.show(); } };
      } finally { loading = false; }
    },
    /** The graphics setting's share of detail (src/render/quality.js). */
    setDetail(k) { for (const p of parts) p.setDetail?.(k); },
    /** Before each frame. */
    update(camera, horizon) { for (const p of parts) p.update?.(horizon, camera); },
  };
}
