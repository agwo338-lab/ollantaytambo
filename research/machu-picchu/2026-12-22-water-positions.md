# Machu Picchu's water: where it ran (working notes, 2026-12-22)

Follow-up to [water-system](2026-12-12-water-system.md), which had the texts
but none of the figures. This run read the figures of two of its sources, laid
them over the 2005 laser scan and settled a place and a level for the spring's
canal, each fountain, the interceptor and the moat's crossing. The result is
`data/sites/machu-picchu/water.json`; sizes are in
`src/shared/params/sites/machu-picchu/water.js`.

Read at the source:

- **Wright 2021**: K. R. Wright, *Water* 13(21):3049 (open access, CC BY 4.0),
  text and Figs 3 (site map with the canal), 4 (spring works), 6 (flow by
  month), 7 (plan of fountains 1 to 7), 8 (the moat).
- **Fernández 2020**: A. Fernández Flórez in *Machupicchu. Investigaciones
  interdisciplinarias* II, pp. 321-336, text and photographs of each fountain.
- **The scan**: CAST 2005 (CC BY-NC 3.0), through the plans in
  `tools/cast/plan/` and `data/sites/machu-picchu/plan/`.

Not found: Wright & Valencia Zegarra 2000 (the book) and Wright, Kelly &
Valencia 1997 in full. Their Fig. 8 is known from its caption only.

Scene metres (x east, z south, origin 13.16333° S, 72.54556° W), levels as the
scan gives them. These stand 4 to 5 m above Wright's levels: his 2,437 m for
fountain 1 is 2,441.4 m at the spout here.

Each statement is marked: **measured** (in the scan), **sourced** (published),
**inferred** (follows from those two), **choice**.

## 1. The canal

- Course. Wright's Fig. 3 was fitted to the site by its buildings. The drawn
  line leaves the farm terraces in the south-east and climbs along the slope to
  the south-east (sourced, some 5 m). A line laid by level on the elevation
  model from the uppermost canal terrace, with the published falls, runs within
  a few metres of it: at (286, 377.5) against (285.7, 372) in the figure. The two
  are independent, so the course is taken as good to about 5 m, and to 10-20 m
  near the spring, where only the length fixes it (inferred).
- Lengths. 571 m above the terraces and 176 m on them and in the town: 747 m
  against 749 m published. The spring comes to (568, 577), 2,460.3 m, 18.9 m
  above the spout of fountain 1 against "about 18 m" published.
- Falls. About 1 % beside the terraces, 2.5 to 4.8 % on the steep run (Burger,
  Wright; sourced). How long each reach is, is not published: 300, 180 and 93 m
  are set so that the spring's height comes out (inferred).
- On the farm terraces it takes strips f58, f37 and f32 of the farm plan. They
  are the only chain of terraces that falls without a break from the slope to
  the moat's head, 2,448.1 to 2,444.5 m (levels measured; that the canal ran
  on them inferred). A swell of 0.2 m in f58 needs a low bank.
- The moat's crossing. No source describes it. The terrace's path stands at
  2,443.4 m, the moat's uppermost piece at 2,442.7-2,443.2 m and the lane inside
  the wall at 2,443.4 m (measured), so the water can cross at 2,443.5 m, 0.3 to
  0.8 m above the moat's floor. The model takes it over a low wall with an
  opening for the drain below (choice), then under the end of the stair in a
  covered channel.
- In the town it follows the lane, which falls evenly from 2,443.4 to 2,442.14 m
  in 58 m, 2.2 % (measured). It ends at fountain 1's bay (Wright Fig. 7).
- The spring works (Wright Fig. 4, sourced): a permeable wall up to 1.4 m high, a
  trench 0.8 m wide paved with slabs, an outer wall 0.6 m high over the trench,
  and behind it an access platform 1.5 to 2 m wide on a retaining wall. The
  wall's length, 14.6 m (48 ft), comes from Omrania's popular article only.
- Flow (Wright Fig. 6): 95 L/min in May; 23 in September, 125 in February
  (sourced). In a channel 13 cm wide at 1 to 2.4 % this stands 2 to 3.5 cm deep
  (Manning; inferred). The earlier note's 40 L/min and 1-2 cm are superseded.
- New blocks (Fernández, photographs): three rows of granite blocks 0.8 to 1.2 m
  long, about 0.5 m wide, with a groove of about 13 cm, some still rough, "on the
  terraces of the agricultural zone, near the Dry Moat"; their summed length equals
  the stretch from the town wall to fountain 1 (sourced; sizes by eye). That stretch
  is 58 m here. The model lays 54 of them in three groups on terrace f29 beside the
  outer path: terrace and number a choice.

## 2. The fountains

Spout = level of the lip; floor = level of the stall's paving. "Heads" are the
tops of the walls in the scan. No floor of any stall was scanned; every floor,
basin and lip level is inferred between measured neighbours, falling throughout.

