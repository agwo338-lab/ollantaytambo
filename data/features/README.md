# Feature layers

Surveyed and traced features of the site, each with its own evidence. The
bake reads every `*.geojson` file here; the schema, with the list of kinds
and their attributes, is `src/shared/features/schema.js`, and the bake fails
on a layer that does not validate.

## Format

A layer is a GeoJSON FeatureCollection: WGS84 longitude/latitude
coordinates, heights in metres above sea level (EGM2008) where a coordinate
or attribute gives one. It carries a `layer` member describing where it
comes from:

```json
{
  "type": "FeatureCollection",
  "layer": {
    "title": "Kancha walls traced from Protzen's town plan",
    "source": "protzen2014",
    "ref": "Fig. 2.13",
    "method": "Georeferenced on 9 street corners (similarity transform), traced by hand",
    "georeference": {
      "transform": "similarity",
      "controlPoints": [{ "image": [412, 1180], "lonlat": [-72.26391, -13.25842], "what": "NE corner, Pata Calle × Kiswar" }],
      "rmse": 1.4
    },
    "notes": "Scans are not committed (copyright); see data/raw/."
  },
  "features": [
    {
      "type": "Feature",
      "geometry": { "type": "LineString", "coordinates": [[-72.26402, -13.25851], [-72.26377, -13.25829]] },
      "properties": {
        "id": "k11-north-wall",
        "kind": "wall",
        "label": "North wall of kancha 11",
        "source": "protzen2014",
        "ref": "Fig. 2.13",
        "evidence": "sourced",
        "article": "inca-town-of-ollantaytambo",
        "attributes": {
          "thickness": 0.9,
          "height": { "value": 3.2, "status": "measured", "source": "protzen2014", "ref": "p. 61" }
        }
      }
    }
  ]
}
```

- `id` is unique within the layer; elsewhere a feature is named `layer:id`.
- `evidence` is the status of the geometry (measured, sourced, inferred,
  choice). An attribute given as a plain value shares it; an attribute with
  its own basis is an entry `{ value, status, source?, ref?, note? }`.
  Attributes left out are filled from the parameter registry and count as
  typology.
- `supersedes: ["layer:id", ...]` replaces earlier features, for example a
  measured survey replacing a tracing. Superseded features are dropped.
- `label` and `article` are what the viewer names the feature and the
  encyclopedia article it links to.

## How layers combine

The bake builds the scene in a fixed order; each stage reads the features
of the kinds it handles from every layer:

1. **Ground.** The elevation model, with `surface` edits applied (removing
   modern embankments, levelling platforms, terrace treads). Everything
   below samples this edited ground, never the raw DEM. Edits must lie in
   the near-terrain region (4 × 3 km around the town).
2. **Claims.** `claim`, `kancha`, `building`, `platform` and `terrace`
   areas tell the procedural generators where not to work: typological
   kanchas are not built inside a surveyed compound, and vegetation is not
   placed on buildings, terraces or platforms.
3. **Structures.** Walls, buildings, openings, terraces, canals, streets
   and paths become geometry, taking measured attributes from the feature
   and the rest from the registry.
4. **Procedural fill.** The typological town and the vegetation fill what
   is left.

Every vertex the bake writes carries the index of the feature it came from
(procedural geometry uses its part's entry), and the scene's feature table
records each feature's label, kind, evidence, source, reference and which
attributes were measured. The viewer's readout and evidence overlay read
this table, so a traced wall shows as documented while the typological
house beside it shows as inferred. Areas (kanchas, buildings, platforms
and street outlines) also carry their outline in the table, so that the
viewer's reading panel (Q) opens the article of the most specific feature the
player stands in.

## Provenance and licences

- Trace from sources you can cite. Record the figure or sheet in `ref` and
  the georeferencing in the layer's `layer.georeference`, with its error.
- Do not commit scans of copyrighted plans or photographs: keep them in
  `data/raw/` (not committed) and commit only the traced coordinates and
  measurements, cited.
- Data derived from OpenStreetMap is ODbL; say so in `layer.notes` and keep
  the credit in `src/shared/sources.js`.
