# Art direction

Two aims, in this order of authority: **faithful where there is evidence,
alive where there is not.** The scene should look like a photograph taken at
09:00 on 20 May 1520 (Julian) of a town in use: built from the evidence, and
filled where the evidence runs out with what Inca design, craft and daily
life make likely, so that it does not read as an empty diagram. Every filled gap is
labelled as such, so the two never blur.

## Light and colour

- Light is physical and fixed: one sun position, one sky, traced once
  (`encyclopedia/baked-lighting.md`). There are no fill lights, rim lights,
  ambient-occlusion darkening or other effects added for mood. Liveliness
  comes from what is in the scene, never from how it is lit or graded.
- Colours are reflectances, not paint. Ground takes measured Sentinel-2
  values; built materials and objects use reflectances on the same scale. A
  colour is changed by changing the reflectance in `src/shared/params/`,
  with its basis, never by grading the image. Dyed textiles and painted
  ceramics use the colours of surviving Inca pieces and their dyes.
- The display transform is a camera's: one exposure and a filmic curve,
  shared by ground and sky. The exposure follows the eye's adaptation to
  what is in view (slowly to the dark, quickly to the light, a few stops at
  most), so a windowless room stays dim but readable. No bloom, vignette,
  colour grading, outlines or depth of field.
- Distance haze is fog towards the horizon sky's radiance, as atmosphere
  does, not a stylistic gradient.

## Form and detail

- **Evidence first.** Where a survey, plan, figure or text gives a form or a
  dimension, the model uses it. For intricate things (niche rows, openings,
  masonry, terraces) work from the published figures and photographs as the
  reference, not from a summary of them.
- **Fill the gaps, in the Inca idiom.** Where nothing survives, the model
  fills in rather than leaving the scene bare: furnishings, articles of
  daily life, textiles, ceramics, crops and work in progress, animals,
  wear and use. Each fill follows Inca design principles and material
  culture as recorded at other sites, in museum collections, in the
  chronicles and in ethnography: trapezoidal openings, the kancha's
  inward-facing life, tocapu and banded textiles, aryballos jars, grinding
  stones, looms tied to the stone rings, maize husked and shelled in the May
  harvest. Nothing post-Conquest, non-Andean or generically "ancient".
- **Label every fill.** A filled gap is recorded with status `inferred`
  (comparative evidence: another site, a collection, a chronicle) or
  `choice` (no direct evidence, an informed design decision), with its
  reasoning in the registry or the feature's note. The evidence overlay (U)
  then shows it for what it is.
- **Plausible density and variety.** A lived-in town is uneven: kanchas
  differ in their objects, state of repair and activity. Variation is drawn
  from seeded, recorded rules rather than placed by hand without record, so
  it can be revised.
- Texture and small-scale detail come from measurement or cited
  description where they exist (plaster, tuff, thatch, earth) and otherwise
  from the comparative record; they modulate the baked light rather than
  replacing it.
- People are a later, deliberate decision: none until their clothing,
  activities and number for this day can be argued from sources.

## Interface

- Text overlays are small, sparse and factual: position, moment, the feature
  in view and its evidence class. They link to the encyclopedia rather than
  explaining in place.
- The encyclopedia carries the argument; the scene carries the picture.
  Fills are described there too, as reconstruction, with the comparative
  evidence they rest on.
- One Inca form, shown once, large and exact: the red stepped yoke of the
  black-and-white checkerboard tunic, at the head of the start card. It is
  drawn to the count of Met 2017.674 (87 × 76.5 cm, 1400–1535; Met 2018.5 is
  the same design in small): ten squares to the width, nine whole and a half
  at each side, the yoke stepping in by one square a course to a single one
  on the axis. Guaman Poma draws the tunic on officials and soldiers (pp. 196,
  1163). The card's cloth is plain black: the squares themselves are left out.
- Three colours, sampled from the photograph of that tunic and so
  display values, not reflectances: black-brown and undyed ivory fibre, and
  cochineal red, which is only ever a field or a small square, never text on
  black. The encyclopedia's links are the same red on ivory.
- Everything else is type (Alegreya Sans, `src/ui/fonts/`) and spacing. Words
  over the scene have a shadow and no box; the evidence legend and the map's
  card have a plain black ground. No borders, patterns, bevels or gold, no
  chakana, and no tocapu, which at the size of an interface turns to noise.
