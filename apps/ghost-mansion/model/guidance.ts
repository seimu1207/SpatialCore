// Top bar of Ghost Mansion: the Step_Strip, the Goal_Line, and the Hint_Line (R-APP1-25; design.md Option 3,
// sections 1 and 2). Pure: it reads only its arguments and the UI texts of `text.ts`. No DOM, no clock, no random.

import type { LocalizedText } from "../../../core/model/scenario-schema.ts";
import {
  continueFix,
  continueResult,
  controlLabels,
  goalFixIt,
  goalGhostNight,
  goalLookBack,
  goalPrepare,
  goalSample,
  hiddenFollowed,
  hintConnect,
  hintDontRead,
  hintKey,
  hintLookBack,
  hintNightEnded,
  hintNow,
  hintPrepare,
  hintSampleDone,
  hintSampleNext,
  hintWatchReplay,
  incident,
  phaseNames,
} from "../text.ts";
import type { ActionCardView } from "./card.ts";
import { KEY_CHOICE_IDS } from "./card.ts";
import type { ControlId, ControlState } from "./controls.ts";
import type { Phase } from "./phase.ts";

/** The five Phases in the loop order of intent.md 4.2. */
export const PHASE_ORDER: readonly Phase[] = ["sample", "prepare", "ghostNight", "fixIt", "lookBack"];

export type StepMark = "done" | "current" | "todo";
export type StepStripItem = { phase: Phase; name: LocalizedText; mark: StepMark };

/** The fields of `GameViewState` that the top bar reads. `GameViewState` has them, so it can be passed as is. */
export type GuidanceInput = {
  phase: Phase;
  controls: Record<ControlId, ControlState>;
  /** A replay runs (the Sample damage replay, the Night_Timeline, the Fix It replay, or the Look Back replay). */
  replaying: boolean;
  /** Label of the current step of a night replay; null otherwise. */
  stepLabel: LocalizedText | null;
  /** True when the current step of the night replay is a Robot_Job (not a damage step). */
  stepIsRobotJob: boolean;
  /** True on the hidden-command step of a night where the attack succeeds (R-APP1-15.3). */
  hiddenFollowed: boolean;
  /** What the Action_Card offers, or null (R-APP1-27). */
  actionCard: ActionCardView | null;
};

/** Five marks: the phases before `phase` are done, `phase` is current, the rest are to do (R-APP1-25.1). */
export function stepStrip(phase: Phase): StepStripItem[] {
  const current = PHASE_ORDER.indexOf(phase);
  return PHASE_ORDER.map((p, i): StepStripItem => ({
    phase: p,
    name: phaseNames[p],
    mark: i < current ? "done" : i === current ? "current" : "todo",
  }));
}

const GOALS: Record<Phase, LocalizedText> = {
  sample: goalSample,
  prepare: goalPrepare,
  ghostNight: goalGhostNight,
  fixIt: goalFixIt,
  lookBack: goalLookBack,
};

/** The one Goal_Line of a Phase (R-APP1-25.2). */
export function goalLine(phase: Phase): LocalizedText {
  return GOALS[phase];
}

/**
 * The one primary action of a state (R-APP1-26.1, 26.2, P-APP1-13). It is `null` while a replay runs. It is
 * never a control that is not shown and enabled (R-APP1-26.3). The Sample step names `next` while a
 * Precondition is still hidden, and `toPrepare` after the last one.
 */
export function primaryAction(s: Pick<GuidanceInput, "phase" | "controls" | "replaying">): ControlId | null {
  if (s.replaying) return null;
  let candidate: ControlId;
  switch (s.phase) {
    case "sample":
      candidate = s.controls.next.enabled ? "next" : "toPrepare";
      break;
    case "prepare":
      candidate = "startNight";
      break;
    case "ghostNight":
      candidate = "continueNight";
      break;
    case "fixIt":
      candidate = "toLookBack";
      break;
    case "lookBack":
      candidate = "prepareAgain";
      break;
  }
  const state = s.controls[candidate];
  return state.shown && state.enabled ? candidate : null;
}

/**
 * The label of a primary action: the Localized_Text of its control (R-APP1-26.5). `continueNight` says where it
 * leads (R-APP1-26.7): "See what to fix" when the Damage_Set is not empty, else "See the result".
 */
export function primaryLabel(id: ControlId, nightDamageEmpty = false): LocalizedText {
  if (id === "continueNight") return nightDamageEmpty ? continueResult : continueFix;
  return controlLabels[id];
}

/**
 * The context buttons on screen, in order (R-APP1-27, 46): the Action_Card actions, then Connect_Mode's
 * "cancel" when it is on, else the Fix It "consult". The three Key_Choices appear as three ids here.
 */
export function contextControls(s: Pick<GuidanceInput, "controls" | "actionCard">): ControlId[] {
  const ids: ControlId[] = [];
  if (s.actionCard !== null) ids.push(...s.actionCard.actions);
  // Look Back's "replay" is offered only when no replay runs (its enabled mark is the same condition).
  if (s.controls.replay.shown && s.controls.replay.enabled) ids.push("replay");
  if (s.controls.cancel.shown) ids.push("cancel");
  else if (s.controls.consult.shown) ids.push("consult");
  return ids;
}

/**
 * The buttons counted by R-APP1-46 (decided 2026-12-02, Q31). The primary action counts 1 when it is a
 * button. The three Key_Choices count as one group. Undo and redo and the top-bar links are not counted.
 */
export function countButtons(s: Pick<GuidanceInput, "phase" | "controls" | "replaying" | "actionCard">): {
  primary: number;
  context: number;
} {
  const keys = new Set<ControlId>(KEY_CHOICE_IDS);
  const ids = contextControls(s);
  const keyGroup = ids.some((id) => keys.has(id)) ? 1 : 0;
  const others = ids.filter((id) => !keys.has(id)).length;
  return { primary: primaryAction(s) === null ? 0 : 1, context: keyGroup + others };
}

function nowLine(job: LocalizedText): LocalizedText {
  return { en: `${hintNow.en} ${job.en}`, ja: `${hintNow.ja ?? ""}${job.ja ?? job.en}` };
}

/**
 * The Hint_Line for a state. The rows are checked in order, and the first that matches is used. The order
 * follows design.md Option 3, section 2, with two changes: the hidden-command line is checked before the
 * Robot_Job label (the hidden step is also a Robot_Job step, and R-APP1-25.4 needs the line there), and
 * the Sample line after the last Precondition is "Go to Prepare", not "Next" (which is then disabled).
 * In Fix It without a replay, the incident line is always shown (R-APP1-25.3), so no Fix It row of the
 * table is reached after it.
 */
export function hintLine(s: GuidanceInput): LocalizedText {
  const c = s.controls;
  if (c.cancel.shown) return hintConnect;
  if (s.replaying) {
    if (s.hiddenFollowed) return hiddenFollowed;
    if (s.stepIsRobotJob && s.stepLabel !== null) return nowLine(s.stepLabel);
    return hintWatchReplay;
  }
  switch (s.phase) {
    case "sample":
      return c.next.enabled ? hintSampleNext : hintSampleDone;
    case "prepare":
      // Key_Choices and "don't read" are shown in every Prepare; they are enabled only for their selection.
      if (c.keyPlain.enabled) return hintKey;
      if (c.dontRead.enabled) return hintDontRead;
      return hintPrepare;
    case "ghostNight":
      return hintNightEnded;
    case "fixIt":
      return incident;
    case "lookBack":
      return hintLookBack;
  }
}
