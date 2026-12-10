# Local sunrise over the DEM horizon, 11 June 1536 (2026-12-07)

Prompted by Protzen ch. 1 (via 2026-12-07-ollantaytambo-in-1536.md §6.6): the
sun reaches the valley "cerca de las 10 de la mañana". Checked whether the
09:00 LAST scene time leaves the town in shade.

Method: terrain mesh from `data/terrain/` (GLO-30, 30 m, 10 km square), BVH
ray casts toward the sun from 2 m above ground, stepping LAST by 1 min from
06:00, sun from `src/shared/sun.js` for 11 June 1536 (Julian). Points from the
JSON in 2026-12-07-landmark-coordinates.md. Script was ad hoc (not committed).

| Point | Ground (m) | First direct sun (LAST) |
|---|---|---|
| town_centre | 2852 | 08:34 |
| plaza_de_armas_modern | 2847 | 08:31 |
| temple_of_sun | 2893 | 07:21 |
| plaza_manyaraki_araqama | 2843 | 07:52 |
| patakancha_urubamba_confluence | 2793 | 07:39 |
| pinkuylluna_colcas | 2915 | 09:35 |

Conclusion: at 09:00 LAST the town and Temple Hill are sunlit; Pinkuylluna's
storehouses are still in shade. Protzen's "near 10 a.m." is presumably clock
time and/or another season (LAST 08:34 ≈ 08:45 Peru time today); not
reconciled. The DEM is a surface model at 30 m; terrain beyond 5 km is
missing, so horizons in the sun's direction (NE, az 50–66°) are only as good
as the ridges inside the square.

Open: does terrain outside the square (e.g. toward Chicón, az 84°) delay
sunrise further? Needs the adjoining GLO-30 tiles.
