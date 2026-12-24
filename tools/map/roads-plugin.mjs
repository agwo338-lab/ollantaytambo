// The Inca roads the model itself lays (data/sites/<id>/features/ and
// data/regions/<id>/features/, inca-roads.geojson), thinned for the map: the
// module `virtual:inca-roads` holds them as [lon, lat, lon, lat, ...], and as
// `heights` the ground at every point (m, from the regions' elevation models; null
// outside them), for the flights along them (src/player/route.js). Read
// when the page is built, so that a road changed there is changed on the map.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { lonLatToFrame, REGIONS } from '../../src/shared/config.js';

const ID = 'virtual:inca-roads', DATA = fileURLToPath(new URL('../../data/', import.meta.url));
const files = () => ['regions', 'sites'].flatMap((k) => readdirSync(`${DATA}${k}`).map((id) => `${DATA}${k}/${id}/features/inca-roads.geojson`)).filter(existsSync);

// Every point more than `far` degrees (about 6 m) from the last one kept.
function thin(line, far = 5.5e-5) {
  const out = [line[0]];
  for (const p of line.slice(1, -1)) if (Math.hypot(p[0] - out.at(-1)[0], p[1] - out.at(-1)[1]) > far) out.push(p);
  return [...out, line.at(-1)].flatMap(([x, y]) => [+x.toFixed(5), +y.toFixed(5)]);
}

// The ground at (lon, lat) by the regions' elevation models, whole metres, or null.
function groundOf() {
  const grids = Object.values(REGIONS).map((region) => {
    const f = `${DATA}regions/${region.id}/terrain/heightmap`, m = JSON.parse(readFileSync(`${f}.json`, 'utf8')), b = readFileSync(`${f}.f32`);
    return { region, m, h: new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)) };
  });
  return (lon, lat) => {
    for (const { region, m, h } of grids) {
      const p = lonLatToFrame(region.origin, lon, lat), i = (p.x - m.originX) / m.spacing, j = (p.z - m.originZ) / m.spacing, c = Math.floor(i), r = Math.floor(j), u = i - c, v = j - r;
      if (c < 0 || r < 0 || c >= m.width - 1 || r >= m.height - 1) continue;
      const k = r * m.width + c;
      return Math.round((h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + m.width] * (1 - u) + h[k + m.width + 1] * u) * v);
    }
    return null;
  };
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
      const ground = groundOf(), heights = lines.map((l) => Array.from({ length: l.length / 2 }, (_, i) => ground(l[2 * i], l[2 * i + 1])));
      return `export default ${JSON.stringify(lines)};\nexport const heights = ${JSON.stringify(heights)};`;
    },
  };
}
