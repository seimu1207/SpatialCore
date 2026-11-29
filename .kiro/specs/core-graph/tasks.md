# Implementation Plan: core-graph

## Overview

Language: TypeScript (design.md uses TypeScript). Build order follows design.md: `json.ts`, the placeholder Scenario_Files, `scenario-schema.ts`, `scenario-io.ts` with the shared generators, the Schema_Sensor change, `commands.ts`, `history.ts`, the name-test extension, then the verification gate.

The placeholder Scenario_Files are rewritten in task 2, before the schema changes in task 3. The old schema ignores unknown fields, so they pass both before and after the change. This keeps `npm run check:schema` green after every task.

Conventions for every task:
- Requirement IDs `X.Y` mean R-GRAPH-X.Y. IDs written `R-FND-X.Y` belong to `repo-foundation`. "Design:" names the design.md section used.
- Tests and PBT run only when a task is completed (tech.md). Commands: `npm test`, `npm run typecheck`, `npm run lint`, `npm run check:schema`.
- Every task leaves `tsc --noEmit`, lint, and the schema sensor green. Failing sensors block a change (tech.md).
- Property tests: one test per property, `numRuns` ≥ 100, the test name starts with the property ID (`P-GRAPH-n`), and a tag comment `// Feature: core-graph, Property n: <title>` (design.md Testing Strategy, R-FND-10.5).
- Tests are required by R-GRAPH-10.5 and the repo-foundation convention, so no test sub-task is marked optional.
- Test files sit next to their source (`*.test.ts`). Test files under `core/model/` import nothing from `scripts/`, `three`, or React.
- No file under `core/model/` contains an app-specific name (R-GRAPH-10.2), including comments, test names, and test data.
- Decisions found during a task go into `docs/decision-log.md` as one line: `date | section | decision | reason`.
- Do not commit or push unless the human says so.

## Tasks

- [x] 1. JSON helpers
  - [x] 1.1 Implement `core/model/json.ts`
    - Export `JsonValue`, `JsonObject`, `isPlainObject`, `checkJsonValue` (first fault in a fixed order: keys sorted by code point, arrays by index; cycles reported as a fault; rejects NaN, Infinity, functions, class instances), `compareCodePoints` (walks with `codePointAt`), and `canonicalJson` (sorted keys, 2-space indent, `undefined` values skipped, `-0` written as `0`, one trailing newline, never assigns a `__proto__` key).
    - No imports. No Node.js-only API.
    - Design: File layout, Scenario_Saver (`canonicalJson`, `compareCodePoints`), `checkMetadata`.
    - _Requirements: 1.5, 8.4, 8.8, 8.9, 9.7, 10.6_
    - Done when: `npx tsc --noEmit -p tsconfig.json` and `npm run lint` exit 0.

  - [x] 1.2 Write example tests for `json.ts`
    - In `core/model/json.test.ts`: `compareCodePoints` on an astral character against a BMP character above U+D800; `canonicalJson` layout on a small nested value, `undefined` skipped, `-0` written as `0`, a `__proto__` key written; `checkJsonValue` on a cycle, NaN, a function, a class instance.
    - Tests that must pass: `json.test.ts`.
    - _Requirements: 8.4, 8.8, 8.9, 10.5_

- [x] 2. Placeholder Scenario_Files
  - [x] 2.1 Rewrite the existing placeholder Scenario_Files under `apps/*/scenarios/`
    - Replace the content of each existing placeholder Scenario_File with the saved format from design.md (keys sorted, 2-space indent, one trailing newline): keep `schemaVersion: 1`, `id`, and `title`, and add `"edges": []`, `"nodes": []`, `"zones": []`. Write the file as UTF-8 and keep the Japanese `title.ja` text unchanged.
    - Design: Placeholder Scenario_Files.
    - _Requirements: 9.5, 8.8_
    - Done when: `npm run check:schema` and `npm test` exit 0.

- [x] 3. Scenario_Schema
  - [x] 3.1 Replace the envelope with the leaf schemas in `core/model/scenario-schema.ts`
    - Export `nonBlank`, `localizedTextSchema`, `faceSchema` (with the `requireTextOrImage` check that runs only on plain objects), `edgeSchema`, and `zoneSchema` (`order` integer 0 to `Number.MAX_SAFE_INTEGER`, `elevation` finite, `enclosed` boolean). Remove `ScenarioEnvelope`. Keep the export name `LocalizedText` and the type of `schemaVersion` (`int().min(1)`).
    - Infer all types with `z.infer`. No hand-written type with the same fields.
    - No Node_Type, Edge_Type, or attribute-name list; no `.default(...)`.
    - Design: Scenario_Schema (building blocks, `requireTextOrImage`), Data Models.
    - _Requirements: 3.1, 3.3, 3.4, 3.6, 3.7, 4.1, 4.2, 4.4, 4.6, 4.7, 4.9, 5.1, 5.2, 5.3, 5.5, 5.9, 6.6, 6.8, 9.1, 9.6, 9.7, 10.3_

  - [x] 3.2 Add Node schema and the Metadata and Numeric_Attributes checks
    - In `scenario-schema.ts` add `ValidationError`, `toValidationErrors` (path = `issue.path.map(String).join(".")`), `metadataSchema` (`z.custom` + `checkMetadata` using `checkJsonValue`), `attributesSchema` (`z.custom` + `checkAttributes`: keys sorted by code point, one issue per bad name or value, messages from design.md), `vector3`, `scale3`, and `nodeSchema` (`zone` optional Identifier, `back` optional Face).
    - Do not use `z.record` or `z.json()` for these two fields (design.md: they drop `__proto__`).
    - Design: Scenario_Schema (`checkAttributes`, `checkMetadata`), Validation errors and results.
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9, 2.1, 2.2, 2.3, 2.4, 2.5, 2.7, 2.8, 2.9, 3.2, 3.8, 9.7, 10.3, 10.4_

  - [x] 3.3 Add the Scenario schema, cross-element checks, `validateScenario`, and `changes` schemas
    - In `scenario-schema.ts`: `scenarioSchema` with `nodes`, `edges`, `zones` arrays and the `checkCrossElements` `superRefine` registered with `when: (p) => p.issues.length === 0` (order: duplicate ids per list, Edge `from` then `to`, Node `zone`, duplicate Zone `order`). Export `validateScenario(value)`, the types `Scenario`, `Node`, `Edge`, `Zone`, `Face`, `LocalizedText`, `NumericAttributes`, and `nodeChangesSchema`, `edgeChangesSchema`, `zoneChangesSchema` (`null` clears an optional field; `id` not included).
    - Compare Identifiers exactly with `Map` and `Set`, no trimming, no case change.
    - Design: Scenario_Schema (`checkCrossElements`, `validateScenario`, Changes schemas), Data Models.
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.7, 6.9, 6.10, 6.11, 6.12, 7.8, 9.1, 9.2, 9.6_
    - Done when: `npx tsc --noEmit -p tsconfig.json` and `npm run lint` exit 0.

  - [x] 3.4 Update the sensor tests for the new required lists
    - In `scripts/sensors/schema.test.ts` and `scripts/sensors/schema.cli.test.ts` add `nodes: []`, `edges: []`, `zones: []` to the valid Scenario generators and fixtures so they pass the new schema. Keep the `schemaVersion` generator `fc.integer({ min: 1 })`. Add examples for a missing `nodes`, `edges`, or `zones` list. The sensor code itself changes in task 6.
    - Tests that must pass: `schema.test.ts`, `schema.cli.test.ts`.
    - _Requirements: 6.1, 6.7, 9.5, 10.5_

  - [x] 3.5 Write example tests for `scenario-schema.ts`
    - In `core/model/scenario-schema.test.ts`, one example per criterion that is not covered by a property: 1.6 (two broken Nodes both reported), 1.7, 1.9, 2.4 (`"1"` not converted), 2.5 (message quotes the name), 2.7, 2.8, 3.3, 3.6, 3.7 (`nodes.2.back.text.en`, `nodes.2.front.detail.en`, `nodes.2.front.image`), 4.7, 5.2 (`1.5`, `-1`), 5.3 and 5.5 (`"true"`, `0` as `enclosed`), 6.1 (`schemaVersion` 1 and 7 pass; 0, -1, 1.5, `"1"` fail at `schemaVersion`; three empty lists pass), 6.6, 6.7, 6.8 (plain-string `title`, Zone `label` without `en`), 6.11 (a blank Node `type` plus a dangling Edge reports only the `type` error), a Face `{ detail: … }` with an invalid `detail` reporting both errors, and the same `id` in two different lists passing.
    - Tests that must pass: `scenario-schema.test.ts`.
    - _Requirements: 1.6, 1.7, 1.9, 2.4, 2.5, 2.7, 2.8, 3.3, 3.6, 3.7, 4.7, 5.2, 5.3, 5.5, 6.1, 6.6, 6.7, 6.8, 6.11, 10.5_

