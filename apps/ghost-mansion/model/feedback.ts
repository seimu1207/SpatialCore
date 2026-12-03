// Prepare numbers and the three-star condition (R-APP1-28.1, 28.3, 28.5; design.md Option 3, sections 3 and 6).
// Pure: it reads its arguments only. `expectedPair` calls `judgeNight` and changes no judgement.

import type { RuleDefinition, RuleOutcome } from "../../../core/model/rule-schema.ts";
import type { LocalizedText, Scenario } from "../../../core/model/scenario-schema.ts";
import { starsNeed } from "../text.ts";
import type { Flags } from "./fallback.ts";
import type { GameData, StarTable } from "./game-data.ts";
import { judgeNight } from "./judge.ts";

/** The expected Score_Point of Prepare (R-APP1-28.1, W1). */
export type ScorePair = { convenience: number; damage: number };

/**
 * The Convenience_Score and the Damage_Score that `judgeNight` gives on this Scenario. `damage` is 0 when the
 * Attack_Verdict is `false`, because `judgeNight` gives 0 then. Same values as `judgeNight`, so no new rule.
 */
export function expectedPair(
  s: Scenario,
  data: GameData,
  rules: RuleDefinition,
  flags: Flags,
): RuleOutcome<ScorePair> {
  const night = judgeNight(s, data, rules, flags);
  if (!night.ok) return night;
  return { ok: true, value: { convenience: night.value.convenience, damage: night.value.damageScore } };
}

/** One clause of a Star_Goal. An absent field means no bound (R-APP1-28.3). */
export type StarClause = { minConvenience?: number; maxDamage?: number };
export type StarGoal = { clauses: StarClause[]; text: LocalizedText };

function clauseEn(c: StarClause): string {
  const parts: string[] = [];
  if (c.minConvenience !== undefined) parts.push(`Convenience at least ${c.minConvenience}`);
  if (c.maxDamage !== undefined) parts.push(c.maxDamage === 0 ? "damage 0" : `damage at most ${c.maxDamage}`);
  return parts.length === 0 ? "any mansion" : parts.join(" and ");
}

function clauseJa(c: StarClause): string {
  const parts: string[] = [];
  if (c.minConvenience !== undefined) parts.push(`便利さ${c.minConvenience}以上`);
  if (c.maxDamage !== undefined) parts.push(c.maxDamage === 0 ? "被害0" : `被害${c.maxDamage}以下`);
  return parts.length === 0 ? "どの屋敷でも" : parts.join("かつ");
}

/**
 * The condition for `stars` stars, read from the Star_Table only. Defined for an integer `stars` above
 * `defaultStars`. Returns null when `stars` is not such a number, and when no rule gives at least `stars`.
 * The clauses are the rules with at least `stars` stars, in Star_Table order.
 */
export function starGoal(table: StarTable, stars: number): StarGoal | null {
  if (!Number.isInteger(stars) || stars <= table.defaultStars) return null;
  const rules = table.rules.filter((r) => r.stars >= stars);
  if (rules.length === 0) return null;
  const clauses: StarClause[] = rules.map((r) => ({ minConvenience: r.minConvenience, maxDamage: r.maxDamage }));
  return {
    clauses,
    text: { en: clauses.map(clauseEn).join(" or "), ja: clauses.map(clauseJa).join("または") },
  };
}

/** The Star_Goal line for the Prepare screen: "3 stars need: {clauses}", or null (see `starGoal`). */
export function starGoalLine(table: StarTable, stars: number): LocalizedText | null {
  const goal = starGoal(table, stars);
  if (goal === null) return null;
  const need = starsNeed(stars);
  return { en: `${need.en} ${goal.text.en}`, ja: `${need.ja ?? ""}${goal.text.ja ?? ""}` };
}
