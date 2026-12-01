import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { Scenario, Zone } from "../../../core/model/scenario-schema.ts";
import { buildZoneWaypoints } from "../../../core/view/helpers/camera-path.ts";
import { loadViewSettings } from "../../../core/view/helpers/settings-schema.ts";
import { zonesArb } from "./arbitraries.ts";
import { loadBoardData } from "./board-data.ts";
import { BUNDLED } from "./bundled.ts";
import demoGolden from "./demo-view-settings.golden.json" with { type: "json" };
import {
  LAYOUT,
  appFootprints,
  buildViewSettings,
  footprintAt,
  freeSlot,
  insideFootprint,
  routeFootprints,
  slotPosition,
  walkDuration,
} from "./layout.ts";
import { EYE_HEIGHT } from "./names.ts";

function zones(n: number): Zone[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `z${i}`,
    label: { en: `Zone ${i}` },
    order: i,
    elevation: 0,
    enclosed: false,
  }));
}

function scenarioWith(n: number, positions: { x: number; y: number; z: number }[]): Scenario {
  return {
    zones: zones(n),
    nodes: positions.map((position, i) => ({ id: `n${i}`, position, zone: "z0" })),
  } as unknown as Scenario;
}

describe("routeFootprints", () => {
  it("gives seven 8 x 4 rects at z = 5 * rank for the Demo_Board", () => {
    const list = routeFootprints(zones(7));
    expect(list).toHaveLength(7);
    list.forEach((f, k) => {
      expect(f).toStrictEqual({ kind: "rect", id: `z${k}`, x: 0, z: 5 * k, width: 8, depth: 4 });
    });
  });

  it("ignores the list order", () => {
    expect(routeFootprints([...zones(4)].reverse())).toStrictEqual(routeFootprints(zones(4)));
  });
});

describe("buildViewSettings", () => {
  it("builds valid settings with the Demo_Board presets", () => {
    const s = buildViewSettings(zones(7), "overview");
    expect(loadViewSettings(s).ok).toBe(true);
    expect(s.presets.map((p) => p.id)).toStrictEqual(["overview", "visitor"]);
    const visitor = s.presets[1];
    expect(visitor.pose.position).toStrictEqual({ x: 0, y: 1.5, z: -7 });
    expect(visitor.pose.target).toStrictEqual({ x: 0, y: 1.5, z: 5 });
    const overview = s.presets[0];
    expect(overview.pose.target).toStrictEqual({ x: 0, y: 0, z: 15 });
    expect(s.paths).toStrictEqual([{ id: "route", fromZones: { height: 1.5 } }]);
    expect(s.snapStep).toBe(0.5);
    expect(s.detailDistance).toBe(2);
    expect(s.wallHeight).toBe(1.2);
    expect(s.stepDuration).toBe(2);
  });

  it("puts the active preset first", () => {
    const s = buildViewSettings(zones(3), "visitor");
    expect(s.presets.map((p) => p.id)).toStrictEqual(["visitor", "overview"]);
  });

  it("stays valid with fewer than 2 Zones", () => {
    for (const n of [0, 1]) {
      const s = buildViewSettings(zones(n), "overview");
      expect(loadViewSettings(s).ok).toBe(true);
    }
    expect(buildViewSettings(zones(1), "visitor").presets[0].pose.target).toStrictEqual({
      x: 0,
      y: 1.5,
      z: 5,
    });
  });

  it("keeps the Entrance slots in the Visitor view at 16:9 and 4:3", () => {
    // Vertical field of view 50 degrees (core/view/scene/view-root.tsx).
    const tanV = Math.tan((25 * Math.PI) / 180);
    for (const aspect of [16 / 9, 4 / 3]) {
      const tanH = tanV * aspect;
      expect(3.8 / 6.5).toBeLessThan(tanH);
      expect(2.3 / 8.5).toBeLessThan(tanH);
    }
    expect(1.8 / 6.5).toBeLessThan(tanV);
    expect(0.8 / 6.5).toBeLessThan(tanV);
  });
});

describe("slots", () => {
  it("are multiples of 0.5 and never cross x = 0", () => {
    for (let i = 0; i < 16; i += 1) {
      const p = slotPosition({ x: 0, z: 10 }, 0, i);
      expect(Math.abs(p.x % 0.5)).toBe(0);
      expect(Math.abs(p.z % 0.5)).toBe(0);
      expect(Math.abs(p.x)).toBeGreaterThanOrEqual(1.5);
    }
    expect(slotPosition({ x: 0, z: 0 }, 0, 0)).toStrictEqual({ x: -1.5, y: 1.3, z: 1.5 });
    expect(slotPosition({ x: 0, z: 0 }, 0, 5).y).toBeCloseTo(2.7);
    expect(LAYOUT.slotX).toHaveLength(4);
  });

  it("freeSlot returns the first unused slot and null for an unknown Zone", () => {
    const fp = routeFootprints(zones(2));
    expect(freeSlot(scenarioWith(2, []), "z0", fp)).toStrictEqual(slotPosition(fp[0], 0, 0));
    const used = [slotPosition(fp[0], 0, 0)];
    expect(freeSlot(scenarioWith(2, used), "z0", fp)).toStrictEqual(slotPosition(fp[0], 0, 1));
    expect(freeSlot(scenarioWith(2, []), "nope", fp)).toBeNull();
  });
});

