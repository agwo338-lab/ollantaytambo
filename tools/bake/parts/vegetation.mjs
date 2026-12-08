// Vegetation part: low-poly trees, shrubs and columnar cacti at the places
// chosen by ../vegetation/place.mjs, merged into one mesh whose lighting is
// baked like everything else. Crowns are clusters of jittered icosahedra
// (12 vertices each); trunks are four-sided prisms.

import * as THREE from 'three';
import { VEG_AREA } from '../vegetation/place.mjs';
import { loadTerrain } from './terrain.mjs';

// Linear albedos of foliage and bark. Crowns take leaf-level values a little
// above the Sentinel-2 tree-class median (0.041, 0.044, 0.028), which mixes
// crowns with their shadows; shading inside the crown comes from the bake.
const FOLIAGE = {
  willow: [0.052, 0.070, 0.034], // Salix humboldtiana: light green, narrow
  alder: [0.074, 0.070, 0.040], // Alnus acuminata: thinning, yellowing in June
  molle: [0.058, 0.068, 0.042], // Schinus molle: grey-green, evergreen
  kiswar: [0.042, 0.052, 0.031], // Buddleja / Escallonia: dark evergreen
  polylepis: [0.040, 0.048, 0.032], // dark, small leaves
  shrub: [0.046, 0.054, 0.032], // olive scrub
  cactus: [0.058, 0.076, 0.058], // glaucous green
};
const BARK = { default: [0.070, 0.056, 0.045], polylepis: [0.120, 0.060, 0.042] };

// Crown blobs per species: [dx, y, dz, rx, ry] in metres for a plant of scale
// 1; trunk [height, half-width]. Heights after the sources cited in
// place.mjs, at the low end of each range.
// Forms are choices after the growth habits (recollection, medium): willow
// upright and open with drooping twigs, not the columnar planted form;
// alder an irregular upright oval; molle broad and drooping; kiswar and
// chachacomo low, many-stemmed and gnarled. Every tree leans a little.
const FORMS = {
  willow: { blobs: [[0, 5.0, 0, 2.3, 2.2], [1.2, 6.7, 0.5, 1.7, 1.9], [-1.1, 6.2, -0.7, 1.8, 1.8], [0.4, 4.0, -1.3, 1.5, 1.3]], trunk: [4.5, 0.18], droop: true, lean: 0.8 },
  alder: { blobs: [[0, 7.4, 0, 2.6, 3.0], [1.8, 5.8, 0.9, 2.0, 1.9], [-1.6, 6.3, -1.0, 1.9, 2.0], [0.4, 9.2, -0.3, 1.6, 1.6]], trunk: [6.0, 0.2], lean: 0.5 },
  // Molle: a broad crown drooping to within a metre or two of the ground.
  molle: { blobs: [[0, 3.7, 0, 3.4, 2.4], [2.2, 3.0, 0.9, 2.4, 2.0], [-2.0, 3.2, -1.1, 2.5, 1.9]], trunk: [3.0, 0.3], droop: true, lean: 1.2 },
  kiswar: { blobs: [[0.4, 2.4, 0, 1.8, 1.2], [-0.9, 2.9, 0.6, 1.3, 1.0], [0.2, 1.7, -0.8, 1.1, 0.8]], trunk: [1.8, 0.14], lean: 1.0 },
  polylepis: { blobs: [[0.3, 3.3, 0, 2.0, 1.3], [-0.9, 3.9, 0.6, 1.5, 1.1]], trunk: [3.4, 0.16], lean: 1.2 },
  shrub: { blobs: [[0, 0.55, 0, 1.1, 0.9]], trunk: null },
};

// Unit icosahedron.
const PHI = (1 + Math.sqrt(5)) / 2;
const ICO_V = [[-1, PHI, 0], [1, PHI, 0], [-1, -PHI, 0], [1, -PHI, 0], [0, -1, PHI], [0, 1, PHI], [0, -1, -PHI], [0, 1, -PHI],
  [PHI, 0, -1], [PHI, 0, 1], [-PHI, 0, -1], [-PHI, 0, 1]].map((v) => { const l = Math.hypot(...v); return v.map((c) => c / l); });
const ICO_F = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8,
  3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];

/** Splits each face of a unit polyhedron in four, projecting onto the sphere. */
function subdivideSphere(verts, faces) {
  const v = verts.map((p) => [...p]);
  const mid = new Map();
  const midpoint = (a, b) => {
    const key = a < b ? `${a},${b}` : `${b},${a}`;
    if (!mid.has(key)) {
      const m = [0, 1, 2].map((k) => v[a][k] + v[b][k]);
      const l = Math.hypot(...m);
      v.push(m.map((c) => c / l));
      mid.set(key, v.length - 1);
    }
    return mid.get(key);
  };
  const f = [];
  for (let i = 0; i < faces.length; i += 3) {
    const [a, b, c] = [faces[i], faces[i + 1], faces[i + 2]];
    const ab = midpoint(a, b), bc = midpoint(b, c), ca = midpoint(c, a);
    f.push(a, ab, ca, b, bc, ab, c, ca, bc, ab, bc, ca);
  }
  return { verts: v, faces: f };
}
// Two levels of detail: 12 vertices for small crowns, 42 for the main
// crown of large trees.
const SPHERES = [{ verts: ICO_V, faces: ICO_F }, subdivideSphere(ICO_V, ICO_F)];

const rng = (seed) => {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
};

