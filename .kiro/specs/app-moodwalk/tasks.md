# Implementation Plan: app-moodwalk

## Overview

Language: TypeScript (design.md uses TypeScript). Build order follows design.md and keeps the public URL building and deploying after every task:

1. `repo-foundation` changes first (task 1): the lint scope `app-moodwalk-model` with its six Moodwalk bans and fixtures, and the replacement of `placeholder.json` by the Demo_Board Scenario_File together with the `schema.cli.test.ts` change. The placeholder page (`apps/moodwalk/main.ts`, `index.html`, `text.ts` with `body`) keeps working until task 10.3.
2. Pure model under `apps/moodwalk/model/` (tasks 2, 4, 5, 6): Mood_Analyzer, sample recipes, Board_Settings, data files and loading, Route_Layout, Shift_Check, Linked_Timeline, Edit_Command builders, Image_Store, controls, and curve layout. Each file is written with its example tests, and each of the properties P-APP2-1 to P-APP2-12 is its own sub-task right after the code it tests. No file of the model imports a view, React, or three.js module.
3. Browser part `apps/moodwalk/browser/` (task 8): not imported by any entry page until task 10.3.
4. UI texts and the `BoardController` (task 9), tested in Node with recording stubs of the Core_View handle, the image reader, and the UI.
5. The DOM panel, the Curve_Panel, and the page wiring (task 10): the first task that imports `core/view/start-view.tsx` from the Moodwalk page. The placeholder page is replaced here.
6. Decision records (task 11) and the verification gate (task 13).

Nothing under `core/` changes (R-APP2-14.3). The Top_Page, `vite.config.ts`, `package.json`, and the `check:build` allow list do not change (no new package, no new URL string). The frame-budget fallback steps that would change `core/` (design.md "Frame budget fallback", steps 1 and 2) are not planned here; they need a separate human decision.

Conventions for every task:
- Requirement IDs `X.Y` mean R-APP2-0X.Y (for example `6.2` is R-APP2-06.2; `12.3` is R-APP2-12.3). IDs written `R-FND-X.Y`, `R-GRAPH-X.Y`, `R-RULES-X.Y`, `R-VIEW-X.Y` belong to `repo-foundation`, `core-graph`, `core-rules`, `core-view`. Safety rules are written `S-APP2-n` on a separate "Safety" line. "Design:" names the design.md section used. M1 to M21 and D-O1 to D-O3 are the design decisions of design.md.
- Tests and PBT run only when a task is completed (tech.md). Commands: `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`, `npm run check:build`, `npm run check:sections`, `npm run check:schema`.
- Every task leaves `tsc --noEmit` and lint green, and `npm run build` plus `npm run check:build` green. Failing sensors block a change (tech.md), including during Vibe work. Run lint with `npm run lint`, not `npx eslint` (lessons.md 2026-11-15). When tasks run in parallel, re-run lint after the wave ends before judging a failure (lessons.md 2026-11-16, 2026-11-23). Run `npm run build` after any large file write (lessons.md 2026-11-23).
- Check every clause of the requirement IDs a task names, not only the main path (lessons.md 2026-11-16).
- Write every relative import with its `.ts` (or `.tsx`) extension (lessons.md 2026-11-23).
- Property tests: one test per property, `numRuns` of at least 100, the test name starts with the property ID (`P-APP2-n`), and a tag comment `// Feature: app-moodwalk, Property n: <title>` (design.md Testing Strategy, R-FND-10.5). Each property is its own sub-task, placed right after the code it tests. Generators build plain objects (`{}` literals or a JSON round trip), never rely on `structuredClone` of `fc.record` output, and compare Scenarios through a JSON round trip or `toStrictEqual` on plain objects (lessons.md 2026-11-23).
- Tests are required by the repo-foundation convention and by design.md, so no test sub-task is marked optional with `*`.
- Test files sit next to their source, named `<source file base name>.test.ts`, run under Vitest in Node with no DOM, and import no `three`, React, Fiber, or drei module (R-APP2-14.2). `apps/moodwalk/model/arbitraries.ts` is test support, imported only by `*.test.ts` files.
- The model (`apps/moodwalk/model/`) imports only `zod`, non-test files of `core/model/`, the View_Helpers `core/view/helpers/settings-schema.ts`, `theme-schema.ts`, `camera-path.ts`, and `link.ts`, the bundled data files, and itself (R-APP2-14.1, 14.2). `browser/` imports only `../model/pixels.ts`, `../model/sample-images.ts`, and types. `controller.ts` imports only types from `core/view/start-view.tsx` (`import type`). No App file imports `core/view/demo/`, `core/view/scene/`, or a `*.test.ts` file.
- Judgement code uses no AI_Adapter, LLM client, `fetch`, `Date`, `Math.random`, or DOM global (R-APP2-06.1, 06.9, 14.4). No function of the model throws and none writes to its arguments.
- The App draws text only with `textContent` and SVG text nodes, never `innerHTML`. Every UI and scenario text is `{ en, ja }` with a non-empty `en` (R-APP2-01.5).
- Moodwalk names stay under `apps/moodwalk/`. Nothing is written under `core/` (R-APP2-14.3). No AI, no AI-generated image: the Sample_Images are pixel recipes (M13).
- No new dependency. Only `zod`, `vitest`, and `fast-check` already in `package.json`.
- Decisions and fallbacks found during a task go into `docs/decision-log.md` as one line: `date | section | decision | reason`. Do not edit older lines and do not edit the approval lines of 2026-11-25.
- Do not commit or push unless the human says so.

## Tasks

- [x] 1. Repo-foundation changes
  - [x] 1.1 Add the Moodwalk lint scopes and the six bans
    - In `scripts/sensors/boundary-rules.ts`, with the existing `scope()` and `ban()` builders and the separator class `S`, define the six bans of design.md "Lint scope for the board model" with their own messages: `ghostMansionBan` (the existing inline `moodwalk`-scope ban of ghost-mansion, given a name), `moodwalkDemoBan`, `moodwalkTestFileBan`, `moodwalkModelViewBan` (lookahead `core${S}view${S}(?!helpers${S})`), `moodwalkHelpersDotDotBan`, and `moodwalkModelDotDotBan`. Do not reuse `demoBan` or `testFileBan` (their messages name ghost-mansion). Scope `app-moodwalk` (`apps/moodwalk/**`) uses `[ghostMansionBan, moodwalkDemoBan, moodwalkTestFileBan]`. Add the scope `app-moodwalk-model` for `apps/moodwalk/model/**/*.{ts,tsx}` after it, with `[ghostMansionBan, moodwalkDemoBan, moodwalkTestFileBan, ...modelPackageBans, moodwalkModelViewBan, moodwalkHelpersDotDotBan, moodwalkModelDotDotBan]`. The Ghost Mansion scopes, bans, and messages do not change.
    - In `scripts/sensors/boundary-rules.test.ts` add fixtures for `apps/moodwalk/model/a.ts`. Rejected: `three`, `react`, `@react-three/fiber`, `../../../core/view/start-view.tsx`, `../../../core/view/scene/x.ts`, `../../../core/view/demo/main.tsx`, `../../../core/view/helpers/../scene/x.ts`, `../../../core/model/../view/scene/x.ts`, `./x.test.ts`, `../../ghost-mansion/x.ts`. Accepted: `../../../core/model/series.ts`, `../../../core/view/helpers/camera-path.ts`, `./mood.ts`. Add fixtures for `apps/moodwalk/main.ts`: rejected `../../core/view/demo/main.tsx` and `./x.test.ts`, accepted `../../core/view/start-view.tsx`. The demo and test-file rejections in Moodwalk files must carry the Moodwalk messages. Keep every existing fixture passing.
    - If esquery rejects the lookahead regex, use the two-ban form (path segments `scene` and `demo` under `core/view`, and `start-view`); both forms must give the same results on the fixtures. Note the form used for task 11.1.
    - Add one line to `docs/decision-log.md`: this changes a `repo-foundation` sensor (D-O2), names the two scopes, and which regex form was used.
    - The lint scopes cover `apps/moodwalk/model/**` and the whole `apps/moodwalk/**` only. The import limits of `apps/moodwalk/browser/` (only `../model/pixels.ts`, `../model/sample-images.ts`, and types) and of `controller.ts` (only `import type` from `core/view/start-view.tsx`) are **not lint-enforced**. The gate reviewer (task 13) checks them explicitly. Say so in the decision-log line.
    - Design: Lint scope for the board model; Changes outside apps/moodwalk/.
    - _Requirements: 14.1, 14.2, 14.6_
    - Done when: `npm test`, `npm run typecheck`, and `npm run lint` exit 0.

  - [x] 1.2 Replace the placeholder Scenario_File with the Demo_Board file
    - Create `apps/moodwalk/scenarios/school-festival-haunted-house.json` in the saved format (keys sorted, 2-space indent, trailing newline): id `school-festival-haunted-house`, title `{ en: "School festival haunted house plan", ja }`, the seven Zones of design.md "Demo_Board" (ids, `{ en, ja }` labels, `order` 0 to 6, `elevation 0`, `enclosed false`), ten Image_Nodes (type `image`, `front.image` `sample:<recipe-id>`, `front.text` `{ en, ja }` captions of the table, `rotation (0, π, 0)`, `scale (1, 1, 1)`, `metadata {}`, positions from the slot rule of "Route_Layout", `attributes { brightness, temperature }`), and no Edge. For now the attribute values are the target values of the table; task 2.6 replaces them with the exact analyzer output. The attribute values are provisional until task 2.6, and no test before task 2.6 compares them to analyzer output. Every text is fictional and names no real person, place, or brand. The file stays at most 16 KB (M14).
    - Delete `apps/moodwalk/scenarios/placeholder.json`. In `scripts/sensors/schema.cli.test.ts` change the pair `["moodwalk", "placeholder.json"]` to `["moodwalk", "school-festival-haunted-house.json"]` and rename the test so its name no longer says "placeholder" for Moodwalk (keep the `(08.3)` reference). Run `grep_search` for `placeholder.json` and update any other reference to the removed file.
    - The placeholder page does not import the Scenario_File, so the public page is unchanged.
    - Add one line to `docs/decision-log.md`: the placeholder was replaced by the Demo_Board file and the schema sensor test follows.
    - Design: Demo_Board; Changes outside apps/moodwalk/.
    - _Requirements: 2.1, 2.2, 2.3, 13.1, 13.2, 14.5_
    - Safety: S-APP2-5.
    - Done when: `npm run check:schema`, `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`, and `npm run check:build` exit 0.

