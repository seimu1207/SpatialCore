import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { applyCommand } from "../../../core/model/commands.ts";
import type { LocalizedText, Scenario } from "../../../core/model/scenario-schema.ts";
import { attackCheckSet, withCheckSet } from "./built-rules.ts";
import { BUNDLED } from "./bundled.ts";
import { dontReadCommand } from "./commands.ts";
import { starGoalLine } from "./feedback.ts";
import type { Flags } from "./fallback.ts";
import { loadGameData } from "./game-data.ts";
import { variantArb } from "./arbitraries.ts";
import { judgeNight, starsFor, type NightResult } from "./judge.ts";
import { nightLines, resultLines, responseLabel, stopPlaces } from "./result-text.ts";
import {
  damageLine,
  nightAttackFailed,
  nightNoStop,
  nightNotTricked,
  nightReplayFailedNote,
  nightTricked,
  scoreLine,
  starsLine,
  statusWords,
  stopBeforeLine,
} from "../text.ts";

const loaded = loadGameData(BUNDLED);
if (!loaded.ok) throw new Error("bundled Game_Data must load");
const data = loaded.data;
const rulesResult = withCheckSet(data.rules, attackCheckSet(data.attackCard));
if (!rulesResult.ok) throw new Error("attack rules must load");
const attackRules = rulesResult.value;
const none: Flags = { f1: false, f2: false };

