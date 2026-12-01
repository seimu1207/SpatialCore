import { describe, expect, it } from "vitest";
import type { Zone } from "../../model/scenario-schema.ts";
import type { ZoneFootprint } from "./settings-schema.ts";
import { previewFootprints, previewZones, type ZonePreview } from "./zone-preview.ts";

const fps: ZoneFootprint[] = [
  { kind: "rect", id: "a", x: 0, z: 0, width: 2, depth: 2 },
  { kind: "ring", id: "c", x: 5, z: 5, innerRadius: 1, outerRadius: 2 },
];
const zones: Zone[] = [
  { id: "a", label: { en: "A" }, order: 0, elevation: 1, enclosed: false },
  { id: "c", label: { en: "C" }, order: 1, elevation: 0, enclosed: false },
];
const preview: ZonePreview = { id: "a", rect: { x: 3, z: -1, width: 4, depth: 6 }, elevation: 2.5 };

describe("previewFootprints", () => {
  it("replaces the entry of the previewed Zone by its rectangle and keeps the others", () => {
    expect(previewFootprints(fps, preview)).toStrictEqual([
      { kind: "rect", id: "a", x: 3, z: -1, width: 4, depth: 6 },
      fps[1],
    ]);
  });

  it("returns a copy unchanged for a null preview, and does not change its input", () => {
    const copy = previewFootprints(fps, null);
    expect(copy).toStrictEqual(fps);
    expect(copy).not.toBe(fps);
  });
});

describe("previewZones", () => {
  it("replaces the elevation of the previewed Zone and keeps the others", () => {
    const result = previewZones(zones, preview);
    expect(result.map((z) => z.elevation)).toStrictEqual([2.5, 0]);
    expect(result[1]).toBe(zones[1]);
    expect(zones[0]?.elevation).toBe(1);
  });

  it("returns a copy unchanged for a null preview", () => {
    expect(previewZones(zones, null)).toStrictEqual(zones);
  });
});
