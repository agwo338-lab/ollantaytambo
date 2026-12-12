# Machu Picchu: levels measured from the CAST laser scans

Run of 2026-12-12. Follows `2026-12-12-measured-levels.md` (mp-levels), which
found the CAST (Arkansas/UCLA) scans the one fine dataset that can be
downloaded, and `2026-12-10-stage1-audit.md`. Data stage only: the llaqta's
geometry is not rebuilt here. Tools in `tools/cast/`, dataset in
`data/sites/machu-picchu/levels/` (format in its README), parameters in
`src/shared/params/sites/machu-picchu/levels.js`. Figures computed here are
marked "measured" (from the scans) or "computed"; the meshes and the whole-site
file are in `data/raw/cast/` (not committed).

## 1. What could be read

| File (CAST, https://gmv.cast.uark.edu/scanning-2/data/machu-picchu-3d-data/) | Result |
|---|---|
| `mp_entiresite.pwk.pwzip` (2005; listed as 228 MB, about 30 M points from 8 merged scans) | **Unreadable.** The copy served at cast.uark.edu since 7 October 2024 (`Last-Modified`) is 435,259,720 bytes: a gzip stream that was decoded as UTF-8 text and written back. Every byte that did not form valid UTF-8 became U+FFFD (EF BF BD): 102,902,331 of them; with each counted as one byte the original is 229,455,058 bytes, the listed size. 45 % of the deflate stream's bytes are lost, so neither the gzip nor the PolyWorks project inside can be recovered (computed). |
| `MP_closeup_reduced`, `MP_huayna_picchu_high` | The feed's mixed-case URLs redirect to an archived-page notice; the lower-case names exist (138.8 and 224.6 MB against 73 and 117 MB listed) and begin with the same mangled gzip header (`1f ef bf bd 08`): same corruption. Not downloaded in full. |
| The archived originals | The Wayback Machine holds the files from before the corruption (availability API: captures of 2011-08-09, 2013-03-01, 2015-08-26, 2020-09-25, 2024-05-14 for `MP_entiresite`, and 2011 to 2020 for the other two). web.archive.org could not be reached from this environment (TLS connection reset at the proxy, all day); the Archive-It collection 6471 (wayback.archive-it.org), which captured the CAST pages in 2015, answered every request with a rate-limit page (22 tries, 08:40-09:08 UTC). tDAR's record (doi 10.6067/XCV8H70GPJ, "Machu_Picchu_2005.zip", about 1.7 GB with a registered ASCII cloud, per a search summary) is behind a Cloudflare challenge and a login. |
| Six OBJ meshes, 50 % resolution (Intiwatana, Main Temple, Temple of the Sun: "Collected 2009"; Temple of the Condor, Water Mirrors Room, Knob Room: year not stated) | Read. PolyWorks exports: `v x y z grey grey grey` and triangles; 116,500 to 1,083,872 vertices each. |

So this run fell back to the meshes, as the brief allowed. **What that loses:**
the whole-site cloud covers the llaqta (with holes); the meshes cover about
0.2 ha of its 11.5 ha in six patches (section 3). None of the Main Plaza, the
fountains and their stair, the urban terraces between the patches, the
Guardhouse or the agricultural sector is in them.

## 2. Decoding and registration

**Decoding.** `tools/cast/read_obj.py` (numpy). Units and axes by inspection:
four meshes are in metres with z up; the Temple of the Sun and the Condor are
in millimetres, the Condor with z down (its tree hangs below the terrace in a
side view), turned half round its x axis (a rotation, not a mirror). Extents
(m): Intiwatana 20.6 × 32.3 × 9.6; Main Temple 13.5 × 13.4 × 4.9; Water Room
9.3 × 13.5 × 3.1; Knob Room 9.7 × 8.7 × 5.7; Temple of the Sun 11.6 × 14.6 ×
7.1; Condor 44.3 × 46.9 × 22.4 (computed).

**Frames.** The meshes are in scanner-local frames, not levelled and not
georeferenced. Not one shared frame: the centroids' distances do not match
the structures' (Intihuatana to Principal Temple 114 m in the meshes, about
60 m on OSM), and their floors tilt differently. The Water Mirrors and Knob
rooms do share one: both in metres, 23 m apart, floors tilted alike (1.5° and
2.0° towards the same azimuth), and placing the Knob Room with the Water
Room's transform puts it among the Mortars group's buildings, where its own
best fit (27°) agrees with the shared one (20°).

