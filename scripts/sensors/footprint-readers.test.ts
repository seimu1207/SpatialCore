// Source scan (R-VIEW-24.2): only the allow-listed files may read `zoneFootprints` under core/view/.
// Every other reader takes its footprints from effectiveFootprints (or from the previewed list built from it).
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";

const viewRoot = join(import.meta.dirname, "..", "..", "core", "view");

/** The files that may name `zoneFootprints`: the definition, the one function that reads it, and the reference check. */
const ALLOW_LIST = [
  "helpers/effective-footprints.ts",
  "helpers/settings-schema.ts",
  "helpers/zone-refs.ts",
];

/** Comments are removed before the scan, so a word in a comment is not a reader. */
export function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
}

const READER = /\bzoneFootprints\b/;

/** Files under `root` (relative to core/view/) that name `zoneFootprints` outside tests, helpers/arbitraries.ts, and demo/. */
export function scanForZoneFootprints(root: string): string[] {
  const hits: string[] = [];
  for (const name of readdirSync(root, { recursive: true }) as string[]) {
    if (!/\.tsx?$/.test(name) || /\.test\.tsx?$/.test(name)) continue;
    const rel = relative(root, join(root, name)).split(sep).join("/");
    if (rel === "helpers/arbitraries.ts" || rel.startsWith("demo/")) continue;
    const source = readFileSync(join(root, name), "utf8");
    if (READER.test(stripComments(source))) hits.push(rel);
  }
  return hits.sort();
}

describe("footprint readers (R-VIEW-24.2)", () => {
  it("only the allow-listed files under core/view name zoneFootprints", () => {
    const unexpected = scanForZoneFootprints(viewRoot).filter((file) => !ALLOW_LIST.includes(file));
    expect(unexpected, `these files read zoneFootprints directly: ${unexpected.join(", ")}`).toEqual([]);
  });

  it("the scan finds every allow-listed file, so the check cannot pass by finding nothing", () => {
    const found = scanForZoneFootprints(viewRoot);
    for (const file of ALLOW_LIST) expect(found).toContain(file);
  });

  it("a reader in code is found, and the same word in a comment is not", () => {
    expect(READER.test(stripComments("const f = settings.zoneFootprints;"))).toBe(true);
    expect(READER.test(stripComments("// settings.zoneFootprints is read by effectiveFootprints only"))).toBe(false);
    expect(READER.test(stripComments("/* zoneFootprints */ const x = 1;"))).toBe(false);
  });
});
