import { describe, expect, it } from "vitest";
import { createHistory, executeCommand, type History } from "../../model/history.ts";
import type { EditCommand } from "../../model/commands.ts";
import { createTimeline } from "../../model/timeline.ts";
import type { Timeline } from "../../model/rule-schema.ts";
import type { Scenario } from "../../model/scenario-schema.ts";
import { loadViewSettings, type ViewSettings } from "../helpers/settings-schema.ts";
import { loadTheme } from "../helpers/theme-schema.ts";
import { NEUTRAL_THEME } from "../helpers/neutral-theme.ts";
import { initialViewState, type Selection, type ViewAction } from "../helpers/view-state.ts";
import type { ZoneFootprint } from "../helpers/settings-schema.ts";
import { zoneElevationCommand } from "../helpers/zone-elevation.ts";
import { ViewStore, type EditReport, type TimelineReport } from "./view-store.ts";

const label = { en: "x", ja: "x" };
const pose = { position: { x: 0, y: 5, z: 8 }, target: { x: 0, y: 0, z: 0 } };
const pose2 = { position: { x: 1, y: 5, z: 8 }, target: { x: 0, y: 0, z: 0 } };
const origin = { x: 0, y: 0, z: 0 };
const one = { x: 1, y: 1, z: 1 };

function node(id: string, zone: string | undefined, x: number) {
  return {
    id,
    type: "card",
    position: { x, y: 0, z: 0 },
    rotation: origin,
    scale: one,
    front: { text: label },
    ...(zone === undefined ? {} : { zone }),
    metadata: {},
    attributes: {},
  };
}

const scenario: Scenario = {
  schemaVersion: 1,
  id: "s",
  title: label,
  nodes: [node("n1", "a", 0), node("n2", "b", 3)],
  edges: [],
  zones: [
    { id: "a", label, order: 0, elevation: 0, enclosed: false },
    { id: "b", label, order: 1, elevation: 0, enclosed: false },
  ],
};

function settings(): ViewSettings {
  const r = loadViewSettings({
    zoneFootprints: [
      { kind: "rect", id: "a", x: 0, z: 0, width: 1, depth: 1 },
      { kind: "rect", id: "b", x: 3, z: 0, width: 1, depth: 1 },
    ],
    presets: [
      { id: "p1", label, pose, filter: { edgeRule: "bothEnds" } },
      { id: "p2", label, pose: pose2, filter: { zones: ["a"], edgeRule: "bothEnds" } },
    ],
    paths: [
      { id: "zones", fromZones: { height: 1 } },
      { id: "wp", waypoints: [pose, pose2] },
    ],
    detailDistance: 3,
    snapStep: 0.5,
    wallHeight: 1,
    editMode: "edit",
    stepDuration: 1,
  });
  if (!r.ok) throw new Error("bad fixture");
  return r.settings;
}

function makeHistory(): History {
  const r = createHistory(scenario);
  if (!r.ok) throw new Error("bad fixture");
  return r.history;
}

function timeline(zones: string[]): Timeline {
  const r = createTimeline(
    zones.map((z, i) => ({ id: `t${i}`, targets: [{ kind: "zone" as const, id: z }], effects: [] })),
  );
  if (!r.ok) throw new Error("bad fixture");
  return r.value;
}

function setup() {
  const edits: EditReport[] = [];
  const walks: [string, number][] = [];
  const tls: TimelineReport[] = [];
  const theme = loadTheme(NEUTRAL_THEME);
  if (!theme.ok) throw new Error("bad theme");
  const s = settings();
  const store = new ViewStore({
    history: makeHistory(),
    settings: s,
    theme: theme.theme,
    view: initialViewState(s),
    onEdit: (r) => edits.push(r),
    onWalk: (st, p) => walks.push([st, p]),
    onTimeline: (r) => tls.push(r),
  });
  return { store, edits, walks, tls };
}

const move: EditCommand = { kind: "updateNode", id: "n1", changes: { position: { x: 5, y: 0, z: 0 } } };

