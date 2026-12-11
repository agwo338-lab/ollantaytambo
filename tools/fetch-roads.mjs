// Fetches the Inca Trail to Machu Picchu from OpenStreetMap (route relation
// 15703494, "Camino Inca a Machu Picchu") into
// data/regions/urubamba/osm/inca-trail.json: the member ways whose role is
// main, approach or alternative, in the relation's order, with their node
// coordinates inlined, and the tagged nodes on them (passes, fords, tunnel
// mouths). Members without a role are left out: they are modern paths at the
// llaqta and step shortcuts (research/empire/2026-12-10-urubamba-inca-roads.md
// §4.1). tools/osm-roads.mjs turns the extract into feature layers.
// OSM data © OpenStreetMap contributors, ODbL 1.0.

import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

const RELATION = 15703494;
const ROLES = ['main', 'approach', 'alternative'];
const OUT = 'data/regions/urubamba/osm';
const URL = `https://api.openstreetmap.org/api/0.6/relation/${RELATION}/full.json`;

console.log(`GET ${URL}`);
// curl honours HTTPS_PROXY; Node's fetch does not by default.
const r = spawnSync('curl', ['-sSf', '-m', '120', '--retry', '2', '-A', 'tawantinsuyu-model/0.1', URL], { maxBuffer: 256 << 20 });
if (r.status !== 0) throw new Error(`OSM API request failed: ${r.stderr}`);
const data = JSON.parse(r.stdout.toString());

const nodes = new Map(), ways = new Map();
let relation = null;
for (const e of data.elements) {
  if (e.type === 'node') nodes.set(e.id, e);
  else if (e.type === 'way') ways.set(e.id, e);
  else if (e.type === 'relation' && e.id === RELATION) relation = e;
}
if (!relation) throw new Error(`relation ${RELATION} missing from the response`);
const round = (v) => Math.round(v * 1e7) / 1e7;

const members = relation.members.filter((m) => m.type === 'way' && ROLES.includes(m.role));
const out = members.map((m) => {
  const w = ways.get(m.ref);
  return { id: w.id, role: m.role, tags: w.tags ?? {}, coords: w.nodes.map((id) => nodes.get(id)).map((n) => [round(n.lat), round(n.lon)]) };
});
const used = new Set(members.flatMap((m) => ways.get(m.ref).nodes));
const points = [...used].map((id) => nodes.get(id)).filter((n) => n.tags)
  .map((n) => ({ id: n.id, tags: n.tags, coord: [round(n.lat), round(n.lon)] }))
  .sort((a, b) => a.id - b.id);

mkdirSync(OUT, { recursive: true });
writeFileSync(`${OUT}/inca-trail.json`, `${JSON.stringify({
  attribution: '© OpenStreetMap contributors, ODbL 1.0, https://www.openstreetmap.org/copyright',
  retrieved: new Date().toISOString().slice(0, 10),
  relation: { id: RELATION, tags: relation.tags },
  ways: out,
  points,
})}\n`);
console.log(`Wrote ${out.length} ways (${ROLES.map((role) => `${out.filter((w) => w.role === role).length} ${role}`).join(', ')}), ${points.length} tagged nodes`);
