/**
 * CheckPanel.ts
 *
 * "Check my location" and "Reveal answer", with feedback that names how far the
 * student's marker is from the USGS epicenter (never where it is), and, after reveal,
 * the catalog location and how well the student's own circles agree with it.
 */
import { DerivedProperty, type TReadOnlyProperty } from "scenerystack/axon";
import { HBox, RichText, Text, VBox } from "scenerystack/scenery";
import { RectangularPushButton } from "scenerystack/sun";
import { Utterance } from "scenerystack/utterance-queue";
import { StringManager } from "../../i18n/StringManager.js";
import SeismologyLabColors from "../../SeismologyLabColors.js";
import { greatCircleKm, type LonLat } from "../model/geodesy.js";
import type { SeismologyLabModel } from "../model/SeismologyLabModel.js";
import { FLAT_PANEL_PUSH_BUTTON_OPTIONS, LIGHT_SURFACE_TEXT_FILL } from "../SeismologyLabButtonOptions.js";
import { SeismologyLabPanel } from "../SeismologyLabPanel.js";
import { fillPattern, formatDegrees, formatKm } from "./format.js";
import { LABEL_FONT, SMALL_FONT } from "./SeismologyLabFonts.js";

export class CheckPanel extends SeismologyLabPanel {
  public readonly checkButton: RectangularPushButton;
  public readonly revealButton: RectangularPushButton;

  /**
   * @param allowRevealProperty - whether the Reveal answer button is offered; always when omitted.
   *   An answer already on screen is taken away when it turns false.
   */
  public constructor(model: SeismologyLabModel, width: number, allowRevealProperty?: TReadOnlyProperty<boolean>) {
    const strings = StringManager.getInstance().getViewStrings();
    const contentWidth = width - 24;

    const feedbackProperty = new DerivedProperty(
      [
        model.checkResultProperty,
        model.misfitKmProperty,
        model.canCheckProperty,
        model.needsAnotherStationProperty,
        model.revealedProperty,
        strings.feedbackNoneStringProperty,
        strings.feedbackReadyStringProperty,
        strings.feedbackGoodStringProperty,
        strings.feedbackFairStringProperty,
        strings.feedbackFarStringProperty,
        strings.feedbackAmbiguousStringProperty,
      ],
      (result, misfit, canCheck, needsAnotherStation, revealed, none, ready, good, fair, far, ambiguous) => {
        if (!canCheck || misfit === null) {
          return none;
        }
        const pattern = { none: ready, good, fair, far }[result];
        const feedback = fillPattern(pattern, { distance: formatKm(misfit) });
        // A second crossing explains a miss: a marker at the right one needs no warning, and the
        // revealed answer names both points.
        return needsAnotherStation && result !== "good" && !revealed ? `${feedback} ${ambiguous}` : feedback;
      },
    );
    const feedback = new RichText(feedbackProperty, {
      tagName: "p",
      innerContent: feedbackProperty,
      font: SMALL_FONT,
      fill: SeismologyLabColors.textColorProperty,
      lineWrap: contentWidth,
    });

    const answerProperty = new DerivedProperty(
      [
        model.revealedProperty,
        model.eventProperty,
        model.bestFitProperty,
        strings.answerStringProperty,
        strings.bestFitStringProperty,
        strings.bestFitAmbiguousStringProperty,
        strings.globalDepthNoteStringProperty,
      ],
      (revealed, event, fit, answerPattern, bestFit, bestFitAmbiguous, depthNote) => {
        if (!revealed) {
          return model.kind === "global" ? fillPattern(depthNote, { depth: formatKm(event.depthKm) }) : "";
        }
        const lines = [
          fillPattern(answerPattern, {
            lat: formatDegrees(event.lat, 2),
            lon: formatDegrees(event.lon, 2),
            depth: formatKm(event.depthKm),
          }),
        ];
        if (fit) {
          const missKm = (point: LonLat) => formatKm(greatCircleKm(point, [event.lon, event.lat]));
          lines.push(
            fit.alternative
              ? fillPattern(bestFitAmbiguous, { distance: missKm(fit.lonLat), other: missKm(fit.alternative) })
              : fillPattern(bestFit, { distance: missKm(fit.lonLat) }),
          );
        }
        return lines.join("<br>");
      },
    );
    const accessibleAnswerProperty = new DerivedProperty([answerProperty], (markup) => markup.replaceAll("<br>", " "));
    const answer = new RichText(answerProperty, {
      // Keep a PDOM element even while the regional answer is empty.
      tagName: "p",
      innerContent: accessibleAnswerProperty,
      font: SMALL_FONT,
      fill: SeismologyLabColors.mutedTextColorProperty,
      lineWrap: contentWidth,
    });

    const button = (
      label: typeof strings.checkStringProperty,
      listener: () => void,
      response: typeof feedbackProperty,
    ) =>
      new RectangularPushButton({
        ...FLAT_PANEL_PUSH_BUTTON_OPTIONS,
        content: new Text(label, { font: LABEL_FONT, fill: LIGHT_SURFACE_TEXT_FILL, maxWidth: contentWidth / 2 - 20 }),
        accessibleName: label,
        accessibleContextResponse: new Utterance({ alert: response }),
        listener,
      });
    const checkButton = button(strings.checkStringProperty, () => model.check(), feedbackProperty);
    const revealButton = button(strings.revealStringProperty, () => model.reveal(), accessibleAnswerProperty);
    model.canCheckProperty.link((canCheck) => {
      checkButton.enabled = canCheck;
    });
    allowRevealProperty?.link((allowReveal) => {
      revealButton.visible = allowReveal;
      if (!allowReveal) {
        model.hideAnswer();
      }
    });

    const content = new VBox({
      align: "left",
      spacing: 8,
      children: [new HBox({ spacing: 10, children: [checkButton, revealButton] }), feedback, answer],
    });
    super(content, {
      minWidth: width,
      maxWidth: width,
      isDisposable: false,
      pdomOrder: [checkButton, revealButton, feedback, answer],
    });
    this.checkButton = checkButton;
    this.revealButton = revealButton;
  }
}
