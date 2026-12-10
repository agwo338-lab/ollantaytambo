# Feature layers: Machu Picchu

Format and schema as for Ollantaytambo (`../../ollantaytambo/features/README.md`,
`src/shared/features/schema.js`). Each layer's `layer` member gives its
source, method and licence.

| Layer | Kinds | Made by |
|---|---|---|
| `llaqta-terraces` | `terrace` (161, `use` field or platform), `path` with `surface: steps` (18) | `node tools/osm-terraces.mjs` from `osm/llaqta.json` (OpenStreetMap, ODbL); each wall's direction checked against the surface model (MP24) |
| `llaqta-buildings` | `claim` (93) | the same tool; outlines kept for the buildings stage, not levelled |
| `llaqta-plazas` | `platform` (3) | drawn after Astete (Tomo I p. 321); the Pisonay from an OpenStreetMap lawn |

Build order: the terrace builder (`tools/bake/terraces.mjs`, through
`tools/bake/parts/llaqta.mjs`) levels the treads behind the walls, then the
plazas where no tread lies, then cuts its ground into the near terrain.
