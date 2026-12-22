// Feature layers: surveyed or traced things in the landscape, each carrying
// its own evidence. A layer is a GeoJSON FeatureCollection in
// data/sites/<site>/features/<layer>.geojson (WGS84 lon/lat; heights in metres above sea
// level, EGM2008, as the scene uses). See data/sites/<site>/features/README.md.
//
// Every feature names a `kind` from KINDS, a `source` (key in
// src/shared/sources.js) with `ref` (figure, page, map sheet) and an
// `evidence` status (src/shared/params/schema.js). Attributes are either
// plain values, which share the feature's evidence, or entries of the form
// { value, status, source?, ref?, note? } when a measurement has its own
// basis. Attributes a feature leaves out come from the parameter registry,
// as typology; the feature table records which were measured.

import { STATUS } from '../params/schema.js';
import { SOURCES } from '../sources.js';

const num = (unit, doc) => ({ type: 'number', unit, doc });
const str = (values, doc) => ({ type: 'string', values, doc });

// Attributes shared by everything built of walls.
const WALL = {
  thickness: num('m', 'Thickness at the base.'),
  height: num('m', 'Height of the top above the ground at the wall\'s foot.'),
  top: num('m a.s.l.', 'Absolute height of the top, when surveyed.'),
  batter: num('°', 'Inward lean of the faces from vertical.'),
  foundationDepth: num('m', 'Depth of the foundation below the ground surface.'),
  plinthHeight: num('m', 'Height of a visible base course that differs from the wall above.'),
  plinthProjection: num('m', 'How far the base course stands out from the face.'),
  construction: str(['fieldstone', 'coursed-fieldstone', 'ashlar', 'polygonal', 'adobe', 'fieldstone-adobe'],
    'Masonry type, after Protzen\'s classes.'),
  finish: str(['plaster', 'bare', 'unknown'], 'Surface finish.'),
};

/** Feature kinds, their geometry types and attributes. */
export const KINDS = {
  wall: { geometry: ['LineString'], doc: 'A free-standing or compound wall along its centreline.', attributes: WALL },
  building: {
    geometry: ['Polygon'],
    doc: 'A roofed building: outer wall footprint.',
    attributes: {
      ...WALL,
      roof: str(['gable', 'hip', 'shed', 'none', 'unknown'], 'Roof form.'),
      eave: num('m', 'Eave height above the floor.'),
      pitch: num('°', 'Roof pitch.'),
      storeys: num('', 'Number of storeys.'),
      floor: num('m a.s.l.', 'Floor level.'),
      floorSurface: str(['earth', 'clay', 'flagstone', 'unknown'], 'Floor material.'),
    },
  },
  kancha: {
    geometry: ['Polygon'],
    doc: 'A walled compound; claims its area from the typological town generator.',
    attributes: { courtLevel: num('m a.s.l.', 'Level of the courtyard.'), courtSurface: str(['earth', 'flagstone', 'unknown'], '') },
  },
  opening: {
    geometry: ['Point'],
    doc: 'A doorway, gate, window or niche, at the middle of its threshold or sill on a wall.',
    attributes: {
      type: str(['door', 'gate', 'window', 'niche', 'double-jamb'], ''),
      width: num('m', 'Width at the threshold or sill.'),
      topWidth: num('m', 'Width under the lintel.'),
      height: num('m', 'Clear height.'),
      sill: num('m', 'Height of the sill above the floor.'),
      depth: num('m', 'Depth (niches).'),
    },
  },
  street: {
    geometry: ['LineString', 'Polygon'],
    doc: 'A street: centreline with width, or its outline.',
    attributes: {
      width: num('m', 'Width between the walls.'),
      surface: str(['earth', 'cobble', 'flagstone', 'steps', 'unknown'], ''),
      level: num('m a.s.l.', 'Surface level, where surveyed.'),
    },
  },
  canal: {
    geometry: ['LineString'],
    doc: 'A water channel, along its centreline in the direction of flow.',
    attributes: {
      width: num('m', 'Inner width.'),
      depth: num('m', 'Inner depth.'),
      lining: str(['stone', 'earth', 'unknown'], ''),
      covered: { type: 'boolean', doc: 'Covered by slabs.' },
    },
  },
  terrace: {
    geometry: ['LineString'],
    doc: 'A terrace riser along the top edge of its wall, with the terrace on its left in the direction of the line.',
    attributes: {
      ...WALL,
      riser: num('m', 'Height of the retaining wall.'),
      tread: num('m', 'Width of the terrace surface behind it.'),
      use: str(['field', 'platform'], 'What the terrace above it carries: a field, or a platform for buildings, plazas and paths.'),
    },
  },
  platform: {
    geometry: ['Polygon'],
    doc: 'A levelled surface: plaza, platform or terrace field.',
    attributes: { level: num('m a.s.l.', 'Surface level.'), surface: str(['earth', 'flagstone', 'field', 'unknown'], '') },
  },
  path: {
    geometry: ['LineString'],
    doc: 'A road, path or staircase outside the town grid.',
    attributes: {
      width: num('m', ''),
      surface: str(['earth', 'paved', 'steps', 'unknown'], ''),
      structure: str(['tunnel', 'bridge'], 'Where the way leaves the ground: through the rock, or over a river.'),
      bridge: str(['suspension', 'logs'], 'What spans the river; the line runs from abutment to abutment, points between them piers.'),
      rise: { type: 'array', doc: 'How far a suspension bridge\'s floor lies over the ground at each abutment, m.' },
      line: str(['traced', 'fitted', 'routed'], 'Where the line comes from: as traced (default), a traced line laid on the model\'s ground, or a least-cost line between known points (tools/road-route.mjs).'),
      moved: num('m', 'Furthest the fitted or routed line stands from its guide.'),
    },
  },
  block: {
    geometry: ['Point'],
    doc: 'A loose worked or unworked stone lying on the ground, at its centre.',
    attributes: {
      length: num('m', 'Long side.'),
      width: num('m', 'Short side.'),
      height: num('m', 'Height as it lies.'),
      bearing: num('°', 'Bearing of the long side, clockwise from north.'),
      worked: str(['natural', 'partly', 'dressed'], 'How far it was worked (Protzen, ch. 3).'),
    },
  },
  fountain: {
    geometry: ['Point'],
    doc: 'A fountain: a spout over a basin, at the middle of the foot of its face.',
    attributes: {
      facing: num('°', 'Bearing the face looks to, clockwise from north.'),
      spoutWidth: num('m', 'Width of the spout notch.'),
      drop: num('m', 'From the spout lip to the basin floor.'),
      jets: num('', 'Number of spouts.'),
      state: str(['running', 'dry', 'unfinished'], 'On the model\'s day.'),
    },
  },
  surface: {
    geometry: ['Polygon'],
    doc: 'An edit to the ground: sets it to `level`, or moves it by `offset`, inside the polygon, blending over `blend` metres outside. Used to remove modern features and to shape terraces.',
    attributes: { level: num('m a.s.l.', ''), offset: num('m', ''), blend: num('m', '') },
  },
  claim: {
    geometry: ['Polygon'],
    doc: 'An area a layer models itself: procedural generators (typology, vegetation) leave it alone. `what` lists which generators.',
    attributes: { what: { type: 'array', doc: 'Generators excluded, e.g. ["town", "vegetation"].' } },
  },
};

