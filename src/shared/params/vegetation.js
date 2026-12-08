// Trees, shrubs and cacti: their colours and the forms the bake grows them
// in (tools/bake/parts/vegetation.mjs). Species and heights follow the
// floras the research notes cite; the growth habits (how a crown divides,
// how its limbs stand, where the foliage hangs) are modelling choices after
// those descriptions and general botanical recollection, stated in each note.
// Sizes are for a plant of scale 1; placement scales each plant by 0.75–1.25.
import { p } from './schema.js';

const c = (label, value, unit, note) => p(label, value, unit, 'choice', null, note);
const w = (label, value, unit, note) => p(label, value, unit, 'inferred', 'floraWiki', note);
const rgb = (label, value, note) => p(label, value, 'linear RGB', 'choice', null, note);

export const VEGETATION = {
  title: 'Trees and shrubs',
  foliage: {
    willow: rgb('Willow foliage albedo', [0.052, 0.070, 0.034], 'Salix humboldtiana: light green, narrow leaves. Leaf-level values a little above the Sentinel-2 tree-class median (0.041, 0.044, 0.028), which mixes crowns with their shadows; shading inside the crown comes from the bake.'),
    alder: rgb('Alder foliage albedo', [0.074, 0.070, 0.040], 'Alnus acuminata thinning and yellowing in the dry season.'),
    molle: rgb('Molle foliage albedo', [0.058, 0.068, 0.042], 'Schinus molle: evergreen, grey-green.'),
    kiswar: rgb('Kiswar and chachacomo foliage albedo', [0.042, 0.052, 0.031], 'Buddleja and Escallonia: dark evergreen.'),
    polylepis: rgb('Polylepis foliage albedo', [0.040, 0.048, 0.032], 'Dark, small leaves.'),
    shrub: rgb('Scrub foliage albedo', [0.046, 0.054, 0.032], 'Olive; near the Sentinel-2 shrub-class median (0.045, 0.044, 0.032).'),
    cactus: rgb('Columnar cactus albedo', [0.058, 0.076, 0.058], 'Glaucous green.'),
  },
  bark: {
    default: rgb('Bark albedo (willow, molle, kiswar, chachacomo)', [0.070, 0.056, 0.045], 'Grey-brown, fissured.'),
    alder: rgb('Alder bark albedo', [0.105, 0.098, 0.088], 'Alder bark is smooth and grey (recollection); lighter than the fissured barks.'),
    polylepis: rgb('Polylepis bark albedo', [0.120, 0.060, 0.042], 'Dark red bark (floraWiki: Polylepis).'),
    peel: rgb('Polylepis peeling bark albedo', [0.190, 0.120, 0.085], 'The thin papery layers that peel from Polylepis stems are paler, tan to cinnamon (recollection); mixed along the stems.'),
  },
  form: {
    willow: {
      height: w('Willow height', 10, 'm', 'Salix humboldtiana grows to 25 m along watercourses (floraWiki); wild riverside trees in the dry inter-Andean valleys are much lower (choice: 7.5–12.5 m after scaling).'),
      width: w('Willow crown width', 5, 'm', 'A narrow crown (floraWiki); the planted fastigiate form is not used.'),
      fork: c('Willow trunk height before it divides', 2.6, 'm', 'A short, often leaning trunk dividing into a few steep limbs (recollection of the wild form).'),
      limbs: c('Willow main limbs', [3, 4], 'count', 'Steep, at 10–28° from the vertical.'),
      droop: c('Willow hanging twig curtains, length', 1.8, 'm', 'Slender pendulous twigs hang from the outer limbs (recollection); modelled as narrow hanging clumps.'),
    },
    alder: {
      height: w('Alder height', 11, 'm', 'Alnus acuminata grows to 25 m (floraWiki); lower near its upper limit at 3,200 m (choice).'),
      width: c('Alder crown width', 5.5, 'm', 'A narrow, conical to oval crown on a single straight stem (recollection).'),
      fork: c('Alder clear stem below the first limbs', 3.2, 'm', 'The stem runs up through the crown as a leader; limbs leave it in tiers and ascend, the lowest at about 58° from the vertical and the highest at 38° (recollection).'),
      limbs: c('Alder limb tiers and limbs per tier', [5, 3], 'count', 'Foliage in small tufts on the outer half of each limb, so that the limbs show: alders lose part of their leaves in the dry season (floraWiki: deciduous by climate).'),
    },
    molle: {
      height: w('Molle height', 6.5, 'm', 'Schinus molle grows to 15 m tall and as wide (floraWiki); field-edge trees at 2,800 m are lower (choice).'),
      width: w('Molle crown width', 9, 'm', 'Broad, wider than tall (floraWiki: up to 15 m wide).'),
      fork: c('Molle trunk height before it divides', 1.6, 'm', 'A short thick, often leaning trunk dividing low into spreading limbs at 40–62° from the vertical (recollection).'),
      limbs: c('Molle main limbs', [4, 5], 'count'),
      droop: c('Molle pendulous branchlets, length', 1.9, 'm', 'Drooping, feathery crown (floraWiki): branchlets hang to within 1.5–2 m of the ground round the edge of the crown.'),
    },
    kiswar: {
      height: w('Kiswar (Buddleja) height', 4, 'm', 'Buddleja coriacea is usually under 4 m, up to 12 m (floraWiki).'),
      width: c('Kiswar crown width', 3.6, 'm', 'Several stems from the base, ascending, with a dense rounded but lumpy crown (recollection).'),
      stems: c('Kiswar stems from the base', [3, 5], 'count'),
    },
    chachacomo: {
      height: w('Chachacomo (Escallonia) height', 5, 'm', 'Escallonia resinosa grows 2–10 m (floraWiki). Kiswar and chachacomo share one placement; half the plants take this form (choice).'),
      width: c('Chachacomo crown width', 5, 'm', 'A short, twisted trunk branching low into ascending, spreading limbs, with the foliage in flat-topped tufts along and at the ends of them: a dense, tiered crown (recollection).'),
      fork: c('Chachacomo trunk height before it divides', 1.2, 'm'),
      limbs: c('Chachacomo main limbs', [3, 4], 'count'),
    },
    polylepis: {
      height: w('Polylepis height', 5, 'm', 'Polylepis are typically gnarled shrubs or small trees (floraWiki).'),
      width: c('Polylepis crown width', 4.5, 'm'),
      stems: c('Polylepis stems from the base', [2, 4], 'count', 'Twisted, leaning stems with dark red peeling bark; the small leaves cluster at the twig tips (floraWiki), so the crown is tufted and open, with the stems showing between the tufts.'),
    },
    shrub: {
      height: c('Scrub height', 1.3, 'm', 'Low thorn and olive scrub on the slopes (research notes, recollection).'),
      width: c('Scrub width', 2.2, 'm', 'Two to four low, uneven mounds rather than one dome.'),
    },
    cactus: {
      height: c('Columnar cactus height', [1.5, 3.5], 'm', 'Columnar cacti of the dry valley sides (genus not identified in the sources read); a ribbed stem with up to three arms that leave it low and curve upwards (recollection).'),
    },
  },
  detail: {
    near: c('Distance from the town centre within which trees take their full form', 350, 'm', 'Most views are from the town. At 350 m a pixel spans about 0.7 m (1280×720, 70° field of view), so the small clumps that break a near crown\'s outline no longer show; beyond, each clump is drawn whole and secondary limbs are left out.'),
    far: c('Distance beyond which trees are drawn as silhouettes only', 900, 'm', 'A 10 m tree is under 6 pixels tall there; a few large clumps on the trunk keep its proportions.'),
  },
};
