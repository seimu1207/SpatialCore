import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  conditionArb,
  jsonEqual,
  marksArb,
  maxStepsArb,
  ruleDefinitionArb,
  ruleScenarioArb,
  selectorArb,
  seriesSettingsArb,
  zoneAreaArb,
} from "./arbitraries.ts";
import { evaluateCheckSets, evaluateCondition, evaluateNodeRules } from "./conditions.ts";
import { propagate } from "./paths.ts";
import { checkSeries, checkSeriesList, sumAttribute } from "./series.ts";
import { timelineFromPropagation, timelineFromZones } from "./timeline.ts";
import type { RuleDefinition } from "./rule-schema.ts";
import type { Scenario, ZoneArea } from "./scenario-schema.ts";

type AreaChange = { mode: "set" | "clear"; area: ZoneArea };

/** The Scenario with the area of one Zone set to `area`, or with its area key removed. */
function withArea(s: Scenario, index: number, change: AreaChange): Scenario {
  const zones = s.zones.map((zone, i) => {
    if (i !== index) return zone;
    const copy = { ...zone };
    if (change.mode === "set") copy.area = change.area;
    else delete copy.area;
    return copy;
  });
  return { ...s, zones };
}

// Feature: core-graph, Property 19: P-GRAPH-19 area changes no judgement
describe("P-GRAPH-19 area changes no judgement", () => {
  // **Validates: Requirements 16.1**
  it("P-GRAPH-19 setting, changing, or clearing a Zone area gives jsonEqual results from every Rule_Engine function", () => {
    const input = ruleScenarioArb.chain((s) =>
      fc.tuple(
        fc.constant(s),
        fc.nat({ max: Math.max(s.zones.length - 1, 0) }),
        fc.oneof(
          zoneAreaArb.map((area): AreaChange => ({ mode: "set", area })),
          fc.constant<AreaChange>({ mode: "clear", area: { x: 0, z: 0, width: 1, depth: 1 } }),
        ),
        ruleDefinitionArb(s),
        conditionArb(s, { self: false }),
        selectorArb(s, { self: false }),
        maxStepsArb(s),
        seriesSettingsArb,
        marksArb(s),
      ),
    );
    fc.assert(
      fc.property(input, ([s, index, change, rules, condition, seeds, maxSteps, settings, marks]) => {
        if (s.zones.length === 0) return;
        const changed = withArea(s, index, change);
        const judge = (x: Scenario, definition: RuleDefinition) => {
          const propagation = propagate(x, definition, seeds, maxSteps);
          return {
            checkSets: evaluateCheckSets(x, definition),
            nodeRules: evaluateNodeRules(x, definition),
            condition: evaluateCondition(x, condition),
            propagation,
            sum: sumAttribute(x, seeds, "w"),
            series: checkSeries(x, settings, marks),
            seriesList: checkSeriesList(x, [settings], marks),
            timelineZones: timelineFromZones(x),
            timelineFromPropagation: propagation.ok ? timelineFromPropagation(propagation.value) : null,
          };
        };
        expect(jsonEqual(judge(changed, rules), judge(s, rules))).toBe(true);
      }),
      { numRuns: 100 },
    );
  });
});
