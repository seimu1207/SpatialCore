import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { CameraPose, ZoneFootprint } from "../../../core/view/helpers/settings-schema.ts";
import { FAR_LIMIT, FOCUS_CONE, MAX_SIDE, type FocusNode, nodeRadius, zoneFocus, zoneTop } from "./focus.ts";
import { LAYOUT } from "./layout.ts";
import { NODE_TYPE_BOX, NODE_TYPE_IMAGE, NODE_TYPE_WALL } from "./names.ts";

type RectFootprint = Extract<ZoneFootprint, { kind: "rect" }>;

const rect = (x: number, z: number, width: number, depth: number): RectFootprint => ({
  kind: "rect",
  id: "z",
  x,
  z,
  width,
  depth,
});

const node = (type: string, y: number, s: number): FocusNode => ({
  type,
  position: { x: 0, y, z: 0 },
  scale: { x: s, y: s, z: s },
});

/** The camera checks of R-APP2-25.3 for a pose and a footprint, computed from the corners. */
function criteria(pose: CameraPose, fp: RectFootprint, elevation: number, top: number) {
  const { position: p, target: t } = pose;
  const hx = fp.width / 2;
  const hz = fp.depth / 2;
  const v = { x: t.x - p.x, y: t.y - p.y, z: t.z - p.z };
  const vLen = Math.hypot(v.x, v.y, v.z);
  let maxAngle = 0;
  let minDist = Infinity;
  let maxDist = 0;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      for (const y of [elevation, top]) {
        const w = { x: fp.x + sx * hx - p.x, y: y - p.y, z: fp.z + sz * hz - p.z };
        const wLen = Math.hypot(w.x, w.y, w.z);
        const cos = (v.x * w.x + v.y * w.y + v.z * w.z) / (vLen * wLen);
        maxAngle = Math.max(maxAngle, Math.acos(Math.min(1, Math.max(-1, cos))));
        minDist = Math.min(minDist, wLen);
        maxDist = Math.max(maxDist, wLen);
      }
    }
  }
  return {
    finite: [p.x, p.y, p.z, t.x, t.y, t.z].every(Number.isFinite),
    above: p.y > elevation,
    inFront: p.z < fp.z - hz,
    notEqual: p.x !== t.x || p.y !== t.y || p.z !== t.z,
    maxAngle,
    minDist,
    maxDist,
  };
}

describe("zoneTop (D-A1)", () => {
  it("is the floor plus the panel height when there are no Nodes", () => {
    expect(zoneTop([], 2)).toBe(2 + LAYOUT.panelY);
  });

  it("takes the top of an image panel as position.y plus the radius of its bounding sphere", () => {
    const n = node(NODE_TYPE_IMAGE, 5, 1);
    expect(zoneTop([n], 0)).toBeCloseTo(5 + Math.hypot(0.8, 0.6, 0.01), 9);
  });

  it("takes a rotated Node into account through its bounding sphere", () => {
    // The sphere of a solid of scale 2 has radius 0.5 * sqrt(12), about 1.73: above the axis-aligned top of 1.0.
    expect(zoneTop([node(NODE_TYPE_BOX, 0, 2)], 0)).toBeCloseTo(0.5 * Math.sqrt(12), 9);
  });

  it("uses the sphere of each kind", () => {
    expect(nodeRadius(node(NODE_TYPE_IMAGE, 0, 1))).toBeCloseTo(Math.hypot(0.8, 0.6, 0.01), 12);
    expect(nodeRadius(node(NODE_TYPE_WALL, 0, 1))).toBeCloseTo(0.5 * Math.sqrt(3), 12);
  });
});