describe("ViewStore edits", () => {
  it("execute passes the new History to onEdit and uses it at once (16.2, D12)", () => {
    const { store, edits } = setup();
    store.execute(move);
    const h = store.getSnapshot().history;
    expect(h.present.nodes[0].position.x).toBe(5);
    expect(h.past).toHaveLength(1);
    expect(edits).toEqual([{ kind: "history", history: h }]);
  });

  it("a rejected command keeps the History and reports errors (16.6)", () => {
    const { store, edits } = setup();
    const before = store.getSnapshot().history;
    store.execute({ kind: "removeNode", id: "missing" });
    expect(store.getSnapshot().history).toBe(before);
    expect(edits).toHaveLength(1);
    const r = edits[0];
    expect(r.kind).toBe("errors");
    if (r.kind === "errors") {
      expect(r.context).toBe("edit");
      expect(r.history).toBe(before);
      expect(r.errors.length).toBeGreaterThan(0);
    }
  });

  it("undo and redo call onEdit once per call, also when nothing changes (16.1, 16.7)", () => {
    const { store, edits } = setup();
    const start = store.getSnapshot().history;
    store.undo();
    expect(edits).toEqual([{ kind: "history", history: start }]);
    expect(store.getSnapshot().history).toBe(start);
    store.execute(move);
    edits.length = 0;
    store.undo();
    expect(edits).toHaveLength(1);
    expect(store.getSnapshot().history.present.nodes[0].position.x).toBe(0);
    store.redo();
    expect(edits).toHaveLength(2);
    expect(store.getSnapshot().history.present.nodes[0].position.x).toBe(5);
    store.redo();
    expect(edits).toHaveLength(3);
    expect(edits.every((e) => e.kind === "history")).toBe(true);
  });

  it("a removed Node clears the Selection through modelChanged", () => {
    const { store } = setup();
    store.dispatch({ type: "select", selection: { kind: "node", id: "n1" } });
    expect(store.getSnapshot().view.selection).toEqual({ kind: "node", id: "n1" });
    store.execute({ kind: "removeNode", id: "n1" });
    expect(store.getSnapshot().view.selection).toBeNull();
  });

  it("setHistory keeps the preset and reports newly missing zone refs (2.8, 3.4)", () => {
    const { store, edits } = setup();
    store.setPreset("p2");
    const view = store.getSnapshot().view;
    const next = makeHistory();
    const noZoneA = createHistory({ ...scenario, zones: [scenario.zones[1]], nodes: [scenario.nodes[1]] });
    if (!noZoneA.ok) throw new Error("bad fixture");
    store.setHistory(noZoneA.history);
    expect(store.getSnapshot().history).toBe(noZoneA.history);
    expect(store.getSnapshot().view.activePresetId).toBe(view.activePresetId);
    expect(edits.some((e) => e.kind === "errors" && e.context === "settings")).toBe(true);
    edits.length = 0;
    store.setHistory(next);
    expect(edits).toEqual([]);
  });
});

