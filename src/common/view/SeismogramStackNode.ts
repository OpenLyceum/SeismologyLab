/**
 * SeismogramStackNode.ts
 *
 * The left column: one SeismogramRowNode per station (nearest first), a shared time
 * axis under the last row, and controls for the common time window (zoom / pan / fit) and
 * the drawing height of the traces, which brings out a P onset much smaller than the S wave.
 * Rows are rebuilt whenever the selected earthquake changes.
 */
import { DerivedProperty, NumberProperty, PatternStringProperty } from "scenerystack/axon";
import { ChartTransform, TickLabelSet, TickMarkSet } from "scenerystack/bamboo";
import { Range } from "scenerystack/dot";
import { Orientation } from "scenerystack/phet-core";
import { HBox, Node, Text } from "scenerystack/scenery";
import { PlusMinusZoomButtonGroup } from "scenerystack/scenery-phet";
import { ArrowButton, RectangularPushButton } from "scenerystack/sun";
import { StringManager } from "../../i18n/StringManager.js";
import SeismologyLabColors, { stationColorProperty } from "../../SeismologyLabColors.js";
import { MAX_ZOOM_LEVEL, STACK } from "../../SeismologyLabConstants.js";
import type { SeismologyLabModel } from "../model/SeismologyLabModel.js";
import type { StationRecord } from "../model/StationRecord.js";
import { FLAT_BUTTON_APPEARANCE_OPTIONS, LIGHT_SURFACE_TEXT_FILL } from "../SeismologyLabButtonOptions.js";
import { fillPattern, formatSeconds, niceTimeSpacing } from "./format.js";
import { LoadStatusNode } from "./LoadStatusNode.js";
import { ROW_PITCH, SeismogramRowNode } from "./SeismogramRowNode.js";
import { LABEL_FONT, SMALL_FONT, TICK_FONT } from "./SeismologyLabFonts.js";

export class SeismogramStackNode extends Node {
  private rows: SeismogramRowNode[] = [];
  private readonly rowLayer = new Node();
  private readonly zoomLevelProperty = new NumberProperty(0, { range: new Range(0, MAX_ZOOM_LEVEL) });
  public readonly controls: Node[];
  private readonly status: LoadStatusNode;

