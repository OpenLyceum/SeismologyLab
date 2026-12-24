import { BooleanProperty } from "scenerystack/axon";
import { Display, Node } from "scenerystack/scenery";
import { Tandem } from "scenerystack/tandem";
import { beforeAll, describe, expect, it } from "vitest";
import { catalogEvents, loadEvent, startEvent } from "../src/common/data/eventLibrary.js";
import { AnswerPolicy } from "../src/common/model/AnswerPolicy.js";
import { SeismologyLabModel } from "../src/common/model/SeismologyLabModel.js";
import { CheckPanel } from "../src/common/view/CheckPanel.js";
import { createEventComboBox } from "../src/common/view/LabControlBar.js";
import { SeismologyLabPreferencesModel } from "../src/preferences/SeismologyLabPreferencesModel.js";
import seismologyLabQueryParameters from "../src/preferences/seismologyLabQueryParameters.js";
import { WavesModel } from "../src/waves/model/WavesModel.js";
import { WavesScreenView } from "../src/waves/view/WavesScreenView.js";

const REGIONAL_KEY = "napa2014";
const GLOBAL_KEY = "tohoku2011";

beforeAll(async () => {
  const keys = new Set([REGIONAL_KEY, GLOBAL_KEY, catalogEvents("regional")[0]!.key, catalogEvents("global")[0]!.key]);
  await Promise.all(
    catalogEvents()
      .filter((event) => keys.has(event.key))
      .map(loadEvent),
  );
});

describe("query parameters and preferences", () => {
  it("defaults to allowing Reveal and to each screen's first earthquake", () => {
    expect(seismologyLabQueryParameters.allowReveal).toBe(true);
    expect(seismologyLabQueryParameters.earthquake).toBeNull();
    expect(startEvent(catalogEvents("regional"), null)).toBe(catalogEvents("regional")[0]);
  });

  it("initializes allowRevealProperty from the query parameter and resets to it", () => {
    const preferences = new SeismologyLabPreferencesModel();
    expect(preferences.allowRevealProperty.value).toBe(seismologyLabQueryParameters.allowReveal);
    preferences.allowRevealProperty.value = false;
    preferences.reset();
    expect(preferences.allowRevealProperty.value).toBe(true);
  });

  it("opens the matching lab screen and Waves on the requested earthquake, and Reset All returns to it", () => {
    const regional = new SeismologyLabModel("regional", catalogEvents(), Tandem.OPT_OUT, REGIONAL_KEY);
    const global = new SeismologyLabModel("global", catalogEvents(), Tandem.OPT_OUT, REGIONAL_KEY);
    const waves = new WavesModel(GLOBAL_KEY);
    expect(regional.eventProperty.value.key).toBe(REGIONAL_KEY);
    expect(global.eventProperty.value).toBe(global.events[0]);
    expect(waves.eventProperty.value.key).toBe(GLOBAL_KEY);
    regional.eventProperty.value = regional.events.find((event) => event.key !== REGIONAL_KEY)!;
    regional.reset();
    expect(regional.eventProperty.value.key).toBe(REGIONAL_KEY);
    waves.dispose();
    global.dispose();
    regional.dispose();
  });

  it("hides the Reveal button while allowReveal is off", () => {
    const preferences = new SeismologyLabPreferencesModel();
    const model = new SeismologyLabModel("regional", catalogEvents(), Tandem.OPT_OUT);
    const panel = new CheckPanel(model, 340, preferences.allowRevealProperty);
    expect(panel.revealButton.visible).toBe(true);
    preferences.allowRevealProperty.value = false;
    expect(panel.revealButton.visible).toBe(false);
    expect(panel.checkButton.visible).toBe(true);
    model.dispose();
  });

  it("takes a revealed answer away when allowReveal is turned off, for good", () => {
    const allowRevealProperty = new BooleanProperty(true);
    const model = new SeismologyLabModel("regional", catalogEvents(), Tandem.OPT_OUT);
    const panel = new CheckPanel(model, 340, allowRevealProperty);
    const display = new Display(new Node({ children: [panel] }), { accessibility: true });
    model.reveal();
    expect(display.pdomRootElement?.textContent).toContain("USGS epicenter ");
    allowRevealProperty.value = false;
    expect(model.revealedProperty.value).toBe(false);
    expect(display.pdomRootElement?.textContent).not.toContain("USGS epicenter ");
    allowRevealProperty.value = true;
    expect(model.revealedProperty.value).toBe(false);
    display.dispose();
    model.dispose();
  });

  it("withholds the assigned earthquake while allowReveal is off, or every one when none is assigned", () => {
    const allowRevealProperty = new BooleanProperty(false);
    const assigned = catalogEvents().find(({ key }) => key === REGIONAL_KEY)!;
    const other = catalogEvents().find(({ key }) => key === GLOBAL_KEY)!;
    const policy = new AnswerPolicy(allowRevealProperty, REGIONAL_KEY);
    expect(policy.withholds(assigned)).toBe(true);
    expect(policy.withholds(other)).toBe(false);
    expect(new AnswerPolicy(allowRevealProperty).withholds(other)).toBe(true);
    allowRevealProperty.value = true;
    expect(policy.withholds(assigned)).toBe(false);
  });

  it("opens Waves on another earthquake and does not replay the assigned one", () => {
    const allowRevealProperty = new BooleanProperty(false);
    const waves = new WavesModel(REGIONAL_KEY, new AnswerPolicy(allowRevealProperty, REGIONAL_KEY));
    const assigned = waves.events.find(({ key }) => key === REGIONAL_KEY)!;
    expect(waves.eventProperty.value.key).not.toBe(REGIONAL_KEY);
    expect(waves.eventDataProperty.value).not.toBeNull();
    const view = new WavesScreenView(waves, { tandem: Tandem.OPT_OUT });
    const display = new Display(view, { accessibility: true });

    waves.eventProperty.value = assigned;
    expect(waves.replayWithheldProperty.value).toBe(true);
    expect(waves.eventDataProperty.value).toBeNull();
    waves.restart();
    waves.stepForward();
    expect(waves.timer.timeProperty.value).toBe(0);
    expect(display.pdomRootElement?.textContent).toContain("it shows the answer");

    allowRevealProperty.value = true;
    expect(waves.replayWithheldProperty.value).toBe(false);
    expect(waves.eventDataProperty.value?.key).toBe(REGIONAL_KEY);
    waves.stepForward();
    allowRevealProperty.value = false;
    expect(waves.timer.timeProperty.value).toBe(0);
    expect(waves.eventDataProperty.value).toBeNull();
    display.dispose();
    waves.dispose();
  });

  it("lists a withheld earthquake by number only", () => {
    const allowRevealProperty = new BooleanProperty(false);
    const model = new SeismologyLabModel("regional", catalogEvents(), Tandem.OPT_OUT, REGIONAL_KEY);
    const listParent = new Node();
    const policy = new AnswerPolicy(allowRevealProperty, REGIONAL_KEY);
    const comboBox = createEventComboBox(model.eventProperty, model.events, listParent, policy);
    const display = new Display(new Node({ children: [comboBox, listParent] }), { accessibility: true });
    const number = catalogEvents().findIndex(({ key }) => key === REGIONAL_KEY) + 1;
    expect(display.pdomRootElement?.textContent).toContain(`Earthquake ${number}`);
    expect(display.pdomRootElement?.textContent).not.toContain("Napa");
    allowRevealProperty.value = true;
    expect(display.pdomRootElement?.textContent).toContain("Napa");
    display.dispose();
    model.dispose();
  });
});
