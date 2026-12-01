import type { Scenario } from "../../model/scenario-schema.ts";
import type { ViewSettings, ZoneFootprint } from "./settings-schema.ts";

/**
 * The footprint of every Zone the View draws, in Zone order (R-VIEW-24.1, FV1, FV2).
 *
 * A Zone with an `area` gets a `rect` from that area. A Zone without one keeps the footprint of its
 * `id` in `settings.zoneFootprints`, unchanged, whatever its kind. A settings footprint whose `id`
 * names no Zone gives no entry. The result is sorted by `order`, then by `id` in code-unit order.
 * The input is never changed. Any exception gives `[]`.
 */
export function effectiveFootprints(scenario: Scenario, settings: Pick<ViewSettings, "zoneFootprints">): ZoneFootprint[] {
  try {
    const byId = new Map<string, ZoneFootprint>();
    for (const footprint of settings.zoneFootprints) {
      if (!byId.has(footprint.id)) byId.set(footprint.id, footprint);
    }
    const zones = [...scenario.zones].sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    const result: ZoneFootprint[] = [];
    for (const zone of zones) {
      if (zone.area !== undefined) {
        const { x, z, width, depth } = zone.area;
        result.push({ kind: "rect", id: zone.id, x, z, width, depth });
        continue;
      }
      const footprint = byId.get(zone.id);
      if (footprint !== undefined) result.push(footprint);
    }
    return result;
  } catch {
    return [];
  }
}
