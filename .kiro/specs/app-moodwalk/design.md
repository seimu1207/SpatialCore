# Design Document: app-moodwalk

## Overview

This design implements Moodwalk (Unit 3, `apps/moodwalk/`) on top of the approved and gated core (`core-graph`, `core-rules`, `core-view`). It covers only the Must scope of `requirements.md` (R-APP2-01 to R-APP2-16): Route_Zones from Entrance to Exit, image placement, a Mood_Curve computed from image colors by rules, the Shift_Check with fog and Intentional_Shift_Marks, two viewpoints, the Walkthrough at visitor eye level, and the Demo_Board "School festival haunted house plan".

Guiding choice: the smallest design that meets every criterion, with **no change to `core/`** (R-APP2-14.3). The App has three layers:

- **Board model** (`apps/moodwalk/model/`): pure TypeScript functions on plain data. They import only `zod`, non-test files of `core/model/`, the View_Helpers `core/view/helpers/settings-schema.ts`, `theme-schema.ts`, `camera-path.ts`, and `link.ts` (which themselves import only `zod`, `core/model/`, and other View_Helpers; for example `link.ts` imports types from `./camera-path.ts` and `./settings-schema.ts`; this is enforced by the existing `core-view-helpers` lint scope), the bundled JSON files, and each other. The Mood_Analyzer, the Route_Layout, the Shift_Check, the Board_Settings schema, the Linked_Timeline builder, the Edit_Command builders, and the sample pixel recipes live here. This layer is the PBT target (P-APP2-1 to P-APP2-12) and runs under Vitest in Node with no DOM (R-APP2-14.2).
- **Browser part** (`apps/moodwalk/browser/`): the only code that touches image bytes and canvases: decoding an Image_File, scaling it to the Analysis_Size, reading Pixel_Data, making a display copy, and turning sample pixel data into same-origin `blob:` URLs (R-APP2-16.3).
- **Wiring** (`controller.ts`, `ui.ts`, `main.ts`): the controller turns person input and Core_View callbacks into model calls and Core_View handle calls. It has no DOM dependency: it talks to the Core_View through a `ViewPort` type, to images through an `ImagePort`, and to the page through a `UiSink`, so the order of Core_View calls is tested in Node with recording stubs (as in `app-ghost-mansion`). `ui.ts` draws the Route_Controls and the Curve_Panel with DOM calls and `textContent` only.

Requirements were approved on 2026-11-25 (decision-log). This design fixes every value the requirements left to design.md (Q7, Q9, Q10, Q11, and the values named in "Rules for this spec"); each is listed in "Design decisions". The human approved this design on 2026-11-25 with the recommended options; the decisions taken at that approval are listed in "Decided at design approval".

### Research findings that shape the design

Checked on 2026-11-25 by reading the current code under `core/model/`, `core/view/`, `scripts/sensors/`, and `apps/ghost-mansion/`, not only the core design documents.

- **The Core_View handle** (`core/view/start-view.tsx`) has `setHistory`, `setPreset`, `setEffects`, `setTheme`, `setEditMode`, `setGizmoMode`, `connectOn`, `connectOff`, `undo`, `redo`, `execute`, `startWalk(pathId, duration, linked?)`, `pauseWalk`, `resumeWalk`, `stopWalk`, `startTimeline`, `pauseTimeline`, `resumeTimeline`, `stopTimeline`, `stop`. There is no function that replaces the View_Settings, so a change of the Route_Zones restarts the Core_View (R-APP2-03.9, Q3).
- **The first ViewPreset is the start camera** (`initialViewState` in `core/view/helpers/view-state.ts` uses `settings.presets[0]`). The App keeps the Active_Preset across a restart by putting it first in the presets list it builds (R-APP2-11.5); no `setPreset` call is needed after the restart.
- **A linked walk hides the App effects.** `startWalk` with a Linked_Timeline sets `view.timeline` (mode `linked`). While `view.timeline` is not `null`, `shownEffects` (`core/view/helpers/effects-view.ts`) draws only `cursorEffects(cursor).upToCurrent`, the `effects` of steps 0 to the cursor, and ignores the list given with `setEffects`. `timelineFromZones` builds steps with `effects: []`. A Linked_Timeline built only by `timelineFromZones` would therefore remove all fog during the Walkthrough, against R-APP2-09.13. The App puts the current Mood_Effects into the `effects` of step 0, so `upToCurrent` holds them from the first frame to the end of the walk (decision M11). `checkLinkedTimeline` (`core/view/helpers/link.ts`) checks only the step count and the `targets`, so the `effects` do not affect the Link_Conditions.
- **A finished linked walk keeps its Timeline.** When the walk reaches Path_Progress 1, the Walk_State becomes `finished` and the linked playback becomes `ended`, but `view.timeline` stays set until `stopWalk` or `stopTimeline`. `setPreset` in `finished` turns the walk to `idle` without clearing the Timeline, and `stopWalk` in `idle` does nothing. The App therefore calls `stopTimeline()` when the Walk_Callback reports `finished`. `timelineStop` always clears `view.timeline`; the camera stays at the end pose because `cameraFor` follows the walk in `finished` (decision M12).
- **Waypoints of a `fromZones` path** (`buildZoneWaypoints` in `core/view/helpers/camera-path.ts`): one per Zone with a footprint, in ascending `order`, at `(fp.x, elevation + height, fp.z)`; each target is the next Waypoint; the last target continues the last direction. Two Zones with the same center fail.
- **Panels face +z.** A Node panel is a box `1.6 × scale.x` wide and `1.2 × scale.y` tall around its `position` (`BASE_WIDTH`, `BASE_HEIGHT` in `core/view/scene/node-panel.tsx`); the image texture is on the face toward +z at rotation (0, 0, 0). The image is fitted into a 512 × 384 panel texture (`PANEL_WIDTH`, `PANEL_HEIGHT`), so a large source image costs no more GPU memory per panel than a small one.
- **Zone floors are opaque planes at `elevation`** (`core/view/scene/zone-floor.tsx`), so a panel needs `position.y ≥ elevation + 0.6 × scale.y` to stay above the floor. A layer-0 slot (`y = 1.3`) keeps this up to `scale.y ≈ 2.17`; a panel scaled larger with the gizmo sinks partly into the floor. This is visual only (scale has no meaning in the rules), and the App does not move the panel up. The floor shows the Zone `label` (`en`).
- **Zone fog** is the footprint extruded up by `min(1, wallHeight)` (core-view D14). Effects are drawn only for an Effect_Kind with a Theme `fog` style and a visible target with a footprint (`drawableEffects`).
- **Drag** (`core/view/helpers/gesture-commands.ts`, `dragCommand`): one `updateNode` that changes only `position.x` and `position.z` (snapped by `snapStep`), never `zone` (R-VIEW-13.9).
- **Images.** `createImageCache` calls the App resolver once per reference, loads the returned URL in an `<img>`, and marks it `failed` if a 1-pixel `getImageData` probe throws (tainted canvas). `blob:` URLs made by the page are same-origin and do not taint.
- **History** (`core/model/history.ts`) is `{ past, present, future, limit }`; `executeCommand` pushes the old `present` object into `past`; `undo` moves it to `future[0]`. The App tells its own actions from Gestures by a flag it sets before calling `undo`, `redo`, or `execute` (see "Controller").
- **Series** (`core/model/series.ts`): `checkSeriesList(scenario, settings[], marks)` returns one Series_Result per entry; Zone_Values are computed only for Zones that have a Node holding the attribute, and Step_Changes and Long_Runs are computed over that list (the Valued_Route_Zones). A shift is `intentional` when its `to` Zone is in the marks. Unknown marks go to `unresolved`, not to an error.
- **`buildEffects`** (`core/model/effects.ts`) validates the Judgement_Results with `judgementResultsSchema`, keeps only targets that exist in the Scenario, and returns a sorted list without repeats. A `shifts` source takes the `to` Zone of each non-intentional shift; a `longRuns` source takes every Zone of every run of the named attribute.
- **Lint scopes** (`scripts/sensors/boundary-rules.ts`): `app-moodwalk` bans only imports from `ghost-mansion`. Nothing keeps `three` or React out of `apps/moodwalk/model/`, and nothing bans `core/view/demo/` or test files (see "Lint scope for the board model").
- **Schema_Sensor test** (`scripts/sensors/schema.cli.test.ts`) runs the sensor on `apps/moodwalk/scenarios/placeholder.json`; replacing that file needs a one-line change of the test (see "Changes outside apps/moodwalk/").
- **Frame budget.** The core-view gate measured a 16.7 ms median frame time with 50 image Nodes on the Reference_Machine (decision-log 2026-11-16 and 2026-11-19). Moodwalk adds no Edges and at most 2 fog boxes per Route_Zone (one per Mood_Effect_Kind). The App sets no limit on the number of Route_Zones, so the fog box count grows with the Zone count: at most `2n` for `n` Zones, at most 14 for the 7 Zones of the Demo_Board (5 with its shipped flags). The gate measures the Demo_Board (7 Zones) with 50 images (R-APP2-15.4, gate item 11); a Board with many more Zones is not measured. If the median is above 16.7 ms, the human is asked which step of "Frame budget fallback" (Error Handling) to take.
- **Gizmo mode.** `setGizmoMode(mode: "rotate" | "scale")` exists on the handle and in `ViewStore`; the scale gizmo is reached only through it, so the App must offer a control for it (R-APP2-05.1).
- **Re-entrant calls from the Edit_Callback.** `ViewStore.execute` commits the new History, calls `onEdit({ kind: "history" })` synchronously, and only then dispatches `modelChanged`, built from `this.snapshot` at that moment. The handle's `execute` first calls `cancelGesture()`. So an App `execute` made synchronously inside `onEdit` runs fully (its own commit, `onEdit`, and `modelChanged`) before the outer `execute` dispatches its `modelChanged`, which then reads the newer snapshot. `undo` and `redo` report `{ kind: "history" }` even when the History did not change. `setHistory` commits and dispatches `modelChanged` but sends **no** `history` report (only a `settings` error report when a Zone lost its footprint), so the App updates its own copy of the History itself.

### Design decisions

| ID | Item left to design | Decision | Reason |
|---|---|---|---|
| M1 | Brightness formula and range | Alpha-weighted mean of BT.709 luma of the 8-bit sRGB values, from 0 to 1 (see "Formulas"). | A published standard; positive weights make it monotone in every channel (P-APP2-2). |
| M2 | Color temperature (Q7) | A unitless **warmth index**, not Kelvin: the alpha-weighted mean of `(R − B) / 255`. Color_Temperature_Range = [−1, 1]; +1 is warm (red, orange, yellow), −1 is cool (blue). Alpha weights each pixel as in M1; a pixel with alpha 0 has no weight. | Follows the blue ↔ yellow/gold axis that photo editors use for "Temperature"; Kelvin (McCamy CCT) is accurate to about ±2 K only from 2856 K to 6500 K and less accurate outside that range, and it gets larger for cooler light (see "Formulas"). |
| M3 | Analysis_Size and scaling (Q10) | 64 px for the largest width and height. Scale factor `k = min(1, 64 / w, 64 / h)`, size `max(1, round(w·k)) × max(1, round(h·k))`. Scaling by one canvas `drawImage` with `imageSmoothingEnabled = true` and `imageSmoothingQuality = "high"`. | A mean color needs few pixels; 64 × 64 = 4,096 pixels keeps every sum an exact integer (see "Formulas") and meets the P-APP2 generator bound min(64, Analysis_Size) = 64. |
| M4 | Attribute names | Brightness_Attribute `brightness`, Color_Temperature_Attribute `temperature`, Same_Mood_Attribute `sameMood`. | Short; `sameMood` differs from both (R-APP2-09.4). |
| M5 | Node_Type | `image`. | One image type. |
| M6 | Mood_Effect_Kinds and flag kinds | Flags `sudden-brightening`, `same-mood-too-long`; Effect_Kinds `sudden-brightening-fog`, `same-mood-fog`, both `style: "fog"` in the Theme. | The Theme accepts only `fog`. |
| M7 | Board_Settings | One value of each setting, shared by both attributes. Defaults: Shift_Threshold 0.15, Run_Tolerance 0.05, Min_Run_Length 3. | R-APP2-08.1 lets design choose; one field per setting is simpler. The defaults flag the Demo_Board as R-APP2-13.4 asks (see "Demo_Board"). |
| M8 | Route axis and layout (Q9) | Route axis `z`. Each Route_Zone gets a `rect` footprint 8 wide (x) and 4 deep (z), center `x = 0`, `z = 5 × rank` (rank 0 for the Entrance, by ascending `order`). Gap between footprints: 1. Every Zone has `elevation 0` and `enclosed false`. | Strictly increasing centers, no overlap, same size (R-APP2-03.2, 03.3). All Waypoints lie on the line `x = 0, y = Eye_Height`, so the straight-line fallback holds with no extra switch. |
| M9 | Image facing (Q9) | Every Image_Node is created with `rotation (0, π, 0)`, so its image faces −z, toward a visitor walking from the Entrance (+z direction). New images go to fixed slots beside the walking line (see "Route_Layout"). Rotation stays visual only. | The camera walks along `x = 0` toward +z; panels at rotation 0 would show their back. |
| M10 | Eye_Height, Walk_Duration | Eye_Height 1.5. Walk_Duration `4 × (n − 1)` seconds for `n` Route_Zones (24 s for the 7 Zones of the Demo_Board). | A standing eye height in the unit of the scene; a short walk that fits the 60-second path. |
| M11 | Fog during the Walkthrough | The Linked_Timeline is `timelineFromZones(scenario)` with the sorted Mood_Effects put into the `effects` of step 0. | Keeps the fog drawn during the walk (Research; R-APP2-09.13). |
| M12 | End of a walk | On Walk_Callback `finished`: `stopTimeline()`, `setEditMode("edit")`. The camera stays at the Exit until the person presses Stop, a viewpoint button, or Start again. | `setEffects` works again after the Timeline is cleared (Research); R-APP2-12.6. |
| M13 | Sample images (Q11) | The Sample_Images are **procedural pixel recipes** in `model/sample-images.ts` (pure, 64 × 48 pixels, alpha 255). The browser part turns each into a PNG `blob:` URL at start (canvas `putImageData`, `toBlob("image/png")`). No image file is committed or fetched. The example test computes `analyzeMood(samplePixels(recipe))` in Node and compares it with the Demo_Board values. | No decoder and no new dependency in Node; the test and the page use the same pixel data, so they cannot drift apart. Approved by the human on 2026-11-25 (D-O1); the committed-PNG alternative was rejected. |
| M14 | Byte budget (R-APP2-13.8) | Demo_Board Scenario_File at most 16 KB; Sample_Images 0 bytes transferred (made in the page); Moodwalk's own JavaScript (all chunks that are not shared with Ghost Mansion or the core demo) at most 60 KB before gzip. | The shared core and three.js chunk is already measured by the core-view gate; the App adds little. |
| M15 | Image display copy | The browser part keeps for display a copy of each Image_File scaled to fit 512 × 384 (the panel texture size) as a PNG `blob:` URL, and keeps no reference to the original `File`. | Memory stays bounded with 50 images of up to 10 MB; the panel never draws more than 512 × 384. |
| M16 | Image_Reference format | `sample:<recipe-id>` for Sample_Images, `upload:<n>` for Image_Files, with `n` a session counter that is never reused. | A key can never point to a different image later. |
| M17 | Ids of new Nodes and Zones | `image-<k>` and `zone-<k>`, with the smallest integer `k ≥ 1` that no Node or Zone uses. A new Zone gets `order = max(order) + 1`, `elevation 0`, `enclosed false`, `label { en: "New zone <k>", ja: "新しいゾーン <k>" }`. | Same rule as core-view D15; depends only on the Scenario. |
| M18 | Entrance and Exit labels (R-APP2-03.10) | The 3D floor shows each Zone `label`. The Curve_Panel axis and the "Add images to" list mark the first Zone "Entrance" and the last "Exit". The Demo_Board names its first and last Zones "Entrance" and "Exit". | A 3D tag would need an extra Node in the Scenario. |
| M19 | Curve display range | Brightness chart 0 to 1. Color temperature chart −0.5 (cool) to +0.5 (warm); a value outside is drawn at the edge, and its pointer text shows the true value. | Photos rarely leave ±0.5, so a ±1 axis would draw a flat line. Display only; the Shift_Check uses the true values. |
| M20 | Fallback switch | `model/fallback.ts` exports `FALLBACK = { brightnessOnly: false }`. With `brightnessOnly`, new Image_Nodes store only `brightness`, the Mood_Curve and the Shift_Check use only the Brightness series, and the Same_Mood_Runs are the Brightness Long_Runs. The straight-line fallback needs no switch (M8). | intent.md ch. 7 fallbacks, off by default. |
| M21 | No WebGL | `main.ts` probes `getContext("webgl2")` as Ghost Mansion does. Without it, the App still calls `startCoreView` (which draws its own message), shows the back link and `3D display is not available, so the board cannot be shown.`, and wires no control. | Same behaviour as App 1; the core gives no report. |

## Architecture

```mermaid
flowchart LR
  subgraph app[apps/moodwalk]
    json[(scenarios/ rules/ theme/)] --> bundled[model/bundled.ts]
    bundled --> data[model/board-data.ts]
    recipes[model/sample-images.ts]
    mood[model/mood.ts] --> pixels[model/pixels.ts]
    layout[model/layout.ts]
    check[model/shift-check.ts]
    walk[model/walk.ts]
    cmds[model/commands.ts] --> layout
    store[model/image-store.ts]
    settings[model/board-settings.ts]
    controls[model/controls.ts]
    controller[controller.ts] --> data & layout & check & walk & cmds & store & settings & controls & mood
    bimg[browser/images.ts] --> pixels
    bsamp[browser/samples.ts] --> recipes
    ui[ui.ts] --> controller
    main[main.ts] --> controller & ui & bimg & bsamp
  end
  check -->|checkSeriesList, buildEffects| model[core/model]
  walk -->|timelineFromZones, createTimeline, sortUniqueEffects| model
  cmds -->|Edit_Command types| model
  data -->|loadScenario, loadRuleDefinition| model
  data -->|loadViewSettings, loadTheme| helpers[core/view/helpers]
  layout -->|ViewSettings, ZoneFootprint types| helpers
  main -->|startCoreView| view[core/view/start-view.tsx]
  controller -->|ViewPort calls| view
  view -->|onEdit, onWalk, onTimeline, onSelect| controller
```

Dependencies go one way:

```
core/model/*, core/view/helpers/*  <-  apps/moodwalk/model/*  <-  controller.ts  <-  ui.ts, main.ts
apps/moodwalk/model/pixels.ts, sample-images.ts  <-  apps/moodwalk/browser/*  <-  main.ts
core/view/start-view.tsx  <-  main.ts (value import), controller.ts (type import only)
```

- `apps/moodwalk/model/` imports `zod`, `../../../core/model/<file>.ts` (non-test files), `../../../core/view/helpers/<file>.ts` (non-test files), the JSON files of the App, and `./*.ts`. It uses no DOM global, no `fetch`, no `Date`, and no `Math.random`.
- `apps/moodwalk/browser/` uses DOM APIs (`document`, `createImageBitmap`, canvas, `URL.createObjectURL`) and imports only `../model/pixels.ts`, `../model/sample-images.ts`, and types. It imports nothing from `core/`.
- `controller.ts` imports only types from `core/view/start-view.tsx` (`import type`), so it loads in Node without React or three.js.
- No file imports `core/view/demo/`, `core/view/scene/`, or a `*.test.ts` file (R-APP2-14.1).
- Nothing under `core/` changes, and no Moodwalk word enters `core/` (R-APP2-14.3).
- Every relative import is written with its `.ts` (or `.tsx`) extension (lessons.md 2026-11-23).

### File layout

| File | Responsibility | Imports |
|---|---|---|
| `apps/moodwalk/index.html` | Page shell: `<title>Moodwalk</title>`, `#app` with `#header`, `#view` (3D host, with a CSS height from the start and `aspect-ratio: 16 / 9`, see "View_Settings"), `#panel` (Route_Controls), `#curve` (Curve_Panel), `#notice`. | — |
| `apps/moodwalk/main.ts` | Browser start: load the board data, make the Sample_Image URLs, WebGL probe, create the controller and the UI, `startCoreView`, page-wide drop handlers. | `core/view/start-view.tsx`, `core/model/history.ts`, `./controller.ts`, `./ui.ts`, `./browser/*`, `./model/*` |
| `apps/moodwalk/controller.ts` | `BoardController`: Board state, Core_View call order, callbacks, image adding, restart on Route_Zone changes. No DOM. | model files, `core/model/history.ts`, types from `core/view/start-view.tsx` |
| `apps/moodwalk/ui.ts` | DOM: Route_Controls, Curve_Panel (SVG with `createElementNS`), messages. `textContent` only, never `innerHTML`. | `./controller.ts` (types), `./text.ts`, `./model/curve-layout.ts` |
| `apps/moodwalk/text.ts` | Every UI `LocalizedText` (extended; `title` and `backLink` kept, `body` removed). | `core/model/scenario-schema.ts` (type) |
| `apps/moodwalk/scenarios/school-festival-haunted-house.json` | Demo_Board Scenario_File (replaces `placeholder.json`). | — |
| `apps/moodwalk/rules/mood-rules.json` | Rule_Definition with the two Effect_Rules (replaces `rules/.gitkeep`). | — |
| `apps/moodwalk/rules/board-settings.json` | Default Board_Settings. | — |
| `apps/moodwalk/theme/theme.json` | Theme (replaces `theme/.gitkeep`). | — |
| `model/names.ts` | Fixed names: Node_Type, attribute names, Effect_Kinds, flag kinds, preset ids, path id, Eye_Height, reference prefixes. | none |
| `model/pixels.ts` | `PixelData`, `ANALYSIS_SIZE`, `analysisSize`. | none |
| `model/mood.ts` | `analyzeMood` (Mood_Analyzer). | `./pixels.ts` |
| `model/board-settings.ts` | `boardSettingsSchema`, `loadBoardSettings`, `parseSettingField`. | `zod`, `core/model/scenario-schema.ts` |
| `model/layout.ts` | Route_Layout: `routeFootprints`, `buildViewSettings`, `footprintAt`, `slotPosition`, `freeSlot`, `walkDuration`. | `core/view/helpers/settings-schema.ts` (types), `core/model/scenario-schema.ts` (types) |
| `model/shift-check.ts` | `seriesSettingsFor`, `sameMoodRuns`, `checkMood` (Mood_Curve, Mood_Flags, Mood_Effects). | `core/model/series.ts`, `effects.ts`, `rule-schema.ts` |
| `model/walk.ts` | `linkedTimeline`, `canWalk`. | `core/model/timeline.ts`, `effects.ts` |
| `model/commands.ts` | `newImageId`, `newZone`, `addImageCommand`, `addZoneCommand`, `removeZoneCheck`, `removeImageCommand`, `classifyMove`, `checkImageFile`. | `core/model/commands.ts` (types), `./layout.ts` |
| `model/image-store.ts` | `referencesIn`, `ImageStore` (release function injected). | `core/model/history.ts` (type) |
| `model/board-data.ts` | `loadBoardData(raw)` and `crossReferenceErrors(data)`. | `core/model/scenario-io.ts`, `rule-schema.ts`, `core/view/helpers/settings-schema.ts`, `theme-schema.ts`, `./board-settings.ts`, `./layout.ts` |
| `model/bundled.ts` | The only imports of the JSON files; exports `BUNDLED`. | the JSON files |
| `model/sample-images.ts` | `SAMPLE_RECIPES`, `samplePixels`. | `./pixels.ts` |
| `model/curve-layout.ts` | `curveLayout`: point coordinates and labels of the Curve_Panel from a Mood_Curve (pure). | `./shift-check.ts` (types) |
| `model/controls.ts` | `controlsFor(state)`: which controls are enabled; `statusFor(state)`: the status hint under "Start walkthrough". | none |
| `model/fallback.ts` | `FALLBACK`. | none |
| `model/arbitraries.ts` | Test support only: generators. Imported only by `*.test.ts`. | `fast-check`, model files |
| `browser/images.ts` | `readImageFile(file)`: decode, scale to Analysis_Size, read Pixel_Data, make the display copy. | `../model/pixels.ts` |
| `browser/samples.ts` | `renderSamples(recipes)`: recipes to `blob:` URLs. | `../model/sample-images.ts` |
| `*.test.ts` | Tests next to their sources. | `vitest`, `fast-check` |