describe("ViewStore handle checks", () => {
  it("setPreset with an unknown id reports presetId and changes nothing (8.6)", () => {
    const { store, edits } = setup();
    const before = store.getSnapshot().view;
    store.setPreset("nope");
    expect(store.getSnapshot().view).toBe(before);
    expect(edits).toHaveLength(1);
    const r = edits[0];
    if (r.kind !== "errors") throw new Error("expected errors");
    expect(r.context).toBe("preset");
    expect(r.errors.map((e) => e.path)).toEqual(["presetId"]);
  });

  it("setPreset starts a move from the reported camera and applies the filter when it ends (8.2, 8.3)", () => {
    const { store } = setup();
    store.reportCamera(pose2);
    store.setPreset("p2");
    expect(store.getSnapshot().view.transition?.from).toEqual(pose2);
    expect(store.getSnapshot().view.shownPresetId).toBe("p1");
    store.dispatch({ type: "tick", dt: 0.7 });
    expect(store.getSnapshot().view.shownPresetId).toBe("p2");
  });

  it("setTheme keeps the old Theme on failure (19.7)", () => {
    const { store, edits } = setup();
    const before = store.getSnapshot().theme;
    store.setTheme({ nope: 1 });
    expect(store.getSnapshot().theme).toBe(before);
    expect(edits).toHaveLength(1);
    expect(edits[0]).toMatchObject({ kind: "errors", context: "theme" });
    store.setTheme({ ...before, background: "#112233" });
    expect(store.getSnapshot().theme.background).toBe("#112233");
    expect(edits).toHaveLength(1);
  });

  it("setEffects keeps the previous list on failure (10.1)", () => {
    const { store, edits } = setup();
    const good = [{ effect: "haze", target: { kind: "node", id: "n1" }, source: "r" }];
    store.setEffects(good);
    expect(store.getSnapshot().appEffects).toEqual(good);
    store.setEffects([{ effect: "", target: { kind: "node", id: "n1" }, source: "r" }]);
    expect(store.getSnapshot().appEffects).toEqual(good);
    const r = edits[0];
    expect(r).toMatchObject({ kind: "errors", context: "effects" });
    if (r.kind === "errors") expect(r.errors[0].path.startsWith("effects.0")).toBe(true);
  });

  it("startWalk reports bad arguments and changes nothing (17.8, 9.5)", () => {
    const { store, edits } = setup();
    const before = store.getSnapshot().view;
    store.startWalk("nope", 0);
    expect(store.getSnapshot().view).toBe(before);
    const r = edits[0];
    expect(r).toMatchObject({ kind: "errors", context: "walk" });
    if (r.kind === "errors") expect(r.errors.map((e) => e.path)).toEqual(["pathId", "duration"]);
  });

  it("startWalk on a zone path that cannot be built reports paths.<index> (9.5)", () => {
    const { store, edits } = setup();
    const one = createHistory({ ...scenario, zones: [scenario.zones[0]], nodes: [scenario.nodes[0]] });
    if (!one.ok) throw new Error("bad fixture");
    store.setHistory(one.history);
    edits.length = 0;
    store.startWalk("zones", 2);
    expect(store.getSnapshot().view.walk.state).toBe("idle");
    const r = edits[0];
    if (r.kind !== "errors") throw new Error("expected errors");
    expect(r.errors[0].path).toBe("paths.0");
  });

  it("startWalk with a bad linked Timeline reports a timeline path and starts nothing (17.12)", () => {
    const { store, edits } = setup();
    store.startWalk("zones", 2, timeline(["a"]));
    expect(store.getSnapshot().view.walk.state).toBe("idle");
    expect(store.getSnapshot().view.timeline).toBeNull();
    const r = edits[0];
    if (r.kind !== "errors") throw new Error("expected errors");
    expect(r.errors.every((e) => e.path.startsWith("timeline"))).toBe(true);
    store.startWalk("wp", 2, timeline(["a", "b"]));
    expect(store.getSnapshot().view.walk.state).toBe("idle");
  });

  it("a linked walk reports walk and timeline events on flush (17.1, 18.1)", () => {
    const { store, walks, tls } = setup();
    store.startWalk("zones", 2, timeline(["a", "b"]));
    expect(store.getSnapshot().view.walk.state).toBe("playing");
    expect(tls).toEqual([]);
    store.dispatch({ type: "tick", dt: 1 });
    store.flush();
    expect(tls[0]).toEqual({ kind: "position", position: 0 });
    expect(walks).toEqual([["playing", 0.5]]);
    store.flush();
    expect(walks).toHaveLength(1);
    store.dispatch({ type: "tick", dt: 1.5 });
    store.flush();
    expect(walks.at(-1)).toEqual(["finished", 1]);
    expect(tls).toContainEqual({ kind: "end" });
  });

  it("startTimeline rejects a bad Timeline and keeps the playback (18.9)", () => {
    const { store, edits } = setup();
    store.startTimeline(timeline(["a"]));
    const running = store.getSnapshot().view.timeline;
    expect(running).not.toBeNull();
    store.startTimeline({ steps: [] });
    expect(store.getSnapshot().view.timeline).toBe(running);
    expect(edits[0]).toMatchObject({ kind: "errors", context: "timeline" });
  });

  it("connectOn rejects a blank type (15.1)", () => {
    const { store, edits } = setup();
    store.connectOn("  ");
    expect(store.getSnapshot().view.connect).toBeNull();
    const r = edits[0];
    if (r.kind !== "errors") throw new Error("expected errors");
    expect(r.context).toBe("edit");
    expect(r.errors.map((e) => e.path)).toEqual(["edgeType"]);
    store.connectOn("link");
    expect(store.getSnapshot().view.connect).toEqual({ edgeType: "link", first: null });
  });
});

describe("ViewStore single-cause reports", () => {
  it("startWalk with only a bad pathId reports pathId and keeps the view (17.8)", () => {
    const { store, edits } = setup();
    const before = store.getSnapshot().view;
    store.startWalk("nope", 2);
    expect(store.getSnapshot().view).toBe(before);
    const r = edits[0];
    if (r.kind !== "errors") throw new Error("expected errors");
    expect(r.errors.map((e) => e.path)).toEqual(["pathId"]);
  });

  it("startWalk with a duration of 0 reports duration and keeps the Walk_State (17.8)", () => {
    const { store, edits } = setup();
    const before = store.getSnapshot().view;
    store.startWalk("wp", 0);
    expect(store.getSnapshot().view).toBe(before);
    expect(store.getSnapshot().view.walk.state).toBe("idle");
    const r = edits[0];
    if (r.kind !== "errors") throw new Error("expected errors");
    expect(r.errors.map((e) => e.path)).toEqual(["duration"]);
  });

  it("setHistory reports the newly missing zone ref exactly once (2.8)", () => {
    const { store, edits } = setup();
    const noZoneA = createHistory({ ...scenario, zones: [scenario.zones[1]], nodes: [scenario.nodes[1]] });
    if (!noZoneA.ok) throw new Error("bad fixture");
    store.setHistory(noZoneA.history);
    expect(edits).toHaveLength(1);
    expect(edits[0]).toMatchObject({ kind: "errors", context: "settings" });
    store.setHistory(noZoneA.history);
    expect(edits).toHaveLength(1);
  });
});