- [x] 4. Checkpoint - Ensure all tests pass
  - Run `npm run typecheck`, `npm run lint`, `npm run check:schema`, `npm test`. All exit 0. Ask the user if questions arise.

- [x] 5. Scenario_IO
  - [x] 5.1 Implement `loadScenario` in `core/model/scenario-io.ts`
    - Export `NOT_JSON_MESSAGE`, `NOT_OBJECT_MESSAGE`, `LoadResult`, `loadScenario(text)`: drop one leading U+FEFF; `JSON.parse` in `try` with the fixed parse message (parser text discarded); reject non-object top levels; `validateScenario`; one outer `try` that returns the fixed message `the scenario could not be validated` on an unexpected exception.
    - Design: Scenario_Loader.
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 7.8, 7.9, 7.10, 9.2, 10.6_

  - [x] 5.2 Implement `saveScenario` in `core/model/scenario-io.ts`
    - Export `SaveResult`, `saveScenario(scenario)`: `validateScenario` in `try`; on failure return its errors; on success return `canonicalJson` of the Zod output. The input is only read.
    - Design: Scenario_Saver.
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.6, 8.8, 8.9, 8.10, 9.2, 10.7_

  - [x] 5.3 Create the shared generators in `core/model/arbitraries.ts`
    - Test-only file (not matched by the Vitest `include`, imported by no product module). Export `identifierArb`, `localizedTextArb`, `faceArb`, `attributesArb` (built with `Object.fromEntries`, includes `__proto__`, `constructor`, `prototype`, case and whitespace variants), `metadataArb`, `scenarioArb` (unique ids, valid references, unique Zone `order`, any `schemaVersion` ≥ 1, self-loops, parallel Edges, empty lists), `extraFieldsArb`, and `jsonEqual` (own enumerable keys, `-0` equals `0`, `undefined` equals absent). The command and limit generators are added in tasks 8.3 and 9.2.
    - Design: Shared generators.
    - _Requirements: 10.5, 10.6_

  - [x] 5.4 Write property test for save → load
    - In `core/model/scenario-io.test.ts`.
    - **Property 1: P-GRAPH-1 save → load leaves the content unchanged.** Also assert the input equals a deep copy taken before the call and that `Object.prototype` gained no own key.
    - **Validates: Requirements 1.5, 2.6, 2.9, 3.5, 3.8, 3.9, 4.3, 4.8, 5.6, 5.7, 6.1, 8.5, 8.6**

  - [x] 5.5 Write property test for saved text format
    - In `core/model/scenario-io.test.ts`.
    - **Property 2: P-GRAPH-2 saved text stays valid and stable.** Checks: loads again, ends with exactly one `"\n"`, indent multiple of 2, keys in code point order, save of the loaded Scenario equals the text. The Schema_Sensor parity half is in task 6.3.
    - **Validates: Requirements 8.1, 8.7, 8.8, 9.3**

  - [x] 5.6 Write property test for reference integrity
    - In `core/model/scenario-io.test.ts`.
    - **Property 3: P-GRAPH-3 every reference points to an existing element.** Includes the mutation that replaces one Edge `from`/`to` or Node `zone` with an unknown Identifier and expects the error path.
    - **Validates: Requirements 6.4, 6.5, 6.9, 6.12**

  - [x] 5.7 Write property test for determinism
    - In `core/model/scenario-io.test.ts`.
    - **Property 4: P-GRAPH-4 same input → same result.** Loader on valid, broken, and arbitrary strings (twice, same errors in the same order); saver on a Scenario and on a key-reordered copy.
    - **Validates: Requirements 7.4, 7.8, 8.4, 10.6**

  - [x] 5.8 Write property test for broken scenarios
    - In `core/model/scenario-io.test.ts`.
    - **Property 5: P-GRAPH-5 broken scenarios fail with a Field_Path.** Mutations from the design table; the generator picks only mutations that apply to the generated Scenario.
    - **Validates: Requirements 1.2, 1.3, 1.6, 2.4, 3.4, 4.6, 5.5, 6.3, 6.10, 10.4**

  - [x] 5.9 Write property test for unknown fields
    - In `core/model/scenario-io.test.ts`.
    - **Property 6: P-GRAPH-6 unknown fields are ignored.** Extra fields at every fixed-shape level; load result and saved text are unchanged.
    - **Validates: Requirements 6.2, 7.1, 8.10**

  - [x] 5.10 Write property test for the loader never throwing
    - In `core/model/scenario-io.test.ts`.
    - **Property 7: P-GRAPH-7 the loader never throws.** Inputs: `fc.string()`, `fc.fullUnicodeString()`, `fc.json()`, mutated valid text. Failure has non-empty `errors` and no `scenario` key; unparseable text gives exactly the fixed parse error.
    - **Validates: Requirements 7.2, 7.5, 7.6**

  - [x] 5.11 Write example tests for Scenario_IO
    - In `core/model/scenario-io.test.ts`: 7.2 (fixed message for `""`, `"   "`, `"{"`; no input text in the message), 7.3 (each non-object kind), 7.9 (BOM), 7.10 (repeated key, last wins), 8.2 and 8.3 (NaN, Infinity, -Infinity in `position.x` give a failure equal to `validateScenario`'s errors), 8.9 (`back: undefined` writes no key), `schemaVersion: 7` saved as 7, 10.7 (arguments unchanged on failure paths).
    - Tests that must pass: `scenario-io.test.ts`.
    - _Requirements: 7.2, 7.3, 7.9, 7.10, 8.2, 8.3, 8.9, 6.1, 10.7_

- [x] 6. Schema_Sensor uses the loader
  - [x] 6.1 Change `scripts/sensors/schema.ts`
    - Replace `checkScenarioText` so it calls `loadScenario` and returns `{ ok: true } | { ok: false; errors: ValidationError[] }`. Remove the `kind` and `issues` shape. No file reads, no exits.
    - Design: Schema_Sensor change.
    - _Requirements: 9.2, 9.3_

  - [x] 6.2 Change `scripts/sensors/schema.cli.ts`
    - Print one line per error: `<file>: <path>: <message>`, with `(root)` in place of an empty path (this includes the parse-failure line). Exit codes stay 0, 1, 2 as in R-FND-08; the file is never written.
    - _Requirements: 9.4_

  - [x] 6.3 Update `scripts/sensors/schema.test.ts` and add the parity test
    - Adapt P-FND-4 and P-FND-5 to read `errors` instead of `kind` and `issues`. Add a parity test (name starts with `P-GRAPH-2`, ≥ 100 runs) that checks `checkScenarioText(t)` and `loadScenario(t)` give the same verdict and the same errors for texts from `saveScenario` on `scenarioArb` and for the P-GRAPH-5 mutations. Import generators from `core/model/arbitraries.ts`.
    - **Property 2 (sensor half): P-GRAPH-2 saved text passes the sensor check.** **Validates: Requirements 8.7, 9.3**
    - Tests that must pass: `schema.test.ts`.
    - _Requirements: 8.7, 9.3, 10.5_

  - [x] 6.4 Update `scripts/sensors/schema.cli.test.ts`
    - Cases: `<file>: (root): JSON could not be parsed…` for invalid JSON (exit 1), `(root)` line for a non-object top level, `nodes.0.type` line for a nested error, file left unchanged, and the real placeholder files pass (exit 0).
    - Tests that must pass: `schema.cli.test.ts`.
    - _Requirements: 9.4, 9.5, 10.5_

- [x] 7. Checkpoint - Ensure all tests pass
  - Run `npm run typecheck`, `npm run lint`, `npm run check:schema`, `npm test`. All exit 0. Ask the user if questions arise.

- [x] 8. Edit commands
  - [x] 8.1 Implement `editCommandSchema` in `core/model/commands.ts`
    - Export `singleCommandSchema`, `editCommandSchema` (discriminated union on `kind`: add, remove, update for Node, Edge, Zone, plus `batch` with `commands: z.array(singleCommandSchema).min(1)`), `SingleCommand`, `EditCommand`, `ApplyResult`. Reuse `nodeSchema`, `edgeSchema`, `zoneSchema`, the `changes` schemas, and `nonBlank` from `scenario-schema.ts`. Declare no second schema for these elements.
    - Design: Edit commands and the Command_Applier.
    - _Requirements: 11.1, 11.13, 11.16, 11.19, 11.20, 9.1_

  - [x] 8.2 Implement `applyCommand`
    - Steps in design.md: validate the Scenario; parse the command; batch folds `applySingle` in order and stops at the first failure with paths prefixed `commands.<i>.`; `applySingle` builds a new Scenario with spreads, handles `null` clears, returns an error at path `id` for a missing id, then calls `validateScenario` (this gives 11.8). One outer `try` returns one error at path `""` on an unexpected exception. Never writes to its arguments.
    - Design: Edit commands and the Command_Applier.
    - _Requirements: 11.2, 11.3, 11.4, 11.5, 11.6, 11.7, 11.8, 11.9, 11.10, 11.11, 11.12, 11.13, 11.14, 11.15, 11.17, 11.18, 11.19, 11.20, 10.7_

  - [x] 8.3 Add `commandArb` to `core/model/arbitraries.ts`
    - `commandArb(ids)`: every kind, ids from existing and missing pools, `changes` with random subsets and `null` clears, batches of 0 to 4 commands including nested batches. Imports `commands.ts` (test-only file).
    - Design: Shared generators.
    - _Requirements: 10.5_

  - [x] 8.4 Write property test for command effects
    - In `core/model/commands.test.ts`.
    - **Property 14: P-GRAPH-14 each accepted command makes exactly its change.** Compare with a reference model computed in the test.
    - **Validates: Requirements 11.2, 11.3, 11.4, 11.5, 11.6, 11.7, 11.9, 11.10**

  - [x] 8.5 Write example tests for `commands.ts`
    - In `core/model/commands.test.ts`: 11.4 (remove a Node with two Edges), 11.8 (paths and message), 11.11 (path `id`), 11.13 (unknown kind, missing `node`), 11.19 (`[]`, missing, string), 11.20 (`commands.1.kind`), 11.17 (clear-`zone`-then-remove-Zone batch succeeds), 11.18 (same two commands in reverse order fail at `commands.0.nodes.<j>.zone`; a batch whose command 1 fails returns only errors prefixed `commands.1.` and command 2 is not applied), 11.14 and 10.7 (arguments unchanged).
    - Tests that must pass: `commands.test.ts`.
    - _Requirements: 11.4, 11.8, 11.11, 11.13, 11.14, 11.17, 11.18, 11.19, 11.20, 10.7_

- [x] 9. History
  - [x] 9.1 Implement `core/model/history.ts`
    - Export `History`, `DEFAULT_HISTORY_LIMIT` (100), `CreateHistoryResult`, `ExecuteResult`, `createHistory(scenario, limit?)` (limit must be a safe integer > 0, else one error at path `limit`), `executeCommand` (on failure returns the input History itself; on success appends to `past`, keeps the newest `limit` entries, clears `future`), `undo`, `redo` (return the input History when empty). `History` is a plain type, not a Zod schema.
    - Design: History.
    - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5, 12.6, 12.7, 12.8, 12.9, 12.10, 12.11_

  - [x] 9.2 Add `limitArb` and `badLimitArb` to `core/model/arbitraries.ts`
    - `limitArb`: `fc.integer({ min: 1, max: 20 })`. `badLimitArb`: `fc.constantFrom(0, -1, 1.5, NaN, Infinity, "3", null)`.
    - _Requirements: 12.10_

  - [x] 9.3 Write property test for valid edits
    - In `core/model/history.test.ts`.
    - **Property 8: P-GRAPH-8 edits keep the Scenario valid.** Up to 10 commands; `validateScenario(present)` succeeds after every step.
    - **Validates: Requirements 11.2, 11.12, 12.2**

  - [x] 9.4 Write property test for undo and redo
    - In `core/model/history.test.ts`.
    - **Property 9: P-GRAPH-9 undo and redo restore states.** Uses `jsonEqual`.
    - **Validates: Requirements 12.2, 12.4, 12.5**

  - [x] 9.5 Write property test for the History limit
    - In `core/model/history.test.ts`.
    - **Property 12: P-GRAPH-12 History never keeps more than `limit` steps.** Includes the reference list of the newest `limit` entries, `badLimitArb` failures at path `limit`, and the default 100.
    - **Validates: Requirements 12.1, 12.2, 12.10, 12.11**

  - [x] 9.6 Write property test for command determinism
    - In `core/model/commands.test.ts` (imports `history.ts`).
    - **Property 10: P-GRAPH-10 same history and command → same result.** Commands from `fc.oneof(commandArb(ids), fc.jsonValue())`; arguments equal their deep copies afterwards; nothing throws.
    - **Validates: Requirements 10.6, 10.7, 11.14, 11.15**

  - [x] 9.7 Write property test for rejected commands
    - In `core/model/commands.test.ts`.
    - **Property 11: P-GRAPH-11 rejected commands change nothing.** `executeCommand` returns the same History reference with the same errors; the failure has no `scenario` key.
    - **Validates: Requirements 11.8, 11.11, 11.12, 11.13, 11.18, 12.3**

  - [x] 9.8 Write property test for batches
    - In `core/model/commands.test.ts`.
    - **Property 13: P-GRAPH-13 a batch equals its commands in sequence, as one step.** Includes the one-entry `past` growth, one undo, and the `commands.<k>.` prefix on failure.
    - **Validates: Requirements 11.17, 11.18, 12.9**

  - [x] 9.9 Write example tests for `history.ts`
    - In `core/model/history.test.ts`: 12.1 (default limit 100), 12.6 and 12.7 (undo and redo at the ends return the input), 12.10 (each bad `limit` value).
    - Tests that must pass: `history.test.ts`.
    - _Requirements: 12.1, 12.6, 12.7, 12.10_

- [x] 10. Boundary name test
  - [x] 10.1 Extend the R-FND-10.15 name test to every file under `core/model/`
    - In `scripts/sensors/repo-rules.test.ts` change the test to run `listFiles` on `core/model/` and pass both each file path and its text to `findAppNames`. The name list is `APP_NAMES` from `repo-rules.ts` plus the folder names under `apps/` read with `readdirSync`. The test must fail if any file under `core/model/` (including tests and `arbitraries.ts`) holds an app name, case-insensitive.
    - Add one line to `docs/decision-log.md`: `date | repo-foundation R-FND-10.15 | test extended to every file under core/model/ | R-GRAPH-10.2`.
    - Design: Name test extension.
    - _Requirements: 10.2_
    - Done when: `npm test` and `npm run lint` exit 0.

- [x] 11. Checkpoint - Ensure all tests pass
  - Run `npm run typecheck`, `npm run lint`, `npm run check:sections`, `npm run check:schema`, `npm test`, `npm run build`, `npm run check:build`. All exit 0. Ask the user if questions arise.

- [x] 12. Verification gate (human approves; the agent must not mark this done)
  - Scope: for this spec the gate is tests, sensors, the reviewer agent, and human approval. The human check on the public URL applies at the end of the whole `core` Unit (after `core-rules` and `core-view`), not here.
  - **[Agent]** Run `npm test`, `npm run typecheck`, `npm run lint`, `npm run check:sections`, `npm run check:schema`, `npm run build`, `npm run check:build`; report each result.
  - **[Agent: reviewer]** Check requirement coverage (R-GRAPH-01 to 12 and P-GRAPH-1 to 14 each have a task and a test), the `core/model` boundary (R-GRAPH-10.1 to 10.4, no app names, no `three`, no `view` or `apps` imports), one schema and inferred types (9.1, 9.6), rotation and Zone fields unused (1.8, 5.8), no propagation meaning (4.5), safety (S-GRAPH-1 to S-GRAPH-6), and test placement (10.5). Report READY or NOT-READY with findings.
  - **[Human]** Approve the spec's result and add one line to `docs/decision-log.md` (date / Unit / what was checked / result).
  - _Requirements: 9.1, 9.3, 9.4, 9.5, 9.6, 10.1, 10.2, 10.3, 10.5_

## Notes

- Tasks 3.4 and 6.3 change the same sensor test file at different times: 3.4 only adds the new lists so tests pass against the new schema; 6.3 adapts them to the new result type.
- `arbitraries.ts` is touched by tasks 5.3, 8.3, and 9.2, in that order. It is not matched by the Vitest `include` pattern.
- P-GRAPH-10, P-GRAPH-11, and P-GRAPH-13 sit in `commands.test.ts` but are scheduled after `history.ts` (task 9) because they also check `executeCommand`.
- Out of scope here: RuleEngine, propagation, Timeline, AIAdapter (`core-rules`), rendering and interaction (`core-view`), and anything in `apps/` apart from the placeholder Scenario_Files.
- Failing sensors block acceptance of a change (tech.md), including during Vibe work.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2", "2.1"] },
    { "id": 2, "tasks": ["3.1"] },
    { "id": 3, "tasks": ["3.2"] },
    { "id": 4, "tasks": ["3.3"] },
    { "id": 5, "tasks": ["3.4", "3.5", "5.3"] },
    { "id": 6, "tasks": ["5.1", "8.1"] },
    { "id": 7, "tasks": ["5.2", "6.1", "8.2"] },
    { "id": 8, "tasks": ["5.4", "6.2", "8.3", "9.1"] },
    { "id": 9, "tasks": ["5.5", "6.3", "6.4", "8.4", "9.2", "9.3"] },
    { "id": 10, "tasks": ["5.6", "8.5", "9.4"] },
    { "id": 11, "tasks": ["5.7", "9.5", "9.6"] },
    { "id": 12, "tasks": ["5.8", "9.7", "9.9"] },
    { "id": 13, "tasks": ["5.9", "9.8"] },
    { "id": 14, "tasks": ["5.10"] },
    { "id": 15, "tasks": ["5.11"] },
    { "id": 16, "tasks": ["10.1"] },
    { "id": 17, "tasks": ["13.1"] },
    { "id": 18, "tasks": ["13.2"] },
    { "id": 19, "tasks": ["14"] },
    { "id": 20, "tasks": ["15.1"] },
    { "id": 21, "tasks": ["15.2"] },
    { "id": 22, "tasks": ["15.3", "15.6", "15.7", "15.9"] },
    { "id": 23, "tasks": ["15.4"] },
    { "id": 24, "tasks": ["15.5"] },
    { "id": 25, "tasks": ["15.8"] },
    { "id": 26, "tasks": ["15.10"] },
    { "id": 27, "tasks": ["16"] },
    { "id": 28, "tasks": ["17"] }
  ]
}
```

## Amendment 2026-11-27 (free space) tasks

Scope: the approved amendment "Amendment 2026-11-27 (free space)" in `requirements.md` (R-GRAPH-13 to R-GRAPH-16, P-GRAPH-15 to P-GRAPH-19, S-GRAPH-7, S-GRAPH-8, Decisions Q43 to Q49) and in `design.md` (FG1 to FG9). Branch: `feature/moodwalk-free-space`. Everything here is **Should**. Tasks 1 to 12 above and their `[x]` marks are not changed. New top-level tasks continue at 13.

Build order of the amendment (design.md "Build order and independence"): this spec has work only in **Step 0** (real-data baseline, task 13) and **Step 3** (Zone area, tasks 15 and 16). Steps 1, 2, and 4 need no change in this spec (the `elevation` field and the update Zone command already exist). If the Step 3 tripwire fires (Step 3 not complete by the night of 2026-12-01), tasks 15 and 16 are dropped together with the Step 3 and Step 4 tasks of `core-view` and `app-moodwalk`: they are not merged, and nothing else in this spec changes (Q48, FG8).

Conventions for the tasks below (the conventions at the top of this file also apply):
- Requirement IDs `X.Y` mean R-GRAPH-X.Y. IDs written `R-VIEW-X.Y` or `R-APP2-X.Y` belong to the other two specs. "Design:" names the design.md amendment section used. "Needs:" names tasks of another spec that must be finished first.
- Line numbers and file positions in `requirements.md` and `design.md` are not stable. **Re-search every line number and every symbol name at the start of each task** (for example the exported names of `core/model/` used by task 15.7).
- Lessons from `.kiro/steering/lessons.md` that apply to every task: run lint with `npm run lint`, never `npx eslint` (2026-11-15); write every relative import with its `.ts` extension (2026-11-23); when tasks run in parallel, re-run `npm run lint` after the wave ends before judging a failure (2026-11-16, 2026-11-23); run `npm run build` after any large file write (2026-11-23); compare values through `jsonEqual` or a JSON round trip, and never rely on `structuredClone` of `fc.record` output (2026-11-23); check every clause of the requirement IDs a task names, not only the main path (2026-11-16); mark a task done only after its "Done when" commands exit 0, and leave a failed run not done (2026-11-23).
- The field name `area`, the type `ZoneArea`, and every test name, datum, and comment use only generic words (area, zone, width, depth, member). No file under `core/model/` holds an App_Specific_Name (R-GRAPH-16.2). No test under `core/` reads a file under `apps/` or imports from `apps/` (Q49). Checks against real files live under `scripts/sensors/`.
- Property tests follow the file convention: one test per property, `numRuns` of at least 100, the test name starts with the property ID, and the tag comment is `// Feature: core-graph, Property n: <title>`.
- Every Step of the amendment ends with a checkpoint task: `npm test`, `npm run typecheck`, `npm run lint`, `npm run check:sections`, `npm run check:schema`, `npm run build`, `npm run check:build` all exit 0, and `npm run build` plus `npx vite preview` show the same behaviour as before (the preview is a local server, not a deployed URL). "The public URL still works" can be verified only after the merge to `main`, so a branch checkpoint verifies the build and the preview only; the post-merge Public_URL check is a **[Human]** item of the gate (task 17 here, task 26 in `app-moodwalk`). In this spec the behaviour cannot change: no App writes `area` before the Step 3 tasks of `core-view` and `app-moodwalk` are merged, and the App flag `FEATURES.zoneEditing` stays `false` until then.
- Deployment safety: all work stays on the branch `feature/moodwalk-free-space`. **Step 3 (tasks 15 and 16 here) is built on the mandatory sub-branch `feature/moodwalk-free-space-step3`**, created at the start of Step 3 from the branch after Step 2 is checkpointed (`app-moodwalk` checkpoint 20); the creation is logged in `docs/decision-log.md`. If the tripwire fires, the sub-branch is not merged. The agent does not commit, push, or merge (the human decides). `main` is deployed on every push, so merging to `main` happens only after the verification gate of the three specs (task 17 here, task 28 in `core-view`, task 26 in `app-moodwalk`) is approved.
- Order and shared files: the single numbered global execution order is at the top of the `app-moodwalk` amendment. Shared-file rules: each task adds one `describe` block to `scripts/sensors/bundled-data.test.ts` (never edits another block, never in the same wave as another task that edits the file), and appends to `docs/decision-log.md` one line at a time, at the end of the file, never rewriting earlier lines.
- Decisions and exceptions found during a task go into `docs/decision-log.md` as one line: `date | section | decision | reason`. Lines are appended one task at a time (two tasks of one wave do not write the file at the same moment).

