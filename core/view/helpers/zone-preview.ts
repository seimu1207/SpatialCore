import type { Zone } from "../../model/scenario-schema.ts";
import type { ZoneFootprint } from "./settings-schema.ts";
import type { Rect } from "./zone-rect.ts";

/** The rectangle and elevation a Zone Gesture shows before it is released (FV11). Not in the History. */
export type ZonePreview = { id: string; rect: Rect; elevation: number };

/** The poses of the Carried_Nodes of a Zone during a Gesture, keyed by Node id. Only `position` changes. */
export type CarriedPoses = ReadonlyMap<string, { position: { x: number; y: number; z: number } }>;

/** Footprints with the entry of `p.id` replaced by the previewed rectangle. `null` gives a copy unchanged. */
export function previewFootprints(footprints: readonly ZoneFootprint[], p: ZonePreview | null): ZoneFootprint[] {
  if (p === null) return [...footprints];
  return footprints.map((fp): ZoneFootprint => {
    if (fp.id !== p.id) return fp;
    return { kind: "rect", id: p.id, x: p.rect.x, z: p.rect.z, width: p.rect.width, depth: p.rect.depth };
  });
}

/** Zones with the elevation of `p.id` replaced by the previewed elevation. `null` gives a copy unchanged. */
export function previewZones(zones: readonly Zone[], p: ZonePreview | null): Zone[] {
  if (p === null) return [...zones];
  return zones.map((zone) => (zone.id === p.id ? { ...zone, elevation: p.elevation } : zone));
}
