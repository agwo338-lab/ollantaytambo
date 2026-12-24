// What the map (M) shows besides its ground: the model's sites, places for
// orientation and the Inca roads. Sites and places are data; nothing in the
// map's code names one.
//
// Coordinates of places: Wikipedia, OpenStreetMap (Nominatim) and the model's
// own frame; the sites' from config.js and the Machu Picchu research run
// (research/machu-picchu/2026-12-10-machu-picchu-sources.md).

// Sites in the model are those with an entry in SITES of src/shared/config.js;
// the rest are drawn as planned.
export const SITES = [
  { id: 'ollantaytambo', name: 'Ollantaytambo', lat: -13.2581, lon: -72.2633,
    text: 'Royal estate of Pachacuti on the Urubamba: the town of kanchas, Temple Hill and the terraces.' },
  { id: 'machu-picchu', name: 'Machu Picchu', lat: -13.1633, lon: -72.5456,
    text: 'Royal estate of Pachacuti on a ridge above the Urubamba gorge, two days from Ollantaytambo by the Inca road. The model shows the city on its ridge, the farm terraces and the temples; part of the city is still being redrawn from a laser scan.' },
  { id: 'cusco', name: 'Cusco', lat: -13.51675, lon: -71.9788,
    text: 'Capital of the empire. The model begins on the hill above it: Saqsaywaman, whose three zigzag walls of great stones stand on the lines and levels of an open laser survey. The city itself is not built yet.' },
];

// Orientation only, the most important first (a name gives way to those
// before it). from, to: px per degree between which the name shows.
const P = (name, lat, lon, from, extra = {}) => ({ name, lat, lon, from, ...extra });
export const PLACES = [
  P('Quito', -0.22, -78.5125, 0),
  P('Cajamarca', -7.1575, -78.5175, 0),
  P('Tumipampa', -2.9067, -78.9967, 0),
  P('Pachacamac', -12.2567, -76.9003, 0),
  P('Huánuco Pampa', -9.8742, -76.8158, 0),
  P('Hatun Xauxa', -11.775, -75.5, 0),
  P('Vilcashuamán', -13.6531, -73.954, 0),
  P('Santiago', -33.4375, -70.65, 0),
  P('Chan Chan', -8.1058, -79.0744, 30),
  P('Paria', -17.8228, -67.0197, 25),
  P('Tumbes', -3.5708, -80.4597, 30),
  P('Chucuito', -15.8939, -69.8889, 40),
  P('Incallajta', -17.605, -65.4158, 50),
  P('Ingapirca', -2.5486, -78.8719, 70),
  P('Tambo Colorado', -13.7053, -75.8292, 60),
  P('Pumpu', -10.9196, -76.2802, 60),
  P('Tupiza', -21.4375, -65.7158, 50),
  P('Uspallata', -32.5968, -69.3384, 60),
  P('Huamachuco', -7.8155, -78.0487, 90),
  P('Raqchi', -14.175, -71.3667, 100),
  P('Island of the Sun', -16.0206, -69.1764, 100),
  P('Vitcos', -13.0983, -72.9319, 250),
  P('Choquequirao', -13.3928, -72.8739, 250),
  P('Pisac', -13.421, -71.8505, 250),
  P('Chinchero', -13.4098, -72.0439, 300),
  P('Saqsaywaman', -13.5078, -71.9822, 900),
  P('Patallaqta', -13.2314, -72.4252, 900),
  P('Wiñay Wayna', -13.1928, -72.5364, 1800),
  P('Phuyupatamarka', -13.2068, -72.5302, 1800),
  P('Sayaqmarka', -13.228, -72.517, 1800),
  P('Runkurakay', -13.2267, -72.5053, 1800),
  P('Warmiwañusqa pass', -13.2428, -72.4842, 1500),
  P('Intipunku', -13.1696, -72.5339, 2800),
];

// Names laid on the land and the water, centred on their point.
export const REGIONS = [
  P('Chinchaysuyu', -8.6, -75.2, 0, { kind: 'suyu', size: 17, to: 70 }),
  P('Antisuyu', -11.4, -69.6, 0, { kind: 'suyu', size: 17, to: 70 }),
  P('Collasuyu', -21.6, -67.4, 0, { kind: 'suyu', size: 17, to: 70 }),
  P('Cuntisuyu', -16.4, -73.7, 0, { kind: 'suyu', size: 17, to: 70 }),
  P('Lake Titicaca', -15.86, -69.36, 45, { kind: 'water' }),
];

