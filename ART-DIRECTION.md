# Art direction

One rule: **restrained physical plausibility, no invented detail.** The scene
should look like a photograph of what the evidence supports, taken at 09:00
on 11 June 1536, and plainer wherever the evidence runs out.

## Light and colour

- Light is physical and fixed: one sun position, one sky, traced once
  (`encyclopedia/baked-lighting.md`). There are no fill lights, rim lights,
  ambient-occlusion darkening or other effects added for mood.
- Colours are reflectances, not paint. Ground takes measured Sentinel-2
  values; built materials use reflectances on the same scale. A colour is
  changed by changing the reflectance in `src/shared/params/`, with its
  evidence, never by grading the image.
- The display transform is a camera's: one exposure and a filmic curve,
  shared by ground and sky. No bloom, vignette, colour grading, outlines or
  depth of field.
- Distance haze is fog towards the horizon sky's radiance, as atmosphere
  does, not a stylistic gradient.

## Form and detail

- Geometry follows sources: OSM and Protzen for the town plan, the
  Copernicus DEM for the land, the cited floras for plants. Where a source
  gives a dimension, the model uses it; where none does, the value is
  recorded as a modelling choice in the parameter registry.
- Unknown detail stays unmodelled rather than guessed: no masonry patterns,
  doors, ornament, wear, people or objects that no source places there.
  Plain surfaces are an honest default; a believable invention is not.
- Where a choice must be made (plaster hue per kancha, plant density), it is
  simple, recorded with status `choice`, and visible as such under the
  evidence overlay (U).
- Texture detail, when added, must come from measurement or a cited
  description of the material at the site, and modulates the baked light
  rather than replacing it.

## Interface

- Text overlays are small, sparse and factual: position, moment, the feature
  in view and its evidence class. They link to the encyclopedia rather than
  explaining in place.
- The encyclopedia carries the argument; the scene carries the picture. A
  visual decision that cannot be justified in an encyclopedia sentence with
  a citation, or recorded as a choice, does not go in.