### Lint scope for the board model

R-APP2-14.2 asks that the model files import no three.js, React, React Three Fiber, or drei, and R-APP2-14.1 forbids `core/view/demo/` and test files. Today the `app-moodwalk` scope bans only `ghost-mansion`. This design makes the same kind of change that was decided for Ghost Mansion on 2026-11-23. It is a **repo-foundation sensor change**, approved by the human on 2026-11-25 (D-O2). The Ghost Mansion scopes do not change. In `scripts/sensors/boundary-rules.ts`, with the existing `scope()` and `ban()` builders:

The existing `demoBan` and `testFileBan` carry messages that name `ghost-mansion`, so they are not reused. New Moodwalk bans, each with its own message, are defined next to them with the existing `ban()` builder and the separator class `S`:

| Ban | Regex | Message (after `[boundary] `) |
|---|---|---|
| `ghostMansionBan` (the existing inline ban, given a name) | `GHOST_MANSION_SEGMENT` | `import-boundary: moodwalk must not import from ghost-mansion.` |
| `moodwalkDemoBan` | `core${S}view${S}demo` | `import-boundary: moodwalk must not import core/view/demo.` |
| `moodwalkTestFileBan` | `\.test\.ts$` | `import-boundary: moodwalk must not import a *.test.ts file.` |
| `moodwalkModelViewBan` | `core${S}view${S}(?!helpers${S})` | `import-boundary: the moodwalk model may import only View_Helpers (core/view/helpers/) from core/view.` |
| `moodwalkHelpersDotDotBan` | `core${S}view${S}helpers${S}(?:.*${S})?\.\.(?:${S}\|$)` | `import-boundary: the moodwalk model must not use '..' after core/view/helpers/.` |
| `moodwalkModelDotDotBan` | `core${S}model${S}(?:.*${S})?\.\.(?:${S}\|$)` | `import-boundary: the moodwalk model must not use '..' after core/model/.` |

In the table, `\|` stands for a plain `|` in the regex (escaped only for the Markdown table).

1. Scope `app-moodwalk` (`apps/moodwalk/**`): `[ghostMansionBan, moodwalkDemoBan, moodwalkTestFileBan]`.
2. New scope `app-moodwalk-model` for `apps/moodwalk/model/**/*.{ts,tsx}`, placed after `app-moodwalk`: `[ghostMansionBan, moodwalkDemoBan, moodwalkTestFileBan, ...modelPackageBans, moodwalkModelViewBan, moodwalkHelpersDotDotBan, moodwalkModelDotDotBan]`. `moodwalkModelDotDotBan` closes a path such as `core/model/../view/scene/x.ts`, which would otherwise pass `moodwalkModelViewBan` because the text after `core/model/` is not `core/view/`. It is used only in this Moodwalk scope; the Ghost Mansion scopes do not change. The first three are repeated because a later flat-config entry replaces the rule options. `modelPackageBans` keeps its existing message (it names `core/model`); it is reused as it is, because its text states the package rule, and the scope name in the lint output tells which scope fired. `moodwalkModelViewBan` uses a negative lookahead in the same way as the existing `modelViewBan` of `app-ghost-mansion-model`, which the lint rule and the esquery selectors already accept.

`scripts/sensors/boundary-rules.test.ts` gets fixtures for `apps/moodwalk/model/a.ts` (rejected: `three`, `react`, `@react-three/fiber`, `../../../core/view/start-view.tsx`, `../../../core/view/scene/x.ts`, `../../../core/view/demo/main.tsx`, `../../../core/view/helpers/../scene/x.ts`, `../../../core/model/../view/scene/x.ts`, `./x.test.ts`, `../../ghost-mansion/x.ts`; accepted: `../../../core/model/series.ts`, `../../../core/view/helpers/camera-path.ts`, `./mood.ts`) and for `apps/moodwalk/main.ts` (rejected: `../../core/view/demo/main.tsx`, `./x.test.ts`; accepted: `../../core/view/start-view.tsx`). The demo and test-file rejections in Moodwalk files carry the Moodwalk messages, not the Ghost Mansion ones.

Test files under `apps/moodwalk/model/` fall under the same scope; they need only `vitest`, `fast-check`, model files, and the View_Helpers, which the scope allows.

A ban of DOM globals in the model (for example `no-restricted-globals` for `document`, `window`, `fetch`) is not proposed: the scope builder sets only import and syntax rules, and the reviewer checks this (R-APP2-06.1).

### Changes outside apps/moodwalk/ (repo-foundation)

Nothing under `core/` changes. These files of `repo-foundation` change:

| File | Change | Reason |
|---|---|---|
| `apps/moodwalk/scenarios/placeholder.json` | removed; `school-festival-haunted-house.json` added | R-APP2-02.3 |
| `scripts/sensors/schema.cli.test.ts` | the single-file run for `moodwalk` uses `apps/moodwalk/scenarios/school-festival-haunted-house.json`, and the test title names the Demo_Board instead of the placeholder | the test names the removed file |
| `scripts/sensors/boundary-rules.ts`, `.test.ts` | the lint scope above (approved 2026-11-25, D-O2) | R-APP2-14.1, 14.2 |
| `apps/moodwalk/index.html` | `<title>Moodwalk</title>` and the page elements | R-APP2-01 (same path) |

`vite.config.ts`, the Top_Page, `package.json`, and the check:build allow list do not change (no new package, no new URL string). Each change gets a decision-log line in its task.

## Components and Interfaces

### The core/app interface

What the App gives the core:

| Given to | Value | Source |
|---|---|---|
| `startCoreView({ history })`, `setHistory` | History of the Board, from `createHistory(scenario, 100)` | `scenarios/school-festival-haunted-house.json` |
| `startCoreView({ settings })` | View_Settings built by `buildViewSettings(zones, activePreset)` | `model/layout.ts` |
| `startCoreView({ theme })` | Theme | `theme/theme.json` |
| `startCoreView({ resolveImage })` | `(ref) => imageStore.url(ref)` | `model/image-store.ts` |
| Rule_Engine functions | Rule_Definition and Series_Settings from the Board_Settings | `rules/mood-rules.json`, `rules/board-settings.json` |
| `setEffects` | Mood_Effects | `model/shift-check.ts` |
| `startWalk("route", duration, linked)` | Walk_Duration and Linked_Timeline | `model/layout.ts`, `model/walk.ts` |
| `execute` | Edit_Commands | `model/commands.ts` |

Core calls the App makes (checked against the code):

| Call | File | Used for |
|---|---|---|
| `loadScenario(text)`, `saveScenario(s)` | `core/model/scenario-io.ts` | R-APP2-01.3; P-APP2-9 |
| `loadRuleDefinition(value)` | `core/model/rule-schema.ts` | R-APP2-01.3 |
| `localizedTextSchema`, `validateScenario` | `core/model/scenario-schema.ts` | tests, `board-data.ts` |
| `loadViewSettings`, `loadTheme` | `core/view/helpers/settings-schema.ts`, `theme-schema.ts` | R-APP2-01.3, 14.5 |
| `createHistory(s, 100)`, `executeCommand`, `undo`, `redo` | `core/model/history.ts` | start; P-APP2-10 |
| `applyCommand` | `core/model/commands.ts` | tests and generators |
| `checkSeriesList(s, settings, marks)` | `core/model/series.ts` | Mood_Curve, Shift_Check |
| `buildEffects(s, rules, results)`, `sortUniqueEffects` | `core/model/effects.ts` | Mood_Effects, step 0 effects |
| `timelineFromZones(s)`, `createTimeline(steps)` | `core/model/timeline.ts` | Linked_Timeline |
| `buildZoneWaypoints`, `checkLinkedTimeline` | `core/view/helpers/camera-path.ts`, `link.ts` | P-APP2-8, P-APP2-11 (tests only) |
| `startCoreView` and the handle functions | `core/view/start-view.tsx` | wiring |

No AI_Adapter, `fetch`, clock, or random source is used in any judgement path (R-APP2-06.9, 14.4).

### Fixed names (`model/names.ts`)

| Kind | Value |
|---|---|
| Node_Type | `image` |
| Attributes | `brightness`, `temperature`, `sameMood` (Series_Result only) |
| Flag kinds | `sudden-brightening`, `same-mood-too-long` |
| Effect_Kinds | `sudden-brightening-fog`, `same-mood-fog` |
| Effect_Rule ids | `mark-sudden-brightening`, `mark-same-mood` |
| ViewPreset ids | `overview` (Overview_Preset), `visitor` (Visitor_Preset) |
| Camera_Path id | `route` |
| `EYE_HEIGHT` | 1.5 |
| Reference prefixes | `sample:`, `upload:` |

These words live only in `apps/moodwalk/` (R-APP2-14.3).

### Pixel data and Mood_Analyzer (`model/pixels.ts`, `model/mood.ts`)

```ts
export const ANALYSIS_SIZE = 64;
export type PixelData = { readonly width: number; readonly height: number; readonly data: ArrayLike<number> };  // RGBA, row-major
/** Size after scaling down to fit ANALYSIS_SIZE (never enlarged); null for a width or height that is not a positive integer. */
export function analysisSize(width: number, height: number): { width: number; height: number } | null;

export type MoodValues = { brightness: number; temperature: number };
export type AnalysisFailure = { ok: false; reason: "no-pixels" | "transparent" | "bad-data" | "too-large" };
export type MoodResult = { ok: true; value: MoodValues } | AnalysisFailure;
export const TEMPERATURE_RANGE = { min: -1, max: 1 } as const;
export function analyzeMood(pixels: PixelData): MoodResult;
```

`analyzeMood` steps (no exception escapes; one `try` returns `bad-data`):

1. `width` or `height` not a non-negative integer, or `data.length ≠ 4 × width × height`, or any value not an integer from 0 to 255 → `bad-data`.
2. `width` or `height` greater than `ANALYSIS_SIZE` → `too-large` (the browser part never passes such data; the bound keeps the sums exact).
3. `width × height = 0` → `no-pixels` (R-APP2-06.3, 06.7).
4. One pass over the pixels in index order, with integer sums `A = Σ a`, `Y = Σ a·(2126 r + 7152 g + 722 b)`, `W = Σ a·(r − b)`.
5. `A = 0` → `transparent` (R-APP2-06.3).
6. `brightness = Y / (A × 2,550,000)`, `temperature = W / (A × 255)`; return both.

The function reads only its argument, writes nothing, and has no state (R-APP2-06.4, 06.7). It imports no browser API (R-APP2-06.1).

### Browser image reading (`browser/images.ts`, R-APP2-04, R-APP2-16)

```ts
// ReadResult is declared in model/pixels.ts, so the controller can use it without importing browser code.
export type ReadResult = { ok: true; pixels: PixelData; displayUrl: string } | { ok: false; reason: "decode" };
export async function readImageFile(file: Blob): Promise<ReadResult>;
```

1. `const bitmap = await createImageBitmap(file)` (decodes PNG, JPEG, and WebP; a failure gives `decode`).
2. `analysisSize(bitmap.width, bitmap.height)`; draw the bitmap into a canvas of that size with `imageSmoothingEnabled = true` and `imageSmoothingQuality = "high"`; `getImageData(0, 0, w, h)` in the default sRGB color space (R-APP2-16.1, 16.2). When the size equals the bitmap size, the draw is 1:1 (no enlarging).
3. Display copy: draw the bitmap into a canvas that fits 512 × 384 (never enlarged), `toBlob("image/png")`, `URL.createObjectURL` (M15).
4. `bitmap.close()`. No reference to `file` is kept.

The function reads no metadata and calls no network API (S-APP2-3, S-APP2-4). It is not unit-tested (browser only); the controller tests use a stub `ImagePort`.

### Sample images (`model/sample-images.ts`, `browser/samples.ts`, R-APP2-13.5, 13.6, 16.4)

```ts
export type Rgb = readonly [number, number, number];
export type SampleRecipe = {
  id: string;                       // reference is `sample:<id>`
  top: Rgb; bottom: Rgb;            // vertical gradient
  spot?: { cx: number; cy: number; radius: number; color: Rgb; strength: number };  // soft light, pixel units
};
export const SAMPLE_WIDTH = 64;     // 64 × 48 = 4:3, the panel ratio; fits ANALYSIS_SIZE
export const SAMPLE_HEIGHT = 48;
export const SAMPLE_RECIPES: readonly SampleRecipe[];
export function samplePixels(recipe: SampleRecipe): PixelData;   // alpha 255 everywhere
```

Pixel `(x, y)`: `t = y / (h − 1)`; base = `top + t·(bottom − top)` per channel; with a spot, `d = Math.sqrt(dx·dx + dy·dy)`, `s = strength × u·u` with `u = max(0, 1 − d / radius)`; color = `base·(1 − s) + spot·s`; each channel `Math.round`, clamped to 0..255. Only `+ − × /`, `Math.sqrt`, and `Math.round` are used, which IEEE 754 defines exactly, so the pixels are the same in Node and in every browser.

`renderSamples(recipes): Promise<Map<string, string>>` puts each `samplePixels` result into an `ImageData`, draws it with `putImageData` on a 64 × 48 canvas, and makes a PNG `blob:` URL. Alpha is 255 everywhere, so premultiplied alpha cannot change a pixel. The Sample_Images are fictional abstract color fields made by the developer's code, not by AI (S-APP2-2, S-APP2-5).

### Board_Settings (`model/board-settings.ts`, R-APP2-08)

```ts
export const boardSettingsSchema = z.strictObject({
  shiftThreshold: z.number().min(0),        // zod 4 rejects NaN and ±Infinity
  runTolerance: z.number().min(0),
  minRunLength: z.number().int().min(2),    // zod 4 int() = safe integer
});
export type BoardSettings = z.infer<typeof boardSettingsSchema>;
export function loadBoardSettings(value: unknown): { ok: true; settings: BoardSettings } | { ok: false; errors: ValidationError[] };
export type SettingField = keyof BoardSettings;
export function parseSettingField(field: SettingField, text: string): { ok: true; value: number } | { ok: false };
```

- `loadBoardSettings` wraps `safeParse` in `try`, maps issues with `toValidationErrors`, and returns one error at `""` on an unexpected exception, so it never throws (R-APP2-08.6, P-APP2-12).
- `parseSettingField` trims the text; an empty text, a text that `Number()` does not turn into a finite number, a negative number, or (for `minRunLength`) a non-integer or a value below 2 gives `{ ok: false }` (R-APP2-08.5). `Number("")` is 0, so the empty check comes first.

### Route_Layout (`model/layout.ts`, R-APP2-03, R-APP2-11)

```ts
export const LAYOUT = { width: 8, depth: 4, pitch: 5, panelY: 1.3, layerStep: 1.4,
  slotX: [-1.5, 1.5, -3, 3], slotDz: [1.5, 1.5, -0.5, -0.5], snapStep: 0.5 } as const;
export type PresetId = "overview" | "visitor";
export function routeFootprints(zones: readonly Zone[]): ZoneFootprint[];            // in ascending order
export function buildViewSettings(zones: readonly Zone[], active: PresetId): ViewSettings;
export function footprintAt(footprints: readonly ZoneFootprint[], x: number, z: number): string | null;
export function slotPosition(center: { x: number; z: number }, elevation: number, index: number): Vec3;
export function freeSlot(scenario: Scenario, zoneId: string, footprints: readonly ZoneFootprint[]): Vec3 | null;
export function walkDuration(zoneCount: number): number;                                 // 4 × (n − 1), at least 4
```

- **Footprints.** Zones sorted by `order`; rank `k` gives `{ kind: "rect", id, x: 0, z: 5k, width: 8, depth: 4 }`. The sort uses `order` only, so the result does not depend on the list order (R-APP2-03.4). Centers differ by 5 and each footprint spans `z ∈ [5k − 2, 5k + 2]`, so footprints never overlap (R-APP2-03.2, 03.3).
- **`footprintAt`** returns the id of the footprint with `|x − fx| ≤ width / 2` and `|z − fz| ≤ depth / 2`, or `null`. The 1-unit gap between footprints is outside every footprint.
- **Slots** (R-APP2-04.7). Slot `i`: column `c = i mod 4`, layer `L = floor(i / 4)`; position `(slotX[c], elevation + 1.3 + 1.4·L, center.z + slotDz[c])`. Columns stay at `|x| ≥ 1.5`, so a panel (half width 0.8) never crosses the walking line `x = 0`. The outer columns at `|x| = 3` reach to `|x| = 3.8`, 0.2 inside the footprint edge, and stand at `center.z − 0.5`, in front of the inner columns (`center.z + 1.5`) as seen from a camera that approaches from −z. Because the outer panels are nearer to the camera and farther to the side, they leave the image first when the camera comes close; the Visitor_Preset is placed far enough back that every slot of layers 0 and 1 of the Entrance is in view (see "View_Settings"). Every slot `x` and `z` is a multiple of 0.5 (the `snapStep`). `freeSlot` returns the first slot whose position equals the position of no Image_Node of that Zone; `null` only for an unknown Zone.
- **View_Settings** (`buildViewSettings`):

```json
{ "zoneFootprints": "<routeFootprints(zones)>",
  "presets": ["<active preset first, then the other>"],
  "paths": [{ "id": "route", "fromZones": { "height": 1.5 } }],
  "detailDistance": 2, "snapStep": 0.5, "wallHeight": 1.2, "editMode": "edit", "stepDuration": 2 }
```

  With `n` Zones, `z0 = 0`, `zLast = 5(n − 1)`, `zMid = zLast / 2`, `span = zLast + 4`, `D = max(12, 1.2 × (span / 2) / tan(25°))` (25° is half the vertical field of view 50° of `view-root.tsx`):
  - Overview_Preset `overview`, label `{ en: "Overview", ja: "全体" }`: position `(0, 0.8·D, zMid − 0.6·D)`, target `(0, 0, zMid)`, filter `{ edgeRule: "bothEnds" }`. The camera looks down the route from behind and above the Entrance, so the images (facing −z) face it and depth reads as order (R-APP2-11.2).
  - Visitor_Preset `visitor`, label `{ en: "Visitor view", ja: "来場者の目線" }`: position `(0, e₀ + 1.5, z0 − 7)` (5 units in front of the near edge of the Entrance footprint, on the walking line), target `(0, e₁ + 1.5, z1)` with `e₀`, `e₁` the `elevation` of the first two Zones, filter `{ edgeRule: "bothEnds" }`. The camera stands at eye height just before the Entrance and looks along the route at it, as the amended R-APP2-11.3 ("at eye height just before the Entrance") asks.
  - **Visitor_Preset field-of-view check.** The vertical field of view is 50° (`view-root.tsx`), so `tan(25°) ≈ 0.466`; the horizontal half-angle tangent is `0.466 × aspect` (0.829 at 16:9, 0.622 at 4:3). From `z0 − 7`, the outer Entrance slots (`|x|` up to 3.8, `z = z0 − 0.5`, depth 6.5 from the camera) need `3.8 / 6.5 ≈ 0.585`, and the inner slots (`|x|` up to 2.3, depth 8.5) need 0.27; both fit at 16:9 and at 4:3 (any aspect of at least 1.26). Vertically, the top of layer 1 (`y = 3.3`, 1.8 above the eye) at depth 6.5 needs 0.28 and the bottom of layer 0 (`y = 0.7`) needs 0.12; both are below 0.466. Layer 2 (slot index 8 and up, top `y = 4.7`) needs 0.49 at depth 6.5 and may be cut at the top edge; with at most 8 images in the Entrance this does not occur, and the Demo_Board has 1 there. **Aspect ratio of the 3D view:** the `#view` CSS keeps the aspect ratio of the 3D view at or above 1.26 with `aspect-ratio: 16 / 9` (the width follows the layout column, the height follows the width), so the horizontal check above holds at every window size. Gate item 4 checks it. This remains a **known constraint**, not checked by code: a ninth image in the Entrance can put an Entrance image partly outside the Visitor_Preset view. The person can still see it in the Overview or during the Walkthrough.
  - The Visitor_Preset is not inside the Entrance footprint; it stands in the open space before it. The Walkthrough starts at the first Waypoint (the Entrance center), not at the Visitor_Preset.
  - No filter lists Zones or Node_Types, so every Route_Zone, Image_Node, and fog is visible in both presets.
  - With fewer than 2 Zones, `buildViewSettings` still returns valid settings (Visitor target `(0, 1.5, 5)`), and `canWalk` is `false` (R-APP2-12.9). The App never shows such a Board (R-APP2-03.1).

### Shift_Check (`model/shift-check.ts`, R-APP2-07, R-APP2-09, R-APP2-10)

```ts
export type CurveSeries = { attribute: string; series: { zone: string; value: number }[]; noData: string[] };
export type MoodCurve = { zones: { id: string; label: LocalizedText; order: number }[]; attributes: CurveSeries[] };
export type FlagReason =
  | { kind: "sudden-brightening"; from: string; change: number; threshold: number }
  | { kind: "same-mood-too-long"; run: string[]; minRunLength: number; runTolerance: number };
export type MoodFlag = { zone: string; reason: FlagReason };
export type MoodReport = { curve: MoodCurve; flags: MoodFlag[]; effects: EffectRequest[]; sameMoodRuns: string[][];
  brightness: SeriesResult; temperature: SeriesResult | null };
export function seriesSettingsFor(settings: BoardSettings, flags: Fallback): SeriesSettings[];
export function sameMoodRuns(bRuns: string[][], tRuns: string[][], minRunLength: number): string[][];
export function checkMood(scenario: Scenario, settings: BoardSettings, marks: readonly string[],
  rules: RuleDefinition, flags?: Fallback): RuleOutcome<MoodReport>;
```

`seriesSettingsFor` returns, in this order, `{ attribute: "brightness", zoneValue: "mean", shiftThreshold, direction: "up", runTolerance, minRunLength }` and (unless `brightnessOnly`) the same for `temperature`. The `temperature` Series_Settings keeps `direction: "up"`; its shifts are never used.

`checkMood` steps:

1. `checkSeriesList(scenario, seriesSettingsFor(settings, flags), [...marks])`. A Rule_Failure is returned as is (R-APP2-07.9, 09.12).
2. Mood_Curve: Zones sorted by `order`; for each Series_Result, its `series` and `noData` = the Zone ids in ascending `order` that are not in `series` (R-APP2-07.1, 07.2).
3. `sameMoodRuns(b.longRuns, t.longRuns, M)`: for every pair `(bRun, tRun)`, `bRun.filter((z) => tSet.has(z))`; keep it when its length is at least `M`. Pairs are visited in `bRuns` order, then `tRuns` order. With `brightnessOnly`, the result is `b.longRuns` (R-APP2-09.3, fallback). This step reads Zone ids only, no Zone_Value (R-APP2-09.1).
4. Judgement_Results: `{ series: [b, { attribute: "sameMood", series: [], changes: [], shifts: [], longRuns: runs, unresolved: [] }] }`.
5. `buildEffects(scenario, rules, results)`: the `shifts` rule names `brightness` (non-intentional shifts only), the `longRuns` rule names `sameMood` (R-APP2-09.4). A Rule_Failure is returned as is.
6. Mood_Flags, sorted by Zone `order`, then kind (`sudden-brightening` first): one `sudden-brightening` per shift of `b.shifts` with `intentional: false` (reason: `from`, `change`, Shift_Threshold), and one `same-mood-too-long` per Zone of the union of the runs (reason: the run that holds it, Min_Run_Length, Run_Tolerance). The flags are read from the same Series_Results as the effects, so each Effect_Request matches exactly one Mood_Flag (P-APP2-7).

