// The Inca roads the model itself lays (data/sites/<id>/features/ and
// data/regions/<id>/features/, inca-roads.geojson), thinned for the map: the
// module `virtual:inca-roads` holds them as [lon, lat, lon, lat, ...]. Read
// when the page is built, so that a road changed there is changed on the map.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ID = 'virtual:inca-roads', DATA = fileURLToPath(new URL('../../data/', import.meta.url));
const files = () => ['regions', 'sites'].flatMap((k) => readdirSync(`${DATA}${k}`).map((id) => `${DATA}${k}/${id}/features/inca-roads.geojson`)).filter(existsSync);

// Every point more than `far` degrees (about 6 m) from the last one kept.
function thin(line, far = 5.5e-5) {
  const out = [line[0]];
  for (const p of line.slice(1, -1)) if (Math.hypot(p[0] - out.at(-1)[0], p[1] - out.at(-1)[1]) > far) out.push(p);
  return [...out, line.at(-1)].flatMap(([x, y]) => [+x.toFixed(5), +y.toFixed(5)]);
}

export function mapRoadsPlugin() {
  return {
    name: 'map-roads',
    resolveId: (id) => (id === ID ? `\0${ID}` : null),
    load(id) {
      if (id !== `\0${ID}`) return null;
      const lines = [];
      for (const f of files()) {
        this.addWatchFile(f);
        for (const { geometry: g } of JSON.parse(readFileSync(f, 'utf8')).features) {
          if (g.type === 'LineString') lines.push(thin(g.coordinates));
          if (g.type === 'MultiLineString') lines.push(...g.coordinates.map((l) => thin(l)));
        }
      }
      return `export default ${JSON.stringify(lines)};`;
    },
  };
}
