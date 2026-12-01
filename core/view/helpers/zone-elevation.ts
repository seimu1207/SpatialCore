import type { EditCommand, SingleCommand } from "../../model/commands.ts";
import type { Scenario } from "../../model/scenario-schema.ts";
import type { ZoneFootprint } from "./settings-schema.ts";
import type { CarriedPoses, ZonePreview } from "./zone-preview.ts";
import { rectOf } from "./zone-rect.ts";
/**
 * The Edit_Command that sets the `elevation` of one Zone (R-VIEW-29.3, R-VIEW-29.5).
 *
 * Every Node whose `zone` is this Zone (the Carried_Nodes, visible or not) moves up or down by the
 * same offset, so the Carried_Nodes keep their place on the floor. Each Carried_Node keeps its `x`,
 * `z`, `rotation`, `scale`, and `zone`. The helper does no snapping (R-VIEW-29.7).
 *
 * Returns `null` when nothing would change: the `elevation` is not finite, the Zone is unknown, or
 * the `elevation` equals the stored one. It also returns `null` when a Carried_Node's shifted `y` is
 * not finite (the sum overflows the largest double), because the Command_Applier would reject the batch.
 * Otherwise returns the `updateZone` alone when no Node is carried, or a `batch` of the `updateZone`
 * followed by one `updateNode` per Carried_Node in the order of the `nodes` list.
 */
export function zoneElevationCommand(scenario: Scenario, zoneId: string, elevation: number): EditCommand | null {
  if (!Number.isFinite(elevation)) return null;
  const zone = scenario.zones.find((z) => z.id === zoneId);
  if (zone === undefined || elevation === zone.elevation) return null;
  const zoneCommand: SingleCommand = { kind: "updateZone", id: zoneId, changes: { elevation } };
  const dy = elevation - zone.elevation;
  const carried = scenario.nodes.filter((n) => n.zone === zoneId);
  if (carried.length === 0) return zoneCommand;
  const moved = carried.map((n) => ({ id: n.id, x: n.position.x, y: n.position.y + dy, z: n.position.z }));
  if (!moved.every((m) => Number.isFinite(m.y))) return null;
  const nodeCommands = moved.map(
    (m): SingleCommand => ({
      kind: "updateNode",
      id: m.id,
      changes: { position: { x: m.x, y: m.y, z: m.z } },
    }),
  );
  return { kind: "batch", commands: [zoneCommand, ...nodeCommands] };
}

/**
 * The preview of the height change that `zoneElevationCommand` would make, for the duration of a Gesture (FV11).
 * It is read from the command, so the preview and the command cannot differ (R-VIEW-29.4).
 * The Zone must have a `rect` footprint, because the preview draws its rectangle. Returns `null` when
 * the command is `null`, the Zone is unknown, or its footprint is not a `rect`.
 */
export function zoneElevationPreview(
  scenario: Scenario,
  footprints: readonly ZoneFootprint[],
  zoneId: string,
  elevation: number,
): { zone: ZonePreview; nodes: CarriedPoses } | null {
  const command = zoneElevationCommand(scenario, zoneId, elevation);
  const fp = footprints.find((f) => f.id === zoneId);
  const rect = fp === undefined ? null : rectOf(fp);
  if (command === null || rect === null) return null;
  const zoneCommand = command.kind === "batch" ? command.commands[0] : command;
  if (zoneCommand?.kind !== "updateZone" || zoneCommand.changes.elevation === undefined) return null;
  const nodes = new Map<string, { position: { x: number; y: number; z: number } }>();
  if (command.kind === "batch") {
    for (const c of command.commands) {
      if (c.kind === "updateNode" && c.changes.position !== undefined) nodes.set(c.id, { position: c.changes.position });
    }
  }
  return { zone: { id: zoneId, rect, elevation: zoneCommand.changes.elevation }, nodes };
}