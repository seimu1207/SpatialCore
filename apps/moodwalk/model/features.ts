import type { Fallback } from "./fallback.ts";

/**
 * Feature switches of Moodwalk (R-APP2-24.3, FM8). Each flag decides one feature on its own.
 * `solids`: Solid_Nodes. `elevationField`: the numeric "Elevation" field. `zoneEditing`: Zone
 * selection, move, and height handle (resize needs no flag, FM8).
 */
export type Features = { solids: boolean; elevationField: boolean; zoneEditing: boolean };

/**
 * All flags are off until their own task turns them on, on the branch (tasks 17.10, 19.7, 21.9).
 * `solids` is on from task 17.10 and `elevationField` from task 19.7; checkpoints 18 and 20 turn them back
 * to `false` if the human does not approve.
 */
export const FEATURES: Features = { solids: true, elevationField: true, zoneEditing: false };

/**
 * Applies the straight-line fallback (R-APP2-24.4, FM9). With `fallback.straightLine` set,
 * `elevationField` and `zoneEditing` are off; `solids` keeps its given value. Pure: returns a new object.
 */
export function effectiveFeatures(f: Features, fallback: Fallback): Features {
  if (fallback.straightLine === true) {
    return { solids: f.solids, elevationField: false, zoneEditing: false };
  }
  return { solids: f.solids, elevationField: f.elevationField, zoneEditing: f.zoneEditing };
}
