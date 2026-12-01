/**
 * The part of the View_State that decides whether a Zone Gesture (move, resize, height) may start.
 * It is written against this narrow shape, not against `ViewState`, so the rule runs before `ViewState`
 * has the Zone fields (R-VIEW-27.9, FV10). `ViewState` satisfies it structurally.
 */
export type ZoneGestureView = {
  editMode: "view" | "edit";
  zoneEditing: boolean;
  selection: { kind: string } | null;
  connect: unknown;
  walk: { state: string };
};

/**
 * A Zone Gesture starts only in `edit` mode with Zone_Editing on, a Zone selected, connect off,
 * and the walkthrough idle or finished.
 */
export function canStartZoneGesture(view: ZoneGestureView): boolean {
  return (
    view.editMode === "edit" &&
    view.zoneEditing &&
    view.selection?.kind === "zone" &&
    view.connect === null &&
    (view.walk.state === "idle" || view.walk.state === "finished")
  );
}
