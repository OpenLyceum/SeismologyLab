# Seismology Lab — Implementation Notes

Architecture, invariants and the data pipeline, for maintainers. The seismology and data provenance are in [model.md](model.md).

## Architecture

Screens: `src/waves/`, `src/regional/`, `src/global/`. The Waves screen has its own `WavesModel` (below). Regional and Global both compose one `SeismologyLabModel` (`src/common/model/`) built with their `ScreenKind`. They share every view except the panel under the map, which is `WaveSpeedPanel` on Regional and `TravelTimeChartNode` on Global. `buildLabScreen` (`src/common/view/LabScreenLayout.ts`) does the layout and the parallel-DOM order for both.

- **Distance models.** `RegionalDistanceModel` (constant speeds; it depends on the vP/vS Properties) and `GlobalDistanceModel` (IASP91 at the catalog depth) share one interface. `StationRecord.distanceKmProperty` derives from S–P plus the model's dependencies.
- **Waves screen.** `WavesModel` composes the template `TimeModel` (play/pause, speed). `step()` converts wall-clock dt to earthquake seconds (`WAVES_PLAYBACK_RATE` × speed). `step()`, `stepForward()`, and `restart()` are no-ops until `eventDataProperty` is loaded, and `WavesScreenView` disables Play/Pause, Step Forward, and Restart while waveforms are loading (`waveformsReadyProperty` / `stepEnabledProperty`). When a step would cross a station's P arrival, it stops there and holds for `WAVES_ARRIVAL_PAUSE_SECONDS`. Step-forward goes through arrivals without holding. `arrivalEmitter` drives the spoken arrival responses. `frontRadiusKm` inverts the IASP91 table with `TravelTimeCurve.distanceForTime`. Views: `ArrivalTraceStackNode` (records drawn up to the current column from a precomputed `columnEnvelope`; `ArrivalTraceRowNode.dispose()` cleans up its child subtrees with `disposeSubtree()` and its `ChartTransform`), `WavefrontMapNode` and `ArrivalChartNode`.
- **Shared map and trace pieces.** `StationMapNode` draws ocean, land, graticule and stations, and rebuilds on `eventProperty`. `projectionFor(event)` is a cached pure function, so layers rebuilt on another trigger (the lab circles rebuild on `stationsProperty`) never depend on listener order. `EpicenterMapNode` and `WavefrontMapNode` add their layers to it. Shape helpers are in `mapShapes.ts`; the envelope helpers are in `traceShapes.ts`.
- **Map.** `MapProjection` is equirectangular, with a cos(latitude) aspect for regional maps.
  - The regional view frames the stations padded by the largest station distance. Every circle, and so the epicenter, is on the map, but the epicenter is not at its centre.
  - The world map puts its seam in the widest longitude gap between stations (`worldCenterLon`). Land is drawn at −360°, 0° and +360°. `circleShape` repeats a circle at every whole turn that reaches the visible box, because a circle around a pole spans all 360°. Point features are wrapped with `wrapLon`, and `toLonLat` stays just inside the side edges (the same meridian) and within ±90°.
  - Regional maps draw 1:50m coastline inside the event's data box and 1:110m outside it (`outsideBoxShape` clip).

## Key design decisions

- **Data is generated, not fetched from a server at runtime.** `scripts/build-data.ts` writes `src/common/data/generated/`, and the output is committed. `npm run build` never touches the network.
  - `eventCatalog.ts` (about 50 KB), `travelTimeData.ts` and `landData.ts` are bundled into the main chunk. The catalog has every event's origin, stations and theoretical arrivals but no samples. `build-data` fails if these exceed 600 KB.
  - `waveforms/<key>.ts` holds one event's samples (70–140 KB). `waveformLoaders.ts` imports each one dynamically, so Vite emits one chunk per event; `build-data` fails if a chunk exceeds 300 KB.
  - `src/common/data/eventLibrary.ts` merges a summary with its waveforms (`loadEvent`, cached; `loadedEvent` when already loaded). `main.ts` preloads the first regional and first global event before `sim.start()`, so no screen opens on a loading message.
  - Workbox precaches every JS chunk, so after the first visit the PWA still works offline.
- **Async event switch.** `SeismologyLabModel.eventProperty` and `WavesModel.eventProperty` hold `SeismicEventSummary`. If the waveforms are not cached, the model sets `loadingProperty`, clears the stations, and rebuilds when the load resolves. A token counter drops a load that resolves after the user has moved on. Tests preload with `await Promise.all(catalogEvents().map(loadEvent))`, so models rebuild synchronously; `tests/eventLibrary.test.ts` covers the lazy path.
- **Per-event objects.** When the earthquake changes, `SeismologyLabModel` builds a new `StationRecord` for each station. It sets `stationsProperty` first and then disposes the old records. The seismogram stack and the map rebuild from `stationsProperty`, not `eventProperty`, so that they unlink from the old records while those still exist.
- **Seismograms** draw a min/max envelope per pixel column (`SeismogramRowNode`). A 3,600-sample global record therefore costs the same to draw as a regional one, at any zoom. All rows share `model.timeWindowProperty` and `model.traceGainLevelProperty` (drawing height, ×1 to ×16). Zoom is view state (`SeismogramStackNode.zoomLevelProperty`).

## Query parameters and preferences

Declared and documented in `src/preferences/seismologyLabQueryParameters.ts`.

