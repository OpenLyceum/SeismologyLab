/**
 * LabControlBar.ts
 *
 * The row along the top of both screens: the earthquake chooser and the display
 * check boxes. Screen-specific check boxes are appended by the caller.
 */

import { DerivedProperty, type Property, type TReadOnlyProperty } from "scenerystack/axon";
import { toFixed } from "scenerystack/dot";
import { HBox, type Node, Text } from "scenerystack/scenery";
import { Checkbox, ComboBox, type ComboBoxItem } from "scenerystack/sun";
import { StringManager } from "../../i18n/StringManager.js";
import SeismologyLabColors from "../../SeismologyLabColors.js";
import type { SeismicEventSummary } from "../data/dataTypes.js";
import { catalogEvents } from "../data/eventLibrary.js";
import type { AnswerPolicy } from "../model/AnswerPolicy.js";
import type { SeismologyLabModel } from "../model/SeismologyLabModel.js";
import { LIGHT_SURFACE_TEXT_FILL, SEISMOLOGY_LAB_COMBO_BOX_OPTIONS } from "../SeismologyLabButtonOptions.js";
import { fillPattern } from "./format.js";
import { LABEL_FONT } from "./SeismologyLabFonts.js";

/** A check box styled for the dark screen background. */
export function labCheckbox(property: Property<boolean>, label: TReadOnlyProperty<string>): Checkbox {
  const text = new Text(label, { font: LABEL_FONT, fill: SeismologyLabColors.textColorProperty, maxWidth: 170 });
  return new Checkbox(property, text, {
    boxWidth: 16,
    checkboxColor: SeismologyLabColors.textColorProperty,
    checkboxColorBackground: SeismologyLabColors.chartBackgroundColorProperty,
    accessibleName: label,
  });
}

/**
 * The earthquake chooser: one item per catalog event, labelled by magnitude, place and year,
 * or only by its number in the catalog while its answer is withheld.
 */
export function createEventComboBox(
  eventProperty: Property<SeismicEventSummary>,
  events: readonly SeismicEventSummary[],
  listParent: Node,
  answerPolicy: AnswerPolicy,
): ComboBox<SeismicEventSummary> {
  const viewStrings = StringManager.getInstance().getViewStrings();
  const a11yStrings = StringManager.getInstance().getControlA11yStrings();
  const items: ComboBoxItem<SeismicEventSummary>[] = events.map((event) => {
    const labelProperty = new DerivedProperty(
      [
        viewStrings.eventPatternStringProperty,
        viewStrings.eventWithheldStringProperty,
        answerPolicy.allowRevealProperty,
      ],
      (pattern, withheldPattern) =>
        answerPolicy.withholds(event)
          ? fillPattern(withheldPattern, { number: catalogEvents().indexOf(event) + 1 })
          : fillPattern(pattern, {
              magnitude: toFixed(event.magnitude, 1),
              place: event.place,
              year: event.originIso.slice(0, 4),
            }),
    );
    return {
      value: event,
      createNode: () => new Text(labelProperty, { font: LABEL_FONT, fill: LIGHT_SURFACE_TEXT_FILL, maxWidth: 330 }),
      accessibleName: labelProperty,
    };
  });
  return new ComboBox(eventProperty, items, listParent, {
    ...SEISMOLOGY_LAB_COMBO_BOX_OPTIONS,
    xMargin: 8,
    yMargin: 4,
    accessibleName: a11yStrings.earthquakeStringProperty,
  });
}

export class LabControlBar extends HBox {
  public readonly comboBox: ComboBox<SeismicEventSummary>;
  public readonly checkboxes: Checkbox[];

  public constructor(
    model: SeismologyLabModel,
    listParent: Node,
    answerPolicy: AnswerPolicy,
    extraCheckboxes: Checkbox[] = [],
  ) {
    const viewStrings = StringManager.getInstance().getViewStrings();
    const comboBox = createEventComboBox(model.eventProperty, model.events, listParent, answerPolicy);

    const checkboxes = [
      labCheckbox(model.showHorizontalProperty, viewStrings.showHorizontalStringProperty),
      labCheckbox(model.showCirclesProperty, viewStrings.showCirclesStringProperty),
      ...extraCheckboxes,
    ];
    super({ spacing: 18, children: [comboBox, ...checkboxes], isDisposable: false });
    this.comboBox = comboBox;
    this.checkboxes = checkboxes;
  }
}
