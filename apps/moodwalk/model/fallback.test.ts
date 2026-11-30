import { describe, expect, it } from "vitest";
import { FALLBACK } from "./fallback.ts";
import { effectiveFeatures } from "./features.ts";

describe("FALLBACK", () => {
  it("has brightnessOnly off by default", () => {
    expect(FALLBACK.brightnessOnly).toBe(false);
  });

  it("straightLine turns off zone editing and the elevation field, and keeps solids", () => {
    const fallback = { brightnessOnly: false, straightLine: true };
    expect(effectiveFeatures({ solids: true, elevationField: true, zoneEditing: true }, fallback)).toStrictEqual({
      solids: true,
      elevationField: false,
      zoneEditing: false,
    });
    expect(effectiveFeatures({ solids: false, elevationField: true, zoneEditing: true }, fallback)).toStrictEqual({
      solids: false,
      elevationField: false,
      zoneEditing: false,
    });
  });
});