describe("zoneFocus (R-APP2-25.3)", () => {
  it("frames an 8 by 4 Zone at floor level with no Nodes, and the camera is above and in front", () => {
    const fp = rect(0, 0, 8, 4);
    const top = zoneTop([], 0);
    const r = zoneFocus(fp, 0, top, 1.6);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.fits).toBe(true);
    expect(r.pose.target).toEqual({ x: 0, y: 0, z: 0 });
    const c = criteria(r.pose, fp, 0, top);
    expect(c.finite && c.above && c.inFront && c.notEqual).toBe(true);
    expect(c.maxAngle).toBeLessThanOrEqual(FOCUS_CONE + 1e-9);
    expect(c.minDist).toBeGreaterThanOrEqual(2 - 1e-9);
    expect(c.maxDist).toBeLessThanOrEqual(FAR_LIMIT);
  });

  it("frames a Zone at elevation 1.5 with Nodes, one of them rotated", () => {
    const fp = rect(3, -2, 2, 2);
    const nodes = [node(NODE_TYPE_IMAGE, 1.3, 1), { ...node(NODE_TYPE_BOX, 2, 1), rotation: { x: 0, y: 0, z: Math.PI / 2 } } as FocusNode];
    const top = zoneTop(nodes, 1.5);
    const r = zoneFocus(fp, 1.5, top, 1);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const c = criteria(r.pose, fp, 1.5, top);
    expect(c.maxAngle).toBeLessThanOrEqual(FOCUS_CONE + 1e-9);
  });

  it("refuses a width of 100.5 as too large, and accepts a width of exactly 100", () => {
    expect(zoneFocus(rect(0, 0, 100.5, 4), 0, 1, 1)).toEqual({ ok: false, reason: "too-large" });
    expect(zoneFocus(rect(0, 0, MAX_SIDE, 4), 0, 1, 1).ok).toBe(true);
  });

  it("refuses a Zone whose farthest corner would be past 400 units as no-fit (D-A2)", () => {
    // A solid scaled to 30 reaches a top of about 60 units, far enough that the corners pass 400.
    const top = zoneTop([node(NODE_TYPE_BOX, 40, 30)], 0);
    expect(zoneFocus(rect(0, 0, 100, 100), 0, top, 1)).toEqual({ ok: false, reason: "no-fit" });
  });

  it("refuses a missing footprint", () => {
    expect(zoneFocus(undefined, 0, 1, 1)).toEqual({ ok: false, reason: "no-footprint" });
  });

  it("reports fits false for an aspect below 0.8 and still returns the pose (R-APP2-25.3.6)", () => {
    const r = zoneFocus(rect(0, 0, 8, 4), 0, 1, 0.5);
    expect(r.ok && r.fits).toBe(false);
  });
});

describe("P-APP2-18 (focus pose)", () => {
  const nodeArb: fc.Arbitrary<FocusNode> = fc.record({
    type: fc.constantFrom(NODE_TYPE_IMAGE, NODE_TYPE_BOX, NODE_TYPE_WALL),
    position: fc.record({ x: fc.double({ min: -100, max: 100, noNaN: true }), y: fc.double({ min: 0, max: 30, noNaN: true }), z: fc.double({ min: -100, max: 100, noNaN: true }) }),
    scale: fc.record({
      x: fc.double({ min: 0.2, max: 3, noNaN: true }),
      y: fc.double({ min: 0.2, max: 3, noNaN: true }),
      z: fc.double({ min: 0.2, max: 3, noNaN: true }),
    }),
  });

  it("FOR ALL domain inputs the focus fits, satisfies R-APP2-25.3.1 to 25.3.5, and is deterministic", () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0.5, max: 100, noNaN: true }),
        fc.double({ min: 0.5, max: 100, noNaN: true }),
        fc.double({ min: -100, max: 100, noNaN: true }),
        fc.double({ min: -100, max: 100, noNaN: true }),
        fc.double({ min: -10, max: 10, noNaN: true }),
        fc.array(nodeArb, { minLength: 0, maxLength: 100 }),
        fc.double({ min: 0.8, max: 3, noNaN: true }),
        (w0, d0, x, z, e, nodes, aspect) => {
          const longest = Math.max(w0, d0);
          const scale = MAX_SIDE / longest < 1 ? MAX_SIDE / longest : 1;
          const w = w0 * scale;
          const d = d0 * scale;
          const fp = rect(x, z, w, d);
          // Node positions are placed relative to the floor, inside the domain (y in [e, e + 30]).
          const placed = nodes.map((n) => ({ ...n, position: { ...n.position, y: e + n.position.y } }));
          const top = zoneTop(placed, e);
          const r = zoneFocus(fp, e, top, aspect);
          expect(r.ok).toBe(true);
          if (!r.ok) return;
          expect(r.fits).toBe(true);
          const c = criteria(r.pose, fp, e, top);
          expect(c.finite).toBe(true);
          expect(c.above).toBe(true);
          expect(c.inFront).toBe(true);
          expect(c.notEqual).toBe(true);
          expect(c.maxAngle).toBeLessThanOrEqual(FOCUS_CONE + 1e-9);
          expect(c.minDist).toBeGreaterThanOrEqual(2 - 1e-9);
          expect(c.maxDist).toBeLessThanOrEqual(FAR_LIMIT);
          expect(zoneFocus(fp, e, top, aspect)).toEqual(r);
        },
      ),
      { numRuns: 200 },
    );
  });
});
