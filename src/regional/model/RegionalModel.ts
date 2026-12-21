/** Owns the shared seismology state for the Regional screen. */
import type { TModel } from "scenerystack/joist";
import { Tandem } from "scenerystack/tandem";
import { catalogEvents } from "../../common/data/eventLibrary.js";
import { SeismologyLabModel } from "../../common/model/SeismologyLabModel.js";

export class RegionalModel implements TModel {
  public readonly shared: SeismologyLabModel;

  public constructor(tandem = Tandem.OPT_OUT, initialEventKey: string | null = null) {
    this.shared = new SeismologyLabModel("regional", catalogEvents(), tandem, initialEventKey);
  }

  public reset(): void {
    this.shared.reset();
  }

  public dispose(): void {
    this.shared.dispose();
  }
}
