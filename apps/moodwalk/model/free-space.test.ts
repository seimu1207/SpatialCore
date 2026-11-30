/**
 * Example tests for `restoreHistory` (design.md FM10, R-APP2-18.3) and `parseElevation` (FM11,
 * R-APP2-19.2, S-APP2-10). Runs in Node; no DOM, no three.js.
 */
import { describe, expect, it } from "vitest";
import { createHistory } from "../../../core/model/history.ts";
import { loadBoardData } from "./board-data.ts";
import { BUNDLED } from "./bundled.ts";
import { parseElevation, restoreHistory } from "./free-space.ts";

describe("restoreHistory", () => {
  it("returns the earlier History with an empty future and leaves the argument unchanged", () => {
    const loaded = loadBoardData(BUNDLED);
    if (!loaded.ok) throw new Error("bundled data invalid");
    const created = createHistory(loaded.data.scenario);
    if (!created.ok) throw new Error("history invalid");
    const previous = { ...created.history, future: [created.history.present] };

    const restored = restoreHistory(previous);

    expect(restored).toStrictEqual({ ...previous, future: [] });
    expect(restored.present).toBe(previous.present);
    expect(previous.future).toHaveLength(1);
  });
});

describe("parseElevation", () => {
  it.each([
    ["0", 0],
    ["1.5", 1.5],
    ["-2", -2],
    [" 3 ", 3],
    [".5", 0.5],
    ["1e2", 100],
  ])("accepts %j as the Finite_Number %d", (text, value) => {
    const result = parseElevation(text);
    expect(result).toStrictEqual({ ok: true, value });
    if (result.ok) expect(Number.isFinite(result.value)).toBe(true);
  });

  it.each(["", "NaN", "Infinity", "0x10", "1,5", "1e999"])("refuses %j", (text) => {
    expect(parseElevation(text)).toStrictEqual({ ok: false });
  });

  it("never throws on a value that is not a string", () => {
    const untrusted: unknown = 5;
    expect(() => parseElevation(untrusted as string)).not.toThrow();
    expect(parseElevation(untrusted as string)).toStrictEqual({ ok: false });
  });
});