- [x] 2. Mood analyzer and sample images
  - [x] 2.1 Implement fixed names, pixels, the Mood_Analyzer, and the fallback switch
    - `model/names.ts`: the fixed names of design.md "Fixed names" (Node_Type `image`, attributes `brightness`, `temperature`, `sameMood`, flag kinds, Effect_Kinds, Effect_Rule ids, preset ids, path id `route`, `EYE_HEIGHT` 1.5, reference prefixes) as `as const` values.
    - `model/pixels.ts`: `ANALYSIS_SIZE = 64`, `PixelData`, `ReadResult`, `analysisSize(width, height)` (M3: `k = min(1, 64 / w, 64 / h)`, `max(1, round(w·k))`, `null` for a side that is not a positive integer).
    - `model/mood.ts`: `analyzeMood`, `TEMPERATURE_RANGE`, `MoodValues`, `AnalysisFailure` exactly as in design.md "Pixel data and Mood_Analyzer" and "Formulas": validation to `bad-data`, `too-large`, `no-pixels`, integer sums `A`, `Y`, `W`, `transparent` when `A = 0`, `brightness = Y / (A × 2,550,000)`, `temperature = W / (A × 255)`, one `try`, no exception escapes, no DOM global.
    - `model/fallback.ts`: `FALLBACK = { brightnessOnly: false }` and the `Fallback` type (M20).
    - Example tests in `mood.test.ts`: a 1 × 1 white pixel gives (1, 0), black (0, 0), pure red (0.2126, 1), pure blue (0.0722, −1); a half-transparent pixel weighs by alpha; `bad-data` and `too-large` inputs; the input is unchanged; `analysisSize` for 10000 × 10 and 64 × 64 and 0. In `fallback.test.ts`: `FALLBACK.brightnessOnly` is `false`.
    - Design: Fixed names; Pixel data and Mood_Analyzer; Formulas; M1 to M4, M20.
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.7, 6.10, 16.1, 16.2, 16.3_
    - Safety: S-APP2-1.
    - Done when: `npm test`, `npm run typecheck`, and `npm run lint` exit 0.

  - [x] 2.2 Add the pixel generators in `model/arbitraries.ts`
    - Test support only. `pixelDataArb(opts)` with the variants `visible`, `transparent`, `empty` (sides from `opts.minSide` to 64; plain `number[]` data of `4·w·h` integers 0..255; channel values from `fc.oneof(fc.integer(0..255), fc.constantFrom(0, 1, 254, 255))`; one random alpha in 1..255 for `visible`), and `raiseArb(pixels)` (non-negative increments clamped to 255, alpha unchanged). Imports `fast-check` and `pixels.ts`.
    - Example test in `arbitraries.test.ts`: generator sanity (every `visible` value has `data.length = 4·w·h`, integer channels, at least one alpha above 0; every `transparent` value has alpha 0 everywhere; `empty` has a zero side).
    - Design: PBT properties → Generators.
    - _Requirements: 6.2, 6.3_
    - Done when: `npm test`, `npm run typecheck`, and `npm run lint` exit 0.

  - [x] 2.3 Write property test for the analyzer
    - In `model/mood.test.ts`, using `pixelDataArb`.
    - **Property 1: P-APP2-1 analyzer is total, in range, and deterministic.** For `visible` Pixel_Data `analyzeMood` returns `ok: true` with `brightness` in [0, 1] and `temperature` in [−1, 1], both finite; a second call on a deep copy returns a `toStrictEqual` result and the input equals a copy taken before the call. For `transparent` and `empty` variants it returns `ok: false` (`transparent` or `no-pixels`). Design clause: for positive integers `w, h` up to 10,000, `analysisSize(w, h)` has both sides from 1 to 64, is never larger than `(w, h)` in either side, equals `(w, h)` when both are at most 64, and keeps `w/h` within one pixel of rounding.
    - **Validates: Requirements 6.2, 6.3, 6.4, 6.7, 16.1, 16.2**
    - Done when: `npm test` exits 0.

  - [x] 2.4 Write property test for brightness monotonicity
    - In `model/mood.test.ts` (the same file as task 2.3, so it runs in a later wave), using `pixelDataArb` and `raiseArb`.
    - **Property 2: P-APP2-2 brightness is monotone.** For `visible` Pixel_Data and any raise from `raiseArb`, the `brightness` of the raised data is greater than or equal to the original (exact comparison).
    - **Validates: Requirements 6.5**
    - Done when: `npm test` exits 0.

  - [x] 2.5 Write property test for color temperature
    - In `model/mood.test.ts` (a later wave than task 2.4).
    - **Property 3: P-APP2-3 red is not cooler than blue.** For `visible` Pixel_Data changed so that every pixel has `r ≥ b` (swap where `r < b`), the `temperature` of that data is greater than or equal to the `temperature` of the same data with `r` and `b` swapped in every pixel.
    - **Validates: Requirements 6.6**
    - Done when: `npm test` exits 0.

  - [x] 2.6 Implement `model/sample-images.ts`, tune the recipes, and fix the Demo_Board attributes
    - `SampleRecipe`, `SAMPLE_WIDTH = 64`, `SAMPLE_HEIGHT = 48`, `SAMPLE_RECIPES` (ten recipes with the ids of the Demo_Board table: `lanterns`, `corridor`, `lamp`, `desks`, `doll`, `piano`, `tea`, `flowers`, `stairs`, `daylight`; vertical gradient plus optional soft spot), and `samplePixels(recipe)` with the exact pixel rule of design.md (`+ − × /`, `Math.sqrt`, `Math.round` only; alpha 255; clamp 0..255). The recipes are the developer's fixed fictional color fields, not AI output (M13, S-APP2-2).
    - Tune the recipes until every Zone mean of both attributes (mean over the Zone's Image_Nodes of `analyzeMood(samplePixels(recipe))`) is within ±0.01 of the target table of design.md "Demo_Board". Then write into `apps/moodwalk/scenarios/school-festival-haunted-house.json` the exact analyzer output of each recipe as the `brightness` and `temperature` of its Image_Node (full precision numbers; the file stays valid and at most 16 KB). A throwaway computation (a Vitest run or a script that is not committed) may be used to read the values.
    - Example tests in `sample-images.test.ts`: every recipe is 64 × 48 with alpha 255 and channels in 0..255 (16.2, 16.4); `samplePixels` called twice gives equal data; recipe ids are unique; Zone means of both attributes are within ±0.01 of the target table (hard-coded in the test, with the recipe-to-Zone mapping); the Demo_Board file values equal `analyzeMood(samplePixels(recipe))` within 1e-9 (the Demo_Board test in task 5.11 repeats this on the loaded Scenario).
    - Design: Sample images; Demo_Board; M13.
    - _Requirements: 13.5, 13.6, 16.2, 16.3, 16.4_
    - Safety: S-APP2-2, S-APP2-5.
    - Done when: `npm test`, `npm run check:schema`, `npm run typecheck`, and `npm run lint` exit 0.

- [x] 3. Checkpoint - Ensure all tests pass
  - Run `npm run typecheck`, `npm run lint`, `npm run check:sections`, `npm run check:schema`, `npm test`, `npm run build`, `npm run check:build`. All exit 0. Ask the user if questions arise.

- [x] 4. Board settings, data files, and loading
  - [x] 4.1 Implement `model/board-settings.ts` with example tests
    - `boardSettingsSchema` (strict object; `shiftThreshold ≥ 0`, `runTolerance ≥ 0`, `minRunLength` integer ≥ 2), `loadBoardSettings` (`safeParse` in `try`, `toValidationErrors`, one error at `""` on an unexpected exception, never throws), `parseSettingField` (trim; empty text first; finite non-negative number; for `minRunLength` an integer ≥ 2).
    - Example tests in `board-settings.test.ts`: `parseSettingField` rejects `-1`, `abc`, `""`, `"NaN"`, `"Infinity"`, and for `minRunLength` `1` and `2.5`; accepts `0`, `0.15`, `3` (8.4, 8.5); the schema rejects an extra key and a missing key.
    - Design: Board_Settings.
    - _Requirements: 8.1, 8.4, 8.5, 8.6_
    - Done when: `npm test`, `npm run typecheck`, and `npm run lint` exit 0.

  - [x] 4.2 Write property test for the settings schema
    - Add `anyValueArb` (`fc.anything()` plus near-valid settings: each field replaced by `NaN`, `Infinity`, `-1`, `1`, `2.5`, a string, `null`, or removed, and objects with an extra key) to `model/arbitraries.ts`. Test in `model/board-settings.test.ts`.
    - **Property 12: P-APP2-12 settings schema is total.** For any value from `anyValueArb`, `loadBoardSettings` returns without throwing either `ok: true` with values that meet R-APP2-08.4, or `ok: false` with a non-empty list of errors each with a string `path` and a non-empty English `message`; two calls on deeply equal values return `toStrictEqual` results.
    - **Validates: Requirements 8.6, 8.7**
    - Done when: `npm test` exits 0.

  - [x] 4.3 Add the rule, settings, and theme files and the bundle
    - Create `apps/moodwalk/rules/mood-rules.json` (the Rule_Definition of design.md: empty propagation, Effect_Rules `mark-sudden-brightening` with source `shifts` on `brightness` and `mark-same-mood` with source `longRuns` on `sameMood`; no other Effect_Rule), `apps/moodwalk/rules/board-settings.json` (`0.15`, `0.05`, `3`), and `apps/moodwalk/theme/theme.json` (the Theme of design.md with the two `fog` Effect_Styles). Remove `rules/.gitkeep` and `theme/.gitkeep`.
    - `model/bundled.ts`: `BUNDLED` with `import … from "../scenarios/school-festival-haunted-house.json?raw"` and JSON module imports (`with { type: "json" }`). If `tsc` or Vite reject one of these forms, use the form `apps/ghost-mansion/model/bundled.ts` uses and note the choice for task 11.1.
    - Design: Data Models (Rule_Definition, Board_Settings, Theme); File layout.
    - _Requirements: 8.2, 9.4, 9.5, 14.5_
    - Done when: `npm run typecheck`, `npm run lint`, `npm run check:schema`, `npm run build`, and `npm run check:build` exit 0.

  - [x] 4.4 Implement `model/board-data.ts` with loading example tests
    - `loadBoardData(raw)`: `loadScenario`, `loadRuleDefinition`, `loadBoardSettings`, `loadTheme`, then `loadViewSettings(buildViewSettings(zones, "overview"))`; collect every error with its file name (`view settings` for the last); one outer `try`; never throws. `crossReferenceErrors(data)`: at least 2 Zones; every Node has type `image`, a `zone`, a `front.image` `sample:<id>` with a recipe in `SAMPLE_RECIPES`, and both attributes; every Effect_Kind of the rules has a `fog` style in the Theme; the rules hold exactly the two Effect_Rules.
    - Example tests in `board-data.test.ts`: `loadBoardData(BUNDLED)` is `ok: true` and `crossReferenceErrors` is empty (1.3, 14.5); a broken copy of each file gives `ok: false` naming that file and does not throw (1.4); `crossReferenceErrors` names a missing recipe, a missing attribute, and an Effect_Kind without a fog style.
    - Design: Board data loading; Data Models.
    - _Requirements: 1.3, 1.4, 14.5_
    - Done when: `npm test`, `npm run typecheck`, and `npm run lint` exit 0.

- [x] 5. Route layout, Shift_Check, and Linked_Timeline
  - [x] 5.1 Implement `model/layout.ts` with example tests
    - `LAYOUT`, `routeFootprints`, `buildViewSettings`, `footprintAt`, `slotPosition`, `freeSlot`, `walkDuration` exactly as in design.md "Route_Layout": rect footprints 8 × 4 at `z = 5·rank`, `x = 0`; slot columns and layers; Overview_Preset and Visitor_Preset (Visitor position `(0, e₀ + 1.5, z₀ − 7)`, target `(0, e₁ + 1.5, z₁)`), active preset first, one `route` path with `fromZones.height 1.5`, `snapStep 0.5`, `detailDistance 2`, `wallHeight 1.2`, `stepDuration 2`; valid settings also with fewer than 2 Zones.
    - Example tests in `layout.test.ts`: the seven Demo_Board footprints and presets; slots are multiples of 0.5 and never cross `x = 0` (4.7); `footprintAt` returns `null` in the 1-unit gap; `freeSlot` returns the first unused slot and `null` for an unknown Zone; `walkDuration(7) = 24`, `walkDuration(2) = 4`, `walkDuration(1) = 4`; the Visitor field-of-view numbers of design.md (outer slots at 16:9 and 4:3) computed in the test with a source comment for the 50° field of view of `view-root.tsx`.
    - Design: Route_Layout; M8, M9, M10.
    - _Requirements: 3.2, 3.3, 3.4, 3.5, 4.7, 11.1, 11.2, 11.3, 12.4_
    - Done when: `npm test`, `npm run typecheck`, and `npm run lint` exit 0.

  - [x] 5.2 Add the board generators in `model/arbitraries.ts`
    - Test support only (a later wave than tasks 2.2 and 4.2, which write the same file). `zonesArb` (2 to 12 Zones, ids `z0…`, `fc.uniqueArray` distinct `order`, `elevation 0`, `enclosed false`, label `{ en: "Zone i" }`, shuffled), `boardArb` (a `zonesArb` and 0 to 50 Image_Nodes in a random subset of the Zones so "no data" Zones appear; `position` finite in ±50, `rotation` in ±π, `scale` in 0.1..3, Mood_Values from a small base set plus noise in ±0.02 clamped to the attribute range, with a share of boards using free `fc.double` values; every output passes `validateScenario`), `settingsArb` (`shiftThreshold` and `runTolerance` from `fc.oneof(fc.double(0..1), fc.constantFrom(0, 0.02, 0.05, 0.15, 0.3))`, `minRunLength` 2 to 6), and `marksArb(zones)` (a subarray of the Zone ids plus 0 to 2 unknown ids). All outputs are plain objects.
    - Example test in `arbitraries.test.ts` (same file as task 2.2, later wave): 100 boards pass `validateScenario`; some boards have a Zone without an Image_Node; 100 `settingsArb` values pass `loadBoardSettings`.
    - Design: PBT properties → Generators.
    - _Requirements: 7.2, 9.3_
    - Done when: `npm test`, `npm run typecheck`, and `npm run lint` exit 0.

  - [x] 5.3 Write property test for depth is order
    - In `model/layout.test.ts` (a later wave than task 5.1), using `zonesArb`.
    - **Property 8: P-APP2-8 depth is order.** `routeFootprints` returns one `rect` footprint per Zone, equal width and depth (positive), centers along `z` strictly increasing with `order`, no two overlapping; `buildViewSettings(zones, active)` passes `loadViewSettings`, is `toStrictEqual` for every permutation of the list, lists `active` first, and has one Camera_Path `route` with `fromZones.height = 1.5`; `buildZoneWaypoints(scenario, footprints, 1.5)` returns `ok: true` with one Waypoint per Zone in ascending `order`, each `target` different from its `position`, `position.x` and `position.z` equal to the footprint center, and `position.y` equal to the Zone `elevation + 1.5`. Design clause: the Visitor_Preset position has `y = elevation₀ + 1.5`, `x = 0`, `z = z₀ − 7`, and its target is the second Waypoint position.
    - **Validates: Requirements 3.2, 3.3, 3.4, 3.5, 11.3, 12.4**
    - Done when: `npm test` exits 0.

  - [x] 5.4 Implement `model/shift-check.ts` with example tests
    - `seriesSettingsFor` (brightness then temperature, `zoneValue: "mean"`, `direction: "up"`; only brightness under `brightnessOnly`), `sameMoodRuns` (pairwise Run_Intersections of at least `minRunLength`; Brightness Long_Runs only under `brightnessOnly`), and `checkMood` with the six steps of design.md "Shift_Check": `checkSeriesList`, the Mood_Curve with `noData`, Same_Mood_Runs, the Judgement_Results with the `sameMood` Series_Result (empty `series`, `changes`, `shifts`, `unresolved`), `buildEffects`, and Mood_Flags sorted by Zone `order` then kind. A Rule_Failure is returned as is. Export `MoodCurve`, `MoodFlag`, `FlagReason`, `MoodReport`.
    - Example tests in `shift-check.test.ts`: `seriesSettingsFor` with the defaults (8.1); `brightnessOnly` gives one series and Same_Mood_Runs equal to the Brightness Long_Runs; a Board with no flag gives an empty effect list (9.6); a Rule_Failure from a broken Scenario is returned and nothing throws (7.9, 9.12); the Judgement_Results built by `checkMood` pass `judgementResultsSchema`; Example 1 and Example 2 of R-APP2-09.3 flag no Zone.
    - Design: Shift_Check; M4, M6, M7, M20.
    - _Requirements: 7.1, 7.2, 7.9, 8.1, 9.1, 9.2, 9.3, 9.4, 9.6, 9.7, 9.12, 10.4_
    - Safety: S-APP2-1.
    - Done when: `npm test`, `npm run typecheck`, and `npm run lint` exit 0.

  - [x] 5.5 Write property test for shift-check determinism
    - In `model/shift-check.test.ts` (a later wave than task 5.4), using `boardArb`, `settingsArb`, `marksArb`.
    - **Property 4: P-APP2-4 curve, flags, and effects are deterministic.** Calling `checkMood` twice, the second time on JSON-round-trip copies of plain objects, gives `toStrictEqual` reports (Mood_Curve, Mood_Flags, Mood_Effects, Same_Mood_Runs), and every argument equals a copy taken before the call.
    - **Validates: Requirements 7.8, 9.8, 14.4**
    - Done when: `npm test` exits 0.

  - [x] 5.6 Write property test for transforms and node order
    - In `model/shift-check.test.ts` (a later wave than task 5.5).
    - **Property 5: P-APP2-5 transforms and node order do not change the curve.** Changing `position` (any finite point, `zone` unchanged), `rotation`, or `scale` of any Image_Node with `updateNode` leaves the Mood_Curve, Mood_Flags, and Mood_Effects `toStrictEqual`; a random permutation of the `nodes` list changes no Zone_Value by more than `1e-9 × (1 + |v|)` and keeps the same Zone ids in `series` and `noData`; every Brightness Zone_Value lies in [−1e-9, 1 + 1e-9] and every Color temperature Zone_Value in [−1 − 1e-9, 1 + 1e-9].
    - **Validates: Requirements 5.5, 7.6, 7.7, 7.8**
    - Done when: `npm test` exits 0.

  - [x] 5.7 Write property test for threshold monotonicity
    - In `model/shift-check.test.ts` (a later wave than task 5.6).
    - **Property 6: P-APP2-6 thresholds are monotone.** With `s′` equal to `s` except a larger `shiftThreshold`, the `sudden-brightening` Zones of `s′` are a subset of those of `s`; with a larger `minRunLength` or a smaller `runTolerance`, the `same-mood-too-long` Zones of `s′` are a subset of those of `s`.
    - **Validates: Requirements 9.9, 9.10, 9.11**
    - Done when: `npm test` exits 0.

  - [x] 5.8 Write property test for marks and flag-effect pairing
    - In `model/shift-check.test.ts` (a later wave than task 5.7). The test holds a reference that computes from the Scenario alone each Zone mean (sum in list order divided by count), the Valued_Route_Zones in ascending `order`, the Step_Changes, the Long_Runs per attribute, and the Run_Intersections of at least Min_Run_Length Zones.
    - **Property 7: P-APP2-7 marks only remove warnings, and every effect has a flag.** The `sudden-brightening` Zones are exactly the later Zones of the Brightness Step_Changes greater than the Shift_Threshold whose Zone is not marked; the `same-mood-too-long` Zones are exactly the union of the reference Run_Intersections, each a consecutive part of the Valued_Route_Zones; the Mood_Curve `series` equals the reference means and `noData` the Zones without a Node holding the attribute; every Effect_Request targets a Zone with exactly one Mood_Flag of the matching kind and every Mood_Flag has exactly one Effect_Request; adding any Zone id to the marks adds no Mood_Flag and no Effect_Request and changes no `same-mood-too-long` flag and no Zone_Value. Fixed example tests in the same file: Example 1 and Example 2 of R-APP2-09.3; a Zone in Long_Runs of both attributes only through Run_Intersections shorter than Min_Run_Length gets no flag.
    - **Validates: Requirements 7.1, 7.2, 9.1, 9.2, 9.3, 9.4, 10.4, 10.6**
    - Done when: `npm test` exits 0.

  - [x] 5.9 Implement `model/walk.ts` with example tests
    - `linkedTimeline(scenario, effects)`: `timelineFromZones(scenario)` with step 0 `effects` set to `sortUniqueEffects(effects)` (M11), checked with `createTimeline`, returned as a `RuleOutcome`; `canWalk(scenario, footprints)`: at least 2 Zones and a footprint for every Zone.
    - Example tests in `walk.test.ts`: the Demo_Board gives 7 steps, step 0 holds the effects and later steps none, `checkLinkedTimeline` returns `[]` against `buildZoneWaypoints` (use `layout.ts`); `canWalk` is false for 1 Zone and for a Zone without a footprint (12.9); two calls give equal results.
    - Design: Linked_Timeline; M11.
    - _Requirements: 9.13, 12.2, 12.3, 12.9, 12.12_
    - Done when: `npm test`, `npm run typecheck`, and `npm run lint` exit 0.

  - [x] 5.10 Write property test for the walkthrough link
    - In `model/walk.test.ts` (a later wave than task 5.9), using `boardArb` and `checkMood` effects.
    - **Property 11: P-APP2-11 walkthrough link holds.** For any Board with at least 2 Zones and any effect list built by `checkMood` on it, `linkedTimeline(board, effects)` returns `ok: true`; the Timeline passes `createTimeline`; `checkLinkedTimeline(route, buildZoneWaypoints(board, footprints, 1.5), timeline)` returns `[]`; it has one step per Zone, step `i` has exactly one target, the Zone of rank `i`; step 0 `effects` equals `sortUniqueEffects(effects)` and every other step has none; two calls on copies give `toStrictEqual` results.
    - **Validates: Requirements 9.13, 12.2, 12.3, 12.12**
    - Done when: `npm test` exits 0.

  - [x] 5.11 Write the Demo_Board example tests
    - In `model/board-data.test.ts` (a later wave than tasks 4.4 and 6.3 where needed), on `BUNDLED`: the first Image_Node positions of each Demo_Board Zone equal `slotPosition` of slots 0 and 1 from `layout.ts` (3.3, 4.7); the title is `School festival haunted house plan` (13.1); at least 5 Zones with `{ en, ja }` labels, at least 8 Image_Nodes, one in every Zone, every Zone `label` and Face `text` has `en` and `ja` (2.3, 13.2); Brightness rises at a midway Zone and the Zone before the Exit has the lowest Brightness (13.3); every Zone mean is within ±0.01 of the target table for both attributes; with the default Board_Settings and no marks the Mood_Flags are exactly (`corridor`, `classroom`, `music-room`: `same-mood-too-long`; `rest-corner`, `exit`: `sudden-brightening`) and the Mood_Effects are exactly the five matching Effect_Requests (13.4, 9.5); the stored attributes of each Image_Node equal `analyzeMood(samplePixels(recipe))` within 1e-9 (13.5, 16.4); the Scenario_File text is at most 16,384 bytes (13.8, M14); the Theme passes `loadTheme` and both Effect_Kinds have a `fog` style (9.5); marking `rest-corner` removes its flag (10.2, 10.4).
    - Design: Demo_Board; Testing Strategy (example tests).
    - _Requirements: 2.3, 9.4, 9.5, 10.2, 10.4, 13.1, 13.2, 13.3, 13.4, 13.5, 13.8, 16.4_
    - Safety: S-APP2-5, S-APP2-7.
    - Done when: `npm test`, `npm run typecheck`, and `npm run lint` exit 0.

- [x] 6. Commands, image store, controls, and curve layout
  - [x] 6.1 Implement `model/commands.ts` with example tests
    - `checkImageFile` (format, then size 10,485,760, then limit 50), `newImageId`, `newZone`, `addImageCommand` (one `addNode` with the node of design.md; `rotation (0, π, 0)`; slot from `freeSlot`; only `brightness` under `brightnessOnly`; no Face text for an upload; `null` for an unknown Zone), `addZoneCommand`, `removeZoneCheck`, `removeImageCommand`, `classifyMove`. No builder creates an Edge, and only `addImageCommand` writes the two attributes.
    - Example tests in `commands.test.ts`: `checkImageFile` at 10,485,760 and 10,485,761 bytes, 49 and 50 images, each accepted format, `image/gif`, and a `.webp` name with an empty `type` (rejected as `format`) (4.3, 4.4, 4.5); `addZoneCommand` order and id (3.6); `removeZoneCheck` for a Zone with images, a Board with 2 Zones, an empty Zone, and an unknown Zone (3.7, 3.8); `removeImageCommand` (5.2); `classifyMove` for a move inside the own Zone, into another Zone, into the gap, and for a rotation (5.3, 5.4); `newImageId` and `newZone` pick the smallest unused `k` (M17); the uploaded node holds no file name (S-APP2-4).
    - Design: Edit_Commands; M5, M9, M17.
    - _Requirements: 2.4, 3.1, 3.6, 3.7, 3.8, 4.2, 4.3, 4.4, 4.5, 4.7, 5.2, 5.3, 5.4, 6.8_
    - Safety: S-APP2-4.
    - Done when: `npm test`, `npm run typecheck`, and `npm run lint` exit 0.

  - [x] 6.2 Write property test for adding an image
    - Add `boardOpsArb` (0 to 30 steps of `addImage`, `addZone`, `removeZone` through `removeZoneCheck`, `removeImage`, `move`, `undo`, `redo`, applied with `executeCommand`, `undo`, `redo` from the Demo_Board or a `boardArb` start) to `model/arbitraries.ts` (a later wave than task 5.2). Test in `model/commands.test.ts` (a later wave than task 6.1).
    - **Property 10: P-APP2-10 adding an image is one undoable step.** For any Board from `boardArb` with fewer than 50 Image_Nodes, any Zone of it, and any Mood_Values, `addImageCommand` returns one `addNode` command; `executeCommand` on `createHistory(board, 100)` accepts it; the new Node has type `image`, the given `zone`, `front.image` equal to the reference, `attributes` exactly `{ brightness, temperature }`, a `position` inside the footprint of that Zone (`footprintAt`), and a `position` equal to no other Image_Node of that Zone; and `undo` gives a `present` `toStrictEqual` to the Board before.
    - **Validates: Requirements 4.2, 4.7, 5.7, 6.8**
    - Done when: `npm test` exits 0.

  - [x] 6.3 Write property test for save and load
    - In `model/board-data.test.ts` (a later wave than task 4.4), using `boardOpsArb`.
    - **Property 9: P-APP2-9 save then load leaves the board unchanged.** For any Board produced by `boardOpsArb` (from the Demo_Board and from `boardArb` starts), `saveScenario` then `loadScenario` returns a Scenario `toStrictEqual` to the saved one; every Image_Node `zone` names a Zone of the Scenario; every Zone and Node `id` is unique in its list; the Scenario holds no Edge; the Zones keep at least 2 entries with distinct `order`; the saved text is the same for any Board_Settings and marks (the saver never receives them). The Demo_Board passes the same round trip as a fixed case.
    - **Validates: Requirements 2.2, 2.5, 2.6, 2.7, 3.1**
    - Done when: `npm test` exits 0.

  - [x] 6.4 Implement `model/image-store.ts` with example tests
    - `referencesIn(history)` (every `front.image` in `past`, `present`, `future`), and `ImageStore` with `put`, `url` (`null` for an unknown reference), `remove`, and `prune(history)` (removes and releases every entry not referenced). The release function is injected.
    - Example tests in `image-store.test.ts`: `prune` keeps an entry while any of `past`, `present`, `future` refers to it and releases it once none does, through add, undo, a new command that clears `future`, and the History limit (15.6); `url` returns `null` for unknown references (4.11); `remove` releases once.
    - Design: Image_Store; M15, M16.
    - _Requirements: 4.6, 4.11, 15.6_
    - Done when: `npm test`, `npm run typecheck`, and `npm run lint` exit 0.

  - [x] 6.5 Implement `model/controls.ts` with example tests
    - `controlsFor(state)` with the table of design.md "Controls" (including `rotateMode` and `scaleMode`) and `statusFor(state)` with the three status hints.
    - Example tests in `controls.test.ts`: the table row by row; `rotateMode`, `scaleMode`, and all editing controls disabled while the walk is `playing` or `paused` and while `busy` (5.1, 5.8, 12.8); `start` disabled for a Board with 1 Zone and for a Zone without a footprint; `pause`, `resume`, `stop` enabled only in their Walk_States (12.7); viewpoint buttons always enabled; `statusFor` gives the 12.8 hint in `playing` and `paused`, the two 12.9 hints for 1 Zone and for a missing footprint, and no hint otherwise.
    - Design: Controls.
    - _Requirements: 5.1, 5.8, 12.7, 12.8, 12.9_
    - Done when: `npm test`, `npm run typecheck`, and `npm run lint` exit 0.

  - [x] 6.6 Implement `model/curve-layout.ts` with example tests
    - `curveLayout(curve, width, height)`: x place per rank `x = pad + rank × (width − 2·pad) / max(1, n − 1)`, y per point with the M19 ranges (brightness 0 to 1; color temperature −0.5 to +0.5, values outside drawn at the edge), polyline points, empty places for `noData` Zones, Zone labels with the Entrance and Exit tags, and the pointer text of each point (`{zone}: brightness {value}`, `{zone}: warmth {signed value}`, 2 decimals, true value). Pure; no DOM.
    - Example tests in `curve-layout.test.ts`: points ordered by rank; `noData` places; the Entrance and Exit tags; a value outside ±0.5 is drawn at the edge while its pointer text holds the true value; a single Zone does not divide by zero (3.10, 7.3, 7.4).
    - Design: UI and Curve_Panel; M18, M19.
    - _Requirements: 3.10, 7.3, 7.4_
    - Done when: `npm test`, `npm run typecheck`, and `npm run lint` exit 0.

- [x] 7. Checkpoint - Ensure all tests pass
  - Run `npm run typecheck`, `npm run lint`, `npm run check:sections`, `npm run check:schema`, `npm test`, `npm run build`, `npm run check:build`. All exit 0. Ask the user if questions arise.

- [x] 8. Browser image reading and samples
  - [x] 8.1 Implement `browser/images.ts` and `browser/samples.ts`
    - `browser/images.ts`: `readImageFile(file)`: `createImageBitmap`, `analysisSize`, one `drawImage` into a canvas of that size with `imageSmoothingEnabled = true` and `imageSmoothingQuality = "high"`, `getImageData` in sRGB, a display copy that fits 512 × 384 (never enlarged) as a PNG `blob:` URL, `bitmap.close()`, no reference to the `File` kept, no metadata read, no network call; a decode failure returns `{ ok: false, reason: "decode" }`. Imports only `../model/pixels.ts`.
    - `browser/samples.ts`: `renderSamples(recipes)` turns each `samplePixels` result into a PNG `blob:` URL with `putImageData` and `toBlob("image/png")`, returning `Map<string, string>` keyed `sample:<id>`. Imports only `../model/sample-images.ts`.
    - These files use DOM APIs and are not unit-tested (browser only); they are checked by the human gate. Not imported by any entry page until task 10.3, so the public URL is unchanged.
    - Design: Browser image reading; Sample images; M3, M13, M15.
    - _Requirements: 4.2, 4.8, 4.9, 13.6, 16.1, 16.2, 16.3_
    - Safety: S-APP2-2, S-APP2-3, S-APP2-4.
    - Done when: `npm run typecheck`, `npm run lint`, `npm run build`, and `npm run check:build` exit 0.

- [x] 9. Controller
  - [x] 9.1 Extend `apps/moodwalk/text.ts` with the UI texts
    - Add the `LocalizedText` constants of design.md "UI texts" (walk controls, viewpoints, image controls, gizmo, status hints, pointer text builders, zone controls, history, setting labels, chart titles, flag labels and reasons, all messages and field messages), each `{ en, ja }`. Keep `title`, `backLink`, and `body` (the placeholder page still uses `body`; it is removed in task 10.3). No claim, comparison, or technical term.
    - Example test in `text.test.ts`: every exported `LocalizedText` has a non-empty `en` and a non-empty `ja` (1.5); no text contains a competitor claim or an OWASP item (S-APP2-7, S-APP2-8).
    - Design: UI texts; D-O3.
    - _Requirements: 1.5, 8.5, 9.7_
    - Safety: S-APP2-7, S-APP2-8.
    - Done when: `npm test`, `npm run typecheck`, and `npm run lint` exit 0.

  - [x] 9.2 Implement `controller.ts`: state, start, and zone operations
    - `ViewPort`, `ImagePort`, `FileLike`, `UiSink`, `BoardViewState`, and `BoardController` as in design.md: the state fields (`history`, `settings`, `marks`, `activePreset`, `walk`, `marker`, `selection`, `targetZone`, `busy`, `pending`, `report`); `start()` (recompute, `setEffects`, render); `recompute()` (`checkMood`, `setEffects` or `setEffects([])` plus the Rule_Failure message); `act` and the `onEdit` handler with every body inside `try`, restoring `history`, `settings`, and `marks` and showing the "action failed" message on an exception; add and remove zone through `execute` with `pending`; removing a Zone drops its mark; the Restart in `queueMicrotask` (`restart`, then `setEffects`, then `setGizmoMode`, then `walk = "idle"` and `marker = null`, then render) when Zone ids or `order` changed, with the active preset first. Imports only types from `core/view/start-view.tsx`. Every other `act` case (gestures, undo and redo, remove image, gizmo buttons, viewpoints, settings, marks, adding files, walk controls) returns without change here; tasks 9.3 and 9.4 fill them in.
    - Design: Controller; Controls; M17, M18, M21.
    - _Requirements: 1.1, 2.4, 3.6, 3.7, 3.8, 3.9, 5.1, 7.9, 9.5, 9.12, 10.5, 11.5, 15.1, 15.2_
    - Done when: `npm run typecheck` and `npm run lint` exit 0.

  - [x] 9.3 Extend `controller.ts`: gestures, undo and redo, settings, marks, and viewpoints
    - In the same file as task 9.2 (so it runs in a later wave): the Gesture `history` report path with `classifyMove` (`zone` → nested `execute`; `outside` → `setHistory(prev)` and the message) with the `pending` save-and-restore `finally`; the controller sets its own `history` after each `setHistory` and then runs `prune` and `recompute`, so the nested `execute` causes exactly one recompute per History change; undo and redo with `pending`; remove image; Rotate and Scale buttons (`setGizmoMode`); viewpoint buttons (`stopWalk` first when the walk is `finished`, then `setPreset`); setting fields with `parseSettingField`; mark and unmark; `prune` after every History change; the restore on exception of task 9.2 also covers these cases. Adding files and the walk controls are left to task 9.4.
    - Design: Controller; Controls; M17, M18, M21.
    - _Requirements: 2.7, 5.1, 5.2, 5.3, 5.4, 5.6, 7.5, 8.4, 8.5, 10.2, 10.3, 11.4, 15.1, 15.2, 15.6_
    - Done when: `npm run typecheck` and `npm run lint` exit 0.

  - [x] 9.4 Extend `controller.ts`: adding images and the walkthrough
    - In the same file as tasks 9.2 and 9.3 (so it runs in a later wave): `addFiles` (busy, `setEditMode("view")`, per file in browser order: `checkImageFile` with the current `present` count, `await images.read`, `analyzeMood`, release the display URL on failure, reference `upload:<counter++>`, `store.put`, `pending = "execute"`, `execute(addImageCommand(present at that moment, …))`, remove the store entry on an `errors` report; `finally`: `busy = false`, `setEditMode("edit")`); `dropText()` message; the walk controls: Start (`canWalk`, `setEditMode("view")`, `linkedTimeline`, `startWalk("route", walkDuration(n), timeline)`), Pause, Resume, Stop (`stopWalk`, `setEditMode("edit")`, `marker = null`); `onWalk` `finished` → `stopTimeline()`, `setEditMode("edit")`, marker stays on the Exit (M12); `onTimeline` position → `marker` from the step target; the `walk` error context shows each Field_Path and message and leaves the Board unchanged; the other Edit_Callback contexts of design.md "Callbacks"; the 12.8 and 12.9 status hints through `statusFor`; setting fields, marks, and editing controls stay disabled while the walk is `playing` or `paused`; a viewpoint during a walk only changes the Active_Preset.
    - Design: Controller (Adding images; Callbacks); M11, M12.
    - _Requirements: 4.2, 4.4, 4.5, 4.6, 4.10, 5.8, 9.13, 12.1, 12.2, 12.5, 12.6, 12.7, 12.8, 12.9, 12.10, 12.11, 15.1, 15.2, 15.5_
    - Safety: S-APP2-3.
    - Done when: `npm run typecheck` and `npm run lint` exit 0.

  - [x] 9.5 Write example tests for the controller: start, zones, gestures, settings, marks
    - In `controller.test.ts`, with a recording stub `ViewPort` (whose `execute` mimics `ViewStore.execute`: applies `executeCommand` and calls `controller.onEdit({ kind: "history" })` synchronously before returning), a stub `ImagePort`, and a stub `UiSink`. These cases use only the behaviour of tasks 9.2 and 9.3, so the task needs no walk behaviour of task 9.4: `start` calls `setEffects` with the Demo_Board effects (1.1, 9.5); add zone → `execute(addZone)` then after the microtask `restart(history, settings)` with the active preset first, then `setEffects`, then `setGizmoMode` with the chosen mode (3.9, 11.5, 5.1); undo of an add zone restarts too; remove zone drops its mark (10.5); a Gesture move into another Zone sends one `updateNode` with `zone`, a move into the gap calls `setHistory(prev)` with the message (5.3, 5.4); undo and redo recompute and prune (5.6); **re-entrancy**: a Gesture report of a move into another Zone records exactly one nested `execute(updateNode zone)`, the controller History equals the stub History at the end, `pending` is back to `null`, and there is one recompute per History change; a stub `setHistory` that sends no report still leaves the controller History equal to the History passed (move into a gap); remove image (5.2); the Scale and Rotate buttons call `setGizmoMode` (5.1); a viewpoint button calls `setPreset` (11.4); invalid setting keeps the settings and sets the field notice (8.5); a valid setting recomputes (8.4); mark and unmark recompute and change the effects (10.2, 10.3); a Rule_Failure gives `setEffects([])` and the message (7.9, 9.12); a throwing stub leaves the History, settings, and marks unchanged and shows the failure message (15.1); each message replaces the previous one (15.2).
    - Design: Testing Strategy (`controller.test.ts`); Controller.
    - _Requirements: 1.1, 3.9, 5.1, 5.2, 5.3, 5.4, 5.6, 7.9, 8.4, 8.5, 9.5, 9.12, 10.2, 10.3, 10.5, 11.4, 11.5, 15.1, 15.2_
    - Done when: `npm test`, `npm run typecheck`, and `npm run lint` exit 0.

  - [x] 9.6 Write example tests for the controller: images, walkthrough, errors
    - In `controller.test.ts` (the same file as task 9.5, so it runs in a later wave; it also needs task 9.4): `addFiles` with three files where the second fails gives two `addNode` calls in order and one message, keeps going after the failure (4.4, 15.5); `addFiles` calls `setEditMode("view")` before the first `images.read` and `setEditMode("edit")` after the last file, also when a stub read throws (5.8, 15.5); each `addImageCommand` is built from the `present` at execution time; a failing `execute` removes the store entry (4.6); a 51st image shows the limit message (4.5); an `Analysis_Failure` releases the display URL and shows the message (4.4); a dropped link gives the message and no call (4.10); Start → `setEditMode("view")`, `startWalk("route", 24, timeline)` on the Demo_Board (12.1, 12.2); Start is a no-op with 1 Zone and the hint stays (12.9); `finished` → `stopTimeline`, `setEditMode("edit")`, marker on the Exit (12.6); after a finished walk (marker on the Exit) an add zone and its restart leave `walk = "idle"` and `marker = null` in the last `render` state (3.9, 12.6); a viewpoint button after `finished` calls `stopWalk` before `setPreset` (11.4, 12.11); Timeline positions move the marker (12.5); Pause, Resume, Stop call the handle functions and Stop clears the marker (12.7); editing controls are disabled during the walk (12.8); a `walk` error shows each Field_Path and leaves the Board unchanged (12.10); the Mood_Effects do not change while the walk is `playing` (9.13).
    - Design: Testing Strategy (`controller.test.ts`); Controller.
    - _Requirements: 3.9, 4.4, 4.5, 4.6, 4.10, 5.8, 9.13, 11.4, 12.1, 12.2, 12.5, 12.6, 12.7, 12.8, 12.9, 12.10, 12.11, 15.5_
    - Done when: `npm test`, `npm run typecheck`, and `npm run lint` exit 0.

- [x] 10. DOM panel and page wiring
  - [x] 10.1 Implement `ui.ts` controls and the page shell
    - `ui.ts`: a `UiSink` that draws the Route_Controls with `document.createElement` and `textContent` only: "Start walkthrough" as the first and largest button (13.7), Pause, Resume, Stop, the status hint, the viewpoint buttons, the file picker (`<input type="file" multiple accept="image/png,image/jpeg,image/webp">`), the "Add images to" Zone list with Entrance and Exit tags, add and remove zone, remove image, Rotate and Scale (the pressed one marked), Undo and Redo, the three setting fields with their field messages, the "Mark as intended" and "Remove mark" buttons, and the single message line. The `render` of the Curve_Panel is a call to a stub that task 10.2 fills in. No `innerHTML`. It holds no judgement logic.
    - `apps/moodwalk/index.html`: `<title>Moodwalk</title>`, keeping the entry script reference to `main.ts`. All new elements (`#header`, `#view` with CSS height from the start and `aspect-ratio: 16 / 9` (lessons.md 2026-11-23), `#panel`, `#curve`, `#notice`) go inside `#app`, and their styles are scoped under `#app`. Nothing is added outside `#app`.
    - Not imported by any entry page until task 10.3, so the public URL is unchanged.
    - Design: UI and Curve_Panel; Layout; UI texts.
    - _Requirements: 1.5, 4.1, 5.1, 7.5, 8.3, 9.7, 10.1, 10.3, 11.4, 12.1, 12.6, 12.7, 12.9, 13.7_
    - Safety: S-APP2-3, S-APP2-4.
    - Done when: `npm run typecheck`, `npm run lint`, `npm run build`, and `npm run check:build` exit 0, and the public page is unchanged: the built `dist/moodwalk/index.html` still loads the placeholder `main.ts` and the placeholder page shows the same title, text, and back link as before (the new markup is inside `#app` and is not imported or drawn by any entry page).

  - [x] 10.2 Implement the SVG Curve_Panel in `ui.ts`
    - In the same file as task 10.1 (so it runs in a later wave): the Curve_Panel as SVG made with `createElementNS` from `curveLayout`, inside `#curve` in `#app`: circles with a `<title>` pointer text, polylines, open circles for `noData`, a flag icon and color under each flagged Zone, the walk marker line, one line per Mood_Flag with its reason, and the no-flag message. SVG text nodes and `textContent` only; no `innerHTML`.
    - Design: UI and Curve_Panel; M18, M19.
    - _Requirements: 3.10, 7.3, 7.4, 9.6, 9.7, 12.5, 12.6_
    - Safety: S-APP2-3, S-APP2-4.
    - Done when: `npm run typecheck`, `npm run lint`, `npm run build`, and `npm run check:build` exit 0, and the public page is still unchanged (as in task 10.1).

  - [x] 10.3 Implement the startup in `main.ts` and remove the placeholder
    - Replace `main.ts`: `loadBoardData(BUNDLED)`; on failure show "The board data is invalid." with each file, path, and message, plus the back link, and start nothing (1.4); `createHistory(scenario, 100)`; `renderSamples(SAMPLE_RECIPES)` into an `ImageStore` (release `URL.revokeObjectURL`; a failure shows the failure message and the Board still starts); `getContext("webgl2")` probe inside `try` (M21): without it call `startCoreView` as Ghost Mansion does, show the back link and "3D display is not available, so the board cannot be shown." and wire no control; otherwise build the `ViewPort` (`restart` = `handle.stop()` then `startCoreView(...)`), the `ImagePort` over `readImageFile`, the controller, and the UI; call `startCoreView` with `host = #view`, the History, `buildViewSettings(zones, "overview")`, the Theme, `resolveImage: (ref) => store.url(ref)`, and the controller callbacks; call `controller.start()`. The back link `href` is `import.meta.env.BASE_URL` and is always shown (1.6). Nothing is written to `localStorage`, IndexedDB, or cookies (1.7).
    - Remove the `body` constant from `text.ts` (and its use and test) and the `renderSimplePage` import from this page. Do not change `core/view/simple-page.ts`.
    - **Do not push this change to `main`** before the human check of task 10.4: this task replaces the public placeholder page.
    - Design: UI (`main.ts`); M13, M21; Error Handling.
    - _Requirements: 1.1, 1.3, 1.4, 1.6, 1.7, 4.9, 13.6, 13.7, 14.1, 14.3_
    - Safety: S-APP2-3, S-APP2-4, S-APP2-6.
    - Done when: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, and `npm run check:build` exit 0.

  - [x] 10.4 Add drag and drop to `main.ts` and measure the bundle
    - In the same file as task 10.3 (so it runs in a later wave): page-wide `dragover` and `drop` handlers on `document` with `preventDefault` (files go to `addFiles`, a drop with no file calls `dropText`).
    - Run `npm run build` and `npm run check:build`. If `check:build` reports a foreign URL, stop and ask the human before changing the allow list. Check the build output: Moodwalk's own JavaScript (chunks not shared with Ghost Mansion or the core demo) is at most 60 KB before gzip (M14) and the Scenario_File is at most 16 KB; report the numbers in the checkpoint. The Top_Page link to `/moodwalk/` keeps working.
    - Design: UI (`main.ts`); M14; Error Handling.
    - _Requirements: 1.2, 4.1, 4.10, 13.6, 13.8_
    - Safety: S-APP2-3, S-APP2-4.
    - Done when: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, and `npm run check:build` exit 0, and the human checks `npm run build && npx vite preview` (the Demo_Board is shown and one walkthrough plays) **before the first push**. Nothing from tasks 10.3 and 10.4 is pushed to `main` until that check passes.

- [x] 11. Decision records
  - [x] 11.1 Record fallbacks and lessons
    - If task 4.3 used a different JSON import form, if task 1.1 used the two-ban lint form, or if any other fallback was taken, add one line to `docs/decision-log.md` per fallback and one line to `.kiro/steering/lessons.md` per lesson (`date | type | what happened | fix`). If none was taken, add no line and say so in the checkpoint report. The decision-log lines required by the design are already added in tasks 1.1 (lint scope, D-O2) and 1.2 (placeholder replaced). Confirm `FALLBACK.brightnessOnly` is `false` in `fallback.ts` (M20).
    - Design: Fallbacks; Changes outside apps/moodwalk/.
    - _Requirements: 14.6_
    - Done when: `npm run check:sections` exits 0.

- [x] 12. Checkpoint - Ensure all tests pass
  - Run `npm run typecheck`, `npm run lint`, `npm run check:sections`, `npm run check:schema`, `npm test`, `npm run build`, `npm run check:build`. All exit 0. Ask the user if questions arise.

- [x] 13. Verification gate (human approves; the agent must not mark this done)
  - Scope: this is the second App spec and Unit 3 (submission state ③, the most important). The gate includes the deploy check on the public URL. No Vibe polish is planned before this gate (00-scope.md: all Must items first).
  - **[Agent]** Run `npm test`, `npm run typecheck`, `npm run lint`, `npm run check:sections`, `npm run check:schema`, `npm run build`, `npm run check:build`; report each result and the test counts (test files, tests passed, how many are property tests, P-APP2-1 to P-APP2-12).
  - **[Agent]** Confirm the name test (R-FND-10.15) shows no Moodwalk name under `core/` and that `git status` shows no change under `core/` made by this spec (14.3). Confirm `docs/decision-log.md` holds the lines of tasks 1.1 and 1.2. Report any missing line.
  - **[Agent]** Confirm the latest build is deployed to the public URL: the GitHub Actions deploy run for the latest push to `main` succeeded and `/moodwalk/` shows the Moodwalk board, not the placeholder. Report the run and the commit (unit-approval 3.2). If the push is not done, say so and stop before the Human steps.
  - **[Agent: reviewer]** Check requirement coverage (R-APP2-01 to 16 and P-APP2-1 to 12 each have a task and a test or a gate item), the core/app boundary (no import of `core/view/demo/`, `core/view/scene/`, or test files; no change under `core/`; the import limits of `apps/moodwalk/browser/` (only `../model/pixels.ts`, `../model/sample-images.ts`, and types) and of `controller.ts` (only `import type` from `core/view/start-view.tsx`), which lint does not enforce, read file by file; no Moodwalk name in `core/`), no AI_Adapter, LLM client, `fetch`, `XMLHttpRequest`, `Date`, or `Math.random` in `apps/moodwalk/` (6.9, 14.4), no DOM global in `apps/moodwalk/model/` (6.1), no `innerHTML`, no browser storage (1.7, S-APP2-4), no key, token, or personal data (14.7), no image generation and no AI-generated image (S-APP2-1, S-APP2-2), every Sample_Image a code recipe and every Demo_Board text fictional (S-APP2-5), no competitor or expected-value claim in the UI (S-APP2-7), the fallback switch off, no feature beyond design.md (intent nodes, source records, export, storage), and test placement. Report READY or NOT-READY with findings.
  - **[Human]** Public-URL checklist (Moodwalk, desktop Chrome or Edge, after the push to `main` has deployed; design.md "Manual verification checklist"):
    1. The Top_Page link opens `/SpatialCore/moodwalk/`. The Demo_Board appears in the Overview with seven labelled Zones, ten images facing the camera, the Curve_Panel, and fog on `corridor`, `classroom`, `music-room` and `rest-corner`, `exit`. "Start walkthrough" is visible without scrolling (1.1, 13.4, 13.7).
    2. One click on "Start walkthrough": the camera walks from the Entrance to the Exit at eye height, the fog stays visible, the Curve_Panel marker moves Zone by Zone, and the walk ends at the Exit. Record the time from opening the URL to the end of the walk in `docs/decision-log.md`; it must be at most 60 seconds (12.1 to 12.6, intent.md 10.6).
    3. Pause, Resume, and Stop work; Stop returns the camera to the Active_Preset; the editing controls are disabled during the walk (12.7, 12.8, 12.11).
    4. "Visitor view" shows the Entrance at eye height with its image; "Overview" shows the whole route. Resize the window narrow and wide: `#view` keeps an aspect ratio of at least 1.26 and the Entrance image stays fully in the Visitor view (11.2 to 11.4).
    5. "Mark as intended" on `rest-corner` removes its fog and flag; "Remove mark" brings them back (10.1 to 10.4).
    6. Changing the three settings changes the flags at once; an invalid value shows its field message and keeps the flags (8.3 to 8.5).
    7. Add a PNG, a JPEG, and a WebP with the file picker and by dropping them: each appears in the chosen Zone facing the route and the curve point moves; a GIF, a file over 10 MB, and a dropped link each show their message (4.1 to 4.5, 4.10).
    8. Drag an image into the next Zone: its Zone changes and the curve updates; two undo steps restore it. Drag one into a gap: it goes back with the message. Select an image, press "Rotate" and rotate it with the gizmo, then "Scale" and scale it: the curve and the flags do not change and each gesture is one undo step; "Rotate" and "Scale" are disabled during a walkthrough; undo and redo work (5.1 to 5.6).
    9. Add a Zone (it appears as the new Exit), remove an empty Zone, and try to remove a Zone with images (message) (3.6 to 3.9).
    10. DevTools Network panel, cache disabled, full reload and a walkthrough: every request goes to `https://seimu1207.github.io`; adding an image makes no request (1.2, 4.9, S-APP2-3).
    11. Frame budget on the Demo_Board (7 Zones, no Zone added or removed) with 50 images (add 40 images until the limit message): orbit and drag for 10 seconds with "Frame rendering stats" on and confirm 60 fps or more; with the Performance panel, move one image and confirm the task after the edit (Mood_Curve, Shift_Check, Mood_Effects) takes at most 100 ms; with cache disabled the Demo_Board appears within 5 seconds. Record the values, the machine, and the browser version in `docs/decision-log.md` (13.8, 15.3, 15.4, R-VIEW-16). **If the median frame time is above 16.7 ms, ask the human which step of design.md "Frame budget fallback" to take; take no step without an answer, plan no change under `core/` in this spec (steps 1 and 2 need a separate approval and a Ghost Mansion re-check), and measure again after each step taken. Step 3 (drop the `same-mood-fog` style) and step 4 (lower the 50-image limit) are App-side and also need the human's answer.**
    12. Reload: the Demo_Board is shown again. The back link returns to the Top_Page (1.6, 1.7).
  - **[Human]** Then approve the spec's result and add one line to `docs/decision-log.md` (date / Unit / what was checked / result). This is the gate of Unit 3 (`app-moodwalk`), submission state ③.
  - **[Human]** Any Vibe polish (look and feel of the 3D scene or panel) happens only after this approval, only if the human asks, and is time-boxed to half a day (product.md fallback: freeze the look and move on). Failing sensors still block every polish change.
  - _Requirements: 1.1, 1.2, 1.6, 1.7, 3.6, 3.7, 3.8, 3.9, 4.1, 4.2, 4.3, 4.4, 4.5, 4.9, 4.10, 5.1, 5.2, 5.3, 5.4, 5.6, 8.3, 8.4, 8.5, 10.1, 10.2, 10.3, 10.4, 11.2, 11.3, 11.4, 12.1, 12.5, 12.6, 12.7, 12.8, 12.11, 13.4, 13.7, 13.8, 14.3, 14.7, 15.3, 15.4_

- [x] 14. Vibe: usability polish of the Moodwalk page (after the gate, time-boxed to half a day)

  - [x] 14.1 Make the page easy to use (layout and styling only)
    - Context: the verification gate (task 13) was approved by the human on 2026-11-27, and the human asked for a more usable UI. This is Vibe work (intent.md 10.1, 00-scope.md: time-box, sensors still must pass). The human previews with `npm run build` and `npx vite preview` at `/SpatialCore/moodwalk/` and decides what to push.
    - Scope, presentation only: `apps/moodwalk/index.html` (CSS scoped under `#app`), DOM structure, class names, and ARIA in `apps/moodwalk/ui.ts`, and UI wording in `apps/moodwalk/text.ts` only if a label is unclear (keep `{ en, ja }` with a non-empty `en`, and keep `text.test.ts` and the `controls.test.ts` hint equality green).
    - Goals:
      - Group the right-hand panel into labelled sections with clear headings, spacing, and consistent buttons: Walkthrough, View, Images, Zones, Edit tools, Settings, Marks.
      - Make "Start walkthrough" the clearly primary control.
      - Show the notice and status message near the controls and visibly, not hidden below the fold.
      - Make the Curve_Panel visible without long scrolling (for example under or beside the 3D view) at common desktop sizes.
      - Use readable font sizes and contrast on a dark theme that matches the 3D scene.
      - Give buttons visible focus, hover, pressed (`aria-pressed`), and disabled states.
      - Keep the 3D view aspect ratio at least 1.26 (R-APP2-11, design.md View_Settings) and `#view` filling its area.
      - Give every input a label with `for` and `id`.
      - Add short helper text for the three settings.
      - Add a small legend for the flag colours in the Curve_Panel.
    - Must not change: judgement, `model/`, `controller.ts` behaviour, `main.ts` wiring, `core/`, any requirement behaviour or the set of operations, the meaning and enabled/disabled rules of `ControlId`. Text is drawn with `textContent` only (no `innerHTML`). All new elements stay inside `#app`. No new dependency, no external font, CSS, or URL (`check:build` allow list), no AI, no storage.
    - Time-box: half a day. If the 3D view styling takes longer, freeze the look and stop (00-scope.md).
    - Done when: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, and `npm run check:build` exit 0. The existing tests need no semantic change (only selectors or class names if a test reads them). Report which files changed. The agent does not push; the human previews and approves, then one line is added to `docs/decision-log.md`.
    - _Requirements: 11.2, 11.3, 12.1, 13.7_

## Notes

- Files touched by more than one task, kept in different waves: `model/arbitraries.ts` (tasks 2.2, 4.2, 5.2, 6.2), `model/arbitraries.test.ts` (2.2, 5.2), `model/mood.test.ts` (2.1, 2.3, 2.4, 2.5), `model/shift-check.test.ts` (5.4, 5.5, 5.6, 5.7, 5.8), `model/layout.test.ts` (5.1, 5.3), `model/walk.test.ts` (5.9, 5.10), `model/commands.test.ts` (6.1, 6.2), `model/board-data.test.ts` (4.4, 6.3, 5.11), `controller.ts` (9.2, 9.3, 9.4), `controller.test.ts` (9.5, 9.6), `ui.ts` (10.1, 10.2), `main.ts` (10.3, 10.4), `text.ts` (9.1, 10.3), `apps/moodwalk/scenarios/school-festival-haunted-house.json` (1.2, 2.6), `docs/decision-log.md` (1.1, 1.2, 11.1, 13).
- The public URL keeps the placeholder Moodwalk page until task 10.3. The model, the browser part, the controller, and the UI are not imported by an entry page before that. The Demo_Board file replaces the placeholder Scenario_File in task 1.2 without a page change, because the placeholder page does not import it.
- Task 5.11 sits after task 6.3 in a later wave only because both write `board-data.test.ts`; it does not depend on it.
- Property to task map: P-APP2-1 → 2.3, P-APP2-2 → 2.4, P-APP2-3 → 2.5, P-APP2-4 → 5.5, P-APP2-5 → 5.6, P-APP2-6 → 5.7, P-APP2-7 → 5.8, P-APP2-8 → 5.3, P-APP2-9 → 6.3, P-APP2-10 → 6.2, P-APP2-11 → 5.10, P-APP2-12 → 4.2.
- Safety map: S-APP2-1 → 2.1, 5.4, gate reviewer; S-APP2-2 → 2.6, 8.1, gate reviewer; S-APP2-3 → 8.1, 9.4, 10.1, 10.2, 10.3, 10.4, gate item 10; S-APP2-4 → 6.1, 8.1, 10.1, 10.2, 10.3, 10.4; S-APP2-5 → 1.2, 2.6, 5.11; S-APP2-6 → 10.3, gate item 10; S-APP2-7 → 5.11, 9.1; S-APP2-8 → 9.1.
- Out of scope, so no task: intent nodes, source records, JSON export, IndexedDB storage, AI tension estimate, share links, glow and other effects, JA/EN switch UI, `new-app-template`, and any change under `core/` (requirements.md "Out of scope"; design.md "Core changes: None").
- Waves are a guide for parallel work; the checkpoints are kept in task-number order (a checkpoint runs after the tasks it follows).
- No `tasks.meta.json` is created here; Kiro writes it when tasks are executed.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2", "2.1"] },
    { "id": 2, "tasks": ["2.2"] },
    { "id": 3, "tasks": ["2.3", "2.6"] },
    { "id": 4, "tasks": ["2.4"] },
    { "id": 5, "tasks": ["2.5"] },
    { "id": 6, "tasks": ["3"] },
    { "id": 7, "tasks": ["4.1", "4.3", "5.1"] },
    { "id": 8, "tasks": ["4.2", "4.4", "5.4", "5.9", "6.1", "6.4", "6.5"] },
    { "id": 9, "tasks": ["5.2", "6.6"] },
    { "id": 10, "tasks": ["5.3", "5.5", "5.10", "6.2"] },
    { "id": 11, "tasks": ["5.6", "6.3"] },
    { "id": 12, "tasks": ["5.7", "5.11"] },
    { "id": 13, "tasks": ["5.8"] },
    { "id": 14, "tasks": ["7"] },
    { "id": 15, "tasks": ["8.1", "9.1"] },
    { "id": 16, "tasks": ["9.2", "10.1"] },
    { "id": 17, "tasks": ["9.3", "10.2"] },
    { "id": 18, "tasks": ["9.4", "9.5"] },
    { "id": 19, "tasks": ["9.6"] },
    { "id": 20, "tasks": ["10.3"] },
    { "id": 21, "tasks": ["10.4"] },
    { "id": 22, "tasks": ["11.1"] },
    { "id": 23, "tasks": ["12"] },
    { "id": 24, "tasks": ["13"] },
    { "id": 25, "tasks": ["14.1"] },
    { "id": 26, "tasks": ["15.1"] },
    { "id": 27, "tasks": ["15.2"] },
    { "id": 28, "tasks": ["16"] },
    { "id": 29, "tasks": ["17.1"] },
    { "id": 30, "tasks": ["17.2", "17.3", "17.6"] },
    { "id": 31, "tasks": ["17.4", "17.5"] },
    { "id": 32, "tasks": ["17.7"] },
    { "id": 33, "tasks": ["17.8"] },
    { "id": 34, "tasks": ["17.11"] },
    { "id": 35, "tasks": ["17.9"] },
    { "id": 36, "tasks": ["17.10"] },
    { "id": 37, "tasks": ["18"] },
    { "id": 38, "tasks": ["19.1", "19.2"] },
    { "id": 39, "tasks": ["19.3", "19.4"] },
    { "id": 40, "tasks": ["19.5"] },
    { "id": 41, "tasks": ["19.6"] },
    { "id": 42, "tasks": ["19.7"] },
    { "id": 43, "tasks": ["20"] },
    { "id": 44, "tasks": ["21.1"] },
    { "id": 45, "tasks": ["21.2", "21.3"] },
    { "id": 46, "tasks": ["21.5"] },
    { "id": 47, "tasks": ["21.4"] },
    { "id": 48, "tasks": ["21.6"] },
    { "id": 49, "tasks": ["21.10"] },
    { "id": 50, "tasks": ["21.7", "21.8"] },
    { "id": 51, "tasks": ["21.9"] },
    { "id": 52, "tasks": ["22"] },
    { "id": 53, "tasks": ["23.1"] },
    { "id": 54, "tasks": ["24"] },
    { "id": 55, "tasks": ["25.1"] },
    { "id": 56, "tasks": ["26"] }
  ]
}
```

## Amendment 2026-11-27 (free space) tasks

### Order of execution across the three specs

Branch: `feature/moodwalk-free-space`. The three amendments of 2026-11-27 are built together, step by step. Task numbers: `core-graph` 13 to 17, `core-view` 17 to 28, `app-moodwalk` 15 to 26 (this file). A task never starts before the tasks named in its "Needs:" line are done. Dates are targets from the work plan (tripwire: night of 2026-12-01; final cut: 2026-12-02 noon; submission: 2026-12-04 daytime).

| Order | Step and target date | `core-graph` | `core-view` | `app-moodwalk` | Public URL (main) |
|---|---|---|---|---|---|
| 1 | **Step 0** golden files and real-data checks (11-27) | 13, then 14 | 17 (17.1 after core-graph 13.1), then 18 | 15 (15.2 after core-view 17.1), then 16 | unchanged: tests and golden files only |
| 2 | **Step 1** solid nodes (11-27 evening to 11-28) | none | 19 (19.1 to 19.5), then 20 | 17.1 to 17.9 and 17.11 (17.11 before 17.9) in parallel with core-view 19 (they need no core change); **17.10 after core-view 19.1 to 19.5 and 20**; then 18 | unchanged until merge; flag `solids` stays `false` until 17.10 |
| 3 | **Step 2** elevation field and stepped walkthrough (11-29). After checkpoint 20 the Step 3 sub-branch is created, and the four tasks with no dependency are done on it the same day (pulled forward) | after checkpoint 20, on the sub-branch: **15.1 and 15.2** | 21, then 22; after app 20, on the sub-branch: **23.1 and 23.3** | 19.1 to 19.3 in parallel; **19.4 to 19.7 after core-view 21.2 and 22**; then 20 | unchanged until merge; flag `elevationField` stays `false` until 19.7 |
| 4 | **Step 3** Zone selection, move, height handle (11-30 to 12-01), on `feature/moodwalk-free-space-step3` | 15.3 to 15.10, then 16 (15.1 and 15.2 are done on 11-29) | **23.2, 23.6, 23.7 after core-graph 15.1 and 15.2**; 23.13 → 23.4 → 23.5 and 23.8 → 23.9 → 23.10 → 23.14, 23.11, 23.12; then 24 | **21.1 after core-graph 15.1 and core-view 23.2 and 23.6**; 21.6 after core-view 23.4 and 23.8; 21.10 after 21.6; **21.9 after core-graph 16 and core-view 24**; then 22 | unchanged until merge; flag `zoneEditing` stays `false` until 21.9 |
| 4b | **Mid-check** (evening of 2026-11-30, before the tripwire) | 15.1 and 15.2 done | 23.1 to 23.8 and 23.13 done | 21.1 to 21.5 done | see item 59 of the global order |
| 5 | **Tripwire** (night of 2026-12-01) | 16 green or drop 15 and 16 | 24 green or drop 23 to 26 | 22 green or drop 21 to 24 | if dropped: Steps 1 and 2 only |
| 6 | **Step 4** resize (12-02 morning, cut at noon) | none | 25, then 26 | 23, then 24 | unchanged until merge |
| 7 | Decision records and **gates** (12-02 afternoon) | 17 | 27, then 28 | 25, then 26 | merge to `main` only after all three gates; submission 12-04 |

Cross-spec ordering rules (each is also in the "Needs:" line of the task it concerns):
- **Shared test file `scripts/sensors/bundled-data.test.ts`:** `core-graph` 13.1 creates it; `core-view` 17.1, then `app-moodwalk` 15.2, then `core-view` 23.12, then `app-moodwalk` 21.8 add one `describe` block each, in that order and never in the same wave.
- **`core-graph` 15.1 and 15.2 before** `core-view` 23.2, 23.6, 23.7 and `app-moodwalk` 21.1, 21.5 (they need the type `Zone.area` and the generators).
- **`core-view` 19.1 to 19.5 and checkpoint 20 before** `app-moodwalk` 17.10 (Theme `shape` entries and flag `solids`).
- **`core-view` 21.2 and checkpoint 22 before** `app-moodwalk` 19.4 to 19.7 (they import `zoneElevationCommand`).
- **`core-view` 23.2 and 23.6 before** `app-moodwalk` 21.1 (imports `effectiveFootprints` and `Rect`); **`core-view` 23.4 before** `app-moodwalk` 21.6 (the `zone` kind of `Selection`) and before any App code that names it; **`core-view` 23.8 before** 21.6 (`setHistory` inside the Edit_Callback).
- **`core-graph` checkpoint 16 and `core-view` checkpoint 24 before** `app-moodwalk` 21.9 (flag `zoneEditing`).
- **`core-view` 25.1 before** `app-moodwalk` 23.1.
- **Files edited by tasks of different specs:** the shared files named in the task list (`arbitraries.ts` of each tree, `controller.ts`, `ui.ts`, `view-state.ts`, `view-store.ts`) are edited by one task per wave only; the per-file lists are in each spec's Notes. Three different `arbitraries.ts` files exist (`core/model/`, `core/view/helpers/`, `apps/moodwalk/model/`); they never collide with each other.
- **Gates:** `core-graph` 17, then `core-view` 28, then `app-moodwalk` 26, approved in one session (three lines in the decision log, one per gate). The merge to `main` is the human's, after all three.

**Global execution order (one task at a time; `cg` = `core-graph`, `cv` = `core-view`, `app` = `app-moodwalk`).** A task starts only after every earlier number it needs. Tasks in the same wave of a spec that touch different files may be run in a different order, but never skipped ahead of a "Needs:" task. Step 3 and Step 4 items (43 to 86) are on the sub-branch `feature/moodwalk-free-space-step3`.

| Step | Order |
|---|---|
| Step 0 (11-27) | 1 cg 13.1 · 2 cg 13.2 · 3 cg 14 · 4 cv 17.1 · 5 cv 17.2 · 6 cv 18 · 7 app 15.1 · 8 app 15.2 · 9 app 16 |
| Step 1 (11-27 evening to 11-28) | 10 cv 19.1 · 11 cv 19.2 · 12 cv 19.3 · 13 cv 19.4 · 14 cv 19.5 · 15 cv 19.6 · 16 cv 20 · 17 app 17.1 · 18 app 17.2 · 19 app 17.3 · 20 app 17.6 · 21 app 17.4 · 22 app 17.5 · 23 app 17.7 · 24 app 17.8 · 25 app 17.11 · 26 app 17.9 · 27 app 17.10 · 28 app 18 |
| Step 2 (11-29) | 29 cv 21.1 · 30 cv 21.2 · 31 cv 21.3 · 32 cv 21.5 · 33 cv 21.4 · 34 cv 22 · 35 app 19.1 · 36 app 19.2 · 37 app 19.3 · 38 app 19.4 · 39 app 19.5 · 40 app 19.6 · 41 app 19.7 · 42 app 20 (then the human creates the sub-branch) |
| Pulled forward to 11-29, after item 42, on the sub-branch (no dependency) | 43 cg 15.1 · 44 cg 15.2 · 45 cv 23.1 · 46 cv 23.3 |
| Step 3 (11-30 to 12-01) | 47 cv 23.2 · 48 cv 23.6 · 49 cv 23.13 · 50 cv 23.4 · 51 cv 23.5 · 52 cv 23.7 · 53 cv 23.8 · 54 app 21.1 · 55 app 21.2 · 56 app 21.3 · 57 app 21.5 · 58 app 21.4 |
| **59 Mid-check (evening of 2026-11-30)** | Items 43 to 58 are done and `npm test`, `npm run typecheck`, `npm run lint`, `npm run build` exit 0 on the sub-branch. If not, the human decides that evening, not at the tripwire: drop Step 4 (items 81 to 86) at once, and if items up to 53 are not done, drop Step 3 early (the tripwire line goes into the decision log with the date). |
| Step 3 (continued) | 60 cv 23.9 · 61 cv 23.10 · 62 cv 23.14 · 63 app 21.6 · 64 app 21.10 · 65 cv 23.11 · 66 cv 23.12 · 67 app 21.7 · 68 app 21.8 · 69 cg 15.3 · 70 cg 15.4 · 71 cg 15.5 · 72 cg 15.6 · 73 cg 15.7 · 74 cg 15.8 · 75 cg 15.9 · 76 cg 15.10 · 77 cg 16 · 78 cv 24 · 79 app 21.9 · 80 app 22 (**tripwire, night of 2026-12-01**) |
| Step 4 (12-02 morning, cut at noon) | 81 cv 25.1 · 82 cv 25.2 · 83 cv 25.3 · 84 cv 26 · 85 app 23.1 · 86 app 24 |
| Records and gates (12-02 afternoon) | 87 cv 27.1 · 88 app 25.1 · 89 cg 17 · 90 cv 28 · 91 app 26 (items 89 to 91 in one session) |

Items 69 to 76 (the `core-graph` tests) need only items 43 and 44 and may be run earlier; only item 77 waits for them.

**Shared-file rules:**
- `scripts/sensors/bundled-data.test.ts`: the blocks are added in the order item 1 (`core-graph` 13.1, creates the file), item 4 (`core-view` 17.1), item 8 (`app-moodwalk` 15.2), item 66 (`core-view` 23.12), item 68 (`app-moodwalk` 21.8). Each task adds or extends only its own `describe` block (named in its task), places a new block at the end of the file, adds the imports it needs, and never edits, moves, or renames another block or a golden file. Two of these tasks never run in the same sitting without a green `npm test` between them.
- `docs/decision-log.md`: append-only. A task appends its line at the end of the file (`date | section | decision | reason`), one task at a time, and never edits, moves, or deletes an earlier line. If a merge conflict happens in this file, keep both sides in date order. The three gate approvals (items 89 to 91) are three separate lines appended in that order in one session.

### Scope and conventions (amendment)

Scope: the approved amendment "Amendment 2026-11-27 (free space)" in `requirements.md` (R-APP2-17 to R-APP2-24, P-APP2-13 to P-APP2-17, S-APP2-9 to S-APP2-11, Decisions D3 to D10, Q-F1 to Q-F17, Q-M1, Q-M2) and in `design.md` (FM1 to FM16). Everything is **Should**. Tasks 1 to 14 above and their marks are not changed. New top-level tasks continue at 15. The Demo_Board and the 60-second route stay as they are (R-APP2-17.4): the Step 0 golden file proves it at every step.

Conventions for the tasks below (the conventions at the top of this file also apply, with these additions):
- Requirement IDs `X.Y` mean R-APP2-0X.Y for X below 10 and R-APP2-X.Y otherwise (`3.8` is R-APP2-03.8, `18.2` is R-APP2-18.2). `R-GRAPH-X.Y` and `R-VIEW-X.Y` belong to the other two specs. "Design:" names the design.md amendment section used. "Needs:" names tasks of another spec.
- **Re-search every line number, file position, and exported symbol name at the start of each task** (for example `controls.ts:36` of Ghost Mansion, the exports of `core/view/helpers/`, and the signatures in `model/commands.ts`). The line numbers in `design.md` are those of the day it was written.
- Lessons that apply to every task (from `lessons.md`): `npm run lint`, never `npx eslint`; relative imports with `.ts` or `.tsx`; after a parallel wave, re-run lint before judging a failure; `npm run build` after any large file write; check every clause of the requirement IDs; compare exported types with design.md when a task ends; test the throw path of every command that touches a store; before putting an npm script into a task, check that it exists in `package.json` (there is no `preview` or `dev` script: the human previews with `npm run build` and then `npx vite preview` at `/SpatialCore/moodwalk/`); mark a task done only after its "Done when" commands exit 0.
- The model files `solids.ts`, `free-space.ts`, `layout.ts`, `walk.ts`, `features.ts` are pure (R-APP2-24.1): no three.js, React, drei, DOM, `Date`, `Math.random`, `fetch`, or storage; no `*.test.ts` import. `controller.ts` imports types from `core/view/start-view.tsx` with `import type` and values only from `core/view/helpers/*` (the rule text changes in task 19.5). No new dependency (R-APP2-24.5). Generators build plain objects and compare through `jsonEqual` or a JSON round trip.
- Property tests: one test per property, `numRuns` of at least 100, the name starts with the property ID, the tag comment is `// Feature: app-moodwalk, Property n: <title>`. P-APP2-13 to P-APP2-17 grow over several steps: each test name starts with the ID and ends with the half it covers (for example `P-APP2-14 elevation`, `P-APP2-14 move`, `P-APP2-14 resize`).
- Every text is `{ en, ja }` with a non-empty `en`, drawn with `textContent`. Texts and colors are made by the developer and name no real person, place, or brand (S-APP2-11). Solid_Nodes hold no image and no attribute, and the Moodwalk App makes no network request (S-APP2-9).
- **Feature flags** (`model/features.ts`, task 17.1): `FEATURES = { solids, elevationField, zoneEditing }`, all `false` when created. Each flag is turned on, on the branch, by its own flag task (17.10, 19.7, 21.9), and only after the core checkpoint it needs is green. **Flag rule (no circularity):** the flag task sets the flag to `true` on the branch; the human check of the following checkpoint (18, 20, 22) runs the preview twice, with the flag off and with the flag on (`npm run build`, then `npx vite preview`; a preview is not a deployed URL); if the human does not approve, the flag is turned back to `false` (one line in the decision log). With a flag `false` the App and the page are the same as before the amendment. `FALLBACK.straightLine` (task 17.1) switches off `elevationField` and `zoneEditing` and keeps solids (R-APP2-24.4).
- **Checkpoint rule:** every Step ends with a checkpoint: `npm test`, `npm run typecheck`, `npm run lint`, `npm run check:sections`, `npm run check:schema`, `npm run build`, `npm run check:build` all exit 0, the Step 0 goldens still pass, and the build and the local preview (`npm run build`, then `npx vite preview`) behave as before. **"The public URL still works" can be verified only after the merge** (the public URL is `main`, which does not change until the merge), so branch checkpoints verify the build and the preview; the post-merge Public_URL check is a **[Human]** item of the gate (task 26).
- **Deployment safety:** all work stays on `feature/moodwalk-free-space`. The agent does not commit, push, or merge. **The sub-branch `feature/moodwalk-free-space-step3` is mandatory:** the human creates it at the start of Step 3 (global order item 42 to 43) from the branch after Step 2 is checkpointed (checkpoint 20 green), and Steps 3 and 4 are built only there, so that Steps 1 and 2 can ship alone if the tripwire fires. The creation is logged in `docs/decision-log.md` (the same line as the checkpoint 20 decision). `main` is deployed on every push (the workflow also has `workflow_dispatch`, which is not used for this branch), so the merge happens once, after the three gates.
- Decisions and exceptions go into `docs/decision-log.md` as one line: `date | section | decision | reason`, appended one task at a time. Exceptions that need a line are named in the tasks.

- [x] 15. Step 0: golden file and real-data checks before any code change
  - Scope: tests and golden files only. No production file changes. This is the first change of the Moodwalk side of the branch.
  - [x] 15.1 Capture the Demo_Board golden file and its example tests
    - Before touching any other file, create `apps/moodwalk/model/demo-view-settings.golden.json` from the **unchanged** code (a throwaway script or test run, never by hand; delete the script). It holds three values for the Demo_Board zones (the `BUNDLED` data): `routeFootprints(zones)`, `buildViewSettings(zones, "overview")`, and the Waypoint list that `buildZoneWaypoints` returns for `routeFootprints(zones)` and `EYE_HEIGHT`. Re-search the real export names in `model/layout.ts`, `model/names.ts`, and `model/bundled.ts` first.
    - In `model/layout.test.ts` add an example test (name contains `golden`): the three values computed now are `toStrictEqual` to the golden file. Another wave edits this test file in task 17.3 and 21.3; this task owns only the golden test.
    - Add one line to `docs/decision-log.md`: `date | app-moodwalk amendment 2026-11-27 Step 0 | golden file apps/moodwalk/model/demo-view-settings.golden.json captured from unchanged code | R-APP2-17.4, R-APP2-21.7`.
    - Design: Build order (row 0), Test design (`layout.test.ts`).
    - _Requirements: 17.4, 21.7_
    - Tests that must pass: `layout.test.ts`.
    - Done when: `npm test`, `npm run typecheck`, and `npm run lint` exit 0 with no production file changed.

  - [x] 15.2 Add the Demo_Board block to `scripts/sensors/bundled-data.test.ts`
    - Add one `describe` block named `bundled data: Moodwalk Demo_Board`; do not edit the other blocks. Assert: the Demo_Board Scenario (`BUNDLED`) has no Zone with `area` and no Node whose type starts with `solid-`; `buildViewSettings(zones, "overview")` and `routeFootprints(zones)` are `toStrictEqual` to the golden file of task 15.1 (import it from `apps/moodwalk/model/`; `scripts/` has no import ban); no Node_Style of the bundled Theme other than the entries `solid-box` and `solid-wall` holds a `shape` key (at Step 0 none holds one; the assertion allows the two solid entries so that task 17.10, which adds them, needs no edit to this test). The Step 3 assertions (`appFootprints`, the option `zoneEditing`) are added in task 21.8.
    - Needs: `core-graph` 13.1 and `core-view` 17.1 (the file and its two earlier blocks exist), and task 15.1.
    - _Requirements: 17.4, 21.7_
    - Tests that must pass: `bundled-data.test.ts`.
    - Done when: `npm test`, `npm run typecheck`, and `npm run lint` exit 0.

- [x] 16. Checkpoint - Step 0 (all three specs)
  - Run `npm run typecheck`, `npm run lint`, `npm run check:sections`, `npm run check:schema`, `npm test`, `npm run build`, `npm run check:build`. All exit 0. `git status` shows only new test and golden files, the edited test files, and `docs/decision-log.md`: no production file changed in `core/`, `apps/`, or `scripts/sensors/*.ts`. The build and the local preview are unchanged (the public URL is checked only after the merge). Ask the user if questions arise.

- [ ] 17. Step 1: Solid_Nodes (box and wall)
  - Scope: design.md Build order, row 1. Needs `core-view` Step 1 (R-VIEW-25.2, R-VIEW-30) for the Theme and the drawing; needs no `area` and no `zoneEditing`. Every task here keeps the build green with `FEATURES.solids` `false`; task 17.10 turns it on.
  - [x] 17.1 Add the fixed names, the feature flags, and the fallback switch
    - `model/names.ts`: `NODE_TYPE_BOX = "solid-box"` and `NODE_TYPE_WALL = "solid-wall"` (FM1). New `model/features.ts`: `type Features = { solids; elevationField; zoneEditing }`, `FEATURES` with all three `false`, and `effectiveFeatures(f, fallback)`. `model/fallback.ts`: `Fallback` gains the optional `straightLine?: boolean` (default `false`); when it is `true`, `effectiveFeatures` returns `zoneEditing: false` and `elevationField: false` and leaves `solids` as given (FM8, FM9). `FALLBACK.brightnessOnly` stays `false`. The approved tests that build a `Fallback` literal must compile unchanged.
    - Tests: `features.test.ts` (each flag decided on its own; a missing core part leaves only its flag `false`; `straightLine`) and `fallback.test.ts` (existing cases unchanged, one case for `straightLine`).
    - Design: Data shapes and constants, FM1, FM8, FM9.
    - _Requirements: 24.3, 24.4, 17.3_
    - Tests that must pass: `features.test.ts`, `fallback.test.ts`.
    - Done when: `npm run typecheck`, `npm run lint`, and `npm test` exit 0.

  - [x] 17.2 Implement `model/solids.ts` with example tests
    - Exports as in design.md: `MAX_SOLIDS = 50`, `SolidKind`, `SOLID_DEFAULTS` (box scale 1.2 × 1.2 × 1.2 and label `{ en: "Box", ja: "箱" }`; wall scale 4 × 1.2 × 0.2 and label `{ en: "Wall", ja: "壁" }`; height 1.2 for both, FM2), `isSolidType`, `countSolids`, `countImages` (Image_Nodes only), `newSolidId` (`solid-<k>`, smallest unused `k ≥ 1` over all Node and Zone ids, FM3), `solidSlot` (the fixed `SOLID_OFFSETS` list from the Zone center at `y = elevation + height / 2`, layers of 1.2 when the list is used up, a slot is free when it lies inside the Effective_Footprint, inclusive, and equals no other Node position of that Zone, FM4), `addSolidCommand(s, kind, zoneId, footprints)` (`ok` with one `addNode`, or `limit` or `unknown-zone`), and `removeSolidCommand` (`null` unless the Node is a Solid_Node). The Solid_Node has `attributes` and `metadata` equal to `{}`, `front.text`, no `image`, no `back`, and no Edge is ever created. Pure, never throws, writes to no argument.
    - Example tests in `model/solids.test.ts`: the default sizes and labels; the first free slot and the second; a full Zone moves to the next layer; the 51st solid returns `limit`; an unknown Zone returns `unknown-zone`; the label is stored (R-APP2-20.9); `removeSolidCommand` on an image returns `null`.
    - Design: File-level changes (`model/solids.ts`), FM2 to FM4.
    - _Requirements: 17.2, 20.1, 20.2, 20.3, 20.5, 20.9, 24.1_
    - Tests that must pass: `solids.test.ts`.
    - Done when: `npm run typecheck`, `npm run lint`, and `npm test` exit 0.

  - [x] 17.3 Extract `insideFootprint` and add `appFootprints` in `model/layout.ts`
    - Extract the containment test of `footprintAt` as the public `insideFootprint(fp, x, z)` (exact, inclusive of the boundary, no tolerance, FM6) and make `footprintAt` call it. Add `appFootprints(s)` = `routeFootprints(s.zones)` at this step (FM7; task 21.3 changes the body to `effectiveFootprints`, so Steps 1 and 2 share the final call sites). `buildViewSettings` is not changed here (its option needs `zoneEditing` in the core type, Step 3).
    - Tests in `model/layout.test.ts`: `insideFootprint` equals the old `footprintAt` result on every `rect` fixture; the golden test of task 15.1 passes unchanged.
    - Design: File-level changes (`model/layout.ts`), FM6, FM7.
    - _Requirements: 5.3, 17.4, 24.1_
    - Tests that must pass: `layout.test.ts`.
    - Done when: `npm run typecheck`, `npm run lint`, and `npm test` exit 0.

  - [x] 17.4 Solid-aware commands and data checks: `model/commands.ts`, `model/board-data.ts`
    - `removeZoneCheck`: after the approved `unknown` and `has-images` checks, a Zone that holds no Image_Node but holds a Solid_Node gives the new reason `has-solids`; the order of the approved checks is kept (FM15 lists `unknown`, `has-images`, `has-solids`, `too-few-zones`). `classifyMove` returns the new outcome `outside-solid` instead of `outside` when the moved Node is a Solid_Node (for an image the approved outcome and R-APP2-05.4 stay unchanged, Q-F11 not taken). `board-data.ts` `crossReferenceErrors` skips Nodes of the two solid types in its image checks. `checkImageFile` itself is unchanged; its caller passes `countImages` (task 17.8).
    - Example tests in `commands.test.ts` and `board-data.test.ts`: `has-solids`; `outside-solid` and the unchanged `outside` for an image; a Board with solids passes the cross-reference check; the Demo_Board holds no solid.
    - Design: File-level changes (`commands.ts`, `board-data.ts`), FM15 (order of checks).
    - _Requirements: 3.7, 3.8, 18.9, 20.4, 17.2_
    - Tests that must pass: `commands.test.ts`, `board-data.test.ts`.
    - Done when: `npm run typecheck`, `npm run lint`, and `npm test` exit 0.

  - [x] 17.5 Controls for solids: `model/controls.ts`
    - `ControlId` and `CONTROL_IDS` gain `addBox`, `addWall`, `removeSolid`. `ControlsInput` gains `solidSelected`, `solidCount`, `hasTarget`, and `features`. Rules: `addBox` and `addWall` are enabled when editable, `features.solids`, `hasTarget`, and `solidCount < MAX_SOLIDS`; `removeSolid` when editable, `features.solids`, and `solidSelected`; `removeImage` when editable and `hasSelection` (which now means "an Image_Node is selected"). "Editable" is the approved rule: not walking and not busy (R-APP2-23.1, R-APP2-12.8). Update every `ControlsInput` literal in the existing `controls.test.ts` (new required fields) without changing an approved expectation.
    - Tests: each new control's enabled and disabled cases, while walking, while adding images, at 50 solids, with no target Zone, with `features.solids` false.
    - Design: Controls.
    - _Requirements: 20.7, 23.1, 12.8_
    - Tests that must pass: `controls.test.ts`.
    - Done when: `npm run typecheck`, `npm run lint`, and `npm test` exit 0.

  - [x] 17.6 Step 1 texts
    - `text.ts`: add `secSpace`, `addBox`, `addWall`, `removeSolid`, `msgSolidLimit`, `msgSolidOutside`, `msgZoneHasSolids` (exact English from design.md "UI changes", each with a `ja` text; the existing `text.test.ts` checks `{ en, ja }` and a non-empty `en`). The Theme entries (`theme/theme.json`) are added in task 17.10 together with the flag, because they need the core Step 1 (this keeps tasks 17.1 to 17.9 independent of `core-view`).
    - _Requirements: 20.9, 23.2, S-APP2-11_
    - Tests that must pass: `text.test.ts`.
    - Done when: `npm run typecheck`, `npm run lint`, and `npm test` exit 0.

  - [x] 17.7 Add the solid generators and write the solid halves of P-APP2-13 and P-APP2-17
    - In `model/arbitraries.ts` add `solidNodeArb(zoneIds)` (either kind; random `position`, `rotation`, `scale`; `zone` from the list; `attributes` and `metadata` `{}`; `front.text`) and `solidBoardArb` (a `boardArb` Board plus 0 to 50 Solid_Nodes inside the default footprints). In `model/board-data.test.ts` and `model/solids.test.ts`:
    - **Property 13: P-APP2-13 a free-space board saves and loads unchanged, and the data rules hold (solid half).** Save then load a `solidBoardArb` Board with the core functions and compare with `jsonEqual`; every Solid_Node names a Zone, holds `attributes` and `metadata` equal to `{}`, a `text`, and no `image`; the Scenario holds no Edge; `countImages` ignores solids and `checkImageFile(…, 50)` still refuses with `limit` while a Board with 50 and 50 is valid and a 51st solid returns `limit`; `addSolidCommand` then one `undo` gives a `present` `jsonEqual` to the one before; the Demo_Board holds no `area` and no solid.
    - New `model/free-space-judgement.test.ts`: **Property 17: P-APP2-17 free space changes no judgement (solid half).** For random Boards, Board_Settings, and Intentional_Shift_Marks, adding, removing, moving, rotating, scaling, or re-zoning a Solid_Node leaves the Mood_Curve, Mood_Flags, and Mood_Effects (the `checkMood` report) deeply equal and the marks valid; this also checks that `sumAttribute` counts only Nodes that own the attribute.
    - **Validates: Requirements 17.2, 17.5, 20.2, 20.3, 20.6, 22.1, 22.2, 22.3**
    - _Requirements: 17.2, 17.5, 20.2, 20.3, 20.6, 22.1, 22.2, 22.3_
    - Done when: `npm run typecheck`, `npm run lint`, and `npm test` exit 0.

  - [x] 17.8 Controller: features, solid selection, drag rejection, and view state (`controller.ts`; first half, the second half is 17.11)
    - Constructor gains the last parameter `features` (default `effectiveFeatures(FEATURES, flags)`). New state `selectedKind: "image" | "solid" | "zone" | null`. `onSelect`: `null` clears `selection` and `selectedKind`; `{ kind: "node" }` looks the Node up in `history.present`: type `image` gives `"image"`, `isSolidType` gives `"solid"`, any other type gives both `null`; `targetZone` is never changed by a Node or a clear; `{ kind: "edge" }` clears both. **The `zone` branch is not written at this step**: the Core_View `Selection` type has no `zone` kind until `core-view` 23.4, so a comparison with `"zone"` would not type-check; it is added in task 21.6 (add one line to `docs/decision-log.md` for this deviation from the design table, which lists `onSelect` in Step 1; the same line names the second deviation of this task: `restoreHistory` is written at Step 1 and not at Step 3, because the solid drag rejection needs it).
    - The gesture branch uses the new `outside-solid` outcome: restore the earlier History with an empty `future` (`restoreHistory`, defined here as the one-line pure function `{ ...previous, future: [] }` in `model/free-space.ts`; task 19.1 and 21.1 add the other functions of that file) and show `msgSolidOutside` (R-APP2-20.4; the five calls of design.md "Controller changes", row "Gesture `history` report"). `controlsInput()` adds `solidSelected`, `hasSelection` (image only), `solidCount`, `hasTarget`, and `features`. `BoardViewState` gains `selectedKind`, `solidCount`, and `features`. The `act(...)` solid commands, the counts, and the removal and image-file changes are task 17.11.
    - Tests in `controller.test.ts` with the recording `ViewPort` stub: selecting an image, a solid, and an unknown type; `targetZone` unchanged by a Node selection and by a clear; a drag of a solid outside every Zone calls `setHistory` with `future: []` and shows the message; a drag of an image outside every Zone behaves as approved.
    - Design: Controller changes, FM10, FM14.
    - Needs: tasks 17.1, 17.2, 17.3, 17.4, 17.5, 17.6 (17.1 for `features` and `effectiveFeatures`, 17.3 for `appFootprints`).
    - _Requirements: 18.9, 18.11, 20.4, 20.7, 23.1, 5.4_
    - Tests that must pass: `controller.test.ts`, `free-space.test.ts` (one example for `restoreHistory`).
    - Done when: `npm run typecheck`, `npm run lint`, and `npm test` exit 0.

  - [x] 17.11 Controller: add, remove, and count solids (`controller.ts`; second half, split from 17.8)
    - `act("addBox" | "addWall")` calls `addSolidCommand(present, kind, targetZone, appFootprints(present))`: `ok` runs the command through the pending `execute` path; `limit` shows `msgSolidLimit`; `unknown-zone` shows the approved failure message. `act("removeSolid")` uses `removeSolidCommand`. `act("removeImage")` is enabled only for `selectedKind === "image"`. `act("removeZone")` shows `msgZoneHasSolids` for `has-solids`. `addOneFile` passes `countImages(present)` to `checkImageFile` and `appFootprints(present)` to `addImageCommand`.
    - Tests in `controller.test.ts` with the recording `ViewPort` stub: add a box and a wall (one `execute` each, Mood_Report unchanged); the 51st solid gives the limit message and no command; removing a solid; the throw path of `execute` for `addBox` leaves the Board and shows the approved failure message (R-APP2-23.3, and the lesson on throw paths); one `setEffects` per accepted History (R-APP2-23.5); removal of a Zone that holds a solid.
    - Design: Controller changes, FM10.
    - Needs: tasks 17.2, 17.4, 17.5, 17.6, and 17.8 (it extends the same file after 17.8, in a later wave).
    - _Requirements: 18.9, 18.11, 20.1, 20.2, 20.3, 20.5, 23.1, 23.3, 23.5_
    - Tests that must pass: `controller.test.ts`.
    - Done when: `npm run typecheck`, `npm run lint`, and `npm test` exit 0.

  - [x] 17.9 UI: the "Space" section and `main.ts`
    - `ui.ts`: `createUi(root, actions, features)`; the new section "Space" (after "Zones") with `Add box`, `Add wall`, and `Remove` (id `removeSolid`), built only when `features.solids`; enabled state from `state.controls`; all text with `textContent`, no `innerHTML`; `UiActions` gains no elevation entry yet. `main.ts`: pass `effectiveFeatures(FEATURES, FALLBACK)` to `createUi` and to the controller. Keep the page layout of the 2026-11-27 polish (no CSS change except what the new row needs, scoped under `#app`).
    - Needs: tasks 17.8 and 17.11.
    - Design: UI changes.
    - _Requirements: 20.1, 20.5, 20.7, 23.1, 23.2, 23.6_
    - Done when: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, and `npm run check:build` exit 0.

  - [x] 17.10 Add the solid Theme entries and turn on `FEATURES.solids`
    - `theme/theme.json`: add the two entries `solid-box` and `solid-wall` with `shape: "solid"` and the colors of design.md; the `image` entry gets no `shape`. Then set `solids: true` in `model/features.ts` (both in the one change that merges the App part of Step 1). Add one line to `docs/decision-log.md`. The Theme loads with `loadTheme`, and the Step 0 tests pass unchanged. The flag is turned on here, on the branch; checkpoint 18 then runs the human check with the flag off and on, and if the human does not approve, the flag is turned back to `false` there (the Theme entries are harmless without it). This task does not wait for the approval of checkpoint 18.
    - Needs: `core-view` 19.1 to 19.5 and checkpoint 20 green (the Theme schema accepts `shape` and the Core_View draws it), and tasks 17.1 to 17.9 and 17.11.
    - _Requirements: 17.3, 24.3_
    - Done when: `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`, and `npm run check:build` exit 0.

- [x] 18. Checkpoint - Step 1 (all three specs)
  - Run `npm run typecheck`, `npm run lint`, `npm run check:sections`, `npm run check:schema`, `npm test`, `npm run build`, `npm run check:build`. All exit 0 and the Step 0 goldens still pass.
  - **[Human]** Preview with `npm run build` then `npx vite preview` at `/SpatialCore/moodwalk/` (the preview is not a deployed URL; public URL `main` is unchanged until the merge and is checked only after it). Run it twice: with `FEATURES.solids` off (the page must equal the Step 0 behaviour) and with it on (set by task 17.10); if not approved, turn the flag back to `false`. Items with the flag on: (1) the Demo_Board shows and one click on "Start walkthrough" runs it to the end as before; (2) "Add box" and "Add wall" add a box and a wall in the chosen Zone; (3) they are drawn as plain boxes, can be selected, dragged on the floor, rotated, and scaled on `x`, `y`, and `z`; (4) "Remove" removes the selected solid; undo and redo work, each Gesture one step; (5) the 51st solid shows the limit message; (6) a solid dragged outside every Zone goes back with the message; (7) the mood curve and flags do not change when a solid is added; (8) Ghost Mansion and the Core_Demo play as before.
  - **[Human]** Quick 50-solid measurement (an early warning, not the gate measurement): add 50 solids, orbit and drag for 10 seconds with the browser's frame statistics, and note the median frame time. If it is at most 16.7 ms, go on. If it is slower, decide now, before Step 2, which fallback of the core-view design.md "Frame budget" list to take (take none without an answer) and log the decision in `docs/decision-log.md`. The full measurement (50 images and 50 solids, 16.7 ms) is done only once, in task 26. Ask the user if questions arise.

- [ ] 19. Step 2: "Elevation" field and stepped walkthrough
  - Scope: design.md Build order, row 2. Needs `core-view` 21.2 (the command helper). Needs no `area` and no `zoneEditing`.
  - [x] 19.1 Add `parseElevation` in `model/free-space.ts`
    - `parseElevation(text)`: after `trim`, the text must match `^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$` and `Number(text)` must be finite; `""`, `"NaN"`, `"Infinity"`, `"0x10"`, `"1,5"`, and `"1e999"` are refused (FM11, S-APP2-10). Returns `{ ok: true, value } | { ok: false }`; never throws. The file already exists since task 17.8 (`restoreHistory`); the other functions of the file come in task 21.1.
    - Example tests in `model/free-space.test.ts`: valid (`"0"`, `"1.5"`, `"-2"`, `" 3 "`, `".5"`, `"1e2"`) and each refused text above; the returned value is a Finite_Number.
    - Design: File-level changes (`free-space.ts`), FM11.
    - _Requirements: 19.2, 19.5, S-APP2-10_
    - Tests that must pass: `free-space.test.ts`.
    - Done when: `npm run typecheck`, `npm run lint`, and `npm test` exit 0.

  - [x] 19.2 `walkCheck` and `canWalk` in `model/walk.ts`, and write the first half of P-APP2-15
    - `walkCheck(s, footprints)` returns `"few-zones"` (fewer than 2 Zones), `"no-footprint"` (a Zone with no footprint), `"same-place"` (`buildZoneWaypoints(s, footprints, EYE_HEIGHT)` is not `ok`), or `"ok"`; `canWalk` is `walkCheck(...) === "ok"` (a superset of the approved test, R-APP2-12.9 reworded). It imports `buildZoneWaypoints` from `core/view/helpers/camera-path.ts` (already allowed). `linkedTimeline` and `walkDuration` are unchanged (Q-F9).
    - In `model/arbitraries.ts` add `elevationBoardArb` (a `boardArb` Board whose Zones get random finite `elevation`). In `model/walk.test.ts`:
    - **Property 15: P-APP2-15 the walkthrough follows any non-overlapping layout in order (elevation half).** `buildZoneWaypoints(s, appFootprints(s), EYE_HEIGHT)` is `ok` with one Waypoint per Zone in ascending `order`, with `position.x` and `position.z` at the center and `position.y` equal to `elevation + EYE_HEIGHT`, and `target` different from `position`; `checkLinkedTimeline` returns `[]` for `linkedTimeline(s, effects)`; for Boards with all `elevation` 0 the Waypoints equal those of the golden file. Example tests: two Zones with the same center and `elevation` give `same-place`; deep-copy determinism (R-APP2-21.6).
    - **Validates: Requirements 21.1, 21.2, 21.3, 21.6, 19.4**
    - _Requirements: 21.1, 21.2, 21.3, 21.6, 19.4, 12.9, 17.4_
    - Done when: `npm run typecheck`, `npm run lint`, and `npm test` exit 0.

  - [x] 19.3 Elevation control, the same-place hint, and texts
    - `model/controls.ts`: `ControlId` gains `elevation`; `ControlsInput` gains `walkReason` (`"ok" | "few-zones" | "no-footprint" | "same-place"`); `elevation` is enabled when editable, `features.elevationField`, and `hasTarget`; `statusFor` gives `HINT_NEEDS_TWO_ZONES` for `few-zones`, `HINT_NEEDS_FOOTPRINTS` for `no-footprint`, and the new `HINT_SAME_PLACE` (`{ en: "Two zones share the same place and height, so the walkthrough cannot start.", ja: … }`) for `same-place`; "Start walkthrough" is enabled exactly when `walkReason` is `"ok"`. `text.ts`: `elevationLabel`, `helpElevation`, `msgElevationInvalid`. Update the existing `ControlsInput` literals in `controls.test.ts` for the new field without changing an approved expectation.
    - Tests: the new control while walking, while adding images, with no target Zone, and with the flag off; each `walkReason` and its hint.
    - _Requirements: 19.2, 21.2, 23.1, 23.2, 12.8, 12.9_
    - Tests that must pass: `controls.test.ts`, `text.test.ts`.
    - Done when: `npm run typecheck`, `npm run lint`, and `npm test` exit 0.

  - [x] 19.4 Write the elevation halves of P-APP2-14 and P-APP2-17
    - In `model/free-space-judgement.test.ts` (created in task 17.7):
    - **Property 14: P-APP2-14 a Zone move is one atomic undoable step that moves its members and changes no judgement (elevation half).** For `elevationBoardArb` Boards, a Zone, and a new `elevation`: the command of `zoneElevationCommand` is accepted by `executeCommand`; the result differs from the Board only in that Zone's `elevation` and the `y` of the Image_Nodes and Solid_Nodes of that Zone, by the same offset; one undo returns a `present` `jsonEqual` to the Board; the `checkMood` report before and after is deeply equal.
    - **Property 17: P-APP2-17 free space changes no judgement (elevation half).** Changing the `elevation` of any Zone leaves the report deeply equal and the marks valid.
    - **Validates: Requirements 19.1, 19.3, 22.1, 22.3**
    - Needs: `core-view` 21.2 and task 19.2.
    - _Requirements: 19.1, 19.3, 22.1, 22.3_
    - Done when: `npm run typecheck`, `npm run lint`, and `npm test` exit 0.

  - [x] 19.5 Controller: `setElevation`, the walk reason, and the import-rule text
    - `controller.ts`: new public method `setElevation(text)` (inside `guard`; needs `controls().elevation`; `parseElevation` failure sets `fieldNotice = "elevation"` and calls nothing; success clears the notice, builds `zoneElevationCommand(present, targetZone, value)`, and a `null` result (no change) only re-renders; otherwise `runPending("execute", …)`, one undo step). `act("start")` calls `canWalk(present, appFootprints(present))`. `controlsInput()` adds `walkReason`; `BoardViewState` gains `targetElevation` (the `elevation` of the `targetZone` Zone, or `null`) and `fieldNotice` accepts `"elevation"`. The controller now imports one value from `core/view/helpers/zone-elevation.ts`: replace the header comment rule with "It imports types from `core/view/start-view.tsx` (type imports only) and values only from `core/view/helpers/*`, which are plain TypeScript without three.js, React, or DOM, so the controller still runs under Vitest in Node." Add one line to `docs/decision-log.md` for the rule text change (the sensor needs no change; the reviewer checks by hand that every value import from `core/view/` lies under `helpers/` and that `start-view.tsx` stays `import type`).
    - Tests in `controller.test.ts`: `setElevation` with a valid value (one `execute`, one undo step, Mood_Report unchanged), `"abc"`, `""`, `"1e999"`, `"0x10"` (message, Board unchanged, no command), an unchanged value (no command), the disabled control while walking; "Start walkthrough" disabled with the `same-place` hint; a throwing `execute` leaves the Board and shows the failure message.
    - Needs: tasks 19.1, 19.2, 19.3 (19.2 for `canWalk`), and `core-view` 21.2.
    - _Requirements: 19.2, 19.4, 21.2, 21.5, 23.1, 23.3, 14.1, S-APP2-10_
    - Tests that must pass: `controller.test.ts`.
    - Done when: `npm run typecheck`, `npm run lint`, and `npm test` exit 0.

  - [x] 19.6 UI: the "Elevation" field and `main.ts`
    - `ui.ts`: `UiActions` gains `setElevation(text: string)`; in the "Space" section a labelled text field "Elevation" (`<label for>` and `id mw-elevation`, `inputMode = "decimal"`, `aria-describedby` for its help and message spans, committed on `change`), built only when `features.elevationField`; it shows `String(state.targetElevation)` unless it has focus or `fieldNotice === "elevation"`; its message span has `role="alert"`. `main.ts` passes `controller.setElevation`. All text with `textContent`.
    - Needs: task 19.5.
    - _Requirements: 19.2, 23.1, 23.2_
    - Done when: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, and `npm run check:build` exit 0.

  - [x] 19.7 Turn on `FEATURES.elevationField`
    - Set `elevationField: true` in `model/features.ts` (on the branch) and add one line to `docs/decision-log.md`. Checkpoint 20 then runs the human check with the flag off and on; if the human does not approve, the flag is turned back to `false` there. This task does not wait for the approval of checkpoint 20.
    - Needs: `core-view` checkpoint 22 green, and tasks 19.1 to 19.6.
    - _Requirements: 24.3_
    - Done when: `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`, and `npm run check:build` exit 0.

- [x] 20. Checkpoint - Step 2 (all three specs)
  - Run `npm run typecheck`, `npm run lint`, `npm run check:sections`, `npm run check:schema`, `npm test`, `npm run build`, `npm run check:build`. All exit 0 and the Step 0 goldens still pass.
  - **[Human]** Preview with `npm run build` then `npx vite preview` (not a deployed URL), run twice, with `FEATURES.elevationField` off and on (set by task 19.7; if not approved, turn it back to `false`). Items: (1) the Demo_Board and its 60-second route are unchanged; (2) type `1.5` into "Elevation" for the selected target Zone and the floor rises, images and boxes keep their height above it, and one undo takes it back; (3) `abc`, an empty field, and `1e999` show the message and keep the old value; (4) give two or more Zones different heights and the walkthrough climbs the steps at eye height above each floor; the Demo_Board route (all heights 0) is unchanged; (5) the mood curve and flags do not change with a height change.
  - **[Human]** Steps 1 and 2 are now shippable. Create the mandatory sub-branch `feature/moodwalk-free-space-step3` from here for Steps 3 and 4 (if the tripwire fires, the sub-branch is simply not merged). Log the creation in `docs/decision-log.md`. Items 43 to 46 of the global order (`core-graph` 15.1 and 15.2, `core-view` 23.1 and 23.3) start on the sub-branch the same day. Ask the user if questions arise.

- [ ] 21. Step 3: Zone selection, move, and height handle
  - Scope: design.md Build order, row 3, and FM16. **This is the file list at risk**: `model/layout.ts`, `model/free-space.ts`, `model/commands.ts`, `model/controls.ts`, `controller.ts`, `main.ts`, `text.ts`, and the one Ghost Mansion type line (done by `core-view` 23.13, not here). If the tripwire fires (checkpoint 22 not green by the night of 2026-12-01), tasks 21 to 24 stay unchecked and unmerged and `FEATURES.zoneEditing` stays `false`.
  - [x] 21.1 Plan overlap, the free-space check, and the rejection step in `model/free-space.ts`
    - Add `PLAN_EPSILON = 1e-9`, `Rect`, `planOverlap(a, b)` (open intervals on `x` and `z`; an intersection longer than `PLAN_EPSILON` on both axes overlaps; touching along an edge or at a corner does not, FM5), `isFreeLayout(s)`, `FreeSpaceFailure`, `checkFreeSpace(s, footprints)` (rule (a): the first overlapping pair of Route_Zones in ascending `order`; rule (b): the first Node in `nodes` order whose center is outside the Effective_Footprint of its `zone`, using the exact `insideFootprint`, FM6), `zoneChange(before, after)` (`"area"`, `"elevation"`, or `null`, FM13), and `judgeZoneStep(previous, next, footprints)` (`next` itself when the rules hold; otherwise `restoreHistory(previous)` and the failure). Pure, never throws; wrap calls into core code in `try`. No rule about the size of a Zone or the distance between Zones (R-APP2-18.6).
    - **Property 16: P-APP2-16 overlap, containment, and rejection are exact (overlap, containment, and rejection part).** In `model/free-space.test.ts`: `planOverlap` is symmetric, false for touching rectangles, and equal to a reference that intersects the open intervals exactly (values on the 0.25 grid, plus fixed examples: an overlap of `1e-12` is not an overlap and one of `1e-6` is); `judgeZoneStep` on a defect Board returns a History whose `present` is deeply equal to the earlier Board and whose `future` is `[]`, and on a good step returns `next` itself.
    - Needs: `core-graph` 15.1 and 15.2, and `core-view` 23.2 and 23.6 (types and `Rect`).
    - Design: File-level changes (`model/free-space.ts`), FM5, FM6, FM13, FM14.
    - **Validates: Requirements 18.2, 18.3, 18.6, 18.7**
    - _Requirements: 18.2, 18.3, 18.6, 18.7, 17.1, 24.1_
    - Done when: `npm run typecheck`, `npm run lint`, and `npm test` exit 0.

  - [x] 21.2 New-Zone placement: `placeNewZone` and `addZoneCommand` (droppable on its own, D10)
    - `placeNewZone(s, footprints)` (FM12): candidate `k = 0, 1, …` at `z = LAYOUT.pitch × (n + k)`; the first with no Plan_Overlap; the loop always ends; the Zone gets an `area` when `k > 0` or when the Board is a Free_Layout; the same result for the same Zones in any list order. `commands.ts`: `addZoneCommand(s, footprints?)` (without `footprints` the approved Zone with no `area`; with them `placeNewZone`). If this task is dropped, `addZone` is disabled on a Free_Layout and offered only at the Default_Layout slot (D10; record it in the decision log).
    - **Property 16: P-APP2-16 (placement part).** In `model/free-space.test.ts`: the new Zone's Effective_Footprint has no Plan_Overlap with any footprint, the result is the same for a permuted `zones` list, and it is the Default_Layout slot when that slot is free.
    - Needs: task 21.1.
    - **Validates: Requirements 18.8**
    - _Requirements: 18.8, 3.6, 14.4_
    - Done when: `npm run typecheck`, `npm run lint`, and `npm test` exit 0.

  - [x] 21.3 Effective footprints in `model/layout.ts`
    - `appFootprints(s)` becomes `effectiveFootprints(s, { zoneFootprints: routeFootprints(s.zones) })` (FM7). `buildViewSettings(zones, active, options?: { zoneEditing?: boolean })` returns the approved value, plus `zoneEditing: true` only when `options.zoneEditing === true`; with no options the value is deeply equal to the approved one. `routeFootprints` still reads only `id` and `order`.
    - Tests in `model/layout.test.ts`: the golden test passes unchanged with no options; with the option the value equals the golden plus the key `zoneEditing: true`; Zones that differ only in `area` give equal `routeFootprints`; for a Board without any `area` `appFootprints` equals `routeFootprints`.
    - Needs: `core-view` 23.1 and 23.2.
    - _Requirements: 17.3, 17.4, 24.1, 5.3, 3.4_
    - Tests that must pass: `layout.test.ts`.
    - Done when: `npm run typecheck`, `npm run lint`, and `npm test` exit 0.

  - [x] 21.4 Free-space check on Zone removal in `model/commands.ts`
    - `removeZoneCheck(s, zoneId, options?: { freeSpace: boolean })`: when `options.freeSpace` is `true`, a last check builds the Scenario without that Zone and runs `checkFreeSpace(after, appFootprints(after))`; a failure gives the result `{ ok: false, reason: "free-space", failure }` and nothing else changes. The removed Zone may be a middle Zone (FM15, Q-M1). With `{ freeSpace: false }` or no options the result equals the approved one.
    - **Property 16: P-APP2-16 (removal clause).** In `model/free-space.test.ts`, for `freeBoardArb` Boards (task 21.5) with one empty Zone chosen at random (first, middle, or last; later Zones with and without `area`): with `freeSpace: true` the removal is accepted exactly when a reference that removes the Zone and runs `checkFreeSpace` is ok; an accepted removal gives a Scenario that passes `checkFreeSpace`; a refused one gives `reason: "free-space"` and the Board is unchanged; with `freeSpace: false` the result equals the approved `removeZoneCheck`. Example tests in `commands.test.ts` for each reason.
    - Needs: tasks 21.1, 21.2, 21.3, and 21.5 (the generators).
    - **Validates: Requirements 3.7, 3.8, 18.7**
    - _Requirements: 3.7, 3.8, 18.7, 18.9_
    - Done when: `npm run typecheck`, `npm run lint`, and `npm test` exit 0.

  - [x] 21.5 Add the free-space generators and write the area and move halves of P-APP2-13, 14, 15, and 17
    - In `model/arbitraries.ts` add `freeBoardArb` (a `boardArb` Board; for a random subset of Zones an `area` on a cell of a far grid, `x = 20 + 12 × (i % 4)`, `z = 8 × ⌊i / 4⌋`, `width` in [1, 10] and `depth` in [1, 6] as multiples of 0.25; some Zones with a random finite `elevation`; 0 to 50 Solid_Nodes inside their Zone; Image_Nodes re-placed on the Zone center for Zones with an `area`), `badFreeBoardArb` (one Zone's `area` moved onto another footprint, or one Node moved outside its Zone), and `gestureResultArb(board)` (a Zone and a new center, rectangle, or `elevation` from multiples of 0.25 or a free double).
    - **Property 13 (area half):** `freeBoardArb` Boards save and load `jsonEqual`; the data rules hold. **Property 14 (move half):** `zoneMoveCommand` from `appFootprints` is accepted by `executeCommand`; the result differs from the Board only in that Zone's `x` and `z` of `area` and in the `x` and `z` of the Image_Nodes and Solid_Nodes of that Zone by the same offset; one undo returns a `present` `jsonEqual` to the Board; the `checkMood` report is deeply equal. **Property 15 (areas):** Boards with no Plan_Overlap give `ok` Waypoints in `order` at the centers and the Linked_Timeline meets every Link_Condition; Boards without `area` give the Default_Layout Waypoints. **Property 17 (area half):** changing, setting, or clearing the `area` of any Zone leaves the report deeply equal and the marks valid.
    - **Validates: Requirements 17.1, 17.5, 18.1, 18.4, 21.1, 21.3, 22.1, 22.3**
    - Needs: `core-view` 23.6 (`zoneMoveCommand`), tasks 21.1 and 21.3.
    - _Requirements: 17.1, 17.5, 18.1, 18.4, 21.1, 21.3, 22.1, 22.3_
    - Done when: `npm run typecheck`, `npm run lint`, and `npm test` exit 0.

  - [x] 21.6 Controller: Zone selection, the Gesture branch, and rejection messages (first half, the second half is 21.10)
    - `onSelect` gains the `zone` branch: an existing Zone sets `targetZone = id`, `selectedKind = "zone"`, `selection = null`; a Zone Selection for an unknown id is ignored. The Gesture `history` report (pending `null`): `zoneChange(previous.present, next.present)`: `"area"` runs `judgeZoneStep(previous, next, appFootprints(next.present))` and on a failure calls `view.setHistory(judged.history)`, sets `this.history`, `store.prune`, `recompute()`, `setNotice(messageOf(failure))`, `render()`, and returns; `"elevation"` and the accepted case continue as approved; `null` uses the approved `classifyMove`. An accepted Zone Gesture restarts nothing, because `zonesKey` does not change (R-APP2-18.5, R-APP2-03.9). `messageOf`: `overlap` gives `msgZoneOverlap(labelOf(zone), labelOf(other))`; `outside` gives `msgZoneOutside`. `text.ts` gains `msgZoneOverlap` and `msgZoneOutside` (exact English from design.md, each with `ja`). The `R-APP2-05.4` handling of an image drag stays as approved (Q-F11 not taken). Adding and removing Zones and the restart settings are task 21.10.
    - Tests in `controller.test.ts` with the recording stub: an accepted move gives no `setHistory`, no restart, and one `setEffects`; a rejected move (overlap, and a Node left outside) gives `setHistory` with `future: []`, the old Board, and one message naming the reason; `onSelect` zone sets `targetZone`, a Node or a clear leaves it; the Zone list order follows `order` after a move (R-APP2-18.10); the elevation handle report (`"elevation"`) runs no check; a drag of an image outside every Zone behaves as approved; undo and redo draw the `present` Scenario (R-APP2-18.7).
    - Needs: task 21.1, `core-view` 23.4 (the `zone` Selection kind) and 23.8 (`setHistory` inside the Edit_Callback).
    - Design: Controller changes, Sequences, FM14.
    - _Requirements: 18.1, 18.2, 18.3, 18.4, 18.5, 18.7, 18.10, 18.11, 19.1, 22.3, 23.1, 23.2, 23.3, 23.5, 3.9, 5.4_
    - Tests that must pass: `controller.test.ts`, `text.test.ts`.
    - Done when: `npm run typecheck`, `npm run lint`, and `npm test` exit 0.

  - [x] 21.10 Controller: add Zone, remove Zone, and the restart settings (second half, split from 21.6)
    - `act("addZone")` passes `appFootprints(present)` when `features.zoneEditing`; `act("removeZone")` passes `{ freeSpace: features.zoneEditing }` and shows `messageOf(failure)` for `free-space` (`messageOf` from task 21.6). `scheduleRestart` passes `buildViewSettings(zones, activePreset, { zoneEditing: features.zoneEditing })`. `text.ts` is not changed here.
    - Tests in `controller.test.ts`: the removal of an empty middle Zone whose later Zones have no `area` and hold images is refused with the message and no command, and accepted when every later Zone has an `area`; `addZone` on a Free_Layout uses `placeNewZone`; with `features.zoneEditing` false both behave as approved; the restart settings carry `zoneEditing` only when the flag is on.
    - Needs: tasks 21.2, 21.3, 21.4, and 21.6 (a later wave; same file).
    - Design: Controller changes, FM12, FM15.
    - _Requirements: 18.8, 18.9, 3.6, 3.7, 3.8, 23.1_
    - Tests that must pass: `controller.test.ts`.
    - Done when: `npm run typecheck`, `npm run lint`, and `npm test` exit 0.

  - [x] 21.7 `main.ts`: pass `zoneEditing` to the first start
    - `main.ts` builds the first View_Settings and the no-WebGL path with `buildViewSettings(zones, "overview", { zoneEditing: features.zoneEditing })` using `effectiveFeatures(FEATURES, FALLBACK)`. With the flag `false` the value is deeply equal to the approved one.
    - Needs: tasks 21.6 and 21.10.
    - _Requirements: 17.3, 24.3_
    - Done when: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, and `npm run check:build` exit 0.

  - [x] 21.8 Add the Step 3 assertions to the Demo_Board block of `scripts/sensors/bundled-data.test.ts`
    - Add to the block of task 15.2 (a different wave from every other block): `appFootprints(scenario)` deeply equals `routeFootprints(scenario.zones)`; `buildViewSettings(zones, "overview")` equals the golden file; with `{ zoneEditing: true }` it equals the golden plus `zoneEditing: true`; the bundled Theme has `shape: "solid"` on `solid-box` and `solid-wall` and no `shape` on `image` (R-APP2-17.3). The golden files are not edited.
    - Needs: `core-view` 23.12 (the file's previous block) and task 21.3.
    - _Requirements: 17.3, 17.4, 21.7_
    - Tests that must pass: `bundled-data.test.ts`.
    - Done when: `npm test`, `npm run typecheck`, and `npm run lint` exit 0.

  - [x] 21.9 Turn on `FEATURES.zoneEditing`
    - Set `zoneEditing: true` in `model/features.ts`, add one line to `docs/decision-log.md`, and confirm with `git diff main -- apps/ghost-mansion` that the only change is the `ControlsSelection` line made by `core-view` 23.13. The flag is turned on here, on the branch; checkpoint 22 then runs the human check with the flag off and on, and if the human does not approve, the flag is turned back to `false` there. This task does not wait for the approval of checkpoint 22.
    - Needs: `core-graph` checkpoint 16, `core-view` checkpoint 24, and tasks 21.1 to 21.8 and 21.10.
    - _Requirements: 24.3, 17.4_
    - Done when: `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`, and `npm run check:build` exit 0.

- [x] 22. Checkpoint - Step 3 (all three specs) and the tripwire
  - **[Agent]** Run `npm run typecheck`, `npm run lint`, `npm run check:sections`, `npm run check:schema`, `npm test`, `npm run build`, `npm run check:build`. All exit 0 and the Step 0 goldens still pass.
  - **[Human]** Manual gate item for Step 3, on the preview (`npm run build`, then `npx vite preview`; not a deployed URL), run twice, with `FEATURES.zoneEditing` off (the page equals Step 2) and on (set by task 21.9; if not approved, turn it back to `false`): (1) with `zoneEditing` on, the 60-second Demo_Board route still works end to end (the Demo_Board shows, one action starts the walkthrough, it runs to the end); (2) in edit mode a click on a Zone floor now selects that Zone and shows its outline and handles, where it used to be an empty click; (3) a drag from the floor of an unselected Zone still orbits; (4) moving a Zone moves its images and boxes, and one undo takes the whole move back; (5) a move onto another Zone is cancelled with the overlap message and cannot be redone; (6) the height handle raises a Zone with its content, one undo; (7) removing an empty middle Zone either works or shows the free-space message and leaves the Board unchanged; (8) the walkthrough follows a moved layout in `order`; (9) the mood curve, flags, and fog flags do not change; (10) Ghost Mansion and the Core_Demo play as before.
  - **[Human] Tripwire decision, night of 2026-12-01:** if this checkpoint is not green with `core-graph` 16 and `core-view` 24, drop Steps 3 and 4: leave tasks 21 to 24 unchecked, keep `FEATURES.zoneEditing` `false`, do not merge the Step 3 series, and ship Steps 1 and 2. Add one line to `docs/decision-log.md` (`date | free-space tripwire | Steps 3 and 4 dropped | Step 3 not complete by the night of 2026-12-01`). The final cut is 2026-12-02 noon. Ask the user if questions arise.

- [ ] 23. Step 4: resize (App test only)
  - Scope: design.md Build order, row 4. No App code changes: the rule check already runs for every `area` change. Start only when checkpoint 22 is green and Step 3 was not dropped.
  - [x] 23.1 Write the resize half of P-APP2-14
    - In `model/free-space-judgement.test.ts`:
    - **Property 14: P-APP2-14 (resize half).** For `freeBoardArb` Boards and `gestureResultArb` rectangles: `zoneResizeCommand` from `appFootprints` is accepted; no Node changes; the result differs only in that Zone's `area`; one undo returns a `present` `jsonEqual` to the Board; the `checkMood` report before and after is deeply equal. A resize that leaves a Node outside its Zone gives a rejected step with `future: []` through `judgeZoneStep` (rule (b), Q-F3).
    - **Validates: Requirements 18.1, 18.4, 22.1**
    - Needs: `core-view` 25.1.
    - _Requirements: 18.1, 18.4, 22.1_
    - Done when: `npm run typecheck`, `npm run lint`, and `npm test` exit 0.

- [ ] 24. Checkpoint - Step 4 (all three specs)
  - Run `npm run typecheck`, `npm run lint`, `npm run check:sections`, `npm run check:schema`, `npm test`, `npm run build`, `npm run check:build`. All exit 0 and the Step 0 goldens still pass.
  - **[Human]** Preview: the four corner handles appear on a selected Zone; dragging one resizes it with snapping and a minimum size; the opposite corner stays; an image that would end outside the Zone cancels the resize with the message; one undo per resize; the mood curve is unchanged. Ask the user if questions arise.

- [x] 25. Decision records
  - [x] 25.1 Record exceptions, droppable items, fallbacks, and lessons
    - Confirm that `docs/decision-log.md` holds a line for each exception of this file: the golden file (15.1), the `onSelect` split (17.8), the controller import-rule text (19.5), each flag flip (17.10, 19.7, 21.9), the Step 3 sub-branch decision (checkpoint 20), the tripwire outcome (checkpoint 22), each droppable item taken (D10: R-APP2-18.8, R-APP2-19.2, and the core items listed in `core-view` Notes), and the new sensor-test blocks. Add the missing lines. If `FALLBACK.straightLine` was applied, add its line. Confirm `FALLBACK.brightnessOnly` and `FALLBACK.straightLine` are `false` in `fallback.ts`. Add one line to `.kiro/steering/lessons.md` for each lesson of the day (`date | type | what happened | fix`). If a step was dropped, delete its dead code in the same change. If nothing was dropped or no lesson was found, add no line and say so in the checkpoint report.
    - _Requirements: 24.3, 24.4_
    - Done when: `npm run check:sections` exits 0.

- [x] 26. Verification gate for the amendment (human approves; the agent must not mark this done)
  - Scope: tasks 15 to 25. This is the last of the three gates (`core-graph` 17, `core-view` 28, then this one). If the tripwire fired, the scope is Steps 0 to 2 only (tasks 15 to 20) and every item below that names a Zone gesture is marked not applicable in the decision log. **Exception to unit-approval step 3.2 (log it):** because `main` is deployed on every push and the work must stay off `main` until the gate, the gate is approved on the local preview first, then the human merges, and the public-URL check is done after the merge with a revert plan.
  - **[Agent]** Run `npm test`, `npm run typecheck`, `npm run lint`, `npm run check:sections`, `npm run check:schema`, `npm run build`, `npm run check:build`; report each result and the test counts (test files, tests passed, property tests P-APP2-1 to P-APP2-17, and P-GRAPH-15 to P-GRAPH-19 and P-VIEW-15 to P-VIEW-19 of the other two specs).
  - **[Agent]** Confirm the name test (R-FND-10.15) shows no Moodwalk name under `core/` (the names `solid-box` and `solid-wall` and every free-space text live only under `apps/moodwalk/`); confirm `git diff main -- apps/ghost-mansion` shows only the `ControlsSelection` line made by `core-view` 23.13 (this check applies only if Step 3 ships; on the tripwire the diff is empty), `git diff main --stat` shows no new dependency in `package.json` and `package-lock.json`, and no change to a Scenario_File or a golden file after Step 0; confirm `docs/decision-log.md` holds the lines of the tasks named in task 25.1. Report any missing line.
  - **[Agent: reviewer]** Check requirement coverage (R-APP2-17 to R-APP2-24 and P-APP2-13 to P-APP2-17 each have a task and a test or a gate item); the core/app boundary (no Moodwalk word in `core/`, no import of `core/view/demo/`, `core/view/scene/`, or a test file; the import limits of `controller.ts` and `browser/` that lint does not enforce, read file by file, including that every value import of `controller.ts` from `core/view/` lies under `helpers/`); no import cycle between `commands.ts`, `layout.ts`, and `free-space.ts`; no `Date`, `Math.random`, `fetch`, `XMLHttpRequest`, DOM global in `apps/moodwalk/model/`, no `innerHTML`, no browser storage, no AI (R-APP2-22.4, S-APP2-9); a Solid_Node never reaches the Image_Store or `browser/images.ts` (R-APP2-20.3); typed elevation accepts finite numbers only (S-APP2-10); every new text is `{ en, ja }` and fictional (S-APP2-11); no dead code from a dropped step; `FEATURES` flags match the shipped steps; the global execution order was followed, the bundled-data blocks and the decision-log appends obey the shared-file rules. Report READY or NOT-READY with findings.
  - **[Human]** Preview checklist (desktop Chrome or Edge, `npm run build` then `npx vite preview` at `/SpatialCore/moodwalk/`): the items of checkpoint 18 and checkpoint 20, and the items of checkpoint 22 when Step 3 shipped, plus the 3D checks of `core-view` task 28, done here in the same sitting (core-view 28 has no separate 3D pass). **Frame budget and speed (R-VIEW-32.5, R-APP2-23.4, not tasks; measured only here, once; the quick 50-solid measurement at checkpoint 18 is the early warning):** build a board with 50 images and 50 solids (add 40 images until the limit message, then 50 boxes and walls); with the browser's frame statistics, orbit and drag for 10 seconds and confirm a median frame time of at most 16.7 ms; with the Performance panel, move one Zone with its content and confirm that the work after the edit (Mood_Curve, Shift_Check, Mood_Effects) takes at most 100 ms. Record the values, the machine, and the browser version in `docs/decision-log.md`. If the median is above 16.7 ms, ask the human which fallback of the core-view "Frame budget" list to take, take none without an answer, and measure again after each step.
  - **[Human]** Approve the three gates in this one session and add three lines to `docs/decision-log.md`, one per gate in the order `core-graph` 17, `core-view` 28, `app-moodwalk` 26 (date / Unit / what was checked / result). Then merge `feature/moodwalk-free-space` into `main` (the agent does not push or merge).
  - **[Agent]** After the merge: confirm that the GitHub Actions "Deploy" run for the merge commit succeeded and report the run and the commit.
  - **[Human]** Post-merge Public_URL checklist (this is the only place where "the public URL still works" is verified for the whole amendment, and it also covers the `core-graph` and `core-view` gates; run after the deploy): (1) the Top_Page link opens `/SpatialCore/moodwalk/` and the Demo_Board shows with "Start walkthrough" visible; (2) the 60-second route: record the time from opening the URL to the end of the walk in `docs/decision-log.md`, at most 60 seconds (R-APP2-13.4); (3) one box, one Zone move or one elevation change (as shipped) works and undoes in one step; (4) with DevTools Network (cache disabled, full reload, a walkthrough) every request goes to `https://seimu1207.github.io` and adding a solid or moving a Zone makes no request (S-APP2-9); (5) reload shows the Demo_Board again (R-APP2-17.6); (6) Ghost Mansion and the Core_Demo open and play as before. **If any check fails:** revert the merge commit on `main` with `git revert` (no force push), push, wait for the deploy, and log the result; the branch stays open.
  - **[Human]** Add one line to `docs/decision-log.md` for the public-URL check (date / Unit / what was checked / result). Any Vibe polish happens only after this approval, only if the human asks, and is time-boxed (00-scope.md).
  - _Requirements: 13.4, 17.4, 17.6, 18.1, 18.3, 19.1, 19.2, 20.1, 20.4, 20.8, 21.4, 22.1, 22.4, 23.1, 23.4, 24.1, 24.2, 24.5, S-APP2-9, S-APP2-10, S-APP2-11_

### Notes (amendment 2026-11-27)

- **Files touched by more than one task, kept in different waves:** `model/arbitraries.ts` (17.7, 19.2, 21.5), `model/free-space.ts` (17.8 `restoreHistory`, 19.1, 21.1, 21.2), `model/free-space.test.ts` (17.8, 19.1, 21.1, 21.2, 21.4), `model/free-space-judgement.test.ts` (17.7, 19.4, 21.5, 23.1), `model/commands.ts` and `commands.test.ts` (17.4, 21.2, 21.4), `model/controls.ts` and `controls.test.ts` (17.5, 19.3), `model/layout.ts` and `layout.test.ts` (15.1, 17.3, 21.3), `model/walk.test.ts` (19.2, 21.5), `model/board-data.test.ts` (17.4, 17.7, 21.5), `model/solids.test.ts` (17.2, 17.7), `controller.ts` and `controller.test.ts` (17.8, 17.11, 19.5, 21.6, 21.10), `ui.ts` (17.9, 19.6), `main.ts` (17.9, 19.6, 21.7), `text.ts` (17.6, 19.3, 21.6), `model/features.ts` (17.1, 17.10, 19.7, 21.9), `scripts/sensors/bundled-data.test.ts` (15.2, 21.8, and the blocks of the other two specs; order and rules in "Shared-file rules" at the top of this section), `docs/decision-log.md` (append-only, one line at a time, at the end of the file).
- The `app-moodwalk` model scope (`app-moodwalk-model`) allows `core/model/*` and `core/view/helpers/*`; the new model files import `effective-footprints.ts`, `zone-rect.ts`, `zone-move.ts`, `zone-resize.ts`, `zone-elevation.ts`, `camera-path.ts`, and `settings-schema.ts` from helpers only. No sensor change is planned (design.md "Sensors").
- Property to task map: P-APP2-13 → 17.7 (solid half), 21.5 (area half); P-APP2-14 → 19.4 (elevation), 21.5 (move), 23.1 (resize); P-APP2-15 → 19.2 (elevation), 21.5 (areas); P-APP2-16 → 21.1, 21.2, 21.4; P-APP2-17 → 17.7 (solid), 19.4 (elevation), 21.5 (area).
- Safety map: S-APP2-9 → 17.2, 17.6, gate reviewer, gate item (4); S-APP2-10 → 19.1, 19.5; S-APP2-11 → 17.6, 19.3, 21.6, gate reviewer.
- **Droppable on their own (D10), in this order:** R-APP2-18.8 (task 21.2), R-APP2-19.2 (the numeric field: tasks 19.1, 19.3 part, 19.5 part, 19.6; the command helper stays), and the core items listed in the `core-view` Notes. The tripwire acts first.
- Out of scope, so no task: non-rectangular or stacked Zones, camera collision, multi-select, storage and export, any AI (requirements.md "Out of scope"), a Q-F11 change to image drag, a Core_Demo or Ghost Mansion change other than the one type line.

### Task Dependency Graph (amendment 2026-11-27)

The waves 26 to 56 of the amendment (tasks 15.1 to 26) are part of the single Task Dependency Graph above (the one JSON block the validator reads); waves 0 to 25 are unchanged. No second JSON block exists. Tasks of the other two specs are ordered by the global execution order at the top of this section and by the "Needs:" lines. Wave notes: 21.5 runs before 21.4 (21.4 needs the generators of 21.5); 17.11 runs before 17.9; 21.10 runs after 21.6.

## Amendment 2026-12-01 (zone focus) tasks

Scope: the approved amendment "Amendment 2026-12-01 (zone focus)" in `requirements.md` (R-APP2-25, P-APP2-18, the rewordings of R-APP2-25.3.4, 25.3.7, P-APP2-18) and its design section of the same date in `design.md`, including deviations D-A1, D-A2, D-A4. It depends on `core-view` tasks 29 to 31 (`moveCamera`, core change C5). Numbering continues the file: tasks 27 to 32.

Conventions for the tasks below (the conventions at the top of this file also apply):
- Requirement IDs `X.Y` mean R-APP2-X.Y. `R-VIEW-33.Y` belongs to `core-view`.
- Tests and property tests run when a task is completed, not on each save; `npm run lint` and `npm run typecheck` must pass at every task. P-APP2-18 is one fast-check test named with its ID, `numRuns` of at least 100, with the tag comment `// Feature: app-moodwalk, Property 18: focus pose`.
- Branch: `feature/moodwalk-zone-focus` (see the `core-view` amendment tasks). The free-space work is on `main` (merge 59d1e53), so the symbols the design uses (`appFootprints`, `isSolidType`, `solid-shape.tsx`, `SOLID_BASE_SIZE`) exist before the branch starts. The agent does not commit, push, or merge. No validator script exists in this repository (checked 2026-12-01); the Needs lines are the dependency record, and the Task Dependency Graph above is not changed.
- `apps/moodwalk/model/focus.ts` imports only `layout.ts`, `solids.ts`, and types. It uses no DOM, no `Date`, and no randomness. The import rule of `controller.ts` still holds.
- No AI, no network request, no storage in any new code (S-APP2-9).

### Task 27: the focus geometry

- [x] 27. The focus pose (R-APP2-25.3, 25.6; D-A1, D-A2, D-A4)
  - [x] 27.1 Write `apps/moodwalk/model/focus.ts` with `zoneTop(nodes, elevation)` and `zoneFocus(footprint, elevation, top, aspect)` as in the design (constants `FOCUS_PITCH`, `FOCUS_CONE`, `FAR_LIMIT`, `MAX_SIDE`, `NEAR_MARGIN`, `MIN_ASPECT`; steps 1 to 7; refusals `too-large`, `no-fit`, `no-footprint`). Example tests in `focus.test.ts`: an 8 × 4 Zone at elevation 0 with no Nodes; a 2 × 2 Zone at elevation 1.5 with Nodes up to height 4.5 and one Node rotated; a width of 100.5 refused; a width of exactly 100 allowed; a scaled Node that puts a corner past 400 refused `no-fit`.
    - _Requirements: 25.3.1 to 25.3.7_
    - Done when: `npx vitest run apps/moodwalk/model/focus.test.ts` passes.
  - [x] 27.2 Check the drawn sizes that D-A1 uses: read `core/view/scene/node-panel.tsx` (the image panel box 1.6 × 1.2 × 0.02 per unit of `scale`) and `core/view/scene/solid-shape.tsx` (`SOLID_BASE_SIZE` 1 per unit of `scale`). If a constant differs, stop and ask the human before changing D-A1, and write the decision-log line. If the constants match, write one decision-log line that says so.
    - _Requirements: 25.3.4_
    - _Needs: none. Run this task before 27.1; a mismatch blocks 27.1 until the human decides._
    - Done when: the decision-log line is written, and the constants used in `zoneTop` match the two files.
  - [x] 27.3 Property test P-APP2-18 in `focus.test.ts` with the domain of the design amendment (D-A4): 0 to 100 Nodes, `position.y` in [e, e + 30], `scale` in [0.2, 3] per axis, any rotation, `aspect` in [0.8, 3], widths and depths in (0, 200) with larger side at most 100, centres within ±100, `elevation` within ±10. The result is `ok` with `fits` true and satisfies criteria 1 to 5 of R-APP2-25.3 (computed from the corners, the cone angles, and the corner distances). The same input gives the same pose.
    - _Requirements: 25.3, 25.6_
    - _Needs: 27.1._
    - Done when: the property passes with `numRuns` of at least 100.

### Task 28: text and the control

- [x] 28. The label, the messages, and the `focusZone` control (R-APP2-25.1, 25.5)
  - [x] 28.1 Add to `text.ts` the label `focusTarget` and the messages `msgFocusTooLarge(label)`, `msgFocusNoFit`, `msgFocusFailed`, `msgFocusNarrow`, each with `en` and `ja` as in the design (the Japanese text is a draft). Extend `text.test.ts`.
    - _Requirements: 25.1, 25.3.6, 25.3.7_
    - Done when: `npx vitest run apps/moodwalk/text.test.ts` passes.
  - [x] 28.2 Add `focusZone` to the `ControlId` union and `CONTROL_IDS` in `model/controls.ts`, and set it in `controlsFor`: enabled when the walk is not `playing` or `paused`, the Board is not `busy`, and `hasTarget` is true. Add the truth-table rows to `controls.test.ts`.
    - _Requirements: 25.5_
    - Done when: `npx vitest run apps/moodwalk/model/controls.test.ts` passes.

### Task 29: the controller

- [x] 29. `focusTarget` in the controller (R-APP2-25.2, 25.3.6, 25.4, 25.5, 12.6)
  - [x] 29.1 Add `moveCamera` to the `ViewPort` pick in `controller.ts`, and write `focusTarget(aspect: number)` as in the design (no `runPending`, no `execute`; `finished` sets the controller walk to `idle`; too-large, no-fit, and no-footprint set the matching message; `fits` false sets the narrow message and still moves). Example tests in `controller.test.ts`: the call receives the computed pose; a refusal calls nothing; `playing` calls nothing; the History, the Undo stack, and `marker` are unchanged; an aspect of 0.5 moves and shows the narrow message.
    - _Requirements: 25.2, 25.3.6, 25.4, 25.5, 12.6_
    - _Needs: 27.2, 28.1, 28.2, and `core-view` 31.2._
    - Done when: `npx vitest run apps/moodwalk/controller.test.ts` passes.

### Task 30: the button and the wiring

- [x] 30. The button and the aspect (R-APP2-25.1, 25.7)
  - [x] 30.1 Add the button in `ui.ts` next to the target Zone chooser, with the label `focusTarget`, disabled when `controls.focusZone` is false, and calling `actions.focusTarget()` with no argument. In `main.ts`, supply `focusTarget: () => controller.focusTarget(host.clientWidth / Math.max(1, host.clientHeight))` with `host` the View_Host element. Text through `textContent`.
    - _Requirements: 25.1, 25.7_
    - _Needs: 29.1._
    - Done when: `npm run typecheck` and `npm run lint` exit 0, and `npm run build` exits 0.
  - [x] 30.2 Check by search that `focus.ts`, `controller.ts` (the new code), `ui.ts` (the new code), and `main.ts` (the new code) contain no `fetch`, `XMLHttpRequest`, `localStorage`, `indexedDB`, `Date`, or `Math.random`, and that `controller.ts` imports from `core/view/` only from `helpers/` (value imports) and `start-view.tsx` (type imports).
    - _Requirements: 25.6, 25.7_
    - _Needs: 30.1._
    - Done when: the search result is recorded in the decision-log line of task 31.

### Task 31: automated checkpoint

- [x] 31. Automated checkpoint of the app part
  - Run `npm test`, `npm run typecheck`, `npm run lint`, `npm run check:sections`, `npm run check:schema`, `npm run build`, and `npm run check:build`. Report each result and the counts (test files, tests passed, P-APP2-18 included, and the P-APP2-1 to P-APP2-17 and P-VIEW-20 still passing).
  - Ask the `reviewer` agent to check requirement coverage of R-APP2-25 and P-APP2-18, the import rules, and the boundary (no app word under `core/`).
  - Done when: every command exits 0 and the reviewer reports READY. Record one line in `docs/decision-log.md`.
  - _Needs: 27.2, 27.3, 28.1, 28.2, 29.1, 30.1, 30.2._

### Task 32: human verification gate

- [x] 32. Verification gate (the human checks; the agent must not mark this done)
  - **[Agent]** Build the branch with `npm run build` and serve it with `npx vite preview` at `/SpatialCore/moodwalk/`. Report the URL.
  - **[Human]** Preview checklist (desktop Chrome or Edge): the button is next to the target Zone chooser and is disabled during a walkthrough; the camera reaches the target Zone in about 0.6 s, with the Zone and its images in view, at the front and at the back of the route; a Zone at the back can be focused, and an image in it can be selected and moved; a narrow window shows the narrow message and still moves; a Zone larger than 100 units shows the too-large message naming it and the camera does not move; a tall Zone shows the no-fit message; Undo and Redo are unchanged by the focus; the Japanese messages read correctly.
  - **[Human]** Approve, and add one line to `docs/decision-log.md`: `date | app-moodwalk 32 (verification gate, zone focus) | what was checked | result`. Then the human merges `feature/moodwalk-zone-focus` into `main`.
  - **[Agent]** After the merge: confirm that the GitHub Actions deploy for the merge commit succeeded and report the run.
  - **[Human]** Post-merge Public_URL check: the Demo_Board still shows, the walkthrough still runs within 60 seconds, and the focus works on the Public_URL. Add one decision-log line. If a check fails, revert the merge commit with `git revert` (no force push) and log the result.
  - _Requirements: 25.1 to 25.7, 12.6, 13.4_
  - _Needs: 31._