class Builder {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.idx = []; }

  get count() { return this.pos.length / 3; }

  /** A jittered ellipsoid blob; `detail` 0 or 1 picks the sphere mesh. */
  blob(cx, cy, cz, rx, ry, rz, color, rand, detail = 0, droop = false) {
    const base = this.count;
    const sphere = SPHERES[detail];
    for (const v of sphere.verts) {
      const j = 0.85 + 0.3 * rand();
      const p = [v[0] * rx * j, v[1] * ry * j, v[2] * rz * j];
      // Lower half drawn in a little, so crowns sit like canopies, not balls.
      if (p[1] < 0 && !droop) p[1] *= 0.75;
      const n = [p[0] / (rx * rx), p[1] / (ry * ry) + 0.25 / ry, p[2] / (rz * rz)];
      const l = Math.hypot(...n);
      this.pos.push(cx + p[0], cy + p[1], cz + p[2]);
      this.nor.push(n[0] / l, n[1] / l, n[2] / l);
      const shade = 0.9 + 0.2 * rand();
      this.col.push(color[0] * shade, color[1] * shade, color[2] * shade);
    }
    for (const f of sphere.faces) this.idx.push(base + f);
  }

  /** An n-sided prism from (x, y0, z) to (x + lean, y1, z), radius r0 tapering to r1. */
  prism(x, z, y0, y1, r0, r1, sides, lean, color, cap) {
    const base = this.count;
    for (const [y, r, dx, dz] of [[y0, r0, 0, 0], [y1, r1, lean[0], lean[1]]]) {
      for (let k = 0; k < sides; k++) {
        const a = (k / sides) * Math.PI * 2;
        this.pos.push(x + dx + Math.cos(a) * r, y, z + dz + Math.sin(a) * r);
        this.nor.push(Math.cos(a), 0, Math.sin(a));
        this.col.push(...color);
      }
    }
    for (let k = 0; k < sides; k++) {
      const a = base + k, b = base + ((k + 1) % sides), c = a + sides, d = b + sides;
      this.idx.push(a, c, b, b, c, d);
    }
    if (cap) {
      const top = this.count;
      this.pos.push(x + lean[0], y1 + r1 * 0.8, z + lean[1]);
      this.nor.push(0, 1, 0);
      this.col.push(...color);
      for (let k = 0; k < sides; k++) this.idx.push(base + sides + k, top, base + sides + ((k + 1) % sides));
    }
  }
}

function tint(color, rand, amount = 0.12) {
  const l = 1 + amount * (rand() * 2 - 1);
  const h = 0.05 * (rand() * 2 - 1);
  return [color[0] * l * (1 + h), color[1] * l, color[2] * l * (1 - h)];
}

function addPlant(b, p) {
  const rand = rng(p.seed);
  const s = p.scale;
  if (p.species === 'cactus') {
    // Columnar cactus: one stem of 1.5-3.5 m, sometimes one or two arms.
    const color = tint(FOLIAGE.cactus, rand);
    const h = (1.5 + 2 * rand()) * s, r = 0.16 + 0.06 * rand();
    b.prism(p.x, p.z, p.y - 0.3, p.y + h, r, r * 0.9, 5, [0, 0], color, true);
    const arms = Math.floor(rand() * 3);
    for (let k = 0; k < arms; k++) {
      const a = rand() * Math.PI * 2, at = p.y + h * (0.35 + 0.3 * rand());
      const ax = p.x + Math.cos(a) * r * 2.2, az = p.z + Math.sin(a) * r * 2.2;
      b.prism(ax, az, at, at + h * (0.3 + 0.3 * rand()), r * 0.8, r * 0.75, 5, [0, 0], color, true);
    }
    return;
  }
  const form = FORMS[p.species];
  const theta = rand() * Math.PI * 2;
  const c = Math.cos(theta), sn = Math.sin(theta);
  const leaf = tint(FOLIAGE[p.species], rand);
  const l = form.lean ?? 0;
  const lean = [(rand() - 0.5) * l * s, (rand() - 0.5) * l * s];
  if (form.trunk) {
    const [th, tw] = form.trunk;
    b.prism(p.x, p.z, p.y - 0.5, p.y + th * s, tw * s * 1.3, tw * s * 0.7, 4, lean, BARK[p.species] ?? BARK.default, false);
  }
  // The finer sphere only for large trees near the town.
  const A = VEG_AREA.small;
  const big = (p.species === 'willow' || p.species === 'alder' || p.species === 'molle')
    && p.x >= A.x0 && p.x < A.x1 && p.z >= A.z0 && p.z < A.z1;
  form.blobs.forEach(([dx, y, dz, rx, ry], k) => {
    const ox = (dx * c - dz * sn) * s, oz = (dx * sn + dz * c) * s;
    const j = 0.9 + 0.2 * rand();
    b.blob(p.x + ox + lean[0], p.y + y * s, p.z + oz + lean[1], rx * s * j, ry * s * j, rx * s * (0.8 + 0.3 * rand()), leaf, rand,
      big && k === 0 ? 1 : 0, form.droop);
  });
}

export function vegetationPart() {
  const t = loadTerrain();
  const b = new Builder();
  for (const p of t.vegetation.plants) addPlant(b, p);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(b.pos), 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(b.nor), 3));
  geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(b.idx), 1));
  return {
    name: 'vegetation', label: 'Trees and shrubs', article: 'ground-cover-model', evidence: 'inferred', geometry, albedo: new Float32Array(b.col), collide: false, sky: 1 / 3,
    footprint: 0.6, bias: 0.05, tile: 500, step: [0.02, 0.02, 0.02],
  };
}
