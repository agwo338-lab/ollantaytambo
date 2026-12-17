# Machu Picchu: openly licensed photographs and published plans for resolving relationships

Run of 2026-12-16 (files fetched 2026-12-16/17). Purpose: a curated list of CC-licensed photographs, each with a camera estimate and the relationships it shows, so that the model can later be rendered from the same viewpoint for side-by-side checks, plus the published plans that could settle plan-view questions (MP105–MP119 in the ledger, especially MP102, MP105, MP106, MP107, MP109, MP113, MP115). It extends section 8 of [2026-12-12-measured-levels.md](2026-12-12-measured-levels.md), whose twelve viewpoints (Guardhouse postcard view, Main Gate, Sacred Plaza, terraces from below, plaza from the Intihuatana, and so on) are carried forward here with the file pages read and the images looked at.

## 1. Method and limits

- Wikimedia Commons: category listings through the MediaWiki API (`categorymembers` with `imageinfo`/`coordinates`; urban sector, Sacred Square, Central Square, Temple of the Sun, Three Windows, Main Temple, Condor, Intihuatana, Funerary Rock, House of the Guardians, Terraces, Stairs, Stone walls, Windows, Maps), about 630 files, filtered to CC BY, CC BY-SA, CC0 and public domain, at least 1,500 px wide. Openverse (`api.openverse.org/v1/images`, licence filter `cc0,by,by-sa,pdm`) was used to find items outside those categories (main gate, Guardhouse, royal residence). Requests used a generic User-Agent and about one request a second; one burst of 429 answers came at the start and cleared after a pause. All fetched text was treated as data.
- I downloaded about 280 Commons thumbnails (800–960 px) to a scratch folder, looked at them in contact sheets, and kept 37 that show relationships clearly. Nothing was added to the repository. No Google Maps, Street View or Earth imagery was used.
- Geotags are poor. Of the 630 files, about 320 carry coordinates, but most are placeholders: Láscar's series all sit at -13.163056, -72.545556; bobistraveling's 2014-08-22 series at -13.165137, -72.545556 (and his 2014-08-23 series at -13.16405, -72.545517); Laslovarga's at -13.163136, -72.547152; Leclercq's several at -13.162306, -72.5449 (the Gardien/Condor/terrace files). Where a photographer's geotag was one of a series sharing the point, or fell over 100 m from what the picture shows (for example Arabsalam's Intihuatana views, Steve FUNG's Three Windows set), I ignored it and estimated the camera from what is in view. **Only five of 37 cameras rest on a file geotag that looks real** (GH2, GH4, MG1, MG2, OV1), and these are plausible, not surveyed. All other positions are estimates with 20–50 m uncertainty; bearings are all estimated from landmarks (Huayna Picchu is the usual fix). Each estimate is meant as a starting pose for a pose-fit against the baked scene, not as a coordinate to trust. The scene positions behind my lat/lon values use the model origin (-13.16333, -72.54556) and the landmark anchors in section 8 of the measured-levels file (Guardhouse -13.16526, -72.54466; Mortars -13.16326, -72.54468; Three Doorways -13.16269, -72.54496).
- Capture times (EXIF, where Commons shows them) are given in the list for photos where they were read, so the sun direction can be matched. They are local clock times as the camera recorded them.
- Image content statements below are what I could read from 800-px thumbnails. Course counts and heights are eyeball estimates and are marked as such; none is a measurement.

## 2. Coverage by sector

| Sector | Photos (ids) | Notes |
|---|---|---|
| Sacred Rock and northern plaza | 3 (SR1–SR3) | Good on the Rock, thin on the plaza's north end |
| Main Plaza | 5 (MP1–MP5) | Good: the plaza's stepped east platforms, from the hill |
| Intihuatana hill and its stair | 4 (IH1–IH4) | Good on terrace count and stair; nothing from the east side |
| Sacred Plaza (Principal Temple, Three Windows) | 4 (PT1, PT2, TW1, TW2) | Good on the temples' interiors; thin on the plaza's floor and edges |
| Temple of the Condor | 2 (CT1, CT2) | Fine; many more exist on Commons (about 25 in the category) |
| Torreón and Royal Residence | 3 (TS1–TS3) | Torreón good; **no photo of the Royal Residence as a group** |
| Eastern group (Mortars, Three Doorways) | 1 (MR1) | **Thin**: Commons has basin close-ups but I found nothing showing the Three Doorways or the group's wall lines |
| Southern group and main gate | 3 (MG1–MG3) | Gate only; **nothing identifiable of the southern houses** |
| Guardhouse and upper terraces | 4 (GH1–GH4) | Good |
| Upper agricultural terraces | 5 (UT1–UT5) | Good: stair-stones, terrace ends, the slumped band |
| Eastern agricultural terraces | 2 (ET1, ET2) | Position uncertain (see the entries); thin |
| Dry moat and its two stairs | 0 | **Nothing found.** Searches for the moat in Commons and Openverse returned no moat photograph, and none of the stair photographs I looked at (McKay Savage "stairway down", Láscar "granite stairways") could be placed at the moat. Priority gap |
| Overview | 1 (OV1) | High oblique from Huayna Picchu |

The count is 37 photographs (a few sectors overlap in one image). Strong sectors: Intihuatana hill, plaza, Sacred Plaza, terraces. Thin or absent: dry moat, eastern group, southern group, royal residence, eastern terraces.

## 3. Licence mix

