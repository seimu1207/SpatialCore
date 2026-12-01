/**
 * Free-space rules of Moodwalk (design.md "Amendment 2026-11-27 (free space)", File-level changes).
 * This file holds the plan-overlap test (FM5), the free-space check (FM6, FM13, FM14), the judgement of
 * a Zone step (`judgeZoneStep`), `restoreHistory` (FM10), and `parseElevation` (FM11). The other
 * functions of this file come in later steps. Pure: no DOM, three.js, `Date`, `Math.random`, fetch,
 * or storage.
 */
import type { History } from "../../../core/model/history.ts";
import type { Scenario } from "../../../core/model/scenario-schema.ts";
import type { ZoneFootprint } from "../../../core/view/helpers/settings-schema.ts";
import { insideFootprint } from "./layout.ts";

/** Two Plan_Overlap intervals must be longer than this on both axes to overlap (FM5, Q-F2). */
export const PLAN_EPSILON = 1e-9;

/** A footprint as a centered rectangle on the horizontal plane (`x`, `z` is the center). */
export type Rect = { x: number; z: number; width: number; depth: number };

/** Why a Zone step is refused. `overlap` names the two Zones, `outside` the Node and its Zone. */
export type FreeSpaceFailure =
  | { reason: "overlap"; zone: string; other: string }
  | { reason: "outside"; node: string; zone: string };

/**
 * Whether two rectangles overlap (R-APP2-18.2, FM5). The open intervals on `x` and on `z` must each
 * overlap by more than `PLAN_EPSILON`. Touching along an edge or at a corner does not overlap.
 * Symmetric. Never throws.
 */
export function planOverlap(a: Rect, b: Rect): boolean {
  const overlapX = Math.min(a.x + a.width / 2, b.x + b.width / 2) - Math.max(a.x - a.width / 2, b.x - b.width / 2);
  const overlapZ = Math.min(a.z + a.depth / 2, b.z + b.depth / 2) - Math.max(a.z - a.depth / 2, b.z - b.depth / 2);
  return overlapX > PLAN_EPSILON && overlapZ > PLAN_EPSILON;
}

/** A Free_Layout is a Board in which at least one Route_Zone has a Zone_Area (requirements, Glossary). */
export function isFreeLayout(s: Scenario): boolean {
  return s.zones.some((z) => z.area !== undefined);
}

/** The Zones in ascending `order`, then `id` in code-unit order: the order of every free-space check. */
function zonesInOrder(s: Scenario): Scenario["zones"] {
  return [...s.zones].sort((a, b) => {
    if (a.order !== b.order) return a.order - b.order;
    if (a.id === b.id) return 0;
    return a.id < b.id ? -1 : 1;
  });
}

/** The rectangle of a `rect` footprint, or `null` for a `ring`. */
function rectOfFootprint(fp: ZoneFootprint): Rect | null {
  return fp.kind === "rect" ? { x: fp.x, z: fp.z, width: fp.width, depth: fp.depth } : null;
}

/**
 * The free-space check (R-APP2-18.2, FM6). Rule (a): the first overlapping pair of rectangles of Route_Zones,
 * in ascending `order`. Rule (b): the first Node in `nodes` order whose center lies outside the footprint of
 * its Zone (an Image_Node or Solid_Node that names a Zone). A Node whose Zone has no footprint is outside.
 * No rule limits the size of a Zone or the distance between Zones (R-APP2-18.6). Never throws: an
 * unexpected error gives a refusal with empty names.
 */
