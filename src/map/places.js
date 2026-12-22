// What the map (M) shows: its base images, the model's sites, places for
// orientation and the Inca roads.
//
// Roads: the trunk roads follow Hyslop (1984)'s map of the network as
// straight runs between the centres they joined (status inferred; the real
// courses wind), so they place the network, not its line on the ground.
// The road from Ollantaytambo to Machu Picchu is drawn on the valley floor
// to Q'anabamba and then along the Inca Trail as OpenStreetMap maps it
// (inca-trail.json). Coordinates of places: Wikipedia, OpenStreetMap
// (Nominatim) and the model's own frame; the sites' from config.js and the
// Machu Picchu research run (research/machu-picchu/2026-12-10-machu-picchu-sources.md).

import trail from './inca-trail.json';

export const MAP_IMAGES = [
  { id: 'andes', bounds: [-84, 6, -56, -42] }, // west, north, east, south
  // The Urubamba valley from the Copernicus DEM, faded in when zoomed.
  { id: 'urubamba', bounds: [-72.72, -13.02, -72.08, -13.40], fadeIn: [500, 900] },
];

// Sites in the model are those with an entry in SITES of src/shared/config.js;
// the rest are drawn as planned.
export const SITES = [
  { id: 'ollantaytambo', name: 'Ollantaytambo', lat: -13.2581, lon: -72.2633,
    text: 'Royal estate of Pachacuti on the Urubamba: the town of kanchas, Temple Hill and the terraces.' },
  { id: 'machu-picchu', name: 'Machu Picchu', lat: -13.1633, lon: -72.5456,
    text: 'Royal estate of Pachacuti on a ridge above the Urubamba gorge, two days from Ollantaytambo by the Inca road. The model shows the city on its ridge, the farm terraces and the temples; part of the city is still being redrawn from a laser scan.' },
];

// Orientation only. minScale/maxScale: px per degree between which the
// name shows.
const P = (name, lat, lon, minScale, extra = {}) => ({ name, lat, lon, minScale, ...extra });
export const PLACES = [
  P('Cusco', -13.5169, -71.9786, 0),
  P('Quito', -0.22, -78.5125, 0),
  P('Tumipampa', -2.9067, -78.9967, 0),
  P('Cajamarca', -7.1575, -78.5175, 0),
  P('Huánuco Pampa', -9.8742, -76.8158, 0),
  P('Hatun Xauxa', -11.775, -75.5, 0),
  P('Vilcashuamán', -13.6531, -73.954, 0),
  P('Pachacamac', -12.2567, -76.9003, 0),
  P('Chan Chan', -8.1058, -79.0744, 40),
  P('Tumbes', -3.5708, -80.4597, 40),
  P('Ingapirca', -2.5486, -78.8719, 80),
  P('Tambo Colorado', -13.7053, -75.8292, 80),
  P('Paria', -17.8228, -67.0197, 40),
  P('Chucuito', -15.8939, -69.8889, 40),
  P('Incallajta', -17.605, -65.4158, 60),
  P('Santiago', -33.4375, -70.65, 0),
  P('Pumpu', -10.9196, -76.2802, 80),
  P('Huamachuco', -7.8155, -78.0487, 120),
  P('Raqchi', -14.175, -71.3667, 120),
  P('Tupiza', -21.4375, -65.7158, 80),
  P('Uspallata', -32.5968, -69.3384, 80),
  P('Island of the Sun', -16.0206, -69.1764, 120),
  P('Pisac', -13.421, -71.8505, 300),
  P('Chinchero', -13.4098, -72.0439, 300),
  P('Saqsaywaman', -13.5078, -71.9822, 900),
  P('Vitcos', -13.0983, -72.9319, 300),
  P('Choquequirao', -13.3928, -72.8739, 300),
  P('Patallaqta', -13.2314, -72.4314, 900),
  P('Wiñay Wayna', -13.1928, -72.5364, 1500),
  P('Phuyupatamarka', -13.2068, -72.5302, 1500),
  P('Sayaqmarka', -13.228, -72.517, 1500),
  P('Runkurakay', -13.2267, -72.5053, 1500),
  P('Warmiwañusqa pass', -13.2428, -72.4842, 1500),
  P('Intipunku', -13.1696, -72.5339, 2500),
  P('Lake Titicaca', -15.825, -69.325, 0, { kind: 'region' }),
  P('Chinchaysuyu', -7.5, -77.2, 0, { kind: 'region', maxScale: 120 }),
  P('Collasuyu', -20.5, -67.6, 0, { kind: 'region', maxScale: 120 }),
  P('Antisuyu', -12.2, -70.6, 0, { kind: 'region', maxScale: 120 }),
  P('Cuntisuyu', -15.3, -73.4, 0, { kind: 'region', maxScale: 120 }),
];