CC BY 2.0: 18; CC BY-SA 4.0: 15; CC BY 3.0: 2; CC BY-SA 2.0: 1; CC BY-SA 3.0: 1. No CC0 or public-domain photograph of the llaqta turned up in the categories searched (WMrapids's CC0 "Room of the Three Windows" exists, 4032 x 3024, Commons curid 112735155, and was not examined). No NC photograph was used. Openverse lists several good NC-SA Flickr photographs (for example "Machu Picchu guardhouse", by Game of light, CC BY-NC-SA 2.0, https://www.flickr.com/photos/94830957@N08/9703333971) that I did not use. Attribution lines are in the list below. CC BY-SA files will need share-alike if any derivative is published; the project only compares internally.

## 4. Photographs

Table of the 37 selections (full detail, including direct image URLs, licence URLs and the relationships each shows, is in the JSON block at the end). Camera columns give lat, lon and whether from a file geotag or an estimate.

| id | File | Author | Licence | Date | Camera | Bearing | Sector |
|---|---|---|---|---|---|---|---|
| SR1 | [Machu_Picchu,_Peru_-_Laslovarga_(164).jpg](https://commons.wikimedia.org/wiki/File:Machu_Picchu,_Peru_-_Laslovarga_(164).jpg) | Laslovarga | CC BY-SA 4.0 | 2017-10-05 | -13.16188, -72.54588 (est.) | 350° | Sacred Rock and northern plaza |
| SR2 | [Lascar_The_Sacred_Rock_shaped_like_Putukusi_an](https://commons.wikimedia.org/wiki/File:Lascar_The_Sacred_Rock_shaped_like_Putukusi_and_Huayna_Picchu_(4548749750).jpg) | Jorge Láscar from Aust | CC BY 2.0 | 2009-01-06 | -13.16197, -72.54588 (est.) | 350° | Sacred Rock and northern plaza |
| SR3 | [Domo_de_la_Gardistoj_(Ma%C4%89upik%C4%89uo)_02](https://commons.wikimedia.org/wiki/File:Domo_de_la_Gardistoj_(Ma%C4%89upik%C4%89uo)_02.jpg) | RG72 | CC BY-SA 4.0 | 2014-08-06 | -13.16206, -72.54611 (est.) | 30° | Sacred Rock and northern plaza |
| MP1 | [128_Plaza_Machu_Picchu_Peru_2391_(14977019979)](https://commons.wikimedia.org/wiki/File:128_Plaza_Machu_Picchu_Peru_2391_(14977019979).jpg) | bobistraveling | CC BY 2.0 | 2014-08-22 | -13.16283, -72.54593 (est.) | 15° | Main Plaza |
| MP2 | [149_View_from_Intiwatana_Machu_Picchu_Peru_241](https://commons.wikimedia.org/wiki/File:149_View_from_Intiwatana_Machu_Picchu_Peru_2412_(14977296607).jpg) | bobistraveling | CC BY 2.0 | 2014-08-22 | -13.16283, -72.54593 (est.) | 30° | Main Plaza |
| MP3 | [144_View_from_Intiwatana_Machu_Picchu_Peru_240](https://commons.wikimedia.org/wiki/File:144_View_from_Intiwatana_Machu_Picchu_Peru_2407_(15163462392).jpg) | bobistraveling | CC BY 2.0 | 2014-08-22 | -13.16299, -72.54563 (est.) | 0° | Main Plaza |
| GH4 | [Machu_Picchu_Peru_99.jpg](https://commons.wikimedia.org/wiki/File:Machu_Picchu_Peru_99.jpg) | Arabsalam | CC BY-SA 4.0 | 2018-01-13 | -13.16555, -72.544558 (geotag) | 345° | Guardhouse and the upper terraces |
| MP4 | [Machu_Picchu,_la_place_principale.jpg](https://commons.wikimedia.org/wiki/File:Machu_Picchu,_la_place_principale.jpg) | PIERRE ANDRE LECLERCQ | CC BY-SA 4.0 | 2011-11-16 | -13.1627, -72.54588 (est.) | 330° | Main Plaza |
| MP5 | [Machu_Picchu_main_square_2.jpg](https://commons.wikimedia.org/wiki/File:Machu_Picchu_main_square_2.jpg) | CEllen | CC BY-SA 4.0 | 2011-07-19 | -13.16265, -72.54593 (est.) | 170° | Main Plaza |
| IH1 | [Machu_Picchu,_la_maison_du_Gardien.jpg](https://commons.wikimedia.org/wiki/File:Machu_Picchu,_la_maison_du_Gardien.jpg) | PIERRE ANDRE LECLERCQ | CC BY-SA 4.0 | 2011-11-16 | -13.16261, -72.54584 (est.) | 175° | Intihuatana hill and its stair |
| IH2 | [Machu_Picchu,_Peru-21Sept2013_(19).jpg](https://commons.wikimedia.org/wiki/File:Machu_Picchu,_Peru-21Sept2013_(19).jpg) | pululante | CC BY 2.0 | 2013-09-21 | -13.16274, -72.54579 (est.) | 175° | Intihuatana hill and its stair |
| IH3 | [Peru_-_Machu_Picchu_014_-_hill_of_the_Intihuat](https://commons.wikimedia.org/wiki/File:Peru_-_Machu_Picchu_014_-_hill_of_the_Intihuatana_(7367098852).jpg) | McKay Savage from Lond | CC BY 2.0 | 2012-05-28 | -13.16279, -72.54607 (est.) | 120° | Intihuatana hill and its stair |
| IH4 | [Temple_of_Three_Windows_%26_Intihuatana.jpg](https://commons.wikimedia.org/wiki/File:Temple_of_Three_Windows_%26_Intihuatana.jpg) | Steve FUNG | CC BY-SA 4.0 | 2025-06-21 | -13.16265, -72.54607 (est.) | 145° | Intihuatana hill and its stair |
| PT1 | [Lascar_The_Principal_Temple_(4548107947).jpg](https://commons.wikimedia.org/wiki/File:Lascar_The_Principal_Temple_(4548107947).jpg) | Jorge Láscar from Aust | CC BY 2.0 | 2009-01-06 | -13.16376, -72.54533 (est.) | 350° | Sacred Plaza: Principal Temple, Three Windows |
| PT2 | [Peru_-_Machu_Picchu_023_-_broken_wall_in_the_s](https://commons.wikimedia.org/wiki/File:Peru_-_Machu_Picchu_023_-_broken_wall_in_the_sacred_square_(7367110798).jpg) | McKay Savage from Lond | CC BY 2.0 | 2012-05-28 | -13.16378, -72.54533 (est.) | 350° | Sacred Plaza: Principal Temple, Three Windows |
| TW1 | [Peru_-_Machu_Picchu_081_-_Temple_of_the_Three_](https://commons.wikimedia.org/wiki/File:Peru_-_Machu_Picchu_081_-_Temple_of_the_Three_Windows_(7367154016).jpg) | McKay Savage from Lond | CC BY 2.0 | 2012-05-28 | -13.16356, -72.54542 (est.) | 95° | Sacred Plaza: Principal Temple, Three Windows |
| TW2 | [Machu_Picchu_Peru_16.jpg](https://commons.wikimedia.org/wiki/File:Machu_Picchu_Peru_16.jpg) | Arabsalam | CC BY-SA 4.0 | 2018-01-13 | -13.16358, -72.54528 (est.) | 330° | Sacred Plaza: Principal Temple, Three Windows |
| CT1 | [Machu_Picchu_Condor_Temple.jpg](https://commons.wikimedia.org/wiki/File:Machu_Picchu_Condor_Temple.jpg) | Unukorno | CC BY 3.0 | 2013-09-26 | -13.16347, -72.54468 (est.) | 300° | Temple of the Condor |
| CT2 | [Machu_Picchu,_Peru_-_Laslovarga_(220).jpg](https://commons.wikimedia.org/wiki/File:Machu_Picchu,_Peru_-_Laslovarga_(220).jpg) | Laslovarga | CC BY-SA 4.0 | 2017-10-05 | -13.16347, -72.54468 (est.) | 300° | Temple of the Condor |
| TS1 | [Machu_Picchu,_Peru_-_Laslovarga_(63).jpg](https://commons.wikimedia.org/wiki/File:Machu_Picchu,_Peru_-_Laslovarga_(63).jpg) | Laslovarga | CC BY-SA 4.0 | 2017-10-05 | -13.16387, -72.54528 (est.) | 50° | Torreón and Royal Residence |
| TS2 | [Machu_Picchu,_Peru_-_Laslovarga_(82).jpg](https://commons.wikimedia.org/wiki/File:Machu_Picchu,_Peru_-_Laslovarga_(82).jpg) | Laslovarga | CC BY-SA 4.0 | 2017-10-05 | -13.16349, -72.54538 (est.) | 270° | Torreón and Royal Residence |
| TS3 | [Machu_Picchu_Sun_Temple.jpg](https://commons.wikimedia.org/wiki/File:Machu_Picchu_Sun_Temple.jpg) | Unukorno | CC BY 3.0 | 2013-09-26 | -13.16333, -72.54542 (est.) | 200° | Torreón and Royal Residence |
| GH1 | [Machu_Picchu_-_Guardhouse_(5055227499).jpg](https://commons.wikimedia.org/wiki/File:Machu_Picchu_-_Guardhouse_(5055227499).jpg) | Dominic Sherony | CC BY-SA 2.0 | 2010-06-27 | -13.16514, -72.54487 (est.) | 60° | Guardhouse and the upper terraces |
| GH2 | [Domo_de_la_Gardistoj_(Ma%C4%89upik%C4%89uo)_01](https://commons.wikimedia.org/wiki/File:Domo_de_la_Gardistoj_(Ma%C4%89upik%C4%89uo)_01.jpg) | RG72 | CC BY-SA 4.0 | 2014-08-06 | -13.165175, -72.544717 (geotag) | 50° | Guardhouse and the upper terraces |
| GH3 | [07_Guard_House_Machu_Picchu_Peru_2526_(1516403](https://commons.wikimedia.org/wiki/File:07_Guard_House_Machu_Picchu_Peru_2526_(15164033702).jpg) | bobistraveling | CC BY 2.0 | 2014-08-23 | -13.16527, -72.54484 (est.) | 70° | Guardhouse and the upper terraces |
| UT1 | [062_Terraces_Machu_Picchu_Peru_2320_(149766129](https://commons.wikimedia.org/wiki/File:062_Terraces_Machu_Picchu_Peru_2320_(14976612969).jpg) | bobistraveling | CC BY 2.0 | 2014-08-22 | -13.16509, -72.54496 (est.) | 330° | Eastern/upper agricultural terraces |
| UT2 | [051_Terraces_Machu_Picchu_Peru_2309_(149765225](https://commons.wikimedia.org/wiki/File:051_Terraces_Machu_Picchu_Peru_2309_(14976522589).jpg) | bobistraveling | CC BY 2.0 | 2014-08-22 | -13.165, -72.54501 (est.) | 340° | Eastern/upper agricultural terraces |
| UT3 | [Lascar_One_of_the_two_main_zones_that_comprise](https://commons.wikimedia.org/wiki/File:Lascar_One_of_the_two_main_zones_that_comprise_Machu_Picchu_-_The_Agricultural_sector_(4548718102).jpg) | Jorge Láscar from Aust | CC BY 2.0 | 2009-01-06 | -13.16482, -72.54519 (est.) | 160° | Eastern/upper agricultural terraces |
| UT4 | [Machu_Picchu,_Peru_(36130131993).jpg](https://commons.wikimedia.org/wiki/File:Machu_Picchu,_Peru_(36130131993).jpg) | Sasha India | CC BY 2.0 | 24 June 20 | -13.16469, -72.54528 (est.) | 160° | Eastern/upper agricultural terraces |
| UT5 | [Ma%C4%89upik%C4%89uo_2014-08-06_103.jpg](https://commons.wikimedia.org/wiki/File:Ma%C4%89upik%C4%89uo_2014-08-06_103.jpg) | RG72 | CC BY-SA 4.0 | 2014-08-06 | -13.16423, -72.54487 (est.) | 190° | Eastern/upper agricultural terraces |
| ET1 | [026_Terraces_Machu_Picchu_Peru_2283_(149764520](https://commons.wikimedia.org/wiki/File:026_Terraces_Machu_Picchu_Peru_2283_(14976452028).jpg) | bobistraveling | CC BY 2.0 | 2014-08-22 | -13.16369, -72.54445 (est.) | 180° | Eastern terraces |
| ET2 | [06_Terraces_Machu_Picchu_Peru_2525_(1497783902](https://commons.wikimedia.org/wiki/File:06_Terraces_Machu_Picchu_Peru_2525_(14977839028).jpg) | bobistraveling | CC BY 2.0 | 2014-08-23 | -13.16387, -72.54441 (est.) | 180° | Eastern terraces |
| MG1 | [Main_gate_(Machu_Picchu)_01.jpg](https://commons.wikimedia.org/wiki/File:Main_gate_(Machu_Picchu)_01.jpg) | Codas | CC BY-SA 4.0 | 2025-05-17 | -13.164839, -72.545089 (geotag) | 10° | Southern group and main gate |
| MG2 | [Main_gate_(Machu_Picchu)_03.jpg](https://commons.wikimedia.org/wiki/File:Main_gate_(Machu_Picchu)_03.jpg) | Codas | CC BY-SA 4.0 | 2025-05-17 | -13.164722, -72.545061 (geotag) | 10° | Southern group and main gate |
| MG3 | [Peru_-_Machu_Picchu_068_-_city_gate_(718350088](https://commons.wikimedia.org/wiki/File:Peru_-_Machu_Picchu_068_-_city_gate_(7183500885).jpg) | McKay Savage from Lond | CC BY 2.0 | 2012-05-28 | -13.16473, -72.54519 (est.) | 130° | Southern group and main gate |
| MR1 | [Peru_-_Machu_Picchu_116_-_mortar_district_circ](https://commons.wikimedia.org/wiki/File:Peru_-_Machu_Picchu_116_-_mortar_district_circles_(7367172786).jpg) | McKay Savage from Lond | CC BY 2.0 | 2012-05-28 | -13.16326, -72.54482 (est.) | 0° | Eastern group: Mortars, Three Doorways |
| OV1 | [Machu_Picchu_overview_Stevage.jpg](https://commons.wikimedia.org/wiki/File:Machu_Picchu_overview_Stevage.jpg) | Steve Bennett | CC BY-SA 3.0 | 2009-01-11 | -13.15691, -72.54605 (geotag) | 160° | Overview |

Note: Commons titles are sometimes wrong. IH1 is titled "la maison du Gardien" but shows the Intihuatana hill's terraces and stair from the plaza lawn. Treat the target in the JSON as the authority.

## 5. Relationships that look likely to contradict the model

These are claims I could read from the photographs. Each is something to compare with the model before believing either. Names are the ids above. I did not look at the model's current scene; "contradict" means "differs from the ledger's description of what the scan-driven build produces" (MP102, MP105–MP109, MP113, MP115) and from its general rules, so the comparison has to be made.

1. **Intihuatana hill: terrace walls stop partway up, then rock and rubble to the crest (IH3, IH4; also IH1, IH2).** The lower flank has two or three regular terrace walls above the plaza lawn; above the highest wall, the slope is rubble and bare rock up to the summit platform, without more terraces. The model's hill is a stack of scan-derived terraces and riser heads (MP106, MP108) with one 17 m untraced wall; check whether the model's upper flank has built terraces where the photographs show rock (MP107's "bare granite" reading is consistent with this). Also: IH1 and IH2 show one **diagonal stair** crossing the north face through an outcrop to the windowed enclosure, which should be one flight, not two (MP109).
2. **Main Plaza's east edge is a stack of three to four platform tiers (MP1, MP2, MP3), not a single raised edge.** The lawn is one level; the platforms between lawn and the building row step up in at least three tiers whose walls are of different length and end in returns near the plaza's south end. This bears on MP102 (how many levels the plaza has).
3. **Principal Temple's back wall stands at the foot of the Intihuatana hill (PT1, PT2).** The hill's summit rocks are directly above the back wall; the back wall is the hill's retaining face as well. If the model leaves a gap, or has the temple back wall free-standing with level ground behind, it differs.
4. **Terrace faces in the upper agricultural field carry several diagonal lines of projecting through-stones as stairs (UT1, UT2, UT3).** Several parallel lines on one face, each a row of projecting stones (UT2: five or six in view) about a tread apart. If the model's stairs there are fewer, absent, or flights with side walls, these show another form. They also answer, partly, MP105 (steps in the scan not traced).
5. **Terraces run continuously to the urban sector's ashlar wall and do not end in return walls (UT3, UT4, UT1).** The terrace field's northern tiers end against the high urban wall, not in returns. And **UT5 shows a band of terraces missing (slumped) beside intact ones**, so some of the terrace faces in the scan's holes (MP103, MP115) may be modern failures rather than 1520 form. This bears on whether the model should build full walls there (question MP126).

Also useful and likely to differ: the Torreón stands on a very long, many-course retaining wall (TS1) and its curved wall sits on sloping bedrock with a flight of about eight steps beside (TS2); the Sacred Rock stands on a low built plinth (SR1, SR2); the Main Gate is a lintelled doorway in a fieldstone wall with a paved approach (MG1, MG2).

## 6. Mapillary

**Blocked; nothing recorded.** Mapillary's API needs an access token and I did not look for one. Mapillary's website is a JavaScript map; I could not read coverage from it. A web search for "Mapillary Machu Picchu" returned nothing naming a sequence (only generic Mapillary pages and Google Street View news: Smithsonian, https://www.smithsonianmag.com/smart-news/visit-machu-picchu-google-street-view-180957445/, and Google's blog, https://blog.google/intl/de-de/produkte/suchen-entdecken/durchwandert-die-ruinen-von-machu-picchu/, report that Google captured the site with a backpack rig in cooperation with the Ministry of Culture, which is not usable here). Whether anyone has uploaded sequences inside the llaqta is **unknown**. If a token were ever supplied, the useful query is the images endpoint with `bbox=-72.5485,-13.1675,-72.5435,-13.1595`; Mapillary states CC BY-SA terms for its images (not verified here).

## 7. Published plans

| Plan | Covers | Scale / form | Access and terms | Could settle |
|---|---|---|---|---|
| Wright's site map, Commons "Machu Picchu site map.png" (Kenneth R. Wright, CC BY 4.0; https://commons.wikimedia.org/wiki/File:Machu_Picchu_site_map.png). Its legend names INC 1987 and Peruvian Tourism Corporation 1988 as map sources | Whole site, walls and terraces as lines; labels for the plaza, Three Windows, Royal Residence, Sun Temple, Main Gate, Guardhouse, Stairway of the Fountains, main drain, canal, both agricultural sectors | Bar scale 50/100 m; 3002 px; north up; I looked at an 800-px copy. Terrace lines are generalised (many tightly spaced lines) | Open, CC BY 4.0 | Overall layout and the order of terraces (MP105 region, MP115), the main drain's relation to the moat; not wall heights |
| Wright & Valencia 2000, *Machu Picchu: A Civil Engineering Marvel* (ASCE Press); Spanish text of chs. 2 and 5 reproduced in Ministerio de Cultura 2020, *Investigaciones interdisciplinarias*, Tomo I pp. 335–352 (Figs. 1–8) | Site plan with canal, 16 fountains, drainage, sector layout | Figures are raster images in the volume; figures read for captions only in the 2026-12-10 run | Tomo I PDF free: https://www.machupicchu.gob.pe/documents/2020/12_diciembre/MACHUPICCHU-INVESTIGACIONES-INTERDISCIPLINARIAS-TOMO-I.pdf ; the book itself is not openly licensed | Stair of the fountains, the moat's two stairs and the main drain's course (the dry moat has no photograph here) |
| PIAISHM plates (Bastante, Astete, Fernández and Usca; end of the "Estado de la cuestión" chapter, Tomo I pp. 141–236) | Nine-sector plans of the "nuclear area" with excavations colour-coded by year; conjunto numbering | Plates; scale not read | Free in the same PDF; raster | Conjunto and room numbers (to name walls and platforms), which terrace ends are built; MP102, MP106, MP109 |
| Gavazzi, Tomo I pp. 353–379 | Total-station survey of the nuclear core (conjuntos 14–16, Sun Temple, Inka House, Intiwatana), field isometric drawings | Figures only; point data not released | Free, text and figures; data not released | Wall heights in courses at Sun Temple and Intihuatana |
| Bingham's 1912 map, Commons "Bingham's 1912 map of Machu Picchu.jpg" (Pi3.124, CC BY-SA 4.0 for the photograph of a public-domain map; 5312 px) and "Map of the Peruvian Expedition of 1912.jpg" (Hiram Bingham III, public domain) | 1911–12 site sketch with Erdis's numbering of rooms, rocks and stairs (via Bastante in Tomo I) | Early survey; not accurate for walls | Open on Commons | The state of ruins before restoration (collapsed terrace ends; useful for MP126) |
| Wright, *The Machu Picchu Guidebook* (2004) and *Machu Picchu Revealed* (2008) | Walking-tour plans with numbered features | folded plates | archive.org ids `machupicchuguide0000wrig`, `machupicchurevea0000wrig`; borrow-only | Feature numbering |
| Plan Maestro del Santuario Histórico de Machupicchu (2005; 2024 diagnosis and annexes; 2026–2031) | Site zoning, perhaps a plan of the archaeological sectors | Unread: a web search returned https://www.ucm.es/data/cont/media/www/pag-49172/2005_Plan_Maestro_Machupicchu.pdf and https://www.machupicchu.gob.pe/wp-content/uploads/2024/05/1-11-DIAGNOSTICO-Y-ANEXOS-PLAN-MAESTRO-DEL-SHM.pdf | Free; terms not read | Possibly an INC plan of conjuntos; to be read |
| Commons "Llaqta Inka de Machupicchu site map.jpg" (Sasha India, CC BY 2.0) | Photograph of an on-site information board | Schematic outline, not walls | Open | Nothing |

The ledger's earlier remark (MP109) that Reinhard (2020, p. 296, Fig. 8) shows two flights up the hill is consistent with what IH1 and IH2 show for the north face (one visible flight); the second flight, on the east, has no photograph in this list.

## 8. Anything blocked

- Mapillary (token; section 6).
- Commons file pages were read through the API, not the HTML; the licence strings come from `extmetadata`. File descriptions were not read in full.
- Photographs of the dry moat, the Three Doorways, the Royal Residence group and the southern group: none found in the categories searched. The Commons category `Fountains at Machu Picchu` and `Doorways at Machu Picchu` are empty at the time of the run.
- I could not confirm the geometry of any position; see section 1.

## Photo list

```json
[
 {
  "id": "SR1",
  "page": "https://commons.wikimedia.org/wiki/File:Machu_Picchu,_Peru_-_Laslovarga_(164).jpg",
  "image": "https://upload.wikimedia.org/wikipedia/commons/5/5f/Machu_Picchu%2C_Peru_-_Laslovarga_%28164%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original",
  "author": "Laslovarga",
  "licence": "CC BY-SA 4.0",
  "licenceUrl": "https://creativecommons.org/licenses/by-sa/4.0",
  "date": "2017-10-05",
  "camera": {
   "lat": -13.16188,
   "lon": -72.54588,
   "estimated": true,
   "basis": "Sacred Rock geotags of two other photographers cluster near -13.1617, -72.5459 (about scene (-36,-180)); camera put about 20 m south of the rock, on the open floor"
  },
  "bearing": 350,
  "bearingEstimated": true,
  "target": "Sacred Rock from the south, Huayna Picchu beyond",
  "sector": "Sacred Rock and northern plaza",
  "shows": [
   "The rock's pyramid outline repeats the skyline behind it",
   "A built plinth of ashlar courses (about two to three courses, perhaps 0.5-0.8 m) runs along the foot of its south face, with a single step or ledge in front",
   "The floor in front is level, bare packed earth with no lawn"
  ]
 },
 {
  "id": "SR2",
  "page": "https://commons.wikimedia.org/wiki/File:Lascar_The_Sacred_Rock_shaped_like_Putukusi_and_Huayna_Picchu_(4548749750).jpg",
  "image": "https://upload.wikimedia.org/wikipedia/commons/d/d5/Lascar_The_Sacred_Rock_shaped_like_Putukusi_and_Huayna_Picchu_%284548749750%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original",
  "author": "Jorge Láscar from Australia",
  "licence": "CC BY 2.0",
  "licenceUrl": "https://creativecommons.org/licenses/by/2.0",
  "date": "2009-01-06",
  "camera": {
   "lat": -13.16197,
   "lon": -72.54588,
   "estimated": true,
   "basis": "as SR1; two long gabled buildings (thatch is modern) frame the view, rock between them"
  },
  "bearing": 350,
  "bearingEstimated": true,
  "target": "Sacred Rock between two long buildings",
  "sector": "Sacred Rock and northern plaza",
  "shows": [
   "The rock stands on the same level floor as the two long buildings' thresholds (no steps between them and the rock)",
   "The east and west buildings are open-fronted to the rock's floor on their near sides",
   "The plinth at the rock's foot is a single low ashlar band"
  ]
 },
 {
  "id": "SR3",
  "page": "https://commons.wikimedia.org/wiki/File:Domo_de_la_Gardistoj_(Ma%C4%89upik%C4%89uo)_02.jpg",
  "image": "https://upload.wikimedia.org/wikipedia/commons/0/03/Domo_de_la_Gardistoj_%28Ma%C4%89upik%C4%89uo%29_02.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original",
  "author": "RG72",
  "licence": "CC BY-SA 4.0",
  "licenceUrl": "https://creativecommons.org/licenses/by-sa/4.0",
  "date": "2014-08-06",
  "camera": {
   "lat": -13.16206,
   "lon": -72.54611,
   "estimated": true,
   "basis": "Funerary Rock group lies at the north-west of the Main Plaza; position from the view (Huayna Picchu behind, thatched shed on a terrace) only"
  },
  "bearing": 30,
  "bearingEstimated": true,
  "target": "Thatched open-fronted shed on a terrace above the plaza, Huayna Picchu behind",
  "sector": "Sacred Rock and northern plaza",
  "shows": [
   "The shed stands on a narrow terrace with a stone retaining wall on its plaza side about 1.5-2 m high",
   "A long low wall with a step runs along the terrace edge at left",
   "The shed is open on its long side facing the terrace floor (modern thatch; the wall form is old)"
  ]
 },
 {
  "id": "MP1",
  "page": "https://commons.wikimedia.org/wiki/File:128_Plaza_Machu_Picchu_Peru_2391_(14977019979).jpg",
  "image": "https://upload.wikimedia.org/wikipedia/commons/b/bd/128_Plaza_Machu_Picchu_Peru_2391_%2814977019979%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original",
  "author": "bobistraveling",
  "licence": "CC BY 2.0",
  "licenceUrl": "https://creativecommons.org/licenses/by/2.0",
  "date": "2014-08-22",
  "camera": {
   "lat": -13.16283,
   "lon": -72.54593,
   "estimated": true,
   "basis": "foot of the Intihuatana hill at the plaza's south-west corner; Huayna Picchu (about north) centred, row of gabled buildings at right"
  },
  "bearing": 15,
  "bearingEstimated": true,
  "target": "Main Plaza lawn and the stepped platforms on its north-east side, Huayna Picchu beyond",
  "sector": "Main Plaza",
  "shows": [
   "Three or four long low retaining walls step up from the lawn towards a row of gabled buildings (at least six gable peaks), so the plaza's eastern edge is a stack of platforms, not one wall",
   "The lawn itself is one level plane; the platform walls end in return walls at the plaza's south end where an outcrop and a path bend",
   "A granite boulder lies on the lawn near the foot of the outcrop"
  ]
 },
 {
  "id": "MP2",
  "page": "https://commons.wikimedia.org/wiki/File:149_View_from_Intiwatana_Machu_Picchu_Peru_2412_(14977296607).jpg",
  "image": "https://upload.wikimedia.org/wikipedia/commons/8/87/149_View_from_Intiwatana_Machu_Picchu_Peru_2412_%2814977296607%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original",
  "author": "bobistraveling",
  "licence": "CC BY 2.0",
  "licenceUrl": "https://creativecommons.org/licenses/by/2.0",
  "date": "2014-08-22",
  "camera": {
   "lat": -13.16283,
   "lon": -72.54593,
   "estimated": true,
   "basis": "same position as MP1 (same photographer and series, 2014-08-22)"
  },
  "bearing": 30,
  "bearingEstimated": true,
  "target": "Plaza platforms with the long building row, farther north",
  "sector": "Main Plaza",
  "shows": [
   "The platforms are in at least three tiers, each wall a few courses high (roughly 1-1.5 m by comparison with the buildings)",
   "The gabled building row stands on the top tier; the tiers are not equal in length and their ends step back",
   "Small rectangular wall remnants stand in the lawn at the lower left"
  ]
 },
 {
  "id": "MP3",
  "page": "https://commons.wikimedia.org/wiki/File:144_View_from_Intiwatana_Machu_Picchu_Peru_2407_(15163462392).jpg",
  "image": "https://upload.wikimedia.org/wikipedia/commons/5/54/144_View_from_Intiwatana_Machu_Picchu_Peru_2407_%2815163462392%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original",
  "author": "bobistraveling",
  "licence": "CC BY 2.0",
  "licenceUrl": "https://creativecommons.org/licenses/by/2.0",
  "date": "2014-08-22",
  "camera": {
   "lat": -13.16299,
   "lon": -72.54563,
   "estimated": true,
   "basis": "top of the Intihuatana stair (white paved platform at lower left); looking down on the plaza"
  },
  "bearing": 0,
  "bearingEstimated": true,
  "target": "Main Plaza and its stepped north-east edge from above, Huayna Picchu ahead",
  "sector": "Main Plaza",
  "shows": [
   "The hill's own terraces fall to the lawn in front (three tiers with a flight of stairs at the right)",
   "The plaza's platform walls run across the view with the gabled row above them",
   "A lane of packed earth leads along the foot of the hill at the plaza's west side"
  ]
 },
 {
  "id": "GH4",
  "page": "https://commons.wikimedia.org/wiki/File:Machu_Picchu_Peru_99.jpg",
  "image": "https://upload.wikimedia.org/wikipedia/commons/4/47/Machu_Picchu_Peru_99.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original",
  "author": "Arabsalam",
  "licence": "CC BY-SA 4.0",
  "licenceUrl": "https://creativecommons.org/licenses/by-sa/4.0",
  "date": "2018-01-13",
  "camera": {
   "lat": -13.16555,
   "lon": -72.544558,
   "estimated": false,
   "basis": "Arabsalam file geotag -13.16555,-72.544558 (close to the Guardhouse anchor, on the terraces above it); Huayna Picchu top centre, plaza at right"
  },
  "bearing": 345,
  "bearingEstimated": true,
  "target": "The classic Guardhouse-terrace view over the urban sector to Huayna Picchu",
  "sector": "Guardhouse and the upper terraces",
  "shows": [
   "Shows the Main Plaza as a long lawn on the right (west) side of the urban core, with the hill and its terraces at its south end",
   "Shows the stepped terrace field falling from the camera at left",
   "The built core lies between the terraces and the plaza"
  ]
 },
 {
  "id": "MP4",
  "page": "https://commons.wikimedia.org/wiki/File:Machu_Picchu,_la_place_principale.jpg",
  "image": "https://upload.wikimedia.org/wikipedia/commons/7/79/Machu_Picchu%2C_la_place_principale.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original",
  "author": "PIERRE ANDRE LECLERCQ",
  "licence": "CC BY-SA 4.0",
  "licenceUrl": "https://creativecommons.org/licenses/by-sa/4.0",
  "date": "2011-11-16",
  "camera": {
   "lat": -13.1627,
   "lon": -72.54588,
   "estimated": true,
   "basis": "Intihuatana hill's north-west flank; thatched houses of the Funerary Rock group lie on the plaza's north-west terrace"
  },
  "bearing": 330,
  "bearingEstimated": true,
  "target": "North-west part of the plaza and the Funerary Rock houses",
  "sector": "Main Plaza",
  "shows": [
   "The plaza's north-west side is also terraced: a long retaining wall with a path bending along it drops to the thatched houses",
   "Huayna Picchu and the smaller peak stand directly behind the houses",
   "Several terrace tiers drop from the hill foot to the lawn"
  ]
 },
 {
  "id": "MP5",
  "page": "https://commons.wikimedia.org/wiki/File:Machu_Picchu_main_square_2.jpg",
  "image": "https://upload.wikimedia.org/wikipedia/commons/6/6e/Machu_Picchu_main_square_2.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original",
  "author": "CEllen",
  "licence": "CC BY-SA 4.0",
  "licenceUrl": "https://creativecommons.org/licenses/by-sa/4.0",
  "date": "2011-07-19",
  "camera": {
   "lat": -13.16265,
   "lon": -72.54593,
   "estimated": true,
   "basis": "panorama from the plaza lawn near the foot of the hill; photographer CEllen; position from view only"
  },
  "bearing": 170,
  "bearingEstimated": true,
  "target": "Intihuatana hill's north face with its terraces, from the plaza edge",
  "sector": "Main Plaza",
  "shows": [
   "The hill's north face is a stepped pyramid of 4-5 terrace tiers topped by an enclosure",
   "A lane (at left, between the long wall and the lawn) runs along the foot",
   "A stair climbs the face at the right"
  ]
 },
 {
  "id": "IH1",
  "page": "https://commons.wikimedia.org/wiki/File:Machu_Picchu,_la_maison_du_Gardien.jpg",
  "image": "https://upload.wikimedia.org/wikipedia/commons/9/96/Machu_Picchu%2C_la_maison_du_Gardien.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original",
  "author": "PIERRE ANDRE LECLERCQ",
  "licence": "CC BY-SA 4.0",
  "licenceUrl": "https://creativecommons.org/licenses/by-sa/4.0",
  "date": "2011-11-16",
  "camera": {
   "lat": -13.16261,
   "lon": -72.54584,
   "estimated": true,
   "basis": "plaza lawn north of the hill, looking south at the hill's terraced face with a llama in the foreground (Leclercq, 2011-11-16)"
  },
  "bearing": 175,
  "bearingEstimated": true,
  "target": "North face of the Intihuatana hill with its stair and the windowed enclosure wall on top",
  "sector": "Intihuatana hill and its stair",
  "shows": [
   "About three terrace tiers (lowest wall longest) stand between the lawn and the stair's foot; the tiers get shorter upward",
   "A single diagonal stair rises from the lower right across the face, through an outcrop, to the enclosure at the top",
   "The enclosure wall at top right has a row of small trapezoidal windows and a tall gable",
   "The stair runs against a high plain wall at its right edge"
  ]
 },
 {
  "id": "IH2",
  "page": "https://commons.wikimedia.org/wiki/File:Machu_Picchu,_Peru-21Sept2013_(19).jpg",
  "image": "https://upload.wikimedia.org/wikipedia/commons/c/cb/Machu_Picchu%2C_Peru-21Sept2013_%2819%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original",
  "author": "pululante",
  "licence": "CC BY 2.0",
  "licenceUrl": "https://creativecommons.org/licenses/by/2.0",
  "date": "2013-09-21",
  "camera": {
   "lat": -13.16274,
   "lon": -72.54579,
   "estimated": true,
   "basis": "closer to the hill than IH1, same side (pululante, 2013-09-21); position from view"
  },
  "bearing": 175,
  "bearingEstimated": true,
  "target": "Hill's terraces and the stair beside the granite outcrop",
  "sector": "Intihuatana hill and its stair",
  "shows": [
   "Three terrace walls, each four to six courses, step back one behind the other with grass treads about 2 m deep",
   "The stair is cut or built hard against a living-rock outcrop and ends under the enclosure's gabled wall",
   "A tree grows through the wall of the second tier"
  ]
 },
 {
  "id": "IH3",
  "page": "https://commons.wikimedia.org/wiki/File:Peru_-_Machu_Picchu_014_-_hill_of_the_Intihuatana_(7367098852).jpg",
  "image": "https://upload.wikimedia.org/wikipedia/commons/d/d8/Peru_-_Machu_Picchu_014_-_hill_of_the_Intihuatana_%287367098852%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original",
  "author": "McKay Savage from London, UK",
  "licence": "CC BY 2.0",
  "licenceUrl": "https://creativecommons.org/licenses/by/2.0",
  "date": "2012-05-28",
  "camera": {
   "lat": -13.16279,
   "lon": -72.54607,
   "estimated": true,
   "basis": "north-west of the hill foot (McKay Savage, 2012-05-28); position from view"
  },
  "bearing": 120,
  "bearingEstimated": true,
  "target": "Hill's terraced west/north flank, enclosure with windows at upper left, stair at right",
  "sector": "Intihuatana hill and its stair",
  "shows": [
   "Two long terrace walls of regular courses run across the foot of the hill, the lower one the taller",
   "Above them the slope is rock and rubble, not terraced, up to the summit platform",
   "A stair descends the right edge of the slope; the windowed enclosure (left) stands on the crest"
  ]
 },
 {
  "id": "IH4",
  "page": "https://commons.wikimedia.org/wiki/File:Temple_of_Three_Windows_%26_Intihuatana.jpg",
  "image": "https://upload.wikimedia.org/wikipedia/commons/7/79/Temple_of_Three_Windows_%26_Intihuatana.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original",
  "author": "Steve FUNG",
  "licence": "CC BY-SA 4.0",
  "licenceUrl": "https://creativecommons.org/licenses/by-sa/4.0",
  "date": "2025-06-21",
  "camera": {
   "lat": -13.16265,
   "lon": -72.54607,
   "estimated": true,
   "basis": "low angle at the hill's foot (Steve FUNG, 2025-06-21; his geotag -13.16342,-72.54476 is 100 m east and ignored)"
  },
  "bearing": 145,
  "bearingEstimated": true,
  "target": "Terraced flank, enclosure with windows at upper left, rubble and rock above",
  "sector": "Intihuatana hill and its stair",
  "shows": [
   "Three terrace walls of fieldstone masonry (6-8 courses) step up the lower flank, the top wall beginning under a rock outcrop",
   "Above the third wall there is no further wall: the slope is rubble and bare rock to the crest",
   "A flight of steps is visible at the right"
  ]
 },
 {
  "id": "PT1",
  "page": "https://commons.wikimedia.org/wiki/File:Lascar_The_Principal_Temple_(4548107947).jpg",
  "image": "https://upload.wikimedia.org/wikipedia/commons/4/4e/Lascar_The_Principal_Temple_%284548107947%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original",
  "author": "Jorge Láscar from Australia",
  "licence": "CC BY 2.0",
  "licenceUrl": "https://creativecommons.org/licenses/by/2.0",
  "date": "2009-01-06",
  "camera": {
   "lat": -13.16376,
   "lon": -72.54533,
   "estimated": true,
   "basis": "open front of the Principal Temple, looking north into it (Lascar, 2010; geotag is a placeholder); position from the view"
  },
  "bearing": 350,
  "bearingEstimated": true,
  "target": "Back wall of the Principal Temple with the Intihuatana hill rising behind",
  "sector": "Sacred Plaza: Principal Temple, Three Windows",
  "shows": [
   "The temple is three-walled: the back wall has a row of trapezoidal niches over ashlar courses and a stone bench; the side walls are of large blocks",
   "The Intihuatana hill's summit rocks (people on top) stand directly behind the back wall, so the hill rises immediately at the wall's foot",
   "The left side wall is one tall ashlar face with a flat top; the right wall is made of fewer, larger blocks"
  ]
 },
 {
  "id": "PT2",
  "page": "https://commons.wikimedia.org/wiki/File:Peru_-_Machu_Picchu_023_-_broken_wall_in_the_sacred_square_(7367110798).jpg",
  "image": "https://upload.wikimedia.org/wikipedia/commons/6/61/Peru_-_Machu_Picchu_023_-_broken_wall_in_the_sacred_square_%287367110798%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original",
  "author": "McKay Savage from London, UK",
  "licence": "CC BY 2.0",
  "licenceUrl": "https://creativecommons.org/licenses/by/2.0",
  "date": "2012-05-28",
  "camera": {
   "lat": -13.16378,
   "lon": -72.54533,
   "estimated": true,
   "basis": "as PT1, sharper, wider (Apollo/Arabsalam series; position from the view)"
  },
  "bearing": 350,
  "bearingEstimated": true,
  "target": "Principal Temple back wall and the stone bench",
  "sector": "Sacred Plaza: Principal Temple, Three Windows",
  "shows": [
   "Niche row above several ashlar courses; the bench is a single long block",
   "The temple's floor is bare compacted earth and level",
   "The hill's rock mass shows above the wall"
  ]
 },
 {
  "id": "TW1",
  "page": "https://commons.wikimedia.org/wiki/File:Peru_-_Machu_Picchu_081_-_Temple_of_the_Three_Windows_(7367154016).jpg",
  "image": "https://upload.wikimedia.org/wikipedia/commons/8/87/Peru_-_Machu_Picchu_081_-_Temple_of_the_Three_Windows_%287367154016%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original",
  "author": "McKay Savage from London, UK",
  "licence": "CC BY 2.0",
  "licenceUrl": "https://creativecommons.org/licenses/by/2.0",
  "date": "2012-05-28",
  "camera": {
   "lat": -13.16356,
   "lon": -72.54542,
   "estimated": true,
   "basis": "inside the Three Windows room; camera looking east (McKay Savage, 2012-10-02)"
  },
  "bearing": 95,
  "bearingEstimated": true,
  "target": "Three-window wall from inside, mountains beyond",
  "sector": "Sacred Plaza: Principal Temple, Three Windows",
  "shows": [
   "Three trapezoidal windows in a wall of huge irregular ashlar blocks with jamb stones at the ends",
   "A freestanding upright stone and a stepped altar block stand before the wall",
   "The wall's top is one level course below which blocks are polygonal"
  ]
 },
 {
  "id": "TW2",
  "page": "https://commons.wikimedia.org/wiki/File:Machu_Picchu_Peru_16.jpg",
  "image": "https://upload.wikimedia.org/wikipedia/commons/f/f0/Machu_Picchu_Peru_16.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original",
  "author": "Arabsalam",
  "licence": "CC BY-SA 4.0",
  "licenceUrl": "https://creativecommons.org/licenses/by-sa/4.0",
  "date": "2018-01-13",
  "camera": {
   "lat": -13.16358,
   "lon": -72.54528,
   "estimated": true,
   "basis": "Sacred Plaza floor looking N-NW (Arabsalam, 2018-01-13; position from view)"
  },
  "bearing": 330,
  "bearingEstimated": true,
  "target": "Three Windows wall (right) with the neighbouring wall and doorway at left, Huayna Picchu beyond",
  "sector": "Sacred Plaza: Principal Temple, Three Windows",
  "shows": [
   "The Three Windows wall stands against the plaza edge with the valley directly behind",
   "A gabled coursed wall at left has a niche gap and a trapezoidal doorway",
   "The floor is bare earth"
  ]
 },
 {
  "id": "CT1",
  "page": "https://commons.wikimedia.org/wiki/File:Machu_Picchu_Condor_Temple.jpg",
  "image": "https://upload.wikimedia.org/wikipedia/commons/c/c8/Machu_Picchu_Condor_Temple.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original",
  "author": "Unukorno",
  "licence": "CC BY 3.0",
  "licenceUrl": "https://creativecommons.org/licenses/by/3.0",
  "date": "2013-09-26",
  "camera": {
   "lat": -13.16347,
   "lon": -72.54468,
   "estimated": true,
   "basis": "inside the Condor Temple courtyard (Unukorno, 2013-09-26); only position basis: Condor geotags of three photographers around (84..114, 9..38)"
  },
  "bearing": 300,
  "bearingEstimated": true,
  "target": "Condor carving (floor stone), 'wing' rocks and the niche wall",
  "sector": "Temple of the Condor",
  "shows": [
   "The carved floor stone lies at the foot of two upright granite wing rocks forming a V",
   "A coursed wall with trapezoidal niches closes the gap between the wings",
   "A rope fence marks the carving; the floor is earth"
  ]
 },
 {
  "id": "CT2",
  "page": "https://commons.wikimedia.org/wiki/File:Machu_Picchu,_Peru_-_Laslovarga_(220).jpg",
  "image": "https://upload.wikimedia.org/wikipedia/commons/8/87/Machu_Picchu%2C_Peru_-_Laslovarga_%28220%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original",
  "author": "Laslovarga",
  "licence": "CC BY-SA 4.0",
  "licenceUrl": "https://creativecommons.org/licenses/by-sa/4.0",
  "date": "2017-10-05",
  "camera": {
   "lat": -13.16347,
   "lon": -72.54468,
   "estimated": true,
   "basis": "Laslovarga (2017-10-05), same courtyard looking at the right wing and a stair"
  },
  "bearing": 300,
  "bearingEstimated": true,
  "target": "Right wing rock, steps and the cave under the left wing",
  "sector": "Temple of the Condor",
  "shows": [
   "A stair of several stone treads climbs along the right-hand wing rock to a doorway",
   "The stair's right side is a coursed retaining wall of fieldstone",
   "A dark chamber opens beneath the left wing rock"
  ]
 },
 {
  "id": "TS1",
  "page": "https://commons.wikimedia.org/wiki/File:Machu_Picchu,_Peru_-_Laslovarga_(63).jpg",
  "image": "https://upload.wikimedia.org/wikipedia/commons/0/05/Machu_Picchu%2C_Peru_-_Laslovarga_%2863%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original",
  "author": "Laslovarga",
  "licence": "CC BY-SA 4.0",
  "licenceUrl": "https://creativecommons.org/licenses/by-sa/4.0",
  "date": "2017-10-05",
  "camera": {
   "lat": -13.16387,
   "lon": -72.54528,
   "estimated": true,
   "basis": "on the terrace path below the Torreón, looking north-east (Laslovarga, 2017-10-05); position from view"
  },
  "bearing": 50,
  "bearingEstimated": true,
  "target": "Torreón above its long retaining wall",
  "sector": "Torreón and Royal Residence",
  "shows": [
   "A very long retaining wall of coursed fieldstone (roughly a dozen courses; height estimated 3-5 m) carries the Torreón terrace; a low wall and garden step in front",
   "The wall has a short stair at its far end rising to the terrace",
   "The Torreón's curved wall stands at the terrace's end, on top of the wall's line"
  ]
 },
 {
  "id": "TS2",
  "page": "https://commons.wikimedia.org/wiki/File:Machu_Picchu,_Peru_-_Laslovarga_(82).jpg",
  "image": "https://upload.wikimedia.org/wikipedia/commons/c/cd/Machu_Picchu%2C_Peru_-_Laslovarga_%2882%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original",
  "author": "Laslovarga",
  "licence": "CC BY-SA 4.0",
  "licenceUrl": "https://creativecommons.org/licenses/by-sa/4.0",
  "date": "2017-10-05",
  "camera": {
   "lat": -13.16349,
   "lon": -72.54538,
   "estimated": true,
   "basis": "at the foot of the Torreón stair on the sacred-plaza side (Laslovarga); position from the view"
  },
  "bearing": 270,
  "bearingEstimated": true,
  "target": "Eight-step stair to the doorway beside the Torreón",
  "sector": "Torreón and Royal Residence",
  "shows": [
   "A flight of about eight stone treads rises between the Torreón (right) and a tall ashlar wall with a trapezoidal doorway (left)",
   "The Torreón's curved wall rests directly on the bedrock slab, which slopes",
   "There is a handrail in modern times; the treads have no side walls on the Torreón side"
  ]
 },
 {
  "id": "TS3",
  "page": "https://commons.wikimedia.org/wiki/File:Machu_Picchu_Sun_Temple.jpg",
  "image": "https://upload.wikimedia.org/wikipedia/commons/8/8f/Machu_Picchu_Sun_Temple.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original",
  "author": "Unukorno",
  "licence": "CC BY 3.0",
  "licenceUrl": "https://creativecommons.org/licenses/by/3.0",
  "date": "2013-09-26",
  "camera": {
   "lat": -13.16333,
   "lon": -72.54542,
   "estimated": true,
   "basis": "oblique view from above the Torreón looking down onto its plan (Unukorno, 2013-09-26); position from view"
  },
  "bearing": 200,
  "bearingEstimated": true,
  "target": "Torreón's plan: curved tower wall, rectangular room, steps",
  "sector": "Torreón and Royal Residence",
  "shows": [
   "The tower is a horseshoe in plan: a curved wall closing one end of a rectangular room",
   "Rectangular room has an internal bench or platform along the straight wall",
   "An approach stair meets the room from one end"
  ]
 },
 {
  "id": "GH1",
  "page": "https://commons.wikimedia.org/wiki/File:Machu_Picchu_-_Guardhouse_(5055227499).jpg",
  "image": "https://upload.wikimedia.org/wikipedia/commons/8/8e/Machu_Picchu_-_Guardhouse_%285055227499%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original",
  "author": "Dominic Sherony",
  "licence": "CC BY-SA 2.0",
  "licenceUrl": "https://creativecommons.org/licenses/by-sa/2.0",
  "date": "2010-06-27",
  "camera": {
   "lat": -13.16514,
   "lon": -72.54487,
   "estimated": true,
   "basis": "below the west side of the Guardhouse (Dominic Sherony, 2010-06-27)"
  },
  "bearing": 60,
  "bearingEstimated": true,
  "target": "Guardhouse and the walls east and west of it",
  "sector": "Guardhouse and the upper terraces",
  "shows": [
   "The hut stands on top of a tall wall; a stepped wall runs down-slope to its right",
   "A stone stair (lower left) climbs along the foot of the grass bank",
   "The hut has a gabled upper window opening and a narrow ground-floor door"
  ]
 },
 {
  "id": "GH2",
  "page": "https://commons.wikimedia.org/wiki/File:Domo_de_la_Gardistoj_(Ma%C4%89upik%C4%89uo)_01.jpg",
  "image": "https://upload.wikimedia.org/wikipedia/commons/5/5d/Domo_de_la_Gardistoj_%28Ma%C4%89upik%C4%89uo%29_01.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original",
  "author": "RG72",
  "licence": "CC BY-SA 4.0",
  "licenceUrl": "https://creativecommons.org/licenses/by-sa/4.0",
  "date": "2014-08-06",
  "camera": {
   "lat": -13.165175,
   "lon": -72.544717,
   "estimated": false,
   "basis": "RG72 file geotag -13.165175,-72.544717 (very near the Guardhouse anchor; treated as a plausible position)"
  },
  "bearing": 50,
  "bearingEstimated": true,
  "target": "Guardhouse and the two-tier wall beneath it",
  "sector": "Guardhouse and the upper terraces",
  "shows": [
   "The Guardhouse stands at the head of a terrace stack: two tall tiers of wall below it, with a path along the top of the lower tier",
   "A tall plain wall at the left spans the slope",
   "Rock outcrop and a flight of steps at right"
  ]
 },
 {
  "id": "GH3",
  "page": "https://commons.wikimedia.org/wiki/File:07_Guard_House_Machu_Picchu_Peru_2526_(15164033702).jpg",
  "image": "https://upload.wikimedia.org/wikipedia/commons/7/74/07_Guard_House_Machu_Picchu_Peru_2526_%2815164033702%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original",
  "author": "bobistraveling",
  "licence": "CC BY 2.0",
  "licenceUrl": "https://creativecommons.org/licenses/by/2.0",
  "date": "2014-08-23",
  "camera": {
   "lat": -13.16527,
   "lon": -72.54484,
   "estimated": true,
   "basis": "bobistraveling series 2014-08-23; his geotag -13.16405,-72.54552 ignored; position from view"
  },
  "bearing": 70,
  "bearingEstimated": true,
  "target": "Guardhouse from the south-west",
  "sector": "Guardhouse and the upper terraces",
  "shows": [
   "Hut on a stepped base; a long ashlar-faced wall at lower left",
   "A narrow stone stair runs up the bank at right to the hut",
   "The hut's south wall has a ground-floor door and an upper window"
  ]
 },
 {
  "id": "UT1",
  "page": "https://commons.wikimedia.org/wiki/File:062_Terraces_Machu_Picchu_Peru_2320_(14976612969).jpg",
  "image": "https://upload.wikimedia.org/wikipedia/commons/d/db/062_Terraces_Machu_Picchu_Peru_2320_%2814976612969%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original",
  "author": "bobistraveling",
  "licence": "CC BY 2.0",
  "licenceUrl": "https://creativecommons.org/licenses/by/2.0",
  "date": "2014-08-22",
  "camera": {
   "lat": -13.16509,
   "lon": -72.54496,
   "estimated": true,
   "basis": "below the Guardhouse, at the end of the terrace wall at the right of the frame (bobistraveling 062)"
  },
  "bearing": 330,
  "bearingEstimated": true,
  "target": "Diagonal steps across the long terrace face, Guardhouse on the skyline",
  "sector": "Eastern/upper agricultural terraces",
  "shows": [
   "The terrace faces carry diagonal lines of projecting through-stones forming stairs (several parallel lines)",
   "The big wall at right is dressed ashlar and bounds the terrace field",
   "Terrace tiers are close to equal height, each of about 8-10 courses"
  ]
 },
 {
  "id": "UT2",
  "page": "https://commons.wikimedia.org/wiki/File:051_Terraces_Machu_Picchu_Peru_2309_(14976522589).jpg",
  "image": "https://upload.wikimedia.org/wikipedia/commons/a/a6/051_Terraces_Machu_Picchu_Peru_2309_%2814976522589%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original",
  "author": "bobistraveling",
  "licence": "CC BY 2.0",
  "licenceUrl": "https://creativecommons.org/licenses/by/2.0",
  "date": "2014-08-22",
  "camera": {
   "lat": -13.165,
   "lon": -72.54501,
   "estimated": true,
   "basis": "close to one terrace face (bobistraveling 051)"
  },
  "bearing": 340,
  "bearingEstimated": true,
  "target": "Terrace wall with projecting stair-stones",
  "sector": "Eastern/upper agricultural terraces",
  "shows": [
   "A diagonal row of five or six projecting wedge-shaped stones forms a stair across the face",
   "The wall is built in polygonal fieldstone",
   "The top of the wall is in line with the slope above"
  ]
 },
 {
  "id": "UT3",
  "page": "https://commons.wikimedia.org/wiki/File:Lascar_One_of_the_two_main_zones_that_comprise_Machu_Picchu_-_The_Agricultural_sector_(4548718102).jpg",
  "image": "https://upload.wikimedia.org/wikipedia/commons/c/c5/Lascar_One_of_the_two_main_zones_that_comprise_Machu_Picchu_-_The_Agricultural_sector_%284548718102%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original",
  "author": "Jorge Láscar from Australia",
  "licence": "CC BY 2.0",
  "licenceUrl": "https://creativecommons.org/licenses/by/2.0",
  "date": "2009-01-06",
  "camera": {
   "lat": -13.16482,
   "lon": -72.54519,
   "estimated": true,
   "basis": "on the path beside the high ashlar wall of the urban sector, looking along the terrace field to the Guardhouse (Lascar)"
  },
  "bearing": 160,
  "bearingEstimated": true,
  "target": "Upper terraces from the north end, Guardhouse at upper left",
  "sector": "Eastern/upper agricultural terraces",
  "shows": [
   "The terrace walls are of equal height and spaced evenly, at least twenty tiers visible",
   "The nearest tier ends against the high ashlar wall of the urban sector",
   "Terraces are continuous, with no return walls visible at their north ends"
  ]
 },
 {
  "id": "UT4",
  "page": "https://commons.wikimedia.org/wiki/File:Machu_Picchu,_Peru_(36130131993).jpg",
  "image": "https://upload.wikimedia.org/wikipedia/commons/a/ad/Machu_Picchu%2C_Peru_%2836130131993%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original",
  "author": "Sasha India",
  "licence": "CC BY 2.0",
  "licenceUrl": "https://creativecommons.org/licenses/by/2.0",
  "date": "24 June 2017",
  "camera": {
   "lat": -13.16469,
   "lon": -72.54528,
   "estimated": true,
   "basis": "from the lower urban sector near the main gate path (Sasha India 2017-06-24)"
  },
  "bearing": 160,
  "bearingEstimated": true,
  "target": "The agricultural terraces above the Main Gate, Guardhouse at top left",
  "sector": "Eastern/upper agricultural terraces",
  "shows": [
   "Two zones of terraces: a lower narrower set and the great upper field",
   "A large retaining wall at lower right closes the field",
   "The Guardhouse is at the top, at the far end of the terrace stair"
  ]
 },
 {
  "id": "UT5",
  "page": "https://commons.wikimedia.org/wiki/File:Ma%C4%89upik%C4%89uo_2014-08-06_103.jpg",
  "image": "https://upload.wikimedia.org/wikipedia/commons/5/5f/Ma%C4%89upik%C4%89uo_2014-08-06_103.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original",
  "author": "RG72",
  "licence": "CC BY-SA 4.0",
  "licenceUrl": "https://creativecommons.org/licenses/by-sa/4.0",
  "date": "2014-08-06",
  "camera": {
   "lat": -13.16423,
   "lon": -72.54487,
   "estimated": true,
   "basis": "from the south-east edge of the terraced slope (RG72 2014-08-06)"
  },
  "bearing": 190,
  "bearingEstimated": true,
  "target": "A collapsed part of the terrace field and the Guardhouse at the top",
  "sector": "Eastern/upper agricultural terraces",
  "shows": [
   "A band of terraces has slumped (bare brown scree slope) beside the preserved ones",
   "The failed band is bounded on the left by intact terraces and on the right by a high wall",
   "Shows how far the terrace field ran up to the Guardhouse"
  ]
 },
 {
  "id": "ET1",
  "page": "https://commons.wikimedia.org/wiki/File:026_Terraces_Machu_Picchu_Peru_2283_(14976452028).jpg",
  "image": "https://upload.wikimedia.org/wikipedia/commons/7/72/026_Terraces_Machu_Picchu_Peru_2283_%2814976452028%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original",
  "author": "bobistraveling",
  "licence": "CC BY 2.0",
  "licenceUrl": "https://creativecommons.org/licenses/by/2.0",
  "date": "2014-08-22",
  "camera": {
   "lat": -13.16369,
   "lon": -72.54445,
   "estimated": true,
   "basis": "north end of the eastern terraces; Urubamba gorge at the right; the Torreón group at left (bobistraveling 026, 2014-08-22); position from the view only"
  },
  "bearing": 180,
  "bearingEstimated": true,
  "target": "The boulder terraces on the east flank",
  "sector": "Eastern terraces",
  "shows": [
   "Terrace walls follow the large granite boulders rather than a regular line",
   "Terrace tiers are short and irregular, some ending against a boulder",
   "Several walls end against the cliff rather than in return walls"
  ]
 },
 {
  "id": "ET2",
  "page": "https://commons.wikimedia.org/wiki/File:06_Terraces_Machu_Picchu_Peru_2525_(14977839028).jpg",
  "image": "https://upload.wikimedia.org/wikipedia/commons/7/7c/06_Terraces_Machu_Picchu_Peru_2525_%2814977839028%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original",
  "author": "bobistraveling",
  "licence": "CC BY 2.0",
  "licenceUrl": "https://creativecommons.org/licenses/by/2.0",
  "date": "2014-08-23",
  "camera": {
   "lat": -13.16387,
   "lon": -72.54441,
   "estimated": true,
   "basis": "as ET1 (bobistraveling 2014-08-23)"
  },
  "bearing": 180,
  "bearingEstimated": true,
  "target": "Eastern terraces below the houses",
  "sector": "Eastern terraces",
  "shows": [
   "Same: terrace field of boulders and irregular treads",
   "Houses stand on top of the terrace stack at the upper left",
   "The gorge slope drops steeply on the right"
  ]
 },
 {
  "id": "MG1",
  "page": "https://commons.wikimedia.org/wiki/File:Main_gate_(Machu_Picchu)_01.jpg",
  "image": "https://upload.wikimedia.org/wikipedia/commons/8/83/Main_gate_%28Machu_Picchu%29_01.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original",
  "author": "Codas",
  "licence": "CC BY-SA 4.0",
  "licenceUrl": "https://creativecommons.org/licenses/by-sa/4.0",
  "date": "2025-05-17",
  "camera": {
   "lat": -13.164839,
   "lon": -72.545089,
   "estimated": false,
   "basis": "Codas file geotag -13.164839,-72.545089 (files 01 and 03 of 2025-05-17 carry nearly the same point; it lies about 55 m from the Guardhouse anchor on the gate side, so plausible, not surveyed)"
  },
  "bearing": 10,
  "bearingEstimated": true,
  "target": "Main Gate from outside",
  "sector": "Southern group and main gate",
  "shows": [
   "The gate is a lintelled doorway through a wall of coursed fieldstone with a very large lintel block",
   "A stone-paved path climbs to it from the south",
   "The gate stands in a wall of fieldstone about 2.5-3 m high (visitors for scale)"
  ]
 },
 {
  "id": "MG2",
  "page": "https://commons.wikimedia.org/wiki/File:Main_gate_(Machu_Picchu)_03.jpg",
  "image": "https://upload.wikimedia.org/wikipedia/commons/e/e2/Main_gate_%28Machu_Picchu%29_03.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original",
  "author": "Codas",
  "licence": "CC BY-SA 4.0",
  "licenceUrl": "https://creativecommons.org/licenses/by-sa/4.0",
  "date": "2025-05-17",
  "camera": {
   "lat": -13.164722,
   "lon": -72.545061,
   "estimated": false,
   "basis": "Codas (geotag -13.164722,-72.545061)"
  },
  "bearing": 10,
  "bearingEstimated": true,
  "target": "Main Gate from inside with steps",
  "sector": "Southern group and main gate",
  "shows": [
   "The doorway has a stone threshold slab and a stepped passage beyond it",
   "Walls on both sides are coursed fieldstone",
   "A small boulder is built into the wall at right"
  ]
 },
 {
  "id": "MG3",
  "page": "https://commons.wikimedia.org/wiki/File:Peru_-_Machu_Picchu_068_-_city_gate_(7183500885).jpg",
  "image": "https://upload.wikimedia.org/wikipedia/commons/8/82/Peru_-_Machu_Picchu_068_-_city_gate_%287183500885%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original",
  "author": "McKay Savage from London, UK",
  "licence": "CC BY 2.0",
  "licenceUrl": "https://creativecommons.org/licenses/by/2.0",
  "date": "2012-05-28",
  "camera": {
   "lat": -13.16473,
   "lon": -72.54519,
   "estimated": true,
   "basis": "McKay Savage (his geotag is not trusted); position from view"
  },
  "bearing": 130,
  "bearingEstimated": true,
  "target": "Paved passage beyond a lintelled doorway",
  "sector": "Southern group and main gate",
  "shows": [
   "A lintelled doorway opens on a paved passage stepping down, flanked by walls on both sides",
   "The passage floor is flagged with large flat stones",
   "Whether this is the Main Gate or another doorway is uncertain"
  ]
 },
 {
  "id": "MR1",
  "page": "https://commons.wikimedia.org/wiki/File:Peru_-_Machu_Picchu_116_-_mortar_district_circles_(7367172786).jpg",
  "image": "https://upload.wikimedia.org/wikipedia/commons/2/22/Peru_-_Machu_Picchu_116_-_mortar_district_circles_%287367172786%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original",
  "author": "McKay Savage from London, UK",
  "licence": "CC BY 2.0",
  "licenceUrl": "https://creativecommons.org/licenses/by/2.0",
  "date": "2012-05-28",
  "camera": {
   "lat": -13.16326,
   "lon": -72.54482,
   "estimated": true,
   "basis": "Mortars OSM anchor (-13.16326,-72.54468); close-up of basins"
  },
  "bearing": 0,
  "bearingEstimated": true,
  "target": "Hewn circular basins (the mortars)",
  "sector": "Eastern group: Mortars, Three Doorways",
  "shows": [
   "Two circular basins are hollowed in a flat rock with raised rims",
   "One basin is sunk deeper than the other",
   "The surface around them is a smoothed rock floor"
  ]
 },
 {
  "id": "OV1",
  "page": "https://commons.wikimedia.org/wiki/File:Machu_Picchu_overview_Stevage.jpg",
  "image": "https://upload.wikimedia.org/wikipedia/commons/9/9f/Machu_Picchu_overview_Stevage.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original",
  "author": "Steve Bennett",
  "licence": "CC BY-SA 3.0",
  "licenceUrl": "https://creativecommons.org/licenses/by-sa/3.0",
  "date": "2009-01-11",
  "camera": {
   "lat": -13.15691,
   "lon": -72.54605,
   "estimated": false,
   "basis": "from Huayna Picchu looking south-south-east (Steve Bennett; geotag -13.15691,-72.54605 is real)"
  },
  "bearing": 160,
  "bearingEstimated": true,
  "target": "Whole site from the north",
  "sector": "Overview",
  "shows": [
   "Shows the urban sector and the two agricultural zones as one plan",
   "The plaza is a long open lawn, running along the urban sector's north",
   "Terraces on the upper flank occupy the right half of the image"
  ]
 }
]
```

## Open questions

Merged into the ledger as MP125–MP134 (research/OPEN-QUESTIONS.md):

- MP125 The dry moat and its two stairs: no photograph found.
- MP126 Whether the upper terraces end in return walls, and which gaps are modern slumps (UT3, UT4, UT5).
- MP127 How many platform tiers the Main Plaza's east side has and which are restored (MP1–MP3).
- MP128 What stands above the Intihuatana hill's third terrace wall (IH3, IH4).
- MP129 Spacing, number and extent of the diagonal through-stone stair lines on terrace faces (UT1, UT2).
- MP130 Whether the Principal Temple's back wall stands against the hill or has a gap (PT1, PT2).
- MP131 Camera positions: a pose-fit for the 37 photographs.
- MP132 Where the eastern-terrace photographs were taken, and how boulder-following walls should be built (ET1, ET2).
- MP133 Mapillary and other street-level coverage inside the site.
- MP134 Photographs of the Royal Residence group, the Three Doorways, and the southern houses.

Proposed parameters: none (no numeric values were measured).
