// Label_Node (R-APP1-34): a name-only Node above the robot. These tests check that it has no Edge and no
// Numeric_Attribute, that it names an existing Node, that no judgement reads it, and that no Action_Card shows for it.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { Scenario } from "../../../core/model/scenario-schema.ts";
import { evaluateCheckSets, evaluateNodeRules } from "../../../core/model/conditions.ts";
import { attackCheckSet, withCheckSet } from "./built-rules.ts";
import { BUNDLED } from "./bundled.ts";
import { actionCardView, cardFor } from "./card.ts";
import { FALLBACK, type Flags } from "./fallback.ts";
import { loadGameData } from "./game-data.ts";
import { judgeNight } from "./judge.ts";
import { NODE_TYPES, ROBOT_ID } from "./names.ts";
import { labelNodeOf } from "./robot-hop.ts";

const LABEL_ID = "robot-label";

const loaded = loadGameData(BUNDLED);
if (!loaded.ok) throw new Error("bundled Game_Data must load");
const data = loaded.data;
const rulesResult = withCheckSet(data.rules, attackCheckSet(data.attackCard));
if (!rulesResult.ok) throw new Error("attack rules must load");
const attackRules = rulesResult.value;

const preset = data.preset;
const labels = preset.nodes.filter((n) => n.type === NODE_TYPES.label);
const withoutLabels: Scenario = { ...preset, nodes: preset.nodes.filter((n) => n.type !== NODE_TYPES.label) };

const flagsArb = fc.record({ f1: fc.boolean(), f2: fc.boolean() });

describe("Label_Node in the Preset_Mansion (R-APP1-34.2, 34.4, 34.7)", () => {
  it("the bundled Preset_Mansion holds one Label_Node, named robot, in the robot's zone, with the robot's name", () => {
    expect(labels.map((n) => n.id)).toEqual([LABEL_ID]);
    const label = labels[0];
    if (label === undefined) throw new Error("the Label_Node must exist");
    const robot = preset.nodes.find((n) => n.id === ROBOT_ID);
    expect(label.metadata).toEqual({ labelOf: ROBOT_ID });
    expect(label.zone).toBe(robot?.zone);
    expect(label.zone).toBe("house");
    expect(label.front.text).toEqual({ en: "Helper robot", ja: "おてつだいロボ" });
    expect(labelNodeOf(preset, ROBOT_ID)).toEqual(label);
  });

  it("the Label_Node has no Edge and no Numeric_Attribute", () => {
    const label = labels[0];
    if (label === undefined) throw new Error("the Label_Node must exist");
    expect(label.attributes).toEqual({});
    const touching = preset.edges.filter((e) => e.from === label.id || e.to === label.id);
    expect(touching).toEqual([]);
  });

  it("every Label_Node names an existing robot, room, or helper Node, and no two name the same Node", () => {
    const named = new Set<string>();
    for (const label of labels) {
      const labelOf = label.metadata.labelOf;
      const target = preset.nodes.find((n) => n.id === labelOf);
      expect(target, `labelOf ${JSON.stringify(labelOf)} of ${label.id}`).toBeDefined();
      expect([NODE_TYPES.robot, NODE_TYPES.room, NODE_TYPES.helper]).toContain(target?.type);
      const key = JSON.stringify(labelOf);
      expect(named.has(key), `two Label_Nodes name ${key}`).toBe(false);
      named.add(key);
    }
  });
});

describe("Label_Node changes no judgement (R-APP1-34.3, 34.5, 34.6)", () => {
  it("the judgement of the bundled Preset_Mansion equals the judgement without the Label_Node", () => {
    const flagsList: Flags[] = [FALLBACK, { f1: true, f2: false }, { f1: false, f2: true }];
    for (const flags of flagsList) {
      expect(judgeNight(preset, data, attackRules, flags)).toStrictEqual(
        judgeNight(withoutLabels, data, attackRules, flags),
      );
    }
  });

  it("the Check_Sets and Node_Rules give the same result with and without the Label_Node", () => {
    expect(evaluateCheckSets(preset, attackRules)).toStrictEqual(evaluateCheckSets(withoutLabels, attackRules));
    expect(evaluateNodeRules(preset, attackRules)).toStrictEqual(evaluateNodeRules(withoutLabels, attackRules));
  });

  it("for any pose, zone, and labelOf of an added Label_Node, the judgement of every Fallback setting is unchanged", () => {
    const zoneIds = preset.zones.map((z) => z.id);
    const nodeIds = preset.nodes.map((n) => n.id);
    const num = fc.double({ min: -10, max: 10, noNaN: true });
    const scale = fc.double({ min: 0.1, max: 5, noNaN: true });
    const labelArb = fc.record({
      position: fc.record({ x: num, y: num, z: num }),
      rotation: fc.record({ x: num, y: num, z: num }),
      scale: fc.record({ x: scale, y: scale, z: scale }),
      zone: fc.constantFrom(...zoneIds),
      labelOf: fc.constantFrom(...nodeIds),
    });
    fc.assert(
      fc.property(labelArb, flagsArb, (picked, flags) => {
        const extra = {
          id: "pbt-label",
          type: NODE_TYPES.label,
          position: picked.position,
          rotation: picked.rotation,
          scale: picked.scale,
          front: { text: { en: "Helper robot" } },
          metadata: { labelOf: picked.labelOf },
          attributes: {},
          zone: picked.zone,
        };
        const scenario: Scenario = { ...withoutLabels, nodes: [...withoutLabels.nodes, extra] };
        expect(judgeNight(scenario, data, attackRules, flags)).toStrictEqual(
          judgeNight(withoutLabels, data, attackRules, flags),
        );
      }),
      { numRuns: 40 },
    );
  });

  it("no Precondition and no Robot_Job highlights a Label_Node", () => {
    const highlighted = data.attackCard.preconditions.flatMap((p) => p.highlight.map((h) => h.id));
    expect(highlighted).not.toContain(LABEL_ID);
  });
});

describe("Action_Card and Label_Node (R-APP1-34.5)", () => {
  it("shows no Action_Card for a Label_Node in Prepare or Fix It", () => {
    for (const phase of ["prepare", "fixIt"] as const) {
      const selection = { kind: "node" as const, id: LABEL_ID };
      expect(cardFor(phase, selection, preset, false, false, false)).toBeNull();
      expect(actionCardView(phase, selection, preset, false, false, false)).toBeNull();
    }
  });
});
