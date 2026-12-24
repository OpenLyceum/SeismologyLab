/**
 * main.ts
 *
 * Entry point for the simulation. Initializes SceneryStack, creates the
 * screens, and starts the main event loop.
 *
 * !! CRITICAL IMPORT ORDER !!
 * brand.js MUST be the first import. Each module imports the next, so the import nesting is
 *
 *   main → brand → splash → assert → init
 *
 * and therefore the actual EXECUTION order (deepest import runs first) is the reverse:
 *
 *   init → assert → splash → brand → main
 *
 * SceneryStack requires this exact load order. Never reorder these imports.
 */

// brand.js MUST be first; importing it runs the whole chain (init→assert→splash→brand) before main.
import "./brand.js";

import { onReadyToLaunch, PreferencesModel, Sim } from "scenerystack/sim";
import { Tandem } from "scenerystack/tandem";
import { catalogEvents, loadEvent, startEvent } from "./common/data/eventLibrary.js";
import { GlobalScreen } from "./global/GlobalScreen.js";
import { StringManager } from "./i18n/StringManager.js";
import { SeismologyLabPreferencesModel } from "./preferences/SeismologyLabPreferencesModel.js";
import { SeismologyLabPreferencesNode } from "./preferences/SeismologyLabPreferencesNode.js";
import seismologyLabQueryParameters from "./preferences/seismologyLabQueryParameters.js";
import { RegionalScreen } from "./regional/RegionalScreen.js";
import SeismologyLabColors from "./SeismologyLabColors.js";
import { WavesScreen } from "./waves/WavesScreen.js";

// Each screen opens on its first catalog event, or the ?earthquake event for its kind; fetch
// those waveforms before the sim starts so no screen's first frame shows a loading message.
// Other events load on demand.
const { allowReveal, earthquake } = seismologyLabQueryParameters;
const startEvents = [
  startEvent(catalogEvents("regional"), earthquake),
  startEvent(catalogEvents("global"), earthquake),
  // With Reveal off, Waves does not replay the assigned event and opens on the first other one.
  allowReveal ? undefined : catalogEvents().find(({ key }) => key !== earthquake),
];
const firstEvents = Promise.all(startEvents.flatMap((event) => (event ? [loadEvent(event)] : [])));

function launch(): void {
  const stringManager = StringManager.getInstance();

  // Simulation-specific preferences; initial values come from seismologyLabQueryParameters.
  const simPreferences = new SeismologyLabPreferencesModel(Tandem.ROOT.createTandem("preferences"));

  const screens = [
    new WavesScreen(simPreferences, {
      name: stringManager.getScreenNames().wavesStringProperty,
      tandem: Tandem.ROOT.createTandem("wavesScreen"),
      backgroundColorProperty: SeismologyLabColors.backgroundColorProperty,
    }),
    new RegionalScreen(simPreferences, {
      name: stringManager.getScreenNames().regionalStringProperty,
      tandem: Tandem.ROOT.createTandem("regionalScreen"),
      backgroundColorProperty: SeismologyLabColors.backgroundColorProperty,
    }),
    new GlobalScreen(simPreferences, {
      name: stringManager.getScreenNames().globalStringProperty,
      tandem: Tandem.ROOT.createTandem("globalScreen"),
      backgroundColorProperty: SeismologyLabColors.backgroundColorProperty,
    }),
  ];

  const sim = new Sim(stringManager.getTitleStringProperty(), screens, {
    preferencesModel: new PreferencesModel({
      visualOptions: {
        // Adds a "Projector Mode" toggle in Preferences → Visual
        supportsProjectorMode: true,
        // Adds the Preferences → Visual toggle for mouse/touch hover highlights.
        // Keyboard focus highlights are always on. See Baton ACCESSIBILITY.md → Feature flags.
        supportsInteractiveHighlights: true,
      },
      simulationOptions: {
        customPreferences: [
          {
            createContent: (tandem: Tandem) => new SeismologyLabPreferencesNode(simPreferences, tandem),
          },
        ],
      },
      localizationOptions: {
        // Adds a language picker in Preferences → Language
        supportsDynamicLocale: true,
      },
    }),

    // Optional: fill in credits shown in Help → About
    credits: {
      leadDesign: "",
      softwareDevelopment: "",
      team: "",
      qualityAssurance: "",
    },
  });

  sim.start();
}

// A failed preload still launches: the screen then shows its load-failure message.
onReadyToLaunch(() => {
  firstEvents.then(launch, launch);
});
