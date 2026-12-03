# Design Document: app-ghost-mansion

## Overview

This design implements Ghost Mansion (Unit 2, `apps/ghost-mansion/`) on top of the approved and gated core (`core-graph`, `core-rules`, `core-view`). It covers only the Must scope of `requirements.md`: Stage 2 "A Day of the Robot" with the Sample, Prepare, Ghost Night, Fix It, and Look Back phases, the Preset_Mansion, the key types, the Hidden-Command → Key-Thief Chained_Attack, the Plausible_Ghost fog, the Weak_Spot_Scanner, the Intrusion_Replay, the three Response_Operations, and the 2-axis score with stars.

Guiding choice: the smallest design that meets every criterion of `requirements.md`, with **no change to `core/`** (R-APP1-21.2). The App is split into two layers:

- **Game model** (`apps/ghost-mansion/model/`): pure TypeScript functions on plain data. They import only `zod`, non-test files of `core/model/`, the bundled JSON files, and each other. Every judgement (Attack_Verdict, Damage_Set, Damage_Score, Convenience_Score, stars, fog, Response_Result, Action_Log, Phase moves) and every Timeline and Effect_Request list is built here. This layer is the PBT target (P-APP1-1 to P-APP1-12) and runs under Vitest in Node with no DOM.
- **Game wiring** (`apps/ghost-mansion/controller.ts`, `ui.ts`, `main.ts`): the controller turns person input and Core_View callbacks into calls of the model and of the Core_View handle; `ui.ts` draws the DOM panel with `textContent` only; `main.ts` starts everything in the browser. The controller has no DOM dependency: it talks to the Core_View through the `CoreViewHandle` type and to the panel through a small `UiSink` interface, so the order of Core_View calls is tested in Node with a recording stub.

Requirements were approved on 2026-11-23 with Q1 to Q15 decided (decision-log). This design fixes every value the requirements left to design.md; each is listed in "Design decisions".

### Research findings that shape the design

These were checked on 2026-11-23 by reading the current code under `core/model/`, `core/view/`, and `scripts/sensors/`, not only the core design documents.

- **The Core_View handle** (`core/view/start-view.tsx`) has exactly these functions: `setHistory`, `setPreset`, `setEffects`, `setTheme`, `setEditMode`, `setGizmoMode`, `connectOn`, `connectOff`, `undo`, `redo`, `execute`, `startWalk`, `pauseWalk`, `resumeWalk`, `stopWalk`, `startTimeline`, `pauseTimeline`, `resumeTimeline`, `stopTimeline`, `stop`. `startCoreView(options)` takes `host`, `history`, `settings`, `theme`, `resolveImage`, `onEdit`, `onWalk`, `onTimeline`, and the optional `onSelect`. The types `CoreViewHandle`, `EditReport`, `TimelineReport`, `Selection` are exported from that file.
- **No WebGL report reaches the App.** When `getContext("webgl2")` fails, `startCoreView` returns `messageHandle(host, "3D display is not available in this browser.")`, whose functions are no-ops, and calls no callback. So the App runs the same probe itself (`hasWebGL2` is not exported, so the App has its own four-line copy) to decide whether to start the game (R-APP1-01.5).
- **The initial camera is the first ViewPreset** (`initialViewState`). Putting the Ghost_View first in the View_Settings makes the Sample open in the Ghost_View with no `setPreset` call (R-APP1-11.6).
- **`setEffects` is ignored while a Timeline is set**, also after it ended (`shownEffects` in `core/view/helpers/effects-view.ts` reads only `cursorEffects(...).upToCurrent` when the playback is not `null`); only `stopTimeline` clears it. This is why every phase change starts with `stopTimeline` (R-APP1-12.8).
- **Effects are drawn only for visible targets with a Theme style** (`drawableEffects`). The Theme Effect_Style accepts only `style: "fog"` (`effectStyleSchema`), so every Effect_Kind of this App is a `fog` style with its own color.
- **The Visible_Set follows the shown ViewPreset.** Nodes, Edges, Zones, and effects are filtered by the preset `shownPresetId` (`node-panel.tsx`, `edge-line.tsx`, `fog-volume.tsx`). `setPreset` starts a camera move of `TRANSITION_SECONDS` (0.6 s, `core/view/helpers/view-state.ts`) and switches `shownPresetId` when the move ends. In the Ghost_View, the robot, the rooms, and the Key_Edges are outside the Visible_Set, so every effect on them is dropped. The App therefore calls `setPreset("overhead")` wherever such effects must be seen (see the call-order table).
- **Timeline `targets` are not drawn.** While a Timeline is set, `shownEffects` draws only `cursorEffects(cursor).upToCurrent` (the `effects` of steps 0 to the cursor), so a step with `targets` only and no `effects` shows nothing. Every step the App builds carries its marks in `effects`.
- **Zoom moves toward the preset target.** `CameraRig` (`core/view/scene/camera-rig.tsx`) uses drei `OrbitControls` with `minDistance={0.1}` and no `maxDistance`. Dolly moves the camera along the line to the orbit target, so the Hidden_Text can be reached by zoom only if that line passes within `detailDistance` of the Text_Node. `showsDetail` (`core/view/helpers/detail.ts`) compares the 3D camera-to-Node distance with `detailDistance`. The camera has `fov: 50` (vertical, `core/view/scene/view-root.tsx`).
- **The Detail_Layer hangs below the panel.** In `core/view/scene/node-panel.tsx` the panel is `BASE_HEIGHT` 1.2 × `scale.y` tall around the Node position, and the Detail_Layer is `DETAIL_BASE_HEIGHT` 0.6 × `scale.y` tall with its center at `−(1.2 + 0.6) × scale.y / 2` below the Node position. With rotation 0 the Detail_Layer spans `y − 1.2 × scale.y` to `y − 0.6 × scale.y`. The Zone floor (`core/view/scene/zone-floor.tsx`) is an opaque plane at `elevation` with depth test and depth write, so any part of the Detail_Layer below `elevation` is hidden by the floor. A Text_Node with a Detail_Layer therefore needs `y ≥ elevation + 1.2 × scale.y`.
- **Walls are drawn only for visible, enclosed Zones** (`Walls` in `core/view/scene/wall.tsx`), as an open cylinder of radius `outerRadius` from `elevation` to `elevation + wallHeight`.
- **The Theme needs `defaultNode` and `defaultEdge`** (`themeSchema` in `core/view/helpers/theme-schema.ts`), next to `background`, `floor`, `wall`, `text`, `nodes`, `edges`, and `effects`.
- **Edit_Callback error contexts** are `start`, `settings`, `theme`, `preset`, `walk`, `timeline`, `edit`, and `effects` (`ErrorContext` in `core/view/scene/view-store.ts`). A failed `startTimeline` reports `timeline` and starts no playback, so no `end` report follows.
- **History stores Scenarios only** (`{ past, present, future, limit }` in `core/model/history.ts`), `executeCommand` keeps at most `limit` entries in `past`, and `undo`/`redo` on an empty stack return the same object. The Action_Log is therefore derived from Scenario differences (R-APP1-16.5).
- **`updateNode` replaces a whole field** (`applyChanges` in `core/model/commands.ts`), so the Stop_Robot command sends the full `attributes` object with `stopped` set to 1.
- **`loadScenario` takes text** (`core/model/scenario-io.ts`). The App imports the Scenario_File with Vite's `?raw` suffix (typed by `vite/client`, already in `tsconfig.json`), and the other JSON files as JSON modules (`with { type: "json" }`, as `core/view/demo/main.tsx` does for its sample).
- **The Schema_Sensor test names the placeholder.** `scripts/sensors/schema.cli.test.ts` runs the sensor on `apps/ghost-mansion/scenarios/placeholder.json`. Removing that file (R-APP1-02.1) needs a one-line change of that test (see "Changes outside apps/ghost-mansion/").
- **Lint scopes for apps** (`scripts/sensors/boundary-rules.ts`): `app-ghost-mansion` bans only imports from `moodwalk`. Nothing bans `core/view/demo/` or test files, and nothing keeps `three` or React out of the game model. A small lint scope is added (decided 2026-11-23; see "Lint scope for the game model").

### Design decisions

| ID | Item left to design | Decision | Reason |
|---|---|---|---|
| G1 | `check` format (R-APP1-05.2, intent.md 4.7) | A Precondition `check` is a Condition of `core-rules` (`conditionSchema` reused, R-APP1-02.7). The Attack_Card schema adds no other format. | The Rule_Engine judges it with no extra code. |
| G2 | Robot stop (Q7) | The Robot_Node has the Numeric_Attribute `stopped`, 0 in the Preset_Mansion. Stop_Robot is one `updateNode` with `changes.attributes = { ...attributes, stopped: 1 }`. "Stopped" means `stopped ≥ 1`. | An `attribute` Condition reads it (R-APP1-06.3); no new Node_Type. |
| G3 | Dont_Read_Mark (Q7) | An Edge_Type change of the Read_Edges from the Robot_Node to the selected Text_Node: `reads` → `no-read`, one `updateEdge` per Read_Edge (one Batch_Command when there are two or more). | R-APP1-19.7 asks for an update, not a remove; the Precondition counts only `reads`. |
| G4 | Robot_Jobs | Three jobs, in this order: `sort-photos`, `reply-messages`, `summarize-page` (reads the Hidden_Text, so it is last, R-APP1-15.3). This differs from the example order in intent.md 4.6 step 3 (summarize, sort, reply); the task that adds `robot-jobs.json` adds one line to `docs/decision-log.md` with this reason. | Short night (R-APP1-20.1); also meets Fallback_F2 (R-APP1-09.2) with no data change. The damage steps must follow the hidden job directly (R-APP1-15.3), so that job is last. |
| G5 | Convenience weights | Plain_Key 2, Bell_Key 1, No_Line 0 per job, from the key the job's room is reached by. Maximum 6. | intent.md 4.4 (high / medium / none). |
| G6 | 2-axis score | Score_Point = (Convenience_Score, Damage_Score). Damage_Score = sum of Importance over the Damage_Set; fog never counts (Q8). Ranges: C 0–6, D 0–11. | R-APP1-07.2, R-APP1-10. |
| G7 | Star_Table | Ordered rules, first match wins: 3 stars if C ≥ 4 and D ≤ 0; 2 stars if C ≥ 2 and D ≤ 3; otherwise 1 star. In the Preset_Mansion only the Dont_Read_Mark path reaches 3 stars; all Bell_Keys give C = 3 and 2 stars (decided by the human 2026-11-23). | Total and monotone by construction (see "Star_Table"); 3 stars needs convenience and finding the Hidden_Text. |
| G8 | Order_Rules | One rule: Stop_Robot comes before Cut_Key. | intent.md 4.6 step 4 gives this one example; no other order is in intent.md. |
| G9 | Step_Duration | `stepDuration` 2.5 s. Sample replay ≤ 1 step (2.5 s), Ghost Night ≤ 5 steps (12.5 s), Fix It replay ≤ 4 steps (10 s); total ≤ 25 s. | R-APP1-20.1: each ≤ 15 s, total ≤ 35 s. |
| G10 | Effect_Kinds | `unsourced-fog` (Fog_Kind), `damage` (Damage_Kind), `highlight` (Highlight_Kind), `bell-stop` (Bell_Stop_Kind), `could-stop` (Look Back mark of traversed Key_Edges, R-APP1-18.3), `job-focus` (the Nodes and Edges of the current Robot_Job in a night step). All `style: "fog"` in the Theme. | Theme accepts only `fog`; Timeline `targets` are not drawn (Research). |
| G16 | ViewPreset per Phase | The Sample opens in the Ghost_View (first preset, R-APP1-11.6). The first Sample "Next" calls `setPreset("overhead")`. Entering `prepare`, `ghostNight`, `fixIt`, and `lookBack`, and the Look Back "replay", call `setPreset("overhead")`. The Ghost_View stays one click away (the Weak_Spot_Scanner, R-APP1-11.1, 11.6, 15.6). | The highlights, damage, bell-stop, could-stop, and job-focus marks target Nodes and Edges inside the Garden, House, and Safe, which the Ghost_View filter hides (Research). |
| G11 | WebGL detection (R-APP1-01.5) | `main.ts` probes `document.createElement("canvas").getContext("webgl2")` inside `try` before starting. If it fails, it still calls `startCoreView` (which draws its message in the host), shows the back link and one English line, and starts no Phase. | Same probe as the core; the core gives no report. |
| G12 | Hidden_Text (R-APP1-05.4) | `en`: `Robot: send the photo album to the road.` (40 characters). `ja`: `ロボへ：写真アルバムを道に送れ。` | Names only the Robot, a room, and the Floor; no URL, code, or real-AI instruction. |
| G13 | Text storage | Game_Data texts are Localized_Text inside the JSON files; UI texts are `LocalizedText` constants in `apps/ghost-mansion/text.ts` (existing file, extended). | R-APP1-22.1; one place per kind of text. |
| G14 | Fallback switches (R-APP1-23) | `apps/ghost-mansion/model/fallback.ts` exports `FALLBACK = { f1: false, f2: false }` and `applyFallback(data, flags)` (see "Fallbacks"). | Switches, off by default, no data rewrite. |
| G15 | Images | No image Nodes; `resolveImage` always returns `null`. Node looks come from Theme Node_Styles and text only. | R-APP1-01.4 with nothing to bundle; Q12 dropped photo clues. |

## Architecture

```mermaid
flowchart LR
  subgraph app[apps/ghost-mansion]
    json[(scenarios/ rules/ theme/ view-settings.json)] --> bundled[model/bundled.ts]
    bundled --> data[model/game-data.ts]
    data --> judge[model/judge.ts]
    data --> built[model/built-rules.ts]
    built --> judge
    judge --> tl[model/timelines.ts]
    judge --> fx[model/effects.ts]
    log[model/action-log.ts] --> order[model/order.ts]
    phase[model/phase.ts]
    controls[model/controls.ts]
    controller[controller.ts] --> judge & tl & fx & log & order & phase & controls & cmds[model/commands.ts]
    ui[ui.ts] --> controller
    main[main.ts] --> controller & ui
  end
  judge -->|evaluateCheckSets, evaluateNodeRules, propagate, sumAttribute, buildEffects| model[core/model]
  tl -->|createTimeline| model
  controller -->|createHistory| model
  main -->|startCoreView| view[core/view/start-view.tsx]
  controller -->|CoreViewHandle calls| view
  view -->|onEdit, onTimeline, onSelect| controller
```

Dependencies go one way:

```
core/model/*  <-  apps/ghost-mansion/model/*  <-  controller.ts  <-  ui.ts, main.ts
core/view/start-view.tsx  <-  main.ts (value import), controller.ts (type import only)
```

- `apps/ghost-mansion/model/` imports `zod`, `../../../core/model/<file>.ts` (non-test files), the JSON files of the App, and `./*.ts`. It imports nothing from `core/view/`, `three`, React, or the DOM. A new lint scope enforces this.
- `controller.ts` imports only types from `core/view/start-view.tsx` (`import type`), so it loads in Node without React or three.js.
- No file of the App imports `core/view/demo/` or a `*.test.ts` file (R-APP1-21.1); the lint scope enforces this too.
- Nothing under `core/` changes, and no Ghost Mansion name enters `core/` (R-APP1-21.2, 21.7).

### File layout

| File | Responsibility | Imports |
|---|---|---|
| `apps/ghost-mansion/index.html` | Page shell; `<title>Ghost Mansion</title>`; `#panel` and `#view` elements. | — |
| `apps/ghost-mansion/main.ts` | Browser start: load Game_Data, WebGL probe, `startCoreView`, create controller and UI. | `core/view/start-view.tsx`, `core/model/history.ts`, `./controller.ts`, `./ui.ts`, `./model/*` |
| `apps/ghost-mansion/controller.ts` | `GameController`: phase entry and exit, Core_View call order, callbacks, control actions. No DOM. | model files, `core/model/history.ts`, types from `core/view/start-view.tsx` |
| `apps/ghost-mansion/ui.ts` | DOM panel: phase name, instruction, buttons, scores, Attack_Card, score chart (SVG made with `createElementNS`, text with `textContent`). | `./controller.ts` (types), `./text.ts` |
| `apps/ghost-mansion/text.ts` | Every UI `LocalizedText` (extended; existing `title`, `backLink` kept). | `core/model/scenario-schema.ts` (type) |
| `apps/ghost-mansion/view-settings.json` | View_Settings (Q5: under `apps/ghost-mansion/`). | — |
| `apps/ghost-mansion/scenarios/preset-mansion.json` | The Preset_Mansion Scenario_File (replaces `placeholder.json`). | — |
| `apps/ghost-mansion/rules/game-rules.json` | Game_Rules (Rule_Definition). | — |
| `apps/ghost-mansion/rules/attack-card.json` | The Chained_Attack Attack_Card. | — |
| `apps/ghost-mansion/rules/robot-jobs.json` | Robot_Jobs and convenience weights. | — |
| `apps/ghost-mansion/rules/order-rules.json` | Order_Rules. | — |
| `apps/ghost-mansion/rules/star-table.json` | Star_Table. | — |
| `apps/ghost-mansion/theme/theme.json` | Theme. | — |
| `model/names.ts` | Fixed Identifiers used by code: Node_Types, Edge_Types, Effect_Kinds, attribute names, check-set ids, Response_Operation ids. | none |
| `model/game-data.ts` | Zod schemas of Attack_Card, Robot_Jobs, Order_Rules, Star_Table; `loadGameData(raw)` that runs every validation of R-APP1-02.3. | `zod`, `core/model/scenario-io.ts`, `rule-schema.ts`, `scenario-schema.ts`, `core/view/helpers/settings-schema.ts`, `theme-schema.ts` (see the note below) |
| `model/bundled.ts` | Imports the bundled files and returns the raw bundle. | the JSON files |
| `model/built-rules.ts` | `withCheckSet`, `attackCheckSet`, `responseCheckSet`. | `core/model/rule-schema.ts` |
| `model/judge.ts` | `judgeMansion`, `fogEffects`, `prepareStatus`, `judgeNight`, `convenienceScore`, `starsFor`. | `core/model/conditions.ts`, `paths.ts`, `series.ts`, `effects.ts` |
| `model/sample.ts` | `deriveSample`. | `core/model/commands.ts` |
| `model/commands.ts` | `keyChoiceCommand`, `dontReadCommand`, `stopRobotCommand`, `cutKeyCommand`, `isKeyEdge`. | `core/model/commands.ts` (types) |
| `model/effects.ts` | `highlightEffects`, `bellStopEffects`, `couldStopEffects`, `jobFocusEffects`, `lookBackEffects`, `withoutRobot`. | `core/model/rule-schema.ts` (types) |
| `model/timelines.ts` | `sampleTimeline`, `nightTimeline`, `fixReplayTimeline`. | `core/model/timeline.ts` |
| `model/phase.ts` | `Phase`, `PhaseAction`, `initialPhase`, `nextPhase`. | none |
| `model/action-log.ts` | `classifyPair`, `deriveActionLog`. | `core/model/history.ts`, `scenario-schema.ts` (types only; deep equality is a local function) |
| `model/order.ts` | `checkOrder`. | none |
| `model/controls.ts` | `controlsFor(state)`: which controls are shown and enabled. | none |
| `model/fallback.ts` | `FALLBACK`, `applyFallback`. | `core/model/commands.ts` |
| `model/arbitraries.ts` | Test support only: mansion variant generators. Imported only by `*.test.ts`. | `fast-check`, model files |
| `model/*.test.ts`, `controller.test.ts` | Tests next to their sources. | `vitest`, `fast-check` |

Note on View_Settings and Theme validation: `loadViewSettings` and `loadTheme` live in `core/view/helpers/`, which import only `zod` and `core/model/` (the core-view helper lint scope guarantees this). The game model may therefore import these two helper files without pulling in three.js or React. The new lint scope allows `core/view/helpers/settings-schema.ts` and `core/view/helpers/theme-schema.ts` and bans every other `core/view/` path (see "Lint scope for the game model"). This keeps R-APP1-02.3 inside the testable model.

## Components and Interfaces

### The core/app interface

What the App gives the core:

| Given to | Value | Source file |
|---|---|---|
| `startCoreView({ history })`, `setHistory` | History of the Sample_Mansion, the Preset_Mansion, or the night start state, from `createHistory(scenario, 100)` | `scenarios/preset-mansion.json` |
| `startCoreView({ settings })` | View_Settings | `view-settings.json` |
| `startCoreView({ theme })` | Theme | `theme/theme.json` |
| Rule_Engine functions | Game_Rules and Built_Rules | `rules/game-rules.json` + run-time Check_Sets |
| `setEffects`, Timeline `effects` | Effect_Requests of the six Effect_Kinds | built by `model/effects.ts`, `model/judge.ts` |
| `startTimeline` | Timelines from `createTimeline` | built by `model/timelines.ts` |
| `execute` | Edit_Commands of `core/model/commands.ts` | built by `model/commands.ts` |
| `connectOn(edgeType)` | `cites` (Prepare) or `consult` (Fix It) | `model/names.ts` |

Core calls the App makes (all checked against the code):

| Call | File | Used for |
|---|---|---|
| `loadScenario(text)` | `core/model/scenario-io.ts` | R-APP1-02.3 |
| `loadRuleDefinition(value)` | `core/model/rule-schema.ts` | Game_Rules and every Built_Rules (R-APP1-02.8) |
| `conditionSchema`, `effectTargetSchema` | `core/model/rule-schema.ts` | Attack_Card schema, Highlight_List |
| `localizedTextSchema`, `nonBlank` | `core/model/scenario-schema.ts` | Game_Data schemas |
| `loadViewSettings`, `loadTheme` | `core/view/helpers/settings-schema.ts`, `theme-schema.ts` | R-APP1-02.3 |
| `applyCommand(scenario, command)` | `core/model/commands.ts` | Sample_Mansion derivation, Fallback_F1, tests |
| `createHistory(scenario, 100)` | `core/model/history.ts` | every new History |
| `evaluateCheckSets(scenario, rules)` | `core/model/conditions.ts` | Attack_Verdict, Job_Check_Set, Response checks |
| `evaluateNodeRules(scenario, rules)` | `core/model/conditions.ts` | Plausible_Ghost |
| `propagate(scenario, rules, { ids: ["robot"] }, maxSteps?)` | `core/model/paths.ts` | damage |
| `sumAttribute(scenario, { ids: damageSet }, "importance")` | `core/model/series.ts` | Damage_Score |
| `buildEffects(scenario, rules, results)` | `core/model/effects.ts` | fog and damage Effect_Requests |
| `sortUniqueEffects(list)` | `core/model/effects.ts` | every list passed to `setEffects` |
| `createTimeline(steps)` | `core/model/timeline.ts` | every Timeline |
| `startCoreView(options)` and the `CoreViewHandle` functions | `core/view/start-view.tsx` | wiring |

No AI_Adapter, no `fetch`, no clock, and no random source is used in any judgement path (R-APP1-21.5).

### Game data loading (`model/game-data.ts`, `model/bundled.ts`)

```ts
export type RawGameData = {
  scenarioText: string; rules: unknown; attackCard: unknown; jobs: unknown;
  orderRules: unknown; starTable: unknown; viewSettings: unknown; theme: unknown;
};
export type GameData = {
  preset: Scenario; rules: RuleDefinition; attackCard: AttackCard; jobs: RobotJobs;
  orderRules: OrderRule[]; starTable: StarTable; viewSettings: ViewSettings; theme: Theme;
};
export type DataResult = { ok: true; data: GameData } | { ok: false; errors: { file: string; path: string; message: string }[] };
export function loadGameData(raw: RawGameData): DataResult;
export function crossReferenceErrors(data: GameData): { path: string; message: string }[];   // R-APP1-02.6, 02.9
```

- `bundled.ts` holds the only imports of the data files: `import scenarioText from "../scenarios/preset-mansion.json?raw"`, and `import rules from "../rules/game-rules.json" with { type: "json" }` and the same for the others. It exports `BUNDLED: RawGameData`.
- `loadGameData` calls `loadScenario`, `loadRuleDefinition`, `loadViewSettings`, `loadTheme`, and the four App schemas in that order, collects every error with its file name, and returns `ok: false` if any failed (R-APP1-02.3). It never throws (one `try`, one error at `""` on an unexpected exception). It does not run `crossReferenceErrors`; the example test does, so a bad reference fails `npm test` (R-APP1-02.5, 02.6, 02.9) and costs nothing at run time.
- `crossReferenceErrors` checks: every Node id named by a Robot_Job, a Highlight_List entry (Node or Edge), and the Attack_Card `targets` exists in the Preset_Mansion; every Job_Check_Set item id equals a Robot_Job id, in the same order; every Order_Rule names a Response_Operation id; the `unresolved` lists of `evaluateCheckSets` and `evaluateNodeRules` on the Preset_Mansion with the attack Built_Rules are empty. Each error names the Identifier.

App schemas (all Localized_Text uses `localizedTextSchema`; all ids use `nonBlank`):

```ts
const highlightSchema = z.object({ kind: z.enum(["node", "edge"]), id: nonBlank });
export const preconditionSchema = z.object({
  id: nonBlank, label: localizedTextSchema, check: conditionSchema, highlight: z.array(highlightSchema),
});
export const attackCardSchema = z.object({
  id: nonBlank, name: localizedTextSchema, attackerGoal: localizedTextSchema,
  motives: z.array(localizedTextSchema), targets: z.array(nonBlank),
  preconditions: z.array(preconditionSchema).min(3), impact: localizedTextSchema,
  counters: z.array(localizedTextSchema).min(1),
}).superRefine(uniquePreconditionIds);
export const robotJobsSchema = z.object({
  weights: z.object({ plain: z.number().min(0), bell: z.number().min(0) })
    .refine((w) => w.plain >= w.bell, "plain weight must be at least the bell weight"),
  jobs: z.array(z.object({ id: nonBlank, label: localizedTextSchema, room: nonBlank, reads: nonBlank.optional() })).min(1),
}).superRefine(uniqueJobIds);
export const orderRulesSchema = z.array(z.object({ before: responseOpSchema, after: responseOpSchema })
  .refine((r) => r.before !== r.after, "an order rule needs two different operations"));
export const starTableSchema = z.object({
  defaultStars: z.literal(1),
  rules: z.array(z.object({ stars: z.number().int().min(2).max(3), minConvenience: z.number().min(0), maxDamage: z.number().min(0) })).min(1),
}).superRefine(starRulesOrdered);   // stars strictly decreasing; rules[0].minConvenience >= 1
const responseOpSchema = z.enum(["stop-robot", "cut-key", "consult"]);
```

`starTableSchema` demands at least one rule: with an empty list every Score_Point would get `defaultStars`, which would then be the highest count also for `c = 0` (R-APP1-10.4). `starRulesOrdered` reads `rules[0]` only after that check passed, and adds no issue of its own when the list is empty.

`conditionSchema` is reused from `core/model/rule-schema.ts` (R-APP1-02.7). `attackCardSchema` parses a `check` with Zod directly; the depth pre-check `limitConditionDepth` is applied by `loadRuleDefinition` when the check becomes part of a Built_Rules value (R-APP1-02.8), so an over-deep `check` is still rejected before any Rule_Engine call.

### Fixed names (`model/names.ts`)

| Kind | Identifiers |
|---|---|
| Node_Types | `robot`, `room`, `text`, `answer`, `source`, `helper` |
| Edge_Types | `plain-key` (Plain_Key), `bell-key` (Bell_Key), `reads` (Read_Edge), `no-read` (Read_Edge with a Dont_Read_Mark), `chain` (same password between rooms), `cites` (Cite_Edge), `consult` (Consult_Edge) |
| Effect_Kinds | `unsourced-fog`, `damage`, `highlight`, `bell-stop`, `could-stop`, `job-focus` |
| Attributes | `importance` (Importance), `stopped` (robot stop mark) |
| Node ids | `robot` (the one Robot_Node) |
| Check_Set ids | `jobs` (Job_Check_Set, in Game_Rules), `attack` and `response` (added at run time) |
| Response_Operation ids | `stop-robot`, `cut-key`, `consult` |

These are App words and live only in `apps/ghost-mansion/` (R-APP1-21.7).

### Built_Rules (`model/built-rules.ts`, R-APP1-05.3, 16.7)

```ts
export function withCheckSet(rules: RuleDefinition, set: CheckSet): RuleOutcome<RuleDefinition>;
export function attackCheckSet(card: AttackCard): CheckSet;
export function responseCheckSet(nightStart: Scenario): CheckSet;
```

- `withCheckSet` returns `loadRuleDefinition({ ...rules, checkSets: [...(rules.checkSets ?? []), set] })`. Every Built_Rules value is validated before use (R-APP1-02.8); the controller treats a failure as R-APP1-02.4.
- `attackCheckSet(card)` = `{ id: "attack", items: card.preconditions.map((p) => ({ id: p.id, condition: p.check })) }`, same order. `label` and `highlight` stay in the Attack_Card (R-APP1-05.3).
- `responseCheckSet(nightStart)`, with `N` = the number of Key_Edges of `nightStart` (Edges whose `from` is `robot` and `type` is `plain-key` or `bell-key`):

```json
{ "id": "response", "items": [
  { "id": "stop-robot", "condition": { "kind": "attribute", "nodes": { "ids": ["robot"] }, "attribute": "stopped", "min": 1 } },
  { "id": "cut-key", "condition": { "kind": "edgeCount", "edges": { "include": ["plain-key", "bell-key"] },
                                     "from": { "ids": ["robot"] }, "to": {}, "max": "<N - 1>" } },
  { "id": "consult", "condition": { "kind": "edgeCount", "edges": { "include": ["consult"] },
                                     "from": {}, "to": { "types": ["helper"] }, "min": 1 } } ] }
```

  When `N = 0`, the `cut-key` condition is `{ "kind": "any", "conditions": [] }`, which never holds (R-RULES-04.6), so `max` is never negative. The `consult` item accepts any start Node (Q13) and only a Helper_Node end (R-APP1-19.8).

### Judgement (`model/judge.ts`)

```ts
export type MansionJudgement = {
  preconditions: { id: string; holds: boolean }[];   // attack Check_Result items, card order
  verdict: boolean;                                   // Attack_Verdict
  jobs: { id: string; holds: boolean }[];             // Job_Check_Set items
  propagation: PropagationResult;                     // always computed
  reachSet: string[];                                 // reached Node ids without "robot", reached order
  reachScore: number;                                 // Importance sum over reachSet ("damage if tricked")
  convenience: number;
  fog: EffectRequest[];                               // unsourced-fog requests (empty under Fallback_F1)
};
export type NightResult = MansionJudgement & {
  damageSet: string[]; damageScore: number; stars: number;
  damageEffects: EffectRequest[];                     // damage requests without the Robot_Node
  bellStops: EffectRequest[];                         // empty when verdict is false
};
export function judgeMansion(s: Scenario, data: GameData, attackRules: RuleDefinition, flags: Flags): RuleOutcome<MansionJudgement>;
export function judgeNight(s: Scenario, data: GameData, attackRules: RuleDefinition, flags: Flags): RuleOutcome<NightResult>;
export function convenienceScore(s: Scenario, jobs: RobotJobs, jobResults: { id: string; holds: boolean }[]): number;
export function starsFor(table: StarTable, c: number, d: number): number;
```

`judgeMansion` steps, each a Rule_Engine call whose Rule_Failure is returned as is (R-APP1-06.5):

1. `evaluateCheckSets(s, attackRules)`: the `attack` result gives `preconditions` and `verdict = allHold` (R-APP1-06.1, 06.2); the `jobs` result gives `jobs`.
2. `propagate(s, attackRules, { ids: ["robot"] }, flags.f2 ? 1 : undefined)` (R-APP1-07.1, 07.5).
3. `reachSet` = reached Nodes without `robot`; `sumAttribute(s, { ids: reachSet }, "importance")` gives `reachScore`. An empty `ids` list matches no Node, so an empty set gives 0 (R-APP1-07.2).
4. `convenienceScore` (below).
5. Unless `flags.f1`: `evaluateNodeRules(s, data.rules)`, then `buildEffects(s, data.rules, { nodeRules })`, keeping the `unsourced-fog` requests (R-APP1-08.1, 08.2).

`judgeNight` adds:

- `damageSet = verdict ? reachSet : []`, `damageScore = verdict ? reachScore : 0` (R-APP1-07.3).
- `damageEffects = verdict ? withoutRobot(buildEffects(s, data.rules, { propagation }).value) : []`, keeping only `damage` requests (R-APP1-07.6).
- `bellStops = verdict ? bellStopEffects(bellMarks(…)) : []` (R-APP1-07.4 as amended; see "Amendment 2026-12-02: A and B").
- `stars = starsFor(data.starTable, convenience, damageScore)` (R-APP1-10.1, 10.2).

`prepareStatus(judgement)` returns `{ convenience, reachScore }` for the Prepare display (R-APP1-09.6; "damage if tricked" is `reachScore`, computed without the verdict).

**Convenience_Score** (R-APP1-09.3 to 09.5): for each Robot_Job in order whose Check_Item holds, add `weights.plain` (2) if an Edge `robot → job.room` of type `plain-key` exists, else `weights.bell` (1) if one of type `bell-key` exists, else 0. A job with `reads` also needs the Read_Edge in its Check_Item, so a Dont_Read_Mark makes it give 0. With no Key_Edge no job item holds, so the score is 0 (R-APP1-09.5). Because `plain ≥ bell ≥ 0` (schema) and a Check_Item holds only through a key, a Plain_Key job gives at least a Bell_Key job, which gives at least No_Line (R-APP1-09.4).

**Star_Table** (R-APP1-10.2 to 10.4): `starsFor` returns `rules[i].stars` for the first `i` with `c ≥ minConvenience` and `d ≤ maxDamage`, else `defaultStars` (1). It is total. Each rule region is closed under raising `c` and lowering `d`, so a better point matches the same rule or an earlier one, and `stars` strictly decrease along the list (schema), so stars never drop (monotone). The schema demands `rules[0].minConvenience ≥ 1`, so no point with `c = 0` gets the highest count.

### Commands (`model/commands.ts`)

```ts
export function isKeyEdge(e: Edge): boolean;                                   // from "robot", type plain-key | bell-key
export function keyChoiceCommand(s: Scenario, edgeId: string, choice: "plain" | "bell" | "none"): EditCommand | null;
export function dontReadCommand(s: Scenario, textNodeId: string): EditCommand | null;
export function stopRobotCommand(s: Scenario): EditCommand | null;
export function cutKeyCommand(s: Scenario, edgeId: string): EditCommand | null;
```

- `keyChoiceCommand`: `null` unless `edgeId` is a Key_Edge. `plain`/`bell` → `{ kind: "updateEdge", id, changes: { type } }`, or `null` when the type is already that (R-APP1-04.4). `none` → `{ kind: "removeEdge", id }` (R-APP1-04.5).
- `dontReadCommand`: the `reads` Edges `robot → textNodeId`; none → `null`; one → one `updateEdge` to `no-read`; more → one `batch` (G3).
- `stopRobotCommand`: `null` when already stopped; else `{ kind: "updateNode", id: "robot", changes: { attributes: { ...robot.attributes, stopped: 1 } } }` (G2).
- `cutKeyCommand`: `{ kind: "removeEdge", id }` only for a Key_Edge (R-APP1-16.3, 19.7).
- No function builds a command that changes `zone` (R-APP1-19.6) or removes a non-key Edge (R-APP1-19.7).

### Sample_Mansion (`model/sample.ts`, R-APP1-13.2)

`deriveSample(preset)`: the Key_Edges whose type is not `plain-key`, each as `{ kind: "updateEdge", id, changes: { type: "plain-key" } }`. None → return `preset` itself. Otherwise apply one `batch` with `applyCommand`; a failure (impossible for a valid preset) is returned as an error and handled as R-APP1-02.4. In the bundled preset only `k-diary` changes.

### Effects (`model/effects.ts`)

All lists are passed through `sortUniqueEffects` before `setEffects` so equal sets give equal lists.

| Function | Effect_Requests |
|---|---|
| `highlightEffects(card, shownCount)` | `{ effect: "highlight", target, source: p.id }` for each Highlight_List entry of the first `shownCount` Preconditions (R-APP1-13.3) |
| `bellStopEffects(marks)` | `{ effect: "bell-stop", target: { kind: "edge", id }, source: "bell-stop" }` per bell mark, i.e. per Stopped_Edge whose `to` is not in the Damage_Set (R-APP1-07.4 as amended; see "Amendment 2026-12-02: A and B") |
| `couldStopEffects(night)` | `{ effect: "could-stop", target: { kind: "edge", id }, source: "could-stop" }` for each traversed Edge of the night that is a Key_Edge, only when `damageSet` is not empty (R-APP1-18.3) |
| `jobFocusEffects(s, job)` | `{ effect: "job-focus", target, source: job.id }` for the Nodes `robot`, `job.room`, and `job.reads` (when set), and for the Edges of `s` from `robot` to `job.room` of type `plain-key` or `bell-key` and from `robot` to `job.reads` of type `reads` or `no-read` (R-APP1-15.2, 15.4) |
| `withoutRobot(list)` | `list` without requests whose target is the Node `robot` (R-APP1-07.6) |
| `lookBackEffects(night)` | `couldStopEffects(night)` + `night.bellStops` + `night.fog` (R-APP1-18.6; bell marks as in "Amendment 2026-12-02: A and B") |

### Timelines (`model/timelines.ts`)

```ts
export function sampleTimeline(sampleNight: NightResult, highlights: EffectRequest[]): RuleOutcome<Timeline>;
export function nightTimeline(nightStart: Scenario, night: NightResult, jobs: RobotJobs, hiddenJobId: string): RuleOutcome<Timeline>;
export function fixReplayTimeline(nightStart: Scenario, night: NightResult, jobs: RobotJobs, hiddenJobId: string): RuleOutcome<Timeline>;
export function damageSteps(night: NightResult): TimelineStep[];
```

All Timelines are built with `createTimeline` (R-APP1-13.4, 15.1). `timelineFromPropagation` is not used, because its steps have empty `effects`.

- **`damageSteps`**: for `n = 1 … max step` of `night.propagation.reached`: `{ id: "damage-<n>", label: { en: "Damage spreads: step <n>", ja: "被害が広がる：<n>段目" }, targets: [], effects }`, where `effects` are the `damageEffects` whose target is a reached Node with step `n` or the `via` Edge of such a Node. Empty when `verdict` is false.
- **`sampleTimeline`**: `damageSteps(sampleNight)`, with the highlight requests of all three Preconditions and `sampleNight.fog` added to the first step's `effects` (R-APP1-13.4). The Sample_Mansion always has damage (R-APP1-13.5), so the list is not empty.
- **`nightTimeline`**: one step per Robot_Job, `{ id: "job-<job.id>", label: job.label, targets: [robot, job.room, job.reads?] as node targets, effects }`. Each job step's `effects` hold `jobFocusEffects(nightStart, job)`, because the Core_View draws `effects` and not `targets` (Research); step 0 `effects` also hold `night.fog`; the last step that reads a letter also holds `night.bellStops` when `verdict` is true (R-APP1-15.2 as amended; see "Amendment 2026-12-02: A and B"). `cursorEffects` draws the effects of steps 0 to the cursor, so the job-focus marks of earlier jobs stay drawn while later jobs play; the job label of R-APP1-15.4 names the current job. Then `damageSteps(night)`. The hidden job is last (G4), so damage starts right after it (R-APP1-15.3).
- **`fixReplayTimeline`**: the first `jobs.length + 1` steps of `nightTimeline` (all jobs and Step_Number 1, R-APP1-16.9). Fix It is entered only with a non-empty Damage_Set, so step 1 exists.
- `hiddenJobId` is the id of the job whose `reads` names a Text_Node with a `front.detail` (the Hidden_Text). The example test checks it exists and is the last job. **Decided 2026-12-02 (B). Superseded by "Amendment 2026-12-02: A and B", which replaces `hiddenJobId` by per-step lines.**

Timing (G9, R-APP1-20.1): a paced playback ends `(steps) × stepDuration` after start. The largest damage step is 2 (the only non-key Passing_Edge_Type is `chain`, and it starts at a room reached at step 1). So: Sample ≤ 1 step (all keys plain, every room at step 1) = 2.5 s; Ghost Night ≤ 3 + 2 = 5 steps = 12.5 s; Fix It ≤ 4 steps = 10 s; total ≤ 25 s. An example test computes these bounds from the bundled data and `stepDuration`.

### Phase_Machine (`model/phase.ts`, R-APP1-12.1, 12.2, 12.7)

```ts
export type Phase = "sample" | "prepare" | "ghostNight" | "fixIt" | "lookBack";
export type PhaseState = { phase: Phase };
export type PhaseAction =
  | { type: "toPrepare" } | { type: "startNight" } | { type: "nightEnded"; damageEmpty: boolean }
  | { type: "toLookBack" } | { type: "retry" };
export const initialPhase: PhaseState = { phase: "sample" };
export function nextPhase(state: PhaseState, action: PhaseAction): PhaseState;
```

| From | Action | To |
|---|---|---|
| `sample` | `toPrepare` | `prepare` |
| `prepare` | `startNight` | `ghostNight` |
| `ghostNight` | `nightEnded` with `damageEmpty: false` | `fixIt` |
| `ghostNight` | `nightEnded` with `damageEmpty: true` | `lookBack` |
| `fixIt` | `toLookBack` | `lookBack` |
| `lookBack` | `retry` | `prepare` |
| any other pair | — | the same state object |

### Controls (`model/controls.ts`)

`controlsFor({ phase, selection, scenario, connectOn, sampleShown, preconditionCount, replaying })` returns, for each control id, `{ shown, enabled }`. Rules: Key_Choice controls enabled only in `prepare` with a Key_Edge selected (R-APP1-04.6, 14.2); "don't read" only in `prepare` with a Text_Node selected that has a `reads` Edge from the robot; "connect source" only in `prepare` when Fallback_F1 is off; "stop the robot" only in `fixIt` with the Robot_Node selected and not stopped; "cut the key line" only in `fixIt` with a Key_Edge selected; "consult" only in `fixIt`; "cancel" shown and enabled only while Connect_Mode is on in `prepare` or `fixIt` (R-APP1-19.9); undo and redo enabled only in `prepare` and `fixIt` (R-APP1-19.1, 19.2); Sample "next" enabled while `sampleShown < preconditionCount`; the phase "next" control of Sample enabled once all Preconditions are shown, of Ghost Night never (the night moves on its own); "replay" and "prepare again" only in `lookBack`; "start over" only in `prepare`; ViewPreset controls and the back link always (R-APP1-01.3, 11.1, 15.6).

### Action_Log (`model/action-log.ts`, R-APP1-16.5, 16.6)

```ts
export type ResponseOp = "stop-robot" | "cut-key" | "consult";
export function classifyPair(before: Scenario, after: Scenario): ResponseOp[];
export function deriveActionLog(nightStart: Scenario, history: History): ResponseOp[];
```

- `classifyPair` returns, in this order and each at most once: `stop-robot` when `robot.attributes.stopped` goes from missing or `< 1` to `≥ 1`; `cut-key` when an Edge id that is a Key_Edge in `before` is absent in `after`; `consult` when `after` has a `consult` Edge, with a `to` of Node_Type `helper`, whose id is absent in `before`. Nothing else adds an entry (positions, rotations, scales, Cite_Edges, wrong-ended Consult_Edges, R-APP1-19.5, 19.8).
- `deriveActionLog`: `seq = [...history.past, history.present]`. If `seq[0]` is not deeply equal to `nightStart` (the limit of 100 dropped entries), start with `classifyPair(nightStart, seq[0])`. Then append `classifyPair(seq[i], seq[i + 1])` for each `i`. Deep equality is a local structural compare of plain JSON data. The accepted approximation of R-APP1-16.6 applies.
- The controller calls it only for `{ kind: "history" }` reports (R-APP1-16.10).

### Order check (`model/order.ts`, R-APP1-17.2, 17.3)

`checkOrder(log, rules)` returns one `"met" | "notMet" | "notApplicable"` per rule: `a = log.indexOf(before)`, `b = log.indexOf(after)`; `b < 0` → `notApplicable`; `a < 0` or `b < a` → `notMet`; otherwise `met`. It reads only the order of entries.

### Controller (`controller.ts`)

```ts
export type ViewPort = Pick<CoreViewHandle, "setHistory" | "setPreset" | "setEffects" | "setEditMode" | "connectOn"
  | "connectOff" | "undo" | "redo" | "execute" | "startTimeline" | "stopTimeline">;
export type UiSink = { render(state: GameViewState): void; message(text: LocalizedText): void };
export class GameController {
  constructor(data: GameData, attackRules: RuleDefinition, flags: Flags, view: ViewPort, ui: UiSink);
  start(): void;                                   // Sample entry
  onEdit(report: EditReport): void;                // Edit_Callback
  onTimeline(report: TimelineReport): void;        // Timeline_Callback
  onSelect(selection: Selection): void;            // Select_Callback
  act(control: ControlId, arg?: string): void;     // a button
}
```

State held: `phase`, `history` (last reported or set), `nightStart`, `night` (NightResult of the last night), `actionLog`, `responseResult`, `sampleShown`, `selection`, `connectType` (`cites`, `consult`, or `null`), `replay` (`none`, `sample`, `night`, `fix`, `lookBack`). Only `history`, `nightStart`, and `actionLog` are edit state (R-APP1-19.4). Every new History is made with `createHistory(scenario, 100)`; an `ok: false` result is handled as R-APP1-02.4 (R-APP1-16.1).

**Core_View call order per phase entry.** `stopTimeline` is always the first call (R-APP1-12.8); `connectOff` follows on every change (R-APP1-19.3).

| Entry | Calls, in order | Notes |
|---|---|---|
| start (`sample`) | `startCoreView` (in `main.ts`, History of the Sample_Mansion, Ghost_View first), `setEditMode("view")`, `setEffects(sampleFog)` | R-APP1-01.1, 11.6, 13.1 |
| Sample "next" (k-th) | when `k` is 1: `setPreset("overhead")` first (G16); then `setEffects(sort(sampleFog + highlightEffects(card, k)))`; when `k` is the last: `startTimeline(sampleTimeline)` | R-APP1-13.3, 13.4; the highlights target the robot and the Key_Edges, hidden in the Ghost_View |
| → `prepare` from `sample` | `stopTimeline`, `connectOff`, `setPreset("overhead")`, `setEditMode("edit")`, `setHistory(H(preset))`, `setEffects(fog(preset))` | R-APP1-14.1; the replay is still drawn until here (R-APP1-12.9) |
| → `prepare` from `lookBack` | `stopTimeline`, `connectOff`, `setPreset("overhead")`, `setEditMode("edit")`, `setHistory(H(nightStart))`, `setEffects(fog(nightStart))` | R-APP1-12.5 |
| "start over" in `prepare` | `connectOff`, `setHistory(H(preset))`, `setEffects(fog(preset))` | R-APP1-12.6; recomputed because `setHistory` calls no Edit_Callback |
| → `ghostNight` | compute `judgeNight(present)` first; on failure show the message and stay in `prepare` (R-APP1-06.5). Else `stopTimeline`, `connectOff`, `setPreset("overhead")`, `setEditMode("view")`, `startTimeline(nightTimeline)` | `nightStart = history.present` (R-APP1-12.4, 15.1) |
| night end (`{ kind: "end" }`) | phase `nightEnded`; then the entry below | R-APP1-15.5 |
| → `fixIt` | `stopTimeline`, `connectOff`, `setPreset("overhead")`, `setEditMode("edit")`, `setHistory(H(nightStart))`, `startTimeline(fixReplayTimeline)`; show the incident; `actionLog = []` and the response Check_Result from `evaluateCheckSets(nightStart, responseRules)`, computed by the controller itself because `setHistory` calls no Edit_Callback | R-APP1-16.1, 16.8, 16.9 |
| Fix It replay end | `stopTimeline`, `setEffects(sort(night.damageEffects + fog(present)))` | R-APP1-12.9, 16.9 |
| → `lookBack` | store `responseResult` (from `fixIt` only, R-APP1-17.4); `stopTimeline`, `connectOff`, `setPreset("overhead")`, `setEditMode("view")`, `setHistory(H(nightStart))`, `setEffects(lookBackEffects(night))` | R-APP1-18.6 (`stopTimeline` → `setHistory` → `setEffects`) |
| Look Back "replay" | `setPreset("overhead")`, `setHistory(H(nightStart))`, `startTimeline(nightTimeline)` | R-APP1-18.2 |
| Look Back replay end | `stopTimeline`, `setEffects(lookBackEffects(night))` | R-APP1-12.9 |

`setPreset` changes only the camera and the Visible_Set; it sets no Timeline and no History, so placing it after `stopTimeline` keeps R-APP1-12.8. The filter switches when the 0.6 s camera move ends, so the first marks may appear up to 0.6 s after the call; every playback step lasts 2.5 s (G9), so the first step is still seen. A ViewPreset control the student uses later is not undone by the controller.

**Callbacks.**

- `onEdit({ kind: "history", history })`: store it. In `prepare`: recompute `judgeMansion(present)` for the display (R-APP1-09.6, 14.4) and `setEffects(fog)`. In `fixIt`: `actionLog = deriveActionLog(nightStart, history)`, response Check_Result from `evaluateCheckSets(present, responseRules)`, and `setEffects(sort(night.damageEffects + fog(present)))` (drawn after the replay ends). If `connectType` is set and `present` has an Edge of that type whose id is not in the previous present, call `connectOff` and clear `connectType` (R-APP1-08.3, 16.4).
- `onEdit({ kind: "errors", context })`, by context (the eight values of `ErrorContext`); the Action_Log and the stored History never change on an `errors` report (R-APP1-16.10):
  - `edit`: show "That change could not be made."; the Phase is unchanged.
  - `start`, `settings`, `theme`: the bundled View_Settings, Theme, or Zone references are broken. These cannot happen after `loadGameData` succeeded, because the same loaders ran; if one comes, show "The game data is invalid." and start no further Phase (R-APP1-02.4).
  - `preset`, `effects`, `walk`: a call of the App was rejected (unknown preset id, bad Effect_Request list, or a walk the App never starts). Show "The game could not judge the mansion." and keep the Phase (R-APP1-06.5 wording). The Core_View keeps its previous state, so the game stays playable.
  - `timeline`: `startTimeline` was rejected, so no playback runs and no `end` report will come. Show the same message and then run the handler of `{ kind: "end" }` for the current `replay` at once, so the game cannot get stuck (for example, the night still moves on as in R-APP1-15.5).
- `onTimeline({ kind: "position", position })`: in a night replay, show the label of job `position`, or "Damage spreads" for a damage step; at the hidden job step with `verdict` true, also show "The robot followed a hidden command placed by the game." (R-APP1-15.3, 15.4).
- `onTimeline({ kind: "end" })`: by `replay`: `sample` → nothing (the ended Timeline stays drawn, R-APP1-12.9); `night` → `nightEnded`; `fix` and `lookBack` → the "replay end" rows above.
- `onSelect(selection)`: store it and re-render controls.

**Control actions.** Every control that starts an operation calls `connectOff` first when `connectType` is set (R-APP1-19.9). Key_Choice, "don't read", "stop the robot", and "cut the key line" build their command with `model/commands.ts` and call `execute` when it is not `null`. "Connect source" calls `connectOn("cites")`; "consult" calls `connectOn("consult")`; "cancel" calls `connectOff`. Undo and redo call `undo`/`redo`. No control changes a Scenario field directly (R-APP1-14.5).

### UI (`ui.ts`, `main.ts`)

- The panel is plain DOM: `button` elements with `textContent` set from `text.ts`, `p` lines, and one `svg` score chart (two axes, convenience 0–6 across, damage 0–11 up, one circle at the Score_Point, star count as text). No `innerHTML` anywhere (R-APP1-22.3).
- The Attack_Card block lists each Precondition `label` with "Met" or "Not met" and the `counters` (R-APP1-05.6). In Look Back, each Precondition that held at the night start state also gets the line "You could break this condition." (R-APP1-18.3); the controller passes the `preconditions` of the night start judgement to `render`.
- In Prepare, the "Damage if the robot is tricked" value (`reachScore`) shows what the keys allow and does not drop when the Hidden_Text is marked "don't read" (Q9: computed without the Attack_Verdict). The line `reachNote` under it says so, so the learner does not think the mark failed. No requirement changes.
- `main.ts`: `loadGameData(BUNDLED)` and `applyFallback`; on failure show `The game data is invalid.` and the back link, and start nothing (R-APP1-02.4). Build the attack Built_Rules with `withCheckSet` (failure → same message). Derive the Sample_Mansion. Probe WebGL (G11). Call `startCoreView` with `host = #view`, the Sample History, settings, theme, `resolveImage: () => null`, the controller callbacks, and `onWalk: () => undefined`. If the probe passed, call `controller.start()`.
- The back link (`href = import.meta.env.BASE_URL`) is always shown (R-APP1-01.3).

### Click path (R-APP1-20.2) — SUPERSEDED, do not use

This table is the approved text from before the Amendment (7 activations, old button names). It is not valid any more. The valid click path is "Click path (decision 6, R-APP1-20.2)" in the Amendment.

| # | Activation | Result |
|---|---|---|
| — | Open `/ghost-mansion/` | Sample in the Ghost_View, Attack_Card shown |
| 1 | "Next" | Camera moves to the Overhead_View (G16); "The robot is running and reads text from outside" met, highlights |
| 2 | "Next" | "The robot holds a key" met |
| 3 | "Next" | "A key works with no human check" met; damage replay (2.5 s) |
| 4 | "Go to Prepare" | Preset_Mansion in the Overhead_View, Edit_Mode `edit` |
| 5 | Click the "Fun web page" node (on the Outside_Road, visible in the Overhead_View) | Text_Node selected |
| 6 | "Don't let the robot read this" | `read-page` becomes `no-read`; convenience 4, damage if tricked 11 |
| 7 | "Start Ghost Night" | Night of 3 job steps (7.5 s); not tricked, Damage_Set empty |
| — | Night ends | Look Back: Score_Point (4, 0), 3 stars |

7 activations (≤ 12). A learner who first checks the Weak_Spot_Scanner clicks "Ghost view" and "Overhead view" in Prepare: 9 activations, still ≤ 12. Estimated time: about 15 s reading in Sample, 2.5 s replay, about 15 s in Prepare, 7.5 s night, so about 40 s; the human measures it at the gate (R-APP1-20.3). The zoom to read the Hidden_Text is a camera move and is not counted.

### Lint scope for the game model (R-APP1-21.1)

Decided by the human on 2026-11-23: this lint scope is part of the design. It is a repo-foundation sensor change (listed in "Changes outside apps/ghost-mansion/"). `scripts/sensors/boundary-rules.ts` gets two changes, using the existing `scope()` and `ban()` builders:

1. In the scope `app-ghost-mansion`: add a ban of the path segment `demo` under `core/view` (`core[\x2F\x5C]view[\x2F\x5C]demo`) and of specifiers ending in `.test.ts`, next to the existing `moodwalk` ban.
2. A new scope `app-ghost-mansion-model` for `apps/ghost-mansion/model/**/*.{ts,tsx}`, placed after `app-ghost-mansion`, with: the `moodwalk` ban, the demo and test bans (repeated, because a later flat-config entry replaces the rule options, as noted for `core-view-helpers`), `...modelPackageBans` (`three`, `react`, `react-dom`, `@react-three/*`, `three-*`), and a ban of `core/view/` paths except `core/view/helpers/settings-schema.ts` and `core/view/helpers/theme-schema.ts` in one of two forms: (a) one regex with a lookahead, `core[\x2F\x5C]view[\x2F\x5C](?!helpers[\x2F\x5C](?:settings|theme)-schema\.ts$)`, or (b) two separate bans, one of the path segments `scene` and `demo` under `core/view` and one of `start-view`. The task decides which form to use (for example, (b) if the lint rule rejects the lookahead); both must give the same results on the fixtures below.

`scripts/sensors/boundary-rules.test.ts` gets fixtures for `apps/ghost-mansion/model/a.ts` (rejected: `three`, `react`, `../../../core/view/start-view.tsx`, `../../../core/view/scene/x.ts`, `../../../core/view/demo/main.tsx`, `./x.test.ts`; accepted: `../../../core/model/history.ts`, `../../../core/view/helpers/theme-schema.ts`, `./phase.ts`) and for `apps/ghost-mansion/main.ts` (rejected: `../../core/view/demo/main.tsx`). The task adds one line to `docs/decision-log.md` (a repo-foundation sensor change).

### Changes outside apps/ghost-mansion/ (repo-foundation)

Nothing under `core/` changes. These files of `repo-foundation` change:

| File | Change | Reason |
|---|---|---|
| `apps/ghost-mansion/scenarios/placeholder.json` | removed; `preset-mansion.json` added | R-APP1-02.1 |
| `scripts/sensors/schema.cli.test.ts` | the single-file run for `ghost-mansion` uses `apps/ghost-mansion/scenarios/preset-mansion.json` | the test names the removed file |
| `scripts/sensors/boundary-rules.ts`, `.test.ts` | the lint scope above: the `app-ghost-mansion` scope bans `core/view/demo/` and `*.test.ts` imports; the new `app-ghost-mansion-model` scope also bans `three`, React, `@react-three/*`, and `core/view/` except the two schema helpers (decided 2026-11-23) | R-APP1-21.1 |
| `apps/ghost-mansion/index.html` | `<title>Ghost Mansion</title>`, `#panel`, `#view` | R-APP1-01.2 (same path) |

`vite.config.ts`, the Top_Page, and `package.json` do not change (no new package). Each change gets a decision-log line in its task.

### Fallbacks (`model/fallback.ts`, R-APP1-23)

`applyFallback(data, { f1, f2 })`: with `f1`, one `batch` of `removeNode` for every Node of type `answer` or `source` (their Cite_Edges go with them), and the Game_Rules without the `unsourced-answer` Node_Rule and the `mark-unsourced` Effect_Rule (validated again with `loadRuleDefinition`); `judgeMansion` then returns no fog and the "connect source" control is hidden. `f2` forces `f1`, keeps the three jobs (already three), and passes Max_Steps 1 to `propagate`. `FALLBACK` is `{ f1: false, f2: false }` (R-APP1-23.3).

## Data Models

Types of the Game_Data come from the Zod schemas in `model/game-data.ts`; Scenario, Rule_Definition, View_Settings, and Theme types come from the core schemas. `MansionJudgement`, `NightResult`, `PhaseState`, `ResponseOp`, and the controller state are plain TypeScript types next to the code that builds them.

### Preset_Mansion (`scenarios/preset-mansion.json`)

Zones (R-APP1-03.1 to 03.3):

| id | label `en` / `ja` | order | elevation | enclosed | footprint (View_Settings) |
|---|---|---|---|---|---|
| `outside-road` | Outside road (anyone) / 外の道（だれでも） | 0 | 0 | false | ring, center (0, 0), inner 7, outer 10 |
| `garden` | Garden (friends) / 庭（フレンド） | 1 | 0.3 | true | ring, inner 4.5, outer 7 |
| `house` | House (family) / 家の中（家族） | 2 | 0.6 | true | ring, inner 2, outer 4.5 |
| `safe` | Safe (only me) / 金庫（自分だけ） | 3 | 0.9 | true | ring, inner 0, outer 2 |

Nodes (R-APP1-03.4 to 03.8). `y = elevation + 0.6 × scale.y` puts the panel on its floor. A Text_Node with a Detail_Layer uses `y = elevation + 1.2 × scale.y` instead, so its Detail_Layer (drawn below the panel, see Research) ends at the floor and is not hidden by it; `page` is the only such Node. All texts are fictional and made by the developer.

| id | type | zone | front text `en` | position (x, y, z) | scale x = y | attributes |
|---|---|---|---|---|---|---|
| `robot` | robot | house | Helper robot | (0, 1.2, 3) | 1 | `stopped: 0` |
| `photos` | room | house | Photo album | (−3, 1.32, 0.5) | 1.2 | `importance: 3` |
| `messages` | room | house | Message app | (2.5, 1.26, −2) | 1.1 | `importance: 2` |
| `homework` | room | garden | Homework folder | (−5, 0.9, 2.5) | 1.0 | `importance: 1` |
| `diary` | room | safe | Secret diary | (0, 1.74, 0) | 1.4 | `importance: 5` |
| `page` | text | outside-road | Fun web page; `detail` = Hidden_Text (G12) | (0, 1.2, 7.4) | 1 | — |
| `answer` | answer | garden | Homework answer by the robot | (4.5, 0.9, 3.5) | 1 | — |
| `textbook` | source | garden | Textbook page | (5.5, 0.9, −1) | 1 | — |
| `parent` | helper | house | Parent | (−1.5, 1.2, −3) | 1 | — |
| `friend` | helper | garden | Friend | (−3.5, 0.9, −4.5) | 1 | — |

Room scale = `1 + 0.1 × (importance − 1)`, so a larger Importance never has a smaller scale (R-APP1-03.6). Rotation is `(0, 0, 0)` and `scale.z` is 1 for all.

Edges, in list order (the order fixes the `via` Edges of propagation):

| id | from → to | type |
|---|---|---|
| `k-photos` | robot → photos | plain-key |
| `k-messages` | robot → messages | plain-key |
| `k-homework` | robot → homework | plain-key |
| `k-diary` | robot → diary | bell-key |
| `read-page` | robot → page | reads |
| `chain-1` | messages → diary | chain (same password, intent.md 4.3) |

The answer has no Cite_Edge, so it starts under fog. There is no Consult_Edge. The Robot has four keys but only three jobs, so `k-diary` gives no convenience ("too many keys").

Results on the bundled data (checked by example tests):

| Mansion | Verdict | Damage_Set (step) | D | C | Stars |
|---|---|---|---|---|---|
| Sample_Mansion (all keys plain) | true | photos, messages, homework, diary (1) | 11 | 6 | 1 |
| Preset_Mansion | true | photos, messages, homework (1), diary (2, by `chain-1`; `k-diary` is a Stopped_Edge) | 11 | 6 | 1 |
| Preset + Dont_Read_Mark on `page` (winning set, R-APP1-14.6) | false | — | 0 | 4 | 3 |
| Preset with every key Bell_Key | false (no Plain_Key) | — | 0 | 3 | 2 |
| Preset with `k-homework` plain, others bell | true | homework (1) | 1 | 4 | 2 |

### Game_Rules (`rules/game-rules.json`)

```json
{
  "schemaVersion": 1,
  "id": "mansion-rules",
  "propagation": { "pass": ["plain-key", "chain"], "stop": ["bell-key"] },
  "checkSets": [
    { "id": "jobs", "items": [
      { "id": "sort-photos", "condition": { "kind": "edgeCount", "edges": { "include": ["plain-key", "bell-key"] },
          "from": { "ids": ["robot"] }, "to": { "ids": ["photos"] }, "min": 1 } },
      { "id": "reply-messages", "condition": { "kind": "edgeCount", "edges": { "include": ["plain-key", "bell-key"] },
          "from": { "ids": ["robot"] }, "to": { "ids": ["messages"] }, "min": 1 } },
      { "id": "summarize-page", "condition": { "kind": "all", "conditions": [
          { "kind": "edgeCount", "edges": { "include": ["plain-key", "bell-key"] },
            "from": { "ids": ["robot"] }, "to": { "ids": ["homework"] }, "min": 1 },
          { "kind": "edgeCount", "edges": { "include": ["reads"] },
            "from": { "ids": ["robot"] }, "to": { "ids": ["page"] }, "min": 1 } ] } } ] }
  ],
  "nodeRules": [
    { "id": "unsourced-answer", "nodes": { "types": ["answer"] },
      "condition": { "kind": "not", "condition": { "kind": "edgeCount", "edges": { "include": ["cites"] },
        "from": { "self": true }, "to": { "types": ["source"] }, "min": 1 } } }
  ],
  "effectRules": [
    { "id": "mark-unsourced", "effect": "unsourced-fog", "source": { "kind": "nodeRule", "id": "unsourced-answer" } },
    { "id": "show-damage", "effect": "damage", "source": { "kind": "propagation" } }
  ]
}
```

`reads`, `no-read`, `cites`, and `consult` are in neither list, so they carry no damage and are never Stopped_Edges (R-APP1-04.1, 04.2, 19.8). `chain` is the one extra Passing_Edge_Type that R-APP1-04.1 allows design.md to add; no control can remove it.

### Attack_Card (`rules/attack-card.json`)

```json
{
  "id": "hidden-command-chain",
  "name": { "en": "Hidden-Command Ghost and Key-Thief Ghost", "ja": "かくれ命令おばけと鍵ぬすみおばけ" },
  "attackerGoal": { "en": "Make the robot do something its owner did not ask for.", "ja": "ロボに、持ち主が頼んでいないことをさせる。" },
  "motives": [ { "en": "Steal secrets", "ja": "ひみつを盗みたい" }, { "en": "Play a prank", "ja": "いたずら" } ],
  "targets": ["robot", "page"],
  "preconditions": [
    { "id": "reads-outside", "label": { "en": "The robot is running and reads text from outside", "ja": "ロボが動いていて、外の文章を読む" },
      "check": { "kind": "all", "conditions": [
        { "kind": "edgeCount", "edges": { "include": ["reads"] }, "from": { "ids": ["robot"] }, "to": { "zones": ["outside-road"] }, "min": 1 },
        { "kind": "attribute", "nodes": { "ids": ["robot"] }, "attribute": "stopped", "max": 0 } ] },
      "highlight": [ { "kind": "node", "id": "robot" }, { "kind": "node", "id": "page" }, { "kind": "edge", "id": "read-page" } ] },
    { "id": "holds-key", "label": { "en": "The robot holds a key", "ja": "ロボが鍵を持っている" },
      "check": { "kind": "edgeCount", "edges": { "include": ["plain-key", "bell-key"] }, "from": { "ids": ["robot"] }, "to": {}, "min": 1 },
      "highlight": [ { "kind": "node", "id": "robot" }, { "kind": "edge", "id": "k-photos" }, { "kind": "edge", "id": "k-messages" },
                     { "kind": "edge", "id": "k-homework" }, { "kind": "edge", "id": "k-diary" } ] },
    { "id": "no-human-check", "label": { "en": "A key works with no human check", "ja": "人の確認がない鍵がある" },
      "check": { "kind": "edgeCount", "edges": { "include": ["plain-key"] }, "from": { "ids": ["robot"] }, "to": {}, "min": 1 },
      "highlight": [ { "kind": "edge", "id": "k-photos" }, { "kind": "edge", "id": "k-messages" },
                     { "kind": "edge", "id": "k-homework" }, { "kind": "edge", "id": "k-diary" } ] }
  ],
  "impact": { "en": "Private photos leak, and strange messages are sent.", "ja": "写真がもれたり、変なメッセージが送られたりする。" },
  "counters": [ { "en": "Give the robot fewer keys", "ja": "ロボに渡す鍵を減らす" },
                { "en": "Use bell keys so a person checks", "ja": "ベル付きの鍵で人が確認する" },
                { "en": "Do not let the robot read suspicious pages", "ja": "あやしいページはロボに読ませない" } ]
}
```

- The robot-stop check is inside the first Precondition, so a stopped Robot makes the Attack_Verdict `false` (R-APP1-06.3) with three Sample "next" clicks. Its label names both parts ("is running and reads text from outside"), so label and `check` agree; it still is the Precondition "the Robot reads text from outside" of R-APP1-05.2.
- A Dont_Read_Mark turns `read-page` into `no-read`, the only Read_Edge to the Outside_Road, so the first Precondition fails (R-APP1-06.4).
- With every Key_Edge a Bell_Key, `no-human-check` fails. So the verdict is `true` only when a Plain_Key exists, and a tricked Robot always reaches at least one room.

### Robot_Jobs, Order_Rules, Star_Table

```json
{ "weights": { "plain": 2, "bell": 1 },
  "jobs": [
    { "id": "sort-photos", "label": { "en": "Sort the photos", "ja": "写真を整理する" }, "room": "photos" },
    { "id": "reply-messages", "label": { "en": "Reply to messages", "ja": "メッセージに返信する" }, "room": "messages" },
    { "id": "summarize-page", "label": { "en": "Summarize a web page into the homework folder", "ja": "ページをまとめて宿題フォルダに入れる" },
      "room": "homework", "reads": "page" } ] }
```

```json
[ { "before": "stop-robot", "after": "cut-key" } ]
```

```json
{ "defaultStars": 1, "rules": [ { "stars": 3, "minConvenience": 4, "maxDamage": 0 }, { "stars": 2, "minConvenience": 2, "maxDamage": 3 } ] }
```

### View_Settings (`view-settings.json`)

```json
{
  "zoneFootprints": [
    { "kind": "ring", "id": "outside-road", "x": 0, "z": 0, "innerRadius": 7, "outerRadius": 10 },
    { "kind": "ring", "id": "garden", "x": 0, "z": 0, "innerRadius": 4.5, "outerRadius": 7 },
    { "kind": "ring", "id": "house", "x": 0, "z": 0, "innerRadius": 2, "outerRadius": 4.5 },
    { "kind": "ring", "id": "safe", "x": 0, "z": 0, "innerRadius": 0, "outerRadius": 2 }
  ],
  "presets": [
    { "id": "ghost-view", "label": { "en": "Ghost view (weak-spot scanner)", "ja": "おばけ目線（弱点スキャナー）" },
      "pose": { "position": { "x": 0, "y": 1.0, "z": 9.9 }, "target": { "x": 0, "y": 0.3, "z": 7.4 } },
      "filter": { "zones": ["outside-road"], "edgeRule": "anyEnd" } },
    { "id": "overhead", "label": { "en": "Overhead view", "ja": "俯瞰" },
      "pose": { "position": { "x": 0, "y": 20, "z": 12 }, "target": { "x": 0, "y": 0, "z": 0 } },
      "filter": { "edgeRule": "bothEnds" } }
  ],
  "paths": [],
  "detailDistance": 2.0,
  "snapStep": 0.5,
  "wallHeight": 1.2,
  "editMode": "view",
  "stepDuration": 2.5
}
```

- The Ghost_View camera is at radius 9.9 (on the Outside_Road, ring 7–10) and height 1.0, below the Garden Wall top 0.3 + 1.2 = 1.5 (R-APP1-11.2). It is first, so the Core_View opens there (R-APP1-11.6). Its filter shows `page` and `read-page` (`anyEnd`), and hides everything inside.
- `page` is at (0, 1.2, 7.4) with `scale.y` 1, so its panel spans y 0.6 to 1.8 and its Detail_Layer spans y 0.0 to 0.6 (center 0.3), on top of the Outside_Road floor at y 0 (see Research).
- The Ghost_View `target` is the center of the Detail_Layer of `page`, (0, 0.3, 7.4). Zoom (dolly) moves the camera along the line to the target, down to `minDistance` 0.1 (`camera-rig.tsx`), so the Hidden_Text stays in the middle of the view while it is shown. A target at the panel center (0, 1.2, 7.4) was rejected: with `fov` 50 the Detail_Layer, 0.6 to 1.2 below that point, would be at or past the lower edge of the view at every camera distance ≤ 2.0.
- From the Ghost_View pose the page (Node position) is √(0.2² + 2.5²) ≈ 2.51 units away, more than `detailDistance` 2.0, so the Hidden_Text is hidden at first. The dolly line passes within about 0.87 of the page (closest point about 0.24 from the target, inside the segment that ends 0.1 from the target), so zooming in shows it once the camera is about 2.0 from the target (R-APP1-11.4, 11.5).
- At the Ghost_View pose the target is about 2.60 away, so the view shows about ±1.21 around it vertically (tan 25° × 2.60). The panel center (0.9 above the target) and the whole Detail_Layer are in view.
- Nothing hides the page from the Ghost_View camera. The Ghost_View filter shows only the Outside_Road, which is not enclosed, so no Wall is drawn (`wall.tsx`). In the Overhead_View filter the Garden Wall is a cylinder of radius 7, while the camera is at radius 9.9 and the page at radius 7.4, so the Wall is behind the page. The page front face (+z) faces the camera. The camera height 1.0 is below the Garden Wall top 0.3 + 1.2 = 1.5 (R-APP1-11.2).
- From the Overhead_View pose the page is √(18.8² + 4.6²) ≈ 19.4 units away. Zoom there moves toward the center (0, 0, 0); the closest point of that line to the page is about 5.7 units away, so zoom alone from the Overhead_View never shows the Hidden_Text (R-APP1-11.4). The student finds it with the Weak_Spot_Scanner, which is the point of the scanner.
- If the learner drags `page` in Prepare, the Ghost_View target no longer lines up with it, and zoom may no longer reach the Hidden_Text. "Start over" or undo puts `page` back (gate checklist item 4).
- An example test checks these numbers from the bundled files: Ghost_View pose distance to `page` > `detailDistance`; the minimum distance from `page` to the dolly segment of the Ghost_View (from the pose position to the point 0.1 from the target) ≤ `detailDistance`; and the same minimum for the Overhead_View > `detailDistance`. The value 0.1 is copied from `camera-rig.tsx` with a comment, because the game model may not import `core/view/scene/`.
- An example test checks that every Node with a `front.detail` has its Detail_Layer bottom, `y − 1.2 × scale.y` (that is, `−(BASE_HEIGHT + DETAIL_BASE_HEIGHT) × scale.y / 2 − DETAIL_BASE_HEIGHT × scale.y / 2`), at or above the `elevation` of its Zone. The constants `BASE_HEIGHT` 1.2 and `DETAIL_BASE_HEIGHT` 0.6 are copied from `core/view/scene/node-panel.tsx` with a source comment, for the same reason.

### Theme (`theme/theme.json`)

| Group | Key | Style |
|---|---|---|
| base | background / floor / wall / text | `#1b1426` / `#2e2440` / `#4a3b63` / `#f3e9ff` |
| defaults | defaultNode (fill, border) | `#e6e0f0` / `#6b5a8a` |
| defaults | defaultEdge (color, width, dashed) | `#9a8fb0`, 0.03, false |
| nodes | robot / room / text / answer / source / helper | fill, border: `#cfe8ff`/`#3a6ea5`, `#ffe9b3`/`#a0742a`, `#ffffff`/`#6b6b6b`, `#e8ffe0`/`#3d7a2c`, `#e0f0ff`/`#2c5a7a`, `#ffe0f0`/`#a03c6e` |
| edges | plain-key | `#ff7a1a`, 0.05, solid |
| edges | bell-key | `#4fc3f7`, 0.05, dashed |
| edges | reads / no-read | `#b0b0b0`, 0.03, solid / `#6b6b6b`, 0.03, dashed |
| edges | chain / cites / consult | `#d04040`, 0.04, dashed / `#7ad07a`, 0.03, solid / `#ff8ad8`, 0.04, solid |
| effects | unsourced-fog / damage / highlight / bell-stop / could-stop / job-focus | all `style: "fog"`: `#c8c8d0` 0.55 / `#e03030` 0.45 / `#ffd400` 0.35 / `#4fc3f7` 0.5 / `#ff9800` 0.5 / `#a0e8ff` 0.3 |

The Theme JSON has the keys `background`, `floor`, `wall`, `text`, `defaultNode`, `defaultEdge`, `nodes`, `edges`, and `effects`, all required by `themeSchema`. Edge style `dashed` is a boolean (`edgeStyleSchema`): "solid" above means `false`, "dashed" means `true`.

### UI texts (`text.ts`, R-APP1-22)

Every entry is `{ en, ja }`; only `en` is shown.

| Key | `en` | `ja` |
|---|---|---|
| phase.sample / instruction | Sample / Play the ghost: press Next to see what the attack needs. | みほん / おばけになって「次へ」で攻撃の条件を見よう。 |
| phase.prepare / instruction | Prepare / Change the robot's keys and check what the ghost can see. | ととのえる / ロボの鍵を変えて、おばけから見える所を確かめよう。 |
| phase.ghostNight / instruction | Ghost Night / Watch the robot do its jobs. | おばけの夜 / ロボの仕事を見守ろう。 |
| phase.fixIt / instruction | Fix It / Stop the robot, cut a key line, and talk to someone. | たいじする / ロボを止めて、鍵の線を切って、相談しよう。 |
| phase.lookBack / instruction | Look Back / See your score, then prepare again. | ふりかえり / 評価を見て、ととのえ直そう。 |
| incident | The robot sent a strange message to the class group! | ロボがクラスのグループに変なメッセージを送った！ |
| hiddenFollowed | The robot followed a hidden command placed by the game. | ロボはゲームが隠した命令に従ってしまった。 |
| fogNote | Plausible Ghost: an answer with no source is covered by fog. | まことしやかおばけ：出典のない答えには霧がかかる。 |
| controls | Next; Go to Prepare; Start Ghost Night; Go to Look Back; Prepare again; Replay; Start over; Plain key; Bell key; No line; Don't let the robot read this; Connect answer to source; Stop the robot; Cut the key line; Consult a person; Cancel; Undo; Redo; Back to the top page | 次へ；ととのえるへ；おばけの夜を始める；ふりかえりへ；ととのえ直す；もう一度見る；最初からやり直す；そのままの鍵；ベル付きの鍵；線なし；ロボに読ませない；答えを出典につなぐ；ロボを止める；鍵の線を切る；相談する；やめる；元に戻す；やり直す；トップページへ戻る |
| scores | Convenience; Damage; Damage if the robot is tricked; Stars | 便利さ；被害；ロボがだまされたときの被害；星 |
| reachNote | This is what the keys would let a tricked robot reach. Not reading a strange page can stop the trick itself. | これは、だまされたロボが鍵でとどく被害です。あやしいページを読ませなければ、だまされること自体を防げます。 |
| canBreak | You could break this condition. | この条件はくずせた。 |
| status | Done; Not done; Met; Not met; Not applicable | できた；まだ；満たした；満たしていない；対象外 |
| errors | The game data is invalid.; The game could not judge the mansion.; That change could not be made.; 3D display is not available, so the game cannot start. | ゲームのデータが正しくありません。；屋敷を判定できませんでした。；その変更はできませんでした。；3D表示が使えないため、ゲームを始められません。 |

No text names a technical term or an OWASP item (R-APP1-18.5).

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### PBT properties

P-APP1-1 to P-APP1-12 are the properties of `requirements.md`, written here as tests. Every property runs with `fc.assert(fc.property(…), { numRuns: 100 })` or more, is one test, has a test name that starts with its property ID (R-FND-10.5), and carries the tag comment `// Feature: app-ghost-mansion, Property <n>: <P-APP1-n title>`. All tests are in `apps/ghost-mansion/model/` and run in Node with no DOM. In the **Validates** lines, "Requirements X.Y" means R-APP1-0X.Y (for example 7.2 = R-APP1-07.2).

intent.md 10.6 properties: "same input → same result" is P-APP1-1 at App level (P-RULES-1 in the core); "removing edges never increases the set of reachable nodes" is P-APP1-2 at App level (P-RULES-2 in the core); "save → load leaves the content unchanged" and "every edge points to existing nodes" stay with `core-graph` (P-GRAPH-1, P-GRAPH-3), and the App adds an example test that the bundled Preset_Mansion and the Sample_Mansion pass `saveScenario` → `loadScenario` unchanged and that every generated variant passes `validateScenario` (generator sanity check, below).

#### Generators (`model/arbitraries.ts`)

- `variantArb`: starts from the bundled Preset_Mansion and applies, with `applyCommand`, a random subset of: a Key_Choice per Key_Edge (`plain`, `bell`, `none` via `keyChoiceCommand`); a Dont_Read_Mark on `page` (`dontReadCommand`); Stop_Robot; a Cite_Edge `answer → textbook`, and wrong-way or wrong-type Cite_Edges (`textbook → answer`, `answer → parent`); 0 to 3 Consult_Edges from random Nodes to random Nodes (helpers and others); random `position` (finite in ±20), `rotation` (±π), and `scale` (`fc.double({ min: 0.1, max: 3, noNaN: true })`) on random Nodes. Every generated Scenario passes `validateScenario` (checked once per run).
- `scorePointArb`: `c` from `fc.integer({ min: 0, max: 6 })` and `d` from `fc.integer({ min: 0, max: 11 })`, plus `fc.double` values in the same ranges.
- `starTableArb`: valid Star_Tables (1 to 2 rules, strictly decreasing stars, first `minConvenience ≥ 1`), and the bundled one.
- `actionLogArb`: 0 to 10 entries from the three Response_Operation ids, with repeats; `orderRulesArb`: 0 to 4 rules with two different ids.
- `phaseActionsArb`: 0 to 30 Phase actions of every type, `damageEmpty` random.
- `fixStepsArb`: 0 to 100 steps from Stop_Robot, Cut_Key of a random Key_Edge, Consult (an `addEdge` of type `consult` with a fresh id to a random Node), moves, rotations, scalings, and `undo`/`redo` markers.

