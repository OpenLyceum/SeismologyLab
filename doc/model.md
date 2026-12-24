# Seismology Lab — Model

Educator-facing description of what this simulation models, where every number comes from, and what it does not claim. Architecture and the data pipeline's code are in [implementation-notes.md](implementation-notes.md).

## Overview

An earthquake sends out two body waves. The compressional **P** wave is faster than the shear **S** wave, so the gap between their arrivals at a station, **S–P**, grows with distance from the source. A single station therefore gives a *distance*, not a direction. One circle of that radius around each station, and three or more circles meeting at a point, give the **epicenter**.

Students do the whole method on real records. They pick the first P onset and the first S onset on each seismogram, the sim converts each S–P interval into a distance circle, and the student drags a marker to where the circles meet. **Check** reports how far the marker is from the USGS epicenter, without saying where that is. **Reveal** shows the USGS epicenter, the theoretical arrivals on every trace, and the least-squares best fit of the student's own circles.

- **Waves** — any of the bundled earthquakes replayed in compressed time, before any picking. The P and S fronts spread from the epicenter, each station's record fills in as the clock passes, and a chart plots each arrival time against distance. Playback holds for 1.2 s each time the P wave reaches a station (this can be turned off).
- **Regional** — six stations 40–250 km from a crustal earthquake. Distance comes from constant crustal wave speeds.
- **Global** — six Global Seismograph Network stations 25–95° (2,800–10,500 km) from a great earthquake. Distance comes from the IASP91 travel-time curves.

## Quantities and units

| Quantity | Symbol | Units | Range / value |
|---|---|---|---|
| P-, S-arrival pick | t_P, t_S | s after origin time | within the record |
| S–P interval | Δt | s | > 0.1 |
| Crustal P speed (regional) | v_P | km/s | 5.0–8.0, default 6.1 |
| Crustal S speed (regional) | v_S | km/s | 2.8–4.6, default 3.5 |
| Epicentral distance | d, Δ | km, ° | 1° = 111.195 km |
| Event depth (global) | h | km | catalog value |
| Feedback thresholds | — | km | regional 25 / 75, global 300 / 800 |

## Governing equations

**Regional.** With uniform wave speeds, `t_S − t_P = d/v_S − d/v_P`, so

```
d = Δt · v_P·v_S / (v_P − v_S)        ≈ 8.2 km per second of S–P at the defaults
```

The defaults are textbook crustal averages. The rule is valid only while the direct crustal waves (Pg, Sg) arrive first. Beyond about 200–250 km the head waves refracted along the Moho (Pn, Sn) overtake them; they travel at upper-mantle speeds, so S–P grows more slowly with distance and the crustal rule underestimates the distance. For that reason the bundled regional stations are limited to 250 km (see `scripts/data/events.json`).

**Global.** S–P is read off the IASP91 first-arrival P-family and S-family travel times. These were computed with TauP for distances 0–100° at depths 0, 33, 100, 300 and 600 km, and are interpolated bilinearly at the event's catalog depth. S–P increases monotonically with distance over 1–100°, so each S–P maps to one distance, found by bisection.

**Waves replay.** The clock runs in seconds after the origin time at 8× real time for regional events and 60× for global ones, times the Slow (¼), Normal or Fast (2×) setting. Both kinds of event use the IASP91 curves at the catalog depth for the fronts: each ring is drawn where the first P- or S-family arrival reaches the surface at that moment, found by bisection on the travel-time table. The P and S flags on each record are the station's TauP arrival times, so a ring meets a station when its flag appears. Interpolating the 1° table puts a front within about 7 km of a regional station, and 18 km for the 47 km deep Anchorage event. Past 100°, the edge of the table, a ring is no longer drawn. The rings mark where each wave *surfaces*: at teleseismic distances the wave got there through the mantle, not along the surface.

**Location.** The circles' best fit, `locateEpicenter`, minimizes Σ (great-circle distance to station − distance from S–P)² on the sphere. It uses Gauss–Newton with a numerical Jacobian, starting from a weighted station centroid and eight surrounding points, and keeps the solution with the smallest residual.

**Two crossings.** When three (rarely four) stations lie to one side of the epicenter or nearly in a line, a mirror point fits the circles almost as well, and the smaller residual can belong to the wrong one. With perfect picks, the worst choice of three stations puts the best fit about 200 km off for Mendocino 2024, and about 100 to 130 km off for Pawnee, Ferndale, Monte Cristo and Anchorage. The sim therefore reports a second solution when it is at least the "Excellent" distance from the first (25 km regional, 300 km global) and its rms residual is larger by less than 12 % (regional) or 3 % (global) of the mean station distance. The feedback then asks for another station, and Reveal gives both distances. With all six stations and accurate picks no event is ambiguous.

## Where the numbers come from