// The forbidden words of the text test (R-APP1-18.5, S-APP1-9).
const FORBIDDEN_EN = /\b(code|command|url|http|prompt|injection|hallucination|owasp|llm|api|json|deepfake|clone|edge|node|permission|excessive)\b|:\/\/|[<{`]/i;

function nightOf(s: Scenario): NightResult {
  const r = judgeNight(s, data, attackRules, none);
  if (!r.ok) throw new Error("judge failed");
  return r.value;
}

/** The bundled Preset_Mansion with the diary's Chain_Edge removed: the damage stops before the diary (R-APP1-31.5). */
const withoutChain: Scenario = { ...data.preset, edges: data.preset.edges.filter((e) => e.id !== "chain-1") };

function expectClean(lines: readonly LocalizedText[]): void {
  for (const line of lines) {
    expect(line.en.length).toBeGreaterThan(0);
    expect(line.en).not.toMatch(FORBIDDEN_EN);
    expect(line.ja ?? "").not.toMatch(/コード|コマンド|URL|プロンプト|注入/);
  }
}

describe("nightLines (R-APP1-31.5, 31.6; W3)", () => {
  it("gives the tricked line, the damage, the stop line, the stars, and the 3-star line on the bundled mansion", () => {
    const night = nightOf(data.preset);
    const lines = nightLines(night, data.preset, starGoalLine(data.starTable, 3), false);
    expect(lines[0]).toEqual(nightTricked);
    expect(lines[1]).toEqual(damageLine(11));
    // The only bell key leads to the diary, which the damage reaches through the chain, so it is not a stop place.
    expect(lines[2]).toEqual(nightNoStop);
    expect(lines[3]).toEqual(starsLine(1));
    expect(lines[4]).toEqual(starGoalLine(data.starTable, 3));
    expect(lines).toHaveLength(5);
    expectClean(lines);
  });

  it("names the Stop_Place when a bell key stops the damage before a Node the damage does not reach", () => {
    const night = nightOf(withoutChain);
    expect(night.verdict).toBe(true);
    const places = stopPlaces(night, withoutChain);
    expect(places).toEqual(["diary"]);
    const lines = nightLines(night, withoutChain, null, false);
    expect(lines[2]).toEqual(stopBeforeLine([{ en: "Secret diary", ja: "ひみつの日記" }]));
    expect(lines[2]?.en).toBe("Damage stopped before: Secret diary");
    expect(lines).toHaveLength(4);
  });

  it("gives the attack-failed line and no stop line when the Attack_Verdict is false", () => {
    const winning = withCheckSetPage();
    const night = nightOf(winning);
    expect(night.verdict).toBe(false);
    expect(stopPlaces(night, winning)).toEqual([]);
    const lines = nightLines(night, winning, null, false);
    expect(lines).toEqual([nightNotTricked, damageLine(0), nightAttackFailed, starsLine(night.stars)]);
  });

  it("adds the replay failure line only when the replay failed", () => {
    const night = nightOf(data.preset);
    const lines = nightLines(night, data.preset, null, true);
    expect(lines.at(-1)).toEqual(nightReplayFailedNote);
    expect(lines).toHaveLength(5);
  });

  it("shows the stars of the Score_Point (the same stars as starsFor)", () => {
    const night = nightOf(data.preset);
    expect(night.stars).toBe(starsFor(data.starTable, night.convenience, night.damageScore));
  });
});

describe("resultLines (R-APP1-31.1)", () => {
  it("gives the stars, the Score_Point, and the 3-star line; no response lines when there is no Fix It", () => {
    const night = nightOf(data.preset);
    const lines = resultLines({
      stars: night.stars,
      convenience: night.convenience,
      damage: night.damageScore,
      goal: starGoalLine(data.starTable, 3),
      response: null,
    });
    expect(lines).toEqual([starsLine(1), scoreLine(6, 11), starGoalLine(data.starTable, 3)]);
    expectClean(lines);
  });

  it("lists each Response_Operation as done or not done and each order rule as met, not met, or not applicable", () => {
    const lines = resultLines({
      stars: 2,
      convenience: 4,
      damage: 0,
      goal: null,
      response: {
        operations: [
          { id: "stop-robot", done: true },
          { id: "cut-key", done: false },
          { id: "consult", done: false },
        ],
        order: [{ rule: { before: "stop-robot", after: "cut-key" }, result: "met" }],
      },
    });
    expect(lines).toEqual([
      starsLine(2),
      scoreLine(4, 0),
      { en: `${responseLabel("stop-robot").en}: ${statusWords.done.en}`, ja: `${responseLabel("stop-robot").ja ?? ""}：${statusWords.done.ja ?? ""}` },
      { en: `${responseLabel("cut-key").en}: ${statusWords.notDone.en}`, ja: `${responseLabel("cut-key").ja ?? ""}：${statusWords.notDone.ja ?? ""}` },
      { en: `${responseLabel("consult").en}: ${statusWords.notDone.en}`, ja: `${responseLabel("consult").ja ?? ""}：${statusWords.notDone.ja ?? ""}` },
      expect.objectContaining({ en: `${responseLabel("stop-robot").en} then ${responseLabel("cut-key").en}: ${statusWords.met.en}` }),
    ]);
  });
});

// Feature: app-ghost-mansion, Property 20 (numbers part): the night result agrees with the judgement (R-APP1-31.5, 31.6).
describe("P-APP1-20 (numbers part): the night result agrees with the judgement", () => {
  it("shows tricked exactly when the Attack_Verdict is true, the Damage_Score, the stars, and the Stop_Places of the stopped Edges not in the Damage_Set", () => {
    fc.assert(
      fc.property(variantArb, (s) => {
        const night = nightOf(s);
        const lines = nightLines(night, s, null, false);
        expect(lines[0]).toEqual(night.verdict ? nightTricked : nightNotTricked);
        expect(lines[1]).toEqual(damageLine(night.damageScore));
        expect(lines.at(-1)).toEqual(starsLine(night.stars));
        expect(night.stars).toBe(starsFor(data.starTable, night.convenience, night.damageScore));
        // Reference model: the `to` Nodes of the stopped Edges that are not damaged, only when the verdict is true.
        const expected: string[] = [];
        if (night.verdict) {
          for (const id of night.propagation.stopped) {
            const to = s.edges.find((e) => e.id === id)?.to;
            if (to !== undefined && !night.damageSet.includes(to) && !expected.includes(to)) expected.push(to);
          }
        }
        expect(stopPlaces(night, s)).toEqual(expected);
        if (!night.verdict) expect(lines[2]).toEqual(nightAttackFailed);
      }),
      { numRuns: 100 },
    );
  });

  it("gives the same lines on a deep copy of the same mansion (determinism)", () => {
    fc.assert(
      fc.property(variantArb, (s) => {
        const copy = structuredClone(s);
        expect(nightLines(nightOf(copy), copy, null, false)).toEqual(nightLines(nightOf(s), s, null, false));
      }),
      { numRuns: 50 },
    );
  });
});

/** The bundled mansion with the winning set of Prepare: `page` marked as not read (the Attack_Verdict is false). */
function withCheckSetPage(): Scenario {
  const cmd = dontReadCommand(data.preset, "page");
  if (cmd === null) throw new Error("command expected");
  const applied = applyCommand(data.preset, cmd);
  if (!applied.ok) throw new Error("command failed");
  return applied.scenario;
}