| No. | Place x, z | Floor | Spout | What fixes the place | Form (Fernández 2020) |
|---|---|---|---|---|---|
| 1 | 79.6, 79.3 | 2440.10 | 2441.42 | Fig. 7 (sourced); a shadowed bay in the lane's terrace (measured) | Slab walls, carved floor, basin, curved drain |
| 1A | 80.2, 76.3 | 2440.03 | dry | Beside 1 (sourced); exact place inferred | Rough pit, unfinished, not connected |
| 2 | 84.6, 82.7 | 2438.66 | 2439.36 | Fig. 7 (sourced); the scan is blind there | Back of slabs about 1 m high with a notch, no front wall |
| 3 | 88.8, 80.0 | 2437.55 | 2438.36 | Fig. 7 (sourced); wall heads 2437.9-2438.5 (measured) | Fine; two niches left, one by the spout; square basin |
| 4 | 87.6, 76.2 | 2436.40 | 2437.22 | Fig. 7 (sourced); corner of the yard (measured) | A slab with a notch, no niches; overflow to the stair |
| 5 | 90, 72.2 | 2434.98 | 2435.60 | Fig. 7 (sourced); the fork of the flights (measured) | Irregular; channels round a triangular stone |
| 6 | 93.9, 71.8 | 2433.86 | 2434.50 | Fig. 7 (sourced), moved 1 m east to fit between the flights | Rustic, niches |
| 7 | 97.1, 72.4 | 2430.45 | 2431.45 | Walled bay, rims 2431.7-2431.8 (measured); Fig. 7 | Access walled up, no niches seen |
| 8 | 99.2, 72.5 | 2429.00 | 2430.00 | Bay at the head of the stair (measured); that it is 8 is a reading of low confidence | Rustic, niches |
| 9 | 103.2, 71.5 | 2427.00 | 2427.95 | Bay, heads 2427.9 (measured) | Rustic; niche right, basin in the corner |
| 10 | 104.5, 68.4 | 2425.80 | 2426.55 | Enclosure askew to all others, rims 2426.8 (measured) | Rustic, niches |
| 11 | 107.9, 68.6 | 2424.55 | 2425.40 | Bay beside the stair (measured) | Rustic, niches |
| 12 | 110.7, 68.9 | 2423.74 | 2424.38 | Bay at the foot of the stair's upper run (measured) | Rustic, niches |
| 13 | 113.7, 65.5 | 2421.04 | 2422.00 | First of three narrow boxes under the long wall (measured) | Rustic, no niches |
| 14 | 115.9, 62.5 | 2419.55 | 2420.50 | Second box (measured) | Rustic, no niches |
| 15 | 117.7, 59.8 | 2418.09 | 2419.10 | Third box (measured) | Rustic, niches |
| 16 | 120.6, 56.6 | 2416.46 | 2417.92 | Head of the court under the Condor group, behind a curved wall (measured) | Three niches, spout at a person's height, a block with a recess |

How the numbers fall on the bays. Fountains 1 to 7 are numbered on Wright's
Fig. 7. Wright & Valencia's caption says that 10 has the only spout set east and
west; one enclosure of the strip is turned about 45° against all the others,
which fixes 10. Below it the scan shows exactly six more stalls, 11 to 16, the
last under the Condor group, where both sources put 16. Between 7 and 10 it shows
two bays with room for a stall, hence 8 and 9; the first might instead be the
entry to 7 or an unnumbered landing.

Check: Archaeology magazine gives 65 ft (19.8 m) of fall over 180 ft (55 m) for
the cascade, without saying from where to where. Here fountain 1's spout to
fountain 16's floor is 25.0 m, fountain 1's floor to 15's 22.0 m, and 2's spout
to 15's drain 21.3 m.

Which fountain has no front wall: Fernández's text says 2; her Fig. 18, captioned
"phaqcha 3", shows the same slabs as her Fig. 17 of fountain 2. The caption is
taken as a slip.

Spout to basin: only 16 is described (a person stands under it). The others come
out at 0.6 to 1.0 m between their neighbours, 1.3 m at fountain 1 (inferred).

After 16 the water goes on in a buried conduit, then an open channel, to the
main drain (Wright 2021). The scan has nothing of it; the model lets it out at
the foot of the next terrace wall down (choice).

## 3. Drains

- The moat (Wright Fig. 8): a grassed floor between fieldstone walls 3 to 4 m
  apart, stepping down (sourced); the pieces of the farm plan from 2,443 to
  2,411 m (measured).
- The interceptor, 42 m "directly above" the canal at the foot of the long slope,
  through the wall into the main drain (sourced). Strip f30 of the farm plan is
  41 m long and stands 1.5 to 2.5 m above the canal's strip (measured); that
  it is the interceptor is inferred. The moat's upper piece lies higher than the
  path between, so the drain can only reach the moat's piece below it, beside
  the canal's crossing.
- Outlets: 129, 10 × 13 cm, one for each 200 m² (sourced). The positions are
  not published. The levelled ground above retaining walls inside the town
  comes to 32,285 m² in the plans, which gives 161 at one for 200 m²; the
  published count is kept, one for 250 m² of that ground.

## Open questions

1. MP340: floors, basins and spout levels of all sixteen fountains: none
   scanned, none published.
2. MP341: which bay is fountain 8, and what the bay below 7 is.
3. MP342: how the canal crossed the moat and the wall.
4. MP343: the spring's place on the slope: a coordinate or photograph with a
   known position.
5. MP344: the lengths of the canal's reaches at each fall, and where the 4 m
   wall stands.
6. MP345: where the 129 outlets are (Wright & Valencia 2000 may map them).
7. MP346: the channel after fountain 16, and where it met the main drain.
8. MP347: what the extra fall against the published 19.8 m means: which
   fountains the figure counts from and to.
