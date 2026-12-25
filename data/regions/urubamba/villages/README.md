# Village plans

The villages of common people round Ollantaytambo, one JSON a village, written by

    node tools/villages/layout.mjs [id …]

(change the script, not the JSON). Those between the valley and Cusco are written by
`tools/villages/valley.mjs`, those round Cusco (`cusco-*`) by `tools/cusco/outskirts.mjs`; the rules they share are in
`tools/villages/rules.mjs` and `ways.mjs`. `frame` names the bake that builds it
(`ollantaytambo` or `urubamba`; both use Ollantaytambo's coordinates, metres
east and south of the town centre). The bake settles the plan on its ground
(`tools/bake/village/plan.mjs`): the plan has no heights.

| Field | |
|---|---|
| `ground` | patches `{ x0, x1, z0, z1 }` of whole cells of the host's mesh that the village draws itself (`tools/bake/village/ground.mjs`): near Ollantaytambo 7.5 m, beyond it 30 m, in the corridor 45 m |
| `ground[].rects` | the patch is these boxes `[x0, z0, x1, z1]` of whole cells, not the whole rectangle |
| `rivers` | rivers in walled channels `{ id, line, width, depth }`: `rise` m over which the bed comes up to the ground at the upper end, `taper` at the lower; `mouth` the upper end comes from under the ground, `from` the point it is led under slabs from. Ways that cross one get a bridge of slabs |
| `places` | id of a building or house → the name of the place it belongs to |
| `houses` | round houses `{ id, at, r, door }`: radius to the middle of the wall, compass bearing of the door; `back` a straight back (D-shaped) at that share of the radius, `high` another wall height, `tomb`, `on` a court |
| `buildings` | rectangles `{ id, c, l, w, turn }`: centre, length, width, bearing of the long side, whose front lies to the right; `doors` `[side, 0..1]`, `windows` `[side, 0..1, sill, width, height]`, `roof` `gable` or `hip`, `apron` m of level ground round it, `on` a court |
| `courts` | level (or, `sloping`, only trodden) yards and plazas |
| `walls` | free-standing walls that follow the ground |
| `pools`, `canals`, `ways` | reservoirs, stone-lined canals, worn paths |
| `fields` | outlines cut into terraces along the contours, each step `riser` m, with the `states` its treads take in turn (`stubble`, `stooked`, `fallow`, `dug`, `quinoa`) |
| `fields[].plot` | the field lies on the slope as it is, without terraces |
| `light` | rectangular buildings and walls by the light builder (`tools/bake/village/houses.mjs`, `longHouse`), for villages out in a region |
| `area` | the village is a file of its own (`town-<area>.glb`), loaded within 2.2 km of it |
| `paths` | country paths, draped on the ground beyond the patches |
| `trees` | `{ at, species, scale }`, the species of `src/shared/params/vegetation.js` |
| `evidence`, `source` | for the whole plan, where they differ from `inferred` |
| `notes` | what is known and what is chosen, shown in the viewer's readout |

Sources: `research/empire/2026-12-24-common-people-of-the-valley-and-cusco.md`
and `2026-12-24-three-villages-by-ollantaytambo.md`. Hunter's figures are not
traced; outlines from OpenStreetMap are under the ODbL.
