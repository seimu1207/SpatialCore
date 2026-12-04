// The Night_Result and the Result_Screen as text only (R-APP1-31.1, 31.5, 31.6; design.md Option 3, section 5).
// Pure: it reads its arguments only, and it draws nothing. The numbers come from `judgeNight` (the NightResult),
// so they are not computed again here. Every line is a Localized_Text with no technical term (R-APP1-18.5).

import type { LocalizedText, Scenario } from "../../../core/model/scenario-schema.ts";
import {
  controlLabels,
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
import type { ResponseOp } from "./action-log.ts";
import type { OrderRule } from "./game-data.ts";
import type { NightResult } from "./judge.ts";
import type { OrderResult } from "./order.ts";

/** The label of a Response_Operation (R-APP1-16.1). Unknown ids fall back to the id. */
export function responseLabel(id: string): LocalizedText {
  switch (id) {
    case "stop-robot":
      return controlLabels.stopRobot;
    case "cut-key":
      return controlLabels.cutKey;
    case "consult":
      return controlLabels.consult;
    default:
      return { en: id };
  }
}

/** "{prefix}: {status}" in both languages. */
function labelled(prefix: LocalizedText, status: LocalizedText): LocalizedText {
  return {
    en: `${prefix.en}: ${status.en}`,
    ja: `${prefix.ja ?? prefix.en}：${status.ja ?? status.en}`,
  };
}

/**
 * The Node ids where the damage stopped (R-APP1-31.5, W3): the `to` Node of each Stopped_Edge that is not in the
 * Damage_Set, in the order of the Stopped_Edges, without repeats. Empty when the Attack_Verdict is `false`.
 */
export function stopPlaces(night: NightResult, nightStart: Scenario): string[] {
  if (!night.verdict) return [];
  const damaged = new Set(night.damageSet);
  const out: string[] = [];
  for (const edgeId of night.propagation.stopped) {
    const to = nightStart.edges.find((e) => e.id === edgeId)?.to;
    if (to !== undefined && !damaged.has(to) && !out.includes(to)) out.push(to);
  }
  return out;
}

/**
 * The Night_Result lines, in this order: tricked or not, the Damage_Score, where the damage stopped (or the line
 * that no key stopped it, or that the attack did not work), the stars, the 3-star line (`goal`, from `starGoalLine`),
 * and the replay failure line when `replayFailed` is true.
 */
export function nightLines(
  night: NightResult,
  nightStart: Scenario,
  goal: LocalizedText | null,
  replayFailed: boolean,
): LocalizedText[] {
  const lines: LocalizedText[] = [night.verdict ? nightTricked : nightNotTricked, damageLine(night.damageScore)];
  if (night.verdict) {
    const places = stopPlaces(night, nightStart).map((id) => {
      const node = nightStart.nodes.find((n) => n.id === id);
      return node?.front.text ?? { en: id };
    });
    lines.push(places.length === 0 ? nightNoStop : stopBeforeLine(places));
  } else {
    lines.push(nightAttackFailed);
  }
  lines.push(starsLine(night.stars));
  if (goal !== null) lines.push(goal);
  if (replayFailed) lines.push(nightReplayFailedNote);
  return lines;
}

/** The Result_Screen input: the stars and Score_Point of the night, the 3-star line, and the Response_Result. */
export type ResultInput = {
  stars: number;
  convenience: number;
  damage: number;
  goal: LocalizedText | null;
  response: {
    operations: { id: ResponseOp; done: boolean }[];
    order: { rule: OrderRule; result: OrderResult }[];
  } | null;
};

/**
 * The Result_Screen lines of Look Back: the stars, the Score_Point, the 3-star line, then the Response_Result
 * (each operation done or not, each order rule met or not). The Attack_Card conditions are drawn by the card.
 */
export function resultLines(input: ResultInput): LocalizedText[] {
  const lines: LocalizedText[] = [starsLine(input.stars), scoreLine(input.convenience, input.damage)];
  if (input.goal !== null) lines.push(input.goal);
  if (input.response !== null) {
    for (const op of input.response.operations) {
      lines.push(labelled(responseLabel(op.id), op.done ? statusWords.done : statusWords.notDone));
    }
    for (const { rule, result } of input.response.order) {
      const prefix: LocalizedText = {
        en: `${responseLabel(rule.before).en} then ${responseLabel(rule.after).en}`,
        ja: `${responseLabel(rule.before).ja ?? ""}の次に${responseLabel(rule.after).ja ?? ""}`,
      };
      lines.push(labelled(prefix, statusWords[result]));
    }
  }
  return lines;
}