  public constructor(model: SeismologyLabModel) {
    super({ isDisposable: false, x: STACK.X, y: STACK.Y });
    const viewStrings = StringManager.getInstance().getViewStrings();
    const a11yStrings = StringManager.getInstance().getControlA11yStrings();

    // ── Shared time axis, placed under the last row ───────────────────────────
    const axisTransform = new ChartTransform({
      viewWidth: STACK.CHART_WIDTH,
      viewHeight: 1,
      modelXRange: model.timeWindowProperty.value.copy(),
      modelYRange: new Range(0, 1),
    });
    const tickMarks = new TickMarkSet(axisTransform, Orientation.HORIZONTAL, 10, {
      edge: "min",
      stroke: SeismologyLabColors.mutedTextColorProperty,
    });
    const tickLabels = new TickLabelSet(axisTransform, Orientation.HORIZONTAL, 10, {
      edge: "min",
      createLabel: (value: number) =>
        new Text(formatSeconds(value, Number.isInteger(value)), {
          font: TICK_FONT,
          fill: SeismologyLabColors.textColorProperty,
        }),
    });
    const axisTitle = new Text(viewStrings.timeAxisStringProperty, {
      font: SMALL_FONT,
      fill: SeismologyLabColors.mutedTextColorProperty,
      maxWidth: STACK.CHART_WIDTH,
    });
    const axis = new Node({ x: STACK.LABEL_WIDTH + STACK.TRAY_WIDTH, children: [tickMarks, tickLabels, axisTitle] });

    // ── Window controls ───────────────────────────────────────────────────────
    const zoomButtons = new PlusMinusZoomButtonGroup(this.zoomLevelProperty, {
      orientation: "horizontal",
      spacing: 4,
      buttonOptions: { ...FLAT_BUTTON_APPEARANCE_OPTIONS, baseColor: SeismologyLabColors.controlSurfaceColorProperty },
    });
    zoomButtons.accessibleName = a11yStrings.zoomStringProperty;
    const pan = (direction: number) => {
      const full = model.fullTimeWindow;
      const window = model.timeWindowProperty.value;
      const shift = direction * 0.25 * window.getLength();
      const min = Math.max(full.min, Math.min(full.max - window.getLength(), window.min + shift));
      model.timeWindowProperty.value = new Range(min, min + window.getLength());
    };
    const arrowOptions = {
      ...FLAT_BUTTON_APPEARANCE_OPTIONS,
      baseColor: SeismologyLabColors.controlSurfaceColorProperty,
      arrowFill: LIGHT_SURFACE_TEXT_FILL,
      arrowHeight: 12,
      arrowWidth: 12,
    };
    const earlierButton = new ArrowButton("left", () => pan(-1), {
      ...arrowOptions,
      accessibleName: a11yStrings.earlierStringProperty,
    });
    const laterButton = new ArrowButton("right", () => pan(1), {
      ...arrowOptions,
      accessibleName: a11yStrings.laterStringProperty,
    });
    const fitButton = new RectangularPushButton({
      accessibleName: a11yStrings.fitStringProperty,
      ...FLAT_BUTTON_APPEARANCE_OPTIONS,
      baseColor: SeismologyLabColors.controlSurfaceColorProperty,
      content: new Text(a11yStrings.fitStringProperty, {
        font: LABEL_FONT,
        fill: LIGHT_SURFACE_TEXT_FILL,
        maxWidth: 160,
      }),
      listener: () => {
        this.zoomLevelProperty.value = 0;
        model.timeWindowProperty.value = model.fullTimeWindow;
      },
    });
    const gainProperty = new DerivedProperty([model.traceGainLevelProperty], (level) => 2 ** level);
    const gainButtons = new PlusMinusZoomButtonGroup(model.traceGainLevelProperty, {
      orientation: "horizontal",
      spacing: 4,
      buttonOptions: { ...FLAT_BUTTON_APPEARANCE_OPTIONS, baseColor: SeismologyLabColors.controlSurfaceColorProperty },
      accessibleNameZoomIn: a11yStrings.traceGainIncreaseStringProperty,
      accessibleNameZoomOut: a11yStrings.traceGainDecreaseStringProperty,
    });
    gainButtons.accessibleName = a11yStrings.traceGainStringProperty;
    for (const button of [gainButtons.zoomOutButton, gainButtons.zoomInButton]) {
      button.addListener(() =>
        gainButtons.addAccessibleContextResponse(
          fillPattern(a11yStrings.traceGainResponseStringProperty.value, { gain: gainProperty.value }),
        ),
      );
    }
    const gainLabel = new Text(new PatternStringProperty(viewStrings.traceGainStringProperty, { gain: gainProperty }), {
      font: LABEL_FONT,
      fill: SeismologyLabColors.textColorProperty,
      maxWidth: 62,
    });
    const controlBar = new HBox({
      spacing: 8,
      children: [zoomButtons, earlierButton, laterButton, fitButton, gainButtons, gainLabel],
    });
    this.controls = [zoomButtons, earlierButton, laterButton, fitButton, gainButtons];

    // ── Loading / failure message while an event's waveforms are fetched ─────
    this.status = new LoadStatusNode(model, (6 * ROW_PITCH) / 2);

    this.children = [this.rowLayer, axis, controlBar, this.status];

    // Zoom keeps the window centre, clamped inside the record.
    this.zoomLevelProperty.lazyLink((zoom) => {
      const full = model.fullTimeWindow;
      const width = full.getLength() / 2 ** zoom;
      const center = model.timeWindowProperty.value.getCenter();
      const min = Math.max(full.min, Math.min(full.max - width, center - width / 2));
      model.timeWindowProperty.value = new Range(min, min + width);
    });

    model.timeWindowProperty.link((window) => {
      axisTransform.setModelXRange(window.copy());
      const spacing = niceTimeSpacing(window.getLength());
      tickMarks.setSpacing(spacing);
      tickLabels.setSpacing(spacing);
      earlierButton.enabled = window.min > model.fullTimeWindow.min + 1e-6;
      laterButton.enabled = window.max < model.fullTimeWindow.max - 1e-6;
    });

    model.stationsProperty.link((records) => {
      this.rebuild(records, model);
      // While no records are loaded, the axis and its controls have nothing to act on.
      const hasRecords = records.length > 0;
      axis.visible = hasRecords;
      controlBar.visible = hasRecords;
      const bottom = model.eventProperty.value.stations.length * ROW_PITCH - STACK.ROW_SPACING;
      axis.y = bottom;
      axisTitle.centerX = STACK.CHART_WIDTH / 2;
      axisTitle.top = 16;
      controlBar.left = STACK.LABEL_WIDTH + STACK.TRAY_WIDTH;
      controlBar.top = bottom + 38;
      this.zoomLevelProperty.reset();
    });
  }

  private rebuild(records: readonly StationRecord[], model: SeismologyLabModel): void {
    const old = this.rows;
    this.rows = records.map((record, index) => {
      const row = new SeismogramRowNode(record, model, stationColorProperty(index));
      row.y = index * ROW_PITCH;
      return row;
    });
    this.rowLayer.children = this.rows;
    for (const row of old) {
      row.dispose();
    }
    this.pdomOrderChanged();
  }

  /** The load status, then each row's readout and P and S markers, nearest station first. */
  public get recordNodes(): Node[] {
    return [this.status, ...this.rows.flatMap((row) => row.traversalNodes)];
  }

  /** Lets the screen view refresh its traversal order after a rebuild. */
  public onRowsChanged: () => void = () => undefined;

  private pdomOrderChanged(): void {
    this.onRowsChanged();
  }

  public reset(): void {
    this.zoomLevelProperty.reset();
  }
}
