import type { ZoneFootprint } from "./settings-schema.ts";
import { rectOf } from "./zone-rect.ts";

/**
 * The visible Zone ids that can be selected in Zone_Editing: those whose footprint is a `rect` (R-VIEW-26.1).
 * The order is the order of `visibleZoneIds`. A `ring` footprint is never selectable. Never throws.
 */
export function selectableZoneIds(visibleZoneIds: readonly string[], footprints: readonly ZoneFootprint[]): string[] {
  try {
    const firstById = new Map<string, ZoneFootprint>();
    for (const fp of footprints) {
      if (!firstById.has(fp.id)) firstById.set(fp.id, fp);
    }
    return visibleZoneIds.filter((id) => {
      const fp = firstById.get(id);
      return fp !== undefined && rectOf(fp) !== null;
    });
  } catch {
    return [];
  }
}
