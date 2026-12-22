// What the map (M) alone is drawn from. Kept here rather than in
// src/shared/sources.js, which the bake reads, so that the map does not
// change a bake's inputs (tools/bake/cache.mjs); `naturalEarth` stands in
// for the entry there, of the map's former base image.
export const MAP_SOURCES = {
  etopo2022: {
    kind: 'dataset',
    cite: 'NOAA National Centers for Environmental Information (2022). ETOPO 2022 15 Arc-Second and 60 Arc-Second Global Relief Models (surface elevation). doi:10.25921/fd45-gt74.',
    licence: 'public domain',
    attribution: 'Map relief: NOAA ETOPO 2022 (public domain).',
  },
  naturalEarth: {
    kind: 'dataset',
    cite: 'Natural Earth, 1:10m lakes and playas, version 5.1.2. https://www.naturalearthdata.com/',
    licence: 'public domain',
    attribution: 'Map: salt flats and Lake Poopó, Natural Earth (public domain).',
  },
  tobler1993: {
    kind: 'work',
    cite: 'Tobler, W. (1993). *Three Presentations on Geographical Analysis and Modeling*. NCGIA Technical Report 93-1. Santa Barbara: National Center for Geographic Information and Analysis. The hiking function, by which the map draws roads between the centres they joined.',
  },
};
