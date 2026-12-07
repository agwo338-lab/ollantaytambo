# Anchor date and sun position (2026-12-07)

## Decision

June solstice 1536, 09:00 local apparent solar time. Lighting baked for that
instant.

Why 1536: last year the site was unambiguously in Inca hands with its
construction state effectively final. Work on Temple Hill was abandoned
unfinished (see site-layout notes, §2), so the modern ruin largely preserves
the 1530s state. Earlier anchors (c. 1520) would require inventing a finished
temple; later ones bring colonial modification. Battle of Ollantaytambo
(Jan 1537) was considered and rejected for now: rainy season, flood extent and
troop positions are speculative.

Why 09:00: sun at ~33° altitude, azimuth ~50° (NE), strong relief on the
valley walls without the long dark valley floor of early morning. Changeable in
`src/shared/config.js` (`MOMENT.solarHours`) plus a rebake.

## Computation

`src/shared/sun.js`, Meeus ch. 25 low-precision solar coordinates (~0.01°),
equation of time Meeus 28.3. Julian Day from Julian-calendar date (no
Gregorian correction). Validated against the 2024 June solstice (published
20 June 20:51 UT; code agrees within minutes) and against the 1582 calendar
switch.

Results for lat −13.2581, lon −72.2633:

| Quantity | Value |
|---|---|
| Solstice instant | 11 June 1536 (Julian) ≈ 23:00 UT ≈ 18:10 local mean time |
| Same day, proleptic Gregorian | 21 June 1536 |
| Declination | +23.50° |
| Sun at 09:00 LAST | altitude 32.67°, azimuth 50.38° |
| Noon | altitude 53.24°, due north |
| Sunrise / sunset, sea-level horizon | 06:20 / 17:40 LAST, azimuth at rise ≈ 66° |
| Equation of time | −0.6 min (negligible) |

Real sunrise at the site is later because of the mountain horizon; not
computed yet (could be done from the DEM by marching the sun path).

Using apparent solar time sidesteps ΔT (≈ 3 min in 1536) entirely: the hour
angle is fixed by definition, and declination barely moves over minutes.

## Notes

- Contemporary Spanish documents use the Julian calendar; the Inca calendar
  tracked solstices by observation (sukanka pillars at Cusco — recollection,
  unsourced here).
- Inti Raymi, the Inca solar festival, was held at the June solstice in Cusco.
  In June 1536 Cusco was under siege by Manco Inca's forces (siege began
  ~6 May 1536; see site-layout notes, §2).

## Open questions

1. Local sunrise time over the actual eastern horizon on 11 June 1536.
2. Whether any Ollantaytambo structures have documented solstice alignments
   (often claimed for Temple Hill and Pinkuylluna; no source checked).