describe("footprintAt", () => {
  it("finds a footprint, and returns null in the 1-unit gap", () => {
    const fp = routeFootprints(zones(2));
    expect(footprintAt(fp, 0, 0)).toBe("z0");
    expect(footprintAt(fp, 4, 2)).toBe("z0");
    expect(footprintAt(fp, 0, 5)).toBe("z1");
    expect(footprintAt(fp, 0, 2.5)).toBeNull();
    expect(footprintAt(fp, 4.5, 0)).toBeNull();
  });
});

describe("insideFootprint", () => {
  it("counts the boundary as inside and uses no tolerance", () => {
    const [z0, z1] = routeFootprints(zones(2));
    // Corners and edges of z0 (x in [-4, 4], z in [-2, 2]) are inside.
    expect(insideFootprint(z0, 4, 2)).toBe(true);
    expect(insideFootprint(z0, -4, -2)).toBe(true);
    expect(insideFootprint(z0, 4, 0)).toBe(true);
    // A step beyond the boundary, however small, is outside.
    expect(insideFootprint(z0, 4 + 1e-12, 0)).toBe(false);
    expect(insideFootprint(z0, 0, 2 + 1e-12)).toBe(false);
    // The 1-unit gap between z0 and z1 is outside both.
    expect(insideFootprint(z0, 0, 2.5)).toBe(false);
    expect(insideFootprint(z1, 0, 2.5)).toBe(false);
  });

  it("agrees with footprintAt on every point of a grid", () => {
    const fp = routeFootprints(zones(3));
    for (let x = -5; x <= 5; x += 0.5) {
      for (let z = -3; z <= 12; z += 0.5) {
        const hit = fp.find((f) => insideFootprint(f, x, z));
        expect(footprintAt(fp, x, z)).toBe(hit === undefined ? null : hit.id);
      }
    }
  });
});

describe("appFootprints", () => {
  it("equals routeFootprints of the Zones at this step, for the Demo_Board size", () => {
    const s = scenarioWith(7, []);
    expect(appFootprints(s)).toStrictEqual(routeFootprints(s.zones));
    expect(appFootprints(s)).toHaveLength(7);
  });

  it("ignores the list order of the Zones", () => {
    const s = { ...scenarioWith(4, []), zones: [...zones(4)].reverse() };
    expect(appFootprints(s)).toStrictEqual(routeFootprints(zones(4)));
  });
});

describe("walkDuration", () => {
  it("is 4 per step, at least 4", () => {
    expect(walkDuration(7)).toBe(24);
    expect(walkDuration(2)).toBe(4);
    expect(walkDuration(1)).toBe(4);
  });
});

describe("depth is order property", () => {
  // Feature: app-moodwalk, Property 8: depth is order
  // **Validates: Requirements 3.2, 3.3, 3.4, 3.5, 11.3, 12.4**
  it("P-APP2-8 depth is order", () => {
    fc.assert(
      fc.property(
        zonesArb,
        fc.constantFrom("overview" as const, "visitor" as const),
        fc.nat(),
        (list, active, seed) => {
          const sorted = [...list].sort((a, b) => a.order - b.order);
          const footprints = routeFootprints(list);
          expect(footprints).toHaveLength(list.length);
          expect(footprints.map((f) => f.id)).toStrictEqual(sorted.map((z) => z.id));
          for (const f of footprints) {
            expect(f.kind).toBe("rect");
            if (f.kind !== "rect") return;
            expect(f.width).toBeGreaterThan(0);
            expect(f.depth).toBeGreaterThan(0);
            expect(f.width).toBe(LAYOUT.width);
            expect(f.depth).toBe(LAYOUT.depth);
          }
          for (let i = 1; i < footprints.length; i += 1) {
            const a = footprints[i - 1];
            const b = footprints[i];
            expect(b.z).toBeGreaterThan(a.z);
            if (a.kind === "rect" && b.kind === "rect") {
              expect(b.z - a.z).toBeGreaterThanOrEqual((a.depth + b.depth) / 2);
            }
          }

          const settings = buildViewSettings(list, active);
          expect(loadViewSettings(settings).ok).toBe(true);
          const rotated = [...list.slice(seed % list.length), ...list.slice(0, seed % list.length)];
          expect(buildViewSettings(rotated, active)).toStrictEqual(settings);
          expect(buildViewSettings([...list].reverse(), active)).toStrictEqual(settings);
          expect(settings.presets[0].id).toBe(active);
          expect(settings.paths).toHaveLength(1);
          expect(settings.paths[0].id).toBe("route");
          expect(settings.paths[0].fromZones?.height).toBe(1.5);

          const scenario = { zones: list, nodes: [] } as unknown as Scenario;
          const result = buildZoneWaypoints(scenario, footprints, 1.5);
          expect(result.ok).toBe(true);
          if (!result.ok) return;
          expect(result.zones).toStrictEqual(sorted.map((z) => z.id));
          expect(result.waypoints).toHaveLength(list.length);
          result.waypoints.forEach((w, k) => {
            const f = footprints[k];
            expect(w.position.x).toBe(f.x);
            expect(w.position.z).toBe(f.z);
            expect(w.position.y).toBe(sorted[k].elevation + 1.5);
            expect(w.target).not.toStrictEqual(w.position);
          });

          const visitor = buildViewSettings(list, "visitor").presets[0];
          expect(visitor.pose.position).toStrictEqual({
            x: 0,
            y: sorted[0].elevation + 1.5,
            z: footprints[0].z - 7,
          });
          expect(visitor.pose.target).toStrictEqual(result.waypoints[1].position);
        },
      ),
      { numRuns: 100 },
    );
  });
});

