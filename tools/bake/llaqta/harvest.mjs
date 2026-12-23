// The maize harvest on the terraces: which treads are fields, and how far
// each one's harvest has got (data/sites/machu-picchu/harvest.json).
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const FILE = fileURLToPath(new URL('../../../data/sites/machu-picchu/harvest.json', import.meta.url));

/** Plan level key → 'cut', 'stooked' or 'standing'. */
export function loadHarvest(plans) {
  const fields = new Map();
  if (!existsSync(FILE)) return fields;
  const { areas } = JSON.parse(readFileSync(FILE, 'utf8'));
  for (const p of plans) {
    const a = areas[p.sector];
    if (!a) continue;
    for (const l of p.levels) if (l.kind === 'tread' && !a.not.includes(l.name)) fields.set(l.key, l.y < a.stooked ? 'cut' : l.y < a.standing ? 'stooked' : 'standing');
  }
  return fields;
}
