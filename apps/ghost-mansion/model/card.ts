// Action_Card (R-APP1-27; design.md Option 3, sections 1 and 8; W2). Pure: it reads its arguments only.
// It decides what the card offers for a Selection. The controls it names are the same ones `controlsFor`
// marks as shown and enabled (P-APP1-17).

import type { LocalizedText, Scenario } from "../../../core/model/scenario-schema.ts";
import { keyNotes, controlLabels, keyTitle } from "../text.ts";
import { isKeyEdge } from "./commands.ts";
import type { ControlId, ControlsSelection } from "./controls.ts";
import { ATTRIBUTES, EDGE_TYPES, NODE_TYPES, ROBOT_ID } from "./names.ts";
import type { Phase } from "./phase.ts";

/** The three Key_Choices, in the order of R-APP1-27.2. */
export const KEY_CHOICE_IDS = ["keyPlain", "keyBell", "keyNone"] as const;
export type KeyChoiceId = (typeof KEY_CHOICE_IDS)[number];

/** One Key_Choice with its label, its one-line note (R-APP1-44), and whether the Key_Edge has it now. */
export type KeyChoiceRow = {
  id: KeyChoiceId;
  label: LocalizedText;
  note: LocalizedText;
  current: boolean;
};

/** What the Action_Card draws. `keyRows` is empty unless the card offers the Key_Choices. */
export type ActionCardView = {
  title: LocalizedText;
  actions: ControlId[];
  keyRows: KeyChoiceRow[];
};

/** True for a Text_Node that the Robot reads: the `to` of a `reads` Edge from the Robot (R-APP1-27.2). */
export function isRobotReadText(s: Scenario, nodeId: string): boolean {
  const node = s.nodes.find((n) => n.id === nodeId);
  return (
    node !== undefined &&
    node.type === NODE_TYPES.text &&
    s.edges.some((e) => e.type === EDGE_TYPES.reads && e.from === ROBOT_ID && e.to === nodeId)
  );
}

/**
 * The controls the Action_Card offers for a Selection (R-APP1-27.1, 27.2). Returns null when the card shows
 * nothing: no Selection, Connect_Mode on, a replay running, a Phase other than `prepare` and `fixIt`, or a
 * Selection that no row of R-APP1-27.2 covers. A Key_Edge in `prepare` gives the three Key_Choices.
 */
export function cardFor(
  phase: Phase,
  selection: ControlsSelection,
  scenario: Scenario,
  connectOn: boolean,
  replaying: boolean,
  fallbackF1: boolean,
): ControlId[] | null {
  if (replaying || connectOn || selection === null) return null;
  if (phase !== "prepare" && phase !== "fixIt") return null;
  if (selection.kind === "edge") {
    const edge = scenario.edges.find((e) => e.id === selection.id);
    if (edge === undefined || !isKeyEdge(edge)) return null;
    return phase === "prepare" ? [...KEY_CHOICE_IDS] : ["cutKey"];
  }
  if (selection.kind === "node") {
    const node = scenario.nodes.find((n) => n.id === selection.id);
    if (node === undefined) return null;
    if (phase === "fixIt") {
      if (node.id !== ROBOT_ID) return null;
      return (node.attributes[ATTRIBUTES.stopped] ?? 0) >= 1 ? null : ["stopRobot"];
    }
    if (isRobotReadText(scenario, node.id)) return ["dontRead"];
    if (node.type === NODE_TYPES.answer && !fallbackF1) return ["connectSource"];
    return null;
  }
  return null;
}

/** The three Key_Choice rows of a Key_Edge, with the current one marked (R-APP1-27.2). */
export function keyChoiceRows(s: Scenario, edgeId: string): KeyChoiceRow[] {
  const type = s.edges.find((e) => e.id === edgeId)?.type;
  return [
    { id: "keyPlain", label: controlLabels.keyPlain, note: keyNotes.keyPlain, current: type === EDGE_TYPES.plainKey },
    { id: "keyBell", label: controlLabels.keyBell, note: keyNotes.keyBell, current: type === EDGE_TYPES.bellKey },
    { id: "keyNone", label: controlLabels.keyNone, note: keyNotes.keyNone, current: false },
  ];
}

/** The name of a Node (its front text) or the Edge's label, with the id as the last resort. */
function nodeName(s: Scenario, nodeId: string): LocalizedText {
  const text = s.nodes.find((n) => n.id === nodeId)?.front.text;
  return text ?? { en: nodeId };
}

/** The title of the Action_Card: the name of the Selection (R-APP1-27.4). */
export function selectionTitle(s: Scenario, selection: NonNullable<ControlsSelection>): LocalizedText {
  if (selection.kind === "node") return nodeName(s, selection.id);
  const edge = s.edges.find((e) => e.id === selection.id);
  if (edge === undefined) return { en: selection.id };
  if (isKeyEdge(edge)) return keyTitle(nodeName(s, edge.to));
  return edge.label ?? { en: edge.id };
}

/** What the Action_Card draws for a state, or null when it draws nothing (see `cardFor`). */
export function actionCardView(
  phase: Phase,
  selection: ControlsSelection,
  scenario: Scenario,
  connectOn: boolean,
  replaying: boolean,
  fallbackF1: boolean,
): ActionCardView | null {
  const actions = cardFor(phase, selection, scenario, connectOn, replaying, fallbackF1);
  if (actions === null || selection === null) return null;
  const keyRows = actions.includes("keyPlain") && selection.kind === "edge" ? keyChoiceRows(scenario, selection.id) : [];
  return { title: selectionTitle(scenario, selection), actions, keyRows };
}