**Levelling** (`register.py`). Two estimates of up: the normal of the largest
level floors (RANSAC planes over the lowest surface per 0.2 m cell, used where
the two largest agree within 1.5°), and the tilt that explains the up-component
of the wall faces' normals (nz = sin(batter) - n_h·u_h, which holds whichever
way a face's normal points). Tilts removed: Temple of the Sun 0.49° (walls),
Intiwatana 0.61° (walls), Water Room 1.51° (floors), Main Temple 4.32° (walls;
its floors read 6.0° and 7.6°), Condor 6.75° (floors; walls 4.1°). Where both
exist they differ by 1.6° to 3.0°, so the levelling is good to about 2° (0.3 m
over 10 m): the largest error in the relative levels.

**Plan fit.** The levelled mesh's structure (wall bodies, and ground steps over
0.4 m) seen from above, cross-correlated with the OSM outline of its own
structure over all rotations and ±5 m (the Knob Room ±22 m), then a trimmed
point-to-line refinement; scale held at 1. Every mesh leaves two to four
candidate rotations within a few per cent of each other (rooms are near
rectangles; OSM outlines are good to 3-5 m), so the rotation is chosen on
stated grounds (`CHOICE` in `register.py`) and refined about it:

| Mesh | Fitted to (OSM way) | Rotation chosen, why | Walls to outline: median, share < 1 m | Confidence |
|---|---|---|---|---|
| Temple of the Sun | 1436032059 (the Torreón) | clear best (score 600 against 528) | 0.54 m, 78 % | high |
| Principal Temple | 844865406, 1436032057 | of two a half turn apart, the one with the open side to the Sacred Plaza | 0.35 m, 87 % | medium |
| Water Mirrors Room | 844865415 (holds the "Espejos de Agua" point) | of two a half turn apart, the one that puts the Knob Room (same frame) among the Mortars group | 0.65 m, 75 % | medium |
| Knob Room | none: the Water Room's transform | shared frame | (lies beside ways 844865417 and 844865418) | medium-low |
| Intiwatana | the six OSM walls round the summit, 942151345 | all candidates lie along the ridge; the one that correlates with the elevation model (r 0.38 on 2 m cells; its half turn -0.07) | 0.71 m, 66 % | medium; position along the ridge ±3 m |
| Temple of the Condor | 1436032058 | the outline does not constrain the 44 × 47 m scan; best correlation with the elevation model (r 0.76; next 0.66, others negative). Check: its level lawn with a tree (505-533 m², level to 0.08 m) then covers two thirds of the Plaza del Pisonay outline; Astete gives the Pisonay, named for its tree, as 35 × 17 m (595 m²) | 4.1 m, 18 % | medium-low; plan ±5 m |

The residuals are against OSM, whose own error (3-5 m, the outlines drawn by
eye) dominates them; the fit cannot be better than OSM.

**Vertical datum.** No mesh contains a published spot height: Fountain #1
(2,437 m, Wright 2021) lies outside the Temple of the Sun mesh, which ends at
the enclosure's walls. Each mesh is therefore given the median of the
Copernicus model (30 m, EGM2008) under its lowest surface per 1 m cell. So
relative levels within a mesh are measured; between meshes, and against sea
level, they carry the 30 m model's error at that spot (a few metres; on the
Intihuatana hill more, since the model has no hill there: mp-stage1-audit 2).
The levelling registration is stored as a parameter (`MP_LEVELS.registration`,
status inferred) and in full in `cast-levels.json`.

## 3. Coverage

0.5 m grid, 281 × 284 cells over x -9 to 131.5, z -47.5 to 94.5: 7,849 cells
with data, 7,078 ground (1,770 m²), 714 wall top, 57 vegetation (measured).
The patches: the Intihuatana summit and its east-flank terraces; the Principal
Temple and the part of the Sacred Plaza before it; the Water Mirrors Room and
the Knob Room in the Mortars group; the Temple of the Sun's enclosure; the
Temple of the Condor's courts and terraces with the Plaza del Pisonay.
Holes: under every wall body (no ground seen), the Condor's upper terraces
(partly), the Torreón's interior where the rock stands. Not covered: the Main
Plaza, Fountain #1 and the fountain stair, the Sacred Rock, the Guardhouse,
all agricultural terraces, all OSM-traced stairs (no stair record could be
measured). The scans show today's ruin (2009): wall tops are lower than in
1520, the Principal Temple's walls have settled; floors and platforms are what
the numbers are for.

## 4. Measured levels and validation

Within one scan (measured, datum-free):

