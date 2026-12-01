import type { EditCommand, SingleCommand } from "../../model/commands.ts";
import type { Node, Scenario } from "../../model/scenario-schema.ts";
import type { ZoneFootprint } from "./settings-schema.ts";
import type { CarriedPoses, ZonePreview } from "./zone-preview.ts";
import { rectOf } from "./zone-rect.ts";

/**
 * The Edit_Command that moves one Zone so that its center is `center` (R-VIEW-27.1, 27.3, 27.5, 27.6).
 *
 * The `area` of the Zone is set to the new center with the `width` and `depth` of its Effective_Footprint.
 * Every Carried_Node (every Node whose `zone` is this Zone, visible or not, in `nodes` order) moves by the
 * same offset in `x` and `z`; its `y`, `rotation`, `scale`, and `zone` do not change. The helper does no
 * snapping (R-VIEW-27.11). `footprints` is the result of `effectiveFootprints`.
 *
 * Returns `null` when the Zone has no `rect` footprint, the center is not finite, the center is unchanged,
 * the Zone is unknown, or a moved coordinate is not finite. Otherwise returns the `updateZone` alone when no
 * Node is carried, or a `batch` of the `updateZone` followed by one `updateNode` per Carried_Node.
 */
export function zoneMoveCommand(
  scenario: Scenario,
  footprints: readonly ZoneFootprint[],
  zoneId: string,
  center: { x: number; z: number },
): EditCommand | null {
  const plan = planMove(scenario, footprints, zoneId, center);
  if (plan === null) return null;
  const zoneCommand: SingleCommand = {
    kind: "updateZone",
    id: zoneId,
    changes: { area: { x: center.x, z: center.z, width: plan.width, depth: plan.depth } },
  };
  if (plan.carried.length === 0) return zoneCommand;
  const nodeCommands = plan.carried.map(
    (n): SingleCommand => ({
      kind: "updateNode",
      id: n.id,
      changes: { position: { x: n.position.x + plan.dx, y: n.position.y, z: n.position.z + plan.dz } },
    }),
  );
  return { kind: "batch", commands: [zoneCommand, ...nodeCommands] };
}

/**
 * The preview of the move that `zoneMoveCommand` would make, for the duration of a Gesture (FV11).
 * It is read from the command itself, so the preview and the command cannot differ.
 * Returns `null` exactly when `zoneMoveCommand` returns `null`.
 */
export function zoneMovePreview(
  scenario: Scenario,
  footprints: readonly ZoneFootprint[],
  zoneId: string,
  center: { x: number; z: number },
): { zone: ZonePreview; nodes: CarriedPoses } | null {
  const command = zoneMoveCommand(scenario, footprints, zoneId, center);
  const zone = scenario.zones.find((z) => z.id === zoneId);
  if (command === null || zone === undefined) return null;
  const zoneCommand = command.kind === "batch" ? command.commands[0] : command;
  if (zoneCommand?.kind !== "updateZone" || zoneCommand.changes.area == null) return null;
  const { x, z, width, depth } = zoneCommand.changes.area;
  const nodes = new Map<string, { position: { x: number; y: number; z: number } }>();
  if (command.kind === "batch") {
    for (const c of command.commands) {
      if (c.kind === "updateNode" && c.changes.position !== undefined) nodes.set(c.id, { position: c.changes.position });
    }
  }
  return { zone: { id: zoneId, rect: { x, z, width, depth }, elevation: zone.elevation }, nodes };
}

type MovePlan = { width: number; depth: number; dx: number; dz: number; carried: Node[] };

/** The shared arithmetic of a move. Returns `null` when no command may be built (see `zoneMoveCommand`). */
function planMove(
  scenario: Scenario,
  footprints: readonly ZoneFootprint[],
  zoneId: string,
  center: { x: number; z: number },
): MovePlan | null {
  const fp = footprints.find((f) => f.id === zoneId);
  const rect = fp === undefined ? null : rectOf(fp);
  if (rect === null || !scenario.zones.some((z) => z.id === zoneId)) return null;
  if (!Number.isFinite(center.x) || !Number.isFinite(center.z)) return null;
  if (center.x === rect.x && center.z === rect.z) return null;
  const dx = center.x - rect.x;
  const dz = center.z - rect.z;
  const carried = scenario.nodes.filter((n) => n.zone === zoneId);
  const allFinite = carried.every(
    (n) => Number.isFinite(n.position.x + dx) && Number.isFinite(n.position.z + dz),
  );
  if (!allFinite || !Number.isFinite(dx) || !Number.isFinite(dz)) return null;
  return { width: rect.width, depth: rect.depth, dx, dz, carried };
}
