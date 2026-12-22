// Machu Picchu's stonework as the stone maps draw it (src/render/stones.js,
// generated at the start of the viewer by the project's own code) and the
// corner stones, jambs and lintels. Lengths in metres. Sizes are read by eye
// against people in openly licensed photographs (commonsMasonry), so they are
// rough. research/machu-picchu/2026-12-22-masonry-inspection.md.
import { p } from '../../schema.js';

export const MP_MASONRY = {
  title: 'Masonry: Machu Picchu',
  map: {
    size: p('Stone maps: length and height of the tile', [9.6, 3.2], 'm', 'choice', null,
      'Each kind of masonry is one periodic map, repeating along a wall every 9.6 m from an offset of the wall\'s own and every 3.2 m up.'),
    pixels: p('Stone maps: texels of the tile', [1536, 512], 'texels', 'choice', null,
      '6.25 mm a texel; three kinds of 1536 × 512 RGBA with their mipmaps take 12.6 MB of graphics memory.'),
    slope: p('Stone maps: greatest slope of a face stored', 1.4, 'm/m', 'choice', null, 'The range of the two slope channels.'),
  },
  terrace: {
    length: p('Terrace and platform walls: lengths of the common stones', [0.17, 0.55], 'm', 'inferred', 'commonsMasonry',
      'UT2, GH2, ET2 and IH2: irregular, angular split granite, most stones 0.15–0.5 m.'),
    aspect: p('Terrace walls: height of a stone over its length', [0.5, 0.9], '', 'inferred', 'commonsMasonry'),
    large: p('Terrace walls: large stones per tile, their length and height', [26, 0.6, 1.1, 0.36, 0.62], '(count, m, m, m, m)', 'inferred', 'commonsMasonry',
      'A few stones over half a metre and some over a metre, more of them at the foot (GH2, ET2, UT2); about one in three square metres here.'),
    footShare: p('Terrace walls: share of the large stones in the lowest metre of the tile', 0.6, '', 'inferred', 'commonsMasonry'),
    courses: p('Terrace walls: chance a stone\'s head is set level with its neighbour\'s', 0.25, '', 'inferred', 'commonsMasonry', 'Beds run level for a metre or two and break (UT2, GH2).'),
    cut: p('Terrace walls: corners cut off the stones, share of the shorter side', 0.5, '', 'choice', null, 'Angular, many-sided stones.'),
    joint: p('Terrace walls: greatest width of the open joint', 0.02, 'm', 'inferred', 'commonsMasonry', 'Narrow, dry, uneven; many stones touch (width down to none).'),
    relief: p('Terrace walls: stand of the faces one before another, and tilt of a split face', [0.05, 0.42], '(m, m/m)', 'inferred', 'commonsMasonry'),
    depth: p('Terrace walls: depth of an open joint', 0.09, 'm', 'choice', null, 'Dry-laid: the joints are dark because they are deep.'),
    round: p('Terrace walls: width over which a face breaks away into its joint', 0.022, 'm', 'choice', null),
    packing: p('Terrace walls: smallest packing stone, radius', 0.018, 'm', 'inferred', 'commonsMasonry', 'Small stones, a hand\'s size and less, in every gap.'),
  },
  house: {
    length: p('House and enclosure walls: lengths of the stones', [0.2, 0.42], 'm', 'inferred', 'commonsMasonry', 'MG2 above the lintel, SR3, IH2\'s upper storey, TS1, GH2\'s gable: more even, roughly squared.'),
    aspect: p('House walls: height of a stone over its length', [0.55, 0.8], '', 'inferred', 'commonsMasonry'),
    large: p('House walls: large stones per tile, their length and height', [6, 0.45, 0.65, 0.3, 0.4], '(count, m, m, m, m)', 'inferred', 'commonsMasonry'),
    footShare: p('House walls: share of the large stones in the lowest metre of the tile', 0.7, '', 'choice', null),
    courses: p('House walls: chance a stone\'s head is set level with its neighbour\'s', 0.75, '', 'inferred', 'commonsMasonry', 'Clearer courses than the terraces\'.'),
    cut: p('House walls: corners cut off the stones, share of the shorter side', 0.3, '', 'choice', null),
    joint: p('House walls: greatest width of the joint', 0.026, 'm', 'inferred', 'commonsMasonry'),
    relief: p('House walls: stand of the faces one before another, and tilt of a face', [0.025, 0.2], '(m, m/m)', 'inferred', 'commonsMasonry'),
    depth: p('House walls: set-back of the clay in the joints', 0.025, 'm', 'inferred', 'commonsMasonry', 'Clay in the joints set back from the face (SR3, TS1); how much is conservation work is open (MP227).'),
    clay: p('House walls: clay of the joints, albedo over the granite\'s', [1.15, 0.92, 0.7], '(r, g, b)', 'choice', 'puelles2020', 'A yellow-brown clay mortar (Puelles, Tomo I p. 418, "with mortar").'),
    round: p('House walls: width over which a face breaks away into its joint', 0.02, 'm', 'choice', null),
    packing: p('House walls: smallest packing stone, radius', 0.022, 'm', 'choice', null),
  },
  fitted: {
    length: p('Fitted walls: lengths of the blocks', [0.4, 1.0], 'm', 'inferred', 'commonsMasonry', 'IH2 (the lower third of the house on the hill), MG1, MG2, TW2, MG3: large, polygonal or nearly rectangular blocks.'),
    aspect: p('Fitted walls: height of a block over its length', [0.55, 0.9], '', 'inferred', 'commonsMasonry'),
    large: p('Fitted walls: large blocks per tile, their length and height', [6, 0.8, 1.1, 0.55, 0.7], '(count, m, m, m, m)', 'inferred', 'commonsMasonry'),
    footShare: p('Fitted walls: share of the large blocks in the lowest metre of the tile', 0.6, '', 'choice', null),
    courses: p('Fitted walls: chance a block\'s head is set level with its neighbour\'s', 0.55, '', 'choice', null),
    cut: p('Fitted walls: corners cut off the blocks, share of the shorter side', 0.3, '', 'inferred', 'commonsMasonry', 'Polygonal fitting.'),
    joint: p('Fitted walls: width of the joint', 0.007, 'm', 'inferred', 'commonsMasonry', 'Closed hairline joints.'),
    relief: p('Fitted walls: stand of the faces one before another, and tilt of a face', [0.006, 0.05], '(m, m/m)', 'choice', null),
    depth: p('Fitted walls: depth of the joint', 0.02, 'm', 'choice', null),
    round: p('Fitted walls: width over which a face is cushioned into its joint', 0.075, 'm', 'inferred', 'commonsMasonry', 'The cushioned faces of the fitted work.'),
    packing: p('Fitted walls: smallest packing stone, radius', 1, 'm', 'choice', null, 'None: the blocks are fitted to each other.'),
  },
  stone: {
    tone: p('Stones: spread of the tone from stone to stone (of one, standard deviation)', 0.12, '', 'inferred', 'commonsMasonry', 'Mid grey to warm buff, varied from stone to stone.'),
    warmth: p('Stones: greatest shift of a stone towards cool grey or warm buff, red over and blue under', 0.1, '', 'inferred', 'commonsMasonry'),
    crust: p('Stones: share of the faces under dark crust, and its albedo over the stone\'s', [0.2, 0.62], '', 'inferred', 'commonsMasonry', 'Dark crust and streaks; less than today in 1520, the walls then 50 to 70 years old.'),
    lichen: p('Stones: pale lichen spots per square metre, their radius and albedo over the stone\'s', [9, 0.035, 1.45], '(1/m², m, ×)', 'inferred', 'commonsMasonry', 'Spots a few centimetres across.'),
  },
  quoin: {
    course: p('Corner stones: height of a course', 0.34, 'm', 'inferred', 'commonsMasonry',
      'Everywhere at corners larger squared stones laid long and short in turn, so the corner is a straight strong line (GH2, TS1, IH2).'),
    length: p('Corner stones: length from the corner, long and short, in turn on each face', [0.72, 0.4], 'm', 'inferred', 'commonsMasonry', 'A long stone on one face is the short end on the other.'),
  },
  door: {
    jamb: p('Doorways: width of the jamb blocks beside the opening, long and short in turn', [0.55, 0.34], 'm', 'inferred', 'commonsMasonry',
      'Jambs of large dressed blocks, two to four to the height (MG2, MG3, TS2).'),
    lintel: p('Doorways: length and depth of the lintel stone', [1.7, 0.36], 'm', 'inferred', 'commonsMasonry', 'A single stone 1.5–2 m long and 0.3–0.5 m deep (MG2, MG3, TS2).'),
    small: p('Windows: depth of the small lintel stone', 0.13, 'm', 'inferred', 'commonsMasonry', 'Windows and niches have small lintel stones; those of the niches, inside the plastered rooms, are not drawn.'),
    proud: p('Doorways: stand of the dressed stones before the wall face', 0.022, 'm', 'choice', null, 'Separate slabs on the wall, the joints between them narrow.'),
    joint: p('Doorways: half the joint between the dressed stones', 0.008, 'm', 'choice', null),
  },
};