- [x] 13. Step 0: real-data baseline before any code change
  - Scope: this is the first change of the branch. It adds tests and golden files only. It changes no production file and no Scenario_File, so it passes on the unchanged code and fixes what "unchanged" means for R-GRAPH-15.1 and R-GRAPH-15.3.
  - [x] 13.1 Create `scripts/sensors/bundled-data.test.ts` with the Scenario_File checks and the saved-text golden files
    - New file in `scripts/sensors/` (beside `schema.test.ts`; not under `core/`, Q49, FG7). Wrap this task's checks in one `describe` block named `bundled data: Scenario_Files`. Other specs add their own `describe` blocks to the same file in later waves (see Notes); this task owns the file creation and its first block only.
    - For every `apps/*/scenarios/*.json` (found with `readdirSync`): `checkScenarioText` returns ok, `loadScenario` returns a Scenario, and no Zone of that Scenario has an `area` key.
    - Golden texts: for the Ghost Mansion `preset-mansion.json` and the Moodwalk Demo_Board `school-festival-haunted-house.json`, `saveScenario` of the loaded Scenario equals the committed golden file `scripts/sensors/golden/ghost-mansion-scenario.golden.json` and `scripts/sensors/golden/moodwalk-scenario.golden.json`. Create the golden files by running the **unchanged** loader and saver (a throwaway script or test run), never by hand, and delete the throwaway script. Re-search the real file names under `apps/*/scenarios/` first.
    - Design: File-level changes (`bundled-data.test.ts`), Test and generator design (row `bundled-data.test.ts`), FG7.
    - _Requirements: 15.1, 15.2, 15.3_
    - Tests that must pass: `bundled-data.test.ts`.
    - Done when: `npm test`, `npm run typecheck`, and `npm run lint` exit 0 with no production file changed (`git status` lists only new files under `scripts/sensors/`).

  - [x] 13.2 Record the baseline in the decision log
    - Add one line to `docs/decision-log.md`: `date | core-graph amendment 2026-11-27 Step 0 | added scripts/sensors/bundled-data.test.ts and two golden saved-text files under scripts/sensors/golden/ before any code change | R-GRAPH-15.1, R-GRAPH-15.3, Q49`. The line also names the rule for the shared file: this task creates it, and the later blocks are added by other tasks in later waves.
    - _Requirements: 15.1, 15.3_
    - Done when: the line exists and `npm run check:sections` exits 0.