describe("ViewStore subscription and stop", () => {
  it("notifies subscribers with a new snapshot on change only", () => {
    const { store } = setup();
    let calls = 0;
    const off = store.subscribe(() => calls++);
    const a = store.getSnapshot();
    expect(store.getSnapshot()).toBe(a);
    store.setGizmoMode("scale");
    expect(calls).toBeGreaterThan(0);
    expect(store.getSnapshot()).not.toBe(a);
    const n = calls;
    off();
    store.setGizmoMode("rotate");
    expect(calls).toBe(n);
  });

  it("an idle tick keeps the same snapshot object and does not notify (D17)", () => {
    const { store } = setup();
    let calls = 0;
    store.subscribe(() => calls++);
    const a = store.getSnapshot();
    store.dispatch({ type: "tick", dt: 0.016 });
    store.dispatch({ type: "tick", dt: 0.016 });
    expect(store.getSnapshot()).toBe(a);
    expect(calls).toBe(0);
  });

  it("after stop no callback is called and nothing changes (3.5, 3.6)", () => {
    const { store, edits, walks, tls } = setup();
    store.startTimeline(timeline(["a"]));
    store.stop();
    store.stop();
    const snap = store.getSnapshot();
    store.execute(move);
    store.undo();
    store.setPreset("nope");
    store.setHistory(makeHistory());
    store.startWalk("wp", 1);
    store.dispatch({ type: "tick", dt: 5 });
    store.flush();
    expect(store.getSnapshot()).toBe(snap);
    expect(edits).toEqual([]);
    expect(walks).toEqual([]);
    expect(tls).toEqual([]);
  });
});

describe("ViewStore stop drops pending Timeline events", () => {
  it("stopTimeline before flush gives no position or end callback (18.7)", () => {
    const { store, tls } = setup();
    store.startTimeline(timeline(["a", "b"]));
    store.stopTimeline();
    store.flush();
    expect(tls).toEqual([]);
    expect(store.getSnapshot().view.timeline).toBeNull();
  });

  it("stopWalk of a linked Walkthrough before flush gives no Timeline callback (17.14, 18.7)", () => {
    const { store, tls } = setup();
    store.startWalk("zones", 2, timeline(["a", "b"]));
    store.stopWalk();
    store.flush();
    expect(tls).toEqual([]);
  });

  it("a flushed position stays reported; only later pending ones are dropped", () => {
    const { store, tls } = setup();
    store.startTimeline(timeline(["a", "b"]));
    store.flush();
    expect(tls).toEqual([{ kind: "position", position: 0 }]);
    store.stopTimeline();
    store.flush();
    expect(tls).toHaveLength(1);
  });
});

function setupSelect(withEdge = false, withOnSelect = true) {
  const picks: Selection[] = [];
  const edits: EditReport[] = [];
  const theme = loadTheme(NEUTRAL_THEME);
  if (!theme.ok) throw new Error("bad theme");
  const s = settings();
  const h = createHistory(
    withEdge ? { ...scenario, edges: [{ id: "e1", from: "n1", to: "n2", type: "link" }] } : scenario,
  );
  if (!h.ok) throw new Error("bad fixture");
  const store = new ViewStore({
    history: h.history,
    settings: s,
    theme: theme.theme,
    view: initialViewState(s),
    onEdit: (r) => edits.push(r),
    onWalk: () => undefined,
    onTimeline: () => undefined,
    ...(withOnSelect ? { onSelect: (sel: Selection) => picks.push(sel) } : {}),
  });
  return { store, picks, edits };
}

const nodeSel = (id: string): ViewAction => ({ type: "select", selection: { kind: "node", id } });

