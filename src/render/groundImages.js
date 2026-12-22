// A scene's open ground as images (its manifest's `ground`, written by
// tools/bake/groundImages.mjs): albedo and cover per pixel for the ground
// beyond the near region, at every level of detail (surface `land`).
import * as THREE from 'three';

const urls = import.meta.glob('../../baked/*/ground-*.png', { query: '?url', import: 'default', eager: true });

/** { albedo, cover, x0, z0, spacing, near, loaded }, the textures filled once `loaded` resolves; null without images. */
export function loadGroundImages(entry) {
  if (!entry) return null;
  const texture = (srgb) => {
    const t = new THREE.Texture();
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    if (!srgb) t.format = THREE.RedFormat;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.anisotropy = 4;
    t.flipY = false;
    return t;
  };
  const albedo = texture(true), cover = texture(false);
  const fill = async (t, name) => {
    const r = await fetch(urls[`../../baked/${entry[name]}`], { priority: 'high' });
    if (!r.ok) throw new Error(`${entry[name]}: ${r.status}`);
    t.image = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    t.needsUpdate = true;
  };
  return { ...entry, albedo, cover, loaded: Promise.all([fill(albedo, 'albedo'), fill(cover, 'cover')]) };
}