const L = (...pts) => pts.map(([lat, lon]) => [lon, lat]);
const CUSCO = [-13.5169, -71.9786], OLLANTAYTAMBO = [-13.2581, -72.2633];

// Roads whose course is not surveyed. The network is Hyslop's (1984) map of
// it: which centres a road joined (`through`, in order). Between two of them
// tools/map/lines.mjs takes the quickest way on foot over the relief, so the
// line keeps to the country a road could cross but is not the road's own
// course (status inferred); run it again after a change here. from, to: px
// per degree between which the road shows.
export const PATHS = [
  // Chinchaysuyu: the highland trunk road north to Quito and Pasto.
  { id: 'chinchaysuyu', kind: 'trunk', through: L(CUSCO, [-13.4692, -72.4364], [-13.6346, -72.5727], [-13.6333, -72.8833], [-13.6575, -73.3833],
    [-13.6531, -73.954], [-13.1604, -74.2257], [-11.775, -75.5], [-10.9196, -76.2802], [-9.8742, -76.8158],
    [-9.4082, -77.1341], [-7.8155, -78.0487], [-7.5538, -78.0534], [-7.1575, -78.5175], [-5.2333, -79.4333],
    [-4.0529, -79.8053], [-3.5269, -79.3064], [-2.9067, -78.9967], [-2.5486, -78.8719], [-1.6731, -78.6483],
    [-0.9319, -78.6161], [-0.22, -78.5125], [1.2078, -77.2772]) },
  // Collasuyu: round Lake Titicaca and south to Chile and the Cuyo.
  { id: 'collasuyu', kind: 'trunk', through: L(CUSCO, [-13.6861, -71.6228], [-14.175, -71.3667], [-14.9347, -70.62], [-15.0689, -70.4497],
    [-15.8939, -69.8889], [-16.3103, -69.5022], [-16.613, -69.0842], [-17.8228, -67.0197], [-19.5892, -65.7533],
    [-21.4375, -65.7158], [-23.5769, -65.3934], [-25.227, -64.5912], [-27.3665, -70.3323], [-29.9, -71.25],
    [-33.4375, -70.65]) },
  { id: 'cuyo', kind: 'road', through: L([-25.227, -64.5912], [-27.69, -67.18], [-32.5968, -69.3384], [-33.4375, -70.65]) },
  { id: 'incallajta', kind: 'road', through: L([-17.8228, -67.0197], [-17.605, -65.4158]) },
  // Cuntisuyu, towards Arequipa and the coast.
  { id: 'cuntisuyu', kind: 'road', through: L(CUSCO, [-14.4578, -72.0816], [-16.3989, -71.5369]) },
  // The coast road, and the laterals that joined it to the highlands.
  { id: 'coast', kind: 'road', through: L([-3.5708, -80.4597], [-6.3333, -80.0], [-8.1058, -79.0744], [-12.2567, -76.9003],
    [-13.7053, -75.8292], [-14.3325, -75.4997], [-14.9236, -75.0806]) },
  { id: 'moche', kind: 'road', through: L([-7.1575, -78.5175], [-8.1058, -79.0744]) },
  { id: 'lurin', kind: 'road', through: L([-11.775, -75.5], [-12.2567, -76.9003]) },
  { id: 'pisco', kind: 'road', through: L([-13.6531, -73.954], [-13.6044, -75.3531], [-13.7053, -75.8292]) },
  // The Urubamba: Cusco by Chinchero and Yucay to Ollantaytambo; Pisac.
  { id: 'chinchero', kind: 'road', from: 200, through: L(CUSCO, [-13.4098, -72.0439], [-13.3211, -72.0848], OLLANTAYTAMBO) },
  { id: 'pisac', kind: 'road', from: 200, through: L(CUSCO, [-13.421, -71.8505]) },
  // Over the Panticalla pass to Vitcos and Vilcabamba.
  { id: 'vilcabamba', kind: 'road', from: 200, through: L(OLLANTAYTAMBO, [-13.1382, -72.3018], [-13.1113, -72.9366], [-13.1204, -72.9768]) },
  // Down the valley to Q'anabamba, where the Inca Trail begins.
  { id: 'qanabamba', kind: 'road', from: 200, through: L(OLLANTAYTAMBO, [-13.2149, -72.3822]) },
];
