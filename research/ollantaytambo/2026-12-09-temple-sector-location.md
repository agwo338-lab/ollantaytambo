# Temple sector: location, orientation and ground (Temple of the Sun, Wall of the Six Monoliths)

Run of 2026-12-09. Builds on `2026-12-07-landmark-coordinates.md` section 2.3 and `encyclopedia/temple-hill.md`.
Frame: WGS84 lon/lat; "local" = metres east (x) and south (y) of the OSM node "Templo del Sol" (-13.2574047, -72.2671350); "scene" = model frame (origin -13.2581, -72.2633, x east, z south, from `lonLatToScene`).

## 0. Summary

- Wall of the Six Monoliths: centre -13.257346, -72.267158 (scene x -418.0, z -83.4). Axis bearing 53 deg (NE-SW), the wall **faces south-east (about 143 deg)**. Length 11.7 m. Positional confidence +-5 m, axis +-4 deg.
- 53 deg is the wall's **axis**, not its facing direction (section 2).
- Forecourt at the foot of the wall: **2890 m** (Protzen's plan, Fig. 3.8). Copernicus DSM gives 2893-2897 m there, 3-7 m higher.
- No coordinates are published by Hanzalova et al.; Protzen's plans carry no geographic frame. The placement below comes from georeferencing Protzen's Fig. 3.8 and Fig. 3.2 against OSM (section 3).

## 1. Data access (what worked)

- overpass-api.de answers "permanently banned" for this client; overpass.kumi.systems and overpass.private.coffee returned a database error on every try. **Not used.** Fallback that worked: the OSM read API, `https://api.openstreetmap.org/api/0.6/map.json?bbox=-72.2700,-13.2596,-72.2640,-13.2540` and a second bbox -72.2730,-13.2575,-72.2640,-13.2520 (plus `/way/<id>/full.json`). Same data as Overpass, filtered locally.
- Wikimedia Commons geosearch: HTTP 429 on the first call; not retried (rate limit respected). No Commons geotags used.
- gdal and rasterio are absent. The DEM was read with Pillow (`Image.open` handles the Float32 deflate GeoTIFF), pixels treated as area cells (centre = corner + half a post, 1 arcsec = 30.9 m by 30.1 m). Bilinear sampling.
- Hanzalova PDF read in full: https://isprs-archives.copernicus.org/articles/XL-5/273/2014/isprsarchives-XL-5-273-2014.pdf

## 2. The 53 degrees (Hanzalova, Klokocnik, Kostelecky 2014)

- Text (p. 274, section 3): "We have astronomical azimuth of the wall of the Temple of the Sun 53 deg ... The observation point was in the middle of the wall. [...] 19 profiles from north to east", sunrise at June solstice 58-59 deg. Conclusion (p. 276): "The wall of Temple directed roughly to the rise of Sun and have astronomical azimuth about 50 deg." Method: Amag + declination from a hand compass, +-1 deg, or Google Earth.
- "Directed to the sunrise" and the profile fan from north to east mean the line along the wall's length; it is the **axis bearing**. Three independent checks agree: Protzen's plan of the wall (Fig. 14.2, p. 394 of the PDF; compass icon "Nm" drawn 40 deg clockwise of page-up, wall drawn horizontally, so axis about 50 deg magnetic; measured on the icon, +-2 deg); the OSM trace of the wall (way 679960763, first segment, 56 deg); and Protzen's text calling it "el muro sureste del Templo del Sol" (a SE wall has a NE-SW axis). The wall faces 143 deg (SE), toward the Plaza and the valley; the monoliths are seen "cara a cara" with Mt Veronica behind the visitor coming from the Throne platform (Protzen ch. 3). Confidence high for axis = 53 +-4 deg.
- The paper gives no coordinates, no lengths. Its other results (62 deg line from the "pyramid" at Paqariq Tampu through the Temple) are not about this wall's placement.
- Consequence: the wall does not point at June-solstice sunrise (58-59 deg) exactly, as the authors themselves find; the face looks SE, not at the sun. Sunrise on 11 June 1536 comes over the ridge in front of (ENE of) the wall's axis end.

## 3. Georeferencing

### 3.1 Sources and scales

Protzen 2014 (Spanish ed.), `data/raw/protzen/protzen.pdf`:
- Fig. 3.8 (PDF p. 142), plan of the Temple sector, "each grid square 20 m". The embedded raster (886 x 605 px) is stretched anisotropically in the PDF (138 x 121 ppi); the **raw raster has square grid cells of 225 px = 20 m (11.25 px/m)** and must be extracted with `pdfimages` rather than rasterised with `pdftoppm`. No north arrow, but its geometry matches Fig. 3.2 north-up within a few degrees.
- Fig. 3.2 (PDF p. 135), plan of the whole Fortaleza, scale bar 10 m = 60 px in the raw raster (6 px/m), north arrow "Nm" (magnetic), page rotated 90 deg (north to page-left).
- Fig. 14.2 (p. 394), wall plan, 0-4 m bar: wall about 11.7 m long (including end blocks), elevation about 4.3 m including its footing course.
- Plan dimensions: monolith wall 12 m; platform SW wall about 23.4 m (Fig. 3.8); NE wall about 13 m, with a gap of "cerca de 4 metros" to the end of the monolith wall (Protzen ch. 14, text read at source).

### 3.2 Matching to OSM

1. OSM way 679960763 (barrier=wall) traces, from its SE end: the monolith wall (nodes 6366612345 -13.257307,-72.267125 to 6366612344 -13.257382,-72.267238; 14.7 m; bearing 56 deg), then the platform SW wall and the first Middle-sector building wall along the same line (46 m to -13.257029,-72.267471). Protzen shows the same collinearity (platform SW wall, 23 m, then Middle-sector wall). Beyond that the way wanders along the hill fence and is not Inca.
2. Overlay of the north-up Fig. 3.2 raster (6 px/m) on OSM, wall centre matched to the OSM trace midpoint: the Pumatallis terrace fan fits inside the OSM grass polygons 679960732/733/734; the plan's terrace top edge lies on the OSM bare-rock edge (way 679962828); the plan's Andenes Graciles / southern rim fits the OSM cliff wall (way 679960983); the plan's footpath corridor between the Middle and Temple sectors fits OSM footways. Terrace-wall bearings: plan 29-32 deg magnetic against OSM 28-42 deg (OSM terrace walls 679960735-679960746), which suggests true = plan + 0 to +5 deg.
3. Grid search (rotation 0-10 deg, shift +-14 m) of OSM linework (cliff, wall, rock edge, grass polygon edges) against the plan: broad minimum at rotation 0-3 deg, shift of the wall centre (-2..+4, -8..-5) m from the node; mean line distance 1.7 m (cliff alone 1.0 m). The OSM node-based estimate is (-5, -6.6).
4. Adopted: wall centre = local (-2.5, -6.5) m, plan rotated +2.5 deg clockwise from "Nm" (so the wall axis is 53 deg, the Hanzalova value). **Residual about 2-3 m between OSM features and the plan; global confidence +-5 m horizontal for points within 60 m of the wall, +-8 m farther (rotation uncertainty +-4 deg).**
5. Independent cross-checks: OSM node "Diez Hornacinas" (-13.2574195,-72.2667639) is 45 m E, 8 m S of the OSM wall-trace centre; the plan gives the Ten-Niche enclosure centre 42 m E, 8 m S. The OSM "Trono del Inca" node (-13.2575089,-72.2667906) is 42 m E, 16 m S of the same centre; the plan's carved-seat platform is 33 m E, 13 m S. The OSM "Templo del Sol" node lies 6-8 m SE of the monolith wall, i.e. in front of it.

Figure-reading uncertainty (my pixel picks on the raster): about 2 px, 0.2 m. Not a cadastral survey.

## 4. Traced structures (outlines are traced from Protzen's plan at the adopted transform)

Coordinates are in the "Traced coordinates" block. Descriptions:

- **Wall of the Six Monoliths**: segment from the SW corner (-13.257378,-72.267201) to the NE end (-13.257314,-72.267116), 11.7 m, axis 53 deg, face to the SE. Six upright monoliths joined by narrow fillet stones; a trench behind (NW) lined with fitted stone; foundations only a few stones (Protzen ch. 14).
- **Temple of the Sun platform ("Templo del Sol")**: walls on three sides. SE: the monolith wall; SW wall 23 m, running 327-333 deg from the SW corner (built on fitted welded-tuff foundations, reused blocks); NE wall about 13 m, starting 4 m beyond the NE end of the monolith wall; NW side not closed (the rock outcrop and a rock-cut canal, Protzen ch. 14). Built around a bedrock outcrop; probably an open platform (Protzen).
- **Ten-Niche Enclosure** (Recinto de los Diez Nichos): 45 m E, 8 m S of the wall centre. In the plan it is a long building on the terrace above the south arm, about 40 m long (NW-SE) and 7-8 m wide, with the rear niche wall and one doorway standing, NE front wall and NW doorway only as foundations (Protzen ch. 3). Only a point is traced.
- **Unfinished Gate wall** (Puerta Inconclusa): terrace wall along the NE flank of the south arm, about 30 m east of the wall, running NW-SE (bearing about 135 deg). Traced as a line.
- **Primer Muro / Segundo Muro**: pink-rhyolite terrace-like walls near the south end of the forecourt, 30-40 m ESE of the wall, ahead of the curved Andenes Graciles. Traced as points.
- **Andenes Graciles**: the subtly curved terrace pair, 55-65 m SE of the wall centre, which rise about 18 m from bedrock (Protzen ch. 3). Traced as two points of the arc.
- **Carved-seat platform / "Trono del Inca"**: OSM node -13.2575089,-72.2667906; plan gives about 15 m further NNW. Medium.
- **Main ramp ("Rampa principal")**: in the plan the ramp's upper edge runs from the lower left (W) to the foot of the SW corner at bearing about 123 deg, passing about 4.5 m SW of the monolith wall's SW corner; its lower (cliff) edge is the OSM cliff wall, way 679960983, whose first stretch runs straight for 119 m at bearing 135 deg from -13.256511,-72.268332 to -13.257268,-72.267557 and then 60 m at 126 deg to -13.257593,-72.267106; the OSM line passes 10 m from the SW corner. OSM way 679960983 is therefore best read as the ramp's outer retaining wall/cliff, not the "south-east foot of the platform" (correction to the 2026-12-07 file). Second ramp ("Rampa secundaria") lies below it to the SW. Protzen (ch. 3, Fig. 3.24): ramp more than 350 m long, rises about 50 m at 8 deg; near the top its wall is up to 16 m high.
- **Main stair / fork**: In the plan the stair runs along the south edge of the Pumatallis terraces as a hatched band, bearing about 110 deg (plan) running ESE-WNW, about 30 m N of the wall's NE end at its western tip, forking where the "Andenes Bisagra" wedge meets the Puerta Inconclusa landing; OSM steps and footways in the corridor: ways 679960762 (steps, 54 m), 679960761, 37085619, 629540556. Their OSM positions match the plan corridor within about 5 m. The 130-step interval to the first landing is not on any OSM node; the OSM entrance node 4052298213 (-13.2573656,-72.2657796) is the modern ticket point at the foot of the terraces.
- **Terrace walls below the temple**: the south slope falls as a cliff with bare rock; no individual Inca walls are traced in OSM south of the cliff line except the Andenes Graciles curve (the OSM cliff wall follows the plan's Andenes Graciles within 2-3 m). The Pumatallis risers: OSM ways 679960715-679960757 (2-node retaining walls, 28-43 deg, 33-63 m long, spacing 3-5 m near the west edge) and walls 679960749, 679960730, 679960755 (bearing 119-127) along the south edge of the stair; plan terrace lines 29-32 deg (magnetic), spacing 5-8 m.
- **Inkawatana**: OSM way 416607523 (as in the earlier file): 75 m NNE of the wall centre across the hill; not rechecked against a plan.
- OSM tagged nodes in the sector: "Templo del Sol" 1258424234; "Diez Hornacinas" 1258424207 (-13.2574195,-72.2667639); "Trono del Inca" 1258424215; "Zona Militar" 5854838233 (-13.2570315,-72.2672264, a place=city_block label, about 40 m NNW of the wall, over the Middle-sector area); gate 5943271484 (-13.2565744,-72.2674375, the visitor exit, modern); viewpoint 6501063948 (-13.2554616,-72.2668392). Footway 37085619 and way 629540556 run around the Temple sector; steps 629540137, 37085622 NE.

## 5. Elevation and ground

DEM posts (Copernicus GLO-30 DSM, m): around the node the 6 x 4 block, north to south, west to east, reads
2878/2896/2914/2928/2925/2910, 2864/2881/2899/2908/2897/2881, 2851/2865/2887/2900/2890/2871, 2839/2850/2870/2887/2892/2879, 2833/2836/2847/2863/2871/2868, 2835/2833/2838/2846/2855/2849.

Bilinear DSM at traced points: monolith wall centre 2897 m; SW end 2894; NE end 2900; platform NE wall end 2902; Protzen's spot height location 2893.5; Throne 2890; Ten-Niche centre 2888; ramp edge points 2889-2892; Puerta Inconclusa 2893-2898; Andenes Graciles 2891-2892; OSM node 2896.

Published elevations:
- **Protzen Fig. 3.8: "El. 2890 m"** on a spot height about 7 m SSE of the wall centre, i.e. at the forecourt/ramp head in front of the monolith wall. Datum not stated (probably map sea level). Used as the wall-base elevation.
- OSM kindergarten node 5592999963 (-13.2581,-72.2674) `ele=2836`, from minedu, 0.2 km SW; the DSM there is about 2836 (matches).
- Town 2792 m (common figure, e.g. Wikipedia "Ollantaytambo"). The web search found no other published elevation for the Temple of the Sun.
- Hanzalova gives no elevation (ASTER GDEM profiles only).

Profile (DSM, bearing 143 deg out from the wall centre): 2897 (0 m), 2897 (10), 2894 (20), 2891 (30), 2890 (40), 2885 (50), 2881 (60), 2875 (70), 2870 (80), 2865 (90), 2859 (100), 2853 (110), 2848 (120), 2844 (130), 2841 (140), 2839 (150), 2836 (170-180). Mean fall 0.4 (22 deg) from 40 m to 130 m, over 50 m of height; then the valley terrace at about 2836 m (town side). NW of the wall the DSM rises very gently (2899.9 at 60 m), the platform sits on the hill shoulder; along the wall axis the DSM is 2897 at the centre, 2884 at 20 m SW, 2851 at 60 m SW (the ramp flank) and about 2898-2910 NE (towards the terraces and Middle sector).

The 30 m DSM smears the shoulder: a plateau about 2890-2895 m flanked by a cliff to the S and SE (OSM way 679960983 follows it 10-25 m SE of the wall) and the ramp slope to the SW. Protzen's cut line shows the ramp (8 deg, 4-8 m wide) arriving at the SW corner of the platform at about 2890 m; the sector floor in the plan is level to within a few metres between the monolith wall (2890) and the carved-seat platform; the Andenes Graciles fall 18 m below it to the south. The DSM at the wall (2897) is above Protzen's 2890 by 7 m because it includes trees (eucalyptus/shrubs on the shoulder) and the smoothing of the edge.

Recommended surface edit: level a platform at 2890-2891 m (wall base 2890, platform interior 2891 inferred) over the traced outline, plus a 10-20 m wide forecourt at 2890 in front of the wall; keep the DSM slope outside it, with the cliff line (OSM way 679960983, 10 m SE of the SW corner) as a break line; the ramp top at 2890 and 8 deg descending SE. Height of the wall: 4.3 m from Fig. 14.2 (including the footing course).

## 6. Not located

- Geographic coordinates published by anyone for the wall: none found.
- Ten-Niche Enclosure and Unfinished Gate outlines: only approximate (point and line); the plan edge crops them.
- Foot of the fork in the main stair (the 130-step landing): the plan identifies the fork, but no OSM node for it.
- Ramp top beyond the plan frame, ramp coordinates across the Urubamba: not in this run.
- Commons geotags (rate limited).

## 7. Open questions

1. True-vs-magnetic offset of Protzen's plan (grid rotation 0-5 deg from my fit): a direct measure would be a published control point (Protzen 1993 or a Peruvian Ministry of Culture survey).
2. Is the 2890 m spot height on the forecourt or on the platform rock? Protzen's text does not say.
3. Does the Bing imagery used for OSM carry an offset of a few metres in this area? Not tested.
4. Heights: platform surface vs forecourt, trench depth behind the wall (Fig. 14.2 section Y-Y has a scale; not digitised).
5. Exact layout of the NW closure of the platform.

## Proposed parameters

```json
[
  { "key": "templeSector.wallCentre", "label": "Wall of the Six Monoliths, centre (lat, lon)", "value": [-13.257346, -72.267158], "unit": "deg", "status": "inferred", "source": "protzen2014", "note": "Protzen Fig. 3.8 georeferenced against OSM way 679960763 and cliff/terrace ways; +-5 m. Scene x -418.0, z -83.4." },
  { "key": "templeSector.wallAxisBearing", "label": "Wall of the Six Monoliths, axis bearing (clockwise from true north)", "value": 53, "unit": "deg", "status": "sourced", "source": "hanzalova2014", "note": "New key: Hanzalova, Klokocnik, Kostelecky 2014, ISPRS Archives XL-5:273-278. Axis, not facing; Protzen Fig. 14.2 gives about 50 deg magnetic; OSM trace 56 deg. +-4 deg. The wall faces 143 deg." },
  { "key": "templeSector.wallLength", "label": "Wall of the Six Monoliths, length", "value": 11.7, "unit": "m", "status": "measured", "source": "protzen2014", "note": "From the scale bar of Fig. 14.2 (29 px/m). Excludes the 4 m gap to the NE wall." },
  { "key": "templeSector.wallHeight", "label": "Wall of the Six Monoliths, height including footing", "value": 4.3, "unit": "m", "status": "measured", "source": "protzen2014", "note": "Fig. 14.2 elevation, tallest monolith; scale-bar reading, +-0.2 m." },
  { "key": "templeSector.forecourtElevation", "label": "Level in front of the monolith wall", "value": 2890, "unit": "m", "status": "sourced", "source": "protzen2014", "note": "Spot height 'El. 2890 m', Fig. 3.8, about 7 m SSE of the wall centre. DSM there is 2893-2897 m." },
  { "key": "templeSector.platformElevation", "label": "Temple of the Sun platform level (model)", "value": 2891, "unit": "m", "status": "choice", "source": "protzen2014", "note": "Level surface edit; 1 m above forecourt as an inferred behind-the-wall floor; the 30 m DSM smears the edge." },
  { "key": "templeSector.sideWallSW", "label": "Platform SW wall, length", "value": 23.4, "unit": "m", "status": "measured", "source": "protzen2014", "note": "Fig. 3.8, scaled from the raw raster (11.25 px/m); bearing 327-333 deg." },
  { "key": "templeSector.sideWallNE", "label": "Platform NE wall, length", "value": 13, "unit": "m", "status": "measured", "source": "protzen2014", "note": "Fig. 3.8; separated from the monolith wall by a gap of about 4 m (Protzen ch. 14 text)." },
  { "key": "templeSector.rampBearing", "label": "Main ramp, bearing near its top (descending toward SE)", "value": 125, "unit": "deg", "status": "inferred", "source": "osm", "note": "OSM way 679960983 (126-135 deg) and Protzen Fig. 3.8 (123 deg magnetic)." }
]
```

## Traced coordinates

```json
{
  "type": "FeatureCollection",
  "features": [
    { "type": "Feature", "properties": { "name": "Wall of the Six Monoliths (SE face base line)", "method": "Protzen 2014 Fig. 3.8 raw raster, 11.25 px/m, rotated +2.5 deg, centred on OSM way 679960763 midpoint; confirmed by grid-search on OSM cliff/rock/terrace lines", "confidence": "medium, +-5 m position, axis 53 +-4 deg" }, "geometry": { "type": "LineString", "coordinates": [[-72.267201, -13.257378], [-72.267116, -13.257314]] } },
    { "type": "Feature", "properties": { "name": "Temple of the Sun platform, wall footprint (SE, NE, NW-open, SW)", "method": "As above; vertices: SW corner, NE end of monolith wall, NE wall start, NE wall NW end, SW wall NW end (cornerstone)", "confidence": "medium-low, +-5-8 m; NW side not a real wall" }, "geometry": { "type": "Polygon", "coordinates": [[[-72.267201, -13.257378], [-72.267116, -13.257314], [-72.267094, -13.257291], [-72.267161, -13.257195], [-72.267298, -13.257183], [-72.267201, -13.257378]]] } },
    { "type": "Feature", "properties": { "name": "Platform SW wall (23 m), continuing along Middle-sector wall", "method": "OSM way 679960763 nodes 6366612344 to 6366612343, agrees with plan to 2-3 m", "confidence": "medium" }, "geometry": { "type": "LineString", "coordinates": [[-72.267238, -13.257382], [-72.267471, -13.257029]] } },
    { "type": "Feature", "properties": { "name": "Main ramp, upper edge near the top (Rampa principal)", "method": "Fig. 3.8 upper wall line, 2 lengths of the plan, same transform; OSM cliff wall 679960983 is the lower/outer edge", "confidence": "medium-low, +-8 m" }, "geometry": { "type": "LineString", "coordinates": [[-72.267339, -13.257326], [-72.267152, -13.257459]] } },
    { "type": "Feature", "properties": { "name": "Ramp outer retaining wall / cliff (OSM way 679960983, SE part)", "method": "OSM node coordinates", "confidence": "medium (OSM, mapped from imagery)" }, "geometry": { "type": "LineString", "coordinates": [[-72.268332, -13.256511], [-72.267557, -13.257268], [-72.267106, -13.257593], [-72.266995, -13.257568], [-72.266879, -13.257550], [-72.266813, -13.257602], [-72.266688, -13.257685], [-72.266539, -13.257719], [-72.266391, -13.257702], [-72.266182, -13.257721], [-72.266096, -13.257687], [-72.265968, -13.257728], [-72.265874, -13.257663]] } },
    { "type": "Feature", "properties": { "name": "Unfinished Gate (Puerta Inconclusa) wall, approximate", "method": "Fig. 3.8 plan, line approximated by two points", "confidence": "low, +-8 m" }, "geometry": { "type": "LineString", "coordinates": [[-72.266947, -13.257266], [-72.266884, -13.257338]] } },
    { "type": "Feature", "properties": { "name": "Ten-Niche Enclosure, centre", "method": "Plan 42 m E, 8 m S of wall centre; OSM node 1258424207 -13.2574195,-72.2667639 within 3 m", "confidence": "medium-low" }, "geometry": { "type": "Point", "coordinates": [-72.266770, -13.257435] } },
    { "type": "Feature", "properties": { "name": "Carved-seat platform (Plataforma del Asiento Tallado), rock", "method": "Fig. 3.8; OSM Trono del Inca node is 15 m SSE", "confidence": "low-medium" }, "geometry": { "type": "Point", "coordinates": [-72.266858, -13.257475] } },
    { "type": "Feature", "properties": { "name": "Segundo Muro", "method": "Fig. 3.8", "confidence": "low-medium" }, "geometry": { "type": "Point", "coordinates": [-72.267029, -13.257460] } },
    { "type": "Feature", "properties": { "name": "Primer Muro", "method": "Fig. 3.8", "confidence": "low-medium" }, "geometry": { "type": "Point", "coordinates": [-72.266990, -13.257498] } },
    { "type": "Feature", "properties": { "name": "Andenes Graciles (west and east ends of the arc, approximate)", "method": "Fig. 3.8", "confidence": "low-medium" }, "geometry": { "type": "LineString", "coordinates": [[-72.267066, -13.257547], [-72.266806, -13.257618]] } },
    { "type": "Feature", "properties": { "name": "Protzen spot height 2890 m (forecourt)", "method": "Fig. 3.8", "confidence": "medium-low, +-5 m" }, "geometry": { "type": "Point", "coordinates": [-72.267169, -13.257411] } }
  ]
}
```
