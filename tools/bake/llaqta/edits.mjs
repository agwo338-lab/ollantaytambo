// Corrections to the llaqta's wall network that its rules cannot settle:
// data/sites/machu-picchu/features/llaqta-edits.json. A GeoJSON
// FeatureCollection (kept out of the feature layers, which are loaded and
// validated by kind: these are not features of the site); each feature has
//   properties: { id, action, target?, level?, evidence: 'inferred' | 'choice', source?, ref }
//   geometry: a Point (where; for `level`, the face it sets) or a LineString
// with action
//   drop  — the traced line `target` (a feature key, layer:id) is left out;
//   keep  — `target` never yields in a merge (its geometry is the better);
//   free  — `target` stands as a free-standing wall where no retaining wall does;
//   level — the face of the network at the point takes `level` (m a.s.l.).
// `ref` gives the reason. The bake lists every edit it applies.

import { existsSync, readFileSync } from 'node:fs';
import { lonLatToScene, SITE_DATA } from '../../../src/shared/config.js';

const ACTIONS = ['drop', 'keep', 'free', 'level'];

/** @returns {{ drop: Set, keep: Set, free: Set, level: [{ key, x, z, y }], list: [{ id, action, target, ref }] }} */
export function loadEdits(file = `${SITE_DATA}/features/llaqta-edits.json`) {
  const edits = { drop: new Set(), keep: new Set(), free: new Set(), level: [], list: [] };
  if (!existsSync(file)) return edits;
  const json = JSON.parse(readFileSync(file, 'utf8'));
  for (const [i, f] of (json.features ?? []).entries()) {
    const pr = f.properties ?? {};
    const where = `${file}#${i}`;
    if (!pr.id || !ACTIONS.includes(pr.action)) throw new Error(`${where}: needs an id and an action (${ACTIONS.join(', ')})`);
    if (!['inferred', 'choice'].includes(pr.evidence) || !pr.ref) throw new Error(`${where}: needs evidence (inferred or choice) and a ref giving the reason`);
    if (pr.action === 'level') {
      if (f.geometry?.type !== 'Point' || typeof pr.level !== 'number') throw new Error(`${where}: a level edit needs a Point and a level`);
      const q = lonLatToScene(f.geometry.coordinates[0], f.geometry.coordinates[1]);
      edits.level.push({ key: `llaqta-edits:${pr.id}`, x: q.x, z: q.z, y: pr.level });
    } else {
      if (!pr.target) throw new Error(`${where}: a ${pr.action} edit needs a target`);
      edits[pr.action].add(pr.target);
    }
    edits.list.push({ id: pr.id, action: pr.action, target: pr.target ?? null, level: pr.level ?? null, evidence: pr.evidence, ref: pr.ref });
  }
  return edits;
}
