/**
 * AnswerPolicy.ts
 *
 * Which earthquakes' answers the sim must keep to itself. While Reveal is not allowed
 * (a graded lab or a quiz), the assigned earthquake is withheld: its name is replaced by a
 * number and the Waves screen does not replay it, because the replay shows the epicenter,
 * the distances and every arrival. When no earthquake is assigned, any of them could be the
 * graded one, so all are withheld.
 */
import { BooleanProperty, type TReadOnlyProperty } from "scenerystack/axon";
import type { SeismicEventSummary } from "../data/dataTypes.js";

export class AnswerPolicy {
  public readonly allowRevealProperty: TReadOnlyProperty<boolean>;
  private readonly assignedEventKey: string | null;

  /** @param assignedEventKey - catalog key of the assigned earthquake (`?earthquake=`), or null */
  public constructor(
    allowRevealProperty: TReadOnlyProperty<boolean> = new BooleanProperty(true),
    assignedEventKey: string | null = null,
  ) {
    this.allowRevealProperty = allowRevealProperty;
    this.assignedEventKey = assignedEventKey;
  }

  /** Whether this earthquake's answer must not be shown now. */
  public withholds(event: SeismicEventSummary): boolean {
    return !this.allowRevealProperty.value && (this.assignedEventKey === null || this.assignedEventKey === event.key);
  }
}