| Place | Measured | Published / expected | Agreement |
|---|---|---|---|
| Torreón, wall tops above the floor inside | 2.65 m (p90), 3.2 m (highest) | "almost 3 m at its greatest height" (Tomo I p. 65; mp-levels 6) | agrees |
| Torreón, curved wall's outer foot (east) below the floor inside | 3.6 m | the tower stands on the rock over the Royal Tomb | (no figure) |
| Principal Temple, wall tops above its floor | 3.8 m (p90) | Puelles: walls 4.05 m (sacred-core note) | agrees within the ruin's loss |
| Principal Temple floor against the Sacred Plaza before it | +0.07 m (2,441.46 against 2,441.53, scanned plaza median) | | one level |
| Water Mirrors Room, wall tops above its floor | 2.8 m | | |
| Knob Room floor against the Water Mirrors Room floor (same frame) | two floors in the Knob scan, 1.65 m below and 0.75 m above (computed from the plane fits; which is the room's is not settled) | | |
| Plaza del Pisonay: level, and the ground 1-4 m outside it | lawn level to 0.08 m; north rim +1.3 m, west +1.7, east -1.4, south -2.9 | Astete: excavated, 35 × 17 m (Tomo I p. 321) | a level court cut into a slope falling south-east |
| Intihuatana east-flank terrace wall | 2.25 m (2.30 and 2.19 m along two OSM lines 1-3 m apart, one wall) | | |
| Condor terraces (ways 844988191, 844988209, 844988213) | risers 3.5, 3.0, 2.4 m | Bingham's "about 8 ft" (2.4 m) is for the agricultural terraces (not in coverage) | same range |

Not checkable here (not in coverage): the Main Plaza against Fountain #1
(MP83), the fountain stair's 19.8 m over 55 m, the agricultural terraces'
2.4 m. On the elevation model's datum the Torreón's floor comes out at
2,438.6 m, 1.6 m above Wright's Fountain #1 (2,437 m), which lies just outside
its enclosure: plausible, but both the datum (±2-3 m) and the fountain's exact
relation to the floor are uncertain, so this is not a validation.

## 5. Against the current model

The model's levels were dumped from the bake's terrace builder
(`tools/cast/model-levels.mjs`: `groundAt`, the designed kinds and every
claim's floor on a 0.5 m grid) and measured the same way. "Measured − model"
mixes the datum error (each mesh's shift from the 30 m model) with real
differences; differences within one mesh are free of it.

Claims and plazas (measured floor: median of ground cells inside the outline
shrunk 0.6 m):

| Feature | Scan | Measured (p10-p90) | Model floor | Measured − model | Coverage |
|---|---|---|---|---|---|
| plaza-pisonay | Condor | 2,425.55 (2,425.51-2,428.00) | 2,429.15 | **-3.60** | 0.86 |
| b844865417 | Knob Room | 2,429.59 (2,428.64-2,430.91) | 2,433.79 | -4.20 | 0.10 (too little) |
| b844865418 | Knob Room | 2,428.53 (2,428.47-2,428.81) | 2,430.45 | -1.92 | 0.28 |
| b844863644 | Temple of the Sun | 2,440.54 (2,438.36-2,441.11) | 2,438.68 | +1.86 | 0.19 |
| b844865422 | Condor | 2,421.82 (2,421.68-2,424.80) | 2,420.00 | +1.82 | 0.60 |
| b844988194 | Condor | 2,425.50 (2,425.44-2,426.00) | 2,423.79 | +1.71 | 0.73 |
| b1436032059 Torreón | Temple of the Sun | 2,438.55 (2,438.40-2,438.96) | 2,436.88 | +1.67 | 0.91 |
| b1436032058 Condor | Condor | 2,425.12 (2,421.93-2,427.24) | 2,423.79 | +1.33 | 0.51 |
| b844865406 Principal Temple | Main Temple | 2,441.46 (2,441.39-2,441.59) | 2,442.54 | -1.08 | 0.88 |
| b844865415 Water Mirrors | Water Room | 2,427.90 (2,427.88-2,427.93) | 2,427.29 | +0.61 | 0.93 |
| b1436032057 | Main Temple | 2,442.08 (2,441.38-2,443.84) | 2,442.54 | -0.46 | 0.28 |

The datum-free reading, per scan (median of measured − model over all its
ground cells removed, then the spread): Principal Temple p10-p90 -0.12 to
+0.22 m (the model's pad is flat where the scan is, 4 % of cells off by over
1 m); Water Room -0.04 to +1.53 (16 %); Temple of the Sun -1.84 to +0.59
(17 %); Intiwatana -3.36 to +1.06 (43 %: the model's hill is too low and too
flat, the measured summit stands 2-3 m higher against the flanks than the
model's); Knob Room -5.66 to +0.30 (47 %); Condor -2.56 to +4.80 (78 %: the
Pisonay 3.6 m too high in the model against the terraces round it, which the
model sets lower). Inside the Condor scan, which spans 12 m of relief, the
Pisonay's -3.6 m against the model while the Condor's floors are +1.3 to
+1.8 m means the model has the plaza about 5 m too high relative to the
Condor group: a measured difference, not a datum one.

Terrace walls (`found`: a step over 0.3 m within 3.5 m of the OSM line):

| Wall | Scan | Upper | Lower | Riser measured | Riser model | Wall from the OSM line | Found |
|---|---|---|---|---|---|---|---|
| w844988191 | Condor | 2,422.48 | 2,418.96 | 3.48 | 5.91 | -0.25 | yes |
| w844988209 | Condor | 2,430.85 | 2,427.78 | 3.00 | 2.13 | -0.38 | yes |
| w844988213 | Condor | 2,425.59 | 2,423.12 | 2.44 | 2.34 | +0.12 | yes |
| w1460878298 | Intiwatana | 2,440.28 | 2,438.09 | 2.30 | 1.58 | +1.00 | yes |
| w1460878299 | Intiwatana | 2,440.24 | 2,438.08 | 2.19 | 1.58 | -1.25 | yes (same wall as 298) |
| w844988210, w844988211 | Condor | | | < 0.1 | 0.65, 2.37 | | no |
| w1460878300-303 | Intiwatana | | | | 1.26-1.58 | | no (the four inner lines) |

Largest differences: the Pisonay (about 5 m too high against the Condor
group), w844988191 (model riser 2.4 m too tall), w844988209 (0.9 m too
short), the Intihuatana's terrace (0.7 m too short) and summit (2-3 m too low
against its flanks), and the Knob Room's area (claims 2-4 m too high, low
coverage).

## 6. Structures OSM lacks

`cast-structures.geojson`: four steps (risers 1.48, 1.62, 2.48 m and one
unmeasured) and one wall top, each more than 2.5 m from any OSM wall, outline
or stair: two steps at the south end of the Intihuatana scan (1.62 and
2.48 m), and two steps and a wall in the Condor scan (whose plan position is
the least certain). Few, because the patches are small and mostly on traced
buildings.

## 7. What the level-network stage can rely on

- **Measured, use as constraints** (relative, within one scan): the floors of
  the Principal Temple (level with the Sacred Plaza before it), the Torreón
  enclosure, the Water Mirrors Room; the Pisonay's level and its rims; the
  Condor-group risers (3.5, 3.0, 2.4 m); the Intihuatana east-flank wall
  (2.25 m); wall heights above floors (Torreón 2.65-3.2, Principal Temple 3.8,
  Water Mirrors 2.8 m, today's ruin).
- **Inferred, use loosely**: plan positions (OSM's 3-5 m plus 0.4-0.7 m of
  fit; Condor ±5 m, Intihuatana ±3 m along the ridge); absolute levels and the
  differences between scans (the 30 m model's error, a few metres).
- **Not available**: everything outside the six patches, which is most of the
  llaqta; no stairs.

## Source keys (new)

- `cast2009`: CAST and Cotsen Institute with the INC (2009), the OBJ meshes;
  CC BY-NC 3.0; credit line in `src/shared/sources.js`.
- `cast2005`: the 2005 whole-site cloud (not read; listed for the record).

## Open questions

1. Fetch `MP_entiresite.pwk.pwzip` from the Wayback Machine (capture
   2020-09-25 or earlier, `id_` URL) on a machine that can reach
   web.archive.org, check it is 229,455,058 bytes and gunzips, and put it in
   `data/raw/cast/`; then decode the PolyWorks project (the gzip is a standard
   stream; what lies inside is unknown). Or write to CAST to repair the served
   files. (extends MP84)
2. Ask CAST (or tDAR) whether the 2005/2009 data carry survey control: the
   1.7 GB tDAR package has a "registered" ASCII cloud, perhaps in a site grid.
   (MP84)
3. Which room is the Knob Room (tDAR: conjunto 16, room 4), and which of its two
   floors is the room's? Same for the Water Mirrors Room (conjunto 16 room 1 in
   mp-levels; OSM's "Espejos de Agua" point lies in the Mortars group): the
   PIAISHM numbering would settle both.
4. Are the Principal Temple's tilted floors (6-7.6° in its frame, against 4.3°
   from its walls) partly the settlement Bingham and Cabada record at its
   corner? A levelled scan or the Park's survey would tell.
5. The Main Plaza, the fountains and the agricultural terraces still have no
   measured levels (MP33, MP37, MP83).
6. MP88 answered: the Principal Temple, Sun Temple and Intihuatana meshes are
   not in one frame.