describe("Demo_Board golden", () => {
  // The golden file was captured from the code before the free-space amendment (task 15.1).
  // A change of routeFootprints, buildViewSettings, or the walkthrough Waypoints of the
  // Demo_Board breaks this test (R-APP2-17.4, R-APP2-21.7).
  it("golden: routeFootprints, buildViewSettings overview, and the Waypoints equal the golden file", () => {
    const loaded = loadBoardData(BUNDLED);
    if (!loaded.ok) throw new Error(`the Demo_Board does not load: ${JSON.stringify(loaded.errors)}`);
    const { scenario } = loaded.data;
    const footprints = routeFootprints(scenario.zones);
    const waypoints = buildZoneWaypoints(scenario, footprints, EYE_HEIGHT);
    if (!waypoints.ok) throw new Error(`the Demo_Board has no walkthrough: ${JSON.stringify(waypoints.errors)}`);
    expect({
      routeFootprints: footprints,
      buildViewSettingsOverview: buildViewSettings(scenario.zones, "overview"),
      zoneWaypoints: waypoints.waypoints,
    }).toStrictEqual(demoGolden);
  });
});

describe("appFootprints and the zoneEditing option (task 21.3)", () => {
  const loadedScenario = () => {
    const loaded = loadBoardData(BUNDLED);
    if (!loaded.ok) throw new Error("the Demo_Board does not load");
    return loaded.data.scenario;
  };

  it("golden: buildViewSettings with zoneEditing true equals the golden file plus zoneEditing true", () => {
    const { zones } = loadedScenario();
    expect(buildViewSettings(zones, "overview", { zoneEditing: true })).toStrictEqual({
      ...demoGolden.buildViewSettingsOverview,
      zoneEditing: true,
    });
  });

  it("without the option, or with zoneEditing false, the value equals the approved one", () => {
    const { zones } = loadedScenario();
    const approved = buildViewSettings(zones, "overview");
    expect(buildViewSettings(zones, "overview", {})).toStrictEqual(approved);
    expect(buildViewSettings(zones, "overview", { zoneEditing: false })).toStrictEqual(approved);
    expect(approved).not.toHaveProperty("zoneEditing");
  });

  it("routeFootprints ignores area: Zones that differ only in area give equal footprints", () => {
    const { zones } = loadedScenario();
    const withArea = zones.map((z, i) => ({ ...z, area: { x: 30 + i, z: -4, width: 2, depth: 3 } }));
    expect(routeFootprints(withArea)).toStrictEqual(routeFootprints(zones));
  });

  it("for a Board without any area, appFootprints equals routeFootprints", () => {
    const scenario = loadedScenario();
    expect(appFootprints(scenario)).toStrictEqual(routeFootprints(scenario.zones));
  });

  it("uses the area of a Zone that has one, and the Default_Layout footprint of every other Zone", () => {
    const scenario = loadedScenario();
    const [first] = scenario.zones;
    if (first === undefined) throw new Error("the Demo_Board has no Zone");
    const moved = {
      ...scenario,
      zones: scenario.zones.map((z) => (z.id === first.id ? { ...z, area: { x: 12, z: -6, width: 3, depth: 2 } } : z)),
    };
    const expected = routeFootprints(scenario.zones).map((fp) =>
      fp.id === first.id ? { kind: "rect" as const, id: first.id, x: 12, z: -6, width: 3, depth: 2 } : fp,
    );
    expect(appFootprints(moved)).toStrictEqual(expected);
  });
});