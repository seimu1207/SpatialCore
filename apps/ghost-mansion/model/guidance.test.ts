import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { BUNDLED } from "./bundled.ts";
import { actionCardView } from "./card.ts";
import { controlsFor } from "./controls.ts";
import type { GuidanceInput } from "./guidance.ts";
import {
  contextControls,
  countButtons,
  goalLine,
  hintLine,
  PHASE_ORDER,
  primaryAction,
  primaryLabel,
  stepStrip,
} from "./guidance.ts";
import { loadGameData } from "./game-data.ts";
import type { Phase } from "./phase.ts";
import {
  controlLabels,
  hiddenFollowed,
  hintConnect,
  hintDontRead,
  hintKey,
  hintNow,
  hintPrepare,
  hintSampleDone,
  hintSampleNext,
  hintWatchReplay,
  incident,
} from "../text.ts";

const loaded = loadGameData(BUNDLED);
if (!loaded.ok) throw new Error("bundled Game_Data must load");
const data = loaded.data;
const preconditionCount = data.attackCard.preconditions.length;

// The same words the text test forbids (R-APP1-18.5, S-APP1-9).
const FORBIDDEN = /prompt injection|excessive agency|hallucination|owasp/i;
// Control labels, in English. A quoted name in a Hint must be one of these (design.md Option 3, section 2).
const LABELS = new Set(Object.values(controlLabels).map((l) => l.en));

function quotedNames(en: string): string[] {
  return [...en.matchAll(/"([^"]+)"/g)].map((m) => m[1] ?? "");
}

const nodeIds = data.preset.nodes.map((n) => n.id);
const edgeIds = data.preset.edges.map((e) => e.id);
const zoneIds = data.preset.zones.map((z) => z.id);
const stepLabels = [
  ...data.jobs.jobs.map((j) => j.label),
  { en: "Damage spreads: step 1", ja: "被害が広がる：1段目" },
];

const selectionArb = fc.option(
  fc.oneof(
    fc.record({ kind: fc.constant("node" as const), id: fc.constantFrom(...nodeIds) }),
    fc.record({ kind: fc.constant("edge" as const), id: fc.constantFrom(...edgeIds) }),
    fc.record({ kind: fc.constant("zone" as const), id: fc.constantFrom(...zoneIds) }),
  ),
  { nil: null },
);

/** Guidance inputs built from the real `controlsFor`, so the shown and enabled marks are the real ones. */
const inputArb: fc.Arbitrary<GuidanceInput> = fc
  .record({
    phase: fc.constantFrom(...PHASE_ORDER),
    selection: selectionArb,
    connectOn: fc.boolean(),
    sampleShown: fc.integer({ min: 0, max: preconditionCount }),
    replaying: fc.boolean(),
    fallbackF1: fc.boolean(),
    stepLabel: fc.option(fc.constantFrom(...stepLabels), { nil: null }),
    stepIsRobotJob: fc.boolean(),
    hiddenFollowed: fc.boolean(),
  })
  .map((v) => ({
    phase: v.phase,
    controls: controlsFor({
      phase: v.phase,
      selection: v.selection,
      scenario: data.preset,
      connectOn: v.connectOn,
      sampleShown: v.sampleShown,
      preconditionCount,
      replaying: v.replaying,
      fallbackF1: v.fallbackF1,
    }),
    replaying: v.replaying,
    stepLabel: v.stepLabel,
    stepIsRobotJob: v.stepIsRobotJob,
    hiddenFollowed: v.hiddenFollowed,
    actionCard: actionCardView(v.phase, v.selection, data.preset, v.connectOn, v.replaying, v.fallbackF1),
  }));

function input(over: Partial<{ phase: Phase; connectOn: boolean; sampleShown: number; replaying: boolean; selection: { kind: "node" | "edge" | "zone"; id: string } | null; stepLabel: { en: string; ja?: string } | null; stepIsRobotJob: boolean; hiddenFollowed: boolean }>): GuidanceInput {
  const phase = over.phase ?? "sample";
  const replaying = over.replaying ?? false;
  const selection = over.selection ?? null;
  const connectOn = over.connectOn ?? false;
  return {
    phase,
    controls: controlsFor({
      phase,
      selection,
      scenario: data.preset,
      connectOn,
      sampleShown: over.sampleShown ?? 0,
      preconditionCount,
      replaying,
      fallbackF1: false,
    }),
    replaying,
    stepLabel: over.stepLabel ?? null,
    stepIsRobotJob: over.stepIsRobotJob ?? false,
    hiddenFollowed: over.hiddenFollowed ?? false,
    actionCard: actionCardView(phase, selection, data.preset, connectOn, replaying, false),
  };
}