`checkMood` depends only on its arguments, writes nothing, and returns deeply equal reports for deeply equal arguments (R-APP2-09.8). `position`, `rotation`, `scale`, Faces, and Metadata are not read by `checkSeriesList` (R-RULES-03.7), so they cannot change the report (R-APP2-05.5, 07.6).

### Linked_Timeline (`model/walk.ts`, R-APP2-12)

```ts
export function linkedTimeline(scenario: Scenario, effects: readonly EffectRequest[]): RuleOutcome<Timeline>;
export function canWalk(scenario: Scenario, footprints: readonly ZoneFootprint[]): boolean;
```

- `linkedTimeline`: `timelineFromZones(scenario)` (one step `step-i` per Zone in ascending `order`, `targets: [{ kind: "zone", id }]`), then step 0 gets `effects: sortUniqueEffects(effects)` and the result is checked with `createTimeline` (M11, R-APP2-12.3).
- `canWalk`: at least 2 Zones and every Zone id has a footprint (R-APP2-12.9).

### Edit_Commands (`model/commands.ts`, R-APP2-03 to R-APP2-05)

```ts
export type FileFacts = { name: string; type: string; size: number };
export type FileCheck = { ok: true } | { ok: false; reason: "format" | "size" | "limit" };
export function checkImageFile(file: FileFacts, imageCount: number): FileCheck;   // R-APP2-04.3 to 04.5
export function newImageId(s: Scenario): string;
export function newZone(s: Scenario): Zone;
export function addImageCommand(s: Scenario, input: { reference: string; zone: string; mood: MoodValues },
  footprints: readonly ZoneFootprint[], flags?: Fallback): EditCommand | null;
export function addZoneCommand(s: Scenario): EditCommand;
export type RemoveZone = { ok: true; command: EditCommand } | { ok: false; reason: "has-images" | "too-few-zones" | "unknown" };
export function removeZoneCheck(s: Scenario, zoneId: string): RemoveZone;
export function removeImageCommand(s: Scenario, nodeId: string): EditCommand | null;
export type MoveOutcome = { kind: "none" } | { kind: "zone"; command: EditCommand } | { kind: "outside" };
export function classifyMove(before: Scenario, after: Scenario, footprints: readonly ZoneFootprint[]): MoveOutcome;
```

- `checkImageFile`: `type` must be `image/png`, `image/jpeg`, or `image/webp` (`format`); `size ≤ 10,485,760` (`size`); `imageCount < 50` (`limit`). Checked in this order.
- `addImageCommand` builds one `addNode` with `{ id: newImageId(s), type: "image", position: freeSlot(...), rotation: { x: 0, y: Math.PI, z: 0 }, scale: { x: 1, y: 1, z: 1 }, front: { image: reference }, zone, metadata: {}, attributes: { brightness, temperature } }` (only `brightness` under `brightnessOnly`). An uploaded image gets no Face text, so its file name is not stored (S-APP2-4). `null` for an unknown Zone.
- `addZoneCommand`: `{ kind: "addZone", zone: newZone(s) }` (R-APP2-03.6).
- `removeZoneCheck`: `unknown` for a missing Zone; `has-images` when a Node names it; `too-few-zones` when the Board has 2 Zones or fewer; otherwise `{ kind: "removeZone", id }` (R-APP2-03.7, 03.8).
- `removeImageCommand`: `{ kind: "removeNode", id }` for an `image` Node, else `null` (R-APP2-05.2).
- `classifyMove` (R-APP2-05.3, 05.4): `none` unless `after` differs from `before` only in the `position` of one Node (same lists and every other field equal). For that Node, `footprintAt(footprints, x, z)`: `null` gives `outside`; the Node's own Zone gives `none`; another Zone gives `zone` with `{ kind: "updateNode", id, changes: { zone } }`.

No builder creates an Edge (R-APP2-02.2), and no command other than `addImageCommand` writes `brightness` or `temperature` (R-APP2-06.8).

### Image_Store (`model/image-store.ts`, R-APP2-04.6, 04.11, 15.6)

```ts
export function referencesIn(history: History): Set<string>;   // front.image of every Node in past, present, future
export class ImageStore {
  constructor(release: (url: string) => void);
  put(reference: string, url: string): void;
  url(reference: string): string | null;     // the Image_Resolver
  remove(reference: string): void;           // releases the URL
  prune(history: History): string[];         // removes and releases every entry not in referencesIn(history)
}
```

`main.ts` injects `URL.revokeObjectURL` as `release`. The controller calls `prune` after every History change; an entry is removed only when no Scenario of the History holds it (R-APP2-15.6). Sample entries follow the same rule. The resolver returns `null` for any reference not in the store, so the Core_View loads nothing else (R-APP2-04.11).

### Board data loading (`model/board-data.ts`, `model/bundled.ts`, R-APP2-01.3, 01.4)

```ts
export type RawBoardData = { scenarioText: string; rules: unknown; settings: unknown; theme: unknown };
export type BoardData = { scenario: Scenario; rules: RuleDefinition; settings: BoardSettings; theme: Theme };
export type DataResult = { ok: true; data: BoardData } | { ok: false; errors: { file: string; path: string; message: string }[] };
export function loadBoardData(raw: RawBoardData): DataResult;
export function crossReferenceErrors(data: BoardData): { path: string; message: string }[];
```

- `bundled.ts`: `import scenarioText from "../scenarios/school-festival-haunted-house.json?raw"` and `with { type: "json" }` imports of `mood-rules.json`, `board-settings.json`, and `theme.json`.
- `loadBoardData` runs `loadScenario`, `loadRuleDefinition`, `loadBoardSettings`, and `loadTheme`, then `loadViewSettings(buildViewSettings(zones, "overview"))`, collects every error with its file name (`view settings` for the last), and never throws (R-APP2-01.3).
- `crossReferenceErrors` (example test only): at least 2 Zones; every Node has type `image`, a `zone`, a `front.image` of the form `sample:<id>` with a recipe in `SAMPLE_RECIPES`, and both attributes; every Effect_Kind of the rules has a `fog` style in the Theme; the rules hold exactly the two Effect_Rules of "Rule_Definition".

### Controller (`controller.ts`)

```ts
export type ViewPort = Pick<CoreViewHandle, "setHistory" | "setPreset" | "setEffects" | "setEditMode" | "setGizmoMode"
  | "undo" | "redo" | "execute" | "startWalk" | "pauseWalk" | "resumeWalk" | "stopWalk" | "stopTimeline"> & {
  restart(history: History, settings: ViewSettings): void;     // main.ts: handle.stop(), then startCoreView(...)
};
export type ImagePort = { read(file: Blob): Promise<ReadResult>; release(url: string): void };
export type FileLike = Blob & { name: string };
export type BoardViewState = {
  zones: { id: string; label: LocalizedText; role: "entrance" | "exit" | null }[];
  targetZone: string; selection: string | null;
  curve: MoodCurve | null; flags: MoodFlag[]; marks: string[]; settings: BoardSettings;
  walk: WalkState; marker: string | null; busy: boolean; presetId: PresetId; gizmoMode: "rotate" | "scale";
  status: LocalizedText | null;   // standing hint of R-APP2-12.8 or 12.9, see "Status hints"
  controls: Record<ControlId, boolean>; notice: LocalizedText | null; fieldNotice: SettingField | null;
};
export type UiSink = { render(state: BoardViewState): void };
export class BoardController {
  constructor(data: BoardData, history: History, store: ImageStore, view: ViewPort, images: ImagePort, ui: UiSink, flags?: Fallback);
  start(): void;
  onEdit(report: EditReport): void;
  onWalk(state: WalkState, progress: number): void;
  onTimeline(report: TimelineReport): void;
  onSelect(selection: Selection): void;
  act(control: ControlId, arg?: string): void;
  addFiles(files: readonly FileLike[]): Promise<void>;
  dropText(): void;                                            // a dropped link or text: message, no image (R-APP2-04.10)
}
```

State: `history` (mirror of the core History), `settings`, `marks`, `activePreset`, `walk`, `marker`, `selection`, `targetZone`, `busy`, `pending` (`"undo" | "redo" | "execute" | null`), `report` (the last `MoodReport`).

**Core_View call order:**

| Event | Calls (in order) |
|---|---|
| `start()` | `recompute()` → `setEffects(effects)`; `render` |
| `recompute()` (after any History, setting, or mark change) | `checkMood`; on success `setEffects(report.effects)`; on failure `setEffects([])` and the message of R-APP2-07.9 |
| Add zone | `pending = "execute"`; `execute(addZoneCommand)`; the `history` report → restart (below) |
| Remove zone | `removeZoneCheck`; on `ok`: `pending = "execute"`, `execute(command)`; the `history` report drops the Zone from `marks` and restarts; else message, no call (R-APP2-03.8, 10.5) |
| Restart (Zone ids or `order` changed between the old and new `present`) | in a `queueMicrotask`: `restart(history, buildViewSettings(zones, activePreset))`; then `setEffects(report.effects)`; then `setGizmoMode(gizmoMode)` (the new Core_View keeps the mode the person chose); then the controller sets `walk = "idle"` and `marker = null` (the new Core_View starts with no walk, so a `finished` state and its Exit marker from the old Core_View are cleared) and calls `render` |
| Undo / Redo button | `pending = "undo"` / `"redo"`; `undo()` / `redo()`; the `history` report → `prune`, recompute, restart if Zones changed |
| Gesture `history` report (`pending === null`) | `classifyMove(prev, new, footprints)`: `zone` → `pending = "execute"`, `execute(command)`; `outside` → `setHistory(prevHistory)` and the message of R-APP2-05.4; then `prune`, recompute |
| Remove image | `execute(removeImageCommand)` |
| Rotate / Scale button | `setGizmoMode("rotate")` / `setGizmoMode("scale")`; `gizmoMode` set; no History change |
| Viewpoint button | if `walk` is `finished`: `stopWalk()`; then `setPreset(id)`; `marker = null` |
| Start walkthrough | `canWalk` check (when false: no call, the 12.9 hint stays); `setEditMode("view")`; `linkedTimeline(present, report.effects)`; `startWalk("route", walkDuration(n), timeline)` |
| Pause / Resume / Stop | `pauseWalk()` / `resumeWalk()` / `stopWalk()`; after Stop: `setEditMode("edit")`, `marker = null` |
| Walk_Callback `finished` | `stopTimeline()`; `setEditMode("edit")`; marker stays on the Exit (M12) |
| Timeline_Callback `position p` | `marker = timeline.steps[p].targets[0].id` |
| Setting field | `parseSettingField`; on `ok`: new settings → recompute; else `fieldNotice`, settings kept |
| Mark / Unmark | add or remove the Zone id in `marks` → recompute |

- **Re-entrant calls and the `pending` flag.** The controller calls handle functions synchronously from inside `onEdit` (the follow-up `execute` of a Gesture move into another Zone, and `setHistory` for a move into a gap). The core allows this (Research, "Re-entrant calls"): the handle's `execute` cancels any Gesture still in progress and then runs the nested `executeCommand`, its own `onEdit`, and its own `modelChanged`; when control returns, the outer `execute` dispatches its `modelChanged` from the current snapshot, so the Core_View ends on the newest History. `pending` works as a stack of one level per call: before each `undo`, `redo`, or `execute` it makes, the controller saves the old value, sets `pending` to its own kind, makes the call, and restores the saved value in a `finally`. An `onEdit` `history` report with `pending !== null` is the App's own action; with `pending === null` it is a Gesture. So inside the Gesture report (`pending === null`) the nested `execute` sets `pending = "execute"`, its nested report is read as the App's own, and `pending` is back to `null` when the outer report handler ends. `setHistory` sends no `history` report, so after each `setHistory` call the controller sets its own `history` to the History it passed, then runs `prune` and `recompute` itself.
- **Edit_Mode while images are added** (amended R-APP2-05.1, which now includes "and no Image_File is being added"). While `busy` is true, the controller sets `setEditMode("view")` (the handle has it; in `view` the Core_View starts no drag, shows no gizmo, and clears the Selection, as `node-panel.tsx`, `gizmo.tsx`, and `view-state.ts` show), so no Gesture can change the Board during `await images.read`. At the end of `addFiles` (also after an exception) it calls `setEditMode("edit")`; a walk cannot be running then, because `start` is disabled while `busy`. Each `addImageCommand` is built from the controller's `history.present` at the moment it is executed, after the `await`, not from a value read before it.
- The outside-drag case restores the History from before the drag with `setHistory`, which puts back the same `present` that `undo` would, and leaves no redo entry of a move that is not allowed (R-APP2-05.4).
- The restart passes the current History with its `past` and `future`, so undo and redo keep working across it (R-APP2-03.9). It is deferred with `queueMicrotask` so the Core_View is never stopped while one of its own functions is running. Context `settings` errors from the old Core_View while a restart is pending are ignored, because the new View_Settings cover every Zone.
- While `walk` is `playing` or `paused`, or `busy` is true, the controls that change the Scenario, the setting fields, and the mark controls are disabled, so the Mood_Effects stay as they are (R-APP2-09.13, 12.8). The viewpoint buttons stay enabled; `setPreset` during a walk only changes the Active_Preset (R-APP2-12.11).
- Every `act`, `onEdit`, and `addFiles` body runs inside `try`. On an exception, the controller puts back the saved `history`, `settings`, and `marks` (with `setHistory` when the History had changed) and shows `That action failed.` (R-APP2-15.1).

**Adding images** (`addFiles`, R-APP2-04, R-APP2-15.5): `busy = true`; `setEditMode("view")`; for each file in the order the browser lists them: `checkImageFile` (message and skip on failure); `await images.read(file)` (message `decode` on failure); `analyzeMood(pixels)` (message and `release(displayUrl)` on failure); `reference = "upload:" + counter++`; `store.put(reference, displayUrl)`; `pending = "execute"`; `execute(addImageCommand(present, { reference, zone: targetZone, mood }, footprints))`. An `errors` report removes the store entry, so no half-added image remains. At the end (in a `finally`): `busy = false`; `setEditMode("edit")`.

`checkImageFile` reads the browser's `File.type`. Some systems give an empty `type` for a WebP file (for example when the operating system does not know the `.webp` extension); such a file is rejected with reason `format`. The message `{file}: only PNG, JPEG, and WebP images can be added.` names the file, and the person can save it again as PNG or JPEG. The App does not guess the type from the file name or the bytes. The Image_Node count is read from the current `present` before each file (R-APP2-04.5).

**Callbacks.** `onEdit` `history`: compare with the previous History, then the table above. `onEdit` `errors`: `edit` → `That change could not be made.`; `walk` → `The walkthrough could not start:` with each Field_Path and message (R-APP2-12.10); `start`, `settings` (no restart pending), `theme` → the board-data message; `preset`, `effects`, `timeline` → `That action failed.`. Each message replaces the previous one (R-APP2-15.2).

### Controls (`model/controls.ts`)

`controlsFor(state)` returns, per `ControlId` (`addImages`, `addZone`, `removeZone`, `removeImage`, `rotateMode`, `scaleMode`, `undo`, `redo`, `settings`, `mark`, `overview`, `visitor`, `start`, `pause`, `resume`, `stop`), whether it is enabled:

| Control | Enabled when |
|---|---|
| `addImages`, `addZone`, `removeZone`, `rotateMode`, `scaleMode`, `undo`, `redo`, `settings`, `mark` | walk not `playing`/`paused`, not `busy`; `undo` also needs `past` non-empty, `redo` `future` non-empty |
| `removeImage` | as above and a Node is selected |
| `start` | walk not `playing`/`paused`, not `busy`, `canWalk` |
| `pause` | walk `playing` |
| `resume` | walk `paused` |
| `stop` | walk `playing`, `paused`, or `finished` |
| `overview`, `visitor` | always |

`rotateMode` and `scaleMode` are the "Rotate" and "Scale" buttons; the one that matches `gizmoMode` is shown as pressed. They change only the gizmo of the selected Image_Node; rotation and scale stay visual only (P-APP2-5).

**Status hints** (`model/controls.ts`, `statusFor(state)`). A status hint is a standing text shown directly under "Start walkthrough". It is a state of the controls, separate from the one message line of R-APP2-15.2, which shows the result of the last action:

| Hint | Shown while | Requirement |
|---|---|---|
| `The board cannot be edited during a walkthrough.` | the Walk_State is `playing` or `paused` (the editing controls are disabled) | R-APP2-12.8 |
| `The walkthrough needs at least 2 zones.` | the walk is not `playing`/`paused`, "Start walkthrough" is disabled, and the Board has fewer than 2 Route_Zones | R-APP2-12.9 |
| `The walkthrough needs a floor area for every zone.` | as above, with at least 2 Route_Zones but a Route_Zone without a Zone_Footprint | R-APP2-12.9 |

Otherwise there is no hint. With the Route_Layout, every Zone has a footprint and the App never leaves a Board below 2 Zones (R-APP2-03.8), so the 12.9 hints appear only if a later change breaks that; they are covered by example tests.

### UI (`ui.ts`, `main.ts`) and Curve_Panel

- **Layout** (`index.html`): header with the title and the back link (R-APP2-01.6); left: the 3D view (`#view`, height set in CSS, lessons.md 2026-11-23); right: the Route_Controls; below the view: the Curve_Panel; one message line next to the Route_Controls (R-APP2-15.2). "Start walkthrough" is the first, largest button of the Route_Controls, visible in the first screen (R-APP2-13.7).
- **Drop**: `main.ts` adds `dragover` and `drop` handlers on `document` with `preventDefault`, so a dropped file never opens in the tab. Files go to `addFiles`; a drop with no file calls `dropText` (R-APP2-04.10).
- **File picker**: `<input type="file" multiple accept="image/png,image/jpeg,image/webp">` (R-APP2-04.1).
- **Curve_Panel**: `curveLayout(curve, width, height)` (pure, `model/curve-layout.ts`) gives, per attribute chart (Brightness, then Color temperature), the x place of each Route_Zone by rank (`x = pad + rank × (width − 2·pad) / max(1, n − 1)`), the y of each point (M19 ranges), the polyline points, the empty places for `noData` Zones, and the Zone labels; the Entrance and Exit are tagged. `ui.ts` draws it as SVG: circles with a `<title>` child holding the value (pointer text, R-APP2-07.4), a polyline, an open circle for `noData`, a flag icon and color under each flagged Zone, and the walk marker (a vertical line at the `marker` Zone, R-APP2-12.5). Under the chart: one line per Mood_Flag with its reason text (R-APP2-09.7) and, for `sudden-brightening`, a "Mark as intended" button; one "Remove mark" button per marked Zone (R-APP2-10.1, 10.3); with no flag, `No sudden change or long same mood found.` (R-APP2-09.6).
- **Redraw**: the controller calls `ui.render` synchronously after each change, so the Curve_Panel is current before the next frame (R-APP2-07.5, 08.4, 10.2).

## Data Models

Scenario, Rule_Definition, View_Settings, and Theme types come from the core schemas; Board_Settings from `model/board-settings.ts`; Pixel_Data, Mood_Values, MoodReport, and the controller state are plain TypeScript types next to their code.

### Demo_Board (`scenarios/school-festival-haunted-house.json`, R-APP2-13)

```json
{
  "schemaVersion": 1,
  "id": "school-festival-haunted-house",
  "title": { "en": "School festival haunted house plan", "ja": "学園祭お化け屋敷プラン" },
  "zones": [
    { "id": "entrance", "label": { "en": "Entrance", "ja": "入口" }, "order": 0, "elevation": 0, "enclosed": false }
  ],
  "nodes": [
    { "id": "image-1", "type": "image", "zone": "entrance",
      "position": { "x": -1.5, "y": 1.3, "z": 1.5 }, "rotation": { "x": 0, "y": 3.141592653589793, "z": 0 },
      "scale": { "x": 1, "y": 1, "z": 1 },
      "front": { "image": "sample:lanterns", "text": { "en": "Paper lanterns at the door", "ja": "入口のちょうちん" } },
      "metadata": {}, "attributes": { "brightness": 0.35, "temperature": 0.0 } }
  ],
  "edges": []
}
```

(Excerpt; the file has 7 Zones and 10 Image_Nodes, no Edge.) Positions are slot positions of "Route_Layout". The `attributes` values in the file are the exact outputs of `analyzeMood(samplePixels(recipe))`, written once by the developer and kept equal by the example test (R-APP2-13.5); the values below are the targets the recipes are tuned to.

| Order | Zone id | Label (en / ja) | Images (`sample:` id, caption en) | Target brightness | Target temperature |
|---|---|---|---|---|---|
| 0 | `entrance` | Entrance / 入口 | `lanterns` "Paper lanterns at the door" | 0.35 | 0.00 |
| 1 | `corridor` | Dark corridor / 暗い廊下 | `corridor` "Long dark corridor", `lamp` "Flickering lamp" | 0.22 | −0.12 |
| 2 | `classroom` | Doll classroom / 人形の教室 | `desks` "Rows of empty desks", `doll` "Doll on the teacher's desk" | 0.21 | −0.13 |
| 3 | `music-room` | Music room / 音楽室 | `piano` "Old piano" | 0.20 | −0.12 |
| 4 | `rest-corner` | Rest corner / 休憩コーナー | `tea` "Warm tea corner", `flowers` "Paper flower wall" | 0.55 | 0.22 |
| 5 | `basement` | Basement stairs / 地下への階段 | `stairs` "Stairs into the dark" | 0.08 | −0.18 |
| 6 | `exit` | Exit / 出口 | `daylight` "Daylight at the exit" | 0.60 | 0.10 |

With the default Board_Settings (0.15, 0.05, 3), the targets give:
- `sudden-brightening` at `rest-corner` (+0.35 from `music-room`) and at `exit` (+0.52 from `basement`) (R-APP2-13.4).
- `same-mood-too-long` at `corridor`, `classroom`, `music-room`: both attributes change by at most 0.02 between them, so each attribute has the Long_Run [corridor, classroom, music-room] and their Run_Intersection has 3 Zones. `entrance` → `corridor` changes brightness by 0.13 and temperature by 0.12, both above 0.05, so the Entrance is outside the run.
- The rise at a midway Zone (`rest-corner`) and the lowest brightness at the last Zone before the Exit (`basement`) (R-APP2-13.3).

**Tolerance.** Each Zone mean of the stored values (mean over the Image_Nodes of the Zone) must lie within ±0.01 of its target in the table, for both attributes; the example test checks this. The flags above still hold at the edge of this tolerance: inside the run, a Step_Change is at most 0.02 + 2 × 0.01 = 0.04 ≤ 0.05; `entrance` → `corridor` changes by at least 0.13 − 0.02 = 0.11 in brightness and 0.12 − 0.02 = 0.10 in temperature, both > 0.05; the rises are at least 0.35 − 0.02 = 0.33 and 0.52 − 0.02 = 0.50, both > 0.15; every other brightness Step_Change is at most 0.01 + 0.02 or negative, so no other Zone is flagged. The example test then asserts that the Mood_Flags of the Demo_Board with the default Board_Settings and no marks are **exactly** this set (Zone, kind): (`corridor`, `same-mood-too-long`), (`classroom`, `same-mood-too-long`), (`music-room`, `same-mood-too-long`), (`rest-corner`, `sudden-brightening`), (`exit`, `sudden-brightening`), and that the Mood_Effects are exactly the matching five Effect_Requests. Every text is fictional and names no real person, place, or brand (S-APP2-5). The demo flow is an example, not a research claim (S-APP2-7).

### Rule_Definition (`rules/mood-rules.json`)

