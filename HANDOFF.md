# Handoff

State of the work on 22 December 2026, for whoever picks it up next. Details
are in `log/2026-12-22.md`; how to work here is in `CLAUDE.md`.

## What went live with this push

- **New terrain and forest at Machu Picchu**, on by default (terrain v2):
  individual trees round the city and along the trail, crown shadows, rock with
  ledges. `?terrain=v1` shows the old terrain only in a local build that has
  its bake; the published site carries v2 alone.
- **Farm terraces** drawn from the 2005 laser scan (main field, lower field,
  Guardhouse terraces).
- **Interface**: the black cloth with the red stepped yoke as the start card,
  plain type elsewhere.
- **Loading**: files fetched together, shaders compiled during the download.

To go back to the old terrain, set `TERRAIN_DEFAULT` to `'v1'` in
`src/shared/config.js` and push; CI rebakes.

## Performance of the new terrain

Measured in software rendering only; no graphics card was available.

- Fragments shaded per pixel: 1.2 to 1.6 in the views measured, against 1.0 to
  1.2 with the old terrain. Fewer draw calls (103 against 189 in the plaza).
- Draw time in software: 1.2 times the old terrain on open slopes, about twice
  in the plaza, three times at the forest edge. A graphics card should do
  better, since it skips hidden tree fragments.
- Machu Picchu is ready to explore about 4 s later at 50 Mbit/s (11.7 s against
  7.5 s), Ollantaytambo about 1 s later. Part of that is shader compiling in
  software.
- Auto graphics (G) lowers sharpness and tree distances on slow machines.

**Wanted from a real machine:** `#stats` at the forest edge and in the Main
Plaza, and the table from `#bench`.

## Known faults

- Rock on the slope north of the city stops at a straight edge where the
  city's own ground begins.
- Close up, leaf clumps look solid and tree ferns crude; a dither shows where
  trees change form. North faces in shade are very dark.
- The valley between the sites has no individual trees (old terrain there).
- Place labels can lie over the minimap. Sunlit walls are paler than in
  photographs (MP230).
- The Huayna Picchu stair falls and climbs on the model's face where the real
  one does not (R21); the crossing of the Urubamba at Km 88 (R16) and the
  tunnel below Phuyupatamarka are not built.
- Beside a road the bank close to the eye is plain ground: the soil's pattern
  is weak on steep open slopes.

## Ready to build

1. The rest of the city from the scan, by the recipe in
   `tools/cast/plan/README.md`: the Royal Residence group and the Condor group,
   the areas north of z -95 and east of the lane, the terraces east of the
   fountains (MP223), the yard behind the high wall (MP224).
2. Rock on the city's own hillside, to match the slopes round it.
3. Cheaper forest edge: fewer triangles in the near trees, smaller textures.
4. Splitting Ollantaytambo's town file (56 MB unpacked) into near and far.
5. Terrain v2 for the valley and Ollantaytambo, with trees along the way.
6. Water and daily life at Machu Picchu.

## Decisions for the owner

- Whether the new terrain stays the default, once seen on a real machine.
- Whether the start card should carry the tunic's checkerboard as well (louder;
  tried as a mock-up).
- Whether to write to Ziółkowski and Kościuk for their section of the cave
  under the Torreón (MP260): its plan is inferred until then.
