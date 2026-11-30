import { describe, expect, it } from "vitest";
import { FALLBACK } from "./fallback.ts";
import { FEATURES, effectiveFeatures, type Features } from "./features.ts";

const OFF: Features = { solids: false, elevationField: false, zoneEditing: false };

describe("FEATURES", () => {
  it("has solids on (task 17.10) and elevationField on (task 19.7), and zoneEditing off until its own task", () => {
    expect(FEATURES).toStrictEqual({ solids: true, elevationField: true, zoneEditing: false });
  });
});

describe("effectiveFeatures", () => {
  it("decides each flag on its own", () => {
    expect(effectiveFeatures({ ...OFF, solids: true }, FALLBACK)).toStrictEqual({ ...OFF, solids: true });
    expect(effectiveFeatures({ ...OFF, elevationField: true }, FALLBACK)).toStrictEqual({ ...OFF, elevationField: true });
    expect(effectiveFeatures({ ...OFF, zoneEditing: true }, FALLBACK)).toStrictEqual({ ...OFF, zoneEditing: true });
  });

  it("leaves the other flags off when one core part is missing", () => {
    // A flag set to false (its core part missing) changes nothing else.
    expect(effectiveFeatures({ solids: true, elevationField: true, zoneEditing: false }, FALLBACK)).toStrictEqual({
      solids: true,
      elevationField: true,
      zoneEditing: false,
    });
  });

  it("returns the given flags unchanged without the straight-line fallback", () => {
    const f: Features = { solids: true, elevationField: true, zoneEditing: true };
    expect(effectiveFeatures(f, { brightnessOnly: false, straightLine: false })).toStrictEqual(f);
  });

  it("does not write to its argument", () => {
    const f: Features = { solids: true, elevationField: true, zoneEditing: true };
    effectiveFeatures(f, { brightnessOnly: false, straightLine: true });
    expect(f).toStrictEqual({ solids: true, elevationField: true, zoneEditing: true });
  });
});