```json
{
  "schemaVersion": 1,
  "id": "mood-rules",
  "propagation": { "pass": [], "stop": [] },
  "effectRules": [
    { "id": "mark-sudden-brightening", "effect": "sudden-brightening-fog", "source": { "kind": "shifts", "attribute": "brightness" } },
    { "id": "mark-same-mood", "effect": "same-mood-fog", "source": { "kind": "longRuns", "attribute": "sameMood" } }
  ]
}
```

No Check_Set, no Node_Rule, no `longRuns` rule for `brightness` or `temperature` (R-APP2-09.4). The Series_Settings are not in this file: `ruleDefinitionSchema` has no field for them, and they come from the Board_Settings at run time (`seriesSettingsFor`).

### Board_Settings (`rules/board-settings.json`)

```json
{ "shiftThreshold": 0.15, "runTolerance": 0.05, "minRunLength": 3 }
```

Held by the controller outside the Scenario, with the Intentional_Shift_Marks (`string[]`, initially `[]`) (R-APP2-02.7, 08.1, 08.2).

### Theme (`theme/theme.json`)

```json
{
  "background": "#120d1c", "floor": "#2a2238", "wall": "#3d3152", "text": "#f5ecff",
  "defaultNode": { "fill": "#1e1729", "border": "#8a6fb3" },
  "defaultEdge": { "color": "#8a6fb3", "width": 0.03, "dashed": false },
  "nodes": { "image": { "fill": "#1e1729", "border": "#c9a2ff" } },
  "edges": {},
  "effects": {
    "sudden-brightening-fog": { "style": "fog", "color": "#ffd166", "opacity": 0.45 },
    "same-mood-fog": { "style": "fog", "color": "#9fb4c7", "opacity": 0.5 }
  }
}
```

### Image_Store entries

`Map<string, string>` from Image_Reference to a `blob:` URL: `sample:<id>` entries made by `renderSamples` at start, `upload:<n>` entries made by `readImageFile`. The map lives in memory for the session; nothing is written to `localStorage`, IndexedDB, or cookies (R-APP2-01.7).

### UI texts (`text.ts`)

All `LocalizedText`; the UI shows `en` (R-APP2-01.5). English labels, approved by the human on 2026-11-25 (D-O3):

| Use | `en` |
|---|---|
| Title / back link | `Moodwalk` / `Back to the top page` |
| Walk controls | `Start walkthrough`, `Pause`, `Resume`, `Stop` |
| Viewpoints | `Overview`, `Visitor view` |
| Images | `Add images…`, `or drop image files on the page`, `Add images to:`, `Remove image` |
| Gizmo | `Rotate`, `Scale` |
| Status hints | `The board cannot be edited during a walkthrough.`, `The walkthrough needs at least 2 zones.`, `The walkthrough needs a floor area for every zone.` |
| Pointer text of a curve point | `{zone}: brightness {value}` and `{zone}: warmth {signed value}`, for example `Rest corner: warmth +0.22` and `Basement stairs: warmth −0.18` (2 decimals, sign always shown) |
| Zones | `Add zone`, `Remove zone`, `Entrance`, `Exit` |
| History | `Undo`, `Redo` |
| Settings | `Sudden change (brightness rise above)`, `Same mood (change at most)`, `Same mood (zones in a row)` |
| Charts | `Brightness`, `Color temperature (cool – warm)`, `no images` |
| Flags | `Sudden brightening`, `Same mood too long`, `Mark as intended`, `Remove mark` |
| Flag reasons | `Brightness rises by {change} here, more than {threshold}.`; `{first} to {last}: {count} zones in a row change by at most {tolerance} (limit {minRunLength}).` |
| Messages | `The board data is invalid.`; `{file}: only PNG, JPEG, and WebP images can be added.`; `{file}: the file is larger than 10 MB.`; `A board can hold at most 50 images.`; `{file}: the image could not be read.`; `{file}: the image has no visible pixels.`; `Images load only from files. Links are not loaded.`; `A zone with images cannot be removed.`; `A board needs at least 2 zones.`; `An image must stay inside a zone.`; `The walkthrough could not start:`; `The mood could not be computed:`; `That change could not be made.`; `That action failed.`; `No sudden change or long same mood found.`; `3D display is not available, so the board cannot be shown.` |

Setting field messages name the allowed values: `Enter a number of 0 or more.` and `Enter a whole number of 2 or more.` (R-APP2-08.5). Placeholders `{…}` are filled with `textContent`; numbers are shown with 2 decimals.

## Formulas

Inputs are 8-bit sRGB values `r, g, b, a ∈ {0, …, 255}` of the Analysis_Pixel_Data (canvas `getImageData` returns sRGB by default).

**Brightness (M1).**

```
B = Σ a·(2126·r + 7152·g + 722·b) / (Σ a × 10000 × 255)
```