describe("ViewStore onSelect (R-VIEW-22)", () => {
  it("is not called at start or on flush with nothing changed (22.1)", () => {
    const { store, picks } = setupSelect();
    store.flush();
    expect(picks).toEqual([]);
  });

  it("is called once per change after flush, with a copy (22.2)", () => {
    const { store, picks } = setupSelect();
    store.dispatch(nodeSel("n1"));
    expect(picks).toEqual([]);
    store.flush();
    expect(picks).toEqual([{ kind: "node", id: "n1" }]);
    expect(picks[0]).not.toBe(store.getSnapshot().view.selection);
    store.dispatch(nodeSel("n2"));
    store.emptyClick();
    store.flush();
    expect(picks).toEqual([{ kind: "node", id: "n1" }, { kind: "node", id: "n2" }, null]);
  });

  it("is not called again for a repeated select of the same Node (22.3)", () => {
    const { store, picks } = setupSelect();
    store.dispatch(nodeSel("n1"));
    store.flush();
    store.dispatch(nodeSel("n1"));
    store.flush();
    expect(picks).toHaveLength(1);
  });

  it("is not called after stop even with an event pending (22.5)", () => {
    const { store, picks } = setupSelect();
    store.dispatch(nodeSel("n1"));
    store.stop();
    store.flush();
    expect(picks).toEqual([]);
  });

  it("a store with no onSelect works (3.10)", () => {
    const { store } = setupSelect(false, false);
    store.dispatch(nodeSel("n1"));
    store.flush();
    expect(store.getSnapshot().view.selection).toEqual({ kind: "node", id: "n1" });
  });

  it("a ViewPreset that hides the selected Edge clears it with one onSelect(null) (23.6, 22.4)", () => {
    const { store, picks } = setupSelect(true);
    store.dispatch({ type: "select", selection: { kind: "edge", id: "e1" } });
    store.flush();
    expect(picks).toEqual([{ kind: "edge", id: "e1" }]);
    store.setPreset("p2");
    store.dispatch({ type: "tick", dt: 0.6 });
    store.flush();
    expect(store.getSnapshot().view.selection).toBeNull();
    expect(picks).toEqual([{ kind: "edge", id: "e1" }, null]);
  });
});

describe("ViewStore cancelGesture and execute (R-VIEW-23.10 to 23.12)", () => {
  it("cancelGesture clears preview, gestureActive, and a pending first Node (23.12)", () => {
    const { store } = setupSelect();
    store.connectOn("link");
    store.dispatch({ type: "connectClick", id: "n1" });
    store.setGestureActive(true);
    store.setPreview(new Map([["n1", { position: { x: 9, y: 0, z: 0 } }]]));
    store.cancelGesture();
    expect(store.gestureActive).toBe(false);
    expect(store.getSnapshot().preview.size).toBe(0);
    expect(store.getSnapshot().view.connect).toEqual({ edgeType: "link", first: null });
  });

  it("cancelGesture with no Gesture changes nothing", () => {
    const { store } = setupSelect();
    const snap = store.getSnapshot();
    store.cancelGesture();
    expect(store.getSnapshot()).toBe(snap);
  });

  it("execute after cancelGesture applies the command once (23.10, 23.12)", () => {
    const { store, edits } = setupSelect();
    store.setGestureActive(true);
    store.setPreview(new Map([["n1", { position: { x: 9, y: 0, z: 0 } }]]));
    store.cancelGesture();
    store.execute(move);
    expect(store.getSnapshot().history.past).toHaveLength(1);
    expect(store.getSnapshot().history.present.nodes[0].position.x).toBe(5);
    expect(edits).toHaveLength(1);
    expect(edits[0].kind).toBe("history");
  });

  it("a rejected command keeps the History and the Selection (23.11)", () => {
    const { store, edits } = setupSelect(true);
    store.dispatch({ type: "select", selection: { kind: "edge", id: "e1" } });
    const before = store.getSnapshot().history;
    store.execute({ kind: "removeNode", id: "missing" });
    expect(store.getSnapshot().history).toBe(before);
    expect(store.getSnapshot().view.selection).toEqual({ kind: "edge", id: "e1" });
    expect(edits).toHaveLength(1);
    expect(edits[0]).toMatchObject({ kind: "errors", context: "edit" });
  });

  it("a removed selected Edge clears the Selection (23.6)", () => {
    const { store } = setupSelect(true);
    store.dispatch({ type: "select", selection: { kind: "edge", id: "e1" } });
    store.execute({ kind: "removeEdge", id: "e1" });
    expect(store.getSnapshot().view.selection).toBeNull();
  });

  it("works in view mode and leaves a playing walk and the Timeline unchanged (12.7, 13.8, 17.4, 20.5)", () => {
    const { store } = setupSelect();
    store.setEditMode("view");
    store.startWalk("wp", 2);
    const view = store.getSnapshot().view;
    expect(view.walk.state).toBe("playing");
    store.execute(move);
    const after = store.getSnapshot().view;
    expect(store.getSnapshot().history.present.nodes[0].position.x).toBe(5);
    expect(after.walk).toEqual(view.walk);
    expect(after.timeline).toEqual(view.timeline);
    expect(after.editMode).toBe("view");
  });

  it("after stop execute changes nothing and calls no callback (3.6)", () => {
    const { store, edits, picks } = setupSelect();
    store.stop();
    const snap = store.getSnapshot();
    store.cancelGesture();
    store.execute(move);
    expect(store.getSnapshot()).toBe(snap);
    expect(edits).toEqual([]);
    expect(picks).toEqual([]);
  });
});