const isEntry = (v) => v && typeof v === 'object' && !Array.isArray(v) && 'value' in v;

/** Plain value of an attribute (entry or plain). */
export const attrValue = (v) => (isEntry(v) ? v.value : v);

/**
 * Checks one layer (a parsed FeatureCollection). Returns a list of error
 * strings; empty when the layer is valid.
 */
export function validateLayer(layer, name = 'layer') {
  const errors = [];
  const err = (i, msg) => errors.push(`${name}#${i}: ${msg}`);
  if (layer?.type !== 'FeatureCollection' || !Array.isArray(layer.features)) return [`${name}: not a FeatureCollection`];
  const ids = new Set();
  layer.features.forEach((f, i) => {
    const pr = f.properties ?? {};
    const kind = KINDS[pr.kind];
    if (!kind) return err(i, `unknown kind ${pr.kind}`);
    if (!kind.geometry.includes(f.geometry?.type)) err(i, `${pr.kind} needs ${kind.geometry.join(' or ')}, got ${f.geometry?.type}`);
    if (!pr.id) err(i, 'missing id');
    else if (ids.has(pr.id)) err(i, `duplicate id ${pr.id}`);
    ids.add(pr.id);
    if (!STATUS[pr.evidence]) err(i, `unknown evidence ${pr.evidence}`);
    if (pr.evidence !== 'choice' && !SOURCES[pr.source]) err(i, `unknown source ${pr.source}`);
    for (const [k, v] of Object.entries(pr.attributes ?? {})) {
      const spec = kind.attributes[k];
      if (!spec) { err(i, `${pr.kind} has no attribute ${k}`); continue; }
      const value = attrValue(v);
      if (isEntry(v)) {
        if (!STATUS[v.status]) err(i, `${k}: unknown status ${v.status}`);
        if (v.status !== 'choice' && v.source && !SOURCES[v.source]) err(i, `${k}: unknown source ${v.source}`);
      }
      if (spec.type === 'number' && typeof value !== 'number') err(i, `${k} must be a number`);
      if (spec.type === 'string' && spec.values && !spec.values.includes(value)) err(i, `${k} must be one of ${spec.values.join(', ')}`);
      if (spec.type === 'boolean' && typeof value !== 'boolean') err(i, `${k} must be true or false`);
      if (spec.type === 'array' && !Array.isArray(value)) err(i, `${k} must be a list`);
    }
  });
  return errors;
}