This is the alpha-weighted mean of BT.709 luma `Y′ = 0.2126 R′ + 0.7152 G′ + 0.0722 B′` on gamma-encoded values, scaled to 0..1. Source: Recommendation ITU-R BT.709-6 (06/2015), Part 1, item 3.2, the luminance signal equation ([ITU-R BT.709-6](https://www.itu.int/dms_pubrec/itu-r/rec/bt/r-rec-bt.709-6-201506-i!!pdf-e.pdf)). sRGB (IEC 61966-2-1) uses the BT.709 primaries, so these weights fit browser pixel data ([Imatest, "Luminance"](https://docs.imatest.com/docs/luminance)). Luma on gamma-encoded values is used, not linear luminance, because it is closer to how light or dark an image looks and needs no transfer function.

- Range: each pixel term is at most `255 × 10000 × 255`, so `0 ≤ B ≤ 1`.
- Monotone: the weights are positive and the denominator does not change when only `r, g, b` rise, so `B` does not fall (P-APP2-2).

**Color temperature, warmth index (M2).**

```
T = Σ a·(r − b) / (Σ a × 255)
```

- Range [−1, 1]: `−255 ≤ r − b ≤ 255`. +1 is a fully red or yellow image, −1 a fully blue one, 0 neutral gray.
- Red-not-cooler: if `r ≥ b` for every pixel, `T ≥ 0`, and swapping `r` and `b` gives exactly `−T ≤ 0` (P-APP2-3).
- Source and reason: photo editors adjust "Temperature" along a blue ↔ yellow/gold axis (Adobe Lightroom help, [How to adjust photo lighting and color](https://helpx.adobe.com/lightroom-cc/how-to/adjust-image-lighting-color-lightroom-cc.html): the Temp slider runs between blue and gold). `r − b` is the simplest measure on that axis from sRGB values. It is an App-defined index, **not Kelvin**. A Kelvin value from chromaticity (McCamy's 1992 approximation of correlated color temperature) was rejected. The [Color.Temperature docs](https://color.hexdocs.pm/Color.Temperature.html) state that this approximation is accurate to about ±2 K from 2856 K (illuminant A) to 6500 K (D65) and becomes less accurate outside that range; the mean colors of mood images can lie far from that range. In addition, a Kelvin value is larger for cooler (bluer) light, the opposite of "larger is warmer" in the requirements (this last point is the meaning of correlated color temperature, not a statement of the cited page).
- `g` does not enter `T`; green and magenta casts (the "Tint" axis of the same editors) are not part of this index.

**Alpha handling.** Each pixel weighs `a / 255`: fully transparent pixels count as nothing (they show the background, not the image), and partly transparent ones count in part. With `Σ a = 0` there is no usable pixel and the result is an Analysis_Failure (R-APP2-06.3).

**Exactness.** With at most 64 × 64 = 4,096 pixels, `|Σ a·(…)| ≤ 4096 × 255 × 2,550,000 ≈ 2.7 × 10¹²`, below 2⁵³ ≈ 9.0 × 10¹⁵. Every sum is an exact integer in a JavaScript number, and only the final division rounds. The result does not depend on the order of the pixels, and the IEEE 754 division is monotone, so P-APP2-1 to P-APP2-3 hold exactly, not only within a tolerance.

**Zone values, shifts, and runs.** Computed by `checkSeriesList` of `core-rules` (`zoneValue: "mean"`): Zone_Value = mean of the attribute over the Image_Nodes of the Zone; Step_Change = next Zone_Value − previous over the Valued_Route_Zones; sudden brightening = Step_Change > Shift_Threshold; a Long_Run = at least Min_Run_Length Valued_Route_Zones in a row with every |Step_Change| ≤ Run_Tolerance.

**Scaling to the Analysis_Size.** `k = min(1, 64 / w, 64 / h)`; size `max(1, round(w·k)) × max(1, round(h·k))`; one `drawImage` with `imageSmoothingQuality = "high"` (MDN: the default is `"low"`, [imageSmoothingQuality](https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D/imageSmoothingQuality)). The scaled pixels depend on the browser's resampling filter; the Mood_Analyzer is exact on whatever pixels it receives. Decoding uses `createImageBitmap` ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Window/createImageBitmap)).

Content from the sources above was rephrased for compliance with licensing restrictions.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### PBT properties

P-APP2-1 to P-APP2-12 are the properties of `requirements.md`, written here as tests. Each property is one test that runs `fc.assert(fc.property(…), { numRuns: 100 })` or more, has a test name that starts with its property ID (R-FND-10.5), and carries the tag comment `// Feature: app-moodwalk, Property <n>: <P-APP2-n title>`. All tests are in `apps/moodwalk/model/` and run in Node with no DOM. In the **Validates** lines, "Requirements X.Y" means R-APP2-0X.Y or R-APP2-X.Y (for example 6.2 = R-APP2-06.2, 12.3 = R-APP2-12.3). Some properties carry extra clauses from the prework (marked "design clause"); they add no new property ID.

intent.md 10.6 properties: "same input → same result" is P-APP2-4 and P-APP2-11 at App level (P-RULES-1 in the core); "save → load leaves the content unchanged" and "every edge points to existing nodes" are P-APP2-9 at App level (P-GRAPH-1, P-GRAPH-3 in the core; Moodwalk Boards hold no Edge); "removing edges never increases the set of reachable nodes" does not apply, because the App creates no Edge (R-APP2-02.2); it stays covered by P-RULES-2.

#### Generators (`model/arbitraries.ts`)

Every generator builds plain objects (`{}` literals or `JSON.parse(JSON.stringify(x))`), because `fc.record` can make null-prototype objects that break equality checks (lessons.md 2026-11-23). Comparisons of Scenarios use a JSON round trip or `toStrictEqual` on plain objects.

- `pixelDataArb(opts)`: width and height from `opts.minSide` to 64; `data` a plain `number[]` of `4·w·h` integers 0..255. Variants: `visible` (at least one alpha > 0: one random pixel index gets alpha from 1 to 255), `transparent` (every alpha 0, sides 0..64), `empty` (one side 0). Channel values are drawn from `fc.oneof(fc.integer({ min: 0, max: 255 }), fc.constantFrom(0, 1, 254, 255))`, so extremes appear often.
- `raiseArb(pixels)`: for each pixel, non-negative increments of `r`, `g`, `b` with the result clamped to 255; alpha unchanged.
- `zonesArb`: 2 to 12 Zones with ids `z0…`, distinct `order` values from `fc.uniqueArray(fc.integer({ min: 0, max: 10_000 }))`, `elevation 0`, `enclosed false`, a label `{ en: "Zone i" }`; the list is shuffled.
- `boardArb`: a `zonesArb` and 0 to 50 Image_Nodes, each with a random `zone` from a random subset of the Zones (so some Zones have no Image_Node and "no data" Zones appear between Valued_Route_Zones), `position` finite in ±50, `rotation` in ±π, `scale` from `fc.double({ min: 0.1, max: 3, noNaN: true })`, and Mood_Values. To make shifts and long runs common, each Zone first draws a base value pair from `fc.constantFrom` of a small set (for example brightness 0.2, 0.22, 0.5, 0.8 and temperature −0.1, −0.08, 0.2), and each Node in it adds a noise of `fc.double({ min: -0.02, max: 0.02 })`, clamped into the attribute range; a share of the boards uses free `fc.double` values in the full ranges instead. Every generated Scenario passes `validateScenario` (checked once per run).
- `settingsArb`: `shiftThreshold` and `runTolerance` from `fc.oneof(fc.double({ min: 0, max: 1, noNaN: true }), fc.constantFrom(0, 0.02, 0.05, 0.15, 0.3))`, `minRunLength` from 2 to 6.
- `marksArb(zones)`: a subarray of the Zone ids plus 0 to 2 unknown ids.
- `boardOpsArb`: 0 to 30 steps of `addImage` (random Zone, Mood_Values, fresh reference), `addZone`, `removeZone` (random Zone, through `removeZoneCheck`), `removeImage`, `move` (random new `x`, `z`), `undo`, `redo`, applied with `executeCommand`, `undo`, `redo` from the Demo_Board or a `boardArb` start. Used for P-APP2-9 ("Boards the App can produce").
- `anyValueArb`: `fc.anything()`, plus near-valid Board_Settings (each field replaced by `NaN`, `Infinity`, `-1`, `1`, `2.5`, a string, `null`, or removed, and objects with an extra key).

### Property 1: P-APP2-1 analyzer is total, in range, and deterministic

*For any* Pixel_Data from `pixelDataArb({ visible })`, `analyzeMood` returns `ok: true` with `brightness` in [0, 1] and `temperature` in [−1, 1], both finite; a second call on a deep copy returns a `toStrictEqual` result, and the input equals a copy taken before the call. *For any* Pixel_Data from the `transparent` and `empty` variants, it returns `ok: false` with reason `transparent` or `no-pixels`. Design clause (R-APP2-16.1, 16.2): *for any* positive integers `w, h` up to 10,000, `analysisSize(w, h)` has both sides from 1 to 64, is never larger than `(w, h)` in either side, equals `(w, h)` when both are at most 64, and keeps `w/h` within the rounding of one pixel.

Test file: `model/mood.test.ts`.

**Validates: Requirements 6.2, 6.3, 6.4, 6.7, 16.1, 16.2**

### Property 2: P-APP2-2 brightness is monotone

*For any* Pixel_Data from `pixelDataArb({ visible })` and any raise from `raiseArb`, the `brightness` of the raised Pixel_Data is greater than or equal to the `brightness` of the original (exact comparison; see "Formulas", Exactness).

Test file: `model/mood.test.ts`.

**Validates: Requirements 6.5**

### Property 3: P-APP2-3 red is not cooler than blue

*For any* Pixel_Data from `pixelDataArb({ visible })` changed so that every pixel has `r ≥ b` (swap the two values where `r < b`), the `temperature` of that Pixel_Data is greater than or equal to the `temperature` of the same Pixel_Data with `r` and `b` swapped in every pixel.

Test file: `model/mood.test.ts`.

**Validates: Requirements 6.6**

### Property 4: P-APP2-4 curve, flags, and effects are deterministic

*For any* Board from `boardArb`, Board_Settings from `settingsArb`, and marks from `marksArb`, calling `checkMood` twice, the second time on `structuredClone` copies of plain objects, gives `toStrictEqual` reports (Mood_Curve, Mood_Flags, Mood_Effects, Same_Mood_Runs), and every argument equals a copy taken before the call.

Test file: `model/shift-check.test.ts`.

**Validates: Requirements 7.8, 9.8, 14.4**

### Property 5: P-APP2-5 transforms and node order do not change the curve

*For any* Board, Board_Settings, and marks: changing the `position` (to any finite point, with the `zone` unchanged), the `rotation`, or the `scale` of any Image_Node with `updateNode`, leaves the Mood_Curve, the Mood_Flags, and the Mood_Effects `toStrictEqual`; a random permutation of the `nodes` list changes no Zone_Value by more than `1e-9 × (1 + |v|)` and keeps the same Zone ids in `series` and `noData`; and every Brightness Zone_Value lies in [−1e-9, 1 + 1e-9] and every Color temperature Zone_Value in [−1 − 1e-9, 1 + 1e-9].

Test file: `model/shift-check.test.ts`.

**Validates: Requirements 5.5, 7.6, 7.7, 7.8**

### Property 6: P-APP2-6 thresholds are monotone

*For any* Board, Board_Settings `s`, and marks: with `s′` equal to `s` except a larger `shiftThreshold`, the `sudden-brightening` Zones of `s′` are a subset of those of `s`; with a larger `minRunLength`, or a smaller `runTolerance`, the `same-mood-too-long` Zones of `s′` are a subset of those of `s`.

Test file: `model/shift-check.test.ts`.

**Validates: Requirements 9.9, 9.10, 9.11**

### Property 7: P-APP2-7 marks only remove warnings, and every effect has a flag

*For any* Board, Board_Settings, and marks, with a reference written in the test that computes, from the Scenario alone, each Zone mean (sum over the Nodes in list order divided by the count, as `seriesFor` does), the Valued_Route_Zones in ascending `order`, the Step_Changes, the Long_Runs per attribute, and the Run_Intersections of every Brightness Long_Run with every Color temperature Long_Run that hold at least Min_Run_Length Zones:

- the `sudden-brightening` Zones are exactly the later Zones of the Brightness Step_Changes greater than the Shift_Threshold whose Zone is not marked;
- the `same-mood-too-long` Zones are exactly the union of the reference Run_Intersections, and each kept intersection is a consecutive part of the Valued_Route_Zones in ascending `order`;
- the Mood_Curve `series` equals the reference means and `noData` the Zones without a Node holding the attribute;
- every Effect_Request targets a Zone with exactly one Mood_Flag of the matching kind (`sudden-brightening-fog` ↔ `sudden-brightening`, `same-mood-fog` ↔ `same-mood-too-long`), and every Mood_Flag has exactly one Effect_Request;
- adding any Zone id to the marks adds no Mood_Flag and no Effect_Request, and changes no `same-mood-too-long` Mood_Flag and no Zone_Value.

Fixed example tests in the same file: Example 1 and Example 2 of R-APP2-09.3 (no Zone flagged), and a Judgement_Results value built by `checkMood` passes `judgementResultsSchema`.

Test file: `model/shift-check.test.ts`.

**Validates: Requirements 7.1, 7.2, 9.1, 9.2, 9.3, 9.4, 10.4, 10.6**

### Property 8: P-APP2-8 depth is order

*For any* Zones from `zonesArb` (in any list order), `routeFootprints` returns one `rect` footprint per Zone, all with the same width and depth (positive), whose centers along `z` strictly increase with the Zone `order`, with no two overlapping; `buildViewSettings(zones, active)` passes `loadViewSettings`, is `toStrictEqual` for every permutation of the list, lists `active` first, and has one Camera_Path `route` with `fromZones.height = 1.5`; and `buildZoneWaypoints(scenario, footprints, 1.5)` returns `ok: true` with one Waypoint per Zone in ascending `order`, each `target` different from its `position`, `position.x`, `position.z` equal to the footprint center, and `position.y` equal to the Zone `elevation + 1.5`. Design clause (R-APP2-11.3): the Visitor_Preset position has `y = elevation₀ + 1.5`, `x = 0`, and `z = z₀ − 7` (on the walking line, before the Entrance footprint), and its target is the second Waypoint position.

Test file: `model/layout.test.ts`.

**Validates: Requirements 3.2, 3.3, 3.4, 3.5, 11.3, 12.4**

### Property 9: P-APP2-9 save then load leaves the board unchanged

*For any* Board produced by `boardOpsArb` (from the Demo_Board and from `boardArb` starts), `saveScenario` then `loadScenario` returns a Scenario `toStrictEqual` to the saved one; every Image_Node `zone` names a Zone of the Scenario; every Zone and Node `id` is unique in its list; the Scenario holds no Edge; the Zones keep at least 2 entries with distinct `order`; and the saved text is the same for any Board_Settings and marks (the saver never receives them). The Demo_Board passes the same round trip as a fixed case.

Test file: `model/board-data.test.ts`.

**Validates: Requirements 2.2, 2.5, 2.6, 2.7, 3.1**

### Property 10: P-APP2-10 adding an image is one undoable step

*For any* Board from `boardArb` with fewer than 50 Image_Nodes, any Zone of it, and any Mood_Values, `addImageCommand` returns one `addNode` command; `executeCommand` on `createHistory(board, 100)` accepts it; the new Node has type `image`, the given `zone`, `front.image` equal to the reference, `attributes` exactly `{ brightness, temperature }` with the given values, a `position` inside the footprint of that Zone (`footprintAt` returns the Zone id), and a `position` equal to no other Image_Node of the same Zone (design clause, R-APP2-04.7); and `undo` then gives a `present` `toStrictEqual` to the Board before.

Test file: `model/commands.test.ts`.

**Validates: Requirements 4.2, 4.7, 5.7, 6.8**

### Property 11: P-APP2-11 walkthrough link holds

*For any* Board with at least 2 Zones and any Effect_Request list built by `checkMood` on it, `linkedTimeline(board, effects)` returns `ok: true`; the Timeline passes `createTimeline`; `checkLinkedTimeline(route, buildZoneWaypoints(board, footprints, 1.5), timeline)` returns `[]`; it has one step per Zone, step `i` has exactly one target, the Zone of rank `i` in ascending `order`; step 0 `effects` equals `sortUniqueEffects(effects)` and every other step has none (design clause, R-APP2-09.13); and two calls on deep copies give `toStrictEqual` results.

Test file: `model/walk.test.ts`.

**Validates: Requirements 9.13, 12.2, 12.3, 12.12**

### Property 12: P-APP2-12 settings schema is total

*For any* value from `anyValueArb`, `loadBoardSettings` returns without throwing either `ok: true` with values that meet R-APP2-08.4 or `ok: false` with a non-empty list of errors, each with a string `path` and a non-empty English `message`; and two calls on deeply equal values return `toStrictEqual` results.

Test file: `model/board-settings.test.ts`.

**Validates: Requirements 8.6, 8.7**

## Error Handling

No model function throws; each returns a result, `null`, or a `RuleOutcome` failure. The controller never lets an exception reach the page (R-APP2-15.1).

| Situation | Where | Result |
|---|---|---|
| A bundled file fails its validation | `main.ts` via `loadBoardData` | `The board data is invalid.` then one line `<file> <path>: <message>` per error; no `startCoreView` (R-APP2-01.4) |
| `createHistory` fails on the Demo_Board | `main.ts` | Same message |
| No WebGL 2 | `main.ts` | M21 message and back link; no control |
| `renderSamples` fails (canvas or `toBlob` error) | `main.ts` | The Board still starts; the resolver returns `null` for missing samples, so those panels show their fill and caption; message `That action failed.` |
| File with a wrong type, over 10 MB, or over the 50-image limit | `checkImageFile` | Message naming the file and reason; the file is skipped, later files continue (R-APP2-04.4, 04.5) |
| Decode failure | `readImageFile` | `{file}: the image could not be read.`; skip |
| Analysis_Failure | `analyzeMood` | `{file}: the image has no visible pixels.`; display URL released; skip |
| A link or text dropped | `dropText` | `Images load only from files. Links are not loaded.` (R-APP2-04.10) |
| Remove a Zone with images, or the 2nd-to-last Zone | `removeZoneCheck` | Message; Board unchanged (R-APP2-03.8) |
| Drag ends outside every footprint | controller | `setHistory(prevHistory)`; `An image must stay inside a zone.` (R-APP2-05.4) |
| Invalid setting field | `parseSettingField` | Field message; previous settings kept (R-APP2-08.5) |
| `checkMood` Rule_Failure | controller | `setEffects([])`; no Mood_Curve drawn; `The mood could not be computed:` with each Field_Path and message (R-APP2-07.9, 09.12) |
| Edit_Callback `errors`, context `edit` | controller | `That change could not be made.`; a pending image entry is removed from the store |
| Edit_Callback `errors`, context `walk` | controller | `The walkthrough could not start:` with each Field_Path and message; Board unchanged; Edit_Mode back to `edit` (R-APP2-12.10) |
| `linkedTimeline` failure | controller | Same as a `walk` error, no `startWalk` call |
| Any exception in a handler | controller `try` | Saved state put back; `That action failed.` (R-APP2-15.1) |
| File with an empty `type` (for example a WebP on a system that does not know the type) | `checkImageFile` | Rejected as `format`; the message names the file and the accepted formats, so the person can save it as PNG or JPEG |

Only the latest message is shown, in one place next to the Route_Controls (R-APP2-15.2). The next successful action clears it. The status hints of R-APP2-12.8 and 12.9 are separate standing texts (see "Status hints").

### Frame budget fallback

If gate item 11 measures a median frame time above 16.7 ms on the Demo_Board with 50 images, the human is asked which of these steps to take. No step is taken without that answer. The measurement is repeated after each step taken, and each step is logged in `docs/decision-log.md`:

1. **Core panel textures at 256 × 192** instead of 512 × 384: the first fallback already fixed in the core-view design ("Frame driver" and the risk list). **Core-view amendment, outside this spec, an exception to R-APP2-14.3 that needs human approval.** It is a change in `core/view/scene/` that affects both Apps, so it also needs a repeat of the Ghost Mansion 60 fps check. The App display copies (M15) then shrink to 256 × 192 as well.
2. **Core `frameloop="demand"`**, the second core-view fallback. **Core-view amendment, outside this spec, an exception to R-APP2-14.3 that needs human approval.** It needs the same repeat check.
3. **App-side reduction, no core change:** remove the `same-mood-fog` style from the Theme, so the Core_View draws fog only for `sudden-brightening-fog` (`drawableEffects` skips an Effect_Kind with no `fog` style). The same-mood Zones keep their Curve_Panel flag. On the Demo_Board this takes the fog boxes from 5 to 2. This changes the visible behaviour of R-APP2-09.5 and needs a human decision before it is taken.
4. **Image limit:** if the steps above are not enough, ask the human whether to lower the 50-image limit of R-APP2-04.5 (a requirements change), or to record the measured value and keep the limit.

Boards with many more Zones than the Demo_Board are not measured; their fog box count is `2n` at most.

## Testing Strategy

- **Environment.** Vitest in Node, no DOM, tests next to their source as `<base name>.test.ts`. Tests and PBT run on task completion (`test-on-task-done` hook) and in CI, not on save. Sensors on save are unchanged (type-check, lint, required-sections, schema). Run lint with `npm run lint` and only after a wave of parallel tasks ends (lessons.md); run `npm run build` after any large file write.
- **Why PBT applies.** The Mood_Analyzer, the Route_Layout, the Shift_Check, the Linked_Timeline builder, the command builders, and the settings schema are pure functions over large input spaces (pixels, boards, settings). The browser part (`browser/`), `ui.ts`, and the 3D scene are not property-tested; they are covered by examples with stubs where possible and by the human gate.
- **Property tests** (fast-check 4.10.2, at least 100 runs each, one test per property, tag comment `// Feature: app-moodwalk, Property <n>: …`):
  - `model/mood.test.ts`: P-APP2-1, 2, 3.
  - `model/shift-check.test.ts`: P-APP2-4, 5, 6, 7.
  - `model/layout.test.ts`: P-APP2-8.
  - `model/board-data.test.ts`: P-APP2-9.
  - `model/commands.test.ts`: P-APP2-10.
  - `model/walk.test.ts`: P-APP2-11.
  - `model/board-settings.test.ts`: P-APP2-12.
- **Example tests:**
  - `model/board-data.test.ts`: the bundle loads (R-APP2-01.3, 14.5); a broken copy of each file gives `ok: false` with its file name (01.4); `crossReferenceErrors` is empty and a broken copy names the problem; the Demo_Board has the title of R-APP2-13.1, at least 5 Zones with labels, at least 8 Image_Nodes and one in every Zone, every Zone `label` and Face `text` with `en` and `ja` (02.3, 13.2); Brightness rises at a midway Zone and the Zone before the Exit has the lowest Brightness (13.3); every Zone mean of both attributes is within ±0.01 of its target in the Demo_Board table; with the default Board_Settings and no marks, the Mood_Flags are exactly `sudden-brightening` at `rest-corner` and `exit` and `same-mood-too-long` at `corridor`, `classroom`, `music-room`, and the Mood_Effects are exactly the five matching Effect_Requests (13.4); for each Image_Node, `analyzeMood(samplePixels(recipe))` equals the stored attributes within 1e-9 (13.5, 16.4); every recipe is 64 × 48 with alpha 255 (16.2, 16.4); the Scenario_File is at most 16 KB (13.8, M14); the Theme passes `loadTheme` and both Effect_Kinds have a `fog` style (09.5).
  - `model/mood.test.ts`: a 1 × 1 white pixel gives (1, 0); a black one (0, 0); pure red (0.2126, 1); pure blue (0.0722, −1); a `bad-data` and a `too-large` input.
  - `model/board-settings.test.ts`: the bundled defaults load (08.2); `parseSettingField` rejects `-1`, `abc`, `""`, `"NaN"`, `"Infinity"`, `1` and `2.5` for `minRunLength`, and accepts `0`, `0.15`, `3` (08.4, 08.5).
  - `model/shift-check.test.ts`: `seriesSettingsFor` with the defaults (08.1); `brightnessOnly` gives one series and Same_Mood_Runs equal to the Brightness Long_Runs (fallback); a Board with no flag gives `[]` effects (09.6).
  - `model/commands.test.ts`: `checkImageFile` at 10,485,760 and 10,485,761 bytes, 49 and 50 images, each format, `image/gif`, and a `.webp` name with an empty `type` (rejected as `format`) (04.3 to 04.5); `addZoneCommand` order and id (03.6); `removeZoneCheck` for a Zone with images, a Board with 2 Zones, and an empty Zone (03.7, 03.8); `removeImageCommand` (05.2); `classifyMove` for a move inside the own Zone, into another Zone, into the gap, and for a rotation (05.3, 05.4).
  - `model/image-store.test.ts`: `prune` keeps an entry while any of `past`, `present`, `future` refers to it and releases it once none does, through add, undo, a new command that clears `future`, and the History limit (15.6); `url` returns `null` for unknown references (04.11).
  - `model/curve-layout.test.ts`: points ordered by rank, `noData` places, the Entrance and Exit tags, values outside ±0.5 drawn at the edge with the true value in the pointer text (03.10, 07.3, 07.4, M19).
  - `model/controls.test.ts`: the table of "Controls", including `rotateMode` and `scaleMode` disabled while the walk is `playing` or `paused` and while `busy` (05.1, 12.7, 12.8, 12.9); `statusFor` gives the 12.8 hint in `playing` and `paused`, the two 12.9 hints for a Board with 1 Zone and for a Zone without a footprint, and no hint otherwise (12.8, 12.9).
  - `controller.test.ts` (recording stub `ViewPort`, stub `ImagePort`, stub `UiSink`): `start` calls `setEffects` with the Demo_Board effects (01.1, 09.5); add zone → `execute(addZone)` then, after the microtask, `restart(history, settings)` with the active preset first, then `setEffects` (03.9, 11.5); undo of an add zone restarts too; after a finished walk (Walk_Callback `finished`, marker on the Exit), an add zone and its restart leave the controller with `walk = "idle"` and `marker = null` in the last `render` state (03.9, 12.6); remove zone drops its mark (10.5); a Gesture move into another Zone sends one `updateNode` with `zone`, and a move into the gap calls `setHistory(prev)` with the message (05.3, 05.4); undo and redo recompute and prune (05.6); `addFiles` with three files where the second fails gives two `addNode` calls in order and one message (04.4, 15.5); a failing `execute` removes the store entry; a dropped link gives the message and no call (04.10); Start → `setEditMode("view")`, `startWalk("route", 24, timeline)` on the Demo_Board (12.2); `finished` → `stopTimeline`, `setEditMode("edit")`, marker on the Exit (12.6, M12); a viewpoint button after `finished` → `stopWalk` then `setPreset` (12.6, 12.11); Timeline positions move the marker (12.5); a `walk` error shows its paths (12.10); a throwing stub leaves the History, settings, and marks unchanged and shows `That action failed.` (15.1); a mark and an unmark recompute and change the effects (10.2, 10.3); an invalid setting keeps the settings (08.5); the Scale button calls `setGizmoMode("scale")` and the Rotate button `setGizmoMode("rotate")`, and a restart after an add zone calls `setGizmoMode` with the chosen mode again (05.1); `addFiles` calls `setEditMode("view")` before the first `images.read` and `setEditMode("edit")` after the last file, also when a stub read throws (05.1, 15.5); **re-entrancy**: a recording stub `ViewPort` whose `execute` mimics `ViewStore.execute` (applies the command with `executeCommand` and calls `controller.onEdit({ kind: "history", … })` synchronously before returning), driven by a Gesture report of a move into another Zone, records exactly one nested `execute(updateNode zone)`, ends with the controller History equal to the stub History, `pending` back to `null`, and one recompute per History change; and a stub `setHistory` that sends no report still leaves the controller History equal to the History passed (move into a gap).
  - `scripts/sensors/boundary-rules.test.ts`: the lint fixtures of "Lint scope for the board model" (D-O2).
  - `scripts/sensors/schema.cli.test.ts`: the Demo_Board passes the Schema_Sensor in a single-file run (02.3).
- **Checked by the reviewer, not by code:** no AI_Adapter, LLM client, `fetch`, `XMLHttpRequest`, `Date`, or `Math.random` in `apps/moodwalk/` (06.9, 14.4); no DOM global in `apps/moodwalk/model/` (06.1); `innerHTML` never used; no change under `core/` and no Moodwalk name there (14.3, also the R-FND-10.15 name test); no key, token, or personal data (14.7); the `FALLBACK` switch is off.

### Manual verification checklist (verification gate, Public_URL, desktop Chrome or Edge)

From the intent.md 10.6 completion criterion of `app-moodwalk`: within 60 seconds of opening the Public_URL, a person can walk through the sample haunted house.

1. From the Top_Page, the Moodwalk link opens `/SpatialCore/moodwalk/`. The Demo_Board "School festival haunted house plan" appears in the Overview with seven labelled Zones, ten images facing the camera, the Curve_Panel, and fog on `corridor`, `classroom`, `music-room` (same mood) and `rest-corner`, `exit` (sudden brightening). "Start walkthrough" is visible without scrolling (01.1, 13.4, 13.7).
2. One click on "Start walkthrough": the camera walks from the Entrance to the Exit at eye height, the fog stays visible, the Curve_Panel marker moves Zone by Zone, and the walk ends at the Exit. Record the time from opening the URL to the end of the walk in `docs/decision-log.md`; it must be at most 60 seconds (12.1 to 12.6, intent.md 10.6).
3. Pause, Resume, Stop work; Stop returns the camera to the Active_Preset; editing controls are disabled during the walk (12.7, 12.8, 12.11).
4. "Visitor view" shows the Entrance at eye height with its image; "Overview" shows the whole route (11.2 to 11.4). Resize the browser window to a narrow and a wide size: the 3D view keeps an aspect ratio of at least 1.26 (DevTools Elements panel: `#view` width ÷ height), and the Entrance image stays fully in the Visitor view.
5. "Mark as intended" on `rest-corner` removes its fog and flag; "Remove mark" brings them back (10.1 to 10.4).
6. Changing the three settings changes the flags at once; an invalid value shows its field message and keeps the flags (08.3 to 08.5).
7. Add a PNG, a JPEG, and a WebP with the file picker and by dropping them: each appears in the chosen Zone facing the route, and the curve point of that Zone moves; a GIF, a file over 10 MB, and a dropped link each show their message (04.1 to 04.5, 04.10).
8. Drag an image into the next Zone: its Zone changes and the curve updates; two undo steps restore it. Drag one into a gap: it goes back with the message. Select an image, press "Rotate" and rotate it with the gizmo, then press "Scale" and scale it with the gizmo: the curve and the flags do not change, and each gesture is one undo step. A panel scaled up may sink partly into the floor; this is visual only and is not a failure. During a walkthrough, "Rotate" and "Scale" are disabled. Undo and redo work (05.1 to 05.6).
9. Add a Zone (it appears as the new Exit), remove an empty Zone, and try to remove a Zone with images (message) (03.6 to 03.9).
10. DevTools Network panel, cache disabled, full reload and a walkthrough: every request goes to `https://seimu1207.github.io`; adding an image makes no request (01.2, 04.9, S-APP2-3).
11. On the Demo_Board (7 Zones, no Zone added or removed) with 50 images (add 40 images until the limit message), orbit and drag for 10 seconds with the DevTools Rendering panel option "Frame rendering stats" on: the frame rate stays at 60 fps or more (15.4, R-VIEW-16). With the DevTools Performance panel recording, move one image: the task that follows the edit (Mood_Curve, Shift_Check, Mood_Effects) takes at most 100 ms (15.3). With cache disabled, the Demo_Board appears within 5 seconds of opening the page (13.8). Record the values, the machine, and the browser version in `docs/decision-log.md`. If the median frame time is above 16.7 ms, ask the human which step of "Frame budget fallback" to take, and measure again after each step taken.
12. Reload: the Demo_Board is shown again (01.7). The back link returns to the Top_Page (01.6).

### Traceability

| Requirement | Component | Verified by |
|---|---|---|
| R-APP2-01 Page and start | `main.ts`, `index.html`, `board-data.ts` | board-data examples, controller examples, gate 1, 10, 12 |
| R-APP2-02 Board data | Scenario_File, `commands.ts`, controller | P-APP2-9, examples, Schema_Sensor |
| R-APP2-03 Route Zones | `layout.ts`, `commands.ts`, controller | P-APP2-8, P-APP2-9, examples, gate 9 |
| R-APP2-04 Loading images | `browser/images.ts`, `commands.ts`, `image-store.ts`, controller | P-APP2-10, examples, gate 7, 10 |
| R-APP2-05 Placement and editing | controller, `commands.ts` | P-APP2-5, P-APP2-10, examples, gate 8 |
| R-APP2-06 Mood analysis | `mood.ts`, `pixels.ts` | P-APP2-1 to 3, examples, reviewer |
| R-APP2-07 Mood curve | `shift-check.ts`, `curve-layout.ts`, `ui.ts` | P-APP2-4, 5, 7, examples |
| R-APP2-08 Board settings | `board-settings.ts`, controller | P-APP2-12, examples, gate 6 |
| R-APP2-09 Shift check and fog | `shift-check.ts`, `mood-rules.json`, `walk.ts`, controller | P-APP2-4, 6, 7, 11, examples, gate 1, 2 |
| R-APP2-10 Intentional shifts | `shift-check.ts`, controller, `ui.ts` | P-APP2-7, examples, gate 5 |
| R-APP2-11 Viewpoints | `layout.ts`, controller | P-APP2-8, examples, gate 4 |
| R-APP2-12 Walkthrough | `walk.ts`, `layout.ts`, `controls.ts`, controller | P-APP2-8, P-APP2-11, examples, gate 2, 3 |
| R-APP2-13 Demo_Board | Scenario_File, `sample-images.ts`, `browser/samples.ts` | board-data examples, gate 1, 2, 11 |
| R-APP2-14 Boundary and sensors | all model files, lint scope | P-APP2-4, lint, type-check, reviewer |
| R-APP2-15 Errors, limits, speed | controller, `image-store.ts`, `ui.ts` | examples, gate 11 |
| R-APP2-16 Analysis size | `pixels.ts`, `browser/images.ts`, `sample-images.ts` | P-APP2-1, board-data examples, reviewer |

## Safety

Follows `safety.md` (intent.md ch. 9). The `reviewer` agent checks every row before plan approval and before the verification gate.

| Rule | Design measure |
|---|---|
| S-APP2-1 no AI | Brightness and Color_Temperature come only from `analyzeMood` (integer sums and one division). No AI_Adapter call, no model, no remote service, no random number in `apps/moodwalk/`. |
| S-APP2-2 no AI image generation | No function makes an image except `renderSamples`, which draws the developer's fixed pixel recipes (gradients and soft spots); no AI-generated image is bundled. |
| S-APP2-3 images stay on the device | Pixels are read only from `File` objects chosen or dropped by the person, through `createImageBitmap` and a canvas. No `fetch`, no URL is loaded for pixels, and no image data leaves the page. Display copies are `blob:` URLs of the page. |
| S-APP2-4 no personal data, no login | No login, account, or name field. No storage API is used. The file name appears only in a message and is not stored in the Scenario. No EXIF or other metadata is read; `createImageBitmap` decodes pixels only. |
| S-APP2-5 fictional material | The Sample_Images are abstract color fields from code; every Demo_Board text is invented by the developer and names no real person, place, or brand. |
| S-APP2-6 static site | Static files only; no request to another origin (gate 10 and the check:build foreign-URL scan). Source links appear only in this design document, not in shipped code. |
| S-APP2-7 claims and sources | The UI makes no competitor or expected-value claim. The formulas of this design name their sources ("Formulas"). The demo mood flow is called an example. |
| S-APP2-8 OWASP | Moodwalk maps nothing to OWASP. |

## Decided at design approval

Human approval, 2026-11-25, with the recommended options:

- **D-O1 Sample images are recipes generated in the page (M13).** The Sample_Images are pixel recipes bundled in the App's JavaScript, served from the Public_URL origin, and turned into same-origin `blob:` URLs at start; no image file is committed. This meets R-APP2-13.6. The committed-PNG alternative (a Node script with `node:zlib` and an inflate-based test reader) was rejected.
- **D-O2 Lint scope `app-moodwalk-model`** (repo-foundation sensor change in `scripts/sensors/boundary-rules.ts`, see "Lint scope for the board model"). It adds the six named Moodwalk bans with their own messages (`ghostMansionBan`, `moodwalkDemoBan`, `moodwalkTestFileBan`, `moodwalkModelViewBan`, `moodwalkHelpersDotDotBan`, `moodwalkModelDotDotBan`), changes the `app-moodwalk` scope to use the first three, and adds the `app-moodwalk-model` scope. The Ghost Mansion scopes, bans, and messages stay unchanged.
- **D-O3 English labels** as listed in "UI texts", including the pointer text `{zone}: warmth {signed value}` (for example `Rest corner: warmth +0.22`) and the chart title `Color temperature (cool – warm)`. They replace the provisional names of requirements.md ("決定が必要な日本語の項目").
- **Visitor_Preset just before the Entrance.** R-APP2-11.3 now reads "at eye height just before the Entrance". The Visitor_Preset stands at `z₀ − 7`, on the walking line 5 units before the Entrance footprint, so that the Entrance images are in view. The `#view` CSS keeps the 3D view at aspect 16:9 (at least 1.26). Known constraint: more than 8 images in the Entrance can cut an Entrance image at the edge of that view (see "View_Settings").
- **Edit_Mode `view` while images are added.** R-APP2-05.1 now includes "and no Image_File is being added"; the controller sets `setEditMode("view")` while `busy` (see "Controller").
- Also accepted with the design: color temperature is a unitless warmth index in [−1, 1], not Kelvin (M2), with a chart range of −0.5 to +0.5 (M19); Analysis_Size 64 (M3); default thresholds 0.15, 0.05, 3 (M7); Eye_Height 1.5 and 4 seconds per Zone step (M10); the fog stays visible during the Walkthrough because the Linked_Timeline carries the Mood_Effects in step 0 (M11), with no core change.

## Open questions

None for this spec.

Note outside this spec: the `app-ghost-mansion-model` lint scope has the same gap that `moodwalkModelDotDotBan` closes (a `..` after `core/model/`, for example `core/model/../view/scene/x.ts`). This spec does not change it; fixing it would be a separate human decision.

### Core changes

None. Every call uses the existing public interfaces listed in "The core/app interface". The two points where the core behaviour shaped the design (a linked walk draws only Timeline effects; a finished linked walk keeps its Timeline) are handled in the App (M11, M12).

## Amendment 2026-11-27 (free space)

**Status: Approved 2026-11-27 (human).** The requirement rewording of this design is applied in `requirements.md`, and the Step 3 tripwire (night of 2026-12-01; final cut 2026-12-02 noon) is approved. Line numbers cited here (for example `controls.ts:36`) must be re-searched when work starts.

This section designs the amendment of the same date in `requirements.md` (R-APP2-17 to R-APP2-24, P-APP2-13 to P-APP2-17, S-APP2-9 to S-APP2-11, Decisions D3 to D10, Q-F1 to Q-F17). It adds to the approved design and rewrites none of it. Branch: `feature/moodwalk-free-space`. All items are **Should**; the Demo_Board and the Must behaviour do not change (R-APP2-17.4). It was written after reading `apps/moodwalk/controller.ts`, `ui.ts`, `main.ts`, `model/layout.ts`, `commands.ts`, `controls.ts`, `walk.ts`, `names.ts`, `fallback.ts`, `bundled.ts`, `theme/theme.json`, `model/arbitraries.ts` (exports), the core files named in the two core amendments, and `scripts/sensors/boundary-rules.ts`. It depends on the two core design amendments of the same date, feature by feature (R-APP2-24.3).

### Superseded or extended parts of the approved design

| Approved design part | Change |
|---|---|
| "Changes outside apps/moodwalk/": "Nothing under `core/` changes" | Still true of this spec's own files. The core changes are in the amendments of `core-graph` and `core-view`. |
| "Core changes: None" (end of this file) | Replaced for the Should items by the two core amendments (R-APP2 "Core changes needed" C3, C4). C1 and C2 stay not taken. |
| "File layout" table | Gains the rows in "File-level changes". |
| "Route_Layout" (`layout.ts`) | `routeFootprints` stays the Default_Layout and reads only `id` and `order`. `footprintAt` is split so that its test is also a public `insideFootprint`. New `appFootprints`. `buildViewSettings` gains an options argument. `freeSlot` and `slotPosition` are unchanged; their callers pass the Effective_Footprints. |
| "Linked_Timeline" (`walk.ts`), `canWalk`, and **R-APP2-12.9** | `canWalk` = "every Zone has a footprint and `buildZoneWaypoints` succeeds" (a superset of the approved test). R-APP2-12.9 names two disable conditions (fewer than 2 Route_Zones; a Route_Zone with no footprint). The second one is reworded to "no Effective_Footprint, or the Waypoint build fails (`same-place`)". The matching text is R-APP2-21.2; the approved rewording (applied in `requirements.md`) makes R-APP2-12.9 say so too. |
| "Remove zone" (`removeZoneCheck`, R-APP2-03.7, 03.8, 18.7) | `removeZoneCheck` gains a last check: the Scenario that the removal would produce must pass `checkFreeSpace` (FM15). From Step 3 on (when `features.zoneEditing` is on); before Step 3 the approved behaviour stays. The rewording of R-APP2-03.8 and R-APP2-18.7 is approved and applied in `requirements.md`. |
| `controller.ts` import rule (header comment, "It imports only types from core/view/start-view.tsx") | Reworded: it imports types from `core/view/start-view.tsx` and values only from `core/view/helpers/*` (pure TypeScript). See "Sensors". |
| "Edit_Commands" (`commands.ts`) | `addZoneCommand` gets optional placement; `removeZoneCheck` gets the reason `has-solids`; `classifyMove` gets the outcome `outside-solid`. The caller of `checkImageFile` counts Image_Nodes only. |
| "Controller", table "Core_View call order" | Rows added in "Controller changes". The row "Gesture `history` report" is extended; the rest stays. |
| "Controls" (`controls.ts`) | New `ControlId`s and inputs. `hasSelection` keeps its name and now means "an Image_Node is selected". |
| "UI (`ui.ts`, `main.ts`)" | One new section "Space" and the field "Elevation". |
| "Data Models", Theme JSON | Two new Node_Type entries with `shape: "solid"`. The Demo_Board JSON is unchanged. |
| Decision M8 (layout) | Unchanged for the Default_Layout. "Every Zone has `elevation 0`" holds for new Zones created by `newZone`; the person may change it (R-APP2-19). |
| Decision M10 (Walk_Duration) | Unchanged (Q-F9). |
| "Testing Strategy" and its traceability table | Rows added in "Test design". |

### Design decisions of this amendment

| ID | Item left to design | Decision | Reason |
|---|---|---|---|
| FM1 | Node_Type names | `NODE_TYPE_BOX = "solid-box"`, `NODE_TYPE_WALL = "solid-wall"` (in `model/names.ts`). | Short, never equal to `image`, and the Theme keys them (R-APP2-17.3). |
| FM2 | Default size and label | Box: `scale` (1.2, 1.2, 1.2), label `{ en: "Box", ja: "箱" }`. Wall: `scale` (4, 1.2, 0.2), label `{ en: "Wall", ja: "壁" }`. With `SOLID_BASE_SIZE = 1` the box is a 1.2 cube and the wall is 4 × 1.2 × 0.2 (as high as a Zone Wall, 1.2). Rotation `(0, 0, 0)`. | The wall is as high as a Zone Wall (`wallHeight` 1.2), the box is about the size of an image panel. |
| FM3 | Solid id | `solid-<k>`, the smallest `k ≥ 1` not used by any Node or Zone id (the rule of `newImageId`). | Same rule, same determinism (R-APP2-14.4). |
| FM4 | Solid position | The first free slot of a fixed list of offsets from the Zone center (below), at `y = elevation + height / 2` (`height` 1.2 for both kinds), stacked in layers of 1.2 when the list is used up. A slot is free when it lies inside the Effective_Footprint (exact, inclusive) and equals no other Node position of that Zone. | R-APP2-20.1. The offsets differ from the image slots, so a new box seldom sits on an image. |
| FM5 | Plan_Overlap tolerance (Q-F2) | `PLAN_EPSILON = 1e-9`. Two `rect`s overlap when the intersection of their open intervals is longer than `PLAN_EPSILON` on both `x` and `z`. A pair that touches along an edge or at a corner (intersection length 0) does not overlap. Gestures snap to the Snap_Step, so real values are exact binary fractions. | Fixed by R-APP2 Glossary "Plan_Overlap". |
| FM6 | Containment rule | `insideFootprint(fp, x, z)` is `Math.abs(x − fp.x) <= fp.width / 2 && Math.abs(z − fp.z) <= fp.depth / 2` for a `rect` (the test `footprintAt` has today, no tolerance), so a point on the boundary is inside. The Zone check (b) uses this for the center of every Image_Node and Solid_Node against the Effective_Footprint of its `zone`. **Decision: the containment comparison uses no `PLAN_EPSILON`.** It is exact, as the approved `footprintAt` is. | "Inclusive of the boundary, as R-APP2-05.3 judges it" (R-APP2-18.2). Gestures snap to exact binary fractions (FM5), so a boundary case is exact; a node that sits on an unsnapped boundary and ends one rounding step outside is refused, which is the safe direction (the person's step is cancelled, nothing is lost). `PLAN_EPSILON` is only for Plan_Overlap, where it stops two touching rectangles from being reported as overlapping. |
| FM7 | Which footprints | `appFootprints(s) = effectiveFootprints(s, { zoneFootprints: routeFootprints(s.zones) })` (from Step 3; before that, `routeFootprints(s.zones)`). Every App function that needs footprints calls it with the Scenario it is judging. | One function, the same list the Core_View draws, because after every restart the Core_View's settings hold `routeFootprints` of the same Zones. |
| FM8 | Feature switches (R-APP2-24.3) | `model/features.ts`: `Features = { solids: boolean; elevationField: boolean; zoneEditing: boolean }`, `FEATURES` constant, `effectiveFeatures(f, fallback)`. The constant is changed by the change that merges the App part of each step. Resize needs no flag: the Core_View draws the corner handles whenever `zoneEditing` is on and the core part exists. | One switch per decidable feature; a missing core part leaves its flag `false` and nothing else changes. |
| FM9 | Straight-line fallback (R-APP2-24.4) | `Fallback` gets the optional field `straightLine?: boolean` (default `false`). `effectiveFeatures` returns `zoneEditing: false` and `elevationField: false` when it is `true`. Solids stay. | Optional, so the approved tests that build a `Fallback` literal still compile. |
| FM10 | Rejection step | `restoreHistory(previous: History): History = { ...previous, future: [] }`. The controller calls `view.setHistory(restoreHistory(previous))`. | R-APP2-18.3. |
| FM11 | Typed elevation | Accepted text: after `trim`, matches `^[+-]?(\d+\.?\d*\|\.\d+)([eE][+-]?\d+)?$` and `Number(text)` is finite. `Number("")`, `"NaN"`, `"Infinity"`, `"0x10"`, `"1,5"` are refused. | `Number(text)` alone accepts hex and `Infinity`; R-APP2-19.2 and S-APP2-10. |
| FM12 | New Zone placement (R-APP2-18.8) | `placeNewZone(s, footprints): Zone`: candidate `k = 0, 1, …` has the rectangle `{ x: 0, z: LAYOUT.pitch × (n + k), width: LAYOUT.width, depth: LAYOUT.depth }` with `n = s.zones.length`; the first candidate with no Plan_Overlap against any footprint is used; the loop ends at the latest at the first candidate whose `z − depth / 2` is above every footprint edge, so it always ends. The Zone gets `area` when `k > 0` or when the Board is a Free_Layout. | The Default_Layout slot of rank `n` is `z = pitch × n`. |
| FM13 | Zone gesture classification | `zoneChange(before, after): "area" \| "elevation" \| null`: the same Zone ids and orders, and at least one Zone whose `area` differs (any change, deep compare) gives `"area"`, else at least one whose `elevation` differs gives `"elevation"`, else `null`. | The controller needs to know which Gesture ended (R-APP2-18.2, 19.1). |
| FM14 | Where the rule check runs | After every Core_View `history` report with `pending === null` and `zoneChange === "area"`, and after a Solid_Node drag that ends outside (`outside-solid`). Not after `undo`, `redo`, the App's own `execute`, or the elevation. | R-APP2-18.2, 18.7, 20.4. A rejected step never stays in the History, so undo and redo cannot reach one. A Zone removal is checked before it is executed, by FM15, so it never enters the History either. |
| FM15 | Removing a Zone (the old Q-G1, now Q-M1) | `removeZoneCheck(s, zoneId, options?: { freeSpace: boolean })` keeps its approved checks in their order (`unknown`, `has-images`, `has-solids`, `too-few-zones`) and, when `options.freeSpace` is `true`, adds a last one: build `after = { ...s, zones: s.zones.filter((z) => z.id !== zoneId) }` (a Zone that passed the earlier checks holds no Node, and the Scenario holds no Edge, so nothing else changes) and run `checkFreeSpace(after, appFootprints(after))`. On `{ ok: false, failure }` the result is `{ ok: false, reason: "free-space", failure }`; the controller shows `messageOf(failure)` (the same overlap or outside message as for a Zone_Gesture), executes nothing, and leaves the Board as it was. The controller passes `freeSpace: features.zoneEditing`. **The removed Zone can be a middle Zone**, not only the Exit: an empty Zone is any Zone that holds no image and no solid, for example after the person moved all its images away, or when only the later Zones were filled. | `routeFootprints` places a Zone without `area` by its rank. Removing a middle Zone changes the rank of every later Zone without `area`, so its floor moves by one pitch along `z` while its images and boxes stay, and the moved floor can overlap a Zone that has an `area`. Without this check R-APP2-18.2 and 18.7 would fail after a removal. The result is the same shape as the check of R-APP2-03.8: if the result violates the free-space conditions, keep the Board and show a message. In practice a middle removal is accepted when every later Zone has an `area` (a Zone gets one at its first move) or the shifted floors still hold their content; otherwise the message tells the person which Zone is in the way, and moving that Zone first fixes it. The check does not need a Batch_Command that rewrites `area` of later Zones (rejected alternative: it would change R-APP2-03.7 "one `removeZone` command" and write `area` into Zones the person never moved, against Q-F13). |
| FM16 | Step 3 tripwire (time risk) | **If Step 3 is not complete by the night of 2026-12-01, drop Steps 3 and 4:** `FEATURES.zoneEditing` stays `false`, the Step 3 core merges are not made, and Steps 1 and 2 ship. **The Step 3 file list is the risk:** in `apps/moodwalk/`: `model/layout.ts` (`appFootprints`, `buildViewSettings` option), `model/free-space.ts` (all but `parseElevation`), `model/commands.ts` (`addZoneCommand`, `removeZoneCheck` free-space check), `model/controls.ts` (rows that read the Zone state), `controller.ts` (`onSelect` zone branch, Gesture branch, `removeZone`, `addZone`), `main.ts` (`zoneEditing`), `text.ts` (`msgZoneOverlap`, `msgZoneOutside`); in `apps/ghost-mansion/`: `model/controls.ts:36` (one type line, `core-view` FV15); in `core/` and `scripts/`: the Step 3 lists of `core-graph` (FG8) and `core-view` (FV14). Steps 1 and 2 touch none of these. | It is stricter than the cut line of D10 (2026-12-02 noon) because Step 3 is the one step that changes shared code, and a decision on 12-01 night leaves two days to deploy and verify. A dropped step is not merged, so no dead App code stays (see the build order). |

### Data shapes and constants

**`model/names.ts` (additions):**

```ts
export const NODE_TYPE_BOX = "solid-box" as const;
export const NODE_TYPE_WALL = "solid-wall" as const;
```

**Solid_Node (an ordinary Node of the Scenario; no Edge, no `back`, no `image`):**

```json
{ "id": "solid-1", "type": "solid-box", "zone": "zone-1",
  "position": { "x": 0, "y": 0.6, "z": 0 }, "rotation": { "x": 0, "y": 0, "z": 0 },
  "scale": { "x": 1.2, "y": 1.2, "z": 1.2 },
  "front": { "text": { "en": "Box", "ja": "箱" } }, "metadata": {}, "attributes": {} }
```

**Zone with `area` (written only after a Zone move or resize, or by `placeNewZone`):** `{ "id": "zone-3", …, "elevation": 0.5, "area": { "x": 12, "z": 4, "width": 6, "depth": 4 } }`.

**Theme (`theme/theme.json`), two new entries in `nodes`; the `image` entry gets no `shape`:**

```json
"solid-box":  { "fill": "#3a362d", "border": "#c9b27a", "shape": "solid" },
"solid-wall": { "fill": "#2b2823", "border": "#8c8778", "shape": "solid" }
```

**View_Settings:** `buildViewSettings(zones, active, options?: { zoneEditing?: boolean })` returns the approved value, plus `zoneEditing: true` only when `options.zoneEditing === true` (the key is absent otherwise, so with every flag off the value is deeply equal to the approved one).

### File-level changes

| File | Change and signatures |
|---|---|
| `model/names.ts` | `NODE_TYPE_BOX`, `NODE_TYPE_WALL` (above). |
| `model/features.ts` (new) | `type Features`, `FEATURES: Features`, `effectiveFeatures(f: Features, fallback: Fallback): Features`. |
| `model/fallback.ts` | `type Fallback = { brightnessOnly: boolean; straightLine?: boolean }`. |
| `model/solids.ts` (new, pure) | `MAX_SOLIDS = 50`; `type SolidKind`; `SOLID_DEFAULTS: Record<SolidKind, { scale: Vec3; height: number; label: LocalizedText }>`; `isSolidType(type: string): type is SolidKind`; `countSolids(s: Scenario): number`; `countImages(s: Scenario): number`; `newSolidId(s: Scenario): string`; `solidSlot(s: Scenario, zoneId: string, kind: SolidKind, footprints: readonly ZoneFootprint[]): Vec3 \| null`; `type AddSolid = { ok: true; command: EditCommand } \| { ok: false; reason: "limit" \| "unknown-zone" }`; `addSolidCommand(s, kind, zoneId, footprints): AddSolid`; `removeSolidCommand(s: Scenario, nodeId: string): EditCommand \| null` (null unless the Node is a Solid_Node). `SOLID_OFFSETS` (dx, dz), in order: (0,0), (1.6,0), (−1.6,0), (0,1), (0,−1), (3.2,0), (−3.2,0), (1.6,1), (−1.6,1), (1.6,−1), (−1.6,−1), (3.2,1), (−3.2,1), (3.2,−1), (−3.2,−1); then the same list one layer higher, up to 100 layers. |
| `model/free-space.ts` (new, pure; imports `core/model/*` types and `core/view/helpers/zone-rect.ts` types only) | `PLAN_EPSILON`; `type Rect`; `planOverlap(a: Rect, b: Rect): boolean`; `isFreeLayout(s: Scenario): boolean`; `type FreeSpaceFailure = { reason: "overlap"; zone: string; other: string } \| { reason: "outside"; node: string; zone: string }`; `checkFreeSpace(s: Scenario, footprints: readonly ZoneFootprint[]): { ok: true } \| { ok: false; failure: FreeSpaceFailure }`; `zoneChange(before: Scenario, after: Scenario): "area" \| "elevation" \| null`; `restoreHistory(previous: History): History`; `judgeZoneStep(previous: History, next: History, footprints: readonly ZoneFootprint[]): { history: History; failure: FreeSpaceFailure \| null }`; `placeNewZone(s: Scenario, footprints: readonly ZoneFootprint[]): Zone`; `parseElevation(text: string): { ok: true; value: number } \| { ok: false }`. |
| `model/layout.ts` | `insideFootprint(fp: ZoneFootprint, x: number, z: number): boolean` (extracted; `footprintAt` calls it); `appFootprints(s: Scenario): ZoneFootprint[]`; `buildViewSettings(zones, active, options?)`. |
| `model/walk.ts` | `walkCheck(s: Scenario, footprints: readonly ZoneFootprint[]): "ok" \| "few-zones" \| "no-footprint" \| "same-place"`; `canWalk(s, footprints): boolean` = `walkCheck(...) === "ok"`. `walkCheck`: fewer than 2 Zones → `few-zones`; a Zone with no footprint → `no-footprint`; `buildZoneWaypoints(s, footprints, EYE_HEIGHT)` not `ok` → `same-place`; else `ok`. It imports `buildZoneWaypoints` from `core/view/helpers/camera-path.ts` (already allowed). |
| `model/commands.ts` | `addZoneCommand(s: Scenario, footprints?: readonly ZoneFootprint[]): EditCommand` (without `footprints`: the approved zone, no `area`; with them: `placeNewZone`). `removeZoneCheck(s, zoneId, options?: { freeSpace: boolean })` reason `"has-solids"` when the Zone holds no Image_Node but holds a Solid_Node (reason `"has-images"` if it holds an image), and a last reason `"free-space"` with the `failure` of `checkFreeSpace` (FM15). `commands.ts` imports `appFootprints` from `layout.ts` and `checkFreeSpace` from `free-space.ts`; neither imports `commands.ts` (the reviewer checks that no import cycle appears). `MoveOutcome` gains `{ kind: "outside-solid" }`: returned instead of `outside` when the moved Node is a Solid_Node. |
| `model/controls.ts` | `ControlId` gains `addBox`, `addWall`, `removeSolid`, `elevation`; `CONTROL_IDS` too. `ControlsInput` gains `solidSelected: boolean`, `solidCount: number`, `hasTarget: boolean`, `features: Features`, `walkReason: "ok" \| "few-zones" \| "no-footprint" \| "same-place"`. Rules in "Controls". |
| `model/board-data.ts` | `crossReferenceErrors`: Nodes of type `solid-box` or `solid-wall` are skipped by the image checks (the Demo_Board holds none; an example test asserts that). |
| `controller.ts` | See "Controller changes". |
| `ui.ts`, `text.ts`, `main.ts`, `theme/theme.json` | See "UI changes". |

### Controller changes (`controller.ts`)

Constructor: `constructor(data, history, store, view, images, ui, flags: Fallback = FALLBACK, features: Features = effectiveFeatures(FEATURES, flags))`. New private state: `selectedKind: "image" | "solid" | "zone" | null`. `selection` stays the id of the selected Node (image or solid). `targetZone` stays as it is.

`BoardViewState` gains: `selectedKind`, `targetElevation: number | null` (the `elevation` of the `targetZone` Zone), `solidCount: number`, `features: Features`, and `fieldNotice: SettingField | "elevation" | null`.

| Event | Calls and state |
|---|---|
| `onSelect(sel)` | `null` → `selection = null`, `selectedKind = null`, `targetZone` unchanged. `{ kind: "zone", id }` → if the Zone exists, `targetZone = id`, `selectedKind = "zone"`, `selection = null`. `{ kind: "node", id }` → look the Node up in `history.present`: type `image` → `selectedKind = "image"`; `isSolidType` → `"solid"`; any other type → both `null`; `targetZone` unchanged. `{ kind: "edge" }` → both `null`. Then `render`. (R-APP2-18.11, 20.7) |
| `act("addBox" \| "addWall")` | `addSolidCommand(present, kind, targetZone, appFootprints(present))`; `ok` → `runPending("execute", () => view.execute(command))`; `limit` → `msgSolidLimit`; `unknown-zone` → `msgActionFailed`. |
| `act("removeSolid")` | `removeSolidCommand(present, selection)` → `runPending("execute", …)`. |
| `act("removeImage")` | As approved, but enabled only for `selectedKind === "image"`. |
| `setElevation(text)` (new public method) | Guarded; needs `controls().elevation`. `parseElevation(text)`: failure → `fieldNotice = "elevation"`, no call. Success → `fieldNotice = null`; `cmd = zoneElevationCommand(present, targetZone, value)`; `cmd === null` (no change) → `render` only; else `runPending("execute", () => view.execute(cmd))`. |
| `act("addZone")` | `view.execute(addZoneCommand(present, features.zoneEditing ? appFootprints(present) : undefined))`. |
| `act("removeZone")` | `removeZoneCheck(present, id, { freeSpace: features.zoneEditing })`; reason `has-solids` → `msgZoneHasSolids`; reason `free-space` → `setNotice(messageOf(failure))` and no command (FM15); the other reasons as approved. |
| `act("start")` | `canWalk(present, appFootprints(present))`; the rest as approved (`linkedTimeline`, `setEditMode("view")`, `startWalk("route", walkDuration(n), timeline)`). |
| `addOneFile` | `checkImageFile(…, countImages(present))` (not `nodes.length`); `addImageCommand(…, appFootprints(present), flags)`. |
| Gesture `history` report (`pending === null`) | `kind = zoneChange(previous.present, next.present)`. `"area"` → `judged = judgeZoneStep(previous, next, appFootprints(next.present))`. If `judged.failure !== null`: `view.setHistory(judged.history)`; `this.history = judged.history`; `store.prune(judged.history)`; `recompute()`; `setNotice(message of the failure)`; `render()`; return. If it is `null`: continue as below. `"elevation"` → continue, no check. `null` → the approved `classifyMove(previous.present, next.present, appFootprints(next.present))`: `zone` as approved; `outside` as approved (image: R-APP2-05.4 unchanged); `outside-solid` → `restored = restoreHistory(previous)`, the same five calls as the failure branch above, message `msgSolidOutside`. |
| After an accepted history (all paths) | As approved: `prune`, drop marks, `targetZone` fallback, `recompute`, restart only if `zonesKey` changed (an `area` or `elevation` change does **not** change `zonesKey`, so no restart: R-APP2-18.5). |

`messageOf(failure)`: `overlap` → `msgZoneOverlap(labelOf(zone), labelOf(other))`; `outside` → `msgZoneOutside` (a Solid_Node or an image would lie outside its zone). The zone labels are the `en` values of the Zone `label`s of the Scenario that was rejected.

`controlsInput()` adds `solidSelected: selectedKind === "solid"`, `hasSelection: selectedKind === "image"`, `solidCount: countSolids(present)`, `hasTarget: present.zones.some((z) => z.id === targetZone)`, `features`, and `walkReason: walkCheck(present, appFootprints(present))`. `render()` adds the four new fields of `BoardViewState`.

`scheduleRestart` passes `buildViewSettings(zones, activePreset, { zoneEditing: features.zoneEditing })`. `main.ts` does the same for the first start and for the no-WebGL path.

### Controls (`model/controls.ts`)

```ts
const editable = !walking(state) && !state.busy;                         // R-APP2-23.1, as approved
addBox / addWall: editable && state.features.solids && state.hasTarget && state.solidCount < MAX_SOLIDS
removeSolid:      editable && state.features.solids && state.solidSelected
removeImage:      editable && state.hasSelection                          // hasSelection = an Image_Node is selected
elevation:        editable && state.features.elevationField && state.hasTarget
```

`statusFor`: while walking: `HINT_EDITING_LOCKED` (also covers the Zone_Gestures: they are disabled in the Core_View by `setEditMode("view")`, which the controller sets at the start of a walk and while images are added). When the walk is not possible: `few-zones` → `HINT_NEEDS_TWO_ZONES`; `no-footprint` → `HINT_NEEDS_FOOTPRINTS`; `same-place` → new `HINT_SAME_PLACE` (`{ en: "Two zones share the same place and height, so the walkthrough cannot start.", ja: "2つのゾーンが同じ場所と高さにあるため、ウォークスルーを始められません。" }`).

The Zone_Gestures themselves are enabled and disabled by the Core_View's Edit_Mode: the controller already sets `setEditMode("view")` during a walk and during Image_Adding (approved), and the Core_View starts no Zone_Gesture in `view` mode (R-VIEW-27.9). So no new controller call is needed to meet R-APP2-23.1 for the Gestures.

### Camera_Path and walk through bent and stepped routes (R-APP2-21)

- The Camera_Path stays `{ id: "route", fromZones: { height: EYE_HEIGHT } }`. The Core_View builds one Waypoint per Zone from `effectiveFootprints` (Step 3) or from the `routeFootprints` in the View_Settings (Steps 1 and 2) at `elevation + 1.5`.
- `canWalk` calls `buildZoneWaypoints` with `appFootprints(present)` and `EYE_HEIGHT`, the same function the Core_View calls in `startWalk`, so the "Start walkthrough" button is enabled exactly when the start will not fail (R-APP2-21.2, P-APP2-15). If the Core_View still reports a failure, `onEditErrors("walk")` shows it as approved (R-APP2-12.10).
- The link conditions hold because `canWalk` requires a footprint for every Zone (so the Waypoints are one per Zone) and `linkedTimeline` is `timelineFromZones` (one step per Zone in ascending `order`), which `checkLinkedTimeline` matches by index.
- `walkDuration(n)` is unchanged (M10, Q-F9). A bent or long route is walked in the same time; the person sees it as speed.
- The Visitor_Preset and Overview_Preset keep the Default_Layout poses (Q-F9, Q-F17). After a Zone moves far away, the Overview_Preset may not frame it; the person can orbit. The Overview_Preset shows every Solid_Node (its filter has no Node_Type list).
- While a Walkthrough is `playing` or `paused`, the Core_View is in `view` mode, so no Gesture starts and the Free_Space_Controls are disabled (R-APP2-21.5).
- Bounded cases: two Zones with the same center and `elevation` (only possible when the person gives two Zones the same `area` center, which Plan_Overlap forbids, or equal default slots, which the Route_Layout never produces) give `same-place` and a disabled button, never a crash.

### Sequences

**Move or resize a Zone (Steps 3 and 4), accepted.**
1. The person drags the floor or a corner handle (Core_View, see the `core-view` design). On release the Core_View executes one command and calls `onEdit({ kind: "history", history: H1 })`.
2. `BoardController.onEdit` → `applyHistory(H1)`; `pending === null`, so it is a Gesture. `zoneChange(previous.present, H1.present)` is `"area"`.
3. `judgeZoneStep(previous, H1, appFootprints(H1.present))` → `checkFreeSpace` is `ok` → `{ history: H1, failure: null }`.
4. Normal path: `prune`, marks and `targetZone` kept, `recompute()` (Mood_Curve, flags, `setEffects`), no restart because `zonesKey` is equal, `render()`. The Mood_Report is deeply equal to the one before (R-APP2-22.1).

**The same, rejected.**
1. As above up to step 2.
2. `checkFreeSpace` finds an overlap (first pair in ascending `order`) or a Node whose center is outside its Zone (first in `nodes` order).
3. `judged.history = { ...previous, future: [] }`. The controller calls `view.setHistory(judged.history)` (re-entrant inside `onEdit` inside the Core_View's `execute`, as the approved "outside the footprint" path does), then sets `this.history`, `store.prune`, `recompute()` (the Board is the old one, so the same report), `setNotice(…)`, `render()`.
4. The Core_View finishes its `execute`: it dispatches `modelChanged` from the restored snapshot, clears the Zone preview, and draws the old rectangle. The Zone Selection stays. Undo steps: the rejected step is gone from `past`; `future` is empty, so it cannot be redone (R-APP2-18.3).

**Height handle.** Same as the accepted move with `zoneChange === "elevation"`: no check, no message.

**Elevation field.** The person types and presses Enter or leaves the field (`change` event). `UiActions.setElevation(text)` → `controller.setElevation(text)` → `parseElevation` → `zoneElevationCommand(present, targetZone, value)` → `execute` with `pending = "execute"`. The Core_View's report is read as the App's own: no gesture classification, no check, `recompute()`. The same command that the handle builds, so the same one undo step.

**Add a box.** `act("addBox")` → `addSolidCommand` → `execute(addNode)` → the report is the App's own → `prune`, `recompute()` (Mood_Report unchanged), `render()`. Undo returns a `present` deeply equal to the one before (P-APP2-13).

**Drag a Solid_Node outside every zone.** The Core_View reports a `history` with one moved Node; `classifyMove` returns `outside-solid`; the controller restores `restoreHistory(previous)` and shows `msgSolidOutside` (R-APP2-20.4). A drag into another zone gives `zone` and the approved follow-up `updateNode` (two undo steps, as for an image, Q2).

**Zone selection and `targetZone`.** `onSelect({ kind: "zone", id })` sets `targetZone` and `selectedKind`; the Zone list in the Route_Controls shows it as pressed (`aria-pressed`, as the approved target button does). Clearing the Selection leaves `targetZone`.

### UI changes (`ui.ts`, `text.ts`, `main.ts`)

- `createUi(root, actions, features)`. `UiActions` gains `setElevation(text: string): void`. `main.ts` passes `controller.setElevation` and `effectiveFeatures(FEATURES, FALLBACK)`.
- New section "Space" (`secSpace`) after "Zones", built only for enabled features: a row with `Add box`, `Add wall`, `Remove` (id `removeSolid`), shown when `features.solids`; and a labelled text field "Elevation" (`<label for>` and `id mw-elevation`, `inputMode = "decimal"`, `aria-describedby` for its help and message spans, like the setting fields), shown when `features.elevationField`. The field commits on `change`. It shows `String(state.targetElevation)` unless the field has focus or `fieldNotice === "elevation"` (as the settings fields do). Its message span has `role="alert"`.
- `Remove image` stays in "Images". `Remove` for a solid is in "Space". Their enabled state comes from `state.controls`, like every other button.
- All DOM text is set with `textContent` (S-APP2-3 habit); no `innerHTML`.

New `text.ts` exports (each `{ en, ja }`; the `ja` text is written with the English text in the build task and checked by the reviewer): `secSpace` ("Space"), `addBox` ("Add box"), `addWall` ("Add wall"), `removeSolid` ("Remove"), `elevationLabel` ("Elevation"), `helpElevation` ("Height of the selected zone floor. Images and boxes keep their height above it."), `msgElevationInvalid` ("Enter a number, for example 0 or 1.5."), `msgSolidLimit` ("A board can hold at most 50 boxes and walls."), `msgSolidOutside` ("A box or wall must stay inside a zone, so the move was cancelled."), `msgZoneHasSolids` ("This zone still holds boxes or walls. Move or remove them first."), `msgZoneOverlap(a: string, b: string)` (`The zone "{a}" would overlap the zone "{b}", so the change was cancelled.`), `msgZoneOutside` ("An image or a box would lie outside its zone, so the change was cancelled."), and `HINT_SAME_PLACE` in `controls.ts`. Every text is fictional or developer-made (S-APP2-11).

### Build order (D9): each step ships alone and the Demo_Board stays the first screen

Every step ends with the Unit gate (type-check, lint, `check:sections`, tests and PBT, build, `check:build`, deploy, reviewer, human check on the Public_URL). Each step flips its flag in `FEATURES` in the same change that merges the App part; before the flip the build shows no difference.

| Step | App changes (needs the core parts named) | Flag | Public URL while the step is live |
|---|---|---|---|
| 0 (first change of the branch, before any code) | Capture the golden file `model/demo-view-settings.golden.json` from the **unchanged** `buildViewSettings(DEMO zones, "overview")` and `routeFootprints` output, and commit it with the example test that compares against it (R-APP2-17.4). | none | unchanged |
| 1. Solid nodes (core: R-VIEW-25.2, R-VIEW-30) | `names.ts`, `solids.ts`, `commands.ts` (`removeZoneCheck`, `classifyMove`), `controls.ts`, `controller.ts` (`onSelect`, `act`, counts), `ui.ts` and `text.ts` ("Space": box, wall, remove), `theme.json`, `layout.ts` (`appFootprints` = `routeFootprints`), `board-data.ts` check. Tests: P-APP2-13 (data half), P-APP2-17 (solid half). | `solids: true` | The Demo_Board and the walkthrough are as before; the person can add boxes and walls. |
| 2. Elevation field and stepped walkthrough (core: R-VIEW-29.7 with `zone-elevation.ts` and `height-snap.ts`; R-VIEW-31 needs no code) | `free-space.ts` (`parseElevation` only at this step), `walk.ts` (`walkCheck`, `canWalk`), `controls.ts` (`elevation`, `same-place`), `controller.ts` (`setElevation`, `walkReason`), `ui.ts` ("Elevation" field). Tests: P-APP2-14 (elevation half), P-APP2-15 (boards with `elevation` only), P-APP2-17 (elevation half). | `elevationField: true` | A Zone with a different elevation gives a stepped walkthrough. The Demo_Board is unchanged (all `elevation` 0). |
| 3. Zone selection, move, height handle (core: `core-graph` R-GRAPH-13, 14 first; then R-VIEW-24, 25.1, 26, 27, 29.1) | `layout.ts` (`appFootprints` = `effectiveFootprints`, `buildViewSettings` option), `free-space.ts` (`planOverlap`, `checkFreeSpace`, `zoneChange`, `restoreHistory`, `judgeZoneStep`, `placeNewZone`, `isFreeLayout`), `commands.ts` (`addZoneCommand` placement, `removeZoneCheck` free-space check, FM15), `controller.ts` (`onSelect` zone, Gesture branch, `removeZone`, messages), `main.ts` (`zoneEditing`), and `apps/ghost-mansion/model/controls.ts:36` (one type-only line, `core-view` FV15). Tests: P-APP2-13 (area half), P-APP2-14 (move half), P-APP2-15 (areas), P-APP2-16 (with the removal), P-APP2-17 (area half). This list is the time risk of FM16. | `zoneEditing: true` | The person can select, move, and raise a Zone. **Manual gate item for Step 3:** the 60-second demo route still works with `zoneEditing` on (open the URL, the Demo_Board shows, one action starts the walkthrough, it runs to the end), and the one visible change is checked on purpose: in edit mode a click on a Zone floor now selects that Zone and shows its outline and handles, where it used to be an empty click; a drag from the floor of an unselected Zone still orbits; removing an empty middle Zone either works or shows the free-space message and leaves the Board unchanged; Ghost Mansion plays as before. |
| 4. Resize (core: R-VIEW-28) | None in the App: the rule check already runs for every `area` change. Test: P-APP2-14 (resize half). | none | The corner handles appear. |

Tripwire (FM16): if Step 3 is not complete by the night of 2026-12-01, Steps 3 and 4 are dropped (the `zoneEditing` flag stays `false`) and Steps 1 and 2 ship. The files of the Step 3 row, with the Ghost Mansion type line and the Step 3 lists of the two core designs, are the risk.

Cut line (D10): what is not finished and verified by 2026-12-02 noon is dropped from the end: first Step 4, then Step 3; Steps 1 and 2 are dropped last. A dropped step is removed by leaving its flag `false` and leaving out its core merge; the dead App code is deleted in the same change so that the reviewer sees no unused path. The standalone droppable items of D10 stay as listed there. If R-APP2-18.8 (`placeNewZone`) is dropped, `addZoneCommand` is called without `footprints` and `addZone` is disabled when `isFreeLayout(present)` (the control gets `hasTarget`-like input `freeLayout`); this is the only extra control rule that dropping an item needs.

### Frame budget and limits (R-APP2-23.4, R-APP2-23.5)

- `checkMood` and `checkFreeSpace` run once per new History, never per pointer move (the Core_View passes no History for a move). `checkFreeSpace` is O(Z²) pairs plus O(N) nodes; with at most a few dozen Zones and 100 Nodes it is far below 1 ms. `recompute` is what the approved design already measures; 50 solids add no attribute, so `checkMood` reads the same series.
- Limits: 50 Image_Nodes (`checkImageFile(…, countImages(present))`) and 50 Solid_Nodes (`addSolidCommand`); the two counts are independent (R-APP2-20.3). A Board with 50 and 50 has 100 Nodes. The human measures the 100 ms recompute and the 16.7 ms frame at the gate; neither is a task.
- The controller calls `ui.render` once per handler, as approved.

### Test design

Generators added to `apps/moodwalk/model/arbitraries.ts` (test support only):
- `solidNodeArb(zoneIds)`: a Solid_Node of either kind with random `position`, `rotation`, `scale`, and a `zone` from the list, `attributes: {}`, `metadata: {}`, `front: { text }`.
- `freeBoardArb`: `boardArb.chain` → for a random subset of Zones, an `area` placed on a cell of a far grid (`x = 20 + 12 × (i % 4)`, `z = 8 × ⌊i / 4⌋`) with `width` in [1, 10] and `depth` in [1, 6] as multiples of 0.25 (so the rectangles are exact binary values and never overlap each other or the Default_Layout, which lies at `x` in [−4, 4]); some Zones with a random finite `elevation` (a bounded double); 0 to 50 Solid_Nodes with a `zone` and a `position` inside that Zone's Effective_Footprint. Image_Nodes keep the positions of `boardArb` for Zones without `area` and are re-placed on the Zone center for Zones with one, so the rule (b) holds.
- `badFreeBoardArb`: a `freeBoardArb` Board with one defect: one Zone's `area` moved onto another Effective_Footprint (overlap), or one Node moved outside its Zone.
- `gestureResultArb(board)`: a Zone and a result: a new center, a new rectangle, or a new `elevation`, each from multiples of 0.25 or a free double.

| Property | File | Method |
|---|---|---|
| P-APP2-13 | `model/solids.test.ts`, `model/board-data.test.ts` | Save, then load a `freeBoardArb` Board with the core Scenario functions and compare with `jsonEqual`. Check every Solid_Node's rules (zone exists, `attributes` and `metadata` equal `{}`, `text`, no `image`, no Edge). `countImages` ignores solids; `checkImageFile(…, 50)` refuses with `limit` and `addSolidCommand` with 50 solids returns `limit`, while a Board with 50 and 50 is valid. `addSolidCommand` then `undo` on a `History` gives a `present` `jsonEqual` to the one before. The Demo_Board has no `area` and no solid (example). |
| P-APP2-14 | `model/free-space-judgement.test.ts` | For `freeBoardArb` and `gestureResultArb`: build the command with the core helpers (`zoneMoveCommand`, `zoneResizeCommand`, `zoneElevationCommand`) from `appFootprints`; accept it with `executeCommand`; compare the result with a reference; one `undo` returns a `present` `jsonEqual` to the Board; the `checkMood` report (`curve`, `flags`, `effects`) before and after is deeply equal. |
| P-APP2-15 | `model/walk.test.ts` | Boards whose Effective_Footprints have no Plan_Overlap (generator `freeBoardArb`, which guarantees it): `buildZoneWaypoints(s, appFootprints(s), EYE_HEIGHT)` is `ok`, with one Waypoint per Zone in ascending `order` at the expected positions; `checkLinkedTimeline` returns `[]` for `linkedTimeline(s, effects)`; for a Board without any `area` the Waypoints equal those of `routeFootprints`. |
| P-APP2-16 | `model/free-space.test.ts` | `planOverlap` against a reference that intersects the open intervals exactly (values on the 0.25 grid, plus fixed examples: touching along an edge, touching at a corner, an overlap of `1e-12` is not an overlap, an overlap of `1e-6` is); symmetry; `judgeZoneStep` on `badFreeBoardArb` gives a History with `present` deeply equal to `previous.present` and `future` equal to `[]`, and on a good step returns `next` itself; `placeNewZone` result has no Plan_Overlap with any footprint, is the same for a permuted `zones` list, and is the Default_Layout slot when free. `removeZoneCheck(s, id, { freeSpace: true })` on a `freeBoardArb` Board with one empty Zone chosen at random (first, middle, or last, with and without `area` on the later Zones): the result is `ok` exactly when a reference that removes the Zone and runs `checkFreeSpace` is `ok`; every accepted removal gives a Scenario that passes `checkFreeSpace`; a refused one gives `reason: "free-space"` and the Board is unchanged. With `{ freeSpace: false }` the result equals the approved `removeZoneCheck`. |
| P-APP2-17 | `model/free-space-judgement.test.ts` | `freeBoardArb` plus random Board_Settings and marks: change `area`, `elevation`, add or remove or re-zone a Solid_Node: the report is deeply equal and the marks stay valid. This also checks the assumption that `sumAttribute` counts only Nodes that own the attribute. |

Example tests: `controller.test.ts` with a recording `ViewPort` stub: the rejected move gives `setHistory` with `future: []` and one message; an accepted move gives no `setHistory`, no restart, one `setEffects`; `onSelect` zone sets `targetZone`, node and clear leave it; `setElevation` valid, `"abc"`, `""`, `"1e999"`, `"0x10"`; the Solid_Limit message; the removal of a Zone with a solid; the removal of an empty middle Zone whose later Zones have no `area` and hold images (refused with the overlap or outside message, Board unchanged, no command executed) and whose later Zones all have an `area` (accepted); the disabled controls while walking and while adding images; an `outside-solid` drag. `layout.test.ts`: the Demo_Board golden comparison (R-APP2-17.4); `insideFootprint` equals the old `footprintAt` on rect footprints. `walk.test.ts`: the `same-place` hint. `features.test.ts` and `fallback.test.ts`: each flag of `effectiveFeatures` on its own, and `straightLine`. `ui.test`-free: the DOM is covered by the human gate. `bundled-data.test.ts` (`scripts/sensors/`): the Demo_Board part (below).

Real-data checks are under `scripts/sensors/bundled-data.test.ts` (shared with the other two designs): for the Moodwalk Demo_Board it loads `BUNDLED`, asserts that no Zone has `area` and no Node is a Solid_Node, that `appFootprints(scenario)` deeply equals `routeFootprints(scenario.zones)`, and that `buildViewSettings(zones, "overview")` (no options) deeply equals the golden JSON. The check in `apps/moodwalk/model/layout.test.ts` repeats the golden comparison inside the App (R-VIEW-32.1 asks for it in both places).

### Sensors

| Item | Change |
|---|---|
| `scripts/sensors/boundary-rules.ts` | **No change.** The Moodwalk model scope allows `core/view/helpers/*` and `core/model/*`; the new model files import only `effective-footprints.ts`, `zone-rect.ts`, `zone-move.ts`, `zone-resize.ts`, `zone-elevation.ts`, `camera-path.ts`, `settings-schema.ts` from helpers and no `core/view/scene` file. The reviewer checks that no new file under `apps/moodwalk/model/` imports three.js, React, or a `*.test.ts`. |
| `apps/moodwalk/controller.ts` (import rule text) | **Rule text replaced.** The header comment of `controller.ts` says "It imports only types from core/view/start-view.tsx, so the controller runs under Vitest in Node." After this amendment the controller also imports a value, `zoneElevationCommand` from `core/view/helpers/zone-elevation.ts` (for `setElevation`). New text: "It imports types from `core/view/start-view.tsx` (type imports only) and values only from `core/view/helpers/*`, which are plain TypeScript without three.js, React, or DOM, so the controller still runs under Vitest in Node." The sensor needs **no change**: the scope `app-moodwalk` (`controller.ts`, `main.ts`, `ui.ts`) bans only `ghost-mansion`, `core/view/demo`, and test files; the stricter helpers-only rule (`moodwalkModelViewBan`) applies to `apps/moodwalk/model/**` only. The reviewer checks by hand that every value import of `controller.ts` from `core/view/` lies under `helpers/`, and that the import of `start-view.tsx` stays `import type`. |
| `apps/ghost-mansion/model/controls.ts:36` | One type-only line (`core-view` FV15), part of Step 3. The scopes `app-ghost-mansion` and `app-ghost-mansion-model` ban imports only; the line adds none. No sensor change. |
| `scripts/sensors/schema.ts` and `check:schema` | No change. The Demo_Board still passes; a Board with `area` would too. |
| `scripts/sensors/bundled-data.test.ts`, `footprint-readers.test.ts` | New, described in the `core-graph` and `core-view` designs. |
| `required-sections`, `check:build`, `repo-rules.test.ts` | No change. No URL string or asset is added. Core files carry no Moodwalk word: the names `solid-box` and `solid-wall` and every free-space text live only under `apps/moodwalk/`. |

### Error Handling

No model function throws: `parseElevation`, `checkFreeSpace`, `judgeZoneStep`, `placeNewZone`, `addSolidCommand`, and `walkCheck` return values and wrap their body in `try` where they call core code. Every controller entry already runs inside `guard`, which puts back `history`, `settings`, and `marks` on an exception and shows `That action failed.` (R-APP2-23.3). A rejected Gesture is a normal path, not an error.

### PBT properties

P-APP2-13 to P-APP2-17 are the properties of `requirements.md` (Amendment 2026-11-27), written as tests in the table "Test design". Each runs 100 cases or more with fast-check, with a name that starts with the property ID and the tag comment `// Feature: app-moodwalk, Property <n>: …`. Rendering, the one-step undo in the browser, and the speed of R-APP2-23.4 are checked by the human on the Public_URL.

### Safety

S-APP2-1 to S-APP2-8 apply unchanged. S-APP2-9: the new code makes no network request and reads no pixel; a Solid_Node holds no `image`, so the Image_Store and `browser/images.ts` never see it. S-APP2-10: the elevation text passes `parseElevation` (finite numbers only, no hex, no code evaluation) and every number of a Board passes the Scenario schema (S-GRAPH-7). S-APP2-11: all new texts and the Theme colors are made by the developer and name no real person, place, or brand. No new package, no browser storage, no AI.

### Deviations from the requirements and new findings (approved 2026-11-27; wording applied in `requirements.md`)

1. **`canWalk` is a superset** of the approved test (R-APP2-12.9): every Zone has a footprint **and** `buildZoneWaypoints` succeeds. The approved wording "a footprint for every Zone" stays true.
2. **`Fallback.straightLine` is optional** (FM9); R-APP2-24.4 does not say how the switch is kept.
3. **Node_Type names** `solid-box` and `solid-wall` (FM1) and the default sizes (FM2) are design choices that the requirements left to this file.
4. **Plan_Overlap tolerance** `1e-9` and the exact inclusive containment rule are design choices that the requirements left to this file (FM5, FM6).
5. **`appFootprints` before Step 3** returns the Route_Layout footprints, so Steps 1 and 2 share the final call sites.
6. **A pre-existing gap that the free layout makes visible, now closed (FM15, open question Q-M1).** Removing a middle empty Zone can shift later area-less Zones. `removeZoneCheck` now also runs `checkFreeSpace` on the result. The rewording of R-APP2-03.8 and R-APP2-18.7 (and the removal clause of P-APP2-16, which applies when `zoneEditing` is true) is approved and applied in `requirements.md`.
7. **R-APP2-12.9 (approved; applied).** The disable conditions of "Start walkthrough" become "fewer than 2 Route_Zones, no Effective_Footprint for a Route_Zone, or a failing Waypoint build" (deviation 1 and the "Superseded" table).
8. **R-APP2-17.4 and R-APP2-13 (approved; applied).** The Demo_Board is "drawn, judged, and walked exactly as before". From Step 3 on, with `zoneEditing` true, a click on a Zone floor in edit mode selects the Zone (R-VIEW-26.1), where it used to be an empty click. Drawing, judgement, and the walkthrough are unchanged. The Step 3 manual gate checks the 60-second route with this on.
9. **Ghost Mansion type line (approved; applied to the "no Ghost Mansion behaviour changes" constraint).** One type-only line in `apps/ghost-mansion/model/controls.ts:36` changes in Step 3 (`core-view` FV15); behaviour and data are unchanged. It is in the Step 3 file list and the traceability below.
10. **Containment and `PLAN_EPSILON` (FM6).** Containment is exact; `PLAN_EPSILON` is used for Plan_Overlap only.
11. **Controller imports (Sensors).** `controller.ts` imports one value from `core/view/helpers/zone-elevation.ts`; the header comment of the file is updated. The sensor needs no change.
12. **FM16: tripwire date.** The tripwire (night of 2026-12-01) is earlier than the cut line of D10 (2026-12-02 noon). D9 and D10 are process notes; the tripwire is approved (2026-11-27) and `requirements.md` carries the same date in D9, D10, and Q-F16.

### Traceability (amendment)

"Human gate" means the manual check on the Public_URL (the list at the end of the requirements and the Step rows of the build order).

| Requirement | Design component | Verified by |
|---|---|---|
| R-APP2-17.1 | `routeFootprints` reads only `id` and `order`; `isFreeLayout`; no Edge is ever created | P-APP2-13 (no Edge); P-APP2-17 |
| R-APP2-17.2 | `solids.ts` (`addSolidCommand`, FM1 to FM4); `board-data.ts` check | P-APP2-13 |
| R-APP2-17.3 | `buildViewSettings(…, options)`; `theme/theme.json` (`shape` on two types only) | `layout.test.ts` and `bundled-data.test.ts` examples (value with and without `zoneEditing`; the `image` entry has no `shape`) |
| R-APP2-17.4 | Golden file `model/demo-view-settings.golden.json` (Step 0); no `area`, no solid in the Demo_Board | `layout.test.ts` and `scripts/sensors/bundled-data.test.ts`; P-APP2-13 (Demo_Board part); human gate |
| R-APP2-17.5 | Core save and load; Board_Settings and marks outside the Scenario | P-APP2-13 |
| R-APP2-17.6 | No storage code; `main.ts` starts from `BUNDLED` | Reviewer (no storage API); human gate (reload shows the Demo_Board) |
| R-APP2-18.1 | Core Gestures; `controller.ts` Gesture branch; `onSelect` | P-APP2-14; human gate (move, resize, one-step undo) |
| R-APP2-18.2 | `free-space.ts` `checkFreeSpace`, `planOverlap`, `insideFootprint` (FM5, FM6) | P-APP2-16 |
| R-APP2-18.3 | `judgeZoneStep`, `restoreHistory` (FM10); the controller's failure branch | P-APP2-16; `controller.test.ts` (recording stub: `setHistory` with `future: []`, one message) |
| R-APP2-18.4 | Controller `recompute` after an accepted History | P-APP2-14 and P-APP2-17 (equal report); `controller.test.ts` |
| R-APP2-18.5 | `zonesKey` does not change on `area` or `elevation`; no `scheduleRestart` | `controller.test.ts` (an accepted move gives no restart) |
| R-APP2-18.6 | No size or distance rule in `free-space.ts` | P-APP2-16 (no size limit in the reference); reviewer |
| R-APP2-18.7 | `judgeZoneStep`, `removeZoneCheck` free-space check (FM15), `placeNewZone`: every Scenario that enters the History passes `checkFreeSpace` | P-APP2-16 (including the removal case); `controller.test.ts` (middle-Zone removal) |
| R-APP2-18.8 | `placeNewZone` (FM12); `addZoneCommand(s, footprints)` | P-APP2-16 |
| R-APP2-18.9 | `removeZoneCheck` reason `has-solids`; `msgZoneHasSolids` | `controller.test.ts` |
| R-APP2-18.10 | The Curve_Panel reads `order`, never place | `controller.test.ts` example (Zone list order follows `order` after a move); human gate |
| R-APP2-18.11 | `onSelect` (the `node` / `zone` / `null` branches) | `controller.test.ts` |
| R-APP2-19.1 | Core height handle; `zoneChange === "elevation"` branch (no check) | P-APP2-14 (elevation half); human gate |
| R-APP2-19.2 | `setElevation`, `parseElevation` (FM11); `zoneElevationCommand` | `free-space.test.ts` (`parseElevation`); `controller.test.ts` (`"abc"`, `""`, `"1e999"`, `"0x10"`, valid) |
| R-APP2-19.3 | Judgement code reads no `elevation` | P-APP2-17 |
| R-APP2-19.4 | `EYE_HEIGHT` is a constant | P-APP2-15 (Waypoint `y` equals `elevation` plus `EYE_HEIGHT`) |
| R-APP2-19.5 | `parseElevation` accepts finite numbers only; nothing else limits `elevation` | `free-space.test.ts`; P-APP2-14 |
| R-APP2-20.1 | `addSolidCommand`, `solidSlot`, `SOLID_OFFSETS` (FM2 to FM4) | `solids.test.ts`; P-APP2-13 |
| R-APP2-20.2 | `MAX_SOLIDS`; `msgSolidLimit` | P-APP2-13 (50 and 50 valid, one more refused); `controller.test.ts` |
| R-APP2-20.3 | `countImages`; no Image_Store entry; no pixel read | P-APP2-13; `controller.test.ts` |
| R-APP2-20.4 | `classifyMove` `outside-solid`; `restoreHistory`; core gizmo on `x`, `y`, `z` | `commands.test.ts`; `controller.test.ts`; human gate (gizmo) |
| R-APP2-20.5 | `removeSolidCommand` | `solids.test.ts`; `controller.test.ts` |
| R-APP2-20.6 | `addSolidCommand` and one `undo` | P-APP2-13 |
| R-APP2-20.7 | `selectedKind` from the Node_Type; `controlsFor` rows | `controller.test.ts`; `controls.test.ts` |
| R-APP2-20.8 | Overview and Visitor filters list no Node_Type; no collision code | Human gate |
| R-APP2-20.9 | The label is stored, and the core draws no label on a solid (R-VIEW-30.2) | `solids.test.ts` (label present); human gate |
| R-APP2-21.1 | Camera_Path `route` with `fromZones` unchanged | P-APP2-15 |
| R-APP2-21.2 | `walkCheck`, `canWalk` (R-APP2-12.9 reworded); `HINT_SAME_PLACE` | P-APP2-15; `walk.test.ts` (`same-place` hint) |
| R-APP2-21.3 | `walkDuration`, `linkedTimeline` unchanged | P-APP2-15 (`checkLinkedTimeline` returns `[]`) |
| R-APP2-21.4 | Core `poseAt` on the Waypoints | Human gate (a bent and a stepped route) |
| R-APP2-21.5 | `setEditMode("view")` during a walk; `controlsFor` disables the controls; core R-VIEW-31.4 | `controls.test.ts`; `controller.test.ts`; human gate |
| R-APP2-21.6 | Pure `canWalk`, `linkedTimeline` | `walk.test.ts` (deep-copy determinism); P-APP2-11 |
| R-APP2-21.7 | Demo_Board has no `area` and `elevation` 0 | `layout.test.ts` golden; `bundled-data.test.ts`; human gate |
| R-APP2-22.1 | `checkMood` reads only Zone `id`, `order`, and Image_Node `zone` and attributes | P-APP2-14; P-APP2-17 |
| R-APP2-22.2 | Solid_Nodes hold `attributes: {}` | P-APP2-17 (also checks that `sumAttribute` counts only owners of the attribute); P-APP2-13 |
| R-APP2-22.3 | Marks hold Zone ids, which a Zone_Gesture does not change | P-APP2-17 |
| R-APP2-22.4 | No AI, no place-based rule; fog follows the Effective_Footprint (core R-VIEW-31.5) | Reviewer; human gate |
| R-APP2-22.5 | Rule_Definition and Board_Settings schema untouched | Existing rule and settings tests unchanged |
| R-APP2-23.1 | `controlsFor` (`editable`, `features`, `solidCount`, `hasTarget`); Gestures via `setEditMode("view")` | `controls.test.ts`; `controller.test.ts` (walking, Image_Adding) |
| R-APP2-23.2 | `setNotice`; `text.ts` Localized_Text values | `controller.test.ts` (latest message only); reviewer (`{ en, ja }`) |
| R-APP2-23.3 | `guard` | `controller.test.ts` (a throwing stub leaves the Board and shows `That action failed.`) |
| R-APP2-23.4 | "Frame budget and limits" | Human gate (100 ms, 16.7 ms) |
| R-APP2-23.5 | One `recompute` per History in `onEdit` | `controller.test.ts` (one `setEffects` per accepted Gesture) |
| R-APP2-23.6 | No image-editing control in `ui.ts` | Reviewer; human gate |
| R-APP2-24.1 | `solids.ts`, `free-space.ts`, `layout.ts`, `walk.ts` import no three.js, React, or drei | The `app-moodwalk-model` import lint; reviewer |
| R-APP2-24.2 | Imports only exported symbols; no Moodwalk word in `core/` | Type-check; `repo-rules.test.ts` |
| R-APP2-24.3 | `model/features.ts` (FM8): one flag per decidable feature | `features.test.ts` (each flag decided on its own; a missing core part leaves only its flag `false`) |
| R-APP2-24.4 | `Fallback.straightLine`, `effectiveFeatures` (FM9) | `fallback.test.ts`; `features.test.ts` |
| R-APP2-24.5 | No new package, no network, no storage | `typecheck`, `lint`; the `package.json` diff in the reviewer check |
| S-APP2-9 | Solids hold no image; no network code | Reviewer; `npm run check:build` |
| S-APP2-10 | `parseElevation`; Scenario schema for every number | `free-space.test.ts` |
| S-APP2-11 | Texts and colors made by the developer | Reviewer |
| P-APP2-13 to P-APP2-17 | "Test design" | The tests named in that table |

### Decided (amendment)

Both questions below were decided on 2026-11-27 by the human: the recommended default is accepted. No open question remains.

- **Q-M1 (decided: recommended default accepted; renamed from Q-G1, which is the width and depth limit of `core-graph`): removing a Zone re-ranks the Default_Layout.** `routeFootprints` places a Zone without `area` by its rank, so removing an earlier, empty Zone (a **middle** Zone as well as the Entrance; only the Exit has no later Zone) moves every later Zone that has no `area` by one pitch along `z`. Its Nodes stay where they were and can end up outside their floor, and the moved floor can overlap a Zone that has an `area`. This already happens in the approved design (images are not moved), but a Free_Layout makes it break R-APP2-18.2 and R-APP2-18.7. **Recommended default (designed in FM15): the result of `removeZone` is also checked by `checkFreeSpace`, like a Zone_Gesture** (the same shape as R-APP2-03.8: if the result violates the free-space conditions, keep the Board and show a message). It runs from Step 3 on. Wording changes to R-APP2-03.8 and R-APP2-18.7 are applied in `requirements.md` (record: "Requirement rewording (Approved 2026-11-27: applied)"). Alternatives: leave it as approved (the invariant of R-APP2-18.7 can then break); or let "Remove zone" write the current Effective_Footprint as `area` into every later Zone in one Batch_Command with the `removeZone` (changes R-APP2-03.7, "one `removeZone` command", and writes `area` into Zones that were never moved, against Q-F13). Decided: default accepted.
- **Q-M2 (decided: recommended default accepted; renamed from Q-G2): the Overview_Preset framing.** After a Zone is moved far from the Default_Layout, the Overview_Preset camera (a Default_Layout pose, Q-F9) may not show it. Recommended default: accept, as Q-F9 and Q-F17 already do for the Visitor_Preset; the person orbits. No change needed.

## Amendment 2026-12-01 (zone focus)

Implements R-APP2-25 (the control that moves the camera to the `targetZone`) and P-APP2-18 (the focus pose property). Requirements approved on 2026-12-01 (decision-log). Uses `moveCamera` of core-view R-VIEW-33 (core change C5). No ViewPreset is added, so R-APP2-11.1 holds: exactly two ViewPresets.

The control is not listed in intent.md. This deviation is recorded in `docs/decision-log.md` (2026-12-01); intent.md is not edited.

### Superseded or extended parts of the approved design

- `ViewPort` (controller.ts) picks one more function: `moveCamera`.
- `Controls` (model/controls.ts) gains one control id, `focusZone`.
- `text.ts` gains four messages and one label (en and ja).
- Nothing else in the approved design changes.

### Deviations from the requirements (for approval at the design gate)

- **D-A1 (R-APP2-25.3.4, top height).** The top height uses a bounding sphere of each Node, so that it holds for any rotation:

  ```
  top(Zone) = max( e + panelY,  max over the Nodes of the Zone of ( position.y + r(Node) ) )
  r(image panel) = sqrt( (0.8 × sx)² + (0.6 × sy)² + (0.01 × sz)² )      (node-panel.tsx, scale (sx, sy, sz))
  r(solid)       = 0.5 × sqrt( sx² + sy² + sz² )                         (solid-shape.tsx, SOLID_BASE_SIZE 1)
  panelY = LAYOUT.panelY = 1.3
  ```

  Reason: the requirement's formula `e + panelY + layerStep × (L − 1)` is the height of the centre of the top image layer, not its top. It is 0.6 low for an image panel. It does not cover solids, which stack in their own steps of 1.2 (`solidSlot`, model/solids.ts, line 85). It ignores `scale.y`. It also ignores rotation: Nodes can be rotated (gizmo, R-VIEW-14), and a rotated wall or panel reaches above its axis-aligned height. The sphere is larger than the drawn box for most rotations, so the framing is conservative (it may zoom out a little more than needed). The half sizes are the drawn ones of the code; the build check below verifies them.

- **D-A2 (R-APP2-25.3.5 and 25.3.7, distance refusal).** The control refuses when the farthest of the eight corners (at heights `e` and `top`) is more than 400 units from the camera. The requirement refuses only by the 100-unit side, so this is an added refusal. Reason: a very tall Node stack, or a Node scaled by the gizmo, can push a corner farther than the 400-unit limit of R-APP2-25.3.5. The check uses the exact corner distances, not the bound of step 4, so it does not refuse a Zone whose corners are within the limit. The refusal has its own reason (`no-fit`) and message, so the person is not told the Zone is too large when the cause is height.

- **D-A4 (P-APP2-18, domain).** The property's domain is 0 to 100 Nodes, not 0 to 50 (R-APP2-04.3 and 04.5 limit images to 50; R-APP2-20.2 limits solids to 50). `position.y` is in [e, e + 30], `scale` in [0.2, 3] per axis, and the rotation is any of the three Euler angles. The gizmo scale has no upper bound in the code (`clampScale` sets only a minimum), so the domain is a choice, not a code limit. Inputs outside the domain are covered by the `no-fit` example tests.

The 15 degree cone used below is stricter than the 20 degrees of R-APP2-25.3.4. That is not a deviation.

### Pure geometry (`apps/moodwalk/model/focus.ts`, new)

Inputs: `footprint` (a rectangle `ZoneFootprint`, centre `(cx, cz)`, `width`, `depth`), `elevation` `e`, `top` (D-A1), and `aspect` (the View_Aspect). Output: `{ ok: true, pose, fits }`, or a refusal with reason `too-large` or `no-fit` (or `no-footprint`).

Constants (named in the file): `FOCUS_PITCH` = 45 degrees; `FOCUS_CONE` = 15 degrees; `FAR_LIMIT` = 400 units; `MAX_SIDE` = 100 units; `NEAR_MARGIN` = 2 units; `MIN_ASPECT` = 0.8.

Steps:

1. `hx = width / 2`, `hz = depth / 2`, `H = top − e`.
2. If `2 × max(hx, hz) > 100`, refuse with `too-large`.
3. `S = sqrt(hx² + hz² + H²)`. Every corner of the footprint, at height `e` and at height `top`, lies within distance `S` of the target `T = (cx, e, cz)`.
4. `D = max(S / sin 15°, S + 2)`.
5. Pose: `target = T`, `position = (cx, e + D sin 45°, cz − D cos 45°)`.
6. Compute the eight corner distances `|corner − position|`. If the largest is more than 400, refuse with `no-fit` (D-A2).
7. `fits = aspect ≥ 0.8`.

Why each criterion of R-APP2-25.3 holds:

- Cone (25.3.4): a corner lies in the sphere of radius `S` about `T`, and `|position − T| = D`. The half-angle at `position` of the cone that contains that sphere is `asin(S / D)`. Because `D ≥ S / sin 15°`, `S / D ≤ sin 15°`, so each corner is within 15 degrees of the view direction, inside the required 20.
- Vertical field: 15 degrees is inside the 25 degree half-angle of the 50 degree vertical field.
- Horizontal field: the half-angle is `atan(a × tan 25°)`, at least 15 degrees for `a ≥ 0.575`. The requirement asks for `a ≥ 0.8`.
- Above the floor (25.3.3): `D sin 45° > 0`, so `position.y > e`.
- Outside the footprint, in front (25.3.3): when `D = S / sin 15°`, `D cos 45° = S × cos 45° / sin 15° = 2.732 S`. Because `S ≥ hz`, `D cos 45° ≥ 2.732 hz > hz`. When `D = S + 2` (this branch applies only for `S < 0.698`), `D cos 45° ≥ 0.707 × 2 = 1.414 > hz`, because `hz ≤ S < 0.698`. In both cases `position.z < cz − hz`.
- Distance (25.3.5): every corner is at least `D − S ≥ 2` from `position`, and step 6 bounds the largest distance by 400.
- Components finite, `position ≠ target` (25.3.1): `D > 0`, so `position.y > target.y`.

Refusals: `too-large` (25.3.7, step 2), `no-fit` (D-A2, step 6), and `no-footprint` (a Zone without a rectangle footprint; the Moodwalk routes never create one).

Worst case in the domain of D-A4: the largest sphere radius of a Node is `r = 3.0` (an image panel at scale 3, `sqrt((0.8·3)² + (0.6·3)² + (0.01·3)²)`; a solid gives 2.6), and `position.y ≤ e + 30`, so `H ≤ 33.0`. With `hx = hz = 50`: `S = sqrt(50² + 50² + 33²) ≈ 78.0`, `D ≈ 301.5`, and the largest corner distance is at most `D + S ≈ 379.6`, below 400. So every input of the domain gives `ok`.

### Top height helper (`focus.ts`)

`zoneTop(nodes, elevation)` takes the Nodes whose `zone` is the target Zone, each with `position`, `scale`, and its type. It returns D-A1's `top`. With no Nodes it returns `elevation + panelY`. A solid is recognised with `isSolidType` (model/solids.ts).

### Controller (`controller.ts`)

- `ViewPort` picks `moveCamera` too.
- New method, outside `act`:

```ts
focusTarget(aspect: number): void {
  this.guard(() => {
    if (!this.controls().focusZone) return;
    const present = this.history.present;
    const zone = present.zones.find((z) => z.id === this.targetZone);
    const footprint = appFootprints(present).find((f) => f.id === this.targetZone);
    if (zone === undefined || footprint === undefined) { this.setNotice(text.msgFocusFailed); this.render(); return; }
    const nodes = present.nodes.filter((n) => n.zone === this.targetZone);
    const focus = zoneFocus(footprint, zone.elevation, zoneTop(nodes, zone.elevation), aspect);
    if (!focus.ok) {
      this.setNotice(
        focus.reason === "too-large" ? text.msgFocusTooLarge(zone.label.en)
          : focus.reason === "no-fit" ? text.msgFocusNoFit
          : text.msgFocusFailed,
      );
      this.render();
      return;
    }
    if (this.walk === "finished") this.walk = "idle";   // the core also sets idle (R-VIEW-33.4)
    this.view.moveCamera(focus.pose);
    if (!focus.fits) this.setNotice(text.msgFocusNarrow);
    this.render();
  });
}
```

- No `runPending`, no `execute`, no History change (R-APP2-25.4).
- The walkthrough marker is a controller field (`marker`). `focusTarget` does not touch it, and `onWalk` does not clear it, so the Exit marker of R-APP2-12.6 stays. The walk state text may change to idle.
- `main.ts` supplies the aspect: `focusTarget: () => controller.focusTarget(host.clientWidth / Math.max(1, host.clientHeight))`, where `host` is the View_Host element given to `startCoreView`. `ui.ts` calls `actions.focusTarget()` with no argument.

### Controls (`model/controls.ts`)

- `focusZone` is enabled when the walk is not `playing` or `paused`, the Board is not `busy`, and the target Zone exists (`hasTarget`) (R-APP2-25.5).
- Add `focusZone` to the `ControlId` union and to `CONTROL_IDS`, and set it in `controlsFor`. The truth table of `controls.test.ts` gains the rows of `walk` × `busy` × `hasTarget`.

### UI and text

- `ui.ts`: one button, placed next to the target Zone chooser (R-APP2-25.1). It is disabled when `controls.focusZone` is false. Text through `textContent`.
- `text.ts`, label `focusTarget`: `{ en: "Focus on target zone", ja: "対象ゾーンへ寄る" }`.
- `text.ts`, messages (each with `en` and `ja`):
  - `msgFocusTooLarge(label: string)` (the English label of the Zone): en "The zone {label} is too large to focus on. The camera did not move." ja "ゾーン「{label}」は大きすぎるため、視点を動かしませんでした。"
  - `msgFocusNoFit`: en "This zone is too tall to frame in one view. The camera did not move." ja "このゾーンは高さがあるため、一つの視点に収まりません。視点は動かしませんでした。"
  - `msgFocusFailed`: en "This zone cannot be focused." ja "このゾーンには寄れません。"
  - `msgFocusNarrow`: en "The view is narrow, so the sides of the zone may be cut off." ja "画面の幅が狭いため、ゾーンの左右が切れることがあります。"
- The Japanese text is a draft. The human checks it at the verification gate.

### Sequences

1. The person presses the button. `ui.ts` calls `actions.focusTarget()`.
2. `main.ts` reads the host aspect and calls `controller.focusTarget(aspect)`.
3. `zoneFocus` computes the pose. The controller calls `view.moveCamera(pose)` (core-view C5).
4. The camera tweens for 0.6 s. No History step, no Edit_Command, no Mood_Report change.

### Build inventory

- New files: `model/focus.ts` and `focus.test.ts`. Entries in `text.ts`. No new file in `core/`.
- Changed: `controller.ts` (ViewPort, `focusTarget`), `controller.test.ts`, `model/controls.ts` and its test, `ui.ts`, `main.ts`, `text.ts` and `text.test.ts`.
- Core side (core-view amendment): `helpers/camera-move.ts` and its test, `view-state.ts` and its test, `view-store.ts` and its test, `start-view.tsx`.
- Build check: read `node-panel.tsx` and `solid-shape.tsx` and confirm the half sizes used in `r(Node)` (the image panel's local box `0.8 × 0.6 × 0.01` per unit of `scale`, and the solid's `SOLID_BASE_SIZE` 1 per unit of `scale`). If they differ, D-A1 is changed before the code ships.

### Test design

- `focus.test.ts`, example tests: an 8 × 4 Zone at elevation 0 with no Nodes; a 2 × 2 Zone at elevation 1.5 with Nodes up to height 4.5 and one Node rotated 90 degrees about `z`; a Zone of width 100.5 (refused `too-large`; a width of exactly 100 is allowed); a Zone with a Node scaled so that a corner is past 400 units (refused `no-fit`).
- P-APP2-18 (`focus.test.ts`, fast-check): FOR ALL rectangular footprints with `width` and `depth` in (0, 200) whose larger side is at most 100, centres within ±100 in `x` and `z`, `elevation` within ±10, 0 to 100 Nodes (images or solids) with `position.y` in [e, e + 30], `scale` in [0.2, 3] per axis, Euler rotations in [0, 2π), and `aspect` in [0.8, 3]: `zoneFocus` returns `ok` with `fits` true, and the pose satisfies criteria 1 to 5 of R-APP2-25.3 with `top = zoneTop(nodes, e)`. The test computes the corners, the cone angles, and the corner distances from the pose. The same input gives the same pose (run twice).
- `controller.test.ts`, example tests: `focusTarget` calls `moveCamera` with the computed pose; a too-large Zone calls nothing and shows the too-large message; a `no-fit` Zone shows the no-fit message; `walk === "playing"` calls nothing; `finished` sets the controller walk to `idle` and moves; the History, the Undo stack, and `marker` are unchanged; an aspect of 0.5 moves and shows the narrow message.
- `controls.test.ts`: `focusZone` truth table.
- `text.test.ts`: the four messages and the label have non-empty `en` and `ja`.

### Sensors

- Boundary: `focus.ts` imports `layout.ts`, `solids.ts` (`isSolidType`), and the `ZoneFootprint` and `Node` types only; no DOM, no `Date`, no randomness. The `controller.ts` import rule still holds (no new value import from `core/view/` outside `helpers/`).
- Schema: no Scenario change.
- Name rule (R-FND-10.15): no app word under `core/`.

### Safety

- No AI, no network request, no storage (S-APP2-9, extended by the requirements amendment). The control only moves the camera.

### PBT properties (amendment)

- **P-APP2-18 (focus pose):** as described above (domain D-A4). It runs on plain data in Vitest.
- The example tests cover R-APP2-25.2, 25.4, 25.5, and 25.6. The purity check of 25.6 is the import list of `focus.ts`, checked by the reviewer.

### Traceability (amendment)

| Requirement | Design element | Test |
|---|---|---|
| R-APP2-25.1 | `ui.ts` button, `text.ts` label | `text.test.ts`, manual item (placement) |
| R-APP2-25.2 | `controller.focusTarget`, `zoneFocus` | `controller.test.ts` |
| R-APP2-25.3.1–25.3.5 | `zoneFocus` steps 1–6, `zoneTop` | P-APP2-18, example tests |
| R-APP2-25.3.6 | `fits`, narrow message | `focus.test.ts`, `controller.test.ts` |
| R-APP2-25.3.7 | `too-large` refusal (step 2) | example test (100.5) |
| D-A2 | `no-fit` refusal (step 6) | example test (scaled Node) |
| R-APP2-25.4 | no `runPending`, no History change | `controller.test.ts` |
| R-APP2-25.5 | `focusZone` control rule | `controls.test.ts` |
| R-APP2-25.6 | `focus.ts` import list | reviewer |
| R-APP2-25.7 | no network, no storage | reviewer, manual item |
| R-VIEW-33.1 | `moveCamera` in the handle (core side) | `tsc` |

### Manual verification items (verification gate, desktop Chrome or Edge)

- The button is next to the target Zone chooser and is disabled during a walkthrough.
- The camera reaches the target Zone in about 0.6 s, and the Zone and its images are in view, at the front and at the back of the route.
- The Demo_Board Zone at the back of the route can be focused, and an image in it can be selected and moved.
- A narrow window shows the narrow-host message, and the camera still moves.
- A Zone larger than 100 units shows the too-large message naming the Zone; the camera does not move.
- Undo and redo are unchanged after the focus (the focus is not a step).