- [x] 14. Checkpoint - Step 0 (core-graph part)
  - Run `npm test`, `npm run typecheck`, `npm run lint`, `npm run check:sections`, `npm run check:schema`, `npm run build`, `npm run check:build`. All exit 0. `npm run build` and `npx vite preview` show no change (no production file changed). The public URL cannot be checked on a branch; that check is the post-merge item of the gate. Ask the user if questions arise.

- [ ] 15. Step 3: Zone area in the Scenario (first piece of Step 3)
  - Scope: design.md "Build order and independence" (row 3, first part). Tasks 15.1 and 15.2 have no dependency on other Step 3 work and are done early on the Step 2 day (2026-11-29), after `app-moodwalk` checkpoint 20, on the sub-branch `feature/moodwalk-free-space-step3` (global order items 43 and 44). This is the first Step 3 file of all three specs: `core-view` task 23.2 and `app-moodwalk` task 21.1 wait for tasks 15.1 and 15.2. Nothing in this task changes `commands.ts`, `history.ts`, `scenario-io.ts`, `json.ts`, or `scripts/sensors/schema.ts` (their paths already cover `area`, see design.md "File-level changes"); a `git diff --stat` that shows one of them is a mistake to check.
  - [ ] 15.1 Add the Zone_Area schema in `core/model/scenario-schema.ts`
    - Re-search `zoneSchema` and `zoneChangesSchema`. Export `zoneAreaSchema` (`x` and `z` as `z.number()`, `width` and `depth` as `z.number().positive()`), add the optional field `area` to `zoneSchema` (FG1: no `superRefine`, no Cross_Element_Check), add `area: zoneAreaSchema.nullable().optional()` to `zoneChangesSchema` (`null` clears; in `zoneSchema` `null` is invalid, FG3), and export `ZoneArea` as `z.infer`. No hand-written type with the same fields. Unknown fields inside `area` are stripped (FG4). No upper limit on `width` and `depth` (FG2, Q-G1). The Scenario_Schema stays defined once.
    - `checkCrossElements` and `CrossInput` do not change. No function of `core/model/` other than the schema file reads `area` (R-GRAPH-16.1).
    - Design: File-level changes (`core/model/scenario-schema.ts`), FG1 to FG5.
    - _Requirements: 13.1, 13.2, 13.3, 13.5, 13.6, 13.7, 14.2, 14.3, 14.6, 15.2, 15.5, 16.2, 16.3, S-GRAPH-7_
    - Done when: `npm run typecheck`, `npm run lint`, `npm test`, and `npm run check:schema` exit 0 (the existing tests and the Step 0 tests pass unchanged).

  - [ ] 15.2 Extend the generators in `core/model/arbitraries.ts`
    - Add `zoneAreaArb` (finite `x` and `z`, positive `width` and `depth`, including negative, zero, fractional, tiny, and large values), an optional `area` key in the Zone record of `scenarioArb` (`requiredKeys` unchanged; about half of the Zones have one), `area` in `singleCommandArb` (`updateZone` `changes` may hold `area` from `fc.oneof(zoneAreaArb, fc.constant(null))`; `addZone` may hold a valid `area`), `badAreaArb(s)` (every mutation of R-GRAPH-13.3 with its expected Field_Paths `zones.<i>.area` and `zones.<i>.area.<field>`), `areaWithExtrasArb`, and `zoneWithMembersArb` (adds 0 to 10 Nodes to one chosen Zone). Build plain objects only (lessons 2026-11-23).
    - These generators also feed the approved properties P-GRAPH-1, 5, 6, 8, 9, 13, and 14, whose statements do not change. Run the whole `npm test`: a failure there is a real finding, so fix the code or a wrong generator and record which.
    - Needs: task 15.1.
    - Design: Test and generator design (Generators).
    - _Requirements: 13.2, 13.3, 14.2, 14.4, 16.2_
    - Done when: `npm run typecheck`, `npm run lint`, and `npm test` exit 0.

  - [ ] 15.3 Write property test for area save → load
    - In `core/model/scenario-io.test.ts`.
    - **Property 15: P-GRAPH-15 area save → load leaves the content unchanged.** On `scenarioArb`, `saveScenario` then `loadScenario`; compare the whole Scenario with `jsonEqual`, and compare `loaded.zones` with `toStrictEqual` against `JSON.parse(JSON.stringify(s)).zones` (so a Zone without `area` has no `area` key). Do not use a whole-Scenario `toStrictEqual` (design.md "Deviations", item 1).
    - **Validates: Requirements 13.2, 13.4, 13.5**
    - _Requirements: 13.2, 13.4, 13.5_

  - [ ] 15.4 Write property test for broken areas and unknown area fields
    - In `core/model/scenario-io.test.ts`.
    - **Property 16: P-GRAPH-16 a broken area fails with a Field_Path; unknown area fields are ignored.** `badAreaArb`: `loadScenario(JSON.stringify(mutated))` fails, the errors contain every expected path, and none of them is a Cross_Element message (`duplicate id`, `no node with id`, `no zone with id`, `duplicate order`). `areaWithExtrasArb`: the loaded Scenario is `jsonEqual` to the one without the extras.
    - **Validates: Requirements 13.3, 6.2, 6.11**
    - _Requirements: 13.3, 6.2, 6.11_

  - [ ] 15.5 Write property test for Scenarios without area
    - In `core/model/scenario-io.test.ts`.
    - **Property 17: P-GRAPH-17 Scenarios without area behave as before.** On `scenarioArb` with `area` removed from every Zone: the saved text parses to an object with no `area` key (searched in the `JSON.parse` output, not in the text, so a metadata value `"area"` does not count), `saveScenario(loadScenario(t))` equals `t`, and the loaded Scenario has no `area` key. This property uses generic generated Scenarios only; the real-file statement is the Step 0 test (task 13.1).
    - **Validates: Requirements 15.1, 15.3**
    - _Requirements: 15.1, 15.3_

  - [ ] 15.6 Write property test for area edits and Zone moves, and extend the reference model of P-GRAPH-14
    - In `core/model/commands.test.ts`.
    - Extend the reference model of the approved **P-GRAPH-14** test (task 8.4) with the `area` rule: a command that gives `area` sets the whole object, `area: null` removes the key, a `changes` without the key keeps `area`, and everything else stays the same. Do not change the test's other cases; this extends the test and does not re-open task 8.4.
    - **Property 18: P-GRAPH-18 an area edit is exact, and a Zone move is one undoable step.** (a) An accepted `updateZone` that sets or clears `area` differs from the input only in that Zone's `area`, compared with a reference built in the test. (b) A `batch` made of one `updateZone` (new `area`) and one `updateNode` (shifted `position`) for each Node of that Zone (from `zoneWithMembersArb`) is accepted, adds exactly one entry to `past`, one `undo` returns a `present` `jsonEqual` to the Scenario before, and the accepted result differs from the input only in that `area` and those positions. (c) A batch with one invalid command at index `k` returns no Scenario and only Field_Paths that start with `commands.<k>.`.
    - **Validates: Requirements 14.1, 14.2, 14.3, 14.4, 14.5**
    - Needs: tasks 15.1 and 15.2.
    - _Requirements: 14.1, 14.2, 14.3, 14.4, 14.5_

  - [ ] 15.7 Write property test that area changes no judgement
    - New file `core/model/rule-engine-area.test.ts`. Re-search the exported names of the Rule_Engine functions in `core/model/` first (design.md lists `evaluateCheckSets`, `evaluateNodeRules`, `evaluateCondition`, the propagation function, `sumAttribute`, `checkSeries`, `checkSeriesList`, `timelineFromZones`, `timelineFromPropagation`) and use the real names.
    - **Property 19: P-GRAPH-19 area changes no judgement.** With `ruleScenarioArb` and `ruleDefinitionArb`, for a chosen Zone build `s2` by setting, changing, or clearing `area`; every function above gives `jsonEqual` results on `s` and `s2` for the same other arguments.
    - **Validates: Requirements 16.1**
    - Needs: tasks 15.1 and 15.2.
    - _Requirements: 16.1, 16.2_

  - [ ] 15.8 Write the example tests
    - In `scenario-schema.test.ts`: `area: {}` gives four errors with the paths `zones.<i>.area.x`, `.z`, `.width`, `.depth`; `width: 0` and a negative `depth` fail; `"1"` is not converted; `area` as `null`, `[]`, `"a"`, `1`, and `true` fail at `zones.<i>.area`. In `commands.test.ts`: `addZone` with `area: null` fails at `zone.area`; `updateZone` with `area: null` on a Zone without `area` is accepted and leaves it without the key; an invalid `area` inside a batch gives `commands.<i>.changes.area.<field>`; removing a Zone that holds `area` removes the area with it (R-GRAPH-14.6); `updateZone` does not move or re-assign any Node (R-GRAPH-14.5). In `scenario-io.test.ts`: `area: undefined` writes no `area` key (R-GRAPH-08.9 extended); `-0` in an `area` is written as `0`; a file with `schemaVersion` 1 and `area` loads, and a Scenario with `area` and `schemaVersion: 7` keeps 7. In `scenario-schema.test.ts` also: a Zone with an unknown key (for example `extra: 1`) loads and the key is not in the result (evidence for R-GRAPH-15.4, checked in 15.10). In `scenario-io.test.ts` also: two Zones with overlapping `area` and a Node outside any Zone's `area` load without error (R-GRAPH-13.6, Q47).
    - Tests that must pass: `scenario-schema.test.ts`, `commands.test.ts`, `scenario-io.test.ts`.
    - _Requirements: 13.3, 13.4, 13.6, 14.2, 14.3, 14.5, 14.6, 15.2, 15.4, S-GRAPH-7_

  - [ ] 15.9 Extend `scripts/sensors/schema.test.ts` and confirm the real-data test
    - In `scripts/sensors/schema.test.ts`: one valid Scenario text with `area` passes `checkScenarioText`; each variant of `badAreaArb` gives the same verdict and the same errors in `checkScenarioText` and `loadScenario` (the existing P-GRAPH-2 parity test with the new generators; name starts with `P-GRAPH-2`). Do not change `scripts/sensors/schema.ts`.
    - Confirm that `bundled-data.test.ts` of task 13.1 passes with no edit to the test or the golden files.
    - Tests that must pass: `schema.test.ts`, `bundled-data.test.ts`.
    - _Requirements: 13.3, 15.1, 15.3, 15.5_

  - [ ] 15.10 Boundary and name checks
    - Search `core/model/` (non-test files) for `area`: only `scenario-schema.ts` may hold it (R-GRAPH-16.1, reviewer item). Run `scripts/sensors/repo-rules.test.ts`; it needs no edit (it already scans every file under `core/model/` for app names, R-GRAPH-16.2). Confirm that no Scenario_File under `apps/` changed and that every Scenario_File still holds `"schemaVersion": 1` (R-GRAPH-15.2). Confirm no new Node field or Node_Type for a solid shape exists in `core/model/` (R-GRAPH-16.4) and that `core/model/` imports nothing from `three`, `core/view`, or `apps/` (R-GRAPH-16.3).
    - R-GRAPH-15.4 (a loader built before this amendment drops `area` silently): confirm that `zoneSchema` is not `.strict()` and has no `.passthrough()`, so an unknown Zone field is removed; the existing unknown-field example test of `scenario-schema.test.ts` (area-like key on a Zone, checked in 15.8) is the evidence, and a line in the task report names it.
    - _Requirements: 15.2, 15.4, 16.1, 16.2, 16.3, 16.4, S-GRAPH-8_
    - Done when: `npm test` and `npm run lint` exit 0 and the searches above give the expected result.

