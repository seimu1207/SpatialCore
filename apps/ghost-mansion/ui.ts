// Overlay of Ghost Mansion (design.md Option 3, sections 1 to 5). The Core_View fills the page, and this file
// draws every other element over it: the Top_Bar, the Action_Card with its Key_Choice rows and context
// buttons, the one Primary_Action, the tool buttons, and the texts of each Phase. It draws only with
// `createElement`, `createElementNS`, and `textContent`; never `innerHTML` (R-APP1-22.3, R-APP1-24.6).
// It decides nothing: it reads `GameViewState` and the pure functions of `model/`, and reports presses to `act`.

import type { LocalizedText } from "../../core/model/scenario-schema.ts";
import type { ControlId, GameViewState, UiSink } from "./controller.ts";
import { KEY_CHOICE_IDS, type KeyChoiceRow } from "./model/card.ts";
import { contextControls, goalLine, hintLine, primaryAction, primaryLabel, stepStrip } from "./model/guidance.ts";
import { responseLabel } from "./model/result-text.ts";
import type { Phase } from "./model/phase.ts";
import {
  canBreak,
  checklistTitle,
  controlLabels,
  counterTitle,
  fogNote,
  keyNow,
  notYet,
  phaseNames,
  planSummary,
  planTitle,
  reachNote,
  scoreLabels,
  statusWords,
  watchingNight,
  watchingReplay,
} from "./text.ts";

/** The English text of the alert line `render` draws, or null when there is none. */
export function noticeLine(state: Pick<GameViewState, "notice">): string | null {
  return state.notice === null ? null : state.notice.en;
}

/** The mark after a Precondition label (R-APP1-05.6): "Not yet" until its Sample step, then Met or Not met. */
export function preconditionMark(revealed: boolean, holds: boolean): LocalizedText {
  if (!revealed) return notYet;
  return holds ? statusWords.met : statusWords.notMet;
}

/** The counters show in Look Back, and in Sample once every Precondition is shown (R-APP1-05.6). */
export function showsCounters(phase: Phase, sampleShown: number, preconditionCount: number): boolean {
  return phase === "lookBack" || (phase === "sample" && sampleShown >= preconditionCount);
}

function opLabel(id: string): string {
  return responseLabel(id).en;
}

export type PanelOptions = {
  /** Presses of a control; `arg` is the preset id for `preset`. */
  act: (control: ControlId, arg?: string) => void;
  /** ViewPresets of the View_Settings, in order. */
  presets: { id: string; label: LocalizedText }[];
  /** Href of the back link (always shown, R-APP1-01.3). */
  backHref: string;
};

function el<K extends keyof HTMLElementTagNameMap>(tag: K, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
}

/** A big number with a small label. */
function stat(label: string, value: number, bad = false): HTMLElement {
  const box = el("div");
  box.className = bad ? "gm-stat gm-stat-bad" : "gm-stat";
  const number = el("span", String(value));
  number.className = "gm-stat-num";
  const caption = el("span", label);
  caption.className = "gm-stat-label";
  box.append(number, caption);
  return box;
}

/** A block of text lines (the Night_Result and the Result_Screen, R-APP1-31.1, 31.5). Text only, no chart. */
function textBlock(title: string, lines: readonly LocalizedText[]): HTMLElement {
  const box = el("section");
  box.className = "gm-card gm-result";
  box.appendChild(el("h3", title));
  for (const line of lines) box.appendChild(el("p", line.en));
  return box;
}

