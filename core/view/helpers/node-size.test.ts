import { describe, expect, it } from "vitest";
import { SOLID_BASE_SIZE, halfSize } from "./node-size.ts";

describe("node-size", () => {
  it("SOLID_BASE_SIZE is 1", () => {
    expect(SOLID_BASE_SIZE).toBe(1);
  });

  it("panel half sizes are 0.8 and 0.6 at scale 1", () => {
    expect(halfSize("panel", { x: 1, y: 1, z: 1 })).toEqual({ hx: 0.8, hy: 0.6 });
  });

  it("panel half sizes scale with x and y and ignore z", () => {
    expect(halfSize("panel", { x: 2, y: 0.5, z: 9 })).toEqual({ hx: 1.6, hy: 0.3 });
  });

  it("solid half sizes are half the base size times scale at scale 1", () => {
    expect(halfSize("solid", { x: 1, y: 1, z: 1 })).toEqual({ hx: 0.5, hy: 0.5 });
  });

  it("solid half sizes scale with x and y and ignore z", () => {
    expect(halfSize("solid", { x: 2, y: 3, z: 9 })).toEqual({ hx: 1, hy: 1.5 });
  });

  it("zero scale gives zero half sizes", () => {
    expect(halfSize("solid", { x: 0, y: 0, z: 0 })).toEqual({ hx: 0, hy: 0 });
    expect(halfSize("panel", { x: 0, y: 0, z: 0 })).toEqual({ hx: 0, hy: 0 });
  });
});
