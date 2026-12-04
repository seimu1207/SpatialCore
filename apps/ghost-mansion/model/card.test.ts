import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { Scenario } from "../../../core/model/scenario-schema.ts";
import { BUNDLED } from "./bundled.ts";
import { actionCardView, cardFor, isRobotReadText, keyChoiceRows } from "./card.ts";
import { controlsFor, type ControlsSelection } from "./controls.ts";
import { loadGameData } from "./game-data.ts";
import { ATTRIBUTES, EDGE_TYPES, NODE_TYPES, ROBOT_ID } from "./names.ts";
import type { Phase } from "./phase.ts";
import { PHASE_ORDER } from "./guidance.ts";

const loaded = loadGameData(BUNDLED);
if (!loaded.ok) throw new Error("bundled Game_Data must load");
const preset: Scenario = loaded.data.preset;
const preconditionCount = loaded.data.attackCard.preconditions.length;

// The preset with the Robot stopped (Fix It "stop the robot" is then not offered).
const stoppedRobot: Scenario = {
  ...preset,
  nodes: preset.nodes.map((n) =>
    n.id === ROBOT_ID ? { ...n, attributes: { ...n.attributes, [ATTRIBUTES.stopped]: 1 } } : n,
  ),
};

// The preset with the letter "page" marked "don't read" (the Robot no longer reads it).
const dontRead: Scenario = {
  ...preset,
  edges: preset.edges.map((e) =>
    e.type === EDGE_TYPES.reads && e.from === ROBOT_ID && e.to === "page" ? { ...e, type: EDGE_TYPES.noRead } : e,
  ),
};

const selectionArb: fc.Arbitrary<ControlsSelection> = fc.option(
  fc.oneof(
    fc.record({ kind: fc.constant("node" as const), id: fc.constantFrom(...preset.nodes.map((n) => n.id)) }),
    fc.record({ kind: fc.constant("edge" as const), id: fc.constantFrom(...preset.edges.map((e) => e.id)) }),
    fc.record({ kind: fc.constant("zone" as const), id: fc.constantFrom(...preset.zones.map((z) => z.id)) }),
  ),
  { nil: null },
);

const scenarioArb = fc.constantFrom(preset, stoppedRobot, dontRead);

function isAnswer(s: Scenario, selection: ControlsSelection): boolean {
  if (selection === null || selection.kind !== "node") return false;
  return s.nodes.find((n) => n.id === selection.id)?.type === NODE_TYPES.answer;
}

