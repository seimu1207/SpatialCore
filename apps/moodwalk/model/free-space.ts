/**
 * Free-space rules of Moodwalk (design.md "Amendment 2026-11-27 (free space)", File-level changes).
 * This file holds `restoreHistory` (FM10), the rejection step of a Gesture that is not allowed, and
 * `parseElevation` (FM11), the check of a typed elevation. The other functions of this file come in
 * later steps. Pure: no DOM, three.js, `Date`, `Math.random`, fetch, or storage.
 */
import type { History } from "../../../core/model/history.ts";

/**
 * The History of a rejected step: the earlier History with an empty `future`, so the rejected step
 * can never be redone (R-APP2-18.3). Returns a new object and writes to no argument.
 */
export function restoreHistory(previous: History): History {
  return { ...previous, future: [] };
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