describe("ViewStore zone elevation through execute (R-VIEW-29.5, 29.7, 16.2)", () => {
  function setupWithProbe() {
    const edits: EditReport[] = [];
    const probes: { preview: number; gestureActive: boolean }[] = [];
    const theme = loadTheme(NEUTRAL_THEME);
    if (!theme.ok) throw new Error("bad theme");
    const s = settings();
    // onEdit reads the store, so each probe shows the state the Edit_Callback sees.
    const store: ViewStore = new ViewStore({
      history: makeHistory(),
      settings: s,
      theme: theme.theme,
      view: initialViewState(s),
      onEdit: (r) => {
        edits.push(r);
        probes.push({ preview: store.getSnapshot().preview.size, gestureActive: store.gestureActive });
      },
      onWalk: () => {},
      onTimeline: () => {},
    });
    return { store, edits, probes };
  }

  it("cancelGesture then execute cancels the Gesture before onEdit, adds one step, and one undo restores", () => {
    const { store, edits, probes } = setupWithProbe();
    const original = store.getSnapshot().history.present;
    store.setGestureActive(true);
    store.setPreview(new Map([["n1", { position: { x: 0, y: 1, z: 0 } }]]));
    const command = zoneElevationCommand(original, "a", 2);
    expect(command).not.toBeNull();
    if (command === null) throw new Error("bad fixture");
    edits.length = 0;

    store.cancelGesture();
    store.execute(command);

    expect(probes).toEqual([{ preview: 0, gestureActive: false }]);
    expect(store.getSnapshot().preview.size).toBe(0);
    expect(store.gestureActive).toBe(false);
    const h = store.getSnapshot().history;
    expect(h.past).toHaveLength(1);
    expect(h.present.zones[0].elevation).toBe(2);
    expect(h.present.nodes[0].position.y).toBe(2);
    expect(h.present.nodes[1].position).toEqual(original.nodes[1].position);
    expect(edits).toEqual([{ kind: "history", history: h }]);

    store.undo();
    expect(store.getSnapshot().history.present).toEqual(original);
    expect(store.getSnapshot().history.past).toHaveLength(0);
    expect(edits).toHaveLength(2);
  });
});

// R-VIEW-31: a walkthrough on a bent or stepped route. The footprints of this block are set per test.
describe("ViewStore stepped and bent walkthrough (R-VIEW-31)", () => {
  function settingsWithFootprints(fps: { id: string; x: number; z: number }[]): ViewSettings {
    const r = loadViewSettings({
      zoneFootprints: fps.map((f) => ({ kind: "rect", id: f.id, x: f.x, z: f.z, width: 1, depth: 1 })),
      presets: [{ id: "p1", label, pose, filter: { edgeRule: "bothEnds" } }],
      paths: [{ id: "zones", fromZones: { height: 1 } }],
      detailDistance: 3,
      snapStep: 0.5,
      wallHeight: 1,
      editMode: "edit",
      stepDuration: 1,
    });
    if (!r.ok) throw new Error("bad fixture");
    return r.settings;
  }

  function storeWith(fps: { id: string; x: number; z: number }[], zoneB = scenario.zones[1]) {
    const edits: EditReport[] = [];
    const theme = loadTheme(NEUTRAL_THEME);
    if (!theme.ok) throw new Error("bad theme");
    const s = settingsWithFootprints(fps);
    const h = createHistory({ ...scenario, zones: [scenario.zones[0], zoneB] });
    if (!h.ok) throw new Error("bad fixture");
    const store = new ViewStore({
      history: h.history,
      settings: s,
      theme: theme.theme,
      view: initialViewState(s),
      onEdit: (r) => edits.push(r),
      onWalk: () => undefined,
      onTimeline: () => undefined,
    });
    return { store, edits };
  }

  it("startWalk on a failing zones path reports paths.<index> and starts no walk (R-VIEW-31.2)", () => {
    // Two neighbouring Zones with the same center and elevation: the route has a zero-length segment.
    const { store, edits } = storeWith([
      { id: "a", x: 0, z: 0 },
      { id: "b", x: 0, z: 0 },
    ]);
    const before = store.getSnapshot().view;
    store.startWalk("zones", 2);
    expect(store.getSnapshot().view).toBe(before);
    expect(store.getSnapshot().view.walk.state).toBe("idle");
    expect(edits).toHaveLength(1);
    const r = edits[0];
    if (r.kind !== "errors") throw new Error("expected errors");
    expect(r.context).toBe("walk");
    expect(r.errors).toHaveLength(1);
    expect(r.errors[0].path).toBe("paths.0");
  });

  it("startWalk on the same centers with a different elevation starts the walk (R-VIEW-31.2)", () => {
    const { store, edits } = storeWith(
      [
        { id: "a", x: 0, z: 0 },
        { id: "b", x: 0, z: 0 },
      ],
      { ...scenario.zones[1], elevation: 2 },
    );
    store.startWalk("zones", 2);
    expect(store.getSnapshot().view.walk.state).toBe("playing");
    expect(store.getSnapshot().view.walk.waypoints.map((p) => p.position.y)).toEqual([1, 3]);
    expect(edits).toEqual([]);
  });

  it("an execute during a playing walk that changes an elevation keeps the walk's Waypoints (R-VIEW-31.4)", () => {
    const { store, edits } = storeWith([
      { id: "a", x: 0, z: 0 },
      { id: "b", x: 3, z: 0 },
    ]);
    store.startWalk("zones", 2);
    expect(store.getSnapshot().view.walk.state).toBe("playing");
    const built = store.getSnapshot().view.walk.waypoints;
    expect(built.map((p) => p.position.y)).toEqual([1, 1]);

    const command = zoneElevationCommand(store.getSnapshot().history.present, "b", 4);
    if (command === null) throw new Error("bad fixture");
    store.execute(command);
    expect(store.getSnapshot().history.present.zones[1].elevation).toBe(4);
    expect(store.getSnapshot().view.walk.state).toBe("playing");
    expect(store.getSnapshot().view.walk.waypoints).toEqual(built);

    store.dispatch({ type: "tick", dt: 1 });
    expect(store.getSnapshot().view.walk.state).toBe("playing");
    expect(store.getSnapshot().view.walk.waypoints).toEqual(built);
    expect(edits.every((e) => e.kind === "history")).toBe(true);

    // The next start uses the changed elevation.
    store.startWalk("zones", 2);
    expect(store.getSnapshot().view.walk.waypoints.map((p) => p.position.y)).toEqual([1, 5]);
  });

  it("a new History that changes an elevation while paused keeps the walk's Waypoints (R-VIEW-31.4)", () => {
    const { store } = storeWith([
      { id: "a", x: 0, z: 0 },
      { id: "b", x: 3, z: 0 },
    ]);
    store.startWalk("zones", 2);
    store.pauseWalk();
    const built = store.getSnapshot().view.walk.waypoints;
    const changed = createHistory({ ...scenario, zones: [scenario.zones[0], { ...scenario.zones[1], elevation: 3 }] });
    if (!changed.ok) throw new Error("bad fixture");
    store.setHistory(changed.history);
    expect(store.getSnapshot().view.walk.state).toBe("paused");
    expect(store.getSnapshot().view.walk.waypoints).toEqual(built);
  });
});

describe("ViewStore Zone examples (task 23.9)", () => {
  function zoneSetup() {
    const edits: EditReport[] = [];
    const theme = loadTheme(NEUTRAL_THEME);
    if (!theme.ok) throw new Error("bad theme");
    const s = { ...settings(), zoneEditing: true };
    const history = makeHistory();
    const store = new ViewStore({
      history,
      settings: s,
      theme: theme.theme,
      view: initialViewState(s, history.present),
      onEdit: (r) => edits.push(r),
      onWalk: () => undefined,
      onTimeline: () => undefined,
    });
    return { store, edits, history };
  }
  const zoneFootprintsOf = (store: ViewStore): ZoneFootprint[] =>
    (store as unknown as { footprints(): ZoneFootprint[] }).footprints();

  it("zoneClick selects a listed Zone and issues no command; an unlisted id is an empty click (R-VIEW-26.9)", () => {
    const { store, edits, history } = zoneSetup();
    store.zoneClick("a");
    expect(store.getSnapshot().view.selection).toStrictEqual({ kind: "zone", id: "a" });
    expect(store.getSnapshot().history).toBe(history);
    expect(edits).toStrictEqual([]);
    // An id that is not selectable is an empty click, which clears the Selection.
    store.zoneClick("missing");
    expect(store.getSnapshot().view.selection).toBeNull();
  });

  it("a rejected execute after a preview leaves the History, clears the preview, and reports the errors (R-VIEW-27.7)", () => {
    const { store, edits, history } = zoneSetup();
    store.setZoneGesturePreview({ id: "a", rect: { x: 1, z: 0, width: 1, depth: 1 }, elevation: 0 }, null);
    expect(store.getSnapshot().zonePreview).not.toBeNull();
    store.execute({ kind: "updateNode", id: "nope", changes: { position: origin } });
    expect(store.getSnapshot().history).toBe(history);
    expect(store.getSnapshot().zonePreview).toBeNull();
    expect(edits.some((e) => e.kind === "errors")).toBe(true);
  });

  it("setHistory inside the Edit_Callback restores the earlier History and keeps the Zone Selection (R-VIEW-27.10)", () => {
    const { history } = zoneSetup();
    const earlier = history;
    const edits: EditReport[] = [];
    const theme = loadTheme(NEUTRAL_THEME);
    if (!theme.ok) throw new Error("bad theme");
    const guarded = new ViewStore({
      history: earlier,
      settings: { ...settings(), zoneEditing: true },
      theme: theme.theme,
      view: { ...initialViewState({ ...settings(), zoneEditing: true }, earlier.present), selection: { kind: "zone", id: "a" } },
      onEdit: (r) => {
        edits.push(r);
        if (r.kind === "history") guarded.setHistory(earlier);
      },
      onWalk: () => undefined,
      onTimeline: () => undefined,
    });
    guarded.zoneClick("a");
    guarded.execute(move);
    expect(guarded.getSnapshot().history).toBe(earlier);
    expect(guarded.getSnapshot().view.selection).toStrictEqual({ kind: "zone", id: "a" });
    expect(edits.some((e) => e.kind === "history")).toBe(true);
  });

  it("after setHistory with a changed area, the footprints follow the new Effective_Footprint (R-VIEW-24.5)", () => {
    const { store, history } = zoneSetup();
    const changed = executeCommand(history, { kind: "updateZone", id: "a", changes: { area: { x: 10, z: 0, width: 2, depth: 2 } } });
    if (!changed.ok) throw new Error("the command is valid");
    store.setHistory(changed.history);
    const fp = zoneFootprintsOf(store).find((f) => f.id === "a");
    expect(fp).toStrictEqual({ kind: "rect", id: "a", x: 10, z: 0, width: 2, depth: 2 });
  });

  it("startWalk after an execute that changes an area keeps the earlier Waypoints (R-VIEW-31.4)", () => {
    const { store } = zoneSetup();
    store.startWalk("zones", 2);
    const before = store.getSnapshot().view.walk.waypoints;
    store.execute({ kind: "updateZone", id: "a", changes: { area: { x: 9, z: 9, width: 1, depth: 1 } } });
    expect(store.getSnapshot().view.walk.waypoints).toStrictEqual(before);
  });

  it("cancelGesture clears the zone preview (R-VIEW-27.7)", () => {
    const { store } = zoneSetup();
    store.setZoneGesturePreview({ id: "a", rect: { x: 1, z: 0, width: 1, depth: 1 }, elevation: 0 }, null);
    store.cancelGesture();
    expect(store.getSnapshot().zonePreview).toBeNull();
  });
});
describe("ViewStore moveCamera (R-VIEW-33.1, 33.5, 33.7)", () => {
  it("a valid pose starts a Camera_Move from the camera last reported", () => {
    const { store } = setup();
    store.reportCamera(pose2);
    store.moveCamera(pose);
    expect(store.getSnapshot().view.transition).toEqual({ from: pose2, to: pose, elapsed: 0 });
  });

  it("a NaN component is refused with context preset, and the view is unchanged", () => {
    const { store, edits } = setup();
    const before = store.getSnapshot().view;
    store.moveCamera({ position: { x: Number.NaN, y: 5, z: 8 }, target: origin });
    expect(edits).toHaveLength(1);
    const report = edits[0];
    expect(report.kind).toBe("errors");
    if (report.kind === "errors") {
      expect(report.context).toBe("preset");
      expect(report.errors[0].path).toBe("pose");
    }
    expect(store.getSnapshot().view).toBe(before);
  });

  it("does nothing after stop", () => {
    const { store } = setup();
    store.stop();
    const before = store.getSnapshot();
    store.moveCamera(pose);
    expect(store.getSnapshot()).toBe(before);
  });
});