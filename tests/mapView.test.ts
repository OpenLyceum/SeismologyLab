import { Vector2 } from "scenerystack/dot";
import { expect, it } from "vitest";
import { catalogEvents, stationsByDistance } from "../src/common/data/eventLibrary.js";
import { greatCircleKm } from "../src/common/model/geodesy.js";
import { circleShape, projectionForEvent } from "../src/common/view/mapShapes.js";
import { RIGHT_COLUMN } from "../src/SeismologyLabConstants.js";

const WIDTH = RIGHT_COLUMN.WIDTH;
const HEIGHT = RIGHT_COLUMN.MAP_HEIGHT_GLOBAL;
/** A quarter of the Earth's circumference (km). */
const QUARTER_TURN_KM = greatCircleKm([0, 0], [0, 90]);

/** How much of the map's width a circle's polyline covers (px). */
function coveredWidth(shape: ReturnType<typeof circleShape>): number {
  const covered = new Array<boolean>(Math.floor(WIDTH)).fill(false);
  for (const subpath of shape.subpaths) {
    const xs = subpath.points.map(({ x }) => x);
    for (let index = 0; index + 1 < xs.length; index++) {
      const from = Math.max(0, Math.floor(Math.min(xs[index]!, xs[index + 1]!)));
      const to = Math.min(covered.length - 1, Math.floor(Math.max(xs[index]!, xs[index + 1]!)));
      covered.fill(true, from, to + 1);
    }
  }
  return covered.filter(Boolean).length;
}

it("draws every circle around a pole across the full world map", () => {
  let poleCircles = 0;
  for (const event of catalogEvents("global")) {
    const projection = projectionForEvent(event, WIDTH, HEIGHT);
    const circles = [
      ...stationsByDistance(event).map(({ lon, lat, distanceKm }) => ({ center: [lon, lat] as const, distanceKm })),
      // Wavefronts, once they enclose the nearer pole.
      ...[7000, 9000, 11_000].map((distanceKm) => ({ center: [event.lon, event.lat] as const, distanceKm })),
    ];
    for (const { center, distanceKm } of circles) {
      const toNearerPole = QUARTER_TURN_KM * (1 - Math.abs(center[1]) / 90);
      const toFartherPole = 2 * QUARTER_TURN_KM - toNearerPole;
      if (distanceKm > toNearerPole && distanceKm < toFartherPole) {
        poleCircles++;
        expect(coveredWidth(circleShape(center, distanceKm, projection))).toBe(Math.floor(WIDTH));
      }
    }
  }
  expect(poleCircles).toBeGreaterThan(10);
});

it("draws a circle away from the poles and the seam once, around its center", () => {
  const event = catalogEvents("regional")[0]!;
  const projection = projectionForEvent(event, WIDTH, RIGHT_COLUMN.MAP_HEIGHT_REGIONAL);
  const [station] = event.stations;
  const shape = circleShape([station!.lon, station!.lat], station!.distanceKm, projection);
  expect(shape.subpaths).toHaveLength(1);
  expect(shape.bounds.centerX).toBeCloseTo(projection.toViewX(station!.lon), 0);
});

it("keeps a marker dragged past the world map's edges at that edge, at a real latitude", () => {
  for (const event of catalogEvents("global")) {
    const projection = projectionForEvent(event, WIDTH, HEIGHT);
    for (const [x, y] of [
      [WIDTH + 50, HEIGHT / 2],
      [WIDTH, -50],
      [-50, HEIGHT + 50],
    ] as const) {
      const lonLat = projection.toLonLat(new Vector2(x, y));
      expect(Math.abs(lonLat[1])).toBeLessThanOrEqual(90);
      expect(lonLat[0]).toBeGreaterThanOrEqual(-180);
      expect(lonLat[0]).toBeLessThan(180);
      expect(projection.toViewWrapped(lonLat).x).toBeCloseTo(Math.max(0, Math.min(WIDTH, x)), 0);
    }
  }
});
