// Model parameters with their evidence. Each entry records a value, its unit,
// how it is known (`status`) and, unless it is a modelling choice, the source
// key in src/shared/sources.js. The bake reads values from here; the
// encyclopedia's parameter list (npm run params) and the scene's evidence
// tags are generated from the same entries.

export const STATUS = {
  measured: 'Measured',
  sourced: 'Documented',
  inferred: 'Inferred',
  choice: 'Modelling choice',
};

/** One parameter. */
export const p = (label, value, unit, status, source = null, note = '') => {
  if (!STATUS[status]) throw new Error(`Unknown status ${status} for ${label}`);
  return { label, value, unit, status, source, note };
};

const isEntry = (o) => o && typeof o === 'object' && 'status' in o && 'value' in o;

/** The plain values of a group of entries, keeping the group's shape. */
export function values(group) {
  if (isEntry(group)) return group.value;
  return Object.fromEntries(Object.entries(group).filter(([k]) => k !== 'title').map(([k, v]) => [k, values(v)]));
}

/** Every entry in a group, depth first, with its key path. */
export function entries(group, path = []) {
  if (isEntry(group)) return [{ path, ...group }];
  return Object.entries(group).filter(([k]) => k !== 'title').flatMap(([k, v]) => entries(v, [...path, k]));
}
