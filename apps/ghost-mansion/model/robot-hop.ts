// Robot_Hop (R-APP1-33): where the helper robot stands while it works on a Robot_Job. Pure functions only.
// They change the `position` of the Robot_Node and of its Label_Node (R-APP1-34), and nothing else. No judgement reads
// those positions.

import { applyCommand } from "../../../core/model/commands.ts";
import type { RuleOutcome } from "../../../core/model/rule-schema.ts";
import type { Scenario } from "../../../core/model/scenario-schema.ts";
import { NODE_TYPES, ROBOT_ID } from "./names.ts";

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
 * The Label_Node that names `nodeId` (R-APP1-34.2): the Node of type `label` whose `metadata.labelOf` is `nodeId`.
 * Only Robot_Hop and the Mansion_App look a Label_Node up this way. No judgement does (R-APP1-34.3).
 */
export function labelNodeOf(s: Scenario, nodeId: string): SceneNode | undefined {
  return s.nodes.find((n) => n.type === NODE_TYPES.label && n.metadata.labelOf === nodeId);
}

/**
 * The night start state with the `position` of the Robot_Node changed to the stand point beside the Room `roomId`
 * (R-APP1-33.1, 33.2). When a Label_Node names the robot, it moves by the same difference as the robot, so the
 * offset between the two stays as it is in the night start state (R-APP1-33.1, R-APP1-34.2). Each change is one
 * `updateNode` Edit_Command applied by `applyCommand`. `nightStart` is not modified.
 */
export function robotHopScenario(nightStart: Scenario, roomId: string): RuleOutcome<Scenario> {
  const robot = nightStart.nodes.find((n) => n.id === ROBOT_ID);
  const room = nightStart.nodes.find((n) => n.id === roomId);
  if (robot === undefined || room === undefined) {
    return { ok: false, errors: [{ path: "nodes", message: `no robot node or no node ${JSON.stringify(roomId)}` }] };
  }
  const stand = robotStandPoint(robot, room);
  const moved = applyCommand(nightStart, {
    kind: "updateNode",
    id: ROBOT_ID,
    changes: { position: stand },
  });
  if (!moved.ok) return { ok: false, errors: moved.errors };

  const label = labelNodeOf(nightStart, ROBOT_ID);
  if (label === undefined) return { ok: true, value: moved.scenario };
  const shift = {
    x: stand.x - robot.position.x,
    y: stand.y - robot.position.y,
    z: stand.z - robot.position.z,
  };
  const labelled = applyCommand(moved.scenario, {
    kind: "updateNode",
    id: label.id,
    changes: {
      position: {
        x: label.position.x + shift.x,
        y: label.position.y + shift.y,
        z: label.position.z + shift.z,
      },
    },
  });
  return labelled.ok ? { ok: true, value: labelled.scenario } : { ok: false, errors: labelled.errors };
}
