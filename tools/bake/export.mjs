// Writes the baked scene as a compact glTF binary:
//
// - Each part is cut into square tiles, one mesh per tile, so the renderer
//   can frustum-cull them and later stages can stream or LOD them.
// - Positions are stored as 16-bit integers on a global grid
//   (KHR_mesh_quantization): a vertex shared by two tiles or two parts lands
//   on the same integer, so seams stay closed. A tile whose range does not
//   fit falls back to floats.
// - Buffers are reordered for locality and compressed with meshopt
//   (EXT_meshopt_compression), losslessly on top of the quantization.

import { renameSync, writeFileSync } from 'node:fs';
import { Document, NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMaterialsUnlit, KHRMeshQuantization } from '@gltf-transform/extensions';
import { reorder } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';

const DEFAULT_TILE = 100; // m
const DEFAULT_STEP = 0.01; // m, quantization step

/**
 * Splits indexed triangles into tiles by centroid. Returns
 * [{ key, positions (Float32Array), colors (Uint16Array), index }].
 */
export function tileMesh(positions, colors, index, tile) {
  const groups = new Map();
  for (let t = 0; t < index.length; t += 3) {
    let cx = 0, cz = 0;
    for (let k = 0; k < 3; k++) { cx += positions[index[t + k] * 3]; cz += positions[index[t + k] * 3 + 2]; }
    const key = `${Math.floor(cx / 3 / tile)},${Math.floor(cz / 3 / tile)}`;
    let g = groups.get(key);
    if (!g) groups.set(key, (g = []));
    g.push(t);
  }
  const remap = new Int32Array(positions.length / 3).fill(-1);
  const tiles = [];
  for (const [key, tris] of groups) {
    const used = [];
    const idx = new Uint32Array(tris.length * 3);
    tris.forEach((t, j) => {
      for (let k = 0; k < 3; k++) {
        const v = index[t + k];
        if (remap[v] < 0) { remap[v] = used.length; used.push(v); }
        idx[j * 3 + k] = remap[v];
      }
    });
    const pos = new Float32Array(used.length * 3);
    const col = new Uint16Array(used.length * 3);
    used.forEach((v, i) => {
      for (let k = 0; k < 3; k++) { pos[i * 3 + k] = positions[v * 3 + k]; col[i * 3 + k] = colors[v * 3 + k]; }
      remap[v] = -1;
    });
    tiles.push({ key, positions: pos, colors: col, index: idx });
  }
  return tiles;
}

/**
 * Quantizes positions to integers on the global grid `step`, relative to the
 * tile's centre. Returns { array: Int16Array, translation, scale } or null
 * if the tile spans more than 16 bits.
 */
export function quantize(positions, step) {
  const n = positions.length / 3;
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  const q = new Int32Array(positions.length);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) {
      const v = Math.round(positions[i * 3 + k] / step[k]);
      q[i * 3 + k] = v;
      if (v < min[k]) min[k] = v;
      if (v > max[k]) max[k] = v;
    }
  }
  const origin = [0, 1, 2].map((k) => Math.round((min[k] + max[k]) / 2));
  if ([0, 1, 2].some((k) => max[k] - origin[k] > 32767 || min[k] - origin[k] < -32767)) return null;
  const array = new Int16Array(positions.length);
  for (let i = 0; i < q.length; i++) array[i] = q[i] - origin[i % 3];
  return { array, translation: origin.map((o, k) => o * step[k]), scale: [...step] };
}

/**
 * @param parts [{ name, geometry, collide, colors (Uint16Array), tile?, step? }]
 *   step: quantization step [x, y, z] in metres; parts that meet at seams
 *   must use the same step.
 */
export async function writeScene(file, parts, extras) {
  // file: path of the .glb to write.
  await MeshoptEncoder.ready;
  const doc = new Document();
  doc.createExtension(KHRMeshQuantization).setRequired(true);
  doc.createExtension(EXTMeshoptCompression).setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  const unlit = doc.createExtension(KHRMaterialsUnlit).setRequired(true);
  const buffer = doc.createBuffer();
  const material = doc.createMaterial('baked')
    .setExtension('KHR_materials_unlit', unlit.createUnlit())
    .setBaseColorFactor([1, 1, 1, 1]);
  const scene = doc.createScene('ollantaytambo-1536');
  const stats = { tiles: 0, floatTiles: 0 };

  for (const part of parts) {
    const g = part.geometry;
    const step = part.step ?? [DEFAULT_STEP, DEFAULT_STEP, DEFAULT_STEP];
    const tiles = tileMesh(g.attributes.position.array, part.colors, g.index.array, part.tile ?? DEFAULT_TILE);
    for (const t of tiles) {
      const node = doc.createNode(`${part.name}:${t.key}`).setExtras({ collide: part.collide || false, part: part.name });
      const q = quantize(t.positions, step);
      const position = doc.createAccessor().setType('VEC3').setBuffer(buffer);
      if (q) {
        position.setArray(q.array);
        node.setTranslation(q.translation).setScale(q.scale);
      } else {
        position.setArray(t.positions);
        stats.floatTiles++;
      }
      const vertexCount = t.positions.length / 3;
      const prim = doc.createPrimitive()
        .setMaterial(material)
        .setAttribute('POSITION', position)
        .setAttribute('COLOR_0', doc.createAccessor().setType('VEC3').setBuffer(buffer)
          .setArray(t.colors).setNormalized(true))
        .setIndices(doc.createAccessor().setType('SCALAR').setBuffer(buffer)
          .setArray(vertexCount <= 65535 ? Uint16Array.from(t.index) : t.index));
      node.setMesh(doc.createMesh(node.getName()).addPrimitive(prim));
      scene.addChild(node);
      stats.tiles++;
    }
  }
  scene.setExtras(extras);
  await doc.transform(reorder({ encoder: MeshoptEncoder, target: 'size' }));
  const bytes = await new NodeIO()
    .registerExtensions([KHRMaterialsUnlit, KHRMeshQuantization, EXTMeshoptCompression])
    .registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
    .writeBinary(doc);
  // Write beside the target and rename, so a failed bake never leaves a
  // half-written scene behind.
  writeFileSync(`${file}.tmp`, bytes);
  renameSync(`${file}.tmp`, file);
  return stats;
}
