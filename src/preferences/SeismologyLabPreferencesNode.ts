/**
 * SeismologyLabPreferencesNode.ts
 *
 * Custom preferences UI shown in Preferences → Simulation. Controls are bound
 * to SeismologyLabPreferencesModel Properties (whose initial values come from
 * seismologyLabQueryParameters).
 */
import { RichText, Text, VBox } from "scenerystack/scenery";
import { PhetFont } from "scenerystack/scenery-phet";
import { Checkbox } from "scenerystack/sun";
import type { Tandem } from "scenerystack/tandem";
import { StringManager } from "../i18n/StringManager.js";
import SeismologyLabColors from "../SeismologyLabColors.js";
import SeismologyLabNamespace from "../SeismologyLabNamespace.js";
import type { SeismologyLabPreferencesModel } from "./SeismologyLabPreferencesModel.js";

export class SeismologyLabPreferencesNode extends VBox {
  public constructor(preferencesModel: SeismologyLabPreferencesModel, tandem?: Tandem) {
    const prefStrings = StringManager.getInstance().getPreferences();

    // The Preferences dialog is always white, so use the dark "light control surface"
    // colors (readable on white in both default and projector profiles), not textColorProperty
    // (which is near-white in default mode and would be invisible on the white dialog).
    const header = new Text(prefStrings.titleStringProperty, {
      font: new PhetFont({ size: 18, weight: "bold" }),
      fill: SeismologyLabColors.controlSurfaceTextColorProperty,
    });

    const allowRevealCheckbox = new Checkbox(
      preferencesModel.allowRevealProperty,
      new Text(prefStrings.allowRevealStringProperty, {
        font: new PhetFont(14),
        fill: SeismologyLabColors.controlSurfaceTextColorProperty,
        maxWidth: 500,
      }),
      {
        checkboxColor: SeismologyLabColors.controlSurfaceTextColorProperty,
        checkboxColorBackground: SeismologyLabColors.controlSurfaceColorProperty,
        spacing: 8,
        ...(tandem && { tandem: tandem.createTandem("allowRevealCheckbox") }),
      },
    );

    const allowRevealNote = new RichText(prefStrings.allowRevealNoteStringProperty, {
      font: new PhetFont(12),
      fill: SeismologyLabColors.controlSurfaceTextColorProperty,
      lineWrap: 500,
      tagName: "p",
      innerContent: prefStrings.allowRevealNoteStringProperty,
    });

    super({
      align: "left",
      spacing: 12,
      children: [header, allowRevealCheckbox, allowRevealNote],
    });
  }
}

SeismologyLabNamespace.register("SeismologyLabPreferencesNode", SeismologyLabPreferencesNode);
