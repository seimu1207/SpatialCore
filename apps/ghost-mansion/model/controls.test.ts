import { describe, expect, it } from "vitest";
import type { Scenario } from "../../../core/model/scenario-schema.ts";
import { actionCardView } from "./card.ts";
import { BUNDLED } from "./bundled.ts";
import {
  CONTROL_IDS,
  controlsFor,
  type ControlId,
  type ControlsInput,
  type ControlsSelection,
} from "./controls.ts";
import { countButtons } from "./guidance.ts";
import { loadGameData } from "./game-data.ts";
import type { Phase } from "./phase.ts";

const loaded = loadGameData(BUNDLED);
if (!loaded.ok) throw new Error("bundled Game_Data must load");
const preset: Scenario = loaded.data.preset;

function input(phase: Phase, over: Partial<ControlsInput> = {}): ControlsInput {
  return {
    phase,
    selection: null,
    scenario: preset,
    connectOn: false,
    sampleShown: 0,
    preconditionCount: 3,
    replaying: false,
    ...over,
  };
}

describe("controlsFor", () => {
  it("Key_Choice is disabled without a Key_Edge selection and enabled with one (4.6, 14.2)", () => {
    const none = controlsFor(input("prepare"));
    const node = controlsFor(input("prepare", { selection: { kind: "node", id: "robot" } }));
    const key = controlsFor(input("prepare", { selection: { kind: "edge", id: "k-photos" } }));
    for (const id of ["keyPlain", "keyBell", "keyNone"] as const) {
      expect(none[id]).toEqual({ shown: true, enabled: false });
      expect(node[id].enabled).toBe(false);
      expect(key[id]).toEqual({ shown: true, enabled: true });
    }
    const nonKey = controlsFor(input("prepare", { selection: { kind: "edge", id: "read-page" } }));
    expect(nonKey.keyBell.enabled).toBe(false);
  });

  it("Key_Choice and don't-read exist only in prepare (14.2)", () => {
    const c = controlsFor(input("fixIt", { selection: { kind: "edge", id: "k-photos" } }));
    expect(c.keyBell.shown).toBe(false);
    expect(c.dontRead.shown).toBe(false);
  });

  it("don't read needs a text node the robot reads", () => {
    expect(controlsFor(input("prepare", { selection: { kind: "node", id: "page" } })).dontRead.enabled).toBe(true);
    expect(controlsFor(input("prepare", { selection: { kind: "node", id: "robot" } })).dontRead.enabled).toBe(false);
  });

  it("undo and redo are enabled only in prepare and fixIt (19.1, 19.2)", () => {
    const phases: Phase[] = ["sample", "prepare", "ghostNight", "fixIt", "lookBack"];
    for (const p of phases) {
      const c = controlsFor(input(p));
      const on = p === "prepare" || p === "fixIt";
      expect(c.undo.enabled).toBe(on);
      expect(c.redo.enabled).toBe(on);
    }
  });

  it("cancel is shown only while Connect_Mode is on in prepare or fixIt (19.9)", () => {
    const phases: Phase[] = ["sample", "prepare", "ghostNight", "fixIt", "lookBack"];
    for (const p of phases) {
      const edit = p === "prepare" || p === "fixIt";
      expect(controlsFor(input(p, { connectOn: true })).cancel.shown).toBe(edit);
      expect(controlsFor(input(p, { connectOn: false })).cancel.shown).toBe(false);
    }
  });

  it("connect source is hidden under Fallback_F1 (23.1)", () => {
    expect(controlsFor(input("prepare")).connectSource.shown).toBe(true);
    expect(controlsFor(input("prepare", { fallbackF1: true })).connectSource.shown).toBe(false);
  });

  it("the back link and ViewPreset controls are always shown and enabled (1.3, 11.1, 15.6)", () => {
    for (const p of ["sample", "prepare", "ghostNight", "fixIt", "lookBack"] as const) {
      const c = controlsFor(input(p, { replaying: true }));
      expect(c.back).toEqual({ shown: true, enabled: true });
      expect(c.preset).toEqual({ shown: true, enabled: true });
    }
  });

  it("Sample next is enabled until every Precondition is shown (13.3)", () => {
    for (const k of [0, 1, 2]) {
      const c = controlsFor(input("sample", { sampleShown: k }));
      expect(c.next.enabled).toBe(true);
      expect(c.toPrepare.enabled).toBe(false);
    }
    const done = controlsFor(input("sample", { sampleShown: 3 }));
    expect(done.next.enabled).toBe(false);
    expect(done.toPrepare.enabled).toBe(true);
  });

  it("Ghost Night has no enabled control except back and preset", () => {
    const c = controlsFor(input("ghostNight", { replaying: true }));
    const enabled = CONTROL_IDS.filter((id) => c[id].enabled);
    expect(enabled).toEqual(["back", "preset"]);
  });

  it("fixIt controls follow the selection and the stopped state", () => {
    const robotSel = { kind: "node", id: "robot" } as const;
    expect(controlsFor(input("fixIt", { selection: robotSel })).stopRobot.enabled).toBe(true);
    const stopped: Scenario = {
      ...preset,
      nodes: preset.nodes.map((n) => (n.id === "robot" ? { ...n, attributes: { ...n.attributes, stopped: 1 } } : n)),
    };
    expect(controlsFor(input("fixIt", { selection: robotSel, scenario: stopped })).stopRobot.enabled).toBe(false);
    expect(controlsFor(input("fixIt", { selection: { kind: "edge", id: "k-photos" } })).cutKey.enabled).toBe(true);
    expect(controlsFor(input("fixIt")).cutKey.enabled).toBe(false);
    expect(controlsFor(input("fixIt")).consult.enabled).toBe(true);
    expect(controlsFor(input("prepare")).consult.shown).toBe(false);
  });

  it("replay, prepare again, and start over are shown only in their phases", () => {
    expect(controlsFor(input("lookBack")).replay.enabled).toBe(true);
    expect(controlsFor(input("lookBack", { replaying: true })).replay.enabled).toBe(false);
    expect(controlsFor(input("lookBack")).prepareAgain.shown).toBe(true);
    expect(controlsFor(input("prepare")).prepareAgain.shown).toBe(false);
    expect(controlsFor(input("prepare")).startOver.shown).toBe(true);
    expect(controlsFor(input("lookBack")).startOver.shown).toBe(false);
  });

  it("continueNight is enabled in ghostNight only after the replay ended (R-APP1-26.7)", () => {
    expect(controlsFor(input("ghostNight", { replaying: true })).continueNight.enabled).toBe(false);
    expect(controlsFor(input("ghostNight")).continueNight).toEqual({ shown: true, enabled: true });
    expect(controlsFor(input("fixIt")).continueNight.shown).toBe(false);
  });

  it("consult is hidden while a Fix It replay runs (R-APP1-46)", () => {
    expect(controlsFor(input("fixIt", { replaying: true })).consult.shown).toBe(false);
    expect(controlsFor(input("fixIt")).consult.shown).toBe(true);
  });
  it("edit controls stay shown but are disabled while a replay runs, and enabled again after it (P-APP1-18 (a))", () => {
    const keySel = { kind: "edge", id: "k-photos" } as const;
    const pageSel = { kind: "node", id: "page" } as const;
    const robotSel = { kind: "node", id: "robot" } as const;
    const cases: [Phase, ControlsSelection, ControlId[]][] = [
      ["prepare", keySel, ["keyPlain", "keyBell", "keyNone"]],
      ["prepare", pageSel, ["dontRead"]],
      ["prepare", null, ["connectSource", "undo", "redo"]],
      ["fixIt", robotSel, ["stopRobot", "undo", "redo"]],
      ["fixIt", keySel, ["cutKey"]],
    ];
    for (const [phase, selection, ids] of cases) {
      const idle = controlsFor(input(phase, { selection }));
      const playing = controlsFor(input(phase, { selection, replaying: true }));
      for (const id of ids) {
        expect(idle[id], `${phase} ${id} idle`).toEqual({ shown: true, enabled: true });
        expect(playing[id], `${phase} ${id} replaying`).toEqual({ shown: true, enabled: false });
      }
    }
  });
  it("no edit control is enabled in a Ghost Night or Look Back replay (P-APP1-18 (a))", () => {
    const edits = ["keyPlain", "keyBell", "keyNone", "dontRead", "connectSource", "stopRobot", "cutKey", "consult", "undo", "redo"] as const;
    for (const p of ["ghostNight", "lookBack"] as const) {
      const c = controlsFor(input(p, { replaying: true, selection: { kind: "edge", id: "k-photos" } }));
      for (const id of edits) expect(c[id].enabled, `${p} ${id}`).toBe(false);
    }
  });
});

// The button count of R-APP1-46, decided by Q31 (2026-12-02): the primary button counts 1; the three
// Key_Choices count as one group; undo and redo are not counted; the top-bar links are not buttons here.
describe("button count (R-APP1-46, Q31)", () => {
  const selected = (kind: "node" | "edge", id: string) => ({ kind, id });

  function state(
    phase: Phase,
    over: { selection?: ControlsSelection; connectOn?: boolean; replaying?: boolean; fallbackF1?: boolean } = {},
  ) {
    const base = {
      phase,
      selection: over.selection ?? null,
      connectOn: over.connectOn ?? false,
      replaying: over.replaying ?? false,
      fallbackF1: over.fallbackF1 ?? false,
    };
    const controls = controlsFor({ ...input(phase), ...base, scenario: preset });
    const actionCard = actionCardView(phase, base.selection, preset, base.connectOn, base.replaying, base.fallbackF1);
    return { phase, controls, replaying: base.replaying, actionCard };
  }

  it("prepare with nothing selected: one primary button and no context button", () => {
    expect(countButtons(state("prepare"))).toEqual({ primary: 1, context: 0 });
  });

  it("prepare with a key selected: one primary button and one key group (1 + 1); undo and redo are not counted", () => {
    const s = state("prepare", { selection: selected("edge", "k-photos") });
    expect(s.controls.undo.shown).toBe(true);
    expect(s.controls.redo.shown).toBe(true);
    expect(countButtons(s)).toEqual({ primary: 1, context: 1 });
    expect(countButtons(s).primary + countButtons(s).context).toBeLessThanOrEqual(3);
  });

  it("prepare with a letter the Robot reads, or an answer: one primary and one context button", () => {
    expect(countButtons(state("prepare", { selection: selected("node", "page") }))).toEqual({ primary: 1, context: 1 });
    expect(countButtons(state("prepare", { selection: selected("node", "answer") }))).toEqual({ primary: 1, context: 1 });
  });

  it("prepare with Connect_Mode on: the cancel button is the one context button", () => {
    const s = state("prepare", { selection: selected("edge", "k-photos"), connectOn: true });
    expect(countButtons(s)).toEqual({ primary: 1, context: 1 });
  });

  it("fixIt with a key selected: the cut and the consult button (1 + 2)", () => {
    expect(countButtons(state("fixIt", { selection: selected("edge", "k-photos") }))).toEqual({ primary: 1, context: 2 });
  });

  it("fixIt with the Robot selected: stop the robot and consult (1 + 2)", () => {
    expect(countButtons(state("fixIt", { selection: selected("node", "robot") }))).toEqual({ primary: 1, context: 2 });
  });

  it("lookBack: prepare again, and the replay button (1 + 1)", () => {
    expect(countButtons(state("lookBack"))).toEqual({ primary: 1, context: 1 });
  });

  it("sample has no context button, and a replay shows no primary button", () => {
    expect(countButtons(state("sample"))).toEqual({ primary: 1, context: 0 });
    expect(countButtons(state("ghostNight", { replaying: true }))).toEqual({ primary: 0, context: 0 });
  });
});