describe("cardFor (P-APP1-17, R-APP1-27.1, 27.2)", () => {
  // Feature: app-ghost-mansion, Property 17: P-APP1-17 action card agrees with the controls
  it("P-APP1-17 offers only controls that are shown and enabled, and agrees with controlsFor on the selection rows", () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...PHASE_ORDER),
        selectionArb,
        scenarioArb,
        fc.boolean(),
        fc.boolean(),
        fc.boolean(),
        (phase: Phase, selection, s, connectOn, replaying, fallbackF1) => {
          const card = cardFor(phase, selection, s, connectOn, replaying, fallbackF1);
          const controls = controlsFor({
            phase,
            selection,
            scenario: s,
            connectOn,
            sampleShown: 0,
            preconditionCount,
            replaying,
            fallbackF1,
          });
          for (const id of card ?? []) {
            expect(controls[id].shown, id).toBe(true);
            expect(controls[id].enabled, id).toBe(true);
          }
          if (replaying || connectOn || selection === null || (phase !== "prepare" && phase !== "fixIt")) {
            expect(card).toBeNull();
          }
          if (!connectOn && !replaying) {
            for (const id of ["keyPlain", "keyBell", "keyNone", "dontRead", "stopRobot", "cutKey"] as const) {
              expect((card ?? []).includes(id), id).toBe(controls[id].enabled);
            }
            expect((card ?? []).includes("connectSource")).toBe(
              phase === "prepare" && !fallbackF1 && isAnswer(s, selection),
            );
          }
        },
      ),
      { numRuns: 300 },
    );
  });

  it("gives the three Key_Choices for a Key_Edge in prepare, and the cut for a Key_Edge in Fix It", () => {
    const key = { kind: "edge" as const, id: "k-photos" };
    expect(cardFor("prepare", key, preset, false, false, false)).toEqual(["keyPlain", "keyBell", "keyNone"]);
    expect(cardFor("fixIt", key, preset, false, false, false)).toEqual(["cutKey"]);
  });

  it("gives don't read for a letter the Robot reads, and nothing once the Dont_Read_Mark changed it", () => {
    const letter = { kind: "node" as const, id: "page" };
    expect(cardFor("prepare", letter, preset, false, false, false)).toEqual(["dontRead"]);
    expect(cardFor("prepare", letter, dontRead, false, false, false)).toBeNull();
  });

  it("gives connect source for an answer, hidden under Fallback_F1", () => {
    const answer = { kind: "node" as const, id: "answer" };
    expect(cardFor("prepare", answer, preset, false, false, false)).toEqual(["connectSource"]);
    expect(cardFor("prepare", answer, preset, false, false, true)).toBeNull();
  });

  it("gives stop the robot only while the Robot runs", () => {
    const robot = { kind: "node" as const, id: ROBOT_ID };
    expect(cardFor("fixIt", robot, preset, false, false, false)).toEqual(["stopRobot"]);
    expect(cardFor("fixIt", robot, stoppedRobot, false, false, false)).toBeNull();
  });

  it("shows nothing while Connect_Mode is on, while a replay runs, or with no Selection", () => {
    const key = { kind: "edge" as const, id: "k-photos" };
    expect(cardFor("prepare", key, preset, true, false, false)).toBeNull();
    expect(cardFor("prepare", key, preset, false, true, false)).toBeNull();
    expect(cardFor("prepare", null, preset, false, false, false)).toBeNull();
  });
});

describe("keyChoiceRows (R-APP1-27.2, 44)", () => {
  it("marks the current Key_Choice of the Key_Edge", () => {
    const plain = keyChoiceRows(preset, "k-photos");
    expect(plain.map((r) => [r.id, r.current])).toEqual([
      ["keyPlain", true],
      ["keyBell", false],
      ["keyNone", false],
    ]);
    const bell = keyChoiceRows(preset, "k-diary");
    expect(bell.find((r) => r.id === "keyBell")?.current).toBe(true);
  });

  it("gives a label and a one-line note in English and Japanese, each note at most 90 characters", () => {
    for (const row of keyChoiceRows(preset, "k-photos")) {
      expect(row.label.en.length).toBeGreaterThan(0);
      expect(row.note.en.length).toBeGreaterThan(0);
      expect(row.note.en.length).toBeLessThanOrEqual(90);
      expect(row.note.ja ?? "").not.toBe("");
    }
  });
});

describe("isRobotReadText and actionCardView", () => {
  it("finds the letter the Robot reads, and not after the Dont_Read_Mark", () => {
    expect(isRobotReadText(preset, "page")).toBe(true);
    expect(isRobotReadText(preset, "photos")).toBe(false);
    expect(isRobotReadText(dontRead, "page")).toBe(false);
  });

  it("names a key by the Node it opens, and a Node by its name", () => {
    const key = actionCardView("prepare", { kind: "edge", id: "k-photos" }, preset, false, false, false);
    expect(key?.title.en).toBe("Key to Photo album");
    expect(key?.keyRows).toHaveLength(3);
    const letter = actionCardView("prepare", { kind: "node", id: "page" }, preset, false, false, false);
    expect(letter?.keyRows).toEqual([]);
    expect(letter?.actions).toEqual(["dontRead"]);
    expect(actionCardView("prepare", null, preset, false, false, false)).toBeNull();
  });
});
