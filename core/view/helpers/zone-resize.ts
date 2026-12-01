import type { EditCommand } from "../../model/commands.ts";
import type { Scenario } from "../../model/scenario-schema.ts";
import type { ZoneFootprint } from "./settings-schema.ts";
import { type Corner, type Pt, rectOf, resizedRect } from "./zone-rect.ts";

/**
 * The Edit_Command that resizes one Zone from a corner (R-VIEW-28.1, 28.8). `cornerPoint` is the confirmed corner,
 * already snapped by the Gesture; this helper applies only the minimum size and does no snapping. It returns one
 * `updateZone` with the whole new `area` and changes no Node. It returns `null` when the Zone is unknown, its
 * footprint is not a `rect`, or nothing changes. `footprints` is the result of `effectiveFootprints`.
 */
export function zoneResizeCommand(
  scenario: Scenario,
  footprints: readonly ZoneFootprint[],
  zoneId: string,
  corner: Corner,
  cornerPoint: Pt,
  minSize: number,
): EditCommand | null {
  const footprint = footprints.find((f) => f.id === zoneId);
  const rect = footprint === undefined ? null : rectOf(footprint);
  if (rect === null || !scenario.zones.some((z) => z.id === zoneId)) return null;
  const next = resizedRect(rect, corner, cornerPoint, minSize);
  if (next.x === rect.x && next.z === rect.z && next.width === rect.width && next.depth === rect.depth) return null;
  return {
    kind: "updateZone",
    id: zoneId,
    changes: { area: { x: next.x, z: next.z, width: next.width, depth: next.depth } },
  };
}