describe("stepStrip (P-APP1-16)", () => {
  // Feature: app-ghost-mansion, Property 16: P-APP1-16 step strip, goal, and hint (R-APP1-25.1, 25.5)
  it("P-APP1-16 marks one current Phase and the Phases before it as done", () => {
    fc.assert(
      fc.property(fc.constantFrom(...PHASE_ORDER), (phase) => {
        const strip = stepStrip(phase);
        const current = PHASE_ORDER.indexOf(phase);
        expect(strip.map((s) => s.phase)).toEqual([...PHASE_ORDER]);
        expect(strip.filter((s) => s.mark === "current").map((s) => s.phase)).toEqual([phase]);
        strip.forEach((s, i) => {
          expect(s.mark).toBe(i < current ? "done" : i === current ? "current" : "todo");
          expect(s.name.en.length).toBeGreaterThan(0);
        });
        expect(stepStrip(phase)).toEqual(strip);
      }),
      { numRuns: 100 },
    );
  });

  it("gives the loop order of intent.md 4.2", () => {
    expect(PHASE_ORDER).toEqual(["sample", "prepare", "ghostNight", "fixIt", "lookBack"]);
  });
});

describe("goalLine (R-APP1-25.2)", () => {
  it("has one non-empty goal of at most 90 characters for each Phase, with no forbidden word", () => {
    for (const phase of PHASE_ORDER) {
      const goal = goalLine(phase);
      expect(goal.en.trim().length).toBeGreaterThan(0);
      expect(goal.en.length).toBeLessThanOrEqual(90);
      expect(goal.ja ?? "").not.toBe("");
      expect(goal.en).not.toMatch(FORBIDDEN);
    }
  });

  it("gives five different goals", () => {
    expect(new Set(PHASE_ORDER.map((p) => goalLine(p).en)).size).toBe(PHASE_ORDER.length);
  });
});

describe("hintLine (P-APP1-16)", () => {
  // Feature: app-ghost-mansion, Property 16: P-APP1-16 hint length, wording, and label names (R-APP1-25.3, 18.5)
  it("P-APP1-16 gives a Hint of 1 to 90 characters with no forbidden word, for every state", () => {
    fc.assert(
      fc.property(inputArb, (s) => {
        const hint = hintLine(s);
        expect(hint.en.trim().length).toBeGreaterThan(0);
        expect(hint.en.length).toBeLessThanOrEqual(90);
        expect(hint.en).not.toMatch(FORBIDDEN);
        expect(hint.ja ?? "").not.toBe("");
        expect(hint.ja ?? "").not.toMatch(FORBIDDEN);
      }),
      { numRuns: 300 },
    );
  });

  it("P-APP1-16 gives the same Hint and goal on a deep copy of the same state", () => {
    fc.assert(
      fc.property(inputArb, (s) => {
        expect(hintLine(structuredClone(s))).toEqual(hintLine(s));
        expect(hintLine(s)).toEqual(hintLine(s));
      }),
      { numRuns: 100 },
    );
  });

  it("names a control only by its label: every quoted name is a control label", () => {
    fc.assert(
      fc.property(inputArb, (s) => {
        for (const name of quotedNames(hintLine(s).en)) expect(LABELS.has(name), name).toBe(true);
      }),
      { numRuns: 300 },
    );
  });

  it("takes the connect line first while Connect_Mode is on", () => {
    expect(hintLine(input({ phase: "prepare", connectOn: true }))).toEqual(hintConnect);
    expect(hintLine(input({ phase: "fixIt", connectOn: true }))).toEqual(hintConnect);
  });

  it("gives the incident line in Fix It when no replay runs", () => {
    expect(hintLine(input({ phase: "fixIt" }))).toEqual(incident);
  });

  it("gives the hidden-command line on the hidden step, before the Robot_Job label", () => {
    const job = data.jobs.jobs[0]?.label;
    const s = input({ phase: "ghostNight", replaying: true, stepLabel: job ?? null, stepIsRobotJob: true, hiddenFollowed: true });
    expect(hintLine(s)).toEqual(hiddenFollowed);
  });

  it("names the Robot_Job of the current step while it plays", () => {
    const job = data.jobs.jobs[0]?.label;
    if (job === undefined) throw new Error("a Robot_Job is expected");
    const hint = hintLine(input({ phase: "ghostNight", replaying: true, stepLabel: job, stepIsRobotJob: true }));
    expect(hint.en).toBe(`${hintNow.en} ${job.en}`);
  });

  it("shows the replay line on a damage step and on any other replay", () => {
    expect(hintLine(input({ phase: "ghostNight", replaying: true, stepLabel: { en: "Damage spreads: step 1" } }))).toEqual(hintWatchReplay);
    expect(hintLine(input({ phase: "sample", replaying: true }))).toEqual(hintWatchReplay);
  });

  it("asks for Next while a Precondition is still hidden, and for Go to Prepare after the last one", () => {
    expect(hintLine(input({ phase: "sample", sampleShown: 0 }))).toEqual(hintSampleNext);
    expect(hintLine(input({ phase: "sample", sampleShown: preconditionCount }))).toEqual(hintSampleDone);
  });

  it("gives the Prepare lines by selection: a key, a letter, then nothing selected", () => {
    const key = data.preset.edges.find((e) => e.type === "plain-key");
    const letter = data.preset.nodes.find((n) => n.id === "page");
    if (key === undefined || letter === undefined) throw new Error("preset ids are expected");
    expect(hintLine(input({ phase: "prepare", selection: { kind: "edge", id: key.id } }))).toEqual(hintKey);
    expect(hintLine(input({ phase: "prepare", selection: { kind: "node", id: letter.id } }))).toEqual(hintDontRead);
    expect(hintLine(input({ phase: "prepare" }))).toEqual(hintPrepare);
  });
});

