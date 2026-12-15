// The vegetation of Machu Picchu's terrain v2 (prototype, ?terrain=v2): the
// maps the bake writes (tools/bake/terrain2/vegetation.mjs: class, canopy
// cover and height) and the trees the viewer places on them
// (src/shared/terrain2/forest.js, src/terrain2/vegetation/). The basis is
// research/machu-picchu/2026-12-12-cloud-forest-edge.md. Kept out of
// ../../index.js so that the v1 bakes' inputs do not change
// (tools/bake/cache.mjs); the parameter list reads it directly.
import { p } from '../../../schema.js';

const c = (label, value, unit, note) => p(label, value, unit, 'choice', null, note);

export const MP_VEGETATION = {
  title: 'Vegetation (terrain v2): Machu Picchu',
  canopy: {
    height: p('Canopy-top height of the closed forest by elevation (elevation, height)', [[2000, 20], [2650, 17], [2900, 14], [3200, 11], [3600, 8], [3900, 5]], 'm', 'inferred', 'planMaestroShm',
      'The Plan Maestro gives 15–25 m for the humid montane forest of 1,900–2,900 m (the llaqta\'s) and 10–15 m for the altimontane forest of 2,900–3,600 m; the tallest trees of the two Wiñaywayna plots are 20 m at 2,653 m and 15 m at 3,200 m (Monteagudo et al. 2021), and airborne lidar on the same flank of the Andes gives mean canopy heights of 14.1 m at 2,719 m and 9.0 m at 2,868 m, gaps included (Asner et al. 2014). The heights here are those of the crowns that make the canopy: below the tallest trees, above the lidar means. Linear between the points.'),
    relief: c('Canopy height in hollows and on spurs, relative to the mean', [1.15, 0.8], '',
      'Taller in gullies and hollows, lower on spurs and ridges, as montane forest commonly stands (unsourced recollection); read from the curvature (Laplacian) of the 30 m elevation model, scaled so that a gully reaches the first value and a spur the second.'),
    noise: c('Variation of canopy height between stands (amplitude; shortest and longest wave, m)', [0.12, 40, 160], '',
      'Stands of different age and composition; the plots read the forest as young and disturbed (Alfaro et al. 2018 via the research note).'),
    cover: c('Canopy cover of closed forest, riparian forest, the cut margin, scrub', [0.92, 0.8, 0.4, 0.1], '',
      'Closed evergreen forest (NDVI 0.65–0.85 on every aspect in the dry season; Bingham\'s "dense shadow"). The margin of the clearings regrows from stumps and bamboo, so it carries fewer, lower trees.'),
    gaps: c('Share of the closed forest in tree-fall gaps, their size (m), and the height of their regrowth relative to the canopy', [0.06, 30, 0.4], '',
      'Gaps where a canopy tree has fallen, filled with bamboo (Chusquea) and regrowth; their share is a choice, their size that of one or two crowns.'),
  },
  clearing: {
    margin: c('Width of the cut margin round the llaqta\'s clearing', 30, 'm',
      'The forest at the edge of the terraces would have been kept cut back for light and wood; the research note puts a cut margin of 20–40 m (low confidence). Inside the site\'s outline and the llaqta\'s ground patch, and within 12 m of the terrace walls OpenStreetMap traces, the ground is cleared.'),
    walls: c('Ground cleared round each traced terrace wall', 12, 'm', 'A terrace\'s tread in front of its wall and the wall\'s foot.'),
    road: c('Ground cleared beyond an Inca road\'s tread and verge, and the margin of regrowth beyond it', [1.5, 6], 'm',
      'The roads were kept open; their margin regrows as at the llaqta\'s edge, so the forest\'s crowns can close over a narrow trail.'),
    marginHeight: c('Height of the regrowth in the cut margin, relative to the canopy', 0.45, '',
      'Coppiced regrowth and small trees of the edge (Melastomataceae, Hedyosmum, Myrsine) under bamboo, 6–9 m against a 17–20 m canopy.'),
    scrub: c('Height of scrub', 3, 'm', 'WorldCover\'s shrubland on the tile: burnt and grazed slopes high up.'),
  },
  trees: {
    spacing: c('Spacing of canopy trees in closed forest', 6.4, 'm',
      'One candidate per 6.4 m cell (244 a hectare at full cover). The plot at 2,653 m has 682 stems of 10 cm and over a hectare (Monteagudo et al. 2021), most of them in the understory; roughly a third reaching the canopy is a choice.'),
    crown: c('Crown diameter of canopy trees, as a share of their height, and its bounds (m)', [0.42, 5, 10], '',
      'No crown diameters are published for these species; 5–10 m for canopy trees is the research note\'s choice.'),
    understory: c('Understory trees: share of cells holding one under full cover, and their height relative to the canopy (least, most)', [0.6, 0.3, 0.55], '',
      'Most of the plot\'s 682 stems a hectare are below the canopy (Monteagudo et al. 2021); a younger tree of the canopy\'s kind in most cells stands for them until the understory\'s own forms (tree ferns, Miconia, bamboo) are modelled.'),
    emergent: c('Share of canopy trees standing above the canopy, and by how much', [0.06, 1.25], '',
      'Lidar finds some trees approaching and exceeding 30 m in a matrix of shorter crowns on the same flank (Asner et al. 2014); the Plan Maestro\'s range reaches 25 m.'),
    leaf: c('Reflectance of the foliage (single leaves and their clumps)', [0.045, 0.066, 0.032], 'linear RGB',
      'No leaf reflectance is published for the Sanctuary\'s species. The satellite median of the canopy (0.024, 0.034, 0.019) includes the shadows within and between crowns, which the model makes itself (occlusion baked per model, light lost among neighbours), so the foliage is lighter than it: about twice the median, towards the dark, leathery leaves of Clusia and Weinmannia rather than the 0.08–0.1 green of thin broadleaf leaves.'),
    bark: c('Reflectance of the mossed trunks and limbs', [0.05, 0.055, 0.04], 'linear RGB',
      'Wet boles under moss and lichen read dark and greenish; the dry valley\'s fissured bark (0.070, 0.056, 0.045) is a ceiling.'),
    tint: c('Spread of crown colour between trees', 0.18, '',
      'A canopy of 45 species (Monteagudo et al. 2021): Weinmannia\'s reddish young leaves, Clusia\'s dark ones, Cecropia\'s silver. Each tree\'s reflectance is scaled by up to this much in brightness and a third of it in hue.'),
  },
  light: {
    method: c('How the trees are lit', 'ground images and crown occlusion', '',
      'The trees are not traced per vertex, unlike every other surface: there are tens of thousands. Each tree takes the sky and bounce light of the ground\'s images at its foot and the sun from the ground\'s shadow field at the point its crown\'s sun ray meets the ground; its own crown shades it by an occlusion computed once per model (a leaf volume, Beer–Lambert), and the neighbouring crowns by the depth of each point below the local canopy top. The sun\'s direction is the moment\'s. The ground under the trees is not yet shaded by their crowns in the bake (the next stage); until then the viewer darkens it by the canopy cover.'),
    extinction: c('Extinction of light in the crowns', 0.25, '/m',
      'Leaf area density about 0.5 m²/m³ in a crown with a projection factor of 0.5: a crown of LAI 3–4 over 6–8 m of depth (unsourced recollection of montane forest values).'),
    canopy: c('Extinction of sun and sky below the canopy top among neighbouring crowns, per m of depth at full cover', [0.12, 0.05], '/m',
      'Light below the top of a closed canopy falls off with depth; the sun\'s path is the depth over the sine of its altitude.'),
    hotspot: p('Loss of seen sunlit crown with the angle between view and sun, on the far forest drawn as the canopy surface', 0.5, '', 'choice', 'breon2002',
      'A canopy of crowns shows its sunlit sides looking away from the sun and its shaded sides looking towards it (the hotspot of canopy reflectance, which Bréon et al. 2002 measured over forests from POLDER; its strength here is a choice); a smooth surface lit by Lambert\'s law shows neither. The share of sunlit crown seen is taken as 1 − k(1 − cos phase)/2, normalised to a nadir view, which is how the satellite albedo was measured: k = 0.5 halves it looking straight into the sun, so the canopy surface darkens as the crowns standing out of it do.'),
    floor: c('Sun and sky lost on the ground under full canopy cover (until the crowns are traced into the shadow field)', [0.9, 0.6], '',
      'A stand-in for stage 4, where the crowns are drawn into the bake\'s sun field and the forest floor gets sunflecks rather than a uniform shade.'),
  },
};
