import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { snapHeight } from "./height-snap.ts";
import { snap } from "./snap.ts";

describe("snapHeight examples", () => {
  it("rounds to the nearest multiple of the step", () => {
    expect(snapHeight(0.7, 0.5)).toBe(0.5);
    expect(snapHeight(1.3, 1)).toBe(1);
    expect(snapHeight(2.5, 1)).toBe(3);
    expect(snapHeight(3.7, 0.5)).toBe(3.5);
  });

  it("rounds a halfway value toward positive infinity", () => {
    expect(snapHeight(0.25, 0.5)).toBe(0.5);
    expect(snapHeight(-0.25, 0.5)).toBe(0);
    expect(snapHeight(-0.75, 0.5)).toBe(-0.5);
  });

  it("returns 0 and never -0", () => {
    expect(Object.is(snapHeight(-0.1, 0.5), 0)).toBe(true);
    expect(Object.is(snapHeight(-0, 0.5), 0)).toBe(true);
  });

  it("returns a huge value unchanged", () => {
    expect(snapHeight(1e300, 1)).toBe(1e300);
    expect(snapHeight(-(2 ** 41), 1)).toBe(-(2 ** 41));
  });

  it("is idempotent on an example", () => {
    const once = snapHeight(3.14159, 0.4);
    expect(snapHeight(once, 0.4)).toBe(once);
  });

  it("gives the x of snap applied to a point with y and z at 0", () => {
    expect(snapHeight(1.7, 0.5)).toBe(snap({ x: 1.7, y: 0, z: 0 }, 0.5).x);
  });
});

// Feature: core-view, Property 16: P-VIEW-16 elevation (height snap)
describe("P-VIEW-16 elevation: snapHeight", () => {
  // **Validates: Requirements 29.2, 29.3, 29.5, 29.7**
  const stepArb = fc.double({ min: 1e-3, max: 1e3, noNaN: true });
  const valueArb = fc.double({ min: -1e6, max: 1e6, noNaN: true });
  const anyFiniteArb = fc.double({ noNaN: true, noDefaultInfinity: true });
  const inRange = (v: number): boolean => Math.abs(v) <= 2 ** 40;

  it("is idempotent for any finite value and positive step", () => {
    fc.assert(
      fc.property(valueArb, stepArb, (v, s) => {
        const once = snapHeight(v, s);
        expect(snapHeight(once, s)).toBe(once);
      }),
      { numRuns: 200 },
    );
  });

  it("moves a value by at most step / 2 for |v| <= 2^40, and returns a finite value for any finite value", () => {
    fc.assert(
      fc.property(anyFiniteArb, stepArb, (v, s) => {
        const r = snapHeight(v, s);
        expect(Number.isFinite(r)).toBe(true);
        if (inRange(v)) {
          expect(Math.abs(r - v)).toBeLessThanOrEqual(s / 2 + 1e-9 * Math.max(Math.abs(v), s));
        }
      }),
      { numRuns: 200 },
    );
  });

  it("never throws for any number, including NaN and infinities", () => {
    fc.assert(
      fc.property(fc.double(), stepArb, (v, s) => {
        expect(() => snapHeight(v, s)).not.toThrow();
      }),
      { numRuns: 200 },
    );
  });
});
