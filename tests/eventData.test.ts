import { NumberProperty } from "scenerystack/axon";
import { expect, it } from "vitest";
import type { StationSummary } from "../src/common/data/dataTypes.js";
import { catalogEvents, loadEvent } from "../src/common/data/eventLibrary.js";
import { TRAVEL_TIME_TABLE } from "../src/common/data/generated/travelTimeData.js";
import { GlobalDistanceModel, RegionalDistanceModel } from "../src/common/model/DistanceModel.js";
import { decodeSamples } from "../src/common/model/decodeSamples.js";
import { greatCircleKm, type LonLat } from "../src/common/model/geodesy.js";
import { locateEpicenter } from "../src/common/model/locateEpicenter.js";
import { TravelTimeCurve } from "../src/common/model/TravelTimeCurve.js";
import {
  AMBIGUOUS_RESIDUAL_FRACTION,
  CHECK_GOOD_KM,
  REGIONAL_VP_KM_S,
  REGIONAL_VS_KM_S,
} from "../src/SeismologyLabConstants.js";

// Waveforms load lazily in the app; load them all up front so models rebuild synchronously.
const EVENTS = await Promise.all(catalogEvents().map(loadEvent));

it.each(EVENTS)("$key has complete traces and supports a location from the answer-key picks", (event) => {
  expect(event.stations.length).toBeGreaterThanOrEqual(4);
  const vpProperty = new NumberProperty(REGIONAL_VP_KM_S);
  const vsProperty = new NumberProperty(REGIONAL_VS_KM_S);
  const distanceModel =
    event.kind === "regional"
      ? new RegionalDistanceModel(vpProperty, vsProperty)
      : new GlobalDistanceModel(new TravelTimeCurve(TRAVEL_TIME_TABLE), event.depthKm);
  const farthest = event.stations.reduce((a, b) => (a.distanceKm > b.distanceKm ? a : b));
  const end =
    event.kind === "regional"
      ? event.key === "anchorage2018"
        ? 200
        : 160
      : Math.min(1800, Math.ceil(farthest.sTheoSeconds + 300));
  const observations = event.stations.map((data) => {
    const expected = (end - data.startSeconds) * data.sampleRate;
    expect(decodeSamples(data.vertical)).toHaveLength(expected);
    expect(decodeSamples(data.horizontal)).toHaveLength(expected);
    expect(data.pTheoSeconds).toBeGreaterThanOrEqual(data.startSeconds);
    expect(data.sTheoSeconds).toBeLessThan(end);
    expect(data.sTheoSeconds).toBeGreaterThan(data.pTheoSeconds);
    const distanceKm = distanceModel.distanceKm(data.sTheoSeconds - data.pTheoSeconds);
    expect(distanceKm).not.toBeNull();
    const station: LonLat = [data.lon, data.lat];
    return { station, distanceKm: distanceKm! };
  });
  const limits = {
    separationKm: CHECK_GOOD_KM[event.kind],
    residualFraction: AMBIGUOUS_RESIDUAL_FRACTION[event.kind],
  };
  const result = locateEpicenter(observations, limits);
  expect(result).not.toBeNull();
  const truth: LonLat = [event.lon, event.lat];
  expect(greatCircleKm(result!.lonLat, truth)).toBeLessThanOrEqual(event.kind === "regional" ? 30 : 250);
  expect(result!.alternative).toBeNull();

  // Any three stations either find the epicenter or are reported as crossing in two places.
  for (let i = 0; i < observations.length; i++) {
    for (let j = i + 1; j < observations.length; j++) {
      for (let k = j + 1; k < observations.length; k++) {
        const fit = locateEpicenter([observations[i]!, observations[j]!, observations[k]!], limits)!;
        if (fit.alternative === null) {
          expect(greatCircleKm(fit.lonLat, truth)).toBeLessThanOrEqual(event.kind === "regional" ? 40 : 250);
        }
      }
    }
  }
  vpProperty.dispose();
  vsProperty.dispose();
});

/** Rms of `samples` between two times (s after the origin), within the record. */
function rmsBetween(samples: Float32Array, data: StationSummary, from: number, to: number): number {
  const first = Math.max(0, Math.ceil((from - data.startSeconds) * data.sampleRate));
  const values = samples.slice(first, Math.floor((to - data.startSeconds) * data.sampleRate) + 1);
  return Math.sqrt(values.reduce((sum, value) => sum + value ** 2, 0) / values.length);
}

// The same screen as P_SCREEN in scripts/data/buildEvent.ts: a record that is still quiet at the
// predicted P gives the student nothing to pick there.
it.each(EVENTS)("$key moves at the predicted P on every station", (event) => {
  const [from, to, minSnr] = event.kind === "regional" ? [-1, 4, 3] : [-5, 20, 2];
  for (const data of event.stations) {
    const samples = decodeSamples(data.vertical);
    const p = data.pTheoSeconds;
    const noise = rmsBetween(samples, data, p - 30, p - 5);
    expect(rmsBetween(samples, data, p + from, p + to), data.code).toBeGreaterThan(minSnr * noise);
  }
});