- [ ] 16. Checkpoint - Step 3 (core-graph part)
  - Run `npm run typecheck`, `npm run lint`, `npm run check:sections`, `npm run check:schema`, `npm test`, `npm run build`, `npm run check:build`. All exit 0. The build and the local preview show no change: a Scenario without `area` loads, saves, and edits as before (P-GRAPH-17 and the Step 0 goldens), and no App writes `area` yet. The public URL is checked only after the merge. Ask the user if questions arise.

- [ ] 17. Verification gate for the amendment (human approves; the agent must not mark this done)
  - Scope: this gate covers tasks 13 to 16. It is the first of the three gates (`core-graph`, then `core-view` task 28, then `app-moodwalk` task 26). If the Step 3 tripwire fired, the scope is task 13 only and the gate is a short confirmation that nothing changed.
  - **[Agent]** Run `npm test`, `npm run typecheck`, `npm run lint`, `npm run check:sections`, `npm run check:schema`, `npm run build`, `npm run check:build`; report each result and the test counts (test files, tests passed, property tests P-GRAPH-1 to P-GRAPH-19).
  - **[Agent: reviewer]** Check requirement coverage (R-GRAPH-13 to R-GRAPH-16, P-GRAPH-15 to P-GRAPH-19, S-GRAPH-7, S-GRAPH-8 each have a task and a test), that one schema defines `area` (R-GRAPH-15.5), that no function other than the schema reads `area` (R-GRAPH-16.1), that no App name appears in `core/model/` (R-GRAPH-16.2), that no `core/` test reads `apps/` (Q49), that no Scenario_File or golden file was edited after task 13, and that `schemaVersion` is still 1 everywhere. Report READY or NOT-READY with findings.
  - **[Human]** Approve the result in one session with the other two gates (this gate, then `core-view` 28, then `app-moodwalk` 26) and record three lines in `docs/decision-log.md`, one per gate (date / Unit / what was checked / result), appended in that order. Do not merge to `main` before all three gates are approved.
  - **[Human]** Post-merge Public_URL check: the check of the public URL for the whole amendment is done once, after the merge, with the checklist of `app-moodwalk` task 26 (this exception to unit-approval step 3.2 is logged there). It cannot be done before the merge, because a branch has no deployed URL.
  - _Requirements: 13.1, 13.2, 13.3, 13.4, 14.4, 15.1, 15.2, 15.3, 15.5, 16.1, 16.2_

