import { Property } from "scenerystack/axon";
import { ChartTransform } from "scenerystack/bamboo";
import { Range, Vector2 } from "scenerystack/dot";
import { Display, EventContext, Mouse, Node, RichDragListener, SceneryEvent, Trail } from "scenerystack/scenery";
import { Tandem } from "scenerystack/tandem";
import { expect, it, vi } from "vitest";
import { catalogEvents, loadEvent } from "../src/common/data/eventLibrary.js";
import { SeismologyLabModel } from "../src/common/model/SeismologyLabModel.js";
import { CheckPanel } from "../src/common/view/CheckPanel.js";
import { PickMarkerNode } from "../src/common/view/PickMarkerNode.js";
import { SeismogramStackNode } from "../src/common/view/SeismogramStackNode.js";
import SeismologyLabColors from "../src/SeismologyLabColors.js";
import { STACK } from "../src/SeismologyLabConstants.js";

it("names Check and Reveal and exposes their results in the accessible DOM", async () => {
  const events = catalogEvents("regional");
  const event = events[0]!;
  await loadEvent(event);
  const model = new SeismologyLabModel("regional", events, Tandem.OPT_OUT);
  const panel = new CheckPanel(model, 340);
  const traversal = new Node({ pdomOrder: [panel] });
  const root = new Node({ children: [panel, traversal] });
  const display = new Display(root, { accessibility: true });

  expect(panel.checkButton.accessibleName).toBe("Check my location");
  expect(panel.revealButton.accessibleName).toBe("Reveal answer");
  expect(display.pdomRootElement?.textContent).not.toContain("USGS epicenter ");
  for (const record of model.stationsProperty.value.slice(0, 3)) {
    record.pPickProperty.value = record.data.pTheoSeconds;
    record.sPickProperty.value = record.data.sTheoSeconds;
  }
  model.guessProperty.value = [event.lon + 1, event.lat];
  panel.checkButton.pdomClick();
  expect(display.pdomRootElement?.textContent).toMatch(/\d+ km away/);
  panel.revealButton.pdomClick();
  expect(display.pdomRootElement?.textContent).toContain("USGS epicenter 35.71°, -117.50°");
  expect(display.pdomRootElement?.textContent).toContain("Best fit of your circles:");

  model.reset();
  expect(display.pdomRootElement?.textContent).not.toContain("Best fit of your circles:");
  display.dispose();
  traversal.dispose();
  root.dispose();
  model.dispose();
});

it("keeps a pinned pick unchanged on press and repositions it on drag", () => {
  const pick = new Property<number | null>(10);
  const otherPick = new Property<number | null>(null);
  const window = new Range(20, 40);
  const windowProperty = new Property(window);
  const transform = new ChartTransform({
    viewWidth: STACK.CHART_WIDTH,
    viewHeight: STACK.CHART_HEIGHT,
    modelXRange: window,
  });
  const label = new Property("P");
  const marker = new PickMarkerNode({
    kind: "p",
    pickProperty: pick,
    otherPickProperty: otherPick,
    transform,
    recordRange: new Range(0, 60),
    windowProperty,
    steps: { coarse: 1, fine: 0.1 },
    color: SeismologyLabColors.pWaveColorProperty,
    label,
    accessibleName: label,
    accessibleHelpText: label,
    onUserMove: () => undefined,
  });
  const drag = marker.inputListeners.find((listener) => listener instanceof RichDragListener)!.dragListener;
  const trail = new Trail(marker);
  const pointer = new Mouse(new Vector2(3, 8));
  const mouseEvent = (type: string) => new SceneryEvent(trail, type, pointer, new EventContext(new MouseEvent(type)));

  expect(drag.press(mouseEvent("mousedown"), marker)).toBe(true);
  drag.release(mouseEvent("mouseup"));
  expect(pick.value).toBe(10);

  expect(drag.press(mouseEvent("mousedown"), marker)).toBe(true);
  pointer.point = new Vector2(STACK.CHART_WIDTH / 2 + 3, 8);
  drag.drag(mouseEvent("mousemove"));
  drag.release(mouseEvent("mouseup"));
  expect(pick.value).toBe(30);

  marker.dispose();
  transform.dispose();
  label.dispose();
  windowProperty.dispose();
  otherPick.dispose();
  pick.dispose();
});