// [lon, lat] runs. kind: trunk | road | trail (dashed); minScale and
// maxScale as above. The schematic roads give way when zoomed in close,
// where their straight runs would cross the mountains.
const L = (...pts) => pts.map(([lat, lon]) => [lon, lat]);
const CUSCO = [-13.5169, -71.9786];
export const ROADS = [
  // Chinchaysuyu: the highland trunk road north to Quito and Pasto.
  { kind: 'trunk', maxScale: 1200, points: L(CUSCO, [-13.4692, -72.4364], [-13.6346, -72.5727], [-13.6333, -72.8833], [-13.6575, -73.3833],
    [-13.6531, -73.954], [-13.1604, -74.2257], [-11.775, -75.5], [-10.9196, -76.2802], [-9.8742, -76.8158],
    [-9.4082, -77.1341], [-7.8155, -78.0487], [-7.5538, -78.0534], [-7.1575, -78.5175], [-5.2333, -79.4333],
    [-4.0529, -79.8053], [-3.5269, -79.3064], [-2.9067, -78.9967], [-2.5486, -78.8719], [-1.6731, -78.6483],
    [-0.9319, -78.6161], [-0.22, -78.5125], [1.2078, -77.2772]) },
  // Collasuyu: round Lake Titicaca and south to Chile and the Cuyo.
  { kind: 'trunk', maxScale: 1200, points: L(CUSCO, [-13.6861, -71.6228], [-14.175, -71.3667], [-14.9347, -70.62], [-15.0689, -70.4497],
    [-15.8939, -69.8889], [-16.3103, -69.5022], [-16.613, -69.0842], [-17.8228, -67.0197], [-19.5892, -65.7533],
    [-21.4375, -65.7158], [-23.5769, -65.3934], [-25.227, -64.5912], [-27.3665, -70.3323], [-29.9, -71.25],
    [-33.4375, -70.65]) },
  { kind: 'road', maxScale: 1200, points: L([-25.227, -64.5912], [-27.69, -67.18], [-32.5968, -69.3384], [-33.4375, -70.65]) },
  { kind: 'road', maxScale: 1200, points: L([-17.8228, -67.0197], [-17.605, -65.4158]) },
  // Cuntisuyu, towards Arequipa and the coast.
  { kind: 'road', maxScale: 1200, points: L(CUSCO, [-14.4578, -72.0816], [-16.3989, -71.5369]) },
  // The coast road, and the laterals that joined it to the highlands.
  { kind: 'road', maxScale: 1200, points: L([-3.5708, -80.4597], [-6.3333, -80.0], [-8.1058, -79.0744], [-12.2567, -76.9003],
    [-13.7053, -75.8292], [-14.3325, -75.4997], [-14.9236, -75.0806]) },
  { kind: 'road', maxScale: 1200, points: L([-7.1575, -78.5175], [-8.1058, -79.0744]) },
  { kind: 'road', maxScale: 1200, points: L([-11.775, -75.5], [-12.2567, -76.9003]) },
  { kind: 'road', maxScale: 1200, points: L([-13.6531, -73.954], [-13.6044, -75.3531], [-13.7053, -75.8292]) },
  // The Urubamba: Cusco by Chinchero and Yucay to Ollantaytambo; Pisac.
  { kind: 'road', maxScale: 1200, minScale: 200, points: L(CUSCO, [-13.4098, -72.0439], [-13.2919, -72.0776], [-13.2581, -72.2633]) },
  { kind: 'road', maxScale: 1200, minScale: 200, points: L(CUSCO, [-13.421, -71.8505]) },
  // Over the Panticalla pass to Vitcos and Vilcabamba.
  { kind: 'road', maxScale: 1200, minScale: 200, points: L([-13.2581, -72.2633], [-13.1382, -72.3018], [-13.1113, -72.9366], [-13.1204, -72.9768]) },
  // Ollantaytambo to Machu Picchu: down the valley floor, then the trail.
  { kind: 'road', minScale: 200, points: [[-72.2633, -13.2581], [-72.272, -13.2617], [-72.278, -13.2569], [-72.284, -13.2514],
    [-72.29, -13.2506], [-72.296, -13.2392], [-72.302, -13.2328], [-72.308, -13.2286], [-72.314, -13.2264], [-72.32, -13.2253],
    [-72.332, -13.2244], [-72.344, -13.2225], [-72.35, -13.2233], [-72.356, -13.2183], [-72.368, -13.2167],
    [-72.38, -13.215], [-72.3931, -13.2208], [-72.4073, -13.2293], trail.points[0]] },
  { kind: 'trail', minScale: 200, points: trail.points },
];