### Notes (amendment 2026-11-27)

- **Files touched by more than one task, kept in different waves:** `core/model/arbitraries.ts` (15.2 only in this amendment; the approved tasks 5.3, 8.3, 9.2 are done), `core/model/scenario-io.test.ts` (15.3, 15.4, 15.5, 15.8), `core/model/commands.test.ts` (15.6, 15.8), `core/model/scenario-schema.test.ts` (15.8), `scripts/sensors/bundled-data.test.ts` (13.1 here; later blocks by `core-view` 17.1 and 23.12 and by `app-moodwalk` 15.2 and 21.8), `docs/decision-log.md` (13.2, 17, and the lines of other tasks; appended one at a time).
- **Cross-spec ordering (stated again in the table at the top of the `app-moodwalk` amendment):**
  - Task 13.1 finishes before `core-view` task 17.1 (same test file) and before `app-moodwalk` task 15.2.
  - Tasks 15.1 and 15.2 finish before `core-view` tasks 23.2, 23.6, 23.7 (they need the type `Zone.area` and the generators) and before `app-moodwalk` tasks 21.1 and later.
  - Task 15.6 and 15.7 do not block `core-view` or `app-moodwalk`.
  - Task 16 (checkpoint) finishes before `core-view` task 24 and `app-moodwalk` task 21.9 (the flag flip of `zoneEditing`).
- **Cut line:** if the tripwire fires, tasks 15 and 16 stay unmerged and unchecked, and one line goes into `docs/decision-log.md` (`date | free-space tripwire | Steps 3 and 4 dropped | Step 3 not complete by the night of 2026-12-01`). A loader built before this amendment drops `area` silently (R-GRAPH-15.4), so nothing else changes.
- Out of scope, so no task: any overlap or containment rule (the App, Q-F1 to Q-F3), solid shapes (a Theme, `core-view`), non-rectangular or nested Zones, a new Edit_Command kind (Q46), and a `schemaVersion` migration (Q44).

### Task Dependency Graph (amendment 2026-11-27)

The waves 17 to 28 of the amendment (tasks 13.1 to 17) are part of the single Task Dependency Graph above (the one JSON block the validator reads); waves 0 to 16 are unchanged. No second JSON block exists. A task of another spec that must wait for one of these is named in its "Needs:" line and in the global execution order at the top of the `app-moodwalk` amendment.