it("lists each station's picks and distance, and its markers' times, in the accessible DOM", async () => {
  const events = catalogEvents("regional");
  await loadEvent(events[0]!);
  const model = new SeismologyLabModel("regional", events, Tandem.OPT_OUT);
  const stack = new SeismogramStackNode(model);
  const root = new Node({ children: [stack, new Node({ pdomOrder: stack.recordNodes })] });
  const display = new Display(root, { accessibility: true });
  const text = () => display.pdomRootElement?.textContent ?? "";

  const record = model.stationsProperty.value[0]!;
  const name = `${record.data.network}.${record.data.code}`;
  expect(text()).toContain(`Station ${name}: P and S are not picked yet.`);
  record.pPickProperty.value = 20;
  expect(text()).toContain(`Station ${name}: P is at 20.0 seconds. S is not picked yet.`);
  record.sPickProperty.value = 30;
  expect(text()).toContain("S minus P is 10.0 seconds, which gives a distance of about 82 kilometres.");
  const [, pMarker] = stack.recordNodes.slice(1);
  expect(pMarker!.accessibleName).toBe(`P arrival, station ${name}, at 20.0 seconds`);
  record.reset();
  expect(pMarker!.accessibleName).toBe(`P arrival, station ${name}`);

  display.dispose();
  model.dispose();
});

it("shows a failed load as text for screen readers and hides the axis and its controls", async () => {
  const events = catalogEvents("regional");
  const [first] = events;
  const broken = { ...events[1]!, key: "missing" };
  await loadEvent(first!);
  const model = new SeismologyLabModel("regional", [first!, broken], Tandem.OPT_OUT);
  const stack = new SeismogramStackNode(model);
  const root = new Node({ children: [stack] });
  const display = new Display(root, { accessibility: true });
  const text = () => display.pdomRootElement?.textContent ?? "";
  const [zoomButtons] = stack.controls;
  const [controlBar] = zoomButtons!.parents;
  const controlsTop = zoomButtons!.globalBounds.top;
  const announced = vi.spyOn(stack.recordNodes[0]!, "addAccessibleContextResponse");
  expect(controlBar!.visible).toBe(true);

  model.eventProperty.value = broken;
  expect(text()).toContain("Loading seismograms");
  expect(controlBar!.visible).toBe(false);
  await vi.waitFor(() => expect(model.loadFailedProperty.value).toBe(true));
  expect(text()).toContain("These seismograms could not be loaded.");
  expect(announced).toHaveBeenLastCalledWith(expect.stringContaining("could not be loaded"));
  expect(controlBar!.visible).toBe(false);

  model.reset();
  expect(text()).not.toContain("could not be loaded");
  expect(controlBar!.visible).toBe(true);
  expect(zoomButtons!.globalBounds.top).toBeCloseTo(controlsTop);
  display.dispose();
  model.dispose();
});

it("warns when three circles meet at two points, and says so with the best fit", async () => {
  const event = catalogEvents("regional").find(({ key }) => key === "mendocino2024")!;
  await loadEvent(event);
  const model = new SeismologyLabModel("regional", [event], Tandem.OPT_OUT);
  const panel = new CheckPanel(model, 340);
  const display = new Display(new Node({ children: [panel] }), { accessibility: true });
  const text = () => display.pdomRootElement?.textContent ?? "";
  const records = model.stationsProperty.value;
  const pick = (indices: readonly number[]) => {
    records.forEach((record, index) => {
      record.pPickProperty.value = indices.includes(index) ? record.data.pTheoSeconds : null;
      record.sPickProperty.value = indices.includes(index) ? record.data.sTheoSeconds : null;
    });
  };
  const triples = records.flatMap((_a, i) =>
    records.flatMap((_b, j) => records.flatMap((_c, k) => (i < j && j < k ? [[i, j, k]] : []))),
  );
  const ambiguous = triples.find((triple) => {
    pick(triple);
    return Boolean(model.bestFitProperty.value?.alternative);
  });
  expect(ambiguous).toBeDefined();
  model.guessProperty.value = [event.lon + 2, event.lat];
  expect(text()).toContain("pick another station to tell which is right.");
  model.reveal();
  expect(text()).toContain("Your circles meet near two points, ");
  expect(text()).not.toContain("pick another station");

  pick([0, 1, 2, 3, 4, 5]);
  expect(text()).toContain("Best fit of your circles:");
  display.dispose();
  model.dispose();
});
