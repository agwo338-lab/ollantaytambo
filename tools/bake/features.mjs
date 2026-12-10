// Loads the feature layers in data/sites/<site>/features/ (format: data/sites/<site>/features/README.md,
// schema: src/shared/features/schema.js) for the bake: validates them, drops
// superseded features, converts coordinates to the scene frame and answers
// the questions the bake's stages ask of them: which kinds are where, which
// areas are claimed from the procedural generators, and how the ground is
// edited.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { lonLatToScene, SITE_DATA } from '../../src/shared/config.js';
import { attrValue, KINDS, validateLayer } from '../../src/shared/features/schema.js';

const DIR = `${SITE_DATA}/features`;

// Kinds whose areas keep each generator out, besides explicit claims.
const CLAIMS = {
  town: ['kancha', 'building'],
  vegetation: ['kancha', 'building', 'platform'],
};

const toScene = ([lon, lat, y]) => {
  const { x, z } = lonLatToScene(lon, lat);
  return y === undefined ? { x, z } : { x, z, y };
};

/** Even-odd point-in-polygon test on a ring of {x, z}. */
export function inRing(ring, x, z) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j];
    if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}

/** Distance from (x, z) to the nearest edge of a ring. */
export function ringDistance(ring, x, z) {
  let best = Infinity;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[j], b = ring[i];
    const ex = b.x - a.x, ez = b.z - a.z, l2 = ex * ex + ez * ez || 1;
    const t = Math.min(1, Math.max(0, ((x - a.x) * ex + (z - a.z) * ez) / l2));
    best = Math.min(best, Math.hypot(x - a.x - ex * t, z - a.z - ez * t));
  }
  return best;
}

const bbox = (pts, pad = 0) => {
  const b = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
  for (const p of pts) { b.x0 = Math.min(b.x0, p.x); b.x1 = Math.max(b.x1, p.x); b.z0 = Math.min(b.z0, p.z); b.z1 = Math.max(b.z1, p.z); }
  return { x0: b.x0 - pad, x1: b.x1 + pad, z0: b.z0 - pad, z1: b.z1 + pad };
};
const inBox = (b, x, z) => x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1;

let cached = null;

/**
 * @returns {{
 *   features: Array<{ key, layer, id, kind, label, article, source, ref, evidence, attributes, attr(name), points?, ring? }>,
 *   byKind(kind): Array, claimed(generator, x, z): boolean, nearestWall(x, z): number,
 *   surfaceEdits: Array, summary(): string
 * }}
 */
export function loadFeatures() {
  if (cached) return cached;
  const files = existsSync(DIR) ? readdirSync(DIR).filter((f) => f.endsWith('.geojson')).sort() : [];
  const all = [];
  const errors = [];
  for (const file of files) {
    const layerName = file.replace(/\.geojson$/, '');
    const layer = JSON.parse(readFileSync(`${DIR}/${file}`, 'utf8'));
    errors.push(...validateLayer(layer, file));
    for (const f of layer.features ?? []) {
      const pr = f.properties ?? {};
      const g = f.geometry;
      const feature = {
        key: `${layerName}:${pr.id}`, layer: layerName, id: pr.id, kind: pr.kind,
        label: pr.label ?? `${pr.kind} ${pr.id}`, article: pr.article ?? null,
        source: pr.source ?? null, ref: pr.ref ?? null, evidence: pr.evidence,
        attributes: pr.attributes ?? {}, supersedes: pr.supersedes ?? [],
        attr(name, fallback) { return name in this.attributes ? attrValue(this.attributes[name]) : fallback; },
      };
      if (g?.type === 'Point') feature.points = [toScene(g.coordinates)];
      else if (g?.type === 'LineString') feature.points = g.coordinates.map(toScene);
      else if (g?.type === 'Polygon') {
        feature.ring = g.coordinates[0].map(toScene);
        // GeoJSON rings repeat the first point at the end.
        const [a, b] = [feature.ring[0], feature.ring.at(-1)];
        if (feature.ring.length > 1 && a.x === b.x && a.z === b.z) feature.ring.pop();
      }
      all.push(feature);
    }
  }
  if (errors.length) throw new Error(`Invalid feature layers:\n  ${errors.join('\n  ')}`);

  const superseded = new Set(all.flatMap((f) => f.supersedes));
  const features = all.filter((f) => !superseded.has(f.key));
  const byKind = (kind) => features.filter((f) => f.kind === kind);

  const claimAreas = {};
  for (const generator of Object.keys(CLAIMS)) {
    claimAreas[generator] = features
      .filter((f) => f.ring && (CLAIMS[generator].includes(f.kind)
        || (f.kind === 'claim' && (f.attr('what', []) ?? []).includes(generator))))
      .map((f) => ({ ring: f.ring, box: bbox(f.ring) }));
  }
  const claimed = (generator, x, z) => (claimAreas[generator] ?? []).some((c) => inBox(c.box, x, z) && inRing(c.ring, x, z));

  // Distance to the nearest traced wall centreline, for generators that
  // give way to a traced wall they would duplicate.
  const wallSegments = byKind('wall').flatMap((f) => f.points.slice(1).map((q, i) => [f.points[i], q]));
  const nearestWall = (x, z) => {
    let best = Infinity;
    for (const [p, q] of wallSegments) {
      const ex = q.x - p.x, ez = q.z - p.z, l2 = ex * ex + ez * ez || 1;
      const t = Math.min(1, Math.max(0, ((x - p.x) * ex + (z - p.z) * ez) / l2));
      best = Math.min(best, Math.hypot(x - p.x - ex * t, z - p.z - ez * t));
    }
    return best;
  };

  const surfaceEdits = byKind('surface').map((f) => {
    const blend = f.attr('blend', 2);
    return { feature: f, level: f.attr('level'), offset: f.attr('offset', 0), blend, box: bbox(f.ring, blend) };
  });

  const summary = () => {
    const counts = {};
    for (const f of features) counts[f.kind] = (counts[f.kind] ?? 0) + 1;
    const list = Object.entries(counts).map(([k, n]) => `${n} ${k}`).join(', ');
    return files.length ? `Features: ${files.length} layer(s), ${list || 'empty'}${superseded.size ? `, ${superseded.size} superseded` : ''}` : 'Features: none';
  };

  cached = { features, byKind, claimed, nearestWall, surfaceEdits, summary, kinds: Object.keys(KINDS) };
  return cached;
}
