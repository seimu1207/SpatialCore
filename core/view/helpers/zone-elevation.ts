import type { EditCommand, SingleCommand } from "../../model/commands.ts";
import type { Scenario } from "../../model/scenario-schema.ts";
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