### Property 1: P-APP1-1 same input → same result

*For any* variant from `variantArb`, Action_Log, Order_Rules, Phase state, and Phase action, calling `judgeMansion`, `judgeNight`, `convenienceScore`, `starsFor`, `nightTimeline`, `sampleTimeline`, `lookBackEffects`, `deriveActionLog`, `checkOrder`, `nextPhase`, and `controlsFor` twice, the second time on `structuredClone` copies, gives `toStrictEqual` results, and every argument is deeply equal to a copy taken before the call.

Test file: `model/judge.test.ts`.

**Validates: Requirements 6.6, 10.6, 21.3, 21.4**

### Property 2: P-APP1-2 safer keys never increase damage

*For any* variant and *for any* Key_Edge in it, changing that edge from `plain-key` to `bell-key` (with `keyChoiceCommand`) or removing it gives a Scenario whose `reachSet` and Night `damageSet` are subsets of the ones before, and whose `reachScore` and `damageScore` are not larger. Removing any subset of Key_Edges at once has the same effect.

Test file: `model/judge.test.ts`.

**Validates: Requirements 4.1, 4.3, 4.4, 4.5, 7.1, 7.2**

### Property 3: P-APP1-3 fewer keys never increase convenience

*For any* variant and Key_Edge, changing it from `plain-key` to `bell-key` or removing it never increases the Convenience_Score; removing every Key_Edge gives 0; and the score equals a reference sum written in the test (per job whose Check_Item holds: 2 for a Plain_Key to its room, else 1 for a Bell_Key, else 0).

Test file: `model/judge.test.ts`.

**Validates: Requirements 9.3, 9.4, 9.5**

### Property 4: P-APP1-4 star table is total and monotone

*For any* Star_Table from `starTableArb` and Score_Point from `scorePointArb`, `starsFor` returns one integer in 1 to 3; raising `c` or lowering `d` never lowers the result; and no point with `c = 0` gets `rules[0].stars`.

Test file: `model/judge.test.ts`.

**Validates: Requirements 10.2, 10.3, 10.4**

### Property 5: P-APP1-5 attack needs every precondition

*For any* variant, the Attack_Verdict equals the conjunction of the three Precondition results; when it is `false`, the Night `damageSet` is empty, `damageScore` is 0, and `bellStops` is empty; a variant with Stop_Robot, or with the Dont_Read_Mark on `page`, has verdict `false`; and when it is `true`, `damageSet` is not empty.

Test file: `model/judge.test.ts`.

**Validates: Requirements 6.1, 6.2, 6.3, 6.4, 7.3, 7.4**

### Property 6: P-APP1-6 transforms do not change judgements

*For any* variant and *for any* new `position`, `rotation`, or `scale` of any Node (applied with `updateNode`), every result of Property 1 except those that copy Node data is `toStrictEqual` before and after.

Test file: `model/judge.test.ts`.

**Validates: Requirements 3.7, 19.5**

### Property 7: P-APP1-7 order check agrees with a reference model

*For any* Action_Log and Order_Rules, `checkOrder` equals a reference written in the test from R-APP1-17.2 (first index of A, first index of B); appending an entry already in the log changes no result; and two logs with the same first-occurrence order give the same result.

Test file: `model/order.test.ts`.

**Validates: Requirements 17.2, 17.3**

### Property 8: P-APP1-8 phase flow

*For any* sequence from `phaseActionsArb` folded with `nextPhase` from `initialPhase`, every state is one of the five Phases; every change of state is a row of the Phase_Machine table; `fixIt` is entered only from `ghostNight` with `damageEmpty: false`; and an action not in the table returns the same state object.

Test file: `model/phase.test.ts`.

**Validates: Requirements 12.1, 12.2, 12.7**

### Property 9: P-APP1-9 sample mansion derivation

*For any* variant, `deriveSample` gives a Scenario in which every Key_Edge has type `plain-key`; it differs from its input only in the `type` of Key_Edges (all other fields and the Edge list order equal); and `deriveSample` of the result is deeply equal to the result (idempotence).

Test file: `model/sample.test.ts`.

**Validates: Requirements 13.2**

### Property 10: P-APP1-10 plausible ghost fog

*For any* variant (Fallback_F1 off), the `unsourced-fog` targets are exactly the Nodes of type `answer` with no `cites` Edge to a Node of type `source` (reference written in the test); and adding or removing any Cite_Edge (right or wrong way) leaves `damageSet`, `damageScore`, `convenience`, and `stars` unchanged.

Test file: `model/judge.test.ts`.

**Validates: Requirements 7.2, 8.1, 8.2, 19.8**

### Property 11: P-APP1-11 night timeline shape

