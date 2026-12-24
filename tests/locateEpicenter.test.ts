import { expect, it } from "vitest";
import { destinationPoint, greatCircleKm } from "../src/common/model/geodesy.js";
import { locateEpicenter } from "../src/common/model/locateEpicenter.js";

const LIMITS = { separationKm: 25, residualFraction: 0.12 };

it("recovers an epicenter from independent distances", () => {
  const center = [179.3, 34] as const;
  const observations = [70, 150, 250].map((bearing, index) => {
    const distanceKm = 100 + 50 * index;
    return { station: destinationPoint(center, bearing, distanceKm), distanceKm };
  });
  const result = locateEpicenter(observations, LIMITS);
  expect(result).not.toBeNull();
  expect(greatCircleKm(result!.lonLat, center)).toBeLessThan(1);
  expect(result!.alternative).toBeNull();
  expect(locateEpicenter(observations.slice(0, 2), LIMITS)).toBeNull();
});

it("reports the mirror point of stations nearly in a line, until one off the line is added", () => {
  const center = [-120, 38] as const;
  const mirror = destinationPoint(center, 90, 200);
  // Stations along the meridian halfway between the two points, each a little off it.
  const halfway = destinationPoint(center, 90, 100);
  const stations = [-120, 0, 120].map((north, index) =>
    destinationPoint(destinationPoint(halfway, 0, north), 90, index === 1 ? 2 : -2),
  );
  const observe = (station: (typeof stations)[number]) => ({ station, distanceKm: greatCircleKm(station, center) });
  const result = locateEpicenter(stations.map(observe), LIMITS)!;
  expect(result.alternative).not.toBeNull();
  const points = [result.lonLat, result.alternative!];
  expect(Math.min(...points.map((point) => greatCircleKm(point, center)))).toBeLessThan(5);
  expect(Math.min(...points.map((point) => greatCircleKm(point, mirror)))).toBeLessThan(15);

  const fourth = destinationPoint(center, 270, 80);
  const settled = locateEpicenter([...stations, fourth].map(observe), LIMITS)!;
  expect(settled.alternative).toBeNull();
  expect(greatCircleKm(settled.lonLat, center)).toBeLessThan(1);
});
