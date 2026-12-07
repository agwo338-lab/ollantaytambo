// WGS84 geographic coordinates to UTM, for reading rasters in UTM projections
// (Sentinel-2 tiles). Transverse Mercator series after Snyder (1987),
// "Map Projections: A Working Manual", USGS Professional Paper 1395, pp. 61-64;
// accurate to well under a metre within a zone.

const A = 6378137;
const F = 1 / 298.257223563;
const E2 = F * (2 - F);
const EP2 = E2 / (1 - E2);
const K0 = 0.9996;

const meridianArc = (phi) => A * (
  (1 - E2 / 4 - (3 * E2 ** 2) / 64 - (5 * E2 ** 3) / 256) * phi
  - ((3 * E2) / 8 + (3 * E2 ** 2) / 32 + (45 * E2 ** 3) / 1024) * Math.sin(2 * phi)
  + ((15 * E2 ** 2) / 256 + (45 * E2 ** 3) / 1024) * Math.sin(4 * phi)
  - ((35 * E2 ** 3) / 3072) * Math.sin(6 * phi)
);

/**
 * Longitude/latitude (degrees) to UTM easting/northing (metres) in `zone`.
 * Southern-hemisphere northings carry the 10,000 km false northing when
 * `south` is true (EPSG:327xx).
 */
export function lonLatToUtm(lon, lat, zone, south = lat < 0) {
  const phi = (lat * Math.PI) / 180;
  const lam0 = ((zone * 6 - 183) * Math.PI) / 180;
  const lam = (lon * Math.PI) / 180;
  const sin = Math.sin(phi), cos = Math.cos(phi), tan = Math.tan(phi);
  const N = A / Math.sqrt(1 - E2 * sin * sin);
  const T = tan * tan;
  const C = EP2 * cos * cos;
  const a = (lam - lam0) * cos;
  const x = K0 * N * (a + ((1 - T + C) * a ** 3) / 6 + ((5 - 18 * T + T * T + 72 * C - 58 * EP2) * a ** 5) / 120);
  const y = K0 * (meridianArc(phi) + N * tan * (a * a / 2 + ((5 - T + 9 * C + 4 * C * C) * a ** 4) / 24
    + ((61 - 58 * T + T * T + 600 * C - 330 * EP2) * a ** 6) / 720));
  return { easting: 500000 + x, northing: south ? 10000000 + y : y };
}
