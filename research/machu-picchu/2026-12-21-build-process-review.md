# How Machu Picchu is built: review of the process

A review of the pipeline behind the llaqta (`tools/bake/llaqta/`,
`tools/cast/`), with a pilot of another way (`tools/cast/plan/`). Every
number here is measured in this repository on the CAST 2005 cloud (tDAR
doi:10.6067/XCV8H70GPJ; Instituto Nacional de Cultura, CAST, Cotsen
Institute; CC BY-NC 3.0) and the build at cc5978a.

## Findings

1. **The cloud shows the plan itself.** Its vertical faces, on a 0.2 m grid,
   draw the terraces, platforms, stairs and house walls with their doorways,
   windows and gables. The "37 % coverage" quoted until now counts ground
   only (inside a house the floor is often hidden, its walls are not). The
   pipeline used the cloud for levels and for the walls OpenStreetMap lacks.
2. **The model's walls do not lie on the scan's.** Share of wall length with a
   parallel (12°) scanned wall within 1 m, near scanned walls only; "chance"
   is the same walls moved 6 and 9 m in eight directions:

   | Walls | Length | Within 1 m | Chance |
   |---|---|---|---|
   | traced from the scan | 1,457 m | 59 % | 27 % |
   | traced from OpenStreetMap | 2,830 m | 37 % | 28 % |
   | added by rules (house platforms, closures, returns) | 4,188 m | 18 % | 11 % |
   | house outlines (OpenStreetMap) | 2,284 m | 18 % | 12 % |

   The lines traced from the scan lie on the uphill side of the faces, 0.5 m
   by their own definition, which costs them part of the first row.
3. **The frame is the wrong way round.** The features stay in OpenStreetMap's
   frame and the scan, the only metric source, is moved onto it by a shift
   blended between sectors. The traces are off by more than that shift, and
   differently for each wall, so doubled walls, slivers and crossings follow,
   and rules to mend them.
4. **Interpretation is redone by rules at every bake.** About 3,400 lines of
   code decide over again which lines are walls. A rule that mends one place
   moves walls in another, so each round costs hours and is never finished.
5. **The score did not see it.** Levels were solved from the scan and then
   scored against it (0.06 m median). Nothing asked whether a built wall
   exists, or whether a scanned wall is missing.

## Pilot

`tools/cast/plan/`: 35 s from the raw cloud to a draft plan of 130 × 135 m
round the Main Plaza's south end (267 walls, typed and mostly joined at
corners). Beside the cloud from the same camera it already has the layout of
the platforms and most house walls; the current model does not. What the draft
lacks: walls the scan sees in pieces, house interiors, plants taken for
walls or ground, stairs, and all ground the scanners did not see.

Limits: the cloud shows the restored ruin of 2005, not 1520; roofs, plaster
and wall heads still come from the typology. A distance alone is a poor
score here: the site is so dense that random walls come within 1 m of some
face about half the time, so walls must also be parallel and be read beside
chance.

## Proposed process

1. The scan's frame becomes the site's frame. OpenStreetMap is fitted to it
   once, and used only where the scan sees nothing.
2. One committed plan per sector: walls (foot, head, thickness, retaining or
   free-standing), levels, stairs, houses with rooms, doors, windows and gables,
   each with source and evidence. Drafted by the tools, finished by looking
   at the cloud from any side, then frozen.
3. The bake builds what the plan says and decides nothing. Most network
   rules go; masonry, houses, roofs, hillside and materials stay.
4. A sector is done when its score passes: built walls that exist, scanned
   walls that are built, heights, and the model beside the cloud.

## Open questions

- Which walls in the cloud are restorations after 1911 (needs the Ministry of
  Culture's plates).
- How the farm terraces the scan misses are placed once the frame changes.
- Whether the Inca roads and the terrain round the site follow the scan's frame
  by a shift or are retraced at the joins.
