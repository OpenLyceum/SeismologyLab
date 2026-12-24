/**
 * seismologyLabQueryParameters.ts
 *
 * Sim-specific startup query parameters. This is the single place where every
 * sim-specific query parameter is declared and documented. Public-facing
 * parameters (intended for end users / sharing links) must set `public: true`.
 *
 * ── How to add a query parameter ──────────────────────────────────────────────
 * 1. Add an entry below with a `type`, `defaultValue`, and (if user-facing)
 *    `public: true`. Add `isValidValue` to bound numeric ranges.
 * 2. If it should also be user-editable at runtime, surface it as a preference
 *    in SeismologyLabPreferencesModel (initialize that Property from this query parameter).
 *
 * Usage: append e.g. `?earthquake=napa2014&allowReveal=false` to the sim URL.
 */

import { logGlobal } from "scenerystack/phet-core";
import { QueryStringMachine } from "scenerystack/query-string-machine";
import { catalogEvents } from "../common/data/eventLibrary.js";
import SeismologyLabNamespace from "../SeismologyLabNamespace.js";

const EVENT_KEYS = catalogEvents().map((event) => event.key);

const seismologyLabQueryParameters = QueryStringMachine.getAll({
  /**
   * Whether the Regional and Global screens offer the Reveal answer button. On
   * by default, so a student can check the USGS epicenter, the theoretical
   * arrivals and the best fit after working the problem. Turn it off for a
   * graded lab or a quiz, where Check (which reports only the miss distance)
   * should be the only feedback. The `earthquake` assigned below then goes by a
   * number instead of its name, and Waves (which shows the answer) does not replay
   * it; with no `earthquake`, that applies to all of them. The link itself still
   * holds the event's key. Also a preference (Preferences → Simulation).
   */
  allowReveal: {
    type: "boolean",
    defaultValue: true,
    public: true,
  },

  /**
   * The bundled earthquake to open on, by catalog key (e.g. `napa2014`,
   * `ridgecrest2019`, `tohoku2011`; see `scripts/data/events.json`). The
   * Waves screen and whichever lab screen holds that event (Regional or
   * Global) open on it, and Reset All returns to it; the other lab screen
   * keeps its first event. (With `allowReveal=false`, Waves opens on another
   * event.) Lets a teacher assign one earthquake to the whole
   * class from a single link. Omitted: every screen opens on its first event.
   */
  earthquake: {
    type: "string",
    defaultValue: null,
    isValidValue: (key: string | null) => key === null || EVENT_KEYS.includes(key),
    public: true,
  },
});

SeismologyLabNamespace.register("seismologyLabQueryParameters", seismologyLabQueryParameters);

// Log query parameters (for the console / PhET-iO).
logGlobal("phet.chipper.queryParameters");

export default seismologyLabQueryParameters;
