/** Linked_Timeline of Moodwalk (design.md "Linked_Timeline", M11): one step per Zone, fog on step 0. */
import { sortUniqueEffects } from "../../../core/model/effects.ts";
import type { EffectRequest, RuleOutcome, Timeline } from "../../../core/model/rule-schema.ts";
import type { Scenario } from "../../../core/model/scenario-schema.ts";
import { createTimeline, timelineFromZones } from "../../../core/model/timeline.ts";
import { buildZoneWaypoints } from "../../../core/view/helpers/camera-path.ts";
import type { ZoneFootprint } from "../../../core/view/helpers/settings-schema.ts";
import { EYE_HEIGHT } from "./names.ts";

/** `timelineFromZones` with the sorted Mood_Effects in the `effects` of step 0. Never throws. */
export function linkedTimeline(
  scenario: Scenario,
  effects: readonly EffectRequest[],
): RuleOutcome<Timeline> {
  try {
    const base = timelineFromZones(scenario);
    if (!base.ok) return base;
    const sorted = sortUniqueEffects(effects);
    const steps = base.value.steps.map((step, i) => ({
      ...step,
      effects: i === 0 ? sorted : [],
    }));
    return createTimeline(steps);
  } catch {
    return { ok: false, errors: [{ path: "timeline", message: "the linked timeline could not be built" }] };
  }
}

/** Why the walkthrough can or cannot start (R-APP2-12.9, R-APP2-21.2). */
export type WalkReason = "ok" | "few-zones" | "no-footprint" | "same-place";

/**
 * `"few-zones"` with fewer than 2 Zones; `"no-footprint"` when a Zone has no footprint;
 * `"same-place"` when `buildZoneWaypoints` with the eye height does not succeed; otherwise `"ok"`.
 * An unexpected exception gives `"same-place"`, so "Start walkthrough" stays disabled. Never throws.
 */
export function walkCheck(scenario: Scenario, footprints: readonly ZoneFootprint[]): WalkReason {
  try {
    if (scenario.zones.length < 2) return "few-zones";
    const ids = new Set(footprints.map((f) => f.id));
    if (!scenario.zones.every((z) => ids.has(z.id))) return "no-footprint";
    return buildZoneWaypoints(scenario, footprints, EYE_HEIGHT).ok ? "ok" : "same-place";
  } catch {
    return "same-place";
  }
}

/** True exactly when `walkCheck` gives `"ok"` (R-APP2-12.9, R-APP2-21.2). */
export function canWalk(scenario: Scenario, footprints: readonly ZoneFootprint[]): boolean {
  return walkCheck(scenario, footprints) === "ok";
}