export function createPanel(root: HTMLElement, options: PanelOptions): UiSink {
  // The regions of the overlay. Each one is filled again on every render (see `render`).
  const topBar = el("header");
  topBar.className = "gm-topbar";
  const mid = el("div");
  mid.className = "gm-mid";
  const left = el("div");
  left.className = "gm-col";
  const center = el("div");
  center.className = "gm-center";
  const right = el("div");
  right.className = "gm-col gm-right";
  mid.append(left, center, right);
  const bottom = el("div");
  bottom.className = "gm-bottom";
  const bottomMid = el("div");
  bottomMid.className = "gm-bottom-mid";
  const context = el("div");
  context.className = "gm-context";
  const primaryBox = el("div");
  primaryBox.className = "gm-primary-box";
  bottomMid.append(context, primaryBox);
  const tools = el("div");
  tools.className = "gm-tools";
  bottom.append(bottomMid, tools);
  root.replaceChildren(topBar, mid, bottom);

  function button(control: ControlId, label: string, arg?: string, className = "gm-btn"): HTMLButtonElement {
    const b = el("button", label);
    b.type = "button";
    b.className = className;
    b.dataset["key"] = `${control}:${arg ?? ""}`;
    b.addEventListener("click", () => options.act(control, arg));
    return b;
  }

  function link(label: string, onPress: () => void, current = false): HTMLAnchorElement {
    const a = el("a", label);
    a.href = "#";
    if (current) a.setAttribute("aria-current", "true");
    a.addEventListener("click", (event) => {
      event.preventDefault();
      onPress();
    });
    return a;
  }

  /** The Top_Bar (R-APP1-25, 24.4): links, the Step_Strip, the Goal_Line, and the Hint_Line. */
  function topBarNodes(state: GameViewState): HTMLElement[] {
    const nav = el("nav");
    nav.className = "gm-links";
    nav.setAttribute("aria-label", "Pages and views");
    const back = el("a", controlLabels.back.en);
    back.href = options.backHref;
    nav.appendChild(back);
    for (const preset of options.presets) {
      nav.appendChild(link(preset.label.en, () => options.act("preset", preset.id), preset.id === state.presetId));
    }
    if (state.controls.startOver.shown) nav.appendChild(link(controlLabels.startOver.en, () => options.act("startOver")));

    const strip = el("ol");
    strip.className = "gm-strip";
    strip.setAttribute("aria-label", "Steps");
    for (const step of stepStrip(state.phase)) {
      const item = el("li");
      const symbol = step.mark === "done" ? "✓" : step.mark === "current" ? "●" : "○";
      item.className = `gm-step gm-step-${step.mark}`;
      if (step.mark === "current") item.setAttribute("aria-current", "step");
      item.append(el("span", symbol), document.createTextNode(` ${step.name.en}`));
      strip.appendChild(item);
    }
    const goal = el("p", goalLine(state.phase).en);
    goal.className = "gm-goal";
    const hint = el("p", hintLine(state).en);
    hint.className = "gm-hint";
    return [nav, strip, goal, hint];
  }

  /** The Precondition list of the Attack_Card (R-APP1-13.1, 18.3). In Sample a Precondition is hidden until shown. */
  function card(state: GameViewState): HTMLElement {
    const box = el("section");
    box.className = "gm-card";
    const attack = state.card;
    box.appendChild(el("h3", planTitle.en));
    box.appendChild(el("p", planSummary.en));
    const name = el("h4", attack.name.en);
    name.className = "gm-attack-name";
    box.appendChild(name);
    box.appendChild(el("p", attack.attackerGoal.en));
    const list = el("ul");
    attack.preconditions.forEach((pre, i) => {
      const holds = state.preconditions.find((p) => p.id === pre.id)?.holds === true;
      // In Sample, a Precondition is described only after its "Next" step.
      const revealed = state.phase !== "sample" || i < state.sampleShown;
      const item = el("li", `${pre.label.en}: ${preconditionMark(revealed, holds).en}`);
      if (state.phase === "lookBack" && !holds) item.appendChild(el("em", ` ${canBreak.en}`));
      list.appendChild(item);
    });
    box.appendChild(list);
    if (showsCounters(state.phase, state.sampleShown, attack.preconditions.length)) {
      box.appendChild(el("h4", counterTitle.en));
      const counters = el("ul");
      for (const counter of attack.counters) counters.appendChild(el("li", counter.en));
      box.appendChild(counters);
    }
    return box;
  }

  /** Left column: the Attack_Card in Sample and Look Back (R-APP1-24.2). */
  function leftNodes(state: GameViewState): HTMLElement[] {
    return state.phase === "sample" || state.phase === "lookBack" ? [card(state)] : [];
  }

  /** Right column: the Prepare numbers (R-APP1-28.1, 28.3), the Fix It checklist, and the fog note. */
  function rightNodes(state: GameViewState): HTMLElement[] {
    const nodes: HTMLElement[] = [];
    if (state.status !== null) {
      const box = el("section");
      box.className = "gm-card";
      const row = el("div");
      row.className = "gm-stats";
      row.append(stat(scoreLabels.convenience.en, state.status.convenience), stat(scoreLabels.damage.en, state.status.damage, true));
      box.appendChild(row);
      if (state.status.reachScore !== state.status.damage) box.appendChild(el("p", reachNote(state.status.reachScore).en));
      if (state.starGoalLine !== null) {
        const line = el("p", state.starGoalLine.en);
        line.className = "gm-star-goal";
        box.appendChild(line);
      }
      nodes.push(box);
    }
    if (state.phase === "fixIt" && state.response !== null) {
      const box = el("section");
      box.className = state.replaying ? "gm-card gm-disabled" : "gm-card";
      box.appendChild(el("h3", checklistTitle.en));
      const list = el("ul");
      for (const op of state.response.operations) {
        list.appendChild(el("li", `${opLabel(op.id)}: ${(op.done ? statusWords.done : statusWords.notDone).en}`));
      }
      box.appendChild(list);
      nodes.push(box);
    }
    nodes.push(el("p", fogNote.en));
    nodes.at(-1)?.classList.add("gm-fog");
    return nodes;
  }

  /**
   * The centre: the notice line (R-APP1-02.4, 06.5, 43.3), then the Night_Result after Ghost Night (R-APP1-31.5),
   * or the Result_Screen in Look Back (R-APP1-31.1). Each is drawn as text only.
   */
  function centreNodes(state: GameViewState): HTMLElement[] {
    const nodes: HTMLElement[] = [];
    const notice = noticeLine(state);
    if (notice !== null) {
      const alert = el("p", notice);
      alert.className = "gm-notice";
      alert.setAttribute("role", "alert");
      nodes.push(alert);
    }
    if (state.nightText !== null) nodes.push(textBlock(phaseNames.ghostNight.en, state.nightText));
    if (state.resultText !== null) nodes.push(textBlock(phaseNames.lookBack.en, state.resultText));
    return nodes;
  }

  /** One Key_Choice per row: the button, and the one-line note (R-APP1-44). The three rows count as one group. */
  function keyRowsBox(rows: readonly KeyChoiceRow[]): HTMLElement {
    const box = el("div");
    box.className = "gm-keys";
    for (const row of rows) {
      const item = el("div");
      item.className = "gm-keyrow";
      const b = button(row.id, row.current ? `${row.label.en} (${keyNow.en})` : row.label.en);
      b.setAttribute("aria-pressed", row.current ? "true" : "false");
      item.append(b, el("p", row.note.en));
      box.appendChild(item);
    }
    return box;
  }

  /** The Action_Card and the context buttons (R-APP1-27, 46), above the Primary_Action. */
  function contextNodes(state: GameViewState): HTMLElement[] {
    const nodes: HTMLElement[] = [];
    const actionCard = state.actionCard;
    if (actionCard !== null) {
      nodes.push(el("h3", actionCard.title.en));
      if (actionCard.keyRows.length > 0) nodes.push(keyRowsBox(actionCard.keyRows));
    }
    const keys = new Set<ControlId>(KEY_CHOICE_IDS);
    for (const id of contextControls(state)) {
      if (keys.has(id)) continue;
      nodes.push(button(id, controlLabels[id].en));
    }
    return nodes;
  }

  /** The one Primary_Action (R-APP1-26). While a replay runs it is a line of text, not a button (R-APP1-26.4). */
  function primaryNodes(state: GameViewState): HTMLElement[] {
    const id = primaryAction(state);
    if (id !== null) return [button(id, primaryLabel(id, state.nightDamageEmpty).en, undefined, "gm-btn gm-primary")];
    const waiting = el("p", (state.phase === "ghostNight" ? watchingNight : watchingReplay).en);
    waiting.className = "gm-waiting";
    return [waiting];
  }

  /** The undo and redo controls (R-APP1-19.1, 24.4). Shown in prepare and fixIt; disabled while a replay runs. */
  function toolNodes(state: GameViewState): HTMLElement[] {
    const nodes: HTMLElement[] = [];
    if (state.controls.undo.shown) {
      const undo = button("undo", controlLabels.undo.en, undefined, "gm-btn gm-tool");
      undo.disabled = !state.controls.undo.enabled;
      nodes.push(undo);
    }
    if (state.controls.redo.shown) {
      const redo = button("redo", controlLabels.redo.en, undefined, "gm-btn gm-tool");
      redo.disabled = !state.controls.redo.enabled;
      nodes.push(redo);
    }
    return nodes;
  }

  function render(state: GameViewState): void {
    // Keep keyboard focus on the same control after the rebuild (skipped if it is gone or disabled).
    const focused = document.activeElement;
    const focusKey = focused instanceof HTMLElement && root.contains(focused) ? (focused.dataset["key"] ?? null) : null;

    topBar.replaceChildren(...topBarNodes(state));
    left.replaceChildren(...leftNodes(state));
    center.replaceChildren(...centreNodes(state));
    right.replaceChildren(...rightNodes(state));
    context.replaceChildren(...contextNodes(state));
    primaryBox.replaceChildren(...primaryNodes(state));
    tools.replaceChildren(...toolNodes(state));

    if (focusKey !== null) {
      const same = [...root.querySelectorAll<HTMLButtonElement>("button[data-key]")].find(
        (b) => b.dataset["key"] === focusKey && !b.disabled,
      );
      same?.focus();
    }
  }

  return { render };
}