| Parameter | Type (default) | Effect |
|---|---|---|
| `allowReveal` | boolean (`true`) | Live preference (Preferences → Simulation, `allowRevealProperty`). Off: `CheckPanel` hides Reveal answer on Regional and Global and takes back an answer already shown, so Check (miss distance only) is the only feedback. `AnswerPolicy` (`preferences.answerPolicy`) also withholds the event named by `earthquake`, or every event when none is named: the earthquake menus list it by catalog number, and `WavesModel.replayWithheldProperty` blocks its replay, star, distances and chart. |
| `earthquake` | string (none), a catalog `key` | Startup only: Waves and the lab screen of that event's kind open on it (Waves on another event when it is withheld), and Reset All returns to it (`startEvent` in `eventLibrary.ts`; the other lab screen keeps its first event). `main.ts` preloads that event's waveforms instead of the kind's first. Not a preference because the Earthquake combo box already switches events live. |

Example: `?earthquake=napa2014&allowReveal=false`. The key in the link still names the earthquake, and so do the station codes and the map to anyone who looks them up.

## Data pipeline (`npm run build-data`)

- Needs network access and **Java** (for TauP). TauP 3.2.1 is downloaded into the git-ignored `.cache/`.
- `scripts/data/fdsn.ts` routes each network to its home data center (`DATA_CENTERS`): NC/BK → NCEDC, CI → SCEDC, everything else → EarthScope. The retired `irisws/timeseries` and `irisws/traveltime` services are not used.
- `scripts/data/miniseed.ts` reads SEED 2.4 records (Steim-1/2, int16/32, float32). It takes the record length from blockette 1000 and checks Steim's last-sample integrity.
- `scripts/data/dsp.ts` provides the zero-phase Butterworth bandpass and the decimation.
- `npm run build-data -- pawnee2016` rebuilds only the named events and keeps the committed data of the others.
- Station selection, the SNR screens (at P and at S) and the azimuth spread are in `scripts/data/buildEvent.ts`. The inputs are hand-edited in `scripts/data/events.json`.

## Accessibility

- Every P/S marker and the epicenter marker is a focusable `div` with a `KeyboardListener`: arrows for coarse steps, Shift+arrows for fine steps. The first key press places an unplaced marker. On pointer press, `PickMarkerNode` preserves an already-placed (or edge-pinned) pick's time and drags relative to the visible handle (`grabOffsetX`), while an unplaced marker follows the pointer once it enters the chart.
- Each row's readout is a paragraph with the station, picks, S–P and distance, ahead of its two markers; a placed marker's accessible name ends with its time.
- `LoadStatusNode` is a paragraph too, and announces loading, a failed load and a withheld replay. The axis and its controls are hidden while no records are loaded.
- Markers announce their time and, once S–P exists, the distance, as object and context responses.
- `CheckPanel` gives Check and Reveal explicit `accessibleName`s and `Utterance`-backed `accessibleContextResponse`s, renders both `feedback` and `answer` as PDOM `<p>` elements (stripping `<br>` for the screen-reader answer), and defines its own `pdomOrder` (`LabScreenLayout` includes `checkPanel` directly in `pdomOrder`).
- Interactive waveform and speed controls carry explicit `accessibleName`s (including the Fit button in `SeismogramStackNode`, the P/S `NumberControl`s in `WaveSpeedPanel`, and Restart in `WavesScreenView`).
- The screen summary's current details count the drawn circles (none while they are hidden; Check still works then).

## Testing

- Vitest suites cover the physics and data (`tests/DistanceRule.test.ts`, `tests/DistanceModel.test.ts`, `tests/TravelTimeCurve.test.ts`, `tests/geodesy.test.ts`, `tests/locateEpicenter.test.ts`), the data pipeline (`tests/decodeSamples.test.ts`, `tests/dsp.test.ts`, `tests/miniseed.test.ts` against the `tests/fixtures/IU.ANMO.00.BHZ.mseed` record), the bundled data (`tests/eventData.test.ts`: answer-key picks relocate every event within 30 km regional or 250 km global, any three stations that miss are flagged as ambiguous, and every record moves at its predicted P) and lazy loading (`tests/eventLibrary.test.ts`), and the models and views (`tests/StationRecord.test.ts`, `tests/SeismologyLabModel.test.ts`, `tests/WavesModel.test.ts`, `tests/LabView.test.ts`, `tests/mapView.test.ts`: pole-enclosing circles and map edges).
- `tests/preferences.test.ts` covers the query-parameter defaults, `allowRevealProperty` reset, the hidden Reveal button, the withdrawn answer and the withheld earthquake (menus and Waves), and the `earthquake` start event surviving Reset All.
- `tests/memory-leak.test.ts` covers the three screen models, the per-event `StationRecord`, `SeismogramRowNode`, `PickMarkerNode` and `ArrivalTraceRowNode` (the objects rebuilt on every event switch), and checks that disposing a replay row leaves no listeners on the shared marker strings.
- `tests/browser/check-panel.spec.ts` (Playwright) checks that the regional answer reaches screen readers after Reveal and clears on reset.

## Known gaps


- The global records are decimated to 2 samples/s with a 1 Hz upper band edge, which equals the new Nyquist frequency. Block averaging softens the aliasing, and S onsets at teleseismic distances are dominated by energy well below 1 Hz.
- On Anchorage, the seam between the 1:50m and 1:110m coastlines is visible at the edge of the event's data box.
- The world map is equirectangular, so circles near the poles look large. An orthographic globe, as in PlateTectonics, would be truer but makes the drag target harder to use.
