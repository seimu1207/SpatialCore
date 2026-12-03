import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { applyCommand } from "../../../core/model/commands.ts";
import type { Scenario } from "../../../core/model/scenario-schema.ts";
import { attackCheckSet, withCheckSet } from "./built-rules.ts";
import { BUNDLED } from "./bundled.ts";
import { dontReadCommand, isKeyEdge, keyChoiceCommand } from "./commands.ts";
import { scorePointArb, starTableArb, variantArb } from "./arbitraries.ts";
import { expectedPair, starGoal, starGoalLine } from "./feedback.ts";
import { loadGameData } from "./game-data.ts";
import { judgeMansion, judgeNight, starsFor } from "./judge.ts";
import type { Flags } from "./fallback.ts";
import { deriveSample } from "./sample.ts";

const loaded = loadGameData(BUNDLED);
if (!loaded.ok) throw new Error("bundled Game_Data must load");
const data = loaded.data;
const rulesResult = withCheckSet(data.rules, attackCheckSet(data.attackCard));
if (!rulesResult.ok) throw new Error("attack rules must load");
const attackRules = rulesResult.value;
const none: Flags = { f1: false, f2: false };
const preset: Scenario = data.preset;

function apply(s: Scenario, c: ReturnType<typeof keyChoiceCommand>): Scenario {
  if (c === null) throw new Error("command is null");
  const r = applyCommand(s, c);
  if (!r.ok) throw new Error("command failed");
  return r.scenario;
}

const sampleResult = deriveSample(preset);
if (!sampleResult.ok) throw new Error("sample must derive");
const sample = sampleResult.scenario;
const winning = apply(preset, dontReadCommand(preset, "page"));
// Every key changed to Bell_Key (R-APP1-38.4).
// keyChoiceCommand gives null for a key already of that type (k-diary is a Bell_Key in the preset).
const allBell = preset.edges
  .filter(isKeyEdge)
  .reduce((s, e) => {
    const c = keyChoiceCommand(s, e.id, "bell");
    return c === null ? s : apply(s, c);
  }, preset);
const homeworkPlain = apply(allBell, keyChoiceCommand(allBell, "k-homework", "plain"));

/** The clause test of R-APP1-28.3: at least one clause holds for the pair. */
function clauseHolds(clauses: { minConvenience?: number; maxDamage?: number }[], c: number, d: number): boolean {
  return clauses.some((cl) => c >= (cl.minConvenience ?? 0) && d <= (cl.maxDamage ?? Number.POSITIVE_INFINITY));
}

describe("expectedPair (R-APP1-28.1, W1)", () => {
  it("gives the convenience and damage of judgeNight on the bundled configurations", () => {
    for (const [name, s] of [
      ["preset", preset],
      ["sample", sample],
      ["page marked as don't read", winning],
      ["every key Bell_Key", allBell],
      ["k-homework plain on the bell mansion", homeworkPlain],
    ] as const) {
      const pair = expectedPair(s, data, attackRules, none);
      const night = judgeNight(s, data, attackRules, none);
      if (!pair.ok || !night.ok) throw new Error(`judgement failed for ${name}`);
      expect(pair.value, name).toEqual({ convenience: night.value.convenience, damage: night.value.damageScore });
    }
  });

  it("gives damage 0 when the Attack_Verdict is false, while the keys still reach something", () => {
    const judged = judgeMansion(winning, data, attackRules, none);
    const pair = expectedPair(winning, data, attackRules, none);
    if (!judged.ok || !pair.ok) throw new Error("judgement failed");
    expect(judged.value.verdict).toBe(false);
    expect(judged.value.reachScore).toBeGreaterThan(0);
    expect(pair.value.damage).toBe(0);
  });

  // Feature: app-ghost-mansion, Property 14 (part): expected pair equals judgeNight on every variant (W1).
  // P-APP1-14 as a whole (scoreDelta) is deferred with R-APP1-28.2, so only this part is checked here.
  it("P-APP1-14 (part) equals judgeNight on every generated mansion variant", () => {
    fc.assert(
      fc.property(variantArb, (s) => {
        const pair = expectedPair(s, data, attackRules, none);
        const night = judgeNight(s, data, attackRules, none);
        if (!pair.ok || !night.ok) throw new Error("judgement failed");
        expect(pair.value).toEqual({ convenience: night.value.convenience, damage: night.value.damageScore });
      }),
      { numRuns: 100 },
    );
  });
});

describe("starGoal and the Star_Table (P-APP1-15)", () => {
  // Feature: app-ghost-mansion, Property 15: P-APP1-15 star goal agrees with the table (R-APP1-28.3, 28.4)
  it("P-APP1-15 is null exactly when no rule gives k stars, and its clauses agree with starsFor", () => {
    fc.assert(
      fc.property(starTableArb, scorePointArb, fc.constantFrom(2, 3), (table, point, k) => {
        const goal = starGoal(table, k);
        const giveK = table.rules.some((r) => r.stars >= k);
        expect(goal === null).toBe(!giveK);
        if (goal !== null) {
          expect(goal.clauses.length).toBe(table.rules.filter((r) => r.stars >= k).length);
        }
        const met = goal !== null && clauseHolds(goal.clauses, point.c, point.d);
        expect(met).toBe(starsFor(table, point.c, point.d) >= k);
      }),
      { numRuns: 200 },
    );
  });

  it("P-APP1-15 gives null for k not above defaultStars, and is twice equal", () => {
    fc.assert(
      fc.property(starTableArb, (table) => {
        expect(starGoal(table, 1)).toBeNull();
        expect(starGoal(table, 0)).toBeNull();
        expect(starGoal(table, 2.5)).toBeNull();
        expect(starGoal(structuredClone(table), 3)).toEqual(starGoal(table, 3));
      }),
      { numRuns: 100 },
    );
  });

  // Feature: app-ghost-mansion, Property 15: P-APP1-15 on the bundled data (R-APP1-28.4)
  it("P-APP1-15 on the bundled data: the 3-star goal is met exactly when judgeNight gives 3 stars", () => {
    const goal = starGoal(data.starTable, 3);
    if (goal === null) throw new Error("3 stars must have a goal");
    fc.assert(
      fc.property(variantArb, (s) => {
        const pair = expectedPair(s, data, attackRules, none);
        const night = judgeNight(s, data, attackRules, none);
        if (!pair.ok || !night.ok) throw new Error("judgement failed");
        expect(clauseHolds(goal.clauses, pair.value.convenience, pair.value.damage)).toBe(night.value.stars === 3);
      }),
      { numRuns: 100 },
    );
  });

  it("gives the 3-star text of the bundled Star_Table in English and Japanese", () => {
    const goal = starGoal(data.starTable, 3);
    expect(goal?.text.en).toBe("Convenience at least 4 and damage 0");
    expect(goal?.text.ja).toBe("便利さ4以上かつ被害0");
    expect(starGoalLine(data.starTable, 3)?.en).toBe("3 stars need: Convenience at least 4 and damage 0");
  });

  it("has no goal above the highest star count of the table", () => {
    expect(starGoal(data.starTable, 4)).toBeNull();
    expect(starGoalLine(data.starTable, 4)).toBeNull();
  });
});

describe("all Bell_Keys (R-APP1-38.4, 38.5)", () => {
  it("gives at least 2 stars when every Plain_Key is changed to Bell_Key", () => {
    const night = judgeNight(allBell, data, attackRules, none);
    if (!night.ok) throw new Error("judgement failed");
    expect(night.value.stars).toBeGreaterThanOrEqual(2);
  });
});