- **Origins** (time, latitude, longitude, depth, magnitude) come from USGS ComCat.
  - Regional: `ci38443183` Ridgecrest 2019 M6.4, `nc72282711` South Napa 2014 M6.0, `ak018fcnsk91` Anchorage 2018 M7.1, `ci15481673` La Habra 2014 M5.1, `us10006jxs` Pawnee 2016 M5.8, `pr2020007007` Puerto Rico 2020 M6.4, `nn00725272` Monte Cristo Range 2020 M6.5, `nc73821036` Ferndale 2022 M6.4, and `nc75095651` offshore Cape Mendocino 2024 M7.0.
  - Global: `official20110311054624120_30` Tōhoku 2011 M9.1, `us20002926` Gorkha 2015 M7.8, `official20100227063411530_30` Maule 2010 M8.8, `usb000h4jh` Sea of Okhotsk 2013 M8.3 (598 km deep), `us1000778i` Kaikōura 2016 M7.8, `us2000ahv0` Tehuantepec 2017 M8.2, `ak0219neiszm` Chignik 2021 M8.2, `us6000jllz` Kahramanmaraş 2023 M7.8, `us7000pn9s` Mandalay 2025 M7.7, and `us6000qw60` Kamchatka 2025 M8.8.
- **Waveforms** are raw miniSEED from FDSN `dataselect`: EarthScope for AK, GS, II, IU, N4, NN, OK and PR, NCEDC for BK and NC, and SCEDC for CI. Each record is processed in this order:
  1. divide by the station sensitivity (the station-service `Scale`), giving approximate ground velocity;
  2. demean, detrend and taper;
  3. apply a zero-phase 4th-order Butterworth bandpass: 0.5–8 Hz regional (0.3–5 Hz Anchorage), 0.02–1 Hz global;
  4. decimate to 20 samples/s regional and 2 samples/s global;
  5. normalize each station so the larger of its two components peaks at 1, then quantize to 16 bits.

  The display also rescales each trace so that its largest wave fills the row. At some regional stations P is then only 1 to 3 % of the row, so the height control draws the traces up to 16 times taller and clips the larger waves. On the default Ridgecrest event, picking P where it first becomes visible misses by about 27 km at ×1 and 10 km at ×16.
- **Stations** are chosen automatically. Candidates are rejected for gaps, clipping, a signal-to-noise ratio below 3 in a window around the theoretical S, or no clear motion at the theoretical P (a ratio below 3 regional, 2 global). The last test removes records whose channel or clock is faulty. The survivors are picked to spread around the epicenter in azimuth.
- **Theoretical arrivals** (shown after Reveal, and used by the tests) are IASP91 times from TauP 3.2.1 at the true distance and depth.
- **Coastlines** are Natural Earth land polygons: 1:110m for the world map and outside a regional event's data box, 1:50m inside it.
- **Freezing and refreshing.** All of the above is fetched once by `npm run build-data` (`scripts/build-data.ts`, inputs in `scripts/data/events.json`) and committed under `src/common/data/generated/`; the bundled data was last regenerated in full on 2026-11-25, and for Pawnee and Mandalay on 2026-12-23. The sim never contacts a server at runtime. To refresh or add an event, edit `events.json`, delete `.cache/data/` to force fresh downloads, and rerun the script (it needs network access and Java).

## Simplifications and assumptions

- **Uniform crust (regional).** One v_P and one v_S for the whole path. Real crust is layered, so distances near 200 km run a few percent long or short.
- **Depth ignored (regional).** The rule gives the distance from the *hypocenter*, but the circle is drawn on the surface. For the 47 km deep Anchorage event this puts the nearest station's circle about 16 km too large. That is a useful discussion point: deep events make near circles overshoot.
- **Catalog depth (global).** The global screen uses the USGS depth rather than solving for it.
- **Instrument response not removed.** Traces are scaled by a single sensitivity, not deconvolved. Because the picks depend only on timing, this does not affect the exercise, but amplitudes are not true ground motion.
- **Epicentral circles.** Circles are drawn on the sphere, but on an equirectangular map. On the global screen they therefore look stretched, and loops near the poles look large.
- **First arrivals only.** Later phases (PP, SS, surface waves) are visible in the records and can be mistaken for S. Learning to tell them apart is part of the task.

## References

- USGS ANSS Comprehensive Earthquake Catalog (ComCat), <https://earthquake.usgs.gov/fdsnws/event/1/> — origins.
- FDSN web services at EarthScope (formerly IRIS), NCEDC and SCEDC — station metadata and miniSEED waveforms; GSN networks II and IU.
- B. L. N. Kennett and E. R. Engdahl, “Traveltimes for global earthquake location and phase identification,” *Geophys. J. Int.* **105** (1991), 429–465 — the IASP91 model.
- H. P. Crotwell, T. J. Owens and J. Ritsema, “The TauP Toolkit: Flexible seismic travel-time and ray-path utilities,” *Seismol. Res. Lett.* **70** (1999), 154–160.
- Natural Earth vector data (public domain), <https://www.naturalearthdata.com/>.