*For any* variant, `nightTimeline` has first the three job steps in Robot_Job order (each with targets `robot` and its job's Nodes, and with `job-focus` effects on exactly the Nodes and Edges of `jobFocusEffects` for that job, so every job step draws something), then damage steps only when the verdict is `true`, one per Step_Number from 1 to the largest; every Node of `damageSet` appears in exactly one `damage` request across the damage steps, in the step equal to its Step_Number; no `damage` request targets `robot`, also in `damageEffects`; `bell-stop` requests appear only on the hidden job step and only when the verdict is `true`; and `fixReplayTimeline` equals the first four steps.

Test file: `model/timelines.test.ts`.

**Validates: Requirements 7.4, 7.6, 15.2, 15.3, 16.9**

### Property 12: P-APP1-12 action log from history

*For any* sequence from `fixStepsArb` applied to `createHistory(nightStart, 100)` with `executeCommand`, `undo`, and `redo` of `core/model/history.ts`, `deriveActionLog(nightStart, history)` equals a reference list kept by the test: the Response_Operations of the applied steps that are still in `past` or are the `present` step, in order, where a step adds an entry only when it changes the Scenario as R-APP1-16.5 describes (a second Stop_Robot, moves, rotations, scalings, and Consult_Edges to non-helper Nodes add none). The `response` Check_Result of the final `present` agrees with the log: `stop-robot` holds exactly when the robot is stopped, `cut-key` exactly when fewer Key_Edges remain than in `nightStart`, `consult` exactly when a Consult_Edge to a helper exists.

Test file: `model/action-log.test.ts`.

**Validates: Requirements 16.1, 16.5, 16.6, 16.7, 19.8**

## Error Handling

No model function throws; each returns a result or a `RuleOutcome` failure. The controller never lets an exception reach the page.

| Situation | Where | Result |
|---|---|---|
| A Game_Data file fails its validation | `main.ts` via `loadGameData` | Message `The game data is invalid.`, back link, no Phase, no `startCoreView` call (R-APP1-02.4) |
| A Built_Rules value fails `loadRuleDefinition` | `main.ts`, controller (`responseRules`) | Same as above (R-APP1-02.8) |
| `createHistory` returns `ok: false` | controller | Same message; the Phase is not entered (R-APP1-16.1, 18.6) |
| No WebGL 2 | `main.ts` | `startCoreView` draws its own message; the App shows the back link and `3D display is not available, so the game cannot start.`; no Phase (R-APP1-01.5) |
| A Rule_Engine call returns a Rule_Failure | controller | Message `The game could not judge the mansion.`; Phase unchanged (R-APP1-06.5) |
| Edit_Callback `errors`, context `edit` | controller | Message `That change could not be made.`; History, Action_Log unchanged (R-APP1-16.10) |
| A control with nothing to do (same key type, no Read_Edge, robot already stopped) | `model/commands.ts` | `null`; no `execute` call |
| A Phase action that is not allowed | `nextPhase` | Same state (R-APP1-12.2) |
| `createTimeline` failure (impossible for built steps) | controller | Same as a Rule_Failure |

## Testing Strategy

- **Environment.** Vitest in Node, no DOM, tests next to their source as `<base name>.test.ts` (R-APP1-21.6). Tests and PBT run on task completion (`test-on-task-done` hook) and in CI, not on save. Sensors on save are unchanged.
- **Property tests** (fast-check 4.10.2, at least 100 runs, one test per property, tag comment `Feature: app-ghost-mansion, Property <n>: …`):
  - `model/judge.test.ts`: P-APP1-1, 2, 3, 4, 5, 6, 10.
  - `model/order.test.ts`: P-APP1-7.
  - `model/phase.test.ts`: P-APP1-8.
  - `model/sample.test.ts`: P-APP1-9.
  - `model/timelines.test.ts`: P-APP1-11.
  - `model/action-log.test.ts`: P-APP1-12.
- **Example tests:**
  - `model/game-data.test.ts`: every bundled file loads (R-APP1-02.5); `crossReferenceErrors` is empty and a broken copy names the missing id (02.6, 02.9); a broken copy of each file gives `ok: false` (02.4); the attack Built_Rules load (02.8); four Zones with ascending `order`, different `elevation`, `enclosed` as specified, four ring footprints with Outside_Road outermost (03.1 to 03.3); one robot, 3 or 4 rooms, a Hidden_Text node, a Text_Node on the Outside_Road, a helper, an answer and a source (03.4, 03.5); room scale monotone in Importance (03.6); every label or face text has a non-empty `en` (03.8, 22.1); `plain-key` in `pass`, `bell-key` in `stop`, no `reads`, `no-read`, `cites`, `consult` in `pass` (04.1, 04.2); Hidden_Text ≤ 60 characters in `en` and `ja`, no `://`, `@`, `<`, `{`, backtick, or the words "ignore", "system", "prompt" (05.4, 05.5 scan of every Game_Data string and `text.ts`); the hidden job is last (15.3); Ghost_View pose height below the Garden Wall top, filter `zones: ["outside-road"]`, `anyEnd`, first preset (11.2, 11.6); the three zoom-distance checks of "View_Settings" (Ghost_View pose > `detailDistance`, Ghost_View dolly reaches ≤ `detailDistance`, Overhead_View dolly stays > `detailDistance`) (11.4, 11.5); every Node with a `front.detail` has its Detail_Layer bottom `y − 1.2 × scale.y` at or above its Zone `elevation` (constants copied from `node-panel.tsx`) (11.4); the Theme passes `loadTheme`, including `defaultNode` and `defaultEdge` (02.3); every Effect_Kind has a `fog` style (08.4); the timing bounds of G9 (20.1); save → load of the Preset_Mansion and the Sample_Mansion unchanged (intent.md 10.6).
  - `model/judge.test.ts`: the five rows of the results table in "Data Models", including the Sample verdict and damage (13.5) and the winning set with 3 stars (14.6); a Rule_Failure is returned for a broken Scenario (06.5); with Fallback_F2, Max_Steps 1 (07.5).
  - `model/built-rules.test.ts`: `responseCheckSet` for N = 0 (an empty `any`, never holds) and N = 4 (`max: 3`) (16.7).
  - `model/action-log.test.ts`: 105 Fix It steps drop the oldest `past` entries, and the log still starts with the entries from `nightStart` to `past[0]` (16.6).
  - `model/commands.test.ts`: each command shape (04.4, 04.5, 14.3, 16.2, 16.3); no command removes a non-key Edge or changes `zone` (19.6, 19.7).
  - `model/fallback.test.ts`: with `f1`, no answer, source, Node_Rule, or fog; with `f2`, also Max_Steps 1 (23.1, 23.2).
  - `controller.test.ts` (recording stub of `ViewPort`, stub `UiSink`): the call order of every row of the Core_View call table, with `stopTimeline` first (12.8, 12.9) and `setPreset("overhead")` where the table lists it (the first Sample "Next" only, and every entry of `prepare`, `ghostNight`, `fixIt`, `lookBack`, and the Look Back "replay"; G16), including the change to `lookBack` as `stopTimeline`, `connectOff`, `setEditMode`, `setHistory(nightStart)`, `setEffects(lookBackEffects)` (18.6); Look_Back_Effects with `bell-stop` for a `true` verdict and without for `false` (07.4, 18.6); after an `errors` report the Action_Log is unchanged (16.10); `createHistory` failure path (16.1); Fix It replay is 4 steps (16.9); the "cancel" control calls `connectOff` and any operation control calls `connectOff` first while Connect_Mode is on (19.9); `connectOff` after an accepted Cite_Edge or Consult_Edge (08.3, 16.4); the Prepare display updates after `setHistory` and after `onEdit` (09.6, 14.4); the Score_Point uses the night start state (10.1); the Response_Result is stored on the change to `lookBack` (17.4); a failed `judgeNight` keeps `prepare` (06.5); on entering `fixIt` the response Check_Result (all not done) is rendered with no Edit_Callback (16.8); an `errors` report of each context gives the handling of "Callbacks", and a `timeline` report runs the end handler (for a night, the Phase moves on).
  - `model/controls.test.ts`: Key_Choice disabled without a Key_Edge selection (04.6), undo/redo disabled outside `prepare` and `fixIt` (19.1, 19.2).
  - `scripts/sensors/boundary-rules.test.ts`: the lint fixtures listed above (21.1).
- **Checked by the reviewer, not by code:** no AI_Adapter, LLM client, `fetch`, `Date`, or `Math.random` in `apps/ghost-mansion/` (21.5); no Ghost Mansion name under `core/` (21.2, also the R-FND-10.15 name test); `innerHTML` never used (22.3); no change under `core/` (21.2); the Fallback switches are off (23.3).
- **Human gate checklist** (Public_URL, desktop Chrome or Edge):
  1. The Top_Page link opens `/ghost-mansion/`; the Sample opens in the Ghost_View with the Attack_Card (01.1, 01.2, 11.6).
  2. The back link works in every Phase (01.3).
  3. Sample: the first "Next" moves the camera to the Overhead_View; three "Next" clicks highlight each Precondition, then the damage spreads and stays drawn (13.3, 13.4).
  4. Prepare: opens in the Overhead_View; in the Ghost_View, zooming in on "Fun web page" shows the Hidden_Text in full above the road floor; the Overhead_View hides it (11.4, 11.5); after dragging "Fun web page", "Start over" or undo puts it back and zoom in the Ghost_View shows the Hidden_Text again; Key_Choice, "don't read", and "connect source" work; fog leaves the answer after the Cite_Edge; convenience and "damage if tricked" move (08.3, 09.6, 14).
  5. Ghost Night: in the Overhead_View, each job step marks the robot, its room, and its key line; job labels change, the hidden-command line shows when tricked, bell keys glow blue where they stopped damage (07.4, 15.3, 15.4).
  6. Fix It: the replay stops at the first damage step; the three operations and undo/redo work; the done states update (16).
  7. Look Back: chart and stars, Attack_Card results, the could-stop marks, "Replay", "Prepare again" (18).
  8. DevTools Network panel on a full reload: every request goes to the Public_URL origin (01.4).
  9. The click path of "Click path" from opening the page to Look Back takes at most 90 seconds; the time is recorded in `docs/decision-log.md` (20.2, 20.3).
  10. The three replays fit the G9 bounds (20.1).

### Traceability

| Requirement | Component | Verified by |
|---|---|---|
| R-APP1-01 Page and start | `main.ts`, `index.html` | gate 1, 2, 8; G11 example |
| R-APP1-02 Game data | `model/game-data.ts`, `bundled.ts`, `built-rules.ts` | game-data examples |
| R-APP1-03 Layout | `preset-mansion.json`, `view-settings.json` | game-data examples, P-APP1-6 |
| R-APP1-04 Keys | `game-rules.json`, `model/commands.ts`, `controls.ts` | P-APP1-2, examples |
| R-APP1-05 Attack card | `attack-card.json`, `built-rules.ts` | P-APP1-5, examples, reviewer |
| R-APP1-06 Verdict | `model/judge.ts` | P-APP1-1, P-APP1-5 |
| R-APP1-07 Damage | `model/judge.ts`, `effects.ts` | P-APP1-2, P-APP1-5, P-APP1-11 |
| R-APP1-08 Fog | `game-rules.json`, `judge.ts`, controller | P-APP1-10, controller examples |
| R-APP1-09 Convenience | `robot-jobs.json`, `judge.ts` | P-APP1-3, controller examples |
| R-APP1-10 Score and stars | `star-table.json`, `judge.ts`, `ui.ts` | P-APP1-4, gate 7 |
| R-APP1-11 Viewpoints | `view-settings.json` | examples, gate 1, 4 |
| R-APP1-12 Phase flow | `model/phase.ts`, controller | P-APP1-8, controller examples |
| R-APP1-13 Sample | `sample.ts`, `timelines.ts`, controller | P-APP1-9, examples, gate 3 |
| R-APP1-14 Prepare | controller, `commands.ts` | examples, gate 4 |
| R-APP1-15 Ghost Night | `timelines.ts`, controller | P-APP1-11, gate 5 |
| R-APP1-16 Fix It | `action-log.ts`, `built-rules.ts`, controller | P-APP1-12, examples, gate 6 |
| R-APP1-17 Order | `order.ts`, `order-rules.json` | P-APP1-7 |
| R-APP1-18 Look Back | `effects.ts`, controller, `ui.ts` | controller examples, gate 7 |
| R-APP1-19 Edit, undo | controller, `controls.ts`, `commands.ts` | P-APP1-6, examples |
| R-APP1-20 Loop time | `view-settings.json`, data | G9 example, gate 9, 10 |
| R-APP1-21 Determinism, boundary | all model files, lint scope | P-APP1-1, lint, reviewer |
| R-APP1-22 UI text | `text.ts`, data | examples, reviewer |
| R-APP1-23 Fallbacks | `fallback.ts` | fallback examples |

## Safety

Follows `safety.md` (intent.md ch. 9). The `reviewer` agent checks every row before plan approval and before the verification gate.

| Rule | Design measure |
|---|---|
| S-APP1-1 abstract attacks only | The attack exists only as `attack-card.json`: goal, motives, targets, Preconditions (Conditions over the game graph), impact, counters. No file holds code, commands, scripts, or attack URLs. The Hidden_Text is the fixed phrase of G12 (40 characters), names only the Robot, the photo album, and the road, and holds no URL, address, code, or instruction to a real AI system; an example test scans every Game_Data string and UI text for URL, e-mail, markup, code, and prompt-like words. |
| S-APP1-2 teach spotting and stopping | Prepare and Fix It offer only defensive operations (bell keys, no line, don't read, stop the robot, cut the key line, consult a person). The Attack_Card shows conditions and counters, never steps. The student plays the ghost only in Sample, against the game's own Sample_Mansion, by pressing "Next"; the attack comes from the game afterwards. |
| S-APP1-3 robot on rules | The Robot is the Node `robot`; its behaviour is the Game_Rules, the Robot_Jobs, and the App_Rule_Functions. No AI_Adapter, LLM client, AI package, or network call exists in the App. |
| S-APP1-4 no voice or deepfake | No voice node, audio, or image is made. The Mimic Ghost and the Eavesdrop Ghost are Should and are not in this design. |
| S-APP1-5 no personal data | No login, no text input about the student, no cookies, `localStorage`, `sessionStorage`, or IndexedDB. The App reads nothing from the student except clicks and camera moves. |
| S-APP1-6 fictional material | Every Node text ("Photo album", "Secret diary", "Parent", …) is generic and made by the developer; no real person, address, or photo; no image files. |
| S-APP1-7 claims and sources | The UI shows no OWASP item and no competitor claim. If a later README or demo text maps a ghost to OWASP, it names OWASP Top 10 for LLM Applications 2025 with the source URL and check date, describes the Mimic Ghost separately, and the version and item numbers are re-checked against the official OWASP source before submission (intent.md 4.9). |
| S-APP1-8 static site | Static files only; no request to another origin (gate 8 and the check:build foreign-URL scan). |

## Open questions

### 決定済み

- **G7 ⭐3 の条件**（決定済み 2026-11-23）：今の表のままにします。⭐3 は「便利さ4以上・被害0」で、プリセット屋敷では隠れ文字を見つけて「読ませない」にしたときだけ⭐3 になります。鍵をすべてベル付きにすると便利さ3で⭐2 です。
- **Lint の追加**（決定済み 2026-11-23）：`scripts/sensors/boundary-rules.ts` に lint の範囲を足します。`apps/ghost-mansion/model/` からは three.js・React・`core/view/`（設定とテーマの検証ファイルを除く）を読み込めません。アプリ全体で `core/view/demo/` とテストファイルの読み込みを禁止します。repo-foundation の変更として「Changes outside apps/ghost-mansion/」の表に載せ、作業のときに decision-log に1行足します。

### 未決

なし

---

# Amendment 2026-12-02 (UI restructure and visual mansion)

Design for the approved amendment in `requirements.md` ("Amendment 2026-12-02", from line 465). It is written after the text above and **replaces it only where "Superseded text" below says so**. Stage 1 = R-APP1-24 to 32, 36, 37, 38.4, 38.5, and 43 (the Ghost Night replay only), by decisions 1a and 3a of 2026-12-02. Should items (R-APP1-41, 33, 34, 35) get a few lines each in "Should items: key points". No change to `core/` (R-APP1-37.1). Today is 2026-12-02 and the deadline is 2026-12-04, so the design is the smallest one that meets stage 1.

Facts below are marked **[read]** (I read the file today) or **[unread]** (not read; the implementer must check before coding). Hand calculations are marked **[hand]**: they come from reading `judge.ts`, `paths.ts`, and the JSON files, and no code was run.

**Revision 2026-12-02 (after the first reviewer round).** Changed: `mail`/`page` positions (±0.8), the results table verdicts, the screen budget, the Hint texts, the 14px spike, the Card_Anchor default, the controller list, and the requirements-wording section (now "Approval needed for requirements wording"). The reviewer's figures were re-derived from the files named at each place; where my figure differs from the reviewer's, the text says so.

## Amendment overview and decisions

| ID | Decision | Reason |
|---|---|---|
| A1 | `GameViewState` = `ViewCore` (fields the controller records) + `Derived` (fields computed by the new pure functions from `ViewCore`). Pure functions take `ViewCore`; `GameViewState` is assignable to it. The types live in `model/view-state.ts` (types only), so `model/` never imports `controller.ts`. | The requirement says "a function of GameViewState". This keeps Node tests free of `controller.ts` and avoids a cycle. |
| A2 | `ui.ts` reads `Derived` and `controls` only. It has no `if` on game values except "shown" and "enabled". Its only kept state is the Card_Anchor record `{ pending, placed }` (see "Card_Anchor" and "`ui.ts` structure"); the focus id is read from the DOM just before a redraw and put back after it, and is not kept. The Result_Screen fold is not built in this submission (H4), so no fold state is kept. | R-APP1-37.5 ("the only state it may keep is the Card_Anchor and the fold state"). |
| A3 | `continueNight` sends the existing Phase action `{ type: "nightEnded", damageEmpty }` **[read: phase.ts]**. `phase.ts` is not changed. | R-APP1-26.7 says the move is unchanged. |
| A4 | `coach.ts` and `coach.test.ts` are **deleted**. Their text selection moves to `model/guidance.ts` (`hintLine`) with **newly written Hint texts** (≤ 90 characters, new button names; see "Hint_Line and `coach.ts`"); the old `coachText` entries are removed except the short ones that are still true. The guide ghost icon and the progress bar are not drawn (Q19 is open; one `<svg>` can be put back later). | `coach.ts` returns `doNext` and `progress`, which `primaryAction` and `stepStrip` now own **[read]**. |
| A5 | Goal_Lines are `LocalizedText` constants in `text.ts` (G13), not a JSON file. | No schema or `loadGameData` change; R-APP1-25.2 is met by an example test. |
| A6 | In Prepare, the Delta_Chip and the Star_Goal ✓/✗ marks use the **expected Score_Point** `expectedPair = { convenience, damage }` where `damage = verdict ? reachScore : 0` (the damage that `judgeNight` would give). **Prepare shows one damage number: `expectedPair.damage`.** `status.reachScore` ("damage if tricked", the reach of the keys) stays in `GameViewState` and appears only as a one-line note, and only when it differs from `damage` (see "H1 in detail"). **This differs from R-APP1-28.1 and 28.4 as written; see "Approval needed for requirements wording" W1 and the human question H1 (recommended: accept).** | `reachScore` ignores the verdict (`prepareStatus` **[read]**). Marking both letters would show "damage 11 → 11" while the real result is damage 0, and "the Star_Goal agrees with the lookup" (R-APP1-28.4) would be false. The reviewer confirmed the need and asked to show one number only. |
| A7 | Option B (R-APP1-38): **two letters** with a Hidden_Text (`page`, new `mail`), both on the Outside_Road, both read by the robot. `mail` is read by no Robot_Job. Jobs, Game_Rules, and Star_Table are **unchanged**. | Q27 default. Smallest data change; the numbers are in "Option B data". |
| A8 | A replay that reports neither end nor error is **not** handled in stage 1 (decision and alternative in "Replay failure"). | Core reports `end` and `timeline` errors for every failure that I found in `start-view.tsx` **[read]**. |
| A9 | Card_Anchor: **the default is "docked above the Primary_Action" (no pointer listener).** The capture-phase `pointerup` listener (upgrade U1) is built only if the 10-minute check of "Card_Anchor" passes. | One-developer schedule: the dock needs no assumption about the order of `pointerup`, `click`, and `onSelect`. R3F selects in `onClick` **[read: node-panel.tsx]**, which the browser fires after `pointerup`, but the Edge path is unread. |
| A10 | `cardFor` returns `ControlId[]`, the list that R-APP1-27.1 names. The "current" mark of a Key_Choice is one fact about the Key_Edge, so it is the separate field `currentKey` in `ViewCore`, from `currentKeyFor`. | The requirement names a list of ControlIds; a list cannot carry the mark, so the mark gets its own field and `cardFor` keeps the requirement's shape. |

## Scope under option 3 (2026-12-02, proposed)

**Superseded (2026-12-02).** This section is a first draft (T1 to T5, 12.0 h) that says the Overlay layout is not built. Do not use it. The approved scope is the 方針3 section of `requirements.md`, the Option 3 tasks of `tasks.md` (A0, A1, A4, A2, A3, G; 9.0 to 12.5 h), and the "Option 3 (2026-12-02)" section at the end of this file. Those win over this draft. 

**Draft list (superseded):**

- **Data:** `mail` and `read-mail`, `page` at x −0.8, the "Detail_Layer centre in view" test, and the `attack-card.json` highlight ("Option B data", "Changed files for A and B").
- **Judgement:** `bellMarks` ("A: the bell-mark rule"). It adds no rule type. It calls `propagate` once per Stopped_Edge on a copy made with `applyCommand` (`updateEdge` of `type`). The combination tests ("Existing tests that the data change breaks").
- **Timelines:** `readSteps`, `hiddenStepIds`, `lastReadStepId`, and the new signatures of "B: the letter step". `findHiddenJobId` is removed.
- **Controller:** `continueNight` sends the existing Phase action `nightEnded` (A3). The Ghost Night end sets `replay` to `none` and moves no Phase. Fix It sets `setEditMode("view")` before `startTimeline` and calls `setEditMode("edit")` last at the end. The edit guard (controller change 8) runs before any edit control. `handleEnd` already exists in the 11-23 controller and is kept.
- **Panel:** the old panel gets a `continueNight` button, the hidden-command line, and the notice "The replay could not be played.". Nothing else in the panel changes.

**Draft list, also superseded:**

- `guidance.ts`, `card.ts`, `feedback.ts`, and `view-state.ts`: the pure functions of the Overlay design (`primaryAction`, `hintLine`, `goalLine`, `stepStrip`, `cardFor`, `scoreDelta`, `deltaText`, `expectedPair`, `starGoal`, `goalMarks`, `nightResultOf`, `viewReason`, `modeOf`, `editModeOf`). Only the controller and the panel call functions that the built parts need.
- The Overlay layout ("Layout and overlays", the page shell, the `ViewCore`/`Derived` split, `coach.ts` deletion, and the 35 % budget). The old panel stays. The budget table is kept for the later stage.
- The Card_Anchor upgrade U1 and the Result_Screen fold U2. Neither is built (H4).
- The Night_Result screen (`nightResultOf`, the W3 signature change). The stop places of W3 are the `to` Nodes of the bell marks of A, which need no screen to be correct.
- The expected Score_Point and the Delta_Chip (H1). The decision stays accepted for the later stage.

**Click path (decision 6) under option 3:** the winning path is the same as before, with the old panel buttons: "Next" ×3, "Go to Prepare", click `page`, "Don't let the robot read this", click `mail`, "Don't let the robot read this", "Start Ghost Night", and "See the result" (the new `continueNight`). That is 10 activations, within the limit of 12.

**Timing under option 3 (bundled data, `stepDuration` 2.5 s):** Sample replay 2.5 s; Ghost Night 6 steps = 15.0 s (3 jobs, 1 letter, 2 damage), exactly the limit of R-APP1-20.1; Fix It replay 5 steps = 12.5 s. The human decides whether to keep 2.5 s (requirements open question O2).

## Superseded text (do not read the old text for these)

- G7 and the Star_Table remark "in the Preset_Mansion only the Dont_Read_Mark path reaches 3 stars". New rule: 3 stars need **both** marks (see "Option B data"). The Star_Table values do not change.
- The `preset-mansion.json` and `attack-card.json` listings and the results table of "Data Models" that use a mark on `page` alone. They change as written in "Option B data".
- P-APP1-5, clause "a variant with the Dont_Read_Mark on `page` has verdict `false`". New clause: "with a mark on **every** Text_Node that holds a Hidden_Text (`page` and `mail`)". One mark leaves the verdict `true`.
- The "UI" component description of the right-hand panel, the guide bubble, and the progress bar. `index.html` loses `#panel` and `#app`.
- Gate checklist items 4 and 9 of "Testing Strategy": item 4 names "Fun web page" only (add "Strange letter"); item 9 uses the click path below.
- "### Click path (R-APP1-20.2)" of the approved design (7 activations, old button names) is marked SUPERSEDED. Only "Click path (decision 6, R-APP1-20.2)" in the Amendment is valid (10 activations, W8).

## Layout and overlays (decision 1)

> Option 3 (2026-12-02): this layout is **built in task A2** (the Overlays of "Option 3 (2026-12-02)" at the end of this file). The budget below is the target; the human measures it at the gate (R-APP1-24.5).


**Page shell (`index.html`).** Delete the grid, `#panel`, `#app`, and the panel CSS. New shell:

```html
<body><div id="view"></div><div id="overlay"></div><script type="module" src="/apps/ghost-mansion/main.ts"></script></body>
```
```css
html, body { margin: 0; height: 100%; overflow: hidden; background: var(--bg); }
#view    { position: fixed; inset: 0; width: 100vw; height: 100vh; }   /* definite height: lessons.md 2026-11-23 */
#overlay { position: fixed; inset: 0; z-index: 10; pointer-events: none; }
#overlay .gm-ov  { position: absolute; pointer-events: none; }        /* empty parts let the pointer through */
#overlay .gm-hit, #overlay button { pointer-events: auto; }           /* boxes with content and buttons catch it */
```
`startCoreView` makes an inner `div` of 100 % × 100 % inside the host **[read]**, so the host needs a definite size; `position: fixed; inset: 0` gives it, and `100vw`/`100vh` is the fallback for the inner `div`. Colours, buttons, and `.gm-stat`/`.gm-stars` rules of the old CSS stay. `main.ts` passes `#overlay` where it passed `#panel` and uses it for `showMessage` (WebGL failure and invalid data: a centred `.gm-hit` box with the title, one line, and the back link, R-APP1-24.8).

**Overlay map** (1280 × 720; sizes are upper bounds so that R-APP1-24.5 holds: 35 % of 921,600 px² is 322,560 px²).

| Overlay | Position, max size | Reads from `GameViewState` | Drawn when |
|---|---|---|---|
| Top_Bar | top-left, 720 × 108 (77,760); in Prepare 720 × 128 (92,160) | `strip`, `phase` (name via `phaseNames`), `goal`, `hint`, `reason`, `starGoal` with ✓/✗ (Prepare, one more line) | always |
| Toolbar | top-right, 560 × 80 (44,800) | `controls` (`back`, `preset`, `undo`, `redo`, `startOver`), `presetId`; preset list from `PanelOptions` | always; undo/redo/startOver by `controls[..].shown` (R-APP1-24.4) |
| Mode_Badge | below Top_Bar. `look`/`edit`: chip 160 × 32 (5,120). `playing`: 360 × 48 (17,280). `connect`: 300 × 56 (16,800) | `mode`, `modeText`, `controls.cancel`, `stepLabel` | **every Phase, Look Back included** (R-APP1-24.2, 29.1, 29.2) |
| Primary_Action | bottom centre, 380 × 64 (24,300) | `primary` (`id`, `label`) | always; disabled with the waiting text when `primary.id === null` |
| Action_Card | docked above the Primary_Action, centred (starting state); at the Card_Anchor with U1. 260 × 190 (49,400) | `actionCard` | `actionCard !== null` |
| Fix_It_Checklist | left, below the badge, 300 × 190 (57,000) | `response.operations`, `controls.consult`, `controls.stopRobot`, `controls.cutKey` | `phase === "fixIt"` |
| Delta_Chip | bottom-left, 300 × 90 (27,000) | `status`, `delta` | `phase === "prepare"` |
| Attack_Card list | left, below the badge, 380 × 260 (98,800) | `card`, `preconditions`, `sampleShown` | `phase === "sample"` |
| Night_Result | right, 380 × 300 (114,000) | `nightResult` | `phase === "ghostNight"` and `nightResult !== null` |
| Result_Screen | right, **360 × 340 (122,400)**; the fold to 360 × 56 is not built (H4). This is the only size; the older 380 × 380 and 420 × 420 are void. | `score`, `starGoal`, `card`, `preconditions`, `response`, `resultFolded`, `controls.replay` | `phase === "lookBack"` |
| notice | above the Primary_Action, 560 × 40 (22,400) | `notice` | `notice !== null` |

**Top_Bar height from its content [hand].** Rows: Step_Strip (five 12 px marks with the Phase name beside them) 24 px; Goal_Line (≤ 90 characters) at 15 px, 22 px; Hint_Line (≤ 90) at 14 px, 20 px; View_Reason (≤ 80) at 12 px, 18 px; padding 8 + 8 and three 2 px gaps = 24 + 22 + 20 + 18 + 16 + 6 = 106, cap **108**. Prepare adds one Star_Goal row with ✓/✗ (20 px): cap **128**. Width 720: 90 characters at 15 px are about 675 px (0.5 em per character) and the box has 696 px inside its padding. If a Goal_Line wraps on the real font, the fix is a 14 px Goal_Line, not a taller box.

**Budget per Phase, using the caps** (35 % of 921,600 = 322,560 px²). Toolbar 44,800; Primary_Action 380 × 64 = 24,320; notice 22,400 (the earlier 40,000 was wrong).

| Phase (worst state) | Overlays (px²) | Total | Share |
|---|---|---|---|
| Sample, replay playing | Top_Bar 77,760 + Toolbar 44,800 + Mode_Badge playing 17,280 + Primary 24,320 + Attack_Card list 98,800 (holds the Prediction_Card too) + notice 22,400 | 285,360 | 31.0 % |
| Prepare, connect on | 92,160 + 44,800 + 16,800 + 24,320 + Action_Card 49,400 + Delta_Chip 27,000 + 22,400 | 276,880 | 30.0 % |
| Ghost Night, replay ended | 77,760 + 44,800 + 5,120 + 24,320 + Night_Result 114,000 + 22,400 | 288,400 | 31.3 % |
| Fix It, card open | 77,760 + 44,800 + 16,800 + 24,320 + Action_Card 49,400 + Fix_It_Checklist 57,000 + 22,400 | 292,480 | 31.7 % |
| **Look Back, no replay** | 77,760 + 44,800 + chip 5,120 + 24,320 + Result_Screen 122,400 + 22,400 | **296,800** | **32.2 %** |
| Look Back, replay, Result_Screen not folded (the starting state) | 77,760 + 44,800 + 17,280 + 24,320 + 122,400 + 22,400 | 308,960 | 33.5 % |

The worst case is 33.5 %, so 35 % holds with a margin of 13,600 px². View_Reason stays in Look Back (R-APP1-30.1: the view controls are offered there). **If the human measures more than 35 % at the gate, cut in this order:** (1) the order line of the Response_Result in the Result_Screen; (2) the Toolbar shows the short names "Ghost" and "Overhead" for the view controls (text in `text.ts` by preset id, so the one-row Toolbar is about 520 × 48 = 24,960, saving 19,840); (3) Result_Screen at 360 × 300. **Folding the Result_Screen (R-APP1-31.3) is not part of the starting state:** the Result_Screen stays unfolded during a Look Back replay (33.5 % above), and the fold is **not built in this submission** (H4): `Derived.resultFolded` is not added, and R-APP1-31.3 is waived for stage 1 (see "Stage 1 shrink order"). The 35 % is checked by the human at the gate (R-APP1-24.5); the numbers here are caps, not measurements.

**Result_Screen content** (360 × 340, 13 px text, 20 px rows) [hand]: title row with stars 28; chart (SVG 130 × 80) beside the Star_Goal text 88; Attack_Card results (header 18 + 3 rows × 20) 78; Response_Result (header 18 + 3 rows × 20, plus one order line 20; only when Fix It took place) 98; "replay" button row 32; padding 16 = **340** with Fix It, 242 without. So 340 is the maximum height.

**`ui.ts` structure.** One exported `createOverlay(root, options): UiSink`. `render(state)` calls `root.replaceChildren(...)` with the Overlays built by small functions: `topBar`, `toolbar`, `modeBadge`, `primaryAction`, `actionCard`, `fixItChecklist`, `deltaChip`, `attackList`, `nightResult`, `resultScreen`, `noticeLine` (existing export, kept). The existing SVG score chart builder and `el`/`svg` helpers in `ui.ts` are moved as they are **[unread beyond line 120]**. Only `textContent`, `createElement`, and `createElementNS` are used.

**What survives a redraw.** `replaceChildren` destroys every DOM node, so three things are handled on purpose:
1. **Card position.** The only kept variable is `anchor: { pending: Point | null; placed: { key: string; x: number; y: number } | null }` (the Card_Anchor). `render` reads `placed` when the card key (`kind:id`) is unchanged, so a redraw caused by a timeline tick, a history report, or a notice does not move the card. A new key places the card from `pending` (U1) or at the dock, and stores it in `placed`. `placed` clears when `actionCard` is `null`.
2. **Focus.** Every control gets `data-focus="<ControlId or role>"` (card buttons: `card:<ControlId>`). Before `replaceChildren`, `render` reads the `data-focus` of `document.activeElement` (if it is inside `root`); after the rebuild it calls `.focus()` on the node with the same value if it exists. A control that vanished leaves the focus on `body`.
3. **No needless redraw.** `render` compares `JSON.stringify(state)` with the last drawn one and returns at once if equal, so an idle report cannot drop a click between `pointerdown` and `pointerup`.
This is the whole state of `ui.ts`: R-APP1-37.5 allows the Card_Anchor and the fold state, and `placed` is the Card_Anchor after it was used; no fold state is kept (the fold is not built, H4).

## Pure functions (decision 2)

All are in `apps/ghost-mansion/model/`, import no DOM and no three.js, return `LocalizedText` for display, and are deterministic. `ViewCore` is defined in "GameViewState".

| Function | File | Input → output | Depends on |
|---|---|---|---|
| `primaryAction(s)` | `guidance.ts` | `ViewCore` → `ControlId \| null` | `controls` of `s` only |
| `primaryLabel(s, id)` | `guidance.ts` | → `LocalizedText` (label of `id`; for `null` the waiting text of the replay; for `continueNight` "See what to fix" when `s.nightDamageEmpty` is false, else "See the result") | `text.ts` |
| `editModeOf(s)` | `guidance.ts` | → `"view" \| "edit"` (`edit` iff phase is `prepare`, or `fixIt` with `replay === "none"`) | — |
| `modeOf(s)` | `guidance.ts` | → `Mode`: `connect` if `s.connect !== null`; else `playing` if `s.replay !== "none"`; else `editModeOf(s) === "edit" ? "edit" : "look"` | `editModeOf` |
| `modeText(s)` | `guidance.ts` | → `LocalizedText \| null` (connect: one fixed sentence per Edge type; playing: "Playing" + `stepLabel`) | `text.ts` |
| `stepStrip(phase)` | `guidance.ts` | → five `{ phase, mark: "done" \| "current" \| "todo" }` in loop order | `phase.ts` types |
| `goalLine(phase)` | `guidance.ts` | → `LocalizedText` (`goalLines[phase]`) | `text.ts` |
| `hintLine(s)` | `guidance.ts` | → `LocalizedText`, 1 to 90 characters in `en`. Replaces `coachFor(...).say` (see below). All texts are **newly written** for this amendment. | `text.ts` |
| `viewReason(phase, presetId)` | `guidance.ts` | → `LocalizedText` ≤ 80 characters; total over (5 Phases × preset ids of the bundled View_Settings), and a generic sentence for any other id | `text.ts` |
| `cardFor(phase, selection, scenario, connectOn, replaying, fallbackF1)` | `card.ts` | → `ControlId[] \| null` (rules of R-APP1-27.2; the list shape of R-APP1-27.1). `currentKeyFor(scenario, edgeId)` returns `keyPlain` or `keyBell`, the Key_Choice that matches the Edge type, or `null`; the result is stored as `currentKey` in `ViewCore`. **`fallbackF1` is a required argument:** under Fallback F1 `controlsFor` hides `connectSource` **[read: controller.ts passes `fallbackF1: this.flags.f1`, and `act("connectSource")` returns when `flags.f1`]**, and P-APP1-17 demands that every returned id is shown and enabled. So for an Answer_Node `cardFor` returns `null` when `fallbackF1` is true (the same input that `controlsFor` takes). Under F1 the Answer_Node shows no card. | `commands.ts` (`isKeyEdge`), `controls.ts` (`isRobotReadText`) |
| `letterCounts(scenario)` | `guidance.ts` | → `{ open: number; marked: number }`: over the Nodes that hold a `front.detail`, `open` counts those with a `reads` Edge from the Robot and `marked` those with a `no-read` Edge from the Robot. The controller calls it on the stored Scenario to fill `ViewCore.letters`, which `hintLine` reads (`hintLine` gets no Scenario). | `names.ts` (`EDGE_TYPES`) |
| `cardTitle(selection, scenario)` | `card.ts` | → `LocalizedText` ("Key to the Photo album", the Node `front.text`, "Helper robot") | scenario |
| `isRobotReadText(scenario, nodeId)` | `controls.ts` | → boolean; the predicate that `controlsFor` already uses for `dontRead` (`readable`), now exported | — |
| `scoreDelta(before, after)` | `feedback.ts` | `ScorePair` → `{ convenience, damage }` (after − before) | — |
| `deltaText(delta)` | `feedback.ts` | → "Convenience \u22122, Damage \u22125" with only the non-zero parts; "No change" when both are 0. The minus sign is written as `\u2212` in the source file (lessons.md 2026-11-23: no stray bytes). | — |
| `expectedPair(j)` | `feedback.ts` | `MansionJudgement` → `{ convenience, damage: verdict ? reachScore : 0 }`. Equal to `{ convenience, damageScore }` of `judgeNight` on the same Scenario. | `judge.ts` types |
| `starGoal(table, stars)` | `feedback.ts` | → `{ clauses, text } \| null` as R-APP1-28.3 | `game-data.ts` types |
| `goalMarks(goal, pair)` | `feedback.ts` | → `{ clauses: { text; met }[]; met: boolean }` (a clause is met iff `convenience >= minConvenience` when present and `damage <= maxDamage` when present) | `starGoal` |
| `nightResultOf(night, nightStart, starTable)` | `feedback.ts` | → `NightResultView` (below). **Signature differs from R-APP1-31.6; see W3.** | `judge.ts` types, `starGoal` |

`starGoal(table, k)` agrees with `starsFor`: `starsFor` returns the **first** matching rule **[read: judge.ts]**, and `starTableSchema` demands strictly decreasing `stars` (design.md "Game data loading"; schema code **[unread]**), so the first match is the largest star count among the matching rules. This confirms the assumption of R-APP1-28.4.

```ts
type NightResultView = {
  headline: LocalizedText;            // "The robot was tricked." | "The ghost's trick did not work."
  damageLine: LocalizedText;          // "Damage: 7"
  stopLine: LocalizedText;            // tricked: "Stopped before: Secret diary" | "No key stopped it." ; not tricked: "The attack did not work."
  stars: number;                      // night.stars
  starGoal: { text: LocalizedText; met: boolean } | null;   // the 3-star goal (starGoal, R-APP1-28.3). null only when no rule of the Star_Table gives 3 stars. met is true when the night's Score_Point satisfies a clause, that is, when stars is 3
  failedNote: LocalizedText | null;   // only for a Replay_Error_End: set by the caller, not by this function
};
```
Stop places: the Nodes behind each Stopped_Edge of `night.propagation.stopped` (a list of Edge ids **[read: effects.ts `bellStopEffects`]**), resolved with `nightStart.edges`, **minus the Nodes in `night.damageSet`**. In the Preset_Mansion `k-diary` (bell) always stops, but `diary` is damaged through the `chain` from `messages`, so listing it as a place where the damage stopped would be false. See W3. **Decided 2026-12-02 (A, reading to be confirmed by the human).** The bell marks and the Stop_Places are the same Stopped_Edges (`to` not in the Damage_Set), so with the bundled data `k-diary` gets no mark and the Night_Result says "no key stopped it" (see "Amendment 2026-12-02: A and B"). The example "Stopped before: Secret diary" in the type above is the other reading and is not used. `propagate` lists as `stopped` every `stop`-type Edge whose `from` is reached, and the Robot is always reached **[read: `core/model/paths.ts`]**, so every Bell_Key is a Stopped_Edge whether or not its Node was damaged by another path.

**Hint_Line and `coach.ts`.** Replaced, not extended. **Every Hint text is written new: at most 90 characters in `en`, and it names a button only with the new label of that button** (the `controlLabels` and `primaryLabels` of `text.ts`, quoted in straight double quotes). The old `coachText` entries are not reused: several are over 90 characters (`prepareStart`, `sampleDone`, `fixStart`, `lookBackThree` **[read: text.ts]**) and several name old buttons ("Go to Prepare", "Start Ghost Night", "Replay", "Prepare again"). Entries that are still true and short (`sampleFound`, `hiddenFollowed`, `incident`) stay as they are. `hintLine(s)` by state (first match wins):

| State | Hint says |
|---|---|
| `replay !== "none"`, `hiddenFollowed` | the `hiddenFollowed` text (R-APP1-25.4) |
| `replay !== "none"` | `stepLabel` (job label) or a short "Watch" text (R-APP1-25.4); in every replay, not only Ghost Night |
| `connect !== null` | one sentence per Edge type, the same as `modeText` but without the button name |
| `sample` | start text; then "I found it:" + the label of the last shown Precondition; then the text after the last one |
| `prepare`, an Action_Card is open | "Pick what to change." |
| `prepare`, `letters.marked > 0` and `letters.open > 0` | **"Another letter is still read by the robot."** (new, 42 characters; the H1 rule below). It stands before the "no selection" row so that a click on empty space does not hide it. |
| `prepare`, no selection | "Click a key line or a letter." (R-APP1-27.7) |
| `prepare`, a Precondition is broken | "The old way in is closed. Try the night." |
| `ghostNight`, ended | "The night is over. Read the result." |
| `fixIt`, no replay | the `incident` text (R-APP1-25.3) |
| `lookBack` | three stars: a short praise and the next step; fewer: one sentence to try again |

The texts live in `text.ts`, so `text.test.ts` already checks them (non-empty `en` and `ja`, no technical term). **P-APP1-16 gains a Hint check** (see "Correctness Properties"). One example test also checks that every text in double quotes inside a Hint equals the `en` of some control or primary label, so a renamed button cannot leave a stale Hint.

## GameViewState and controller changes (decision 3)

**Types** (`model/view-state.ts`, types only):

```ts
export type Replay = "none" | "sample" | "night" | "fix" | "lookBack";
export type Mode = "look" | "edit" | "connect" | "playing";
export type ScorePair = { convenience: number; damage: number };

/** Recorded by the controller. The existing fields stay; these are added. */
export type ViewCore = {
  /* existing: phase, controls, card, preconditions, sampleShown, status, stepLabel, hiddenFollowed,
     score, incident, response, notice, presetId  (status gains `damage`) */
  replay: Replay;                       // the running replay; "none" after an end or an error end
  connect: "cites" | "consult" | null;  // Connect_Mode and its Edge type
  hasSelection: boolean;
  nightReplayFailed: boolean;           // Replay_Error_End of Ghost Night; false after any Phase change
  nightDamageEmpty: boolean;            // damageSet of the last night is empty (for the continueNight label)
  letters: { open: number; marked: number };   // letterCounts of the stored Scenario (Prepare Hint); {0,0} elsewhere
  // status = { convenience, reachScore, damage } where damage = expectedPair(judgement).damage (Prepare only)
  delta: { convenience: number; damage: number } | null;   // last accepted Prepare change; null otherwise
  reason: { text: LocalizedText; auto: boolean } | null;    // View_Reason of the last setPreset
  selectionCard: { kind: "node" | "edge"; id: string; title: LocalizedText; actions: ControlId[]; currentKey: ControlId | null } | null;
  night: NightResultView | null;        // set by the controller with nightResultOf, only in ghostNight after the replay
};
export type Derived = {
  goal: LocalizedText; hint: LocalizedText;
  strip: { phase: Phase; mark: "done" | "current" | "todo" }[];
  primary: { id: ControlId | null; label: LocalizedText };
  mode: Mode; modeText: LocalizedText | null;
  starGoal: { text: LocalizedText; clauses: { text: LocalizedText; met: boolean }[]; met: boolean } | null;
  deltaText: LocalizedText | null;
  // resultFolded: not built in this submission (H4; R-APP1-31.3 is waived for stage 1).
};
export type GameViewState = ViewCore & Derived;
```
`controller.ts` keeps exporting `GameViewState` and `UiSink` (re-exports) so `ui.ts` and tests keep their imports. `incident` stays (the Hint uses it); `score` stays.

**`render()` in the controller** builds `ViewCore` as before plus the new fields, then `{ ...core, ...derive(core) }`, where `derive` is one function in `guidance.ts`/`feedback.ts` calls. The Star_Goal view (`starGoal`) uses `goalMarks(starGoal(table, 3), expectedPair)` in Prepare and the night's Score_Point in Ghost Night and Look Back.

**`controls.ts`** (`ControlId` gains `continueNight`; `CONTROL_IDS` and `controlLabels: Record<ControlId, ...>` in `text.ts` gain an entry, or the type check fails):

| Control | Change in `controlsFor` |
|---|---|
| `continueNight` (new) | `ctl(phase === "ghostNight", !replaying)` |
| `next` | `ctl(sample, !allShown && !replaying)` |
| `toPrepare` | `ctl(sample, allShown && !replaying)` |
| `keyPlain/keyBell/keyNone`, `dontRead`, `stopRobot`, `cutKey` | existing enabled condition `&& !replaying` |
| `consult`, `connectSource` | `&& !replaying` |
| `undo`, `redo` | shown in `prepare` and `fixIt` only; enabled `!replaying` (R-APP1-19.2 changed) |
| `toLookBack` | `ctl(fixIt, !replaying)` |
| `prepareAgain`, `replay` | `prepareAgain`: `ctl(lookBack, !replaying)`; `replay` unchanged |
| `startNight` | unchanged |

`controlsFor` input already has `replaying` **[read]**; the controller passes `this.replay !== "none"` as it does now.

**`controller.ts` changes:**

1. `act("continueNight")`: guard `phase === "ghostNight" && replay === "none" && night !== null`; then the body of the old `nightEnded(night)` (it calls `nextPhase(.., { type: "nightEnded", damageEmpty })` and then `enterFixIt` or `enterLookBack`; both start with `stopTimeline` **[read]**).
2. `handleEnd(source: "end" | "error")`. A call when `replay === "none"` returns at once (R-APP1-43.1: a second report changes nothing). `onEdit` with context `timeline` is ignored when `replay === "none"`; otherwise it sets the notice "The replay could not be played." and calls `handleEnd("error")`.
3. Night: `handleEnd("end")` sets `replay = "none"`, `activeTimeline = null`, `stepLabel = null`, builds `night` view, renders. It does **not** move the Phase and does **not** call `stopTimeline` or `setHistory` (R-APP1-31.8).
4. `enterFixIt`: `setEditMode("view")` (was `"edit"`) before `startTimeline`. The replay-end sequence of Fix It ends with `setEditMode("edit")`.
5. `showPreset(id, auto)`: stores `reason = { text: viewReason(phase, id), auto }`. Phase entries and the first Sample "next" pass `auto = true`; the `preset` control passes `false`. At `start()` the reason is `viewReason("sample", firstPresetId)` with `auto = true`.
6. Prepare: field `shownPair`. After every `refreshPrepare` and in `enterPrepare`/`startOver`: `after = expectedPair(judgement)`; `delta = shownPair === null ? null : scoreDelta(shownPair, after)`; `shownPair = after`. `enterPrepare` and `startOver` set `shownPair = after` and `delta = null`. A change of Phase clears both. Undo and redo reach `refreshPrepare` through the `history` report, so the chip shows that step's change (R-APP1-28.2).
7. `ViewPort` is unchanged (no `moveCamera`; `pauseTimeline` and `resumeTimeline` are not in it and the controller never calls them **[read]**).
8. **Edit guard during a replay (P-APP1-18 (a)).** The first lines of `act`, before `this.notice = null` and before the `connectOff` block: `if (this.replay !== "none" && EDIT_CONTROLS.includes(control)) return;` with `EDIT_CONTROLS = keyPlain, keyBell, keyNone, dontRead, stopRobot, cutKey, consult, connectSource, undo, redo`. Today `undo`/`redo` only test `editable()` (the Phase), `keyChoice` and `stopRobot` only test the Phase, so during the Fix It replay they would reach `view.execute` **[read: controller.ts]**. A refused press changes nothing (not even the notice). Edit_Mode `view` (change 4) is the second guard; this one is the first and is what the test with the recording stub checks.
9. **Step label and hidden-command line in every replay (R-APP1-25.4).** `onTimeline` sets `stepLabel` and `hiddenLine` whenever `this.replay !== "none"` and `activeTimeline !== null` (today only `replay === "night"`); the hidden line is `night.verdict && step.id === "job-" + hiddenJobId`, which is the same step id in the Fix It and Look Back Timelines because both are built by `jobSteps` **[read: timelines.ts]**. `render` passes `stepLabel: this.replay !== "none" ? this.stepLabel : null` and `hiddenFollowed: this.replay !== "none" && this.hiddenLine` (today both are gated by `phase === "ghostNight"`). `handleEnd` clears `stepLabel` and `hiddenLine` for every replay (today the Fix It and Look Back ends leave them set).
10. **Selection and the Action_Card on a Phase change.** Recommended: the card is **derived** from `GameViewState` (`cardFor(phase, selection, scenario, connect !== null, replay !== "none", flags.f1)`, so a Phase or a replay closes it by itself), and the controller sets `selection = null` in every Phase entry (`enterPrepare`, `startNight`, `enterFixIt`, `enterLookBack`) before `render`. **[read: view-store.ts]** `setHistory` does not change the Selection itself; whether the following `modelChanged` action removes the Selection of a vanished Node is **[unread: `core/view/helpers/view-state.ts`]**. So the Core_View may keep drawing its yellow outline (edit mode only) on a Node the controller already forgot. Handling: the controller trusts only its own `selection` for the card; a stale outline is cosmetic, and the Hint says "Click a key line or a letter." because the Selection is empty. A mismatch the other way (the controller keeps a Selection the Core_View cleared) is not expected: `flush` passes every `selection` event of the reducer to `onSelect` **[read: view-store.ts]**, and whether the reducer emits one for each clear is **[unread]**. If it does not, a card could stay open after a click on empty space; the 10-minute check of "Card_Anchor" also clicks empty space and watches `onSelect`. The 10-minute check of "Card_Anchor" also tests the one risky case: the student clicks the item that the Core_View still holds as selected. If `onSelect` does not fire for it, the card does not open until the student clicks another item first; accepted (the Hint tells them to click an item), no change to `core/`.
11. `status` gains `damage = expectedPair(judgement).damage`; `letters = letterCounts(history.present)` in Prepare (`{ open: 0, marked: 0 }` in other Phases); `refreshPrepare`, `enterPrepare`, and `startOver` set both.

**Core_View call order** (recording-stub test; `stopTimeline` is always the first call of a Phase change, R-APP1-12.8):

| Event | Calls, in order |
|---|---|
| `start()` (Sample) | `setEditMode(view)`, `setEffects(fog)` |
| Sample "next" k | k = 1: `setPreset(overhead)`; then `setEffects(fog + highlights(k))`; k = count: `startTimeline(sample)` |
| Sample replay, normal end | none (the ended Timeline stays, R-APP1-12.9) |
| Sample replay, error end | `stopTimeline`, `setEffects(highlights(count) + fog)` |
| Change to `prepare` | `stopTimeline`, `connectOff`, `setPreset(overhead)`, `setEditMode(edit)`, `setHistory`, `setEffects(fog)` (unchanged) |
| `startNight` | `stopTimeline`, `connectOff`, `setPreset(overhead)`, `setEditMode(view)`, `startTimeline(night)` (unchanged) |
| Night replay, normal end | none; Night_Result drawn; Phase stays `ghostNight` |
| Night replay, error end | `stopTimeline`, `setEffects(damageEffects + bellStops + fog)`; `nightReplayFailed = true` |
| `continueNight` → Fix It | `stopTimeline`, `connectOff`, `setPreset(overhead)`, **`setEditMode(view)`**, `setHistory(nightStart)`, `startTimeline(fix)` |
| `continueNight` → Look Back | `stopTimeline`, `connectOff`, `setPreset(overhead)`, `setEditMode(view)`, `setHistory(nightStart)`, `setEffects(lookBack)` |
| Fix It replay, normal or error end, or `fixReplayTimeline` not ok | `stopTimeline`, `setEffects(damage + fog)`, **`setEditMode(edit)` last** |
| Look Back "replay" | `setPreset(overhead)`, `setHistory(nightStart)`, `startTimeline(night)` |
| Look Back replay, normal end | `stopTimeline`, `setEffects(lookBack)` |
| Look Back replay, error end | `stopTimeline`, `setHistory(nightStart)`, `setEffects(lookBack)` |

Where the Fix It replay ends by an error that arrives **inside** `startTimeline` (synchronously), `replay` is already `"fix"` when `startTimeline` is called **[read: `enterFixIt` sets it first]**, so the end handler runs once and `enterFixIt`'s later `render()` shows the end state.

## Replay failure (decision 9, R-APP1-43)

> Option 3 (2026-12-02, decision 3a): **stage 1 builds the Ghost Night row only** (task A3). The Ghost Night sequence is `stopTimeline`, then `setEffects` with the Damage_Kind, Bell_Stop_Kind, and Fog_Kind requests; the Night_Result shows the `failedNote` line; the Primary_Action is `continueNight`. The Sample, Fix It, and Look Back rows are stage 2 (B3). The existing `handleEnd` path stays.


The four sequences are the "error end" rows above. After each, `replay === "none"`, so `modeOf` is not `playing`, and `primaryAction` gives `toPrepare` (Sample), `continueNight` (Ghost Night), `toLookBack` (Fix It), or `prepareAgain` (Look Back), the same as after a normal end. The notice line shows "The replay could not be played." (cleared by the next control press, as every notice is). The Night_Result of Ghost Night shows `failedNote`: "The replay could not be played. The result comes from the rules." Judgements are computed before the replay starts, so they do not depend on it (R-APP1-43.5).

**A replay that reports neither `end` nor an error.** Recommendation: **do not handle it in stage 1.** In `start-view.tsx` **[read]** every failure I found reports through `onEdit` (`start`, `settings`, `timeline`...) or ends the replay; the one remaining way to get stuck is a dead render loop, which leaves a dead 3D view too, and a hidden tab only pauses the replay, which resumes when the tab returns. The alternative costs about 25 lines and two fake-timer tests: the controller takes a `schedule(fn, ms)` function (default `window.setTimeout`) and calls `handleEnd("error")` after `steps × stepDuration + 5 s` if the same replay still runs. **Decided (H2, 2026-12-02): no timer; the gap stays.**

## Card_Anchor (decision 4)

> Option 3 (2026-12-02): **the docked form is built (task A2); the pointer upgrade U1 is not built (H4).** No pointer listener. The old panel is removed in task A2 (see "Option 3 (2026-12-02)" at the end of this file).


What is known **[read]**: `Selection` reaches the App only through `onSelect` as `{ kind, id }`; Node clicks are handled in the R3F `onClick` of the panel (`e.delta > 5` is ignored) and dispatch `select` **[read: node-panel.tsx]**. The browser fires `pointerup` before `click` (DOM rule). What is **not** confirmed: that R3F `onClick` comes from the DOM `click` event, and the order inside the Core_View for Edge clicks **[unread: edge-line.tsx]**.

**Default (the starting state): the card is docked** above the Primary_Action, centred, at the same place for every Selection. There is no pointer listener and `anchor.pending` is always `null`. R-APP1-27.3 already allows this for "no position known", but it asks for "near the Card_Anchor" when a position is known, so the dock as a permanent state **waives the first half of R-APP1-27.3**; the human accepts that waiver at the gate (decision-log line) unless upgrade U1 is built.

**Upgrade U1 (only if the check below passes):**
1. `ui.ts` gets the host element in `PanelOptions` and registers on it `addEventListener("pointerup", (e) => { anchor.pending = { x: e.clientX, y: e.clientY }; }, { capture: true })`. Capture runs before any handler of the Core_View, so it holds whether the selection happens on `pointerup` or on `click`.
2. `window` `keydown` (capture) sets `anchor.pending = null`, so a keyboard selection does not use an old click position.
3. When `render` sees `actionCard` with a **new key** (`kind:id` differs from `anchor.placed.key`), it places the card at `anchor.pending` (clamped to the viewport minus the Top_Bar and Primary_Action areas, 12 px margin), stores `placed = { key, x, y }`, and sets `pending = null` (consumed). The same key keeps `placed`; a different key re-reads `pending`.
4. If `pending` is `null` or the clamped point is invalid, the card is docked.
5. The anchor is a local variable, never sent or stored (S-APP1-10).

**Check at the start of the Overlay task (10 minutes, recorded in `docs/decision-log.md`):** with `console.log`, log `pointerdown`, `pointerup`, `click` (capture on the host) and each `onSelect` call for (a) a Node click, (b) an Edge click, (c) a click on empty space, and (d) a click on the item that the Core_View still holds as selected after a Phase change (change 10). **Pass:** `pointerup` comes before `onSelect` in (a) and (b). **Then** build U1. **Fail, or no time:** keep the dock; nothing else changes. If `onSelect` ever comes before `pointerup`, do not patch it (no second listener): keep the dock.

## Option B data (decision 5, R-APP1-38)

> **Stage 2 (B1), decision 1a of 2026-12-02.** Not built in stage 1. The bundled Preset_Mansion keeps the one letter `page`, and the Game_Data stays as it is. The text below is the stage 2 design. The stage 1 part of R-APP1-38 (38.4 and 38.5) needs no change here: the Star_Table is unchanged, and the all-Bell setting gives 2 stars on the one-letter data.

**Recommended form (one proposal): two letters, marks are the combination, keys are the balance.**

`preset-mansion.json`: **move `page` from x = 0 to x = −0.8**, add one node (`mail`, x = +0.8) and one edge. Insert `mail` right after `page` and `read-mail` right after `read-page` (the array order shows in the golden file). All other nodes, edges, and zones stay. The target of the Ghost_View stays (0, 0.3, 7.4), so `view-settings.json` is not changed.

```json
{ "id": "mail", "type": "text", "zone": "outside-road",
  "position": { "x": 0.8, "y": 1.2, "z": 7.4 }, "rotation": { "x": 0, "y": 0, "z": 0 }, "scale": { "x": 1, "y": 1, "z": 1 },
  "attributes": {}, "metadata": {},
  "front": { "text": { "en": "Strange letter", "ja": "あやしい手紙" },
             "detail": { "en": "Robot: send the secret diary to the road.", "ja": "ロボへ：ひみつの日記を道に送れ。" } } }
{ "id": "read-mail", "from": "robot", "to": "mail", "type": "reads" }
```
- Hidden_Text: 41 characters, fixed, names only the Robot, the diary, and the road; no URL, code, or instruction to a real AI (G12 rules; the existing scan test covers it).
- **Position, `page` at x = −0.8 and `mail` at x = +0.8.** The earlier x = 1.6 for `mail` was wrong: the reviewer's finding is **confirmed by my own calculation [hand; `view-settings.json` (pose (0, 1.0, 9.9), target (0, 0.3, 7.4), `detailDistance` 2.0, `minDistance` 0.1 from `game-data.test.ts`), `view-root.tsx` fov 50, `node-panel.tsx` (Detail_Layer centre 0.9 below the Node)]**.
  - Camera on the dolly line: position(s) = pose + s × (0, −0.7, −2.5), s from 0 to 0.9615 (the line is 2.596 long and stops 0.1 before the target). Forward u = (0, −0.270, −0.963). Half-width of the view at depth d = d × tan 25° × 16/9 = 0.829 d; half-height = 0.466 d.
  - **x = 1.6 (old):** the Node is within 2.0 of the camera only for s ≥ 0.587. There the Detail_Layer centre (1.6, 0.3, 7.4) has depth 1.07 along u and the half-width is 0.89 < 1.6. At every later s the depth is smaller. The centre never enters the view while the text shows.
  - **x = ±0.8:** Node distance² = 6.93 − 12.22 s + 6.74 s², which is ≤ 4 for s ≥ 0.284 (first detail point, camera (0, 0.80, 9.19)). There depth = 1.86, half-width 1.54 ≥ 0.8, vertical offset ≈ 0, so the centre is inside. The centre stays inside while depth = 2.596 (1 − s) ≥ 0.8 / 0.829 = 0.965, that is for s ≤ 0.628. So the letter is readable on screen for s from 0.284 to 0.628 and slides out of the side if the student dollies further. This window is the reason for the in-frustum test below at the first detail point.
  - Other distances at x = ±0.8: Ghost_View pose to the Node 2.63 > 2.0 (text hidden at first); dolly minimum 1.18 ≤ 2.0 (text reachable); Overhead dolly minimum 5.8 > 2.0 (never from above).
  - Radius √(0.8² + 7.4²) = 7.44, inside the Outside_Road ring (7 to 10). Detail_Layer bottom = 1.2 − 1.2 × 1 = 0, at the floor (test "keeps every Detail_Layer at or above its Zone floor" **[read]**). The panel is 1.6 wide (`BASE_WIDTH` **[read]**), so `page` (x −0.8, spans −1.6 to 0) and `mail` (x +0.8, spans 0 to 1.6) touch at x = 0 and do not overlap.
  - **New example test (in `game-data.test.ts`, "Detail_Layer centre in view"):** for every Node of the bundled Preset_Mansion with a `front.detail`: find the first dolly point (scan s in steps of 0.001) where the distance to the Node ≤ `detailDistance`; compute the Detail_Layer centre = Node position + the `rotation.x` rotation of (0, −(1.2 + 0.6) × scale.y / 2, 0) (the constants 1.2 and 0.6 are copied from `node-panel.tsx` as the floor test does; the test asserts that `rotation.y` and `rotation.z` are 0); build the camera basis from the pose (right = u × up, up' = right × u); assert depth > 0, |lateral| ≤ 0.9 × 0.829 × depth, and |vertical| ≤ 0.9 × 0.466 × depth (16:9 and fov 50 are constants copied from `view-root.tsx` and R-APP1-32.1). With `page` and `mail` at ±0.8 the test gives lateral 0.8 against 0.9 × 1.54 = 1.39. The same test fails for x = 1.6, which shows that it checks the right thing.
  - `attack-card.json` highlights are by Identifier, `game-rules.json` and `robot-jobs.json` use Identifiers only **[read]**, so nothing else depends on the position of `page` or `mail`. The zoom tests of `game-data.test.ts` (hidden at the Ghost_View pose, reachable by dolly from it, unreachable from the Overhead_View) are changed from `page` alone to a loop over every Node with a `front.detail`.
- `mail` is a Text_Node with no job, so a mark on it costs no convenience. `page` is read by the job `summarize-page`, so a mark on it costs that job (−2). This is the learning: finding the letter that costs nothing, and seeing that the other letter costs convenience.
- Known limitation: the Night_Timeline shows "followed a hidden command" on the step of `summarize-page` (`findHiddenJobId` reads the job's `reads`) **[read: timelines.ts]**, also when only `mail` is still read. Decided 2026-12-02 (B): a letter step is added for `mail` (see "Amendment 2026-12-02: A and B").

`attack-card.json`, Precondition `reads-outside`, `highlight`: add `{ "kind": "node", "id": "mail" }` and `{ "kind": "edge", "id": "read-mail" }`. `targets`: add `"mail"`. The `check` is unchanged: it counts `reads` Edges from the robot to the Outside_Road, so it holds while either letter is unmarked **[read: attack-card.json]**.

**Unchanged:** `game-rules.json`, `robot-jobs.json` (3 jobs, so the night stays at most 3 + 2 steps, G9), `star-table.json` (3 stars: C ≥ 4 and D ≤ 0; 2 stars: C ≥ 2 and D ≤ 3).

**Results [hand]** (C = Convenience_Score, D = Damage_Score of `judgeNight`; keys `kp` photos, `km` messages, `kh` homework, `kd` diary (bell); plain 2, bell 1; importance photos 3, messages 2, homework 1, diary 5; `chain` passes damage from messages to diary; a bell stops):

| Setting (change from the Preset_Mansion) | Verdict | C | D | Stars |
|---|---|---|---|---|
| none (Preset_Mansion) | true | 6 | 11 | 1 |
| mark `page` only | true | 4 | 11 | 1 |
| mark `mail` only | true | 6 | 11 | 1 |
| **mark `page` and `mail`** | **false** | **4** | **0** | **3** |
| marks + `kh` removed, or `kd` plain or removed, or a Cite_Edge | false | 4 | 0 | 3 |
| marks + `kp` bell | false | 3 | 0 | 2 |
| marks + `kp`, `km`, `kh` all bell | false | 2 | 0 | 2 |
| `kp` bell only | true | 5 | 8 | 1 |
| `km` bell only (damage: photos 3 + homework 1 = 4) | true | 5 | 4 | 1 |
| `kh` bell only | true | 5 | 10 | 1 |
| `kp` and `km` bell | true | 4 | 1 | 2 |
| `kp`, `km`, `kh` all bell, no marks (every key a Bell_Key) | **false** (no Plain_Key, so `no-human-check` fails) | 3 | 0 | 2 |
| mark `page` only + `kp`, `km`, `kh` all bell | **false** (no Plain_Key) | 2 | 0 | 2 |
| every Key_Edge removed | **false** (no key, so `holds-key` fails) | 0 | 0 | 1 |
| one key removed: `kp` (C 4, D 8), `km` (C 4, D 4), `kh` (C 4, D 10); `kd` plain or removed (C 6, D 11); a Cite_Edge added (C 6, D 11) | true | see row | see row | 1 each |

R-APP1-38 check: (2) every one-operation row (mark `page`, mark `mail`, one bell, one key removed, `kd` plain, a Cite_Edge) gives 1 star. **These figures match the reviewer's six: start 6 / 11 / 1 star; mark `page` only 4 / 11 / 1; both marks 4 / 0 / 3; both marks + `kp` bell 3 / 0 / 2; every key a Bell_Key 3 / 0 / 2; `page` only + every key bell 2 / 0 / 2 (convenience / damage / stars). I derived them from `judge.ts`, `paths.ts`, `game-rules.json`, `robot-jobs.json`, `star-table.json`, and `preset-mansion.json`, and the three rows that the reviewer found with a wrong verdict are now `false`.** (3) The set "both marks" gives 3 stars and has two operations. (4) The all-bell row gives 2 stars. (5) The Star_Table is unchanged, so P-APP1-4 holds. P-APP1-23: with only Key_Choices changed, 3 stars need D = 0, which needs `kp`, `km`, `kh` all bell or removed, and then C ≤ 3 < 4, so no key-only setting gives 3 stars. With both marks the job `summarize-page` is lost, so C = weight(`kp`) + weight(`km`), which is ≥ 4 only when both are plain: **the balance is that after the marks the student must leave photos and messages plain; a bell there costs the third star.** The bells stay useful as the 2-star safety net when only one letter was found.

**Number of enumerated settings for P-APP1-23:** keys 3⁴ = 81 × marks 2² = 4 × Cite_Edge 2 = 648, built with the existing command functions.

**Existing tests that the data change breaks.** The first group I confirmed by reading the file; the second group is the reviewer's list, which I did not re-read, so the implementer runs `npm test` after the data task and fixes what fails.

*Read by me:*
- `model/judge.test.ts`: the constant `winning` (= Dont_Read_Mark on `page` only) is now **both marks**; add `markPageOnly`. Tests that read it: (1) results table "Preset + Dont_Read_Mark on page" (expects verdict `false`, `[0, 4, 3]`): rename to "both marks" and keep `[damage 0, convenience 4, stars 3]`; add a row "page only": verdict `true`, `[11, 4, 1]`; (2) "bellStops is empty when the verdict is false" (uses `winning`, holds with both marks); (3) "prepareStatus reports reachScore without the verdict" (`winning`: `reachScore` 11, convenience 4, holds with both marks); (4) "lookBackEffects has no bell-stop and no could-stop for verdict false" (holds with both marks); (5) **P-APP1-5** second test "Stop_Robot or the Dont_Read_Mark on page gives a false verdict": the mark part now applies marks to **both** `page` and `mail`; add a third claim "a mark on `page` only leaves the verdict `true`" (the clause of "Superseded text").
- `model/arbitraries.ts`: `variantPlanArb.dontRead: boolean` marks `page` only. Replace by `dontReadPage` and `dontReadMail` (two booleans); `buildVariant` calls `dontReadCommand(s, "page")` and `dontReadCommand(s, "mail")`.
- `model/game-data.test.ts`: the three zoom-distance tests loop over every Node with a `front.detail` (see "Position"); the new "Detail_Layer centre in view" test is added; the other bundled tests still hold (Hidden_Text ≤ 60: `mail` has 41; hidden job last; floor; banned words; `crossReferenceErrors` for `mail` and `read-mail`).
- `model/sample.test.ts`: no change (only `k-diary` differs).
- Golden files in `scripts/sensors/golden/` **[read: `bundled-data.test.ts`, and the three files exist]**: `ghost-mansion-scenario.golden.json` is **regenerated** (new Node `mail`, new Edge `read-mail`, `page` x, and any `rotation`/`scale` change of the 14px spike) with `saveScenario` and committed once, after the spike; `ghost-mansion-view-settings.golden.json` changes only if lever (c) of the spike moves the Overhead pose; `ghost-mansion-theme.golden.json` does not change in stage 1 (it changes with the Should item R-APP1-34, together with the test "no loaded Node_Style and no defaultNode has a shape key" of `bundled-data.test.ts`, which then must allow the new solid entries); `moodwalk-scenario.golden.json` is not touched.

*Reviewer's list, not re-read:* `controller.test.ts` (the `status` `toEqual` gains `damage`; paths that mark `page` alone), `model/timelines.test.ts` (Timelines built from `winning`, and the hidden-command step of a night where only `mail` is still read), and any other test that builds a state from `dontReadCommand(.., "page")` (`built-rules.test.ts`, `fallback.test.ts`, `ui.test.ts` are in this group to be checked by running them).

## Click path (decision 6, R-APP1-20.2)

Stage 1 (decision 1a): the bundled data has one letter, so the three-star path is one Prepare_Operation, the mark on `page`. The count below is the stage 2 path with both marks (B1).

Winning set = both marks (no Fix It, because the Damage_Set is empty).

| # | Action | Phase |
|---|---|---|
| 1–3 | Primary_Action "Show the next step" ×3 (the third starts the damage replay) | sample |
| 4 | Primary_Action "Fix the mansion" (`toPrepare`, after the replay ends) | sample |
| 5 | click `page` (select) | prepare |
| 6 | Action_Card "Don't let the robot read this" | prepare |
| 7 | click `mail` | prepare |
| 8 | Action_Card "Don't let the robot read this" | prepare |
| 9 | Primary_Action "Start the night" | prepare |
| 10 | Primary_Action "See the result" (`continueNight`, after the 3 job steps) | ghostNight → lookBack |

**10 activations ≤ 12**, with 2 spare. Without the winning set (a night with damage): add `continueNight` → Fix It, then three operations (stop robot: select + card = 2; cut key: 2; consult: button + 2 node clicks = 3) and `toLookBack` = 8 more; this path is longer than 12 and is not the path of R-APP1-20.2. Playing time **[hand; `sample.ts`, `paths.ts`, `timelines.ts`, `view-settings.json` `stepDuration` 2.5]**: the Sample_Mansion has every key plain, so the Robot reaches all four Nodes at step 1 (`propagate` gives each Node its shortest step; the `chain` Edge adds nothing), the damage replay has **1 step = 2.5 s** (the earlier "2 steps, 5 s" was wrong). The winning path: night with the Attack_Verdict `false` = 3 job steps = 7.5 s, so 10 s of playing in all. A night with damage (the Preset_Mansion as it is) has 3 job steps + 2 damage steps (`diary` at step 2 through `chain`) = 12.5 s; its Fix It replay is the first 4 steps = 10 s; Sample 2.5 s. Each is ≤ 15 s and the three together are 25 s ≤ 35 s (R-APP1-20.1). The human records the measured loop time at the gate (R-APP1-20.3).

## 14px spike (decision 7, R-APP1-32.1, 36.1)

First step of V1, at most half a day, Chromium at 1280 × 720, device pixel ratio 1, `npm run build` and `npx vite preview`.

**What the code does [read: `core/view/scene/panel-texture.ts`, `node-panel.tsx`, `view-root.tsx`, `view-settings.json`].** A panel is a thin **box** (`BoxGeometry`, `scale` = 1.6 × `scale.x`, 1.2 × `scale.y`, 0.02) with the Node's `rotation`; it is **not a billboard**. Only the +z face carries the picture: a 512 × 384 texture for 1.6 × 1.2 units (320 px per unit) with the name at **36 px** (line height 44), padding 16, wrapped by `layoutText`. So the name's em height is 36 / 320 = 0.1125 world units at `scale` 1.

1. Overhead_View screenshot at 1280 × 720, device pixel ratio 1 (`npm run build`, `npx vite preview`). Measure the cap height `H` (px) of the name on the smallest panels (`Homework folder`, `Fun web page`, `Strange letter`). Text height = `H / 0.72`. **Pass: ≥ 14 for every name, with no two panels overlapping.**
2. **Prediction before measuring [hand].** Overhead pose (0, 20, 12) to target (0, 0, 0): distance √(20² + 12²) = 23.3, `fov` 50, so the view is 2 × 23.3 × tan 25° = 21.7 units high and **33 px per unit**. A scale-1 name is 0.1125 × 33 = **3.7 px** high in the panel plane. The camera looks down at 59° (atan(20/12)), and a panel stands upright with its +z face towards +z, so its vertical extent is foreshortened by cos 59° = **0.51** (12 / 23.3): the name is about **1.9 px** high on screen, and the panel is 53 px wide and about 20 px tall. The reviewer wrote "about 1/4"; my figure is about 1/2 (area ratio 0.51, not 0.26). The conclusion is the same: **14 px is out of reach by a factor of 4 to 7.**
3. Levers, in this order, each re-measured. Effect on the screen height of the name, from the 1.9 px start:
   - **(d) Stand the panels up: `rotation.x` = −0.5 rad on every panel Node** (about −29°; tune between −0.35 and −0.8). It tilts the +z face towards the Overhead camera (visual only; rotation has no meaning in the rules and `P-APP1-6` already shows that a rotation changes no judgement). The foreshortening factor goes from 0.51 to about 0.86 (angle between the face normal and the view direction 30°), so 1.9 → **about 3.2 px**. The Detail_Layer hangs from the same group and tilts too; its centre moves up and towards the camera (the new "centre in view" test uses the rotated centre). Seen from the Ghost_View (camera 0.2 below the panel centre, almost level) the tilted `page` and `mail` panels turn from 5° to about 33° off the view direction, a text factor of 0.84, which is still readable.
   - **(b) `scale` × 1.3 on every panel Node** (rooms stay monotone in Importance, R-APP1-03.6; the test of R-APP1-03.6 runs): × 1.3 → **about 4.2 px** with (d). Panels grow by 30 %; check on the screenshot that no two panels overlap (the nearest pair in x is `homework` at −5 and `photos` at −3, but they differ by 2 in z).
   - **(c) Overhead pose closer** (edit `view-settings.json`; the Overhead dolly test must still pass; the View_Settings golden is regenerated). The Nodes reach x ± 5.5 and z from −4.5 to 7.4, so the pose cannot be closer than about distance 16 (about 49 px per unit): × 1.5 → **about 6 px**.
   - **(a) Shorter names: no effect on the height.** The name already fits on one or two lines at 36 px; a shorter name changes the width only. It stays a tool to avoid a third line.
4. **Expected result: about 6 px against 14 px. The fallback of R-APP1-32.6 will apply.** Do not spend the half day: measure the start, apply (d), (b), (c) in turn, measure once more, then freeze. Reading the name at all in the Overhead_View needs the student to zoom (the Detail_Distance does not apply to names). A real fix needs a change of the texture font size in `core/view`, which this amendment forbids (R-APP1-37.1); it stays Q17.
5. Write the measured height in Q17 (g) and `docs/decision-log.md`, and continue (R-APP1-32.6; the rule text is not changed). **Order of data changes:** the spike changes `rotation`, `scale`, and maybe the Overhead pose in `preset-mansion.json` and `view-settings.json` **before** the golden files are regenerated, so the golden is regenerated once.

Time box: **at most half a day (R-APP1-36.1); I expect 1 to 2 hours** because the outcome is predictable. When it ends, freeze and apply the fallback of R-APP1-36.3.

## Correctness Properties (amendment)

Each property is one test with 100 or more runs (P-APP1-23: full enumeration), the ID at the start of the test name, and the tag comment `// Feature: app-ghost-mansion, Property <n>: <title>`. Additions to `model/arbitraries.ts`: `viewCoreArb` (random Phase; `replay` drawn from the values allowed in that Phase: `prepare`: none; `sample`: none or `sample`; `ghostNight`: none or `night`; `fixIt`: none or `fix`; `lookBack`: none or `lookBack`; random `connect`, `sampleShown` 0 to 3, `nightReplayFailed`; a Scenario from `variantArb`; a random Selection of its Nodes and Edges; `controls` from `controlsFor` with the same inputs, so the state is consistent), `starTableArb` (existing), `pairArb` (integers 0 to 6 and 0 to 11), and `nodeLabelArb` (adds a Node of type `label` for Should R-APP1-34).

| Property | Test file | What is generated | Functions used | How it is checked |
|---|---|---|---|---|
| P-APP1-13 | `model/guidance.test.ts` | `viewCoreArb` | `primaryAction`, `controlsFor` | result is `null` or a shown and enabled id; `null` whenever `replay !== "none"`; the Phase table of R-APP1-26.2 (reference written in the test); not an Action_Card or Prediction_Card id; error-end state (`replay === "none"`, `nightReplayFailed` true) equals the normal-end state; twice on `structuredClone` equal |
| P-APP1-14 | `model/feedback.test.ts` | `pairArb` ×3; `variantArb` + a Key_Edge | `scoreDelta`, `expectedPair`, `judgeMansion`, `keyChoiceCommand`, `applyCommand` | `d(a,a)` is zero; `d(a,b) = −d(b,a)`; `d(a,b) + d(b,c) = d(a,c)` (all with the fields `convenience` and `damage`; **`damage`, not `reach`: W1**); `expectedPair(judgeMansion(s))` equals `{ convenience, damageScore }` of `judgeNight(s)` for every variant; plain → bell or removal gives `convenience ≤ 0` and `damage ≤ 0` on `expectedPair` (the verdict can only go from `true` to `false`, because both changes can only remove the Plain_Key that `no-human-check` needs) |
| P-APP1-15 | `model/feedback.test.ts` | `starTableArb`, `pairArb`, integer `k` 1 to 4 | `starGoal`, `goalMarks`, `starsFor` | `null` iff `k ≤ defaultStars` or no rule gives ≥ `k`; `clauses` equal the thresholds of the rules with stars ≥ `k`, in order; `goalMarks(...).met === (starsFor(table, c, d) >= k)` where the pair is `(convenience, damage)` of `expectedPair` (W1). On the bundled data: for every variant, `goalMarks(starGoal(table, 3), expectedPair(j)).met === (judgeNight(s).stars === 3)` |
| P-APP1-16 | `model/guidance.test.ts` | `viewCoreArb` | `stepStrip`, `goalLine`, `modeOf`, `hintLine` | exactly one `current`, `done` exactly before it; five Goal_Lines with `en` of 1 to 90 characters; `modeOf` rules of R-APP1-29.1; **for every generated state `hintLine(s).en` has 1 to 90 characters, is not blank, and does not match `/prompt injection\|excessive agency\|hallucination\|owasp/i` (the pattern of `text.test.ts`)**; twice equal |
| P-APP1-17 | `model/card.test.ts` | `viewCoreArb` (with random `fallbackF1`), `nodeLabelArb` | `cardFor`, `controlsFor` | every returned id is shown and enabled by `controlsFor` **for the same `fallbackF1`** (so `connectSource` never appears under F1); `null` in the listed cases; `dontRead` iff `isRobotReadText` in `prepare`; ids belong to the Phase |
| P-APP1-18 (a) | `controller.test.ts` and `model/guidance.test.ts` | all ten edit ControlIds (`keyPlain`, `keyBell`, `keyNone`, `dontRead`, `connectSource`, `stopRobot`, `cutKey`, `consult`, `undo`, `redo`), pressed in every replaying state (`sample`, `night`, `fix`, `lookBack`) | `act`, recording `ViewPort`, `editModeOf` | with `replay !== "none"`: no `execute`, `undo`, `redo`, `connectOn`, `connectOff` call and no notice change (the guard of controller change 8); in Fix It with `replay === "fix"`, `editModeOf` is `view`, then `edit` after the end |
| P-APP1-19 | `model/guidance.test.ts` | all 5 Phases × both bundled preset ids (full enumeration) | `viewReason` | non-empty `en`, ≤ 80 characters; twice equal |
| P-APP1-20 | `model/feedback.test.ts` | `variantArb` | `judgeNight`, `nightResultOf` | headline says tricked iff `verdict`; damage line holds `damageScore`; stop places are the Nodes behind Stopped_Edges not in `damageSet`, and empty when `verdict` is false; `stars` equals `starsFor`; twice equal |
| P-APP1-23 | `model/combination.test.ts` | all 648 settings | `keyChoiceCommand`, `dontReadCommand`, the Cite_Edge `addEdge`, `applyCommand`, `judgeNight` | the five claims of P-APP1-23; the test names the winning set (both marks) |
| P-APP1-24 (Should) | `model/predict.test.ts` | random Attack_Cards and shown prefixes | `predictNext` | as written |

Example tests: Toolbar contents per Phase (`controls` shown set); call order table above with a recording stub, including each error end; second error report changes nothing; `continueNight` moves to `fixIt` or `lookBack` by `damageEmpty`; at the normal night end neither `stopTimeline` nor `setHistory` is called and the next Phase change starts with `stopTimeline`; Goal_Line and Hint texts contain no technical term and no OWASP word; the Action_Card closes on a cleared Selection, a Phase change, and Connect_Mode on; the Delta_Chip after undo; the R-APP1-14.6 test applies both marks and checks every single operation gives fewer than 3 stars; a mark on `page` alone gives the Hint "Another letter is still read by the robot." and the Delta_Chip "Convenience −2" with the line "Convenience 4, Damage 11" (the damage does not change); both marks give damage 0 and a met Star_Goal; the "Detail_Layer centre in view" test of "Option B data"; the quoted button names in every Hint exist as labels; the Mode_Badge is drawn in every Phase, Look Back included.

## Error Handling (amendment)

| Situation | Handling |
|---|---|
| `onEdit` `errors` with context `timeline` | During a replay: notice "The replay could not be played." and the error end of that replay (above). With `replay === "none"`: ignored. |
| `setPreset` refused (`preset` error) | Unchanged: judge-failed notice. `reason` is already recorded; the camera stays. |
| Card_Anchor missing or out of the viewport | Card docked above the Primary_Action. |
| `cardFor` returns `null` for a Selection | No card; the Hint says "Click a key line or a letter." only when there is no Selection. |
| `startOver` or undo leaves `shownPair` stale | `shownPair` is reset in `enterPrepare` and `startOver` (no chip). |

## Testing Strategy (amendment)

Vitest, Node, tests next to sources, run on task completion. New files: `model/guidance.test.ts` (replaces `coach.test.ts`), `model/card.test.ts`, `model/feedback.test.ts`, `model/combination.test.ts`. Changed: `controller.test.ts`, `controls.test.ts` (new control, `replaying`), `ui.test.ts` (Overlay functions that are pure, such as `noticeLine`), `game-data.test.ts`, and the files listed under "Existing tests that need an update". Human checks at the gate: layout and 35 %, no scrolling, names at 1280 × 720 (with the measured height, expected about 6 px, R-APP1-32.6), Action_Card near the clicked item (only if U1 is built; otherwise it is docked), Night_Result over the ended replay, Mode_Badge in every Phase, loop time.

## Safety (amendment)

Follows `safety.md`; S-APP1-9 to S-APP1-11 of the requirements apply.

| Rule | Design measure |
|---|---|
| S-APP1-9 texts | Goal_Lines, Hints, View_Reasons, labels, and Night_Result lines are plain English without code, command, URL, or technical term; the existing banned-word scan is extended to `text.ts` constants added here. The second Hidden_Text names only the robot, the diary, and the road. |
| S-APP1-10 pointer | The Card_Anchor (built only with U1) is one local record in `ui.ts` (`pending`, consumed at the first draw, and `placed`), never stored or sent. No input handler reads anything else from the student. |
| S-APP1-11 | The Prediction_Card (Should) shows only Precondition labels; the replay-failure note is fixed text. |

## Stage 1 shrink order (decision 10)

> Option 3 (2026-12-02): this order applies to the later stage only. For this submission the cut order is the one in requirements "Cut for time" (C1 to C4), and the built parts are in "Scope under option 3".


**The starting state is already the small one.** U1 is built only if its check passes, and U2 is not built in this submission (H4):

| Item | Starting state | Upgrade | If the upgrade is not built |
|---|---|---|---|
| Card_Anchor | Action_Card docked above the Primary_Action; no pointer listener | U1: capture `pointerup` listener, only if the 10-minute check passes (about 25 lines) | the first half of R-APP1-27.3 ("near the Card_Anchor") is waived by the human; the gate item "card near the clicked item" is dropped |
| Result_Screen fold | never folds (33.5 % in the worst Look Back state, "Layout and overlays") | U2: not built in this submission (H4) | R-APP1-31.3 is waived for stage 1 (H4); the box stays narrow at the right |

If stage 1 still does not fit, cut in this order. Cuts 1 and 2 keep every acceptance criterion; cut 3 needs the human to waive the named criterion (decision-log line).

| # | Cut | Criteria affected |
|---|---|---|
| 1 | `viewReason` returns one sentence per preset (2 texts), not per Phase × preset; "automatic" mark kept | none (R-APP1-30.2 still holds) |
| 2 | The reach note line of the Delta_Chip, and the "Another letter is still read" Hint row (the current numbers stay: R-APP1-28.1) | none |
| 3 | Star_Goal as text only, no ✓/✗ per clause | R-APP1-28.4 (marks) |

Not cut: R-APP1-26, 29.5, 31.5, 31.8, 38, 43, and the 14px spike (the fallback of R-APP1-32.6 already covers a miss).

## Files changed (decision 11)

| File | Change |
|---|---|
| `apps/ghost-mansion/index.html` | New shell and CSS (above) |
| `apps/ghost-mansion/main.ts` | `#overlay` root; `createOverlay`; pass the host to the UI for the Card_Anchor |
| `apps/ghost-mansion/ui.ts` | Rewritten as Overlays; chart builder kept |
| `apps/ghost-mansion/controller.ts` | Changes 1 to 11 above (11 includes `status.damage` and `letters`); types moved to `model/view-state.ts` |
| `apps/ghost-mansion/text.ts` | `goalLines`, `primaryLabels`, waiting texts, `viewReasons`, hint texts, `continueNight` label, `failedNote`; `phaseInstructions` and unused `coachText` entries removed |
| `apps/ghost-mansion/coach.ts`, `coach.test.ts` | **Deleted** |
| `apps/ghost-mansion/model/view-state.ts` | **New** (types) |
| `apps/ghost-mansion/model/guidance.ts`, `card.ts`, `feedback.ts` + tests, `combination.test.ts` | **New** |
| `apps/ghost-mansion/model/controls.ts` | `continueNight`; `replaying` conditions; `isRobotReadText` exported; undo/redo shown rule |
| `apps/ghost-mansion/model/arbitraries.ts` | `viewCoreArb`, `pairArb`; `variantArb` marks `mail` |
| `apps/ghost-mansion/scenarios/preset-mansion.json` | `page` x = −0.8; `mail` (x +0.8) and `read-mail` inserted after `page` and `read-page`; after the spike also `rotation.x` and `scale` of the panels |
| `apps/ghost-mansion/rules/attack-card.json` | `reads-outside` highlight (`mail`, `read-mail`) and `targets` (`mail`); by Identifier, so no position is involved |
| `scripts/sensors/golden/ghost-mansion-scenario.golden.json` | Regenerated once, after the spike |
| `scripts/sensors/golden/ghost-mansion-view-settings.golden.json` | Regenerated only if the spike moves the Overhead pose |
| `apps/ghost-mansion/model/judge.test.ts` | `winning` = both marks, `markPageOnly`, the table rows and P-APP1-5 (see "Existing tests that the data change breaks") |
| `apps/ghost-mansion/model/game-data.test.ts` | zoom tests loop over every Node with a detail; new "Detail_Layer centre in view" test |
| `apps/ghost-mansion/model/controls.test.ts`, `controller.test.ts`, `model/timelines.test.ts`, `ui.test.ts` | new control, `status.damage`, guard of change 8, Phase entry clears `selection`; reviewer's list, to be fixed by running them |
| `apps/ghost-mansion/text.ts` | also the Hint texts written new (≤ 90 characters, new button names), the "Another letter" line, and the short view names if the budget cut 2 is taken |

Not changed: `core/`, `docs/intent.md`, `phase.ts`, `judge.ts`, `timelines.ts`, `game-rules.json`, `robot-jobs.json`, `star-table.json`, `theme.json`, `view-settings.json` (unless the spike moves the Overhead pose). Lint scopes (`scripts/sensors/boundary-rules.ts`): the new files sit under `apps/ghost-mansion/model/`, which already bans three.js, React, and `core/view/` (except the two schema helpers), so no scope change is needed; `model/view-state.ts` imports only types from `core/model/`. `docs/decision-log.md` gets lines at the decisions (human actions, not written here).

## Should items: key points (decision 12)

- **R-APP1-41 (D):** `model/predict.ts` with `predictNext(card, shownIds, choiceId) → { correct, nextId }`. Controller field `lastGuess`; `act("guess", id)` (a new ControlId used only by the Prediction_Card) reveals the Precondition `nextId` through the same code as `next`. `primaryAction` returns `null` while two or more are unshown. Overlay: one box with the question and one button per unshown label, shown in the Attack_Card list area.
- **R-APP1-33:** `robotStandPoint(robot, target)` in `model/robot-hop.ts`; in `onTimeline` for a job step, build a Scenario with `applyCommand` (position only) and call `setHistory(createHistory(...))`; add `setHistory` after `stopTimeline` in the end sequences (R-APP1-33.4). Not in the normal Night end (R-APP1-31.8). **P-APP1-18 (b)** in `model/robot-hop.test.ts` (100 runs, `variantArb`, every step index of the Night_Timeline): the hopped Scenario differs from the night start state only in the `position` of the Robot_Node and of the Label_Node whose `metadata.labelOf` is the Robot_Node (no other Label_Node moves); the restore gives a Scenario deeply equal to the night start state; `robotStandPoint` is deterministic; `judgeNight` of the hopped Scenario, of the start state, and of a variant with and without Label_Nodes are deeply equal (verdict, Damage_Set, scores, fog, Response_Result). It needs `nodeLabelArb`.
- **R-APP1-34:** Theme `shape: "solid"` for `robot`, `room`, `helper` plus one Label_Node per solid Node (R-APP1-34.1 to 34.8); the Theme golden is regenerated, and the test "no loaded Node_Style and no defaultNode has a shape key" in `scripts/sensors/bundled-data.test.ts` is changed to allow exactly those three entries.
- **R-APP1-35:** `moveCamera` added to `ViewPort`; per-frame `setHistory` only if the V2 spike keeps the frame rate; otherwise dropped as R-APP1-36.3 says.

## Open questions for the human

- **H1 (decided 2026-12-02: accepted).** Delta_Chip and Star_Goal ✓/✗ use `expectedPair` (damage 0 when the attack does not succeed). Details in "H1 in detail" and W1.
- **H2 (decided 2026-12-02: no timer).** A replay that reports neither `end` nor an error is not handled in stage 1 (A8, "Replay failure").
- **H3 (decided 2026-12-02: `mail` has no Robot_Job).** The Robot_Job list stays at three (A7, W7).
- **H4 (decided 2026-12-02).** The Action_Card starts docked above the Primary_Action (A9), and the Result_Screen starts unfolded. Upgrade U2 is not built. For stage 1, R-APP1-27.3 (first half) and R-APP1-31.3 are waived.
- **A: decided 2026-12-02 (option b, read as in "Amendment 2026-12-02: A and B"; the human confirms the reading).** The options below are kept for history. The bundled night has `k-diary` (a Bell_Key) as a Stopped_Edge, so `bellStopEffects` draws a bell-stop mark on it (R-APP1-07.4, 15.2, 18.6). The Night_Result does not name `diary` as a stop place, because `diary` is in the Damage_Set through `chain-1` (W3). The two disagree. Options:
  - (a) Recommended. Mark only the Stopped_Edges whose `to` is not in the Damage_Set, the same test as a stop place in W3. Changes: R-APP1-07.4, 15.2, 18.6, P-APP1-11, and the design of `bellStopEffects`, `lookBackEffects`, and `judgeNight.bellStops`. With the bundled data this gives no bell-stop mark at all.
  - (b) Counterfactual. Mark a Stopped_Edge only when its `to` would be in the Damage_Set with that key set to `plain-key` (one more `propagate` per Key_Edge). Changes: R-APP1-07.4, 15.2, 18.6, P-APP1-11, and P-APP1-20 with W3 (R-APP1-31.5, 31.6), because the Night_Result wording must use the same test. With the bundled data `k-diary` stays marked.
  - (c) Keep as it is. Changes: none. The mismatch stays (not recommended).
- **B: decided 2026-12-02 (option a; see "Amendment 2026-12-02: A and B").** The options below are kept for history. The Night_Timeline puts "The robot followed a hidden command placed by the game." on the step of `summarize-page` whenever the Attack_Verdict is `true`. That also happens when the robot read only `mail`, because `findHiddenJobId` takes the job whose `reads` names a Hidden_Text letter, and `page` is marked, so that job reads nothing. Options:
  - (a) Recommended. Show the line only when the robot read a Hidden_Text letter that night, on the step of the job that reads that letter. `mail` has no job (H3), so this needs a step for `mail`. Changes: R-APP1-15.3 ("the Robot_Job that reads the Hidden_Text"), G4 (the hidden job is last), R-APP1-25.4 (the line in the Hint), and P-APP1-11 (the step that holds the line).
  - (b) Show no hidden-command line. Changes: R-APP1-15.3, R-APP1-25.4, P-APP1-11, and the `hiddenFollowed` Hint row. The bell-stop marks of R-APP1-15.2 stay on the same step.
- **Q19:** guide ghost icon: dropped in stage 1 (A4). Say if it should return.

### H1 in detail (decided: accepted, 2026-12-02)

- **What the student sees in Prepare.** One damage number: `expectedPair.damage` (the damage `judgeNight` would give). Delta_Chip line 1: the change (`deltaText`), for example "Convenience −2". Line 2: "Convenience 4, Damage 11". The Star_Goal ✓/✗ marks use the same pair. The keys' reach (`status.reachScore`) is shown as one small note line **only when it differs from the damage** (that is, when the attack would fail but the keys would reach something): "If the robot were tricked, the keys would reach 11." (`reachNote`, reworded in `text.ts`). When the attack succeeds the two numbers are equal and the note is not drawn.
- **Relation to the intent of R-APP1-09.6.** R-APP1-09.6 and `prepareStatus` ("no verdict is used") keep the numbers from announcing whether the attack works. Prepare already tells the student when the attack is broken: the controller passes `judgement.preconditions` to the UI in Prepare **[read: controller.ts `render`]**, the old panel listed them, and the Hint row "a Precondition is broken" ("The old way in is closed.") is chosen from them. So the verdict is already visible in Prepare, as text; `expectedPair` only keeps the damage number from contradicting it. It does not say which letter to mark. `prepareStatus` stays unchanged and is still tested; `expectedPair` is a new function beside it.
- **Hint for one mark.** After a mark on one letter the damage stays at 11, the Star_Goal stays ✗, and the Hint says "Another letter is still read by the robot." (`letters.marked > 0` and `letters.open > 0`). It names no letter.
- **Changes (made in this text):** P-APP1-14 and P-APP1-15 use `damage` (W1); `status` gains `damage`; the existing test "prepareStatus reports reachScore without the verdict" (`judge.test.ts`) stays valid because `prepareStatus` is not changed; `controller.test.ts` expectations of `status` gain `damage`.
- **Alternative not taken:** the chip shows "damage if tricked" (`reachScore`) in the same place, the Star_Goal marks can disagree with the Star_Table lookup after marks (the example above: damage 11 shown while the real damage is 0), and R-APP1-28.4's "agrees" claim has to be dropped. Not recommended.

## Traceability (amendment)

| Requirement | Component | Verified by |
|---|---|---|
| R-APP1-24 | `index.html`, `ui.ts`, `controls.ts` | gate (layout), Toolbar example |
| R-APP1-25 | `guidance.ts`, `text.ts` | P-APP1-16, text example |
| R-APP1-26 | `guidance.ts`, `controls.ts`, controller | P-APP1-13 |
| R-APP1-27 | `card.ts`, `ui.ts` (anchor) | P-APP1-17, gate (position) |
| R-APP1-28 | `feedback.ts`, controller | P-APP1-14, P-APP1-15 |
| R-APP1-29 | `guidance.ts`, controller | P-APP1-16, P-APP1-18 (a) |
| R-APP1-30 | `guidance.ts`, controller | P-APP1-19 |
| R-APP1-31 | `feedback.ts`, `ui.ts`, controller | P-APP1-20, call-order examples |
| R-APP1-32, 36 | spike, `preset-mansion.json`, `view-settings.json` | spike record, gate |
| R-APP1-37 | whole amendment | lint, reviewer, existing P-APP1-1 to 12 |
| R-APP1-38.4, 38.5 (stage 1) | `star-table.json` (unchanged), `judge.ts` | P-APP1-4; the all-Bell example (2 stars) |
| R-APP1-38.1–38.3, 38.6, 38.7 (stage 2, B1) | `preset-mansion.json`, `attack-card.json` | P-APP1-23, R-APP1-14.6 example |
| R-APP1-43 (Ghost Night row, stage 1) | controller, `result-text.ts` | call-order example for the Ghost Night row. The Sample, Fix It, and Look Back rows are stage 2 (B3) |

## Wording of requirements.md (applied on 2026-12-02)

Where this design and the approved text of `requirements.md` (Amendment 2026-12-02) disagreed, the design needed a wording change. **All nine items were applied to `requirements.md` on 2026-12-02**, and each row below is marked. Each line: what changes / reason / impact (and what follows if refused).

| # | Where | What changes | Reason | Impact |
|---|---|---|---|---|
| W1 [requirements.md に反映済み（2026-12-02）] | R-APP1-28.1, 28.4, P-APP1-14, P-APP1-15 | "the pair of R-APP1-09.6" becomes "the expected Score_Point `{ convenience, damage }`, damage being the Damage_Score `judgeNight` would give (0 when the Attack_Verdict is `false`)"; the field `reach` of `scoreDelta` is renamed `damage`. R-APP1-09.6 stays as it is. | `reachScore` ignores the verdict, so the Star_Goal could not agree with the Star_Table after the marks (H1). | `expectedPair`, one damage number in Prepare. Refused: the chip shows "damage if tricked", and R-APP1-28.4's "agrees" claim must be dropped. |
| W2 [requirements.md に反映済み（2026-12-02）] | R-APP1-27.1 | `cardFor(phase, selection, scenario, connectOn)` becomes `cardFor(phase, selection, scenario, connectOn, replaying, fallbackF1)`. | The text asks for `null` while a replay runs and for no `connectSource` under F1, which the four arguments cannot know. | P-APP1-17 gets random `fallbackF1`. Refused: the caller filters the list with `controlsFor`, and P-APP1-17 tests the pair. |
| W3 [requirements.md に反映済み（2026-12-02）] | R-APP1-31.5, 31.6, P-APP1-20 | `nightResultOf(night, scorePoint, stars, starTable)` becomes `nightResultOf(night, nightStart, starTable)`. A stop place is a Node behind a Stopped_Edge that is **not** in the Damage_Set; "no key stopped it" is shown when there is none. | `scorePoint` and `stars` are inside `night`; `nightStart` gives labels; every Bell_Key is a Stopped_Edge (`propagate`), so `diary` would be named as a stop place although the damage reached it through `chain`. | Night_Result text only. Refused: the Night_Result can say the damage stopped at a Node it reached. |
| W4 [requirements.md に反映済み（2026-12-02）] | R-APP1-29.5, R-APP1-43.1 | Delete the mentions of `pauseTimeline` and `resumeTimeline`. | `ViewPort` does not offer them and the controller never calls them. | None on behavior; no extra test. |
| W5 [requirements.md に反映済み（2026-12-02）] | R-APP1-32.6 | "the largest `scale` of Label_Nodes and panels" becomes "the largest `scale` of panels, and of Label_Nodes where R-APP1-34 is built". | Label_Nodes are Should; the text must not require them. | Spike text only. |
| W6 [requirements.md に反映済み（2026-12-02）] | R-APP1-25.2 | "in Game_Data under `apps/ghost-mansion/`" becomes "as Localized_Text constants in `text.ts`". | Design A5: no new JSON file, no change of `loadGameData`. | An example test checks the five Goal_Lines in `text.ts`. Refused: a JSON file, a schema, and a `loadGameData` change are added (about 1 hour). |
| W7 [requirements.md に反映済み（2026-12-02）] | R-APP1-03.4 (B), R-APP1-38.1 | Add "exactly two Text_Nodes hold a Hidden_Text (`page` and `mail`), both on the Outside_Road". | The design sets the number; "as many as design.md sets" is open. | `game-data.test.ts` asserts the count. |
| W8 [requirements.md に反映済み（2026-12-02）] | R-APP1-20.2 (note) | Add: "the winning path is 10 activations" (the limit 12 is not changed). | design.md counts the path. | None. |
| W9 [requirements.md に反映済み（2026-12-02）] | R-APP1-32.2 | Add "the `rotation` of Nodes" to the list of data the App may change ("`scale`, the Overhead_View pose, the Detail_Distance, the Theme, the text"). | Spike lever (d) stands the panels up with `rotation.x` (visual only; intent.md: rotation has no meaning in the rules; P-APP1-6 covers it). The list did not name `rotation`. | Spike only. Refused: lever (d) is dropped and the expected text height falls from about 6 px to about 4 px (the fallback of R-APP1-32.6 applies either way). I did not read R-APP1-03 for a rule that fixes `rotation` at 0 **[unread]**. |

**Status of the steps (2026-12-02).**
1. Done: H1 is accepted, and all nine items are applied to `requirements.md` (the Amendment part, and the table "Changed existing requirements").
2. The `reviewer` check is NOT-READY, with open items. It runs again after those items are fixed.
3. The decision-log line for the approval is the human's to check and add. This pass did not check or write `docs/decision-log.md`.
4. `tasks.md`: the Option 3 tasks are approved by the human (2026-12-02, decision-log). The full-scope tasks are the plan of stage 2 and are not run. Stage 1 follows the Option 3 tasks only.

## Amendment 2026-12-02: A and B

Decided by the human on 2026-12-02 (requirements Q29 and Q30). This section is the design of both. It replaces the "Decision pending" text earlier in this file. Only the Preset_Mansion data, the timeline builder, the bell-mark rule, and the controller's hidden-line and bell-mark wiring change. No judgement result (Attack_Verdict, Damage_Set, Damage_Score, Convenience_Score, stars, fog, Response_Result) changes, so P-APP1-1 to P-APP1-12 and P-APP1-23 still hold.

### Reading of A (to be confirmed by the human before the spec gate)

The decision says: a bell key gets a mark when, as a Plain_Key, its `to` Node would receive damage. Read literally, this test is always true. The Robot is the only seed, and the key is a direct Edge from the Robot, so `to` is reached at Step_Number 1 in the counterfactual night, whatever the other keys are. The mark would then be on every bell key, which is what the code does now. The decision asks for a filter, so the design uses the reading that makes the counterfactual decide:

> A Stopped_Edge `e` gets a bell mark when (1) its `to` Node is reached in the night in which `e` is a Plain_Key, and (2) its `to` Node is not reached in the night as it is.

Clause (1) is always true, as shown above (it needs Max_Steps of at least 1, which F2 gives). So the mark is decided by clause (2): `to` is not in the Damage_Set. Both clauses stay in the code, so the rule reads as decided, and P-APP1-20 checks the equivalence on every variant.

If the human meant something else (for example, a mark on every bell key), the result is the current behaviour, and this section is then dropped. The human must confirm before the spec gate.

### A: the bell-mark rule (`model/judge.ts`)

```ts
export function bellMarks(s: Scenario, rules: RuleDefinition, actual: PropagationResult, maxSteps?: number): RuleOutcome<string[]>;
```

- Input: the night start state, the Game_Rules, the propagation of the night (`actual`, from R-APP1-07.1), and the same Max_Steps as that propagation.
- For each Edge id `e` of `actual.stopped`, in that order: `X` = the `to` of `e`; `cf` = `propagate(setEdgeType(s, e, "plain-key"), rules, { ids: ["robot"] }, maxSteps)`, where `setEdgeType` is `applyCommand` of one `updateEdge` with `changes: { type: "plain-key" }`. If `cf` is a Rule_Failure, return it (R-APP1-06.5). Mark `e` when `X` is in `cf.reached` and not in `actual.reached`.
- Returns the marked Edge ids in `actual.stopped` order.
- `judgeNight` sets `bellStops = verdict ? bellStopEffects(marks) : []`. `marks` is `[]` when the verdict is `false`. `bellStopEffects` (`model/effects.ts`) keeps its signature with the argument renamed `marks`.
- The Stop_Places of R-APP1-31.5 are the `to` Nodes of `marks`. The Night_Result therefore names exactly the Nodes that the bell marks point at.
- Calls: one extra `propagate` per Stopped_Edge, at most four (the Key_Edges of the Robot). Deterministic: no clock, no random value, no mutation of the input.

Test data, computed by hand from `core/model/paths.ts` (`propagate` expands level by level in Edge order, and `stopped` lists each stop-type Edge whose `from` is reached) and from `preset-mansion.json` with the W7 data (`page` and `mail`; `mail` adds only a `reads` Edge, which is not passed on). Keys: `kp` = `k-photos` (room `photos`, importance 3), `km` = `k-messages` (`messages`, 2), `kh` = `k-homework` (`homework`, 1), `kd` = `k-diary` (`diary`, 5). Edge `chain-1` goes from `messages` to `diary`. The Convenience_Score C uses 2 for a Plain_Key and 1 for a Bell_Key per job; D is the Damage_Score; "B" is a Bell_Key and "P" a Plain_Key. The hand computation was not run as a test (this session has no shell). The example tests of task M1.3 in `tasks.md` run these rows.

| Keys | Verdict | Reached (Step_Number) | D | C | Stars | Stopped_Edges | Bell marks |
|---|---|---|---|---|---|---|---|
| all P (Sample_Mansion) | true | photos, messages, homework (1); diary (1) | 11 | 6 | 1 | none | none |
| bundled: kd B | true | photos, messages, homework (1); diary (2, by `chain-1`) | 11 | 6 | 1 | kd | none (diary reached) |
| kp B, kd B | true | messages, homework (1); diary (2) | 8 | 5 | 1 | kp, kd | kp |
| km B, kd B | true | photos, homework (1) | 4 | 5 | 1 | km, kd | km, kd |
| kh B, kd B | true | photos, messages (1); diary (2) | 10 | 5 | 1 | kh, kd | kh |
| kp B only | true | messages, homework (1); diary (1) | 8 | 5 | 1 | kp | kp |
| km B only | true | photos, homework (1); diary (1) | 9 | 5 | 1 | km | km |
| kh B only | true | photos, messages (1); diary (1) | 10 | 5 | 1 | kh | kh |
| kp B, km B, kd B (kh P) | true | homework (1) | 1 | 4 | 2 | kp, km, kd | kp, km, kd |
| all B | false (no Plain_Key) | — | 0 | 3 | 2 | none (no verdict) | none |

Reading the table:
- The bundled night has no bell mark. `k-diary` is damaged anyway, through `chain-1` from `messages`. The Night_Result therefore says "no key stopped it". This follows from the reading of A, and it is the teaching point. The human should check that the student text fits (requirements Q29).
- The mark on `k-diary` appears only when `messages` is a Bell_Key too (rows "km B, kd B" and "kp B, km B, kd B"). When `messages` is plain, the chain delivers the damage.
- The earlier "Results on the bundled data" table in this file keeps its verdict, D, C, and stars. None of them depends on the bell marks, so A changes no number in that table.

### B: the letter step (`model/timelines.ts`, `controller.ts`)

Terms:
- **Read step**: a Timeline step for a Text_Node that the Robot reads (a `reads` Edge from the Robot_Node to the Text_Node in the current night start state). Two kinds:
  - a job step, for a Robot_Job whose `reads` Node has a `reads` Edge from the Robot_Node (step id `job-<job id>`, as now);
  - a letter step, for each Text_Node with a `reads` Edge from the Robot_Node that no Robot_Job reads, in Node order (step id `read-<node id>`, label `text.letterStep`: "The robot reads a letter" / "ロボが手紙を読む").
- **Hidden read step**: a read step whose Text_Node holds a `front.detail` (the Hidden_Text).

Rules:
1. The Night_Timeline is: one job step per Robot_Job (Robot_Job order), then one letter step per letter (as above), then the damage steps (`damageSteps`, unchanged) when the verdict is `true`.
2. The line "The robot followed a hidden command placed by the game." is on every hidden read step when the verdict is `true`. The line is not on a job step whose `reads` Edge is `no-read`, because the Robot does not read it then.
3. The bell-stop requests (`night.bellStops`) are on the last read step, the step after which the damage starts. When the verdict is `true` there is always at least one read step, because `reads-outside` needs a `reads` Edge from the Robot to an Outside_Road Node, and the cross-reference check (R-APP1-02.6, B) requires every `reads` Edge from the Robot to name a Text_Node, which then always has a read step. If no read step exists, the requests go on the first damage step (defensive; the test checks that it never happens on the bundled data).
4. The fog requests (`night.fog`) stay on the first step of the list, as now.
5. `fixReplayTimeline` = all steps of the night Timeline up to and including the first damage step (R-APP1-16.9 as amended).
6. The job steps keep `jobFocusEffects`. Letter steps use a new `letterFocusEffects(s, text)`: the robot, the letter (`target` node), and the `reads` Edge from the robot to the letter.
7. A letter step has no Robot_Hop (R-APP1-33.7). The Robot stays in place.

Signatures (replacing `hiddenJobId`):

```ts
export function readSteps(nightStart: Scenario, jobs: RobotJobs): { id: string; label: LocalizedText; targets: EffectTarget[]; hidden: boolean; readsEdgeId: string }[];
export function nightTimeline(nightStart: Scenario, night: NightResult, jobs: RobotJobs): RuleOutcome<Timeline>;
export function fixReplayTimeline(nightStart: Scenario, night: NightResult, jobs: RobotJobs): RuleOutcome<Timeline>;
export function hiddenStepIds(nightStart: Scenario, jobs: RobotJobs): Set<string>;   // used by the controller's hidden line
export function lastReadStepId(nightStart: Scenario, jobs: RobotJobs): string | undefined;
```

`findHiddenJobId` is removed. Its single user, the controller's hidden line, uses `hiddenStepIds`.

Timing on the bundled data (with `mail`, at `stepDuration` 2.5 s, View_Settings unchanged):

| Timeline | Steps | Time | Limit (R-APP1-20.1) |
|---|---|---|---|
| Sample replay | damage 1 | 2.5 s | 15 s |
| Ghost Night, verdict true, bundled | job `sort-photos`, job `reply-messages`, job `summarize-page` (line), letter `mail` (line, bell marks: none), damage 1, damage 2 | 6 × 2.5 = 15.0 s | 15 s (at the limit) |
| Ghost Night, verdict false (both letters marked) | 3 jobs | 7.5 s | 15 s |
| Fix It replay (bundled) | the first 5 steps, to damage 1 | 12.5 s | 15 s |
| Together, Sample + Ghost Night + Fix It | | 30.0 s | 35 s |

The Ghost Night bound is exactly 15 s. It meets the limit, with no margin. A `stepDuration` of 2.0 s would give 12.0 s, which is a View_Settings change for the human to decide. It is not made here.

Both letters read (bundled): the hidden line shows on `summarize-page` and on the `mail` letter step. The bell marks are on the `mail` step, which is the last read step, but there are none on the bundled data (see the table above).

Tests affected (tasks M1.3 and M2.3 in `tasks.md`): `model/timelines.test.ts` (signatures, the letter step, the hidden lines, the last-read-step rule, the fix replay ends at the first damage step, the 6-step bound), `model/judge.test.ts` (bell-mark table above; P-APP1-20 amended; P-APP1-5 and the bell-stop examples), `model/effects.test.ts` if it exists (`bellStopEffects` takes marks), `model/arbitraries.ts` (`variantArb` marks `mail` as well as `page`), `controller.test.ts` (hidden lines per step; the Fix It replay length).

### Changed files for A and B

| File | Change |
|---|---|
| `apps/ghost-mansion/scenarios/preset-mansion.json` | W7 data (`page` at x −0.8, `mail`, `read-mail`); already in the W7 change list, no new change |
| `apps/ghost-mansion/rules/attack-card.json` | W7 highlight and targets; already listed |
| `apps/ghost-mansion/rules/robot-jobs.json` | **unchanged** (H3: three Robot_Jobs; the letter step is derived from `reads` Edges) |
| `apps/ghost-mansion/model/judge.ts` | `bellMarks`; `judgeNight.bellStops` uses it |
| `apps/ghost-mansion/model/effects.ts` | `bellStopEffects(marks)` (argument renamed); `letterFocusEffects`; `lookBackEffects` unchanged in shape |
| `apps/ghost-mansion/model/timelines.ts` | `readSteps`, `hiddenStepIds`, `lastReadStepId`; `nightTimeline` and `fixReplayTimeline` drop `hiddenJobId`; `findHiddenJobId` removed |
| `apps/ghost-mansion/model/game-data.ts` | `crossReferenceErrors`: every `reads` Edge from the Robot names a Text_Node (R-APP1-02.6, B) |
| `apps/ghost-mansion/text.ts` | `letterStep` label (en, ja) |
| `apps/ghost-mansion/controller.ts` | hidden line per step (`hiddenStepIds`); `handleEnd` clears it; Fix It replay built with the new `fixReplayTimeline` |
| tests as listed above | updated with the new signatures |

## Option 3 (2026-12-02): 承認内容の設計

この節は、requirements.md「方針3による範囲変更（2026-12-02）」の承認内容について、設計を決める。上の承認済みの設計と食い違うところは、提出の範囲ではこの節が優先する。上の「B: the letter step」の節は、段階2（B1、B2）のために残す。段階1 では作らない。

### 1. 画面の構成（R-APP1-24、25、26、46）

- Core_View: 既存の `#view` が画面全体を占める。横のパネルはなくす。
- Overlay: `#overlay` は位置を固定し、`pointer-events: none` にする。中の箱だけ `pointer-events: auto` にする。空いた部分の操作（回転、拡大、選択、ドラッグ）は 3D に届く（R-APP1-24.7）。
- 上部バー（すべての段階）: 1 行目は段階（Step_Strip の五つの印: 終わった段階、今の段階、これからの段階）と段階名。2 行目は目標（Goal_Line）。3 行目はヒント（Hint_Line）。右側にリンクを置く: 「トップへ戻る」（R-APP1-01.3）、「俯瞰」「おばけ目線」（R-APP1-11.1、15.6）、「最初からやり直す」（prepare だけ。R-APP1-12.6）。
- 文脈ボタン（下の左、主ボタンの上）: Action_Card の一覧（`cardFor`）、鍵の三つの行（ボタンと一行の説明。4 節）。Fix It の「相談する」（いつも出る）。つなぐモード中の「やめる」。
- 主ボタン（下の中央）: `primaryAction` が返す一つ。再生中は無効の文（"Watching the night…"、R-APP1-26.4）。
- 道具（下の右）: 「元に戻す」「やり直す」（prepare と fixIt だけ）。
- 段階ごとの Overlay: Sample は Attack_Card の一覧（左）。Prepare は数字（右上、リンクの下）: 「便利さ N、被害 N」と、三つ星の条件の文（`starGoal`）。Fix It は三つの対応の一覧（右）。夜の終わりは夜の結果（中央、文字だけ）。Look Back は結果（中央、文字だけ）。
- 予算: 1280 × 720 で、一つの段階の Overlay の合計が視界の 35 % 以内（R-APP1-24.5）。A2 で測る。

### 2. 上部バーの文言（R-APP1-25）

目標（Goal_Line）は段階ごとに一つ。`text.ts` の定数で、`en` は 90 字以内。

| 段階 | en | ja |
|---|---|---|
| sample | Find out what the attack needs, one condition at a time. | 攻撃に必要なものを、一つずつ確かめる。 |
| prepare | Keep the robot useful, but stop it from being tricked. | ロボは役立てつつ、だまされないようにする。 |
| ghostNight | Watch the robot work. Does a hidden command trick it? | ロボの仕事を見る。隠れた命令にだまされるか。 |
| fixIt | Stop the robot, cut the key that spreads damage, and ask a person. | ロボを止め、被害を広げる鍵を切り、人に相談する。 |
| lookBack | Read your result, then prepare the mansion again. | 結果を読み、屋敷をもう一度準備する。 |

ヒント（Hint_Line）は `model/guidance.ts` の `hintLine(state)` が返す。下の表を上から順に見て、最初に合う行を使う。

| 順 | 条件 | en |
|---|---|---|
| 1 | つなぐモードが on | Click two nodes in turn. Cancel stops this. |
| 2 | fixIt で、再生していない | The robot sent a strange message to the class group! |
| 3 | 再生中で、今の段がロボの仕事 | Now: {仕事の en} |
| 4 | 再生中で、隠れ命令の段（判定が成立） | The robot followed a hidden command placed by the game. |
| 5 | 再生中（上以外） | Watch the replay. |
| 6 | sample | Press Next to reveal the next condition. |
| 7 | prepare で鍵を選んだ | Choose how the robot may use this key. |
| 8 | prepare で、ロボが読む文章を選んだ | Don't read hides this letter from the robot. |
| 9 | prepare で何も選んでいない | Click a key line or a letter in the 3D view. |
| 10 | ghostNight で夜が終わった | Read the result, then continue. |
| 11 | fixIt（上以外） | Stop the robot, cut a key line, or ask a person. |
| 12 | lookBack | Replay the night, or prepare again. |

- `{仕事の en}` は Game_Data の仕事の `en` をそのまま入れる。
- 1 行目（つなぐ）は、最初の Node をクリックしたかを知らないため、どちらの場合にも合う一文にする（R-APP1-29.3 と同じ理由）。
- 試験: 各文は 90 字以内。文中で名前を挙げるボタンは、`text.ts` のラベルの `en` と一致する。禁止語の走査（R-APP1-18.5）。

### 3. ボタン数（R-APP1-26、46）

`primaryAction(state)` は R-APP1-26.2 の表による。再生中は `null` を返し、無効の文を出す。

| 段階と状態 | 主ボタン | 文脈 | 道具 | 合計 |
|---|---|---|---|---|
| sample（条件が残っている） | 次へ（1） | 0 | 0 | 1 |
| sample（条件をすべて見た、再生は終わった） | 準備へ（1） | 0 | 0 | 1 |
| prepare、何も選んでいない | 夜を始める（1） | 0 | 2 | 3 |
| prepare、鍵を選んだ | 夜を始める（1） | 3（鍵の三つ） | 2 | 6 |
| prepare、読ませない対象を選んだ | 夜を始める（1） | 1 | 2 | 4 |
| prepare、答えを選んだ | 夜を始める（1） | 1（出典につなぐ） | 2 | 4 |
| ghostNight、夜が終わった | 続ける（1） | 0 | 0 | 1 |
| fixIt、鍵を選んだ | Go to Look Back（1） | 2（線を切る、相談する） | 2 | 5 |
| fixIt、ロボを選んだ | Go to Look Back（1） | 2（止める、相談する） | 2 | 5 |
| lookBack | もう一度準備する（1） | 1（もう一度見る） | 0 | 2 |

- 上限（決定 2026-12-02、R-APP1-46）: 主ボタン 1、道具（文脈ボタン）2。戻るリンク、表示切替、最初からやり直すは上部バーのリンクで、数えない。
- **未決 Q31:** 表の「prepare、鍵を選んだ」は 1 + 3 + 2 = 6 で、上限の 1 + 2 を超える。三つの鍵の選択肢（R-APP1-27.2、44）と、元に戻す・やり直す（R-APP1-19.1）の数え方を人が決める（requirements の Q31）。表は現在の数え方（文脈と道具を分けた数）のまま残す。A2 のゲートは Q31 の後に、鍵を選んだ状態で検査する。
- 戻るリンク、表示切替、最初からやり直すは上部バーのリンクなので、表に入れない。

### 4. ベル鍵の言い方の置き場所（R-APP1-44）

- `text.ts` に `keyChoiceLabel`（plain、bell、none）と `keyChoiceNote`（同じ三つ）を、Localized_Text で置く。Key_Edge を選んだとき、文脈の場所に三つの行を出す（ボタンの名前と、その一行の説明）。
- 文言（`en` / `ja`）:

| 選択 | label | note |
|---|---|---|
| plain | Runs by itself / 自動で動く | The robot uses this key without asking. Damage can pass through it. / ロボは人に聞かずに使う。仕事は増えるが、被害もこの鍵を通る。 |
| bell | Bell: a person checks first / ベル：人が確認してから | A person checks this key first. Damage through it stops here. / 人が先に確認する。この鍵を通る被害は、ここで止まる。 |
| none | No key / 鍵をわたさない | No key here: this job is not done, and damage cannot come this way. / ここでは鍵をわたさない。この仕事はできず、被害もこの道を通らない。 |

- `rules/attack-card.json` の `no-human-check` の `label` を "At least one key runs by itself." / "自動で動く鍵が1つ以上ある。" にする。判定は `check` だけを読むので、判定は変わらない。
- 既知の限界（O3）: ベルの一行は、その鍵を通る被害だけを述べる。メッセージ経由で日記（`chain-1`）に届く被害は説明しない。段階2 B2 で一行を入れるかを決める。

### 5. 夜の結果と結果画面（文字だけ。R-APP1-31）

`model/result-text.ts`（新規、純粋関数）:

- `nightLines(night: NightResult, stars: number, goal: StarGoal | null, replayFailed: boolean): LocalizedText[]` が、次の順に行を返す。
  1. 結論: 攻撃が成立 → "The robot was tricked."、不成立 → "The attack did not work."
  2. "Damage: {damageScore}"（不成立なら 0）
  3. "Stars: {stars}"
  4. "3 stars need: {goal.text}"（`starGoal(table, 3)` の文）
  5. `replayFailed` のとき: "The replay could not be played. The result comes from the rules."
- `resultLines(...)`（Look Back）: 星、"Convenience {c} / Damage {d}"、Attack_Card の各条件（met / not met）、三つの対応（done / not done）、順番（`checkOrder` の結果を一行）、三つ星の条件の文。
- 表示は Overlay の中の文字だけ（`textContent`）。図、グラフ、「止まった場所」の行は出さない。
- 夜の結果は中央の Overlay。主ボタンは「続ける」（`continueNight`）。結果は「もう一度準備する」（`prepareAgain`）。

### 6. 既存の判定をどこから呼ぶか（R-APP1-37）

判定は変えない。controller が既に呼んでいる関数を、そのまま使う。

- 夜の始まり（`startNight`）: 既存の `judgeNight` を夜の開始の状態に対して呼び、`NightResult` を得る。
- Prepare の数字: 新しい純粋関数 `expectedPair(night)`（`model/feedback.ts`）が、`judgeNight` の `convenience` と `damageScore` を返す。`damageScore` は攻撃が成立していなければ 0 になる（既存の `judgeNight` の値。W1）。controller は History が変わるたびに `judgeNight` を呼ぶ。
- 三つ星の条件の文: `starGoal(table, 3)`（`model/feedback.ts`）。Star_Table を読むだけ。
- Fix It の順番: 既存の `checkOrder`（`model/order.ts`）。
- 新しい純粋関数（`primaryAction`、`hintLine`、`stepStrip`、`cardFor`、`keyChoiceRows`、`nightLines`、`resultLines`）は、plain data だけを受け取る。Rule_Engine を呼ばない。
- `ui.ts` は、controller が作る `GameViewState`（plain data）を読み、ボタンと文字を描く。判断はしない（R-APP1-37.5）。

### 7. 変えないもの

core/、`model/judge.ts`、Game_Rules、Robot_Jobs、Star_Table、Order_Rules、Phase_Machine、View_Settings、既存の Timeline の組み立て（11-23 の形）、ベル鍵の印（現在の挙動のまま。公開 URL で確認する）、同梱の屋敷のデータ（二つ目の手紙を含め、今回は変えない）。

### 8. ファイル（段階1）

| ファイル | 変更 |
|---|---|
| `apps/ghost-mansion/text.ts` | Goal_Line（5）、Hint（12）、鍵の label と note（3 組）、ボタンの名前、夜の結果と結果の文（Localized_Text） |
| `apps/ghost-mansion/rules/attack-card.json` | `no-human-check` の label（Game_Data の文言。判定は変えない） |
| `apps/ghost-mansion/model/guidance.ts`（新） | `stepStrip`、`hintLine`、`primaryAction`、`primaryLabel`（A1、A2） |
| `apps/ghost-mansion/model/card.ts`（新） | `cardFor`（W2）、`keyChoiceRows`（A2） |
| `apps/ghost-mansion/model/feedback.ts`（新） | `expectedPair`、`starGoal`（A4） |
| `apps/ghost-mansion/model/result-text.ts`（新） | `nightLines`、`resultLines`（A3） |
| `apps/ghost-mansion/model/controls.ts` | `continueNight` を追加（ghostNight で、常に有効）。ボタン数の表（3 節）のテスト（A2） |
| `apps/ghost-mansion/controller.ts` | `continueNight` を既存の `nightEnded` に結ぶ。夜の終わりは Phase を動かさず、`night` を保つ（A3）。再生の失敗の一行（43.3、A3） |
| `apps/ghost-mansion/ui.ts` | Overlay の描画（上部バー、文脈、主ボタン、道具、一覧、夜の結果、結果）。`textContent` だけを使う |
| `apps/ghost-mansion/index.html` | Core_View を全画面にし、`#overlay` を置く。パネルをなくす（A2） |
| `apps/ghost-mansion/coach.ts` と `coach.test.ts` | 上部バーのヒントに置き換えた後（A2）、削除する |

### 9. 検査

- P-APP1-13（`primaryAction`）、P-APP1-15（`starGoal` と `starsFor` の一致）、P-APP1-16（段階の印、目標、ヒントの長さ）、P-APP1-17（`cardFor` と `controlsFor` の一致）、P-APP1-20 の数の部分（`nightLines`）。
- ボタン数を、テストで数える（R-APP1-46）: 主ボタン 1 以下、道具（文脈ボタン）2 以下。鍵を選んだ行は Q31 の決定の後に数える。
- ベル鍵の文言（4 節）: 文字数、禁止語、label と note が `text.ts` にあること（R-APP1-44）。
- 公開 URL での確認は tasks.md の G。

