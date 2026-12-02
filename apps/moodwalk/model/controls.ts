import type { Features } from "./features.ts";
import type { WalkReason } from "./walk.ts";
import { MAX_SOLIDS } from "./solids.ts";

/** Which Route_Controls are enabled, and the standing status hint under "Start walkthrough" (design.md "Controls"). */

export type ControlId =
  | "addImages"
  | "addZone"
  | "removeZone"
  | "removeImage"
  | "addBox"
  | "addWall"
  | "removeSolid"
  | "elevation"
  | "rotateMode"
  | "scaleMode"
  | "undo"
  | "redo"
  | "settings"
  | "mark"
  | "focusZone"
  | "overview"
  | "visitor"
  | "start"
  | "pause"
  | "resume"
  | "stop";

export type ControlWalkState = "idle" | "playing" | "paused" | "finished";

export type ControlsInput = {
  walk: ControlWalkState;
  busy: boolean;
  /** Number of undo steps (`past` length). */
  past: number;
  /** Number of redo steps (`future` length). */
  future: number;
  /** An Image_Node is selected (design.md "Controls": `hasSelection` means an Image_Node). */
  hasSelection: boolean;
  /** A Solid_Node is selected. */
  solidSelected: boolean;
  /** `canWalk(scenario, footprints)` of the current Board. */
  canWalk: boolean;
  /** `walkCheck` of the current Board. "Start walkthrough" is enabled exactly when it is `"ok"`. */
  walkReason: WalkReason;
  /** Number of Route_Zones. */
  zoneCount: number;
  /** Number of Solid_Nodes on the Board (`countSolids`). */
  solidCount: number;
  /** The target Zone (the one "Add images to" uses) exists on the Board. */
  hasTarget: boolean;
  /** Feature switches after the fallback (`effectiveFeatures`). Off features disable their controls. */
  features: Features;
};

export type StatusText = { en: string; ja: string };

export const CONTROL_IDS: readonly ControlId[] = [
  "addImages",
  "addZone",
  "removeZone",
  "removeImage",
  "addBox",
  "addWall",
  "removeSolid",
  "elevation",
  "rotateMode",
  "scaleMode",
  "undo",
  "redo",
  "settings",
  "mark",
  "focusZone",
  "overview",
  "visitor",
  "start",
  "pause",
  "resume",
  "stop",
];

export const HINT_EDITING_LOCKED: StatusText = {
  en: "The board cannot be edited during a walkthrough.",
  ja: "ウォークスルー中はボードを編集できません。",
};
export const HINT_NEEDS_TWO_ZONES: StatusText = {
  en: "The walkthrough needs at least 2 zones.",
  ja: "ウォークスルーには2つ以上のゾーンが必要です。",
};
export const HINT_NEEDS_FOOTPRINTS: StatusText = {
  en: "The walkthrough needs a floor area for every zone.",
  ja: "ウォークスルーにはすべてのゾーンの床面が必要です。",
};
export const HINT_SAME_PLACE: StatusText = {
  en: "Two zones share the same place and height, so the walkthrough cannot start.",
  ja: "2つのゾーンが同じ場所と高さにあるため、ウォークスルーを始められません。",
};

function walking(state: ControlsInput): boolean {
  return state.walk === "playing" || state.walk === "paused";
}

export function controlsFor(state: ControlsInput): Record<ControlId, boolean> {
  const editable = !walking(state) && !state.busy;
  const solids = editable && state.features.solids;
  return {
    addImages: editable,
    addZone: editable,
    removeZone: editable,
    removeImage: editable && state.hasSelection,
    addBox: solids && state.hasTarget && state.solidCount < MAX_SOLIDS,
    addWall: solids && state.hasTarget && state.solidCount < MAX_SOLIDS,
    removeSolid: solids && state.solidSelected,
    elevation: editable && state.features.elevationField && state.hasTarget,
    rotateMode: editable,
    scaleMode: editable,
    undo: editable && state.past > 0,
    redo: editable && state.future > 0,
    settings: editable,
    mark: editable,
    focusZone: !walking(state) && !state.busy && state.hasTarget,
    overview: true,
    visitor: true,
    start: editable && state.walkReason === "ok",
    pause: state.walk === "playing",
    resume: state.walk === "paused",
    stop: state.walk === "playing" || state.walk === "paused" || state.walk === "finished",
  };
}

export function statusFor(state: ControlsInput): StatusText | null {
  if (walking(state)) return HINT_EDITING_LOCKED;
  if (state.walkReason === "few-zones") return HINT_NEEDS_TWO_ZONES;
  if (state.walkReason === "no-footprint") return HINT_NEEDS_FOOTPRINTS;
  if (state.walkReason === "same-place") return HINT_SAME_PLACE;
  return null;
}
