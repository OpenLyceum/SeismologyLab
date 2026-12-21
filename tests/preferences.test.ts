import { Tandem } from "scenerystack/tandem";
import { beforeAll, describe, expect, it } from "vitest";
import { catalogEvents, loadEvent, startEvent } from "../src/common/data/eventLibrary.js";
import { SeismologyLabModel } from "../src/common/model/SeismologyLabModel.js";
import { CheckPanel } from "../src/common/view/CheckPanel.js";
import { SeismologyLabPreferencesModel } from "../src/preferences/SeismologyLabPreferencesModel.js";
import seismologyLabQueryParameters from "../src/preferences/seismologyLabQueryParameters.js";
import { WavesModel } from "../src/waves/model/WavesModel.js";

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
});