export function checkFreeSpace(
  s: Scenario,
  footprints: readonly ZoneFootprint[],
): { ok: true } | { ok: false; failure: FreeSpaceFailure } {
  try {
    const firstFootprint = new Map<string, ZoneFootprint>();
    for (const fp of footprints) {
      if (!firstFootprint.has(fp.id)) firstFootprint.set(fp.id, fp);
    }
    const ordered = zonesInOrder(s);
    const rects: { id: string; rect: Rect }[] = [];
    for (const zone of ordered) {
      const fp = firstFootprint.get(zone.id);
      const rect = fp === undefined ? null : rectOfFootprint(fp);
      if (rect !== null) rects.push({ id: zone.id, rect });
    }
    for (let i = 0; i < rects.length; i++) {
      for (let j = i + 1; j < rects.length; j++) {
        const a = rects[i];
        const b = rects[j];
        if (a !== undefined && b !== undefined && planOverlap(a.rect, b.rect)) {
          return { ok: false, failure: { reason: "overlap", zone: a.id, other: b.id } };
        }
      }
    }
    for (const node of s.nodes) {
      if (node.zone === undefined) continue;
      const fp = firstFootprint.get(node.zone);
      if (fp === undefined || !insideFootprint(fp, node.position.x, node.position.z)) {
        return { ok: false, failure: { reason: "outside", node: node.id, zone: node.zone } };
      }
    }
    return { ok: true };
  } catch {
    return { ok: false, failure: { reason: "outside", node: "", zone: "" } };
  }
}

/**
 * What kind of Zone Gesture changed the Scenario (FM13): `"area"` when the same Zones (ids and orders) have
 * a different `area`, `"elevation"` when one has a different `elevation`, otherwise `null`.
 * Never throws.
 */
export function zoneChange(before: Scenario, after: Scenario): "area" | "elevation" | null {
  try {
    if (before.zones.length !== after.zones.length) return null;
    const earlier = new Map(before.zones.map((z) => [z.id, z]));
    let areaChanged = false;
    let elevationChanged = false;
    for (const zone of after.zones) {
      const old = earlier.get(zone.id);
      if (old === undefined || old.order !== zone.order) return null;
      if (!sameArea(old.area, zone.area)) areaChanged = true;
      if (old.elevation !== zone.elevation) elevationChanged = true;
    }
    if (areaChanged) return "area";
    return elevationChanged ? "elevation" : null;
  } catch {
    return null;
  }
}

function sameArea(a: Scenario["zones"][number]["area"], b: Scenario["zones"][number]["area"]): boolean {
  if (a === undefined || b === undefined) return a === b;
  return a.x === b.x && a.z === b.z && a.width === b.width && a.depth === b.depth;
}

/**
 * The History of a rejected step: the earlier History with an empty `future`, so the rejected step
 * can never be redone (R-APP2-18.3). Returns a new object and writes to no argument.
 */
export function restoreHistory(previous: History): History {
  return { ...previous, future: [] };
}

/**
 * Judges one Zone step (R-APP2-18.2, 18.3, FM14). When the free-space check passes, returns `next`
 * itself. Otherwise returns the earlier History with an empty `future`, and the failure to show.
 * `footprints` are the Effective_Footprints of the Scenario in `next`. Never throws.
 */
export function judgeZoneStep(
  previous: History,
  next: History,
  footprints: readonly ZoneFootprint[],
): { history: History; failure: FreeSpaceFailure | null } {
  const check = checkFreeSpace(next.present, footprints);
  if (check.ok) return { history: next, failure: null };
  return { history: restoreHistory(previous), failure: check.failure };
}

/** The accepted shape of a typed elevation, checked after `trim` (FM11). */
const ELEVATION_TEXT = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/;

/**
 * Reads a typed elevation (R-APP2-19.2, S-APP2-10). The text must match `ELEVATION_TEXT` after
 * `trim`, and `Number` of it must be finite, so `""`, `"NaN"`, `"Infinity"`, `"0x10"`, `"1,5"`, and
 * `"1e999"` are refused. Never throws; writes to no argument.
 */
export function parseElevation(text: string): { ok: true; value: number } | { ok: false } {
  try {
    const trimmed = text.trim();
    if (!ELEVATION_TEXT.test(trimmed)) return { ok: false };
    const value = Number(trimmed);
    return Number.isFinite(value) ? { ok: true, value } : { ok: false };
  } catch {
    return { ok: false };
  }
}
