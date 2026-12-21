/**
 * SeismologyLabPreferencesModel.ts
 *
 * Model for the simulation-specific preferences shown in Preferences →
 * Simulation. Each preference Property takes its initial value from the
 * corresponding query parameter in seismologyLabQueryParameters.
 *
 * The sim's one preference is whether the Regional and Global screens offer the
 * Reveal answer button.
 */
import { BooleanProperty } from "scenerystack/axon";
import type { Tandem } from "scenerystack/tandem";
import SeismologyLabNamespace from "../SeismologyLabNamespace.js";
import seismologyLabQueryParameters from "./seismologyLabQueryParameters.js";

export class SeismologyLabPreferencesModel {
  /** Whether the Reveal answer button is shown on the Regional and Global screens. */
  public readonly allowRevealProperty: BooleanProperty;

  public constructor(tandem?: Tandem) {
    this.allowRevealProperty = new BooleanProperty(
      seismologyLabQueryParameters.allowReveal,
      tandem ? { tandem: tandem.createTandem("allowRevealProperty") } : undefined,
    );
  }

  public reset(): void {
    this.allowRevealProperty.reset();
  }
}

SeismologyLabNamespace.register("SeismologyLabPreferencesModel", SeismologyLabPreferencesModel);