describe("primaryAction (P-APP1-13)", () => {
  // Feature: app-ghost-mansion, Property 13: P-APP1-13 one primary action (R-APP1-26.1 to 26.3)
  it("P-APP1-13 is null while a replay runs, and otherwise a shown and enabled control", () => {
    fc.assert(
      fc.property(inputArb, (s) => {
        const id = primaryAction(s);
        if (s.replaying) {
          expect(id).toBeNull();
          return;
        }
        if (id !== null) {
          expect(s.controls[id].shown).toBe(true);
          expect(s.controls[id].enabled).toBe(true);
        }
      }),
      { numRuns: 300 },
    );
  });

  // Feature: app-ghost-mansion, Property 13: P-APP1-13 the primary action follows the Phase (R-APP1-26.2)
  it("P-APP1-13 names the next Phase control of each Phase, and `next` while a Precondition is hidden", () => {
    fc.assert(
      fc.property(inputArb, (s) => {
        if (s.replaying) return;
        const expected = {
          sample: s.controls.next.enabled ? "next" : "toPrepare",
          prepare: "startNight",
          ghostNight: "continueNight",
          fixIt: "toLookBack",
          lookBack: "prepareAgain",
        }[s.phase];
        expect(primaryAction(s)).toBe(expected);
      }),
      { numRuns: 300 },
    );
  });

  it("gives `next` for a hidden Precondition, `toPrepare` after the last, and the labels of R-APP1-26.5", () => {
    expect(primaryAction(input({ phase: "sample", sampleShown: 0 }))).toBe("next");
    expect(primaryAction(input({ phase: "sample", sampleShown: preconditionCount }))).toBe("toPrepare");
    expect(primaryAction(input({ phase: "prepare" }))).toBe("startNight");
    expect(primaryLabel("startNight").en).toBe("Start Ghost Night");
  });

  it("gives no primary action while the Sample damage replay runs", () => {
    expect(primaryAction(input({ phase: "sample", sampleShown: preconditionCount, replaying: true }))).toBeNull();
  });

  it("never returns a Key_Choice, a letter control, or a Fix It control (R-APP1-26.6)", () => {
    const forbidden = new Set(["keyPlain", "keyBell", "keyNone", "dontRead", "connectSource", "stopRobot", "cutKey", "consult", "cancel", "undo", "redo"]);
    fc.assert(
      fc.property(inputArb, (s) => {
        const id = primaryAction(s);
        if (id !== null) expect(forbidden.has(id)).toBe(false);
      }),
      { numRuns: 300 },
    );
  });
});

describe("context buttons and the button budget (R-APP1-46, Q31)", () => {
  // Feature: app-ghost-mansion, Property 13: R-APP1-46 at most one primary action and two context buttons
  it("R-APP1-46 shows at most one primary action and at most two context buttons, and every context button is shown and enabled", () => {
    fc.assert(
      fc.property(inputArb, (s) => {
        const count = countButtons(s);
        expect(count.primary).toBeLessThanOrEqual(1);
        expect(count.context).toBeLessThanOrEqual(2);
        for (const id of contextControls(s)) {
          expect(s.controls[id].shown).toBe(true);
          expect(s.controls[id].enabled).toBe(true);
        }
      }),
      { numRuns: 300 },
    );
  });
});

describe("the night result screen (R-APP1-26.2, 26.7, 31.5; Q31)", () => {
  it("shows continueNight as the one primary action after the night, and none while the night replay runs", () => {
    const after = input({ phase: "ghostNight", replaying: false });
    expect(primaryAction(after)).toBe("continueNight");
    expect(countButtons(after)).toEqual({ primary: 1, context: 0 });
    const running = input({ phase: "ghostNight", replaying: true });
    expect(primaryAction(running)).toBeNull();
    expect(running.controls.continueNight.enabled).toBe(false);
  });

  it("labels continueNight by where it leads (R-APP1-26.7): fix it when the Damage_Set is not empty, else the result", () => {
    expect(primaryLabel("continueNight", false).en).toBe("See what to fix");
    expect(primaryLabel("continueNight", true).en).toBe("See the result");
    expect(primaryLabel("continueNight").en).toBe("See what to fix");
  });
});