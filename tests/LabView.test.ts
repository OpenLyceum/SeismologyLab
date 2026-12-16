import { Property } from "scenerystack/axon";
import { ChartTransform } from "scenerystack/bamboo";
import { Range, Vector2 } from "scenerystack/dot";
import { Display, EventContext, Mouse, Node, RichDragListener, SceneryEvent, Trail } from "scenerystack/scenery";
import { Tandem } from "scenerystack/tandem";
import { expect, it } from "vitest";
import { catalogEvents, loadEvent } from "../src/common/data/eventLibrary.js";
import { SeismologyLabModel } from "../src/common/model/SeismologyLabModel.js";
import { CheckPanel } from "../src/common/view/CheckPanel.js";
import { PickMarkerNode } from "../src/common/view/PickMarkerNode.js";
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
