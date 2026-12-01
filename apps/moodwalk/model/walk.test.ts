import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { sortUniqueEffects } from "../../../core/model/effects.ts";
import { loadRuleDefinition } from "../../../core/model/rule-schema.ts";
import { loadScenario } from "../../../core/model/scenario-io.ts";
import type { EffectRequest } from "../../../core/model/rule-schema.ts";
import type { Scenario } from "../../../core/model/scenario-schema.ts";
import { createTimeline } from "../../../core/model/timeline.ts";
import { buildZoneWaypoints } from "../../../core/view/helpers/camera-path.ts";
import { checkLinkedTimeline } from "../../../core/view/helpers/link.ts";
import scenarioRaw from "../scenarios/school-festival-haunted-house.json?raw";
import rulesJson from "../rules/mood-rules.json" with { type: "json" };
import settingsJson from "../rules/board-settings.json" with { type: "json" };
import golden from "./demo-view-settings.golden.json" with { type: "json" };
import { boardArb, elevationBoardArb, freeBoardArb, marksArb } from "./arbitraries.ts";
import { loadBoardSettings } from "./board-settings.ts";
import { appFootprints, routeFootprints } from "./layout.ts";
import { EYE_HEIGHT } from "./names.ts";
import { checkMood } from "./shift-check.ts";
import { canWalk, linkedTimeline, walkCheck } from "./walk.ts";

const loaded = loadScenario(scenarioRaw);
if (!loaded.ok) throw new Error("the Demo_Board did not load");
const demo: Scenario = loaded.scenario;

const effects = [
  { effect: "fog", target: { kind: "zone", id: "z-b" }, source: "r2" },
  { effect: "fog", target: { kind: "zone", id: "z-a" }, source: "r1" },
] as unknown as EffectRequest[];

function withZones(n: number): Scenario {
  return { ...demo, zones: demo.zones.slice(0, n), nodes: [], edges: [] };
}

describe("linkedTimeline", () => {
  it("gives 7 steps for the Demo_Board with the effects on step 0 only", () => {
    const r = linkedTimeline(demo, effects);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.steps).toHaveLength(7);
    expect(r.value.steps[0].effects).toHaveLength(2);
    expect(r.value.steps[0].effects?.[0]).toStrictEqual(effects[1]);
    for (const step of r.value.steps.slice(1)) expect(step.effects ?? []).toStrictEqual([]);
    expect(createTimeline(r.value.steps).ok).toBe(true);
  });

  it("passes checkLinkedTimeline against the route waypoints", () => {
    const r = linkedTimeline(demo, effects);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const built = buildZoneWaypoints(demo, routeFootprints(demo.zones), 1.5);
    expect(checkLinkedTimeline({ id: "route", fromZones: { height: 1.5 } }, built, r.value)).toStrictEqual([]);
  });

  it("is deterministic and does not write to its arguments", () => {
    const before = JSON.stringify(demo);
    const list = [...effects];
    expect(linkedTimeline(demo, list)).toStrictEqual(linkedTimeline(demo, list));
    expect(JSON.stringify(demo)).toBe(before);
    expect(list).toStrictEqual(effects);
  });
});

describe("canWalk", () => {
  it("is true for the Demo_Board with all footprints", () => {
    expect(canWalk(demo, routeFootprints(demo.zones))).toBe(true);
  });

  it("is false for 1 Zone", () => {
    const one = withZones(1);
    expect(canWalk(one, routeFootprints(one.zones))).toBe(false);
  });

  it("is false when a Zone has no footprint", () => {
    expect(canWalk(demo, routeFootprints(demo.zones).slice(1))).toBe(false);
  });
});

describe("walkCheck", () => {
  it("gives ok for the Demo_Board with its footprints", () => {
    expect(walkCheck(demo, routeFootprints(demo.zones))).toBe("ok");
  });

  it("gives few-zones for 1 Zone, even with no footprints", () => {
    expect(walkCheck(withZones(1), [])).toBe("few-zones");
  });

  it("gives no-footprint when a Zone has no footprint", () => {
    expect(walkCheck(demo, routeFootprints(demo.zones).slice(1))).toBe("no-footprint");
  });

  it("gives same-place when two Zones share a center and elevation, and canWalk is false", () => {
    const two = withZones(2);
    const [a, b] = routeFootprints(two.zones);
    const shared = [
      { ...a, x: 0, z: 0 },
      { ...b, x: 0, z: 0 },
    ];
    expect(walkCheck(two, shared)).toBe("same-place");
    expect(canWalk(two, shared)).toBe(false);
  });

  it("gives ok when two Zones share a center but differ in elevation (a stepped route)", () => {
    const two = withZones(2);
    const stepped = { ...two, zones: [two.zones[0], { ...two.zones[1], elevation: 1 }] };
    const [a, b] = routeFootprints(stepped.zones);
    const shared = [
      { ...a, x: 0, z: 0 },
      { ...b, x: 0, z: 0 },
    ];
    expect(walkCheck(stepped, shared)).toBe("ok");
  });

  it("gives the same Waypoints for a deep copy of the Demo_Board layout (R-APP2-21.6)", () => {
    const copy = structuredClone({ zones: demo.zones, footprints: routeFootprints(demo.zones) });
    expect(buildZoneWaypoints({ ...demo, zones: copy.zones }, copy.footprints, EYE_HEIGHT)).toStrictEqual(
      buildZoneWaypoints(demo, routeFootprints(demo.zones), EYE_HEIGHT),
    );
  });

  it("gives the golden Waypoints for the Demo_Board at elevation 0", () => {
    const built = buildZoneWaypoints(demo, appFootprints(demo), EYE_HEIGHT);
    expect(built.ok).toBe(true);
    if (!built.ok) return;
    expect(built.waypoints).toStrictEqual(golden.zoneWaypoints);
  });
});

describe("P-APP2-15 walkthrough follows the layout in order, elevation", () => {
  // Feature: app-moodwalk, Property 15: P-APP2-15 the walkthrough follows any non-overlapping layout in order (elevation half)
  // **Validates: Requirements 21.1, 21.2, 21.3, 21.6, 19.4**
  it("P-APP2-15 walkthrough follows the layout in order, elevation", () => {
    fc.assert(
      fc.property(
        elevationBoardArb.chain((board) => marksArb(board.zones).map((marks) => ({ board, marks }))),
        ({ board, marks }) => {
          const footprints = appFootprints(board);
          const built = buildZoneWaypoints(board, footprints, EYE_HEIGHT);
          expect(built.ok).toBe(true);
          if (!built.ok) return;

          const ranked = [...board.zones].sort((a, b) => a.order - b.order);
          expect(built.zones).toStrictEqual(ranked.map((z) => z.id));
          expect(built.waypoints).toHaveLength(ranked.length);
          built.waypoints.forEach((w, i) => {
            const zone = ranked[i];
            const fp = footprints.find((f) => f.id === zone.id);
            if (fp === undefined || fp.kind !== "rect") throw new Error("expected a rect footprint for every Zone");
            expect(w.position.x).toBe(fp.x);
            expect(w.position.z).toBe(fp.z);
            expect(w.position.y).toBe(zone.elevation + EYE_HEIGHT);
            expect(w.target).not.toStrictEqual(w.position);
          });

          const mood = checkMood(board, boardSettings, marks, moodRules);
          expect(mood.ok).toBe(true);
          if (!mood.ok) return;
          const linked = linkedTimeline(board, mood.value.effects);
          expect(linked.ok).toBe(true);
          if (!linked.ok) return;
          expect(checkLinkedTimeline({ id: "route", fromZones: { height: EYE_HEIGHT } }, built, linked.value)).toStrictEqual([]);

          const copy = structuredClone({ board, footprints });
          expect(buildZoneWaypoints(copy.board, copy.footprints, EYE_HEIGHT)).toStrictEqual(built);

          const flat = { ...board, zones: board.zones.map((z) => ({ ...z, elevation: 0 })) };
          const flatBuilt = buildZoneWaypoints(flat, appFootprints(flat), EYE_HEIGHT);
          expect(flatBuilt.ok).toBe(true);
          if (!flatBuilt.ok) return;
          for (const w of flatBuilt.waypoints) expect(w.position.y).toBe(EYE_HEIGHT);
        },
      ),
      { numRuns: 100 },
    );
  });
});

const loadedRules = loadRuleDefinition(rulesJson);
const loadedSettings = loadBoardSettings(settingsJson);
if (!loadedRules.ok || !loadedSettings.ok) throw new Error("bundled rules or settings did not load");
const moodRules = loadedRules.value;
const boardSettings = loadedSettings.settings;

describe("P-APP2-11 walkthrough link holds", () => {
  // Feature: app-moodwalk, Property 11: P-APP2-11 walkthrough link holds
  // **Validates: Requirements 9.13, 12.2, 12.3, 12.12**
  it("P-APP2-11 the Linked_Timeline meets every Link_Condition for any Board with at least 2 Zones", () => {
    fc.assert(
      fc.property(
        boardArb.chain((board) => marksArb(board.zones).map((marks) => ({ board, marks }))),
        ({ board, marks }) => {
          const mood = checkMood(board, boardSettings, marks, moodRules);
          expect(mood.ok).toBe(true);
          if (!mood.ok) return;
          const effects = mood.value.effects;
          expect(board.zones.length).toBeGreaterThanOrEqual(2);

          const r = linkedTimeline(board, effects);
          expect(r.ok).toBe(true);
          if (!r.ok) return;
          const timeline = r.value;
          expect(createTimeline(timeline.steps).ok).toBe(true);

          const ranked = [...board.zones].sort((a, b) => a.order - b.order);
          const built = buildZoneWaypoints(board, routeFootprints(board.zones), 1.5);
          expect(checkLinkedTimeline({ id: "route", fromZones: { height: 1.5 } }, built, timeline)).toStrictEqual([]);

          expect(timeline.steps).toHaveLength(ranked.length);
          const sorted = sortUniqueEffects(effects);
          timeline.steps.forEach((step, i) => {
            expect(step.targets).toStrictEqual([{ kind: "zone", id: ranked[i].id }]);
            expect(step.effects ?? []).toStrictEqual(i === 0 ? sorted : []);
          });

          const copy = structuredClone({ board, effects });
          expect(linkedTimeline(copy.board, copy.effects)).toStrictEqual(r);
        },
      ),
      { numRuns: 100 },
    );
  });
});

describe("P-APP2-15 walkthrough follows the layout in order, areas", () => {
  // Feature: app-moodwalk, Property 15: P-APP2-15 the walkthrough follows any non-overlapping layout in order (areas half)
  // **Validates: Requirements 21.1, 21.3, 18.4**
  it("P-APP2-15 walkthrough follows a free layout in order, areas", () => {
    fc.assert(
      fc.property(
        freeBoardArb.chain((board) => marksArb(board.zones).map((marks) => ({ board, marks }))),
        ({ board, marks }) => {
          const footprints = appFootprints(board);
          const built = buildZoneWaypoints(board, footprints, EYE_HEIGHT);
          expect(built.ok).toBe(true);
          if (!built.ok) return;
          const ranked = [...board.zones].sort((a, b) => a.order - b.order);
          expect(built.zones).toStrictEqual(ranked.map((z) => z.id));
          built.waypoints.forEach((w, i) => {
            const zone = ranked[i];
            const fp = footprints.find((f) => f.id === zone.id);
            if (fp === undefined || fp.kind !== "rect") throw new Error("expected a rect footprint for every Zone");
            expect(w.position.x).toBe(fp.x);
            expect(w.position.z).toBe(fp.z);
            expect(w.position.y).toBe(zone.elevation + EYE_HEIGHT);
          });
          const mood = checkMood(board, boardSettings, marks, moodRules);
          expect(mood.ok).toBe(true);
          if (!mood.ok) return;
          const linked = linkedTimeline(board, mood.value.effects);
          expect(linked.ok).toBe(true);
          if (!linked.ok) return;
          expect(checkLinkedTimeline({ id: "route", fromZones: { height: EYE_HEIGHT } }, built, linked.value)).toStrictEqual([]);
        },
      ),
      { numRuns: 100 },
    );
  });

  it("P-APP2-15 a Board without any area gives the Default_Layout Waypoints", () => {
    fc.assert(
      fc.property(boardArb, (board) => {
        const withRoute = buildZoneWaypoints(board, routeFootprints(board.zones), EYE_HEIGHT);
        const withApp = buildZoneWaypoints(board, appFootprints(board), EYE_HEIGHT);
        expect(withApp).toStrictEqual(withRoute);
      }),
      { numRuns: 100 },
    );
  });
});