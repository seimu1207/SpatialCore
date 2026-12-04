// Robot_Hop (R-APP1-33): where the helper robot stands while it works on a Robot_Job. Pure functions only.
// They change the `position` of the Robot_Node and nothing else, and no judgement reads that position.

import { applyCommand } from "../../../core/model/commands.ts";
import type { RuleOutcome } from "../../../core/model/rule-schema.ts";
import type { Scenario } from "../../../core/model/scenario-schema.ts";
import { ROBOT_ID } from "./names.ts";

type SceneNode = Scenario["nodes"][number];
type Vec3 = SceneNode["position"];

/**
 * Distance from the target Node to the robot's stand point (R-APP1-33.3). It is the half width of a Room panel at the
 * largest Room scale (1.6 × 1.4 / 2 = 1.12) plus the half width of the robot panel (1.6 × 1 / 2 = 0.8), with
 * `BASE_WIDTH` 1.6 copied from `core/view/scene/node-panel.tsx`, rounded up to 2 so that the panels do not overlap.
 */
export const ROBOT_STAND_DISTANCE = 2;

/**
 * The point beside `target` where the robot stands: `ROBOT_STAND_DISTANCE` from the target, in the direction of the
 * robot's Home_Pose (`robot`, the Robot_Node of the night start state), at the same `y` as the target. When the Home_Pose
 * is exactly over the target on the floor, the direction is +z. Depends only on its arguments.
 */
export function robotStandPoint(robot: SceneNode, target: SceneNode): Vec3 {
  const dx = robot.position.x - target.position.x;
  const dz = robot.position.z - target.position.z;
  const length = Math.hypot(dx, dz);
  const ux = length === 0 ? 0 : dx / length;
  const uz = length === 0 ? 1 : dz / length;
  return {
    x: target.position.x + ux * ROBOT_STAND_DISTANCE,
    y: target.position.y,
    z: target.position.z + uz * ROBOT_STAND_DISTANCE,
  };
}

/**
 * The night start state with only the `position` of the Robot_Node changed to the stand point beside the Room
 * `roomId` (R-APP1-33.1, 33.2). The change is one `updateNode` Edit_Command applied by `applyCommand`. `nightStart`
 * is not modified.
 */
export function robotHopScenario(nightStart: Scenario, roomId: string): RuleOutcome<Scenario> {
  const robot = nightStart.nodes.find((n) => n.id === ROBOT_ID);
  const room = nightStart.nodes.find((n) => n.id === roomId);
  if (robot === undefined || room === undefined) {
    return { ok: false, errors: [{ path: "nodes", message: `no robot node or no node ${JSON.stringify(roomId)}` }] };
  }
  const applied = applyCommand(nightStart, {
    kind: "updateNode",
    id: ROBOT_ID,
    changes: { position: robotStandPoint(robot, room) },
  });
  return applied.ok ? { ok: true, value: applied.scenario } : { ok: false, errors: applied.errors };
}
