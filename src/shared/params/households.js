// Households at 09:00 on 20 May 1520, in the maize harvest: who is at home, what each household is
// doing, and the things each task puts on the ground. The courts are built
// from these, so that every person and object there belongs to a task in
// progress or just done. Research: research/empire/2026-12-08-daily-round.md (the
// day and the scene cards), 2026-12-08-activity-traces.md (the steps of each
// task and what they leave) and 2026-12-08-household-activity-areas.md
// (where work and refuse sat in excavated courts); the May values from
// research/ollantaytambo/2026-12-10-may-1520-harvest-and-people.md.
import { p } from './schema.js';

export const HOUSEHOLDS = {
  title: 'Households',
  present: {
    woman: p('Share of households with the woman of the house at home', 0.5, '', 'choice', 'rowe1946',
      'In May men and women reap together (Rowe 1946 p. 213) and the women carry the cut stalks (Guaman Poma p. [1154]), so at 09:00 half the households are at the fields (May research: about 45 % with no working adult at the house). The rest shell, sort and store the maize brought in. An absent household\'s doorway is closed with the cane hurdle and stones (Cobo Bk. 14 ch. 3).'),
    children: p('Children at home per household', [0, 3], 'count', 'inferred', 'guamanPoma1615',
      'Poma pp. 205–236: girls of 5–9 serve at home and mind the small ones, older girls herd, cook and fetch; most boys of 9–12 are out snaring birds and herding. About 26 residents per kancha (Protzen).'),
    old: p('Share of households with an old person at home', 0.65, '', 'inferred', 'guamanPoma1615', 'Poma pp. 199–201, 220–222: the old sit at the door, mind children, keep the guinea pigs and ducks, twist cord; in the harvest they keep the house while the adults are at the fields (May research).'),
    oldHusk: p('Share of households without the woman at home where an old person shells the harvest', 0.7, '', 'choice', 'guamanPoma1615', 'Poma pp. 199–201, 220–222: the old keep the house and do light work; in May the shelling and sorting of the harvest (p. [1153]) is such work.'),
    man: p('Share of households with an adult man at home', 0.25, '', 'choice', 'rowe1946',
      'Most men are reaping or carrying (Rowe 1946 p. 213; Guaman Poma p. [1153]); some are away on Huayna Capac\'s northern campaigns or other turns of labour service (about 15 %, range 8–25 %: no source gives the Cuzco-valley share). Those at home are craftsmen, the excused, or men husking and storing the maize brought in.'),
    infant: p('Share of households with an infant', 0.35, '', 'choice', null, 'Infant placement: cradle on the ground (0.5), on the back in the shawl (0.35), toddler in the pit (0.15), after Cobo Bk. 14 ch. 6 and Garcilaso Bk. IV ch. 12.'),
    infantPlace: p('Infant placement: cradle on the ground, on the back, toddler in the pit', [0.5, 0.35, 0.15], '', 'inferred', 'cobo1895',
      'Cobo Bk. 14 ch. 6: the cradle carried on the back and set on its feet by the mother at work; Garcilaso Bk. IV ch. 12: never in arms; the crawling child put in a rag-lined pit with toys.'),
  },
  // Rank across the grid (research/ollantaytambo/2026-12-09-rank-and-specialist-kanchas.md).
  // Protzen (p. 118, after Niles) reads the kanchas' size, fitted street walls
  // and double-jambed gates as marks of a class of high status, but does not
  // say who lived in any one; the northern blocks are fieldstone and looser.
  rank: {
    south: p('Southern walled kanchas: households above the commoner baseline', 1, 'flag', 'sourced', 'protzen2014',
      'Protzen p. 118: "aún se desconoce quiénes ocuparon las kancha"; size, fitted stone and double-jambed entrances indicate a class of high status (administrators, accountants and specialists with their families, or nobles of Cuzco as at Chinchero). Applies to the class, not to any one kancha.'),
    tiers: p('Southern kanchas by tier, nearest the plaza first: lord, official or specialist family, retainers', [0.25, 0.5, 0.25], '', 'choice', 'protzen2014',
      'No source gives shares or a gradient. Graded by distance to the plaza, after the Inca practice of ordering rank by nearness to the central space (comparison, not tied to a source read).'),
    north: p('Northern fieldstone blocks: lodging and service compounds, households of the commoner kit', 1, 'flag', 'inferred', 'protzen2014',
      'Protzen pp. 119–120, 474: unwalled, irregular, large buildings, no occupants named; their use against the south is an open question. Read here as service and lodging space.'),
    northEmpty: p('Share of northern households away from their doors (lodgers, corvée)', 0.1, '', 'choice', null, 'Lodging and service space is full in the harvest and with the Temple works going on: crews come in to the estate (May research).'),
    band: {
      centre: p('Painted band: height of its middle above the floor (mid-niche)', 1.8, 'm', 'inferred', 'protzen2014',
        'Ch. 13, Fig. 13.24: at Choqana a black band runs across the wall and through a niche at mid-niche height; niche sill 1.35 m and height 0.9 m here.'),
      width: p('Painted band: width', 0.13, 'm', 'choice', 'protzen2014', 'Not given; 0.12–0.15 m proposed in the painted-wares research §2.2.'),
      colour: p('Painted band: black over clay plaster, linear albedo', [0.035, 0.03, 0.027], 'linear RGB', 'choice', null, 'No measurement; a dull carbon black.'),
    },
    hallLodged: p('Share of bays in the great halls with someone\'s bedding and gear', 0.6, '', 'choice', 'morris2013',
      'Morris reads the halls of the provincial centres as lodging for soldiers and corvée workers; in the harvest of 1520, with the Temple works going on, most bays hold the gear of people doing their turn of labour, who are out at work at 09:00.'),
    servants: p('Servants about a lord: serving girls and women, an old doorkeeper', [2, 3], 'count', 'choice', 'guamanPoma1615',
      'Guaman Poma\'s age grades: girls of about nine serve noblewomen, old men keep doors. No count in any source.'),
    duho: p('Duho, at most one per kancha, in a lord\'s household', 1, 'count', 'sourced', 'cobo1895',
      'Cobo Bk. 14 ch. 4: only caciques and lords by the Inca\'s grant sat on the duho. Rank shows in serving ware, cloth, the duho and servants, not in the cooking kit (Morris 2013 pp. 40–42).'),
    painted: p('Share of stored and serving vessels that are painted, by tier: lord, official, retainer and north', [0.5, 0.25, 0.05], '', 'choice', 'morris2013',
      'Morris 2013 pp. 40–42: in ordinary Huánuco Pampa houses large jars, sooted cooking pots and serving bowls with little paint; offering and elite contexts far more painted. Shares are choices.'),
  },
  // Kanchas given over to one work (research/ollantaytambo/2026-12-09-rank-and-specialist-kanchas.md
  // §5.2). None is attested at Ollantaytambo; the kinds are attested in Inca centres.
  special: {
    weaving: p('One kancha of women weaving and brewing for the estate (aqllawasi type)', 1, 'count', 'inferred', 'morris2013',
      'Huánuco Pampa unit VB5 (Morris 2013 pp. 72–77): a walled compound of 50 buildings with one entrance, 200–300 spindle whorls and over 100 other weaving tools in 20 excavated buildings, tonnes of large-jar sherds; read as aqllakuna making cloth and chicha. Its place at Ollantaytambo is a choice.'),
    weavers: p('Women and girls at work in the weaving kancha at 09:00', [10, 16], 'count', 'choice', 'morris2013',
      'Scaled from VB5 (2.5–5 people per building, Morris p. 73) to a kancha of four to six houses; an old overseer seated and an old man at the gate.'),
    jars: p('Large brewing and storage jars in the weaving kancha', [4, 8], 'count', 'choice', 'morris2013', 'VB5: several thousand jars across 50 buildings (Morris pp. 72, 174); two grinding stones for the malt.'),
    accounting: p('One kancha of the estate\'s accountants (khipukamayuq) and its administrator', 1, 'count', 'choice', 'protzen2014',
      'Protzen p. 118 names "contadores" among the possible occupants; Morris p. 41: low stone benches and 60–80 % storage jars in Huánuco Pampa\'s storage-control buildings; khipu after Guaman Poma p. 337. Not attested at Ollantaytambo.'),
    clerks: p('Khipukamayuq at work with the administrator', [2, 3], 'count', 'choice', 'morris2013'),
  },
  // The household's state at 09:00, one per household with the woman at home
  // (a partition): the scene cards of the daily-round note, §7.
  cards: {
    meal: p('Meal just ending by the door', 0.22, '', 'sourced', 'cobo1895',
      'Cobo Bk. 14 ch. 5 and Garcilaso Bk. VI ch. 1: the main meal "a las ocho ó nueve de la mañana", eaten on the bare ground, knees drawn up; the woman serves from her pots, behind her husband back to back when he is there. Plates of clay and wood, gourds, cups (kero). Placement at the door is inferred.'),
    textile: p('Spinning and weaving at the door', 0.2, '', 'sourced', 'cobo1895',
      'Cobo Bk. 14 ch. 11: the loom set up outside the door or in the patio; spinning seated with the spindle resting in a small dish, or walking; in Poma\'s May (p. [1153]) community cloth is woven. Women in company (Garcilaso Bk. IV ch. 13).'),
    grind: p('Grinding and cooking', 0.08, '', 'sourced', 'cobo1895', 'Cobo Bk. 14 ch. 4: the half-moon rocker on a broad flat stone, rocked by its horns; flour sifted by hand on a cloth (Cobo Bk. 4).'),
    harvest: p('Husking, shelling and sorting the harvest', 0.26, '', 'sourced', 'guamanPoma1615',
      'Poma p. [1153], May: the maize heaped, husked and shelled and sorted into four lots (seed, first-class, empty, grub-eaten); p. [247]: Aymoray, the food carried to house and store. Rowe 1946 p. 213: the grain taken from the ears and stored in the house. Kernels by hand onto a cloth (Cobo Bk. 4); colours and cob sizes from Cobo.'),
    brew: p('Brewing chicha', 0.05, '', 'inferred', 'cobo1895',
      'Cobo Bk. 14 ch. 4: 4–6 arrobas brewed about weekly, kept in jars, the only liquid in the house; chewed-maize chicha (Cobo Bk. 4), sprouted-maize sora banned by the Incas (Garcilaso Bk. VIII). Outdoor fire after Cane 2011 (a patio hearth in two of 28 Mantaro compounds).'),
    childcare: p('Minding the small children', 0.08, '', 'sourced', 'guamanPoma1615', 'Poma pp. 209, 232: girls of 5–9 rock cradles and amuse the crawling babies; the grandmother helps.'),
    repair: p('Repairs and cord work', 0.02, '', 'inferred', 'guamanPoma1615', 'Raising and roofing houses is June work (Poma p. 1156), so in May only cord: ropes of ichu (Cobo Bk. 4); old men twist cord (Poma p. 199).'),
    rest: p('Resting and visiting', 0.04, '', 'inferred', 'garcilaso1609', 'Garcilaso Bk. IV ch. 13: women visit each other with their spinning; elders sit through the day (Cobo Bk. 14 ch. 5).'),
    empty: p('Nobody in front of the house', 0.06, '', 'choice', 'cobo1895', 'Household indoors or away; the doorway shut with the cane hurdle, stones propped against it to show nobody is home (Cobo Bk. 14 ch. 3).'),
    inspect: p('Officials counting the household\'s stores (per court)', 0.04, '', 'choice', 'guamanPoma1615',
      'Poma p. [247]: in May the communities\' stores and herds are inspected; the count house by house (food, herbs, firewood, straw, guinea pigs, ducks) is his June (p. 249). One court in about twenty-five; the official with a knotted-cord recorder (khipu) at a door, the stores brought out.'),
  },
  // What every household's front shows besides its task: the last steps done.
  traces: {
    water: p('Share of households with a jar of water just carried in, set down by the door', 0.3, '', 'inferred', 'cobo1895',
      'Cobo Bk. 14 ch. 4: no water kept in the house ("ni aun agua"), so water is fetched as needed from the street channels by girls and women (Poma p. 232); a carried jar stands at the door, never a storage tank.'),
    sweep: p('Share of households whose door front was swept this morning', 0.45, '', 'inferred', 'guamanPoma1615',
      'Poma pp. 228, 232: girls clean the house each day. A swept fan before the door and a small heap of sweepings at the wall.'),
    broom: p('Ichu broom: length, thickness', [0.8, 0.1], 'm', 'choice', 'cobo1895', 'Material not recorded; Cobo Bk. 4 lists the ichu kinds used for mats and ropes. A handleless bundle tied with cord.'),
    fodder: p('Share of households with a bundle of cut grass or maize leaves at the door for the guinea pigs', 0.4, '', 'inferred', 'cobo1895',
      'Cobo Bk. 4: maize leaves "maravilloso pasto", plentiful in the harvest; cuy kept indoors (Cobo Bk. 9 ch. 46).'),
    tools: p('Share of households with a foot plough (taclla) leaning by the door', 0.15, '', 'inferred', 'cobo1895',
      'Cobo (1890–95 ed., vol. IV p. 190): a staff as thick as the wrist and a little over two cubits, hooked handle and footrest; in May most are out at the fields with their owners, so few stand at the door.'),
    taclla: p('Foot plough (taclla) length', 1.1, 'm', 'sourced', 'cobo1895', 'Cobo: "poco más de dos codos" (about 0.9–1.0 m) plus the hooked handle; Rowe gives about 1.8 m.'),
    fuelAtHand: p('Twigs and dung cakes at a cooking door', [4, 8], 'count', 'sourced', 'cobo1895', 'Cobo Bk. 14 ch. 4: never more than two sticks put in by their ends; fuel is scarce, so only a few twigs and cakes lie at hand.'),
  },
  court: {
    midden: p('Ash and sweepings patches per court, at a wall foot or corner', [0, 2], 'count', 'inferred', 'cane2011',
      'Cane 2011 (Mantaro compounds): middens along patio walls and in corners, never in the middle; ash tipped beside a doorway. Kept small (choice).'),
    middenWidth: p('Width of an ash and sweepings patch', [0.5, 1.0], 'm', 'choice', null, 'Not measured anywhere.'),
    outdoorFire: p('Share of courts with a fire burning in a corner', 0.25, '', 'choice', 'cane2011', 'Two of 28 Mantaro patio groups had a patio hearth; here the brewing fire and one cooking corner.'),
    clearPath: p('Width kept clear from the gate to the doors', 2.0, 'm', 'choice', null, 'Courts are the passage to four to eight doors; Cane notes trampled, debris-poor patio centres.'),
    yard: p('Depth of the work strip before a door', [0.6, 3.6], 'm', 'inferred', 'cobo1895', 'Cobo: work "a las puertas de sus casas de la parte de afuera"; debris densest before the cooking doors (Cane 2011).'),
  },
  // Inside the house: what is kept there (Cobo Bk. 14 ch. 4; the household-objects note, 2026-12-07).
  stores: {
    vessels: p('Vessels stored along the side wall of a room', [3, 7], 'count', 'inferred', 'cobo1895',
      'Cobo Bk. 14 ch. 4: houses hold "gran cantidad de cántaros grandes y pequeños" and three or four kinds of cups, more for chicha than for food. One excavated Machu Picchu room (conjunto 13, room 3) held 34 cooking pots, 7 aryballoi, 8 raki, 8 lids and 15 plates (Bastante et al. 2020, p. 176, via the household-objects note). The count per room is a choice well below that.'),
    mix: p('Shares of the stored vessels: cooking pots, aryballoi, wide jars', [0.6, 0.2, 0.2], '', 'inferred', 'bingham1915',
      'Cooking pots outnumber aryballoi about five to one in the counted room (Bastante et al. 2020); wide jars after Bingham\'s pithos. Pots stand upright, covered or bare, or upside down (choice).'),
    pithos: p('Wide-mouthed jar: height, width', [0.42, 0.34], 'm', 'measured', 'bingham1915', 'Type 8A at Machu Picchu, 42 × 34 cm, "rare"; unpainted here (choice).'),
    clothes: p('Rooms with a jar of clothes, its mouth tied over with cloth', 0.5, '', 'inferred', 'cobo1895',
      'Cobo Bk. 14 ch. 4: clothes, and the one other change kept for festivals, were stored in jars, "que no tuvieron otras arcas, baules ni escaparates". The cloth tie is a choice.'),
    partition: p('Rooms with a walled-off corner of stored maize (apartadijo)', 0.3, '', 'sourced', 'cobo1895',
      'Cobo Bk. 14 ch. 4: stores kept inside in large jars, "o en algun apartadijo que para esto hacen", or outside in small bins. The share is a choice.'),
    partitionSize: p('The maize corner: length along the side wall, reach into the room, wall height', [1.1, 0.9, 0.7], 'm', 'choice', 'cobo1895',
      'A low wall of fieldstone and mud across a corner (household-objects note: 0.8–1.0 m, a choice); kept low so that the maize shows over it.'),
    pegGoods: p('Pegs with something hung on them', 0.55, '', 'choice', 'protzen2014',
      'Protzen records the pegs between the niches (ch. 2), not what hung there: here a coca bag (chuspa), a coil of cord, a bottle gourd on a cord.'),
  },
  objects: {
    cradle: p('Cradle (quirau): length, width, height of the head legs', [0.7, 0.28, 0.2], 'm', 'sourced', 'cobo1895',
      'Cobo Bk. 14 ch. 6: a bed of rods shaped like a boat on four feet, the front pair a palmo high, the back a little shorter, a folded blanket, two crossed hoops over the head and a small one over the feet, a mantle over them. Size "of the child" (inferred).'),
    pit: p('Toddler pit: diameter, depth', [0.45, 0.5], 'm', 'sourced', 'garcilaso1609', 'Garcilaso Bk. IV ch. 12: a hole chest-deep, lined with old rags, toys set before the child.'),
    spindle: p('Drop spindle: shaft, whorl diameter', [0.3, 0.025], 'm', 'inferred', 'metCollection', 'Museum spindles 0.28–0.34 m, whorls 1.6–2.4 cm (search-reported, Met 313293, Penn); seated, it rests in a small dish (Cobo Bk. 14 ch. 11).'),
    threadBall: p('Ball of spun thread, diameter', 0.08, 'm', 'choice'),
    toaster: p('Toasting pot (for cancha): diameter, depth', [0.26, 0.08], 'm', 'inferred', 'cobo1895', 'Cobo Bk. 14 ch. 5: maize toasted in perforated clay casseroles; size after modern callana (comparison).'),
    brewJar: p('Fermenting jar: height, belly diameter', [0.7, 0.55], 'm', 'inferred', 'cobo1895', 'Cobo Bk. 14 ch. 4: the largest jars hold 4–6 arrobas (about 65–100 l); set half in the ground in modern Cusco (Vargas Faulbaum 2019, comparison).'),
    paddle: p('Stirring paddle length', 0.8, 'm', 'inferred', 'vargasFaulbaum2019', '1.1 m for a 100 l pot in modern Cusco; shorter for a household pot.'),
    basket: p('Round basket: diameter, height', [0.36, 0.14], 'm', 'choice', 'cobo1895', 'Cobo Bk. 4: fine baskets of chilligua ichu.'),
    khipu: p('Knotted-cord record (khipu): main cord, pendant length', [0.5, 0.35], 'm', 'inferred', 'garcilaso1609', 'Pendants up to three quarters of a vara (Garcilaso, via the khipu note); a small working record here.'),
    cloth: p('Cloth spread for shelling and sorting: side', [0.9, 1.1], 'm', 'choice', 'cobo1895', 'Cobo Bk. 4: flour sifted on a clean cotton cloth; kernels shelled onto a cloth (inferred).'),
  },
};
