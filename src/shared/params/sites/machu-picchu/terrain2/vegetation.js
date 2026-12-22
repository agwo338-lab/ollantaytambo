// The vegetation of Machu Picchu's terrain v2: the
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
    cover: c('Canopy cover of closed forest, riparian forest, the cut margin, scrub', [0.92, 0.8, 0.4, 0.25], '',
      'Scrub: the least WorldCover calls shrubland is 0.1; the tile\'s has a median NDVI of 0.71, so it stands thicker. Closed evergreen forest (NDVI 0.65–0.85 on every aspect in the dry season; Bingham\'s "dense shadow"). The margin of the clearings regrows from stumps and bamboo, so it carries fewer, lower trees.'),
    scattered: c('Greatest cover of the shrubs scattered on the grass slopes', 0.12, '',
      'Bunched, with bare grass between (the shader\'s share for the ground seen from far: cover rules, grassShrubs).'),
    gaps: c('Share of the closed forest in tree-fall gaps, their size (m), and the height of their regrowth relative to the canopy', [0.06, 30, 0.4], '',
      'Gaps where a canopy tree has fallen, filled with bamboo (Chusquea) and regrowth; their share is a choice, their size that of one or two crowns.'),
  },
  clearing: {
    margin: c('Width of the cut margin round the llaqta\'s clearing', 12, 'm',
      'Closed forest stands to the edge of the works on the east, north and west in photographs from outside (OV1 and GV1, tools/review/views/machu-picchu-photos.json); the margin is the width over which a kept edge regrows. The research note puts a cut margin of 20–40 m (low confidence), which was used until 22 December 2026.'),
    walls: c('Ground cleared round the works: the llaqta\'s faces and stairs, and each traced terrace wall', 5, 'm', 'A terrace\'s tread in front of its wall and the wall\'s foot.'),
    road: c('Ground cleared beyond an Inca road\'s tread and verge, and the margin of regrowth beyond it', [1.5, 6], 'm',
      'The roads were kept open; their margin regrows as at the llaqta\'s edge, so the forest\'s crowns can close over a narrow trail.'),
    litter: c('Cover of the crowns that reach over a road\'s cleared verge in the forest', 0.25, '',
      'The verge has no trees of its own, but leaf litter, moss and part of the shade of those beside it. The most that keeps the far canopy from closing over the road (the viewer raises the ground into the canopy from 0.25 on).'),
    marginHeight: c('Height of the regrowth in the cut margin, relative to the canopy', 0.45, '',
      'Coppiced regrowth and small trees of the edge (Melastomataceae, Hedyosmum, Myrsine) under bamboo, 6–9 m against a 17–20 m canopy.'),
    scrub: c('Height of scrub', 3, 'm', 'WorldCover\'s shrubland on the tile: burnt and grazed slopes high up.'),
  },
  trees: {
    spacing: c('Spacing of canopy trees in closed forest', 6.4, 'm',
      'One candidate per 6.4 m cell (244 a hectare at full cover). The plot at 2,653 m has 682 stems of 10 cm and over a hectare (Monteagudo et al. 2021), most of them in the understory; roughly a third reaching the canopy is a choice.'),
    crown: c('Crown diameter of canopy trees, as a share of their height, and its bounds (m)', [0.42, 5, 10], '',
      'No crown diameters are published for these species; 5–10 m for canopy trees is the research note\'s choice.'),
    understory: c('Understory plants: share of cells holding one under full cover, and the younger trees\' height relative to the canopy (least, most)', [0.75, 0.3, 0.55], '',
      'Most of the plot\'s 682 stems a hectare are below the canopy (Monteagudo et al. 2021); one in three quarters of the cells (183 a hectare) stands for them: a younger tree, or a tree fern (fern) or bamboo.'),
    emergent: c('Share of canopy trees standing above the canopy, by how much, and their crowns\' width relative to the others\'', [0.05, 1.35, 1.35], '',
      'Lidar finds some trees approaching and exceeding 30 m in a matrix of shorter crowns on the same flank (Asner et al. 2014); the Plan Maestro\'s range reaches 25 m. Their form is a choice: a bole bare to two thirds and a wide, thin, layered crown, as emergents of montane forest are usually described.'),
    fern: p('Tree ferns (Cyathea): share of the understory\'s plants; height, crown width (least, most, m); not under stands lower than (m)', [0.3, 3, 7, 3, 4.5, 9], '', 'inferred', 'monteagudo2021',
      'The plot at 2,653 m has 37 tree ferns of 10 cm and over a hectare, 5 % of its stems, in the layer of 3–8 m (Monteagudo et al. 2021; the research note\'s sections 2 and 3). The share gives about 50 a hectare, their smaller ones included; the crown widths are a choice.'),
    bamboo: c('Bamboo (Chusquea): share of a gap\'s treeless cells it fills (half as many in the cut margin); height and width of a clump (least, most, m)', [0.85, 3, 6, 4, 6.5], '',
      'Chusquea fills tree-fall gaps and the margins of clearings (research/machu-picchu/2026-12-12-cloud-forest-edge.md); its culms climb and arch over at a few metres.'),
    mantle: c('The forest\'s edge: cover below which low growth closes it to the ground, the share of cells holding some, its height (least, most, m)', [0.62, 0.9, 1.8, 4.5], '',
      'A forest edge in full light keeps foliage to its foot (shrubs of Melastomataceae, Baccharis, Hedyosmum and young trees), which hides the bare boles of the closed stand behind it.'),
    litter: c('Reflectance of the forest floor: leaf litter and moss', [0.062, 0.05, 0.03], 'linear RGB',
      'Wet brown litter with moss and herbs; between the dry valley\'s dark soils and the foliage. The satellite albedo of forest is the canopy\'s and says nothing of the floor.'),
    leaf: c('Reflectance of the foliage (single leaves and their clumps)', [0.046, 0.06, 0.026], 'linear RGB',
      'Twice the satellite\'s canopy, in its hue: landcover.forest, [0.023, 0.030, 0.013], the median of the tile\'s sunlit tree pixels in linear sRGB (MP153, tools/review/s2-srgb.mjs). No leaf reflectance is published for the Sanctuary\'s species. The median includes the shadows within and between crowns, which the model makes itself (occlusion baked per model, light lost among neighbours), so the foliage is lighter than it; the factor of two is the choice, towards the dark, leathery leaves of Clusia and Weinmannia rather than the 0.08–0.1 green of thin broadleaf leaves. Until 22 December 2026 [0.055, 0.058, 0.021], which kept the pixels\' share of soil and read olive beside the far canopy.'),
    bark: c('Reflectance of the mossed trunks and limbs', [0.05, 0.055, 0.04], 'linear RGB',
      'Wet boles under moss and lichen read dark and greenish; the dry valley\'s fissured bark (0.070, 0.056, 0.045) is a ceiling.'),
    tint: c('Spread of crown colour between trees', 0.3, '',
      'A canopy of 45 species (Monteagudo et al. 2021): Weinmannia\'s reddish young leaves, Clusia\'s dark ones, Cecropia\'s silver. Each tree\'s reflectance is scaled by up to this much in brightness and a third of it in hue.'),
  },
  light: {
    method: c('How the trees and the ground under them are lit', 'ground images, crown envelopes and occlusion', '',
      'The trees are not traced per vertex, unlike every other surface: there are tens of thousands. Each tree takes the sky and bounce light of the ground\'s images at its foot and the sun from the ground\'s own shadow field where the sun\'s ray through its crown meets the ground; its own crown shades it by an occlusion computed once per model (a leaf volume, Beer–Lambert), and the neighbouring crowns by the light the sun\'s ray from its crown loses in their envelopes (the viewer\'s worker follows two rays per tree through the crowns placed round it), below that by the depth under the local canopy top. The bake places the same trees and draws the shadows of the same envelopes into the ground\'s sun field near the camera (sunflecks and gaps rather than a uniform shade); beyond, the ground under cover takes the canopy\'s mean (light.gap). The sun\'s direction is the moment\'s.'),
    extinction: c('Extinction of light in the crowns, averaged over a crown\'s envelope', 0.25, '/m',
      'Leaf area density about 0.5 m²/m³ in a crown with a projection factor of 0.5: a crown of LAI 3–4 over 6–8 m of depth (unsourced recollection of montane forest values). Taken over the crown\'s envelope (the ellipsoid of its leaf volume\'s moments, src/shared/terrain2/crown.js); the model\'s clumps fill about a fifth of it and take this divided by that share, so the light the crown lets through is the envelope\'s. Until stage 4 it was applied within the clumps alone, which let three quarters of the sun through a crown.'),
    canopy: c('Extinction of sun and sky below the canopy top among neighbouring crowns, per m of depth at full cover', [0.12, 0.05], '/m',
      'Light below the top of a closed canopy falls off with depth; the sun\'s path is the depth over the sine of its altitude. The sun\'s value now serves only below the lower of the two points whose rays the viewer follows through the neighbouring crowns, and for trees placed without them; the sky\'s for every tree.'),
    hotspot: p('Loss of seen sunlit crown with the angle between view and sun, on the far forest drawn as the canopy surface', 0.5, '', 'choice', 'breon2002',
      'A canopy of crowns shows its sunlit sides looking away from the sun and its shaded sides looking towards it (the hotspot of canopy reflectance, which Bréon et al. 2002 measured over forests from POLDER; its strength here is a choice); a smooth surface lit by Lambert\'s law shows neither. The share of sunlit crown seen is taken as 1 − k(1 − cos phase)/2, normalised to a nadir view, which is how the satellite albedo was measured: k = 0.5 halves it looking straight into the sun, so the canopy surface darkens as the crowns standing out of it do.'),
    fleck: c('Size of the sunflecks the crowns let through (the noise that turns their transmittance into lit and unlit ground)', 1.5, 'm',
      'A crown passes light through gaps between its leaves; on the ground the sun field is lit or not, so each half-metre sample of the floor is lit where a noise threshold lies below the transmittance of the crowns over it (Beer–Lambert on their envelopes\' chords). The noise\'s grain sets the flecks\' size: real sunflecks are images of the sun a few centimetres to decimetres across, far below the field\'s metre; 1.5 m gathers them into patches the 1 m field keeps. The lit share is the crowns\' transmittance whatever the grain.'),
    gap: p('Light on the ground under the canopy: sun and sky through gaps (a turbid medium)', 'P(θ) = exp(−τ·c / cos θ)', '', 'inferred', 'campbellNorman1998',
      'Where the crowns are drawn into the sun field the floor\'s sun is the field\'s; elsewhere it is the gap probability along the sun, exp(−τ·c / sin altitude), with c the canopy cover and τ the canopy\'s vertical optical depth at full cover, which the bake measures from the crowns it draws (the lit share under closed canopy: 38 % at this moment\'s sun, a vertical optical depth of 0.59, lower than a flat stand of these crowns would give because most of the forest stands on slopes facing the morning sun). The floor\'s sky and bounce are the ground images\' times the hemispherical transmittance of the same medium for diffuse light, 2E₃(τ·c) (Campbell and Norman 1998, ch. 15: the gap probability weighted by cos θ over the hemisphere), so the floor is not lit as open ground; it is not traced tree by tree. Light the canopy intercepts is scattered once, half of it downwards, by the leaves\' single-scattering albedo (twice their reflectance), as on the trees.'),
  },
};
