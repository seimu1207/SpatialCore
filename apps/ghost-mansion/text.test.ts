import { describe, expect, it } from "vitest";
import * as text from "./text.ts";
import { CONTROL_IDS } from "./model/controls.ts";

function collect(value: unknown, out: { en: string; ja: string }[]): void {
  if (typeof value !== "object" || value === null) return;
  const v = value as Record<string, unknown>;
  if (typeof v.en === "string" && typeof v.ja === "string") {
    out.push({ en: v.en, ja: v.ja });
    return;
  }
  for (const child of Object.values(v)) collect(child, out);
}

describe("ghost-mansion UI texts", () => {
  const all: { en: string; ja: string }[] = [];
  collect(text, all);

  it("every exported LocalizedText has a non-empty en and ja", () => {
    expect(all.length).toBeGreaterThan(30);
    for (const t of all) {
      expect(t.en.trim().length).toBeGreaterThan(0);
      expect(t.ja.trim().length).toBeGreaterThan(0);
    }
  });

  it("has a label for every control id", () => {
    for (const id of CONTROL_IDS) expect(text.controlLabels[id].en.length).toBeGreaterThan(0);
  });

  it("contains no technical term", () => {
    for (const t of all) {
      expect(t.en).not.toMatch(/prompt injection|excessive agency|hallucination|owasp/i);
    }
  });
});

// Words that must not appear in the Key_Choice texts (R-APP1-44, R-APP1-18.5, S-APP1-9).
const FORBIDDEN_EN = /\b(code|command|url|http|prompt|injection|hallucination|owasp|llm|api|json|deepfake|clone|edge|node|permission|excessive|plausible)\b|:\/\/|[<{`]/i;
const FORBIDDEN_JA = /コード|コマンド|URL|プロンプト|注入|命令文|https?:|[<{`]/;

describe("Key_Choice texts (R-APP1-44)", () => {
  const keyTexts = [
    text.controlLabels.keyPlain,
    text.controlLabels.keyBell,
    text.controlLabels.keyNone,
    text.keyNotes.keyPlain,
    text.keyNotes.keyBell,
    text.keyNotes.keyNone,
    text.hintKey,
  ];

  it("labels and notes have a non-empty en and ja", () => {
    for (const t of keyTexts) {
      expect(t.en.trim().length).toBeGreaterThan(0);
      expect((t.ja ?? "").trim().length).toBeGreaterThan(0);
    }
  });

  it("every en text is at most 90 characters", () => {
    for (const t of keyTexts) expect(t.en.length).toBeLessThanOrEqual(90);
  });

  it("contains no code, command, URL, or technical term", () => {
    for (const t of keyTexts) {
      expect(t.en, t.en).not.toMatch(FORBIDDEN_EN);
      expect(t.ja ?? "", t.ja).not.toMatch(FORBIDDEN_JA);
    }
  });

  it("uses the three labels of R-APP1-44", () => {
    expect(text.controlLabels.keyPlain.en).toBe("Runs by itself");
    expect(text.controlLabels.keyBell.en).toBe("Bell: a person checks first");
    expect(text.controlLabels.keyNone.en).toBe("No key");
  });
});

describe("Attack_Card texts (R-APP1-05.6)", () => {
  const cardTexts = [
    text.planTitle,
    text.planSummary,
    text.notYet,
    text.counterTitle,
  ];
  it("every text has a non-empty en and ja", () => {
    for (const t of cardTexts) {
      expect(t.en.trim().length).toBeGreaterThan(0);
      expect((t.ja ?? "").trim().length).toBeGreaterThan(0);
    }
  });
  it("every en text is at most 90 characters", () => {
    for (const t of cardTexts) expect(t.en.length).toBeLessThanOrEqual(90);
  });
  it("contains no code, command, URL, or technical term", () => {
    for (const t of cardTexts) {
      expect(t.en, t.en).not.toMatch(FORBIDDEN_EN);
      expect(t.ja ?? "", t.ja).not.toMatch(FORBIDDEN_JA);
    }
  });
  it("marks an unshown Precondition as Not yet / まだ", () => {
    expect(text.notYet.en).toBe("Not yet");
    expect(text.notYet.ja).toBe("まだ");
  });
});
