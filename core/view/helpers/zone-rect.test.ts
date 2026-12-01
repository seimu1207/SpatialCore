import { describe, expect, it } from "vitest";
import type { ZoneFootprint } from "./settings-schema.ts";
import { type Corner, cornerPoint, movedRect, oppositeCorner, rectOf, resizedRect, type Rect } from "./zone-rect.ts";

const CORNERS: Corner[] = ["nw", "ne", "sw", "se"];
const rect: Rect = { x: 2, z: -1, width: 4, depth: 6 };

describe("rectOf", () => {
  it("returns the rectangle of a rect footprint", () => {
    const fp: ZoneFootprint = { kind: "rect", id: "a", x: 2, z: -1, width: 4, depth: 6 };
    expect(rectOf(fp)).toStrictEqual(rect);
  });

  it("returns null for a ring footprint", () => {
    const fp: ZoneFootprint = { kind: "ring", id: "c", x: 0, z: 0, innerRadius: 1, outerRadius: 3 };
    expect(rectOf(fp)).toBeNull();
  });
});

describe("cornerPoint", () => {
  it("names the corners with n on the smaller z and w on the smaller x (FV4)", () => {
    expect(cornerPoint(rect, "nw")).toStrictEqual({ x: 0, z: -4 });
    expect(cornerPoint(rect, "ne")).toStrictEqual({ x: 4, z: -4 });
    expect(cornerPoint(rect, "sw")).toStrictEqual({ x: 0, z: 2 });
    expect(cornerPoint(rect, "se")).toStrictEqual({ x: 4, z: 2 });
  });
});

describe("oppositeCorner", () => {
  it("maps each corner to the one across the center, and back again", () => {
    expect(oppositeCorner("nw")).toBe("se");
    expect(oppositeCorner("ne")).toBe("sw");
    expect(oppositeCorner("sw")).toBe("ne");
    expect(oppositeCorner("se")).toBe("nw");
    for (const c of CORNERS) expect(oppositeCorner(oppositeCorner(c))).toBe(c);
  });

  it("gives a corner point symmetric about the center", () => {
    for (const c of CORNERS) {
      const a = cornerPoint(rect, c);
      const b = cornerPoint(rect, oppositeCorner(c));
      expect(a.x + b.x).toBeCloseTo(2 * rect.x, 12);
      expect(a.z + b.z).toBeCloseTo(2 * rect.z, 12);
    }
  });
});

describe("movedRect", () => {
  it("moves the center by the pointer offset, snapped to the step, and keeps the size", () => {
    const start: Rect = { x: 2, z: -1, width: 4, depth: 6 };
    // The offset from (1, 0) to (2.3, 1.2) is (1.3, 1.2): the center goes to (3.3, 0.2), snapped to (3, 0).
    expect(movedRect(start, { x: 1, z: 0 }, { x: 2.3, z: 1.2 }, 1)).toStrictEqual({ x: 3, z: 0, width: 4, depth: 6 });
  });

  it("gives the snapped start center when the pointer does not move", () => {
    const start: Rect = { x: 2.2, z: -0.4, width: 1, depth: 1 };
    expect(movedRect(start, { x: 5, z: 5 }, { x: 5, z: 5 }, 0.5)).toStrictEqual({ x: 2, z: -0.5, width: 1, depth: 1 });
  });
});

describe("resizedRect", () => {
  it("keeps the opposite corner, and a pointer that crosses it gives the minimum size on the original side", () => {
    const start: Rect = { x: 0, z: 0, width: 4, depth: 4 };
    // Drag the north-west corner past the fixed south-east corner at (2, 2): the size is the minimum.
    expect(resizedRect(start, "nw", { x: 10, z: 10 }, 1)).toStrictEqual({ x: 1.5, z: 1.5, width: 1, depth: 1 });
    // Drag the north-west corner to (-1, -1): the rectangle grows, and the south-east corner stays at (2, 2).
    expect(resizedRect(start, "nw", { x: -1, z: -1 }, 0.5)).toStrictEqual({ x: 0.5, z: 0.5, width: 3, depth: 3 });
  });
});
