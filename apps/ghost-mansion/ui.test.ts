// The project has no DOM test environment (no jsdom or happy-dom, and no new dependency is allowed), so
// only the pure parts of `render` are tested here: the alert line and the Attack_Card marks and counter rule.

import { describe, expect, it } from "vitest";
import * as text from "./text.ts";
import { noticeLine, preconditionMark, showsCounters } from "./ui.ts";

describe("noticeLine", () => {
  it("is null without a notice", () => {
    expect(noticeLine({ notice: null })).toBeNull();
  });

  it("gives the English text of the notice", () => {
    expect(noticeLine({ notice: text.errorMessages.judgeFailed })).toBe(text.errorMessages.judgeFailed.en);
  });
});

describe("preconditionMark (R-APP1-05.6)", () => {
  it("is Not yet until the Precondition is shown, whatever its result", () => {
    expect(preconditionMark(false, true)).toEqual(text.notYet);
    expect(preconditionMark(false, false)).toEqual(text.notYet);
  });
  it("is Met or Not met once shown", () => {
    expect(preconditionMark(true, true)).toEqual(text.statusWords.met);
    expect(preconditionMark(true, false)).toEqual(text.statusWords.notMet);
  });
});

describe("showsCounters (R-APP1-05.6)", () => {
  const count = 3;
  it("shows the counters in Sample only after every Precondition is shown", () => {
    for (let shown = 0; shown < count; shown++) expect(showsCounters("sample", shown, count)).toBe(false);
    expect(showsCounters("sample", count, count)).toBe(true);
  });
  it("shows the counters in Look Back", () => {
    expect(showsCounters("lookBack", 0, count)).toBe(true);
  });
  it("does not show the counters in the other Phases", () => {
    for (const phase of ["prepare", "ghostNight", "fixIt"] as const) {
      expect(showsCounters(phase, count, count)).toBe(false);
    }
  });
});