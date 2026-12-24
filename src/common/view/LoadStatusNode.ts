/**
 * LoadStatusNode.ts
 *
 * The message shown in place of the seismograms while an earthquake's waveforms load,
 * when they could not be loaded, or when the replay is withheld. It is a paragraph in the
 * parallel DOM as well, and each new message is announced.
 */
import { BooleanProperty, DerivedProperty, type TReadOnlyProperty } from "scenerystack/axon";
import { Text } from "scenerystack/scenery";
import { StringManager } from "../../i18n/StringManager.js";
import SeismologyLabColors from "../../SeismologyLabColors.js";
import { STACK } from "../../SeismologyLabConstants.js";
import { BOLD_LABEL_FONT } from "./SeismologyLabFonts.js";

type LoadState = {
  readonly loadingProperty: TReadOnlyProperty<boolean>;
  readonly loadFailedProperty: TReadOnlyProperty<boolean>;
  readonly replayWithheldProperty?: TReadOnlyProperty<boolean>;
};

export class LoadStatusNode extends Text {
  public constructor(state: LoadState, centerY: number) {
    const viewStrings = StringManager.getInstance().getViewStrings();
    const withheldProperty = state.replayWithheldProperty ?? new BooleanProperty(false);
    const messageProperty = new DerivedProperty(
      [
        state.loadingProperty,
        state.loadFailedProperty,
        withheldProperty,
        viewStrings.loadingStringProperty,
        viewStrings.loadFailedStringProperty,
        viewStrings.waves.withheldStringProperty,
      ],
      (loading, failed, withheld, loadingText, failedText, withheldText) =>
        withheld ? withheldText : failed ? failedText : loading ? loadingText : "",
    );
    super(messageProperty, {
      // Keep a PDOM element even while there is no message.
      tagName: "p",
      innerContent: messageProperty,
      font: BOLD_LABEL_FONT,
      fill: SeismologyLabColors.textColorProperty,
      maxWidth: STACK.CHART_WIDTH,
      isDisposable: false,
    });
    this.localBoundsProperty.link(() => {
      this.centerX = STACK.LABEL_WIDTH + STACK.TRAY_WIDTH + STACK.CHART_WIDTH / 2;
      this.centerY = centerY;
    });
    messageProperty.lazyLink((message) => {
      if (message !== "") {
        this.addAccessibleContextResponse(message);
      }
    });
  }
}
