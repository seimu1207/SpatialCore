import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { Scenario } from "../../../core/model/scenario-schema.ts";
import { attackCheckSet, withCheckSet } from "./built-rules.ts";
import { BUNDLED } from "./bundled.ts";
import { loadGameData } from "./game-data.ts";
import type { Flags } from "./fallback.ts";
import { judgeNight } from "./judge.ts";
import { labelNodeOf, robotHopScenario, robotStandPoint, ROBOT_STAND_DISTANCE } from "./robot-hop.ts";
import { ROBOT_ID } from "./names.ts";

const loaded = loadGameData(BUNDLED);
if (!loaded.ok) throw new Error("bundled Game_Data must load");
const data = loaded.data;
const rulesResult = withCheckSet(data.rules, attackCheckSet(data.attackCard));
if (!rulesResult.ok) throw new Error("attack rules must load");
const attackRules = rulesResult.value;
const none: Flags = { f1: false, f2: false };

function nodeById(s: Scenario, id: string) {
  const n = s.nodes.find((node) => node.id === id);
  if (n === undefined) throw new Error(`no node ${id}`);
  return n;
}

const robotHome = nodeById(data.preset, ROBOT_ID);
const rooms = data.jobs.jobs.map((job) => job.room);

describe("robotStandPoint (R-APP1-33.3)", () => {
  it("is the same point for the same arguments, at the target's y and a fixed distance from it", () => {
    for (const roomId of rooms) {
      const room = nodeById(data.preset, roomId);
      const first = robotStandPoint(robotHome, room);
      expect(robotStandPoint(robotHome, room)).toEqual(first);
      expect(first.y).toBe(room.position.y);
      const d = Math.hypot(first.x - room.position.x, first.z - room.position.z);
      expect(d).toBeCloseTo(ROBOT_STAND_DISTANCE, 9);
    }
  });

  it("points from the target toward the robot's Home_Pose", () => {
    for (const roomId of rooms) {
      const room = nodeById(data.preset, roomId);
      const point = robotStandPoint(robotHome, room);
      const toPoint = { x: point.x - room.position.x, z: point.z - room.position.z };
      const toHome = { x: robotHome.position.x - room.position.x, z: robotHome.position.z - room.position.z };
      expect(toPoint.x * toHome.x + toPoint.z * toHome.z).toBeGreaterThan(0);
    }
  });

  it("uses +z when the Home_Pose is exactly over the target on the floor", () => {
    const room = { ...nodeById(data.preset, rooms[0] ?? ""), position: { x: 1, y: 0.5, z: -2 } };
    const home = { ...robotHome, position: { x: 1, y: 3, z: -2 } };
    expect(robotStandPoint(home, room)).toEqual({ x: 1, y: 0.5, z: -2 + ROBOT_STAND_DISTANCE });
  });
});

describe("robotHopScenario (R-APP1-33.1, 33.2)", () => {
  it("changes only the position of the Robot_Node (to the stand point of the room) and of its Label_Node", () => {
    const labelId = labelNodeOf(data.preset, ROBOT_ID)?.id;
    expect(labelId).toBe("robot-label");
    for (const roomId of rooms) {
      const hop = robotHopScenario(data.preset, roomId);
      if (!hop.ok) throw new Error("hop expected");
      const room = nodeById(data.preset, roomId);
      expect(nodeById(hop.value, ROBOT_ID).position).toEqual(robotStandPoint(robotHome, room));
      expect({ ...hop.value, nodes: [] }).toEqual({ ...data.preset, nodes: [] });
      for (const node of data.preset.nodes) {
        if (node.id === ROBOT_ID || node.id === labelId) {
          expect({ ...nodeById(hop.value, node.id), position: undefined }).toEqual({ ...node, position: undefined });
        } else {
          expect(nodeById(hop.value, node.id)).toEqual(node);
        }
      }
    }
  });
  it("moves the Label_Node by the same difference as the robot, so the offset between them stays (R-APP1-34.2)", () => {
    const label = nodeById(data.preset, "robot-label");
    const presetOffset = {
      x: label.position.x - robotHome.position.x,
      y: label.position.y - robotHome.position.y,
      z: label.position.z - robotHome.position.z,
    };
    expect(presetOffset.y).toBeCloseTo(1.5, 9);
    for (const roomId of rooms) {
      const hop = robotHopScenario(data.preset, roomId);
      if (!hop.ok) throw new Error("hop expected");
      const robotAfter = nodeById(hop.value, ROBOT_ID).position;
      const labelAfter = nodeById(hop.value, "robot-label").position;
      expect(labelAfter.x - robotAfter.x).toBeCloseTo(presetOffset.x, 9);
      expect(labelAfter.y - robotAfter.y).toBeCloseTo(presetOffset.y, 9);
      expect(labelAfter.z - robotAfter.z).toBeCloseTo(presetOffset.z, 9);
    }
  });
  it("hops the robot alone when no Label_Node names it", () => {
    const withoutLabel: Scenario = { ...data.preset, nodes: data.preset.nodes.filter((n) => n.id !== "robot-label") };
    for (const roomId of rooms) {
      const hop = robotHopScenario(withoutLabel, roomId);
      if (!hop.ok) throw new Error("hop expected");
      expect(hop.value.nodes.length).toBe(withoutLabel.nodes.length);
      expect(nodeById(hop.value, ROBOT_ID).position).toEqual(robotStandPoint(robotHome, nodeById(withoutLabel, roomId)));
    }
  });

  it("does not modify the scenario it is given", () => {
    const before = structuredClone(data.preset);
    for (const roomId of rooms) robotHopScenario(data.preset, roomId);
    expect(data.preset).toEqual(before);
  });

  it("fails for a room that is not in the scenario", () => {
    const hop = robotHopScenario(data.preset, "no-such-room");
    expect(hop.ok).toBe(false);
  });
});

describe("Robot_Hop changes no judgement (P-APP1-18 (b), judgement part)", () => {
  const positionArb = fc.record({
    x: fc.double({ min: -20, max: 20, noNaN: true }),
    y: fc.double({ min: -5, max: 5, noNaN: true }),
    z: fc.double({ min: -20, max: 20, noNaN: true }),
  });

  it("for any robot position in the night start state, the judgement of each hop equals that of the start state", () => {
    fc.assert(
      fc.property(positionArb, (position) => {
        const start: Scenario = {
          ...data.preset,
          nodes: data.preset.nodes.map((n) => (n.id === ROBOT_ID ? { ...n, position } : n)),
        };
        const expected = judgeNight(start, data, attackRules, none);
        for (const roomId of rooms) {
          const hop = robotHopScenario(start, roomId);
          if (!hop.ok) throw new Error("hop expected");
          expect(judgeNight(hop.value, data, attackRules, none)).toStrictEqual(expected);
        }
      }),
      { numRuns: 25 },
    );
  });
});
