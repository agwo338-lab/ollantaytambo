# Villages between the valley and Cusco

Ten villages known by name or survey and thirty invented hamlets (in ten files,
`hamlets-1` to `hamlets-10`, one a neighbourhood), with the paths that join them
to the Inca road. All of it is written by

    node tools/villages/valley.mjs

(change the script, not the JSON). The fields are those of
`data/regions/urubamba/villages/README.md`; coordinates are the region's
(metres east and south of Ollantaytambo's town centre).

- A known village is laid out by rule on the best slope near its recorded or
  modern position; its kind, number of houses and the reason are in the script's
  table and in `notes`. No house is surveyed.
- A hamlet has `evidence: "choice"`: no source records it. Its place follows
  slope, water, height and distance from its neighbours.
- `paths` are the easiest ways over the slope to the road (or the next village)
  that do not wade the Urubamba.

Source: `research/empire/2026-12-24-common-people-of-the-valley-and-cusco.md`.
