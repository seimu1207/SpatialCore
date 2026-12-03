# Requirements Document

## Introduction

`app-ghost-mansion` is the spec of Unit 2, the first App: **Ghost Mansion** (スマホ屋敷のおばけ退治), in `apps/ghost-mansion/` (intent.md ch. 4, ch. 7, ch. 9, 10.2, 10.6). The shared core (Unit 1: `core-graph`, `core-rules`, `core-view`) is complete and its verification gate is recorded in `docs/decision-log.md` (2026-11-16, amended 2026-11-19).

This spec covers **only the Ghost Mansion Must items of intent.md ch. 7**: Stage 2 "A Day of the Robot" only; the risky Preset_Mansion as a refactoring puzzle (one loop in 60–90 seconds); the Sample_Mansion intro; the key types (plain / bell / none); the Hidden-Command → Key-Thief Chained_Attack; the Plausible_Ghost (fog); the Weak_Spot_Scanner and the Intrusion_Replay; the three Response_Operations on the 3D graph; and the 2-axis score with stars.

Rules for this spec:
- The App uses **only the public interfaces of `core/`** as built and specified in `core-graph`, `core-rules`, and `core-view`. The App gives the core only scenario JSON, rule definitions, a theme, and view settings (intent.md 3.2). Where a wish would need a change to `core/`, it is not a requirement here; it is listed under "Open questions" with the core change it would need.
- Every game judgement (attack success, the extent of damage, the 2-axis score, the stars, Plausible_Ghost fog, the Response_Operation check) is decided deterministically by rules: by the Rule_Engine of `core-rules` with the Game_Rules supplied by the App, or, where the Rule_Engine offers no matching function, by a deterministic App_Rule_Function over Rule_Engine results (decided at Q1; `core/` is not changed). No AI is used, and the Robot runs on rules, never on a real LLM (intent.md ch. 0 rule 5, 4.4, ch. 9).
- Formulas and contents are **decided in design.md**: the `check` format of Preconditions, the 2-axis score formula, the Star_Table, the response Order_Rules, the contents of the Preset_Mansion (rooms, keys, Robot_Jobs, Helper_Node places), the Hidden_Text wording, and the timing values. This document states only what those values must satisfy.
- All Ghost Mansion words stay in `apps/ghost-mansion/`. `core/` gets no file, no name, and no change from this spec (structure.md, R-GRAPH-10, R-VIEW-01.6).

Today is 2026-11-23, the date of the first fallback in intent.md ch. 7. The human decided on 2026-11-23 **not to apply** the fallback, because the schedule can be recovered later (recorded in `docs/decision-log.md`). The Plausible_Ghost stays Must. The fallback variants stay in this document as optional features that are off by default (R-APP1-23), so that a later decision needs no rewrite.

Difficulty: the Must scope has **one difficulty level only** (the Must_Level). The Must_Level combines the beginner room count of intent.md 4.8 (3–4 rooms) with two ghosts (the Chained_Attack and the Plausible_Ghost) and three Response_Operations.

Out of scope (intent.md ch. 7 Should and Could, and other items not in the Ghost Mansion Must):
- Should: the Eavesdrop Ghost and the Mimic Ghost (and therefore front/back voice nodes), the field guide (and the technical terms and OWASP mapping it would show), the JA/EN switch UI, and splitting the Must_Level into separate beginner and intermediate levels (decided at Q3).
- Could: building from a blank board after clearing, AI explanations by "Dr. Ghost" (a real AIAdapter), versus mode, Stage 1 "First Smartphone", make-your-own-ghost mode, and the advanced level.
- Saving or exporting a mansion, any storage in the browser.
- Core Should items (glow and other effects than fog, front/back flip display, new-app-template).

## Glossary

Terms reused from `core-graph` (`.kiro/specs/core-graph/requirements.md`) keep their meaning there: **App**, **App_Specific_Name**, **Repository**, **Scenario**, **Scenario_File**, **Scenario_Schema**, **Scenario_Loader**, **Schema_Sensor**, **Lint_Sensor**, **Node**, **Node_Type**, **Edge**, **Edge_Type**, **Zone**, **Face**, **Numeric_Attributes**, **Identifier**, **Localized_Text**, **Validation_Error**, **Field_Path**, **Edit_Command**, **Batch_Command**, **Command_Applier**, **History**. Terms reused from `core-rules` keep their meaning there: **Rule_Engine**, **Rule_Definition**, **Rule_Definition_Loader**, **Rule_Failure**, **Propagation_Policy**, **Passing_Edge_Type**, **Stopping_Edge_Type**, **Condition**, **Check_Set**, **Check_Item**, **Check_Result**, **Node_Rule**, **Node_Rule_Result**, **Propagation_Result**, **Step_Number**, **Stopped_Edge**, **Max_Steps**, **Sum_Result**, **Effect_Kind**, **Effect_Rule**, **Effect_Request**, **Timeline**, **Timeline_Step**, **Timeline_Cursor**, **AI_Adapter**, **No_AI_Adapter**. Terms reused from `core-view` keep their meaning there: **Core_View**, **View_Settings**, **View_Settings_Loader**, **ViewPreset**, **Visibility_Filter**, **Visible_Set**, **Active_Preset**, **Zone_Footprint**, **Wall**, **Detail_Distance**, **Detail_Layer**, **Theme**, **Theme_Loader**, **Edit_Mode**, **Selection**, **Connect_Mode**, **Edit_Callback**, **Select_Callback**, **Timeline_Callback**, **Image_Resolver**, **Reference_Machine**. Terms reused from `repo-foundation`: **Public_URL**, **Top_Page**.

- **Must_Level**: the one difficulty level of this spec: 3–4 Room_Nodes, the Chained_Attack and the Plausible_Ghost, and three Response_Operations.
- **Mansion_App**: the Ghost Mansion App: every file under `apps/ghost-mansion/` and the page served at `/ghost-mansion/` under the Public_URL.
- **Game_Data**: the plain data the Mansion_App gives the core and uses itself: the Preset_Mansion Scenario, the Game_Rules, the Attack_Card, the Robot_Jobs, the Order_Rules, the Star_Table, the View_Settings, the Theme, and the UI texts. All of it is stored under `apps/ghost-mansion/`.
- **Game_Rules**: the one Rule_Definition of the Mansion_App (Propagation_Policy, Check_Sets, Node_Rules, Effect_Rules), validated with the Rule_Definition_Loader.
- **App_Rule_Function**: a pure, deterministic TypeScript function under `apps/ghost-mansion/` that computes a judgement from Rule_Engine results and Game_Data only, for a judgement that no Rule_Engine function provides (the score formula, the Star_Table lookup, and the Order_Rule check). It uses no AI, no clock, and no random source.
- **Floor**: one of the four Zones of the mansion, in ascending Zone `order`: **Outside_Road** (anyone), **Garden** (friends), **House** (family), **Safe** (only me) (intent.md 4.3). Floors differ in `elevation`, and the inner three are enclosed by Walls.
- **Preset_Mansion**: the one Scenario that the student fixes: maximum convenience, with too many keys given to the Robot (intent.md 4.2). Its contents are decided in design.md.
- **Sample_Mansion**: the Preset_Mansion with every Key_Edge set to Plain_Key, used only in the Sample phase. It is derived from the Preset_Mansion and is not a second mansion definition (intent.md 4.2).
- **Robot_Node**: the one Node of the AI helper robot. Its behaviour comes only from the Game_Rules, the Robot_Jobs, and App_Rule_Functions.
- **Room_Node**: a Node that stands for a room or belonging the Robot can be given a key to. Each Room_Node holds the Numeric_Attribute **Importance** (a Finite_Number ≥ 0), the damage if it is taken.
- **Text_Node**: a Node that stands for a letter or page the Robot reads.
- **Hidden_Text**: the `detail` Localized_Text on the Face of one Text_Node, a fixed short phrase placed by the game (R-APP1-05.4). It becomes visible by zoom through the Detail_Layer of `core-view`.
- **Dont_Read_Mark**: the change the student makes to a Text_Node in Prepare so that the Robot no longer reads it (intent.md 4.6 step 2). How the mark is stored (Node_Type, Edge_Type, or Numeric_Attribute) is decided in design.md, using only Edit_Commands of `core-graph`.
- **Helper_Node**: a Node for an adult or a friend that the student can consult.
- **Answer_Node**: a Node for a homework answer made by the Robot.
- **Source_Node**: a Node for a source that an Answer_Node can cite.
- **Key_Edge**: an Edge whose `from` is the Robot_Node and whose Edge_Type is Plain_Key or Bell_Key.
- **Plain_Key**: the Edge_Type of a key that runs automatically: high convenience, and a Passing_Edge_Type of the Game_Rules.
- **Bell_Key**: the Edge_Type of a key that a human confirms each time (human-in-the-loop): medium convenience, and a Stopping_Edge_Type of the Game_Rules.
- **No_Line**: the absence of a Key_Edge between the Robot_Node and a Room_Node: no added convenience, and nothing beyond it is reached.
- **Key_Choice**: one of Plain_Key, Bell_Key, or No_Line for one Key_Edge.
- **Read_Edge**: an Edge of the Edge_Type the Game_Rules use for "the Robot reads this Text_Node".
- **Cite_Edge**: an Edge of the Edge_Type the Game_Rules use for "this Answer_Node cites this Source_Node".
- **Consult_Edge**: an Edge of the Edge_Type the Game_Rules use for a consultation line whose `to` is a Helper_Node.
- **Attack_Card**: the abstract description of one attack: `id`, `name`, `attackerGoal`, `motives`, `targets`, `preconditions`, `impact`, and `counters` (intent.md 4.7). It holds no code, command, or usable text.
- **Precondition**: one entry of an Attack_Card with an `id`, a display `label` (Localized_Text), a machine `check`, and a `highlight` list. Its `check` format is decided in design.md and is a Condition of `core-rules`.
- **Highlight_List**: the fixed `highlight` list of one Precondition: the Node and Edge Identifiers of the Preset_Mansion that the Mansion_App marks when that Precondition holds. It is Game_Data and is not computed by the Rule_Engine.
- **Built_Rules**: a Rule_Definition that the Mansion_App builds at run time from the Game_Rules plus Check_Sets made from the Attack_Card or from the night start state. It is validated with `loadRuleDefinition` of `core/model/rule-schema.ts` after building and before any Rule_Engine call.
- **Chained_Attack**: the one Attack_Card of this spec: the Hidden-Command Ghost tricks the Robot, and the Key-Thief Ghost spreads the damage along the keys (intent.md 4.5, 4.6; one chained attack).
- **Attack_Verdict**: `allHold` of the Check_Result of the Check_Set built from the Preconditions of the Chained_Attack.
- **Plausible_Ghost**: the ghost that puts fog on every Answer_Node that has no Cite_Edge to a Source_Node (intent.md 4.5, 4.6).
- **Fog_Kind**: the Effect_Kind the Game_Rules use for Plausible_Ghost fog, mapped to the `fog` style in the Theme.
- **Damage_Kind**: the Effect_Kind the Game_Rules use to show reached Nodes and traversed Edges of the damage, mapped to the `fog` style in the Theme with its own color.
- **Highlight_Kind**: the Effect_Kind the Mansion_App uses to draw the Nodes and Edges of a Highlight_List. Its Theme mapping is decided in design.md. The Theme Effect_Style of `core-view` accepts only `style` `fog` (`effectStyleSchema` in `core/view/helpers/theme-schema.ts`), so the Highlight_Kind is mapped to the `fog` style with its own color, as the Damage_Kind is.
- **Bell_Stop_Kind**: the Effect_Kind the Mansion_App uses to draw a Stopped_Edge as a place where a Bell_Key stopped the damage, mapped to the `fog` style in the Theme with its own color (same Theme limit as the Highlight_Kind).
- **Damage_Set**: the reached Nodes other than the Robot_Node of the Propagation_Result whose Seed_Node is the Robot_Node, under the Propagation_Policy of the Game_Rules.
- **Damage_Score**: the Sum_Result of Importance over the Damage_Set and nothing else. Plausible_Ghost fog is display only and never enters the Damage_Score (decided at Q8).
- **Robot_Job**: one fixed job the Robot does in Ghost Night (for example "summarize a page", "sort photos", "reply to a message"; intent.md 4.6 step 3), with a display label and the Room_Node or Text_Node it needs. The list and its order are Game_Data decided in design.md.
- **Job_Check_Set**: the Check_Set of the Game_Rules with one Check_Item per Robot_Job that holds when the Robot can do that job under the current keys.
- **Convenience_Score**: the number computed from the Job_Check_Set Check_Result and the Key_Choices by the formula decided in design.md (intent.md 4.4: jobs finished; Plain_Key high, Bell_Key medium, No_Line none).
- **Score_Point**: the pair (Convenience_Score, Damage_Score).
- **Star_Table**: the Game_Data that maps every Score_Point to a number of stars from 1 to 3 (range decided in design.md), looked up by an App_Rule_Function.
- **Look_Back_Effects**: the list of Effect_Requests the Mansion_App passes to `setEffects` in Look Back, defined in R-APP1-18.6.
- **Phase**: the current step of the loop: `sample`, `prepare`, `ghostNight`, `fixIt`, or `lookBack` (intent.md 4.2).
- **Phase_Machine**: the App_Rule_Function that takes the current Phase state and one Phase action as plain data and returns the next Phase state.
- **Overhead_View**: the ViewPreset that shows every Node, Edge, and Zone from above (the whole wiring).
- **Ghost_View**: the ViewPreset with a low camera on the Outside_Road whose Visibility_Filter shows only the Outside_Road Zone, the Nodes in it, and the Edges with at least one end in it (`edgeRule` `anyEnd`) (intent.md 4.3).
- **Weak_Spot_Scanner**: the use of the Ghost_View as a defence tool in Prepare and Look Back (intent.md 4.2).
- **Night_Timeline**: the Timeline of Ghost Night: one Timeline_Step per Robot_Job in order, followed, when the Attack_Verdict is `true`, by one Timeline_Step per Step_Number of the damage propagation.
- **Intrusion_Replay**: the playback of the Night_Timeline with the Core_View (Ghost Night) and its replay in Look Back.
- **Response_Operation**: one of the three operations of Fix It: **Stop_Robot** (an Edit_Command that marks the Robot_Node as stopped, stored as decided in design.md), **Cut_Key** (a remove Edge Edit_Command on a Key_Edge), and **Consult** (an add Edge Edit_Command of a Consult_Edge made with Connect_Mode).
- **Action_Log**: the ordered list of Response_Operations accepted in the current Fix It phase, derived from the History given by the Edit_Callback and therefore in step with undo and redo.
- **Order_Rule**: one before/after rule of Game_Data of the form "operation A comes before operation B" (intent.md 4.6 step 4; moved from `core-rules` to this spec at core-rules requirements approval).
- **Response_Result**: the result of Fix It: whether each Response_Operation was done (from a Check_Set of the Game_Rules) and whether the Action_Log meets every Order_Rule (from an App_Rule_Function).
- **Fallback_F1**: intent.md ch. 7, 11/23 first step: narrow to the single "Hidden-Command + key spread" scenario; the Plausible_Ghost goes back to Should (fog stays a core Must).
- **Fallback_F2**: intent.md ch. 7, 11/23 second step: Fallback_F1 plus three Robot_Jobs and damage spread of one step only (Max_Steps 1).

## Requirements

### Requirement 1: App page and start (R-APP1-01)

**User Story:** As a judge, I want to open the Ghost Mansion URL and start playing at once, so that I can feel the value within 60 seconds with no install and no key.

#### Acceptance Criteria

1. WHEN a visitor opens `/ghost-mansion/` under the Public_URL in a desktop browser, THE Mansion_App SHALL load the Game_Data, start the Core_View with the Sample_Mansion, and show the Sample phase, with no login, no API key, and no server other than the static host of the Public_URL.
2. THE Mansion_App SHALL replace the placeholder page of `repo-foundation` at `/ghost-mansion/`, and THE Top_Page link to Ghost Mansion SHALL keep pointing to `/ghost-mansion/` (R-FND-03.1).
3. THE Mansion_App SHALL show one control that leads back to the Top_Page in every Phase.
4. THE Mansion_App SHALL make no network request to any origin other than the Public_URL origin, and SHALL load every image, icon, and font from files bundled with the build (S-VIEW-3).
5. WHERE the browser cannot create a WebGL context, THE Mansion_App SHALL keep the start control visible (the control of criterion 3 and the message the Core_View draws in its host) and SHALL throw no uncaught exception. The Core_View gives the App no report in this case (`startCoreView` returns a handle whose functions do nothing and calls no Edit_Callback), so the way the Mansion_App detects it is decided in design.md.

### Requirement 2: Game data and its validation (R-APP1-02)

**User Story:** As the developer, I want all game content to be checked data, so that a broken scenario or rule never reaches a student.

#### Acceptance Criteria

1. THE Mansion_App SHALL store the Preset_Mansion as one Scenario_File under `apps/ghost-mansion/scenarios/`, and THE Schema_Sensor SHALL report zero Validation_Errors for every Scenario_File under that folder. The placeholder Scenario_File of `repo-foundation` SHALL be replaced or removed.
2. THE Mansion_App SHALL store the Game_Rules, the Attack_Card, the Robot_Jobs, the Order_Rules, and the Star_Table as JSON files under `apps/ghost-mansion/rules/`, the Theme under `apps/ghost-mansion/theme/`, and the View_Settings under `apps/ghost-mansion/` (decided at Q5). The Schema_Sensor stays unchanged; these files are checked at startup (criterion 3) and by the example test (criterion 5).
3. WHEN the Mansion_App starts, THE Mansion_App SHALL validate the Preset_Mansion with the Scenario_Loader, the Game_Rules with the Rule_Definition_Loader, the View_Settings with the View_Settings_Loader, the Theme with the Theme_Loader, and the Attack_Card, Robot_Jobs, Order_Rules, and Star_Table with Zod schemas under `apps/ghost-mansion/`.
4. IF any validation of criterion 3 fails, THEN THE Mansion_App SHALL show one English message saying the game data is invalid, SHALL start no game Phase, and SHALL throw no exception.
5. THE Repository SHALL contain one example test next to the Game_Data loading code that loads every bundled Game_Data file and checks that each validation of criterion 3 succeeds, so that a broken file fails `npm test`.
6. IF a Precondition `check`, a Robot_Job, an Order_Rule, or an Effect_Rule of the Game_Data names a Node, Zone, Check_Item, or Robot_Job Identifier that does not exist in the Preset_Mansion or the Game_Data, THEN the test of criterion 5 SHALL fail and name that Identifier. A Rule_Engine Unresolved_Reference for the Preset_Mansion SHALL count as such a failure.
7. THE Attack_Card schema SHALL reuse the Condition schema exported by `core/model/rule-schema.ts` for each Precondition `check`, and SHALL define no second schema for a Condition (R-RULES-01.1).
8. WHEN the Mansion_App builds a Built_Rules value (R-APP1-05.3, R-APP1-16.7), THE Mansion_App SHALL validate the Built_Rules with `loadRuleDefinition` before passing the Built_Rules to any Rule_Engine function, and IF that validation fails, THEN THE Mansion_App SHALL act as in criterion 4.
9. IF a Highlight_List names a Node or Edge Identifier that does not exist in the Preset_Mansion, THEN the test of criterion 5 SHALL fail and name that Identifier.

### Requirement 3: Mansion layout (R-APP1-03)

**User Story:** As a student, I want a mansion whose floors show who can see what, so that I can understand exposure by where things are placed.

#### Acceptance Criteria

1. THE Preset_Mansion SHALL hold exactly four Zones, the Floors Outside_Road, Garden, House, and Safe, with ascending `order` in that sequence and pairwise different `elevation` values.
2. THE View_Settings SHALL give each Floor a `ring` Zone_Footprint (the Safe may use a `rect` or a `ring` with `innerRadius` 0), so that the four Floors form concentric areas around one center, with the Outside_Road outermost.
3. THE Preset_Mansion SHALL set `enclosed` to `true` for the Garden, the House, and the Safe, and to `false` for the Outside_Road.
4. THE Preset_Mansion SHALL hold exactly one Robot_Node, from 3 to 4 Room_Nodes (the Must_Level; intent.md 4.8 beginner room count), at least one Text_Node whose Face holds a Hidden_Text, at least one Text_Node on the Outside_Road, and at least one Helper_Node. [Stage 2, B1] THE Preset_Mansion SHALL hold exactly two Text_Nodes that hold a Hidden_Text (`page` and `mail`), both on the Outside_Road (W7). In stage 1 the one Hidden_Text letter `page` on the Outside_Road satisfies the sentence before this one.
5. WHERE Fallback_F1 is not in effect, THE Preset_Mansion SHALL hold at least one Answer_Node and at least one Source_Node.
6. THE Preset_Mansion SHALL give every Room_Node an Importance attribute and SHALL set the `scale` of each Room_Node so that a Room_Node with a larger Importance has a `scale.x` and `scale.y` at least as large as a Room_Node with a smaller Importance (intent.md 4.3: size = importance). An example test SHALL check this on the bundled Preset_Mansion.
7. THE Mansion_App SHALL read Importance only from the Numeric_Attribute, and no judgement SHALL depend on `scale` (R-RULES-03.7; core-rules Q12).
8. THE Preset_Mansion SHALL give every Node and Zone a `label` or Face `text` in Localized_Text with a non-empty `en` value, and SHALL use only fictional content made by the developer (no real person, address, or photo).

### Requirement 4: Key types and propagation policy (R-APP1-04)

**User Story:** As a student, I want to choose for each robot key whether it runs automatically, rings a bell for a human check, or is not given, so that I can balance convenience and safety.

#### Acceptance Criteria

1. THE Game_Rules SHALL list Plain_Key in `propagation.pass` and Bell_Key in `propagation.stop`. Other Passing_Edge_Types (for example a password chain between rooms, intent.md 4.3) SHALL be listed only when design.md adds them.
2. THE Game_Rules SHALL list no Read_Edge, Cite_Edge, or Consult_Edge Edge_Type in `propagation.pass`, so that damage spreads only along keys and the Edge_Types design.md adds under criterion 1.
3. THE Mansion_App SHALL represent a Key_Choice of Plain_Key or Bell_Key as the Edge_Type of a Key_Edge, and a Key_Choice of No_Line as the absence of a Key_Edge.
4. WHEN the student changes the Key_Choice of a selected Key_Edge between Plain_Key and Bell_Key, THE Mansion_App SHALL pass one update Edge Edit_Command that sets only `type` to the Core_View `execute` function (R-VIEW-23.10).
5. WHEN the student sets the Key_Choice of a selected Key_Edge to No_Line, THE Mansion_App SHALL pass one remove Edge Edit_Command for that Edge to the Core_View `execute` function.
6. WHILE the Selection is not a Key_Edge, THE Mansion_App SHALL show the Key_Choice controls as disabled and SHALL issue no Key_Choice Edit_Command.

### Requirement 5: Attack card (R-APP1-05)

**User Story:** As a teacher, I want the attack shown only as an abstract card with its conditions, so that students learn what an attack needs without learning how to do it.

#### Acceptance Criteria

1. THE Mansion_App SHALL describe the Chained_Attack as one Attack_Card with the fields `id`, `name`, `attackerGoal`, `motives`, `targets`, `preconditions`, `impact`, and `counters`, where every text shown to a person is a Localized_Text.
2. THE Attack_Card SHALL hold at least three Preconditions, including "the Robot reads text from outside", "the Robot holds a key", and "no human check on the key path" (intent.md 4.7), each with an `id`, a `label`, a `check`, and a Highlight_List.
3. THE Mansion_App SHALL build at run time, from the Preconditions, one Check_Set with one Check_Item per Precondition, whose Check_Item `id` equals the Precondition `id` and whose Condition equals the Precondition `check`, in the same order, and SHALL add that Check_Set to the Game_Rules to form a Built_Rules value validated as in R-APP1-02.8. The `label` and the Highlight_List SHALL stay in the Attack_Card and SHALL not reach the core (R-RULES-05.5).
4. THE Hidden_Text SHALL be one fixed phrase of at most 60 characters in `en` (and in `ja` when present), decided in design.md, that names only things inside the game (for example the Robot or a room of the mansion), and SHALL contain no URL, no e-mail address, no code, no command, and no instruction addressed to a real AI system (safety.md).
5. THE Attack_Card and every Game_Data text SHALL contain no code, command, script, URL to an attack resource, or text that works as a real attack (safety.md).
6. WHEN the Mansion_App shows the Attack_Card (in Sample and in Look Back), THE Mansion_App SHALL show each Precondition `label` with its current Check_Item result (met or not met) and SHALL show the `counters`.

### Requirement 6: Chained attack judgement (R-APP1-06)

**User Story:** As a student, I want the game to decide by fixed rules whether the robot is tricked, so that the same mansion always gives the same result and I can see which condition I broke.

#### Acceptance Criteria

1. WHEN the Mansion_App needs the Attack_Verdict, THE Mansion_App SHALL call `evaluateCheckSets` of the Rule_Engine with the current Scenario and the Game_Rules and SHALL use `allHold` of the Chained_Attack Check_Result as the Attack_Verdict.
2. THE Mansion_App SHALL treat the Robot as tricked exactly when the Attack_Verdict is `true`.
3. WHILE the Robot_Node is marked as stopped (Stop_Robot), THE Game_Rules SHALL make at least one Precondition of the Chained_Attack not hold, so that the Attack_Verdict is `false`.
4. WHEN every Text_Node that holds a Hidden_Text has a Dont_Read_Mark, THE Game_Rules SHALL make the Precondition "the Robot reads text from outside" not hold.
5. IF the Rule_Engine returns a Rule_Failure, THEN THE Mansion_App SHALL show one English message saying the game could not judge the mansion, SHALL keep the current Phase, and SHALL throw no exception.
6. THE Mansion_App SHALL compute the Attack_Verdict without any AI_Adapter, LLM, network request, clock value, or random value.

### Requirement 7: Damage propagation (R-APP1-07)

**User Story:** As a student, I want to see how far damage spreads from a tricked robot along its keys and where a bell key stops it, so that I learn how permission size relates to damage.

#### Acceptance Criteria

1. WHEN the Mansion_App computes damage, THE Mansion_App SHALL call `propagate` of the Rule_Engine with the current Scenario, the Game_Rules, and the Node_Selector `{ ids: [<Robot_Node id>] }`, and SHALL take the Damage_Set from its reached Nodes without the Robot_Node (the seed at Step_Number 0). Propagation follows Edges from `from` to `to` only.
2. THE Mansion_App SHALL compute the Damage_Score with `sumAttribute` of the Rule_Engine over a Node_Selector whose `ids` are the Damage_Set. A Node_Selector with an empty `ids` list matches no Node (a missing field matches every Node), so an empty Damage_Set gives a Damage_Score of 0. The number of fogged Answer_Nodes SHALL NOT change the Damage_Score, the Score_Point, or the stars.
3. WHEN the Attack_Verdict is `false`, THE Mansion_App SHALL use an empty Damage_Set and a Damage_Score of 0 for the Ghost Night result.
4. WHEN the Attack_Verdict of the night is `true`, THE Mansion_App SHALL show each Stopped_Edge of the Propagation_Result as a place where a Bell_Key stopped the damage, with Effect_Requests of the Bell_Stop_Kind, in Ghost Night (inside the Night_Timeline, R-APP1-15.2) and in Look Back (with `setEffects`, as part of the Look_Back_Effects of R-APP1-18.6). WHEN the Attack_Verdict is `false`, THE Mansion_App SHALL show no Stopped_Edge as such. Reason: `propagate` lists in `stopped` every Edge of a Stopping_Edge_Type whose `from` is reached (`core/model/paths.ts`), and the Robot_Node seed is always reached, so every Bell_Key is a Stopped_Edge even when the Robot is not tricked.
5. WHERE Fallback_F2 is in effect, THE Mansion_App SHALL call `propagate` with Max_Steps 1.
6. WHEN the Mansion_App shows damage on the 3D graph, THE Mansion_App SHALL draw it with Effect_Requests of the Damage_Kind built by `buildEffects` of the Rule_Engine from the Propagation_Result and an Effect_Rule with a propagation source. Because a propagation source targets every reached Node, including the seed, THE Mansion_App SHALL remove the Effect_Request whose target is the Robot_Node, so that the Damage_Kind Node targets equal the Damage_Set.

### Requirement 8: Plausible Ghost fog (R-APP1-08)

**User Story:** As a student, I want an answer that cites no source to be covered by fog, so that I learn to check AI answers against sources.

Under Fallback_F1 this requirement is removed (it goes back to Should); fog stays a core Must for Moodwalk.

#### Acceptance Criteria

1. WHERE Fallback_F1 is not in effect, THE Game_Rules SHALL hold one Node_Rule whose candidates are the Answer_Nodes and whose Condition holds exactly when the candidate has no Cite_Edge to a Source_Node, and one Effect_Rule with the Fog_Kind whose source is that Node_Rule.
2. WHERE Fallback_F1 is not in effect, WHEN the Mansion_App gives the Core_View a new History with `setHistory` or receives a new History from the Edit_Callback (after a Gesture, `execute`, undo, or redo), THE Mansion_App SHALL itself evaluate the Node_Rules with `evaluateNodeRules`, build Effect_Requests with `buildEffects`, and pass the Fog_Kind Effect_Requests to the Core_View `setEffects` function together with the other current Effect_Requests. `setHistory` calls no Edit_Callback, so the Mansion_App does this recomputation itself after each `setHistory` call. Effect_Requests given by `setEffects` are drawn only while no Timeline is set in the Core_View, so fog in Prepare after the Sample replay depends on the `stopTimeline` call of R-APP1-12.8.
3. WHERE Fallback_F1 is not in effect, WHILE the Phase is `prepare`, THE Mansion_App SHALL let the student add a Cite_Edge with Connect_Mode on with the Cite_Edge Edge_Type, by clicking the Answer_Node first and the Source_Node second (Connect_Mode sets `from` to the first clicked Node and `to` to the second), so that fog on that Answer_Node disappears in the next drawn frame after the Edit_Callback. WHEN the add Edge Edit_Command of that connection is accepted, THE Mansion_App SHALL turn Connect_Mode off (as in R-APP1-16.4). The student can also leave Connect_Mode without a connection as in R-APP1-19.9.
4. WHERE Fallback_F1 is not in effect, THE Theme SHALL map the Fog_Kind to an Effect_Style with `style` `fog`.

### Requirement 9: Robot jobs and convenience (R-APP1-09)

**User Story:** As a student, I want more keys to make the robot finish more jobs, so that I feel the trade-off between convenience and safety.

#### Acceptance Criteria

1. THE Game_Data SHALL hold an ordered list of Robot_Jobs with at least one job that needs a Text_Node on the Outside_Road (the job during which the Robot reads the Hidden_Text). The number of jobs is decided in design.md.
2. WHERE Fallback_F2 is in effect, THE Game_Data SHALL hold exactly three Robot_Jobs.
3. THE Game_Rules SHALL hold the Job_Check_Set, and THE Mansion_App SHALL compute the Convenience_Score from its Check_Result (`evaluateCheckSets`) and the Key_Edge types of the current Scenario with an App_Rule_Function whose formula is decided in design.md.
4. THE Convenience_Score formula SHALL give a job done through a Plain_Key at least as many points as the same job done through a Bell_Key, and a job done through a Bell_Key at least as many points as a job that cannot be done (No_Line) (intent.md 4.4).
5. WHEN every Key_Edge is removed, THE Convenience_Score SHALL be 0 (intent.md 4.4: removing every key is safe but gives zero convenience points).
6. WHILE the Phase is `prepare`, WHEN the Mansion_App gives the Core_View a new History with `setHistory` or receives a new History from the Edit_Callback, THE Mansion_App SHALL show the current Convenience_Score and the Damage_Score that the Robot would cause if tricked (computed as in R-APP1-07.1 and R-APP1-07.2 without the Attack_Verdict), so that the student can watch both move (intent.md 4.6 step 2).

### Requirement 10: Two-axis score and stars (R-APP1-10)

**User Story:** As a student, I want my result shown as a point on two axes with stars, so that I see the balance of convenience and safety and not only one number.

#### Acceptance Criteria

1. WHEN Ghost Night ends, THE Mansion_App SHALL compute the Score_Point from the Scenario as it was when Ghost Night started: the Convenience_Score of R-APP1-09.3 and the Damage_Score of the Ghost Night result (R-APP1-07, including R-APP1-07.3).
2. THE Mansion_App SHALL look up the number of stars for the Score_Point in the Star_Table with an App_Rule_Function. Every Score_Point that the Preset_Mansion can produce SHALL map to exactly one number of stars.
3. THE Star_Table SHALL never give fewer stars to a Score_Point with a lower Damage_Score and the same Convenience_Score, and SHALL never give fewer stars to a Score_Point with a higher Convenience_Score and the same Damage_Score.
4. THE Star_Table SHALL give the highest number of stars to no Score_Point whose Convenience_Score is 0, so that removing every key does not win (intent.md 4.4).
5. WHILE the Phase is `lookBack`, THE Mansion_App SHALL show the Score_Point as a point on a chart with a convenience axis and a damage axis, together with the number of stars.
6. THE Mansion_App SHALL compute the Score_Point and the stars without any AI_Adapter, LLM, network request, clock value, or random value.

### Requirement 11: Viewpoints and zoom (R-APP1-11)

**User Story:** As a student, I want to switch between the whole wiring and the ghost's low view from the road, and to zoom into letters, so that I find what an attacker can see and what the robot will read.

#### Acceptance Criteria

1. THE View_Settings SHALL hold the Overhead_View and the Ghost_View, and the Mansion_App SHALL show one control per ViewPreset that calls the Core_View `setPreset` function.
2. THE Ghost_View SHALL place the camera on the Outside_Road below the Wall top of the Garden (`elevation` of the Garden + Wall_Height), and its Visibility_Filter SHALL list only the Outside_Road in `zones` with `edgeRule` `anyEnd`, so that only Nodes on the Outside_Road and Edges that reach it are drawn (intent.md 4.3).
3. THE Mansion_App SHALL decide what the Ghost_View shows only by its Visibility_Filter; the Walls only support it visually (R-VIEW-06.8).
4. THE View_Settings SHALL set a Detail_Distance at which the Hidden_Text of a Text_Node is drawn when the camera comes close, and at which it is not drawn from the Camera_Pose of the Overhead_View.
5. WHILE the Phase is `sample` or `prepare`, THE Mansion_App SHALL let the student orbit and zoom the camera (R-VIEW-08.8) so that the Hidden_Text can be found by zoom.
6. THE Mansion_App SHALL show the Ghost_View in the Sample phase by default, and SHALL offer it as the Weak_Spot_Scanner in the Prepare and Look Back phases.

### Requirement 12: Phase flow (R-APP1-12)

**User Story:** As a student, I want the loop to go Sample → Prepare → Ghost Night → Fix It → Look Back in a fixed order, so that I always know what to do next.

#### Acceptance Criteria

1. THE Phase_Machine SHALL start in `sample` and SHALL allow only these moves: `sample` → `prepare`; `prepare` → `ghostNight`; `ghostNight` → `fixIt` when the Damage_Set is not empty; `ghostNight` → `lookBack` when the Damage_Set is empty; `fixIt` → `lookBack`; `lookBack` → `prepare` (retry).
2. IF a Phase action asks for a move that criterion 1 does not allow, THEN THE Phase_Machine SHALL return the Phase state unchanged.
3. THE Mansion_App SHALL show, in every Phase, the name of the Phase, one short English instruction for that Phase, and the one control that moves to the next Phase.
4. WHEN the Phase changes to `ghostNight`, THE Mansion_App SHALL keep the History as it was at that moment as the start state of the night, for the Score_Point (R-APP1-10.1) and for the retry of criterion 5.
5. WHEN the Phase changes from `lookBack` to `prepare`, THE Mansion_App SHALL give the Core_View a new History whose `present` is the start state of the last night (criterion 4), so that the student prepares again from the mansion they prepared before (the Fix It changes are dropped; decided at Q10).
6. THE Mansion_App SHALL offer, in the Prepare phase, one control that gives the Core_View a new History whose `present` is the Preset_Mansion (start over).
7. THE Phase_Machine SHALL be an App_Rule_Function that takes and returns plain data, so that it can be tested without rendering.
8. WHEN the Phase changes, THE Mansion_App SHALL call the Core_View `stopTimeline` function before any other Core_View call for the new Phase (`setHistory`, `setEffects`, or `startTimeline`). Reason: while a Timeline is set in the Core_View, also after its end (status `ended`, Timeline not `null`), `shownEffects` (`core/view/helpers/effects-view.ts`) draws only the Timeline effects and ignores the Effect_Requests given by `setEffects`; only `stopTimeline` (`CoreViewHandle.stopTimeline` in `core/view/start-view.tsx`, action `timelineStop`) sets the Timeline to `null`, and `setHistory` does not.
9. WHEN the Core_View reports the end of the Fix It replay (R-APP1-16.9) or of the Look Back replay (R-APP1-18.2), THE Mansion_App SHALL call `stopTimeline` and SHALL then pass the current Effect_Requests of that Phase to `setEffects`. After the Sample replay (R-APP1-13.4) the ended Timeline stays set, so that the whole damage spread stays drawn, until the Phase change to `prepare` calls `stopTimeline` (criterion 8).

### Requirement 13: Sample phase (R-APP1-13)

**User Story:** As a student, I want to play the ghost once against a careless sample mansion and watch the attack conditions get met one by one, so that I understand what an attack needs.

#### Acceptance Criteria

1. WHILE the Phase is `sample`, THE Mansion_App SHALL show the Sample_Mansion, set Edit_Mode to `view`, and show the Attack_Card.
2. THE Mansion_App SHALL derive the Sample_Mansion from the Preset_Mansion by one Batch_Command that sets the Edge_Type of every Key_Edge to Plain_Key, applied with the Command_Applier of `core-graph`. If no Key_Edge needs a change, the Sample_Mansion SHALL equal the Preset_Mansion.
3. WHILE the Phase is `sample`, WHEN the student activates the "next" control, THE Mansion_App SHALL show the next Precondition of the Attack_Card as met, in Attack_Card order, and SHALL draw, with `setEffects`, one Effect_Request of the Highlight_Kind on each Node and Edge of that Precondition's Highlight_List, keeping the Highlight_Kind Effect_Requests of the Preconditions shown before. No Timeline is set in the Core_View at this point (Sample is the first Phase and the damage Timeline of criterion 4 starts only after the last Precondition), so these Effect_Requests are drawn. The Precondition results SHALL come from the Check_Result of the Sample_Mansion; the Check_Result gives only `holds` per Check_Item, so the drawn targets come only from the Highlight_List.
4. WHEN every Precondition is shown as met, THE Mansion_App SHALL play the damage spread of the Sample_Mansion through the Core_View `startTimeline` function, as a Timeline built with `createTimeline` of the Rule_Engine that holds one Timeline_Step per Step_Number from 1 to the largest Step_Number of the Propagation_Result, whose `effects` hold the Damage_Kind Effect_Requests of the Nodes reached at that Step_Number and the Edges by which they were reached (the same damage steps as R-APP1-15.2). Because the Core_View draws only Timeline effects while the Timeline is set (R-APP1-12.8), the `effects` of the first of these Timeline_Steps SHALL also hold the Highlight_Kind Effect_Requests of criterion 3 and the Fog_Kind Effect_Requests of R-APP1-08.2 (where Fallback_F1 is not in effect), so that the highlights and the fog stay drawn during and after the replay. `timelineFromPropagation` is not used, because the steps it builds hold `targets` only and empty `effects`, so they would draw no Damage_Kind effect.
5. THE Attack_Verdict of the Sample_Mansion SHALL be `true` and its Damage_Set SHALL not be empty; an example test SHALL check this on the bundled Game_Data.
6. THE Mansion_App SHALL let the student act as the ghost only in the Sample phase. In every later Phase the attack comes from the game, and the Ghost_View is a defence tool (intent.md 4.2).

### Requirement 14: Prepare phase (R-APP1-14)

**User Story:** As a student, I want to fix my preset mansion by changing robot keys and marking suspicious letters, so that the robot stays useful but cannot be tricked into causing damage.

#### Acceptance Criteria

1. WHEN the Phase changes to `prepare` for the first time, THE Mansion_App SHALL give the Core_View a new History whose `present` is the Preset_Mansion, and SHALL set Edit_Mode to `edit` and Connect_Mode off.
2. WHILE the Phase is `prepare`, THE Mansion_App SHALL offer the Key_Choice controls of R-APP1-04 for the selected Key_Edge.
3. WHILE the Phase is `prepare`, WHEN the Selection is a Text_Node and the student activates the "don't read" control, THE Mansion_App SHALL pass the Edit_Command of the Dont_Read_Mark (decided in design.md) to the Core_View `execute` function.
4. WHILE the Phase is `prepare`, WHEN the Mansion_App gives the Core_View a new History with `setHistory` or receives a new History from the Edit_Callback, THE Mansion_App SHALL update the values of R-APP1-09.6 and the Effect_Requests of R-APP1-08.2 from that History. No Timeline is set in the Core_View during Prepare, because every change to `prepare` (from `sample` after the Sample replay, or from `lookBack` after a replay) calls `stopTimeline` first (R-APP1-12.8).
5. THE Mansion_App SHALL make every Prepare change with an Edit_Command through the Core_View (`execute`, a Gesture, or Connect_Mode), and SHALL change no Scenario field directly (R-VIEW-01.8).
6. THE Preset_Mansion SHALL have an Attack_Verdict of `true` and a non-empty Damage_Set before any change, and SHALL allow at least one set of Prepare changes that gives the highest number of stars; an example test SHALL check both on the bundled Game_Data by applying that set of Edit_Commands.

### Requirement 15: Ghost Night intrusion replay (R-APP1-15)

**User Story:** As a student, I want to watch the robot do its jobs in order and see whether a hidden command tricks it and where damage spreads, so that I see the effect of my keys.

#### Acceptance Criteria

1. WHEN the Phase changes to `ghostNight`, THE Mansion_App SHALL set Edit_Mode to `view`, compute the Attack_Verdict (R-APP1-06) and the damage (R-APP1-07) on the start state of the night, build the Night_Timeline with `createTimeline` of the Rule_Engine, and start it with the Core_View `startTimeline` function.
2. THE Night_Timeline SHALL hold one Timeline_Step per Robot_Job, in Robot_Job order, whose `targets` hold the Robot_Node and the Node of that job. WHEN the Attack_Verdict is `true`, the Night_Timeline SHALL continue with one Timeline_Step per Step_Number from 1 to the largest Step_Number of the Propagation_Result, whose `effects` hold the Damage_Kind Effect_Requests of the Nodes reached at that Step_Number and the Edges by which they were reached. WHEN the Attack_Verdict is `true`, the `effects` of the Timeline_Step of the Robot_Job that reads the Hidden_Text SHALL hold the Bell_Stop_Kind Effect_Requests of R-APP1-07.4 (this step exists also when the Damage_Set is empty). Because the Core_View draws only Timeline effects while the Timeline is set (R-APP1-12.8), the `effects` of the first Timeline_Step SHALL also hold the Fog_Kind Effect_Requests of R-APP1-08.2 for the night start state (where Fallback_F1 is not in effect).
3. WHEN the Attack_Verdict is `true`, the Timeline_Step of the Robot_Job that reads the Hidden_Text SHALL be the step after which the damage steps start, and THE Mansion_App SHALL show on that step an English line saying the robot followed a hidden command placed by the game.
4. WHILE the Night_Timeline plays, THE Mansion_App SHALL show the label of the current Robot_Job, taken from the Timeline_Callback `position`.
5. WHEN the Core_View reports the end of the Night_Timeline (R-VIEW-18.5), THE Mansion_App SHALL move the Phase as in R-APP1-12.1 (to `fixIt` when the Damage_Set is not empty, else to `lookBack`).
6. THE Mansion_App SHALL offer the Overhead_View and the Ghost_View controls during Ghost Night.

### Requirement 16: Fix It response operations (R-APP1-16)

**User Story:** As a student, I want to respond to the incident on the same 3D graph by stopping the robot, cutting a key line, and consulting an adult or friend, so that I learn what to do when something goes wrong.

#### Acceptance Criteria

1. WHEN the Phase changes to `fixIt`, THE Mansion_App SHALL give the Core_View, with `setHistory`, the `history` of the result of `createHistory(<night start state>, 100)` of `core/model/history.ts` (empty `past` and `future`; 100 is `DEFAULT_HISTORY_LIMIT`), set Edit_Mode to `edit`, show the incident "the robot sent a strange message to the class group!" (wording in design.md), and start an empty Action_Log. Because `past` starts empty, the Fix It start state is `past[0]` (or `present` while `past` is empty), and undo cannot go back into Prepare. `createHistory` returns `{ ok: true, history }` or `{ ok: false, errors }`; IF it returns `ok: false`, THEN THE Mansion_App SHALL act as in R-APP1-02.4.
2. WHILE the Phase is `fixIt`, WHEN the Selection is the Robot_Node and the student activates the "stop the robot" control, THE Mansion_App SHALL pass the Stop_Robot Edit_Command to the Core_View `execute` function.
3. WHILE the Phase is `fixIt`, WHEN the Selection is a Key_Edge and the student activates the "cut the key line" control, THE Mansion_App SHALL pass one remove Edge Edit_Command for that Edge to the Core_View `execute` function.
4. WHILE the Phase is `fixIt`, WHEN the student activates the "consult" control, THE Mansion_App SHALL turn Connect_Mode on with the Consult_Edge Edge_Type (R-VIEW-15.1; the first clicked Node becomes `from` and the second becomes `to`, so the student clicks the Helper_Node second), and WHEN the add Edge Edit_Command of that connection is accepted, THE Mansion_App SHALL turn Connect_Mode off. The student can also leave Connect_Mode without a connection as in R-APP1-19.9, so that Stop_Robot and Cut_Key stay reachable after "consult".
5. WHEN the Edit_Callback reports `{ kind: "history", history }` during Fix It, THE Mansion_App SHALL derive the Action_Log from that History alone. A History stores Scenarios only (`{ past, present, future, limit }`) and no Edit_Commands, so THE Mansion_App SHALL walk the Scenario sequence `past[0]`, …, `past[past.length − 1]`, `present` in order and classify the difference between each pair of adjacent Scenarios into at most these Response_Operations: **Stop_Robot** when the stop mark of the Robot_Node (stored as decided in design.md) changes from not stopped to stopped; **Cut_Key** when a Key_Edge of the earlier Scenario is missing from the later one; **Consult** when a Consult_Edge whose `to` is a Helper_Node is in the later Scenario and not in the earlier one. Every other difference, including differences only in `position`, `rotation`, or `scale` (R-APP1-19.5), SHALL add no entry. When one pair holds more than one kind, the entries SHALL be added in the order Stop_Robot, Cut_Key, Consult.
6. WHEN the student undoes or redoes a step of Fix It, THE Mansion_App SHALL derive the Action_Log again as in criterion 5 from the reported History, so that an undone step leaves the Action_Log and a redone step returns to it. IF `past[0]` is not deeply equal to the night start state (the History limit of 100 dropped the oldest entries), THEN THE Mansion_App SHALL first classify the difference between the night start state and `past[0]` as in criterion 5 and SHALL put those entries before the entries of the walk. No change to `core/` is needed. This pair can span many dropped steps, so its entries take the fixed order Stop_Robot, Cut_Key, Consult of criterion 5 and lose the real order of those steps. Also, IF the dropped steps hold Response_Operations whose effects later steps took back, so that `past[0]` is deeply equal to the night start state again, THEN those dropped Response_Operations are missing from the Action_Log. These approximations are accepted, because they need more than 100 Fix It edits, which the three Response_Operations do not need.
7. THE Mansion_App SHALL build at run time one Check_Set with one Check_Item per Response_Operation that holds when its effect is in the Scenario: Robot_Node stopped; a Key_Edge removed, expressed as an `edgeCount` Condition over Key_Edges (Plain_Key and Bell_Key from the Robot_Node) with `max` N − 1, where N is the Key_Edge count of the night start state; and a Consult_Edge to a Helper_Node exists. The Mansion_App SHALL add that Check_Set to the Game_Rules to form a Built_Rules value validated as in R-APP1-02.8, because a Condition sees only the current Scenario. WHEN N is 0, the Key_Edge Check_Item SHALL be built as a Condition that never holds (decided in design.md).
8. WHILE the Phase is `fixIt`, THE Mansion_App SHALL show the three Response_Operations with their done or not-done state from the Check_Result of criterion 7, and one control that moves to Look Back.
9. WHEN the Phase changes to `fixIt`, THE Mansion_App SHALL replay the Night_Timeline up to and including its first damage step (the Timeline_Steps of every Robot_Job and the step of Step_Number 1, built with `createTimeline`) with the Core_View `startTimeline` function, so that the student sees where to act. WHEN the Core_View reports the end of this replay, THE Mansion_App SHALL first call `stopTimeline` (R-APP1-12.9) and SHALL then pass to `setEffects` the Damage_Kind Effect_Requests of the night (R-APP1-07.6) together with the current Fog_Kind Effect_Requests (R-APP1-08.2), so that the damage stays drawn during Fix It (decided at Q15). Without the `stopTimeline` call, the ended replay Timeline would stay set and the Core_View would ignore these Effect_Requests. Effect_Requests that the Mansion_App passes to `setEffects` while the replay runs are drawn only after this `stopTimeline` call.
10. IF the Edit_Callback reports `{ kind: "errors", context, errors, history? }` during Fix It, THEN THE Mansion_App SHALL leave the Action_Log unchanged; the Action_Log is built only from `kind: "history"` reports (criterion 5).

### Requirement 17: Response order check (R-APP1-17)

**User Story:** As a student, I want the game to check the order of my responses by simple before/after rules, so that I learn which step comes first when trouble happens.

#### Acceptance Criteria

1. THE Game_Data SHALL hold the Order_Rules, each naming two different Response_Operations A and B and meaning "A comes before B". The rules are decided in design.md (for example "Stop_Robot comes before Cut_Key", intent.md 4.6 step 4).
2. THE Mansion_App SHALL check the Action_Log against the Order_Rules with an App_Rule_Function that, for each Order_Rule, returns met when the first entry of A comes before the first entry of B in the Action_Log, not met when B comes first or A is missing while B is present, and not applicable when B is missing.
3. THE App_Rule_Function of criterion 2 SHALL read only the order of the Action_Log entries and the Order_Rules, and SHALL use no clock value or time stamp.
4. WHEN the Phase changes from `fixIt` to `lookBack`, THE Mansion_App SHALL store the Response_Result (R-APP1-16.7 and criterion 2) for display in Look Back.

### Requirement 18: Look Back phase (R-APP1-18)

**User Story:** As a student, I want to replay the night, see where the damage could have been stopped, and check my score, so that I can prepare again and do better.

#### Acceptance Criteria

1. WHILE the Phase is `lookBack`, THE Mansion_App SHALL set Edit_Mode to `view` and show the Score_Point and stars (R-APP1-10.5), the Attack_Card with the Precondition results of the night start state (R-APP1-05.6), and the Response_Result when Fix It took place.
2. WHILE the Phase is `lookBack`, WHEN the student activates the "replay" control, THE Mansion_App SHALL give the Core_View the History of the night start state and play the Night_Timeline again with `startTimeline`. WHEN the Core_View reports the end of this replay, THE Mansion_App SHALL call `stopTimeline` and pass the Look_Back_Effects of criterion 6 to `setEffects` again (R-APP1-12.9).
3. WHILE the Phase is `lookBack` and the Damage_Set of the night is not empty, THE Mansion_App SHALL mark, with Effect_Requests given by `setEffects` after the `stopTimeline` call of R-APP1-12.8, every traversed Edge of the Propagation_Result that is a Key_Edge as a place where a Bell_Key or a cut line would have stopped the damage, and SHALL mark in the Attack_Card every Precondition that held as a condition the student could break. The Effect_Kind of the traversed Key_Edge mark is decided in design.md.
4. WHILE the Phase is `lookBack`, THE Mansion_App SHALL show one "prepare again" control that moves to `prepare` as in R-APP1-12.5.
5. THE Mansion_App SHALL show no technical term (for example "prompt injection", "excessive agency", "hallucination") and no OWASP item in any Phase; such terms belong to the field guide (Should; intent.md 4.1).
6. WHEN the Phase changes to `lookBack`, THE Mansion_App SHALL, in this order, call `stopTimeline` (R-APP1-12.8), give the Core_View with `setHistory` the `history` of the result of `createHistory(<night start state>, 100)` (an `ok: false` result handled as in R-APP1-16.1), and then pass the Look_Back_Effects to `setEffects`. The Look_Back_Effects are: the Effect_Requests of criterion 3 (when the Damage_Set of the night is not empty); WHEN the Attack_Verdict of the night is `true`, the Bell_Stop_Kind Effect_Requests of R-APP1-07.4 for the night start state, also when the Damage_Set is empty (no Bell_Stop_Kind Effect_Request when the Attack_Verdict is `false`); and the Fog_Kind Effect_Requests of R-APP1-08.2 for the night start state (where Fallback_F1 is not in effect). Reason: the Core_View computes the Visible_Set from `history.present` (`core/view/scene/fog-volume.tsx`, `core/view/scene/edge-line.tsx`), and `drawableEffects` (`core/view/helpers/effects-view.ts`) drops an Effect_Request whose target is not in the Visible_Set, so with the Fix It end state still set, the marks on Key_Edges cut in Fix It would not be drawn, and the board would disagree with the Attack_Card and the Score_Point of the night start state. The Fix It end state is not needed after this call: the Response_Result is stored before it (R-APP1-17.4), and the retry (R-APP1-12.5) and the Score_Point (R-APP1-10.1) use the night start state.

### Requirement 19: Edit mode, undo and redo (R-APP1-19)

**User Story:** As a student, I want to undo and redo every change I make while preparing or fixing, so that I can try ideas without fear.

#### Acceptance Criteria

1. WHILE the Phase is `prepare` or `fixIt`, THE Mansion_App SHALL show an undo control and a redo control that call the Core_View `undo` and `redo` functions.
2. WHILE the Phase is `sample`, `ghostNight`, or `lookBack`, THE Mansion_App SHALL set Edit_Mode to `view` and SHALL show the undo and redo controls as disabled.
3. WHEN the Phase changes, THE Mansion_App SHALL turn Connect_Mode off.
4. THE Mansion_App SHALL keep no edit state of its own besides the History given by the Edit_Callback, the night start state, and the Action_Log.
5. THE Mansion_App SHALL treat moving, rotating, and scaling Nodes as visual only: no judgement of this spec SHALL depend on `position`, `rotation`, or `scale` (intent.md 3.3; R-RULES-03.7; decided at Q6). Undo and the retry of R-APP1-12.5 and R-APP1-12.6 restore the earlier `scale`.
6. THE Mansion_App SHALL issue no Edit_Command that changes the `zone` of a Node, so that the Ghost_View Visibility_Filter and every Precondition that selects by Zone see the Zones of the Preset_Mansion. A core-view drag changes only `position.x` and `position.z` (`dragCommand` in `core/view/helpers/gesture-commands.ts`) and never `zone`, so a Node dragged outside its Floor footprint keeps its Zone.
7. THE Mansion_App SHALL issue a remove Edge Edit_Command only for a Key_Edge (R-APP1-04.5, R-APP1-16.3), and SHALL offer no control that removes a Read_Edge, a Cite_Edge, or a Consult_Edge. The Core_View itself makes no remove Edit_Command: its Gestures make only update Node Edit_Commands of `position`, `rotation`, or `scale` and, in Connect_Mode, add Edge Edit_Commands (`core/view/helpers/gesture-commands.ts`); the "Remove selected edge" button exists only in `core/view/demo/`, which the Mansion_App does not import (R-APP1-21.1). A Cite_Edge or Consult_Edge added by mistake is taken back only with undo. A Dont_Read_Mark that design.md stores on a Read_Edge SHALL use an update Edge Edit_Command, not a remove.
8. THE Game_Rules and the Action_Log SHALL judge a Cite_Edge only when its `from` is an Answer_Node and its `to` is a Source_Node (R-APP1-08.1), and a Consult_Edge only when its `to` is a Helper_Node (R-APP1-16.5, R-APP1-16.7), and SHALL list no Cite_Edge or Consult_Edge Edge_Type in `propagation.pass` (R-APP1-04.2), so that such an Edge between other Nodes changes no judgement. Reason: Connect_Mode connects any two different Nodes with the Edge_Type the Mansion_App set and checks no Node_Type (`connectClick` in `core/view/helpers/view-state.ts`, `connectCommand` in `core/view/helpers/gesture-commands.ts`).
9. WHILE the Phase is `prepare` or `fixIt` and Connect_Mode is on, THE Mansion_App SHALL show one enabled "cancel" control, and WHEN the student activates that control or any enabled control that starts another operation (a Key_Choice, "don't read", "stop the robot", or "cut the key line"), THE Mansion_App SHALL call the Core_View `connectOff` function before that operation. `connectOn` keeps the Selection it finds (`connectOn` in `core/view/helpers/view-state.ts`), but no new Node or Edge can be selected while Connect_Mode is on, so the "cancel" control is the way back to selecting. Reason: while Connect_Mode is on, the Core_View ignores every Node and Edge selection (`select` in `core/view/helpers/view-state.ts` keeps the Selection unchanged when `connect` is not `null`, and an Edge click is an empty click, `edgeClickAction` in `core/view/helpers/connect-ui.ts`), and an empty click clears the Selection and the pending first Node but leaves Connect_Mode on (`emptyClick` in `core/view/scene/view-store.ts`), so without `connectOff` the student could not select the Robot_Node or a Key_Edge for another operation.

### Requirement 20: Loop time and first minute (R-APP1-20)

**User Story:** As a judge, I want one full loop to take 60–90 seconds, so that I can try the game within the judging time.

#### Acceptance Criteria

1. THE View_Settings and the Game_Data SHALL set the Step_Duration, the number of Robot_Jobs, and the propagation length of the Preset_Mansion so that the automatic playback in Sample (R-APP1-13.4), in Ghost Night (R-APP1-15.1), and in Fix It (R-APP1-16.9) each take at most 15 seconds on the Reference_Machine, and the three together take at most 35 seconds. The Look Back replay (R-APP1-18.2) is started only by the student and is not on the click path of criterion 2.
2. THE Mansion_App SHALL let a person who knows one winning set of Prepare changes (R-APP1-14.6) go from opening `/ghost-mansion/` to the Look Back phase with at most 12 control activations or clicks, not counting camera moves. design.md lists that click path, and the winning path of R-APP1-38 takes 10 control activations (W8).
3. WHEN a person follows the click path of criterion 2 on the Public_URL, the time from opening the page to the Look Back phase SHALL be at most 90 seconds, checked by a human at the verification gate and recorded in `docs/decision-log.md`. Only the 90-second upper bound is pass/fail; 60 seconds is a guide for the intended length (intent.md 4.2) and a shorter time does not fail.

### Requirement 21: Determinism, rules decide, and boundary (R-APP1-21)

**User Story:** As the developer, I want every game result to come from rules over data and the App to use the core only through its public interfaces, so that results are repeatable and the core stays generic.

#### Acceptance Criteria

1. THE Mansion_App SHALL import from `core/` only symbols that non-test source files of `core/model/` and `core/view/` export (as in R-VIEW-01.3), and SHALL import no `*.test.ts` file and no file under `core/view/demo/`.
2. THE Repository SHALL contain no change to any file under `core/` made by the tasks of this spec, and no App_Specific_Name under `core/` (R-GRAPH-10.2, R-VIEW-01.6). The existing name test of R-FND-10.15 checks the second part.
3. THE Mansion_App SHALL decide the Attack_Verdict, the Damage_Set, the Damage_Score, the Convenience_Score, the stars, the Plausible_Ghost fog, and the Response_Result only by the Rule_Engine and App_Rule_Functions, from the current Scenario and the Game_Data.
4. WHEN any judgement function of criterion 3 is called twice with deeply equal arguments, THE Mansion_App SHALL return deeply equal results (intent.md 10.6 "same input → same result").
5. THE Mansion_App SHALL contain no AI_Adapter call, no LLM client, no AI package, and no network request in any judgement path. The Robot SHALL run on rules only.
6. THE Repository SHALL place each test of the Mansion_App next to its source as `<base name>.test.ts`. Tests of App_Rule_Functions and Game_Data SHALL run under Vitest in a Node environment with no browser or DOM emulation.
7. THE Mansion_App SHALL keep every Ghost Mansion name (ghost, robot, mansion, key, and the like) in files under `apps/ghost-mansion/`, and SHALL give the core these names only as Identifiers inside Game_Data.

### Requirement 22: UI text (R-APP1-22)

**User Story:** As an English-speaking judge, I want the whole game in English, so that I can play without translation.

#### Acceptance Criteria

1. THE Mansion_App SHALL store every text shown to a person (UI labels, instructions, Phase names, Attack_Card texts, Robot_Job labels, incident text, Game_Data labels) as a Localized_Text `{ en, ja }` with a non-empty `en` value.
2. THE Mansion_App SHALL show the `en` value of every Localized_Text (tech.md "English by default"). A JA/EN switch is Should and is not built.
3. THE Mansion_App SHALL draw every text as plain text and never as HTML (S-VIEW-2).

### Requirement 23: Fallback variants (R-APP1-23)

**User Story:** As the developer, I want the fallbacks of intent.md ch. 7 written as switches of this spec, so that I can narrow the scope without rewriting the requirements.

The human decided on 2026-11-23 not to apply Fallback_F1 or Fallback_F2 (decided at Q2, recorded in `docs/decision-log.md`). Both switches are off by default.

#### Acceptance Criteria

1. WHERE Fallback_F1 is in effect, THE Mansion_App SHALL build no Plausible_Ghost Node_Rule, Effect_Rule, Answer_Node, Source_Node, or Cite_Edge control, and R-APP1-03.5 and R-APP1-08 SHALL not apply.
2. WHERE Fallback_F2 is in effect, Fallback_F1 SHALL also be in effect, THE Game_Data SHALL hold three Robot_Jobs (R-APP1-09.2), and damage SHALL spread one step only (R-APP1-07.5).
3. THE Mansion_App SHALL build with Fallback_F1 and Fallback_F2 off, as recorded in `docs/decision-log.md` on 2026-11-23.
4. WHEN the human later decides to turn on a fallback, THE Repository SHALL contain one more line in `docs/decision-log.md` that names the fallback and its date (intent.md ch. 7).

## PBT properties

These properties come from intent.md 10.6. The five core properties are covered by `core-graph` (P-GRAPH-1, P-GRAPH-3, P-GRAPH-4) and `core-rules` (P-RULES-1 to P-RULES-3). This spec adds App-level properties over the Game_Rules, the App_Rule_Functions, and the bundled Preset_Mansion, all testable without rendering. Each property runs at least 100 generated cases with fast-check, and each test name contains its property ID (as in R-FND-10.5).

Generators produce variants of the bundled Preset_Mansion: every combination or random subset of Key_Choices (Plain_Key, Bell_Key, No_Line) for its Key_Edges, with and without Dont_Read_Marks, with and without Stop_Robot, with and without Cite_Edges and Consult_Edges, and with random `position`, `rotation`, and `scale` values; random Action_Logs over the three Response_Operations (with repeats and missing operations); random Order_Rule lists; random Score_Points within the range the Preset_Mansion can produce; and random sequences of Phase actions.

- **P-APP1-1 (same input → same result).** FOR ALL mansion variants, Action_Logs, and Phase states, computing the Attack_Verdict, the Damage_Set, the Damage_Score, the Convenience_Score, the stars, the fog Effect_Requests, the Response_Result, and the next Phase state twice on deep copies SHALL give deeply equal results, and SHALL leave every argument unchanged. (R-APP1-21.4, R-APP1-06.6, R-APP1-10.6)
- **P-APP1-2 (safer keys never increase damage).** FOR ALL mansion variants, changing any Key_Edge from Plain_Key to Bell_Key, or removing any Key_Edge, SHALL never add a Node to the Damage_Set and SHALL never increase the Damage_Score. (R-APP1-04.1, R-APP1-07.1, R-APP1-07.2; builds on P-RULES-2 and P-RULES-3, with Importance ≥ 0)
- **P-APP1-3 (fewer keys never increase convenience).** FOR ALL mansion variants, changing any Key_Edge from Plain_Key to Bell_Key, or removing any Key_Edge, SHALL never increase the Convenience_Score, and removing every Key_Edge SHALL give a Convenience_Score of 0. (R-APP1-09.4, R-APP1-09.5)
- **P-APP1-4 (star table is total and monotone).** FOR ALL Score_Points in range, the Star_Table lookup SHALL return exactly one star count in the range of design.md; lowering the Damage_Score with the same Convenience_Score, or raising the Convenience_Score with the same Damage_Score, SHALL never lower the stars; and no Score_Point with Convenience_Score 0 SHALL get the highest star count. (R-APP1-10.2 to R-APP1-10.4)
- **P-APP1-5 (attack needs every precondition).** FOR ALL mansion variants, the Attack_Verdict SHALL equal the conjunction of the Precondition results; when the Attack_Verdict is `false` the Ghost Night Damage_Set SHALL be empty; a Stop_Robot, or a Dont_Read_Mark on every Text_Node with a Hidden_Text, SHALL make the Attack_Verdict `false`. (R-APP1-06.1 to R-APP1-06.4, R-APP1-07.3)
- **P-APP1-6 (transforms do not change judgements).** FOR ALL mansion variants, changing the `position`, `rotation`, or `scale` of any Node SHALL leave every result of P-APP1-1 deeply equal. (R-APP1-03.7, R-APP1-19.5)
- **P-APP1-7 (order check agrees with a reference model).** FOR ALL Action_Logs and Order_Rules, the order App_Rule_Function SHALL return, for each Order_Rule, the value of a simple reference implementation of R-APP1-17.2; appending an operation that is already in the Action_Log SHALL change no result; and the result SHALL depend only on the order of the entries. (R-APP1-17.2, R-APP1-17.3)
- **P-APP1-8 (phase flow).** FOR ALL sequences of Phase actions from the initial state, every reached Phase state SHALL be one of the five Phases, every move SHALL be one allowed by R-APP1-12.1, `fixIt` SHALL be reached only from `ghostNight` with a non-empty Damage_Set, and a disallowed action SHALL leave the state unchanged. (R-APP1-12.1, R-APP1-12.2, R-APP1-12.7)
- **P-APP1-9 (sample mansion derivation).** FOR ALL mansion variants, the derived Sample_Mansion SHALL have every Key_Edge of type Plain_Key, SHALL differ from its input only in Key_Edge types, and deriving again from the Sample_Mansion SHALL give a deeply equal Scenario (idempotence). (R-APP1-13.2)
- **P-APP1-10 (plausible ghost fog).** WHERE Fallback_F1 is not in effect, FOR ALL mansion variants, the Fog_Kind Effect_Requests SHALL target exactly the Answer_Nodes that have no Cite_Edge to a Source_Node; and adding or removing a Cite_Edge (which changes the fog) SHALL leave the Damage_Score, the Score_Point, and the stars unchanged whenever the Key_Edges, Dont_Read_Marks, and stop mark are unchanged. (R-APP1-08.1, R-APP1-08.2, R-APP1-07.2)
- **P-APP1-11 (night timeline shape; amended by Q29 and Q30).** FOR ALL mansion variants, the Night_Timeline SHALL hold one step per Robot_Job in order, then one step per Text_Node the Robot reads that no Robot_Job reads, then damage steps only when the Attack_Verdict is `true`; the bell-stop requests SHALL lie only on the last step that reads a letter; each step that reads a Hidden_Text letter SHALL show the hidden-command line exactly when the Attack_Verdict is `true`; across the damage steps every Node of the Damage_Set SHALL appear exactly once in a Damage_Kind Effect_Request, and the Robot_Node SHALL appear in no Damage_Kind Effect_Request (also for the effects of R-APP1-07.6). (R-APP1-15.2, R-APP1-07.6)
- **P-APP1-12 (action log from history).** FOR ALL sequences of at most 100 Fix It Edit_Commands (Response_Operations mixed with moves, rotations, and scalings of Nodes) applied to a History made by `createHistory(<night start state>, 100)`, followed by random undo and redo, the Action_Log derived by R-APP1-16.5 and R-APP1-16.6 SHALL equal the Response_Operations that appear as Scenario differences (R-APP1-16.5) among the applied steps that are still in `past` or `present`, in order; a step that makes no such difference (for example Stop_Robot on a Robot_Node that is already stopped) and moves, rotations, and scalings SHALL add no entry. (R-APP1-16.1, R-APP1-16.5, R-APP1-16.6)

Example tests cover the bundled Game_Data (R-APP1-02.5, R-APP1-02.6, R-APP1-02.8, R-APP1-02.9, R-APP1-03.6, R-APP1-13.5, R-APP1-14.6), the Hidden_Text limits (R-APP1-05.4), the run-time Key_Edge Check_Item for N = 0 and N ≥ 1 (R-APP1-16.7), the Action_Log when more than 100 Fix It steps drop the oldest `past` entries (R-APP1-16.6), the unchanged Action_Log after an `errors` report (R-APP1-16.10), the Fix It replay Timeline that ends at the first damage step (R-APP1-16.9), the `createHistory` failure path (R-APP1-16.1), no Bell_Stop_Kind Effect_Request when the Attack_Verdict is `false` (R-APP1-07.4), the order of Core_View calls on a Phase change and on a replay end, with `stopTimeline` first (R-APP1-12.8, R-APP1-12.9; tested with a recording stub of the Core_View handle), including the change to `lookBack` as `stopTimeline`, then `setHistory` with the night start state, then `setEffects` with the Look_Back_Effects (R-APP1-18.6), and the Look_Back_Effects with and without Bell_Stop_Kind Effect_Requests for an Attack_Verdict of `true` (also with an empty Damage_Set) and `false` (R-APP1-18.6), and the `connectOff` call of the "cancel" control (R-APP1-19.9). The 3D behaviour, the click path, and the loop time (R-APP1-01, R-APP1-11, R-APP1-15.4, R-APP1-20.3) are checked by a human on the Public_URL at the verification gate.

## Safety

Follows `safety.md` (intent.md ch. 9). The `reviewer` agent checks every rule here before plan approval and before the verification gate.

- **S-APP1-1 (abstract attacks only).** THE Mansion_App SHALL show the attack only as the abstract Attack_Card of R-APP1-05. No file under `apps/ghost-mansion/` SHALL contain code, commands, or text that would work as a real attack, including the Hidden_Text, which is a fixed short phrase that only makes sense inside the game (R-APP1-05.4, R-APP1-05.5).
- **S-APP1-2 (teach spotting and stopping).** THE Mansion_App SHALL teach how to spot and stop the attack (keys, bell keys, cutting lines, not reading, stopping the robot, consulting a person) and SHALL show no attack steps. The student acts as the ghost only in the Sample phase, against the game's own Sample_Mansion (R-APP1-13.6).
- **S-APP1-3 (robot on rules).** THE Robot SHALL run on the Game_Rules and App_Rule_Functions only, never on a real LLM, and no AI_Adapter SHALL be called in this spec (R-APP1-21.5).
- **S-APP1-4 (no voice or deepfake).** This spec builds no voice node. The Mimic Ghost is Should and out of scope; no real voice clone or deepfake is made.
- **S-APP1-5 (no personal data, no login).** THE Mansion_App SHALL collect no personal information, SHALL require no login, SHALL ask for no name or text input about the student, and SHALL store nothing in the browser (no cookies, local storage, or IndexedDB).
- **S-APP1-6 (fictional material).** Every Node text, icon, and image in the Game_Data SHALL be fictional or made by the developer (R-APP1-03.8).
- **S-APP1-7 (claims and sources).** The Must scope shows no OWASP mapping and no competitor claim in the UI (R-APP1-18.5). IF the README, the demo text, or any later document of this App maps a ghost to OWASP, THEN it SHALL name the version (OWASP Top 10 for LLM Applications 2025, intent.md 4.9) with its source URL and check date, and SHALL describe the Mimic Ghost separately from the OWASP items. Before submission, the OWASP version and item numbers SHALL be re-checked against the official OWASP source (intent.md 4.9).
- **S-APP1-8 (static site).** THE Mansion_App SHALL run as a static site with no backend and SHALL make no network request to another origin (R-APP1-01.4).

## Open questions

### 決定済み

- **Q1 判定の一部をアプリ側の関数で行うこと**（決定済み 2026-11-23）：2軸評価の式、⭐の表引き、対処の順番の判定は、Rule_Engine の結果を入力にした決定論的なアプリ側の純関数（App_Rule_Function）で行います。core は変更しません。
- **Q2 11/23 の撤退ライン**（決定済み 2026-11-23、decision-log に記録済み）：F1・F2 は適用しません。理由：日程は後で取り戻せると人が判断したため。まことしやかおばけは Must のままです。R-APP1-23 の切り替えは残し、既定はオフです。
- **Q3 難しさの段階**（決定済み 2026-11-23、decision-log に記録済み）：Must は1段階だけです（Must_Level：初級の部屋数3〜4に、連鎖攻撃とまことしやかおばけの2体、対処3つを組み合わせたもの）。初級と中級に分けるのは Should です。
- **Q5 ルール定義などの保存場所**（決定済み 2026-11-23）：`apps/ghost-mansion/rules/` に JSON で置き、起動時と example test（R-APP1-02.5）で検証します。Schema_Sensor は変えません。
- **Q6 gizmo とドラッグを止められない**（決定済み 2026-11-23）：そのまま受け入れます。拡縮・回転は見た目だけで、判定は Importance だけを読みます。元に戻す（undo）とやり直し（R-APP1-12.5、12.6）で元の大きさに戻ります。回避策の要件は置きません。
- **Q4 英語名**（決定済み 2026-11-23）：Hidden-Command Ghost、Key-Thief Ghost、Plausible Ghost、各 Phase の英語名は仮訳のまま使います。
- **Q7 「読ませない」印とロボ停止の表し方**（決定済み 2026-11-23）：既定の方針を承認。「読ませない」印は Node_Type か Edge_Type の変更、ロボ停止は Robot_Node の数値属性（attribute 条件で判定）で表し、詳細は design.md で決めます。core は変更しません。「読ませない」印は Must に含めます。
- **Q8 霧と評価**（決定済み 2026-11-23）：霧のかかった答えの数は被害の軸に加えません。霧は表示だけで、Damage_Score は Damage_Set の Importance の合計だけです（Score_Point と⭐も霧で変わりません）。
- **Q9 ととのえる中の表示**（決定済み 2026-11-23）：ととのえる中は便利さと「だまされた場合の被害」を常に表示し、前提条件の成否はみほんとふりかえりでだけ表示します（R-APP1-09.6）。
- **Q10 再挑戦のときの屋敷**（決定済み 2026-11-23）：「ととのえ直す」はおばけの夜を始めた時点の屋敷に戻し、たいじする中の変更は捨てます。プリセットからやり直すボタンも置きます（R-APP1-12.5、12.6）。
- **Q11 みほんの操作**（決定済み 2026-11-23）：生徒が「次へ」を押すたびに前提条件が1つずつ満たされ、最後に被害の広がりを再生します。生徒が自分で攻撃を置く操作は作りません（R-APP1-13.3）。
- **Q12 写真の背景の手がかり**（決定済み 2026-11-23）：Must は隠れ文字だけです。写真の手がかりは入れません。
- **Q13 相談の線の始点**（決定済み 2026-11-23）：終点が大人・友達ノードであれば始点は問いません（R-APP1-16.5、19.8）。
- **Q14 1周の時間の確認方法**（決定済み 2026-11-23）：design.md のクリック手順に沿って人が公開URLで計測し、decision-log に記録します。合否は90秒以内だけで、60秒は目安です（R-APP1-20.3）。
- **Q15 たいじする（Fix It）で Timeline を使う**（決定済み 2026-11-23、decision-log に記録済み）：たいじするに入ったとき、おばけの夜の Night_Timeline を最初の被害ステップまで `startTimeline` で再生し、どこで手を打てばよいかを見せます（R-APP1-16.9）。

### コードで確認済み（未決にしない）

レビューで未確認とされた点は、core のコードで確かめて本文に書きました。
- ドラッグは Node の `zone` を変えません（`dragCommand` は `position.x`・`position.z` だけを変える）。ゴースト視点の見え方と Zone で選ぶ前提条件は、ドラッグで変わりません（R-APP1-19.6）。
- Node_Selector は、欠けた項目はすべての Node に当たり、空の `ids` リストはどの Node にも当たりません（`matchSelector`）。被害の合計は R-APP1-07.2 のとおりです。
- つなぐモードでは、1つ目にクリックした Node が `from`、2つ目が `to` になります（`connectClick`）。R-APP1-08.3 と R-APP1-16.4 に書きました。つなぐモードは Node_Type を確かめないので、どの2つの Node でもつなげます。判定側で始点・終点の種類を見ます（R-APP1-19.8）。
- Timeline が Core_View に設定されている間は、再生が終わった後（status `ended`）も、`shownEffects` は Timeline の効果だけを描き、`setEffects` で渡した効果を無視します。Timeline を外すのは `stopTimeline` だけで、`setHistory` は外しません。そのため Phase が変わるときと、たいじする・ふりかえりの再生が終わったときに `stopTimeline` を呼びます（R-APP1-12.8、12.9）。
- `propagate` の `stopped` には、到達した Node から出る止める種類の Edge がすべて入ります。ロボ（起点）は常に到達しているので、ロボから出るベル鍵は常に Stopped_Edge です。そのため「ベル鍵が止めた」表示は攻撃が成立したときだけにします（R-APP1-07.4）。
- Theme の効果スタイルは `fog` しかありません（`effectStyleSchema`）。Highlight_Kind と Bell_Stop_Kind は、Damage_Kind と同じく `fog` スタイルを別の色で使います。
- core-view の操作（Gesture）が作るのは、Node の位置・回転・拡縮の更新と、つなぐモードでの Edge 追加だけです。Edge を消す操作は core-view にはなく、「選んだ線を消す」ボタンは `core/view/demo/` にしかありません。Edge を消すのはアプリの操作だけで、消せるのは鍵の線だけにします（R-APP1-19.7）。

### 未決

なし（2026-12-02 の Amendment で出た未決は、末尾の「Amendment 2026-12-02」内の Open questions に書きました）

---

# Amendment 2026-12-02 (UI restructure and visual mansion)

**Status: 承認内容を反映（2026-12-02）。作る範囲、延期、変更表の扱いは「方針3による範囲変更」節による。文書の承認は人が行う。** Human decisions taken into this text (copied to `docs/decision-log.md` on 2026-12-02):
- **Q21 (2026-12-02):** Ghost Night stops at its end, shows the Night_Result, and moves on only when the student activates `continueNight` (R-APP1-26, R-APP1-31.5).
- **Q22 (2026-12-02):** "don't read" is offered only for a Robot_Read_Text_Node (R-APP1-27.2).
- **Q16 (2026-12-02, revised the same day):** option B was Must (R-APP1-38); decision 1a of 2026-12-02 moved it to stage 2 (see the 方針3 section), so only 38.4 and 38.5 stay in stage 1. Option D is Should (R-APP1-41). **Options C (the bell decision during the night) and E (Fix It always experienced) are NOT done in this submission.** They are cut because the submission is on 2026-12-04 and staying submittable comes first (00-scope). Their requirements are listed in "Deferred (not in this submission)" with a heading and one reason each. Option A was already included (R-APP1-25, R-APP1-28).
- **Q18 (2026-12-02):** the click limit of R-APP1-20.2 stays **12**. Because C and E are cut, the click path gains only `continueNight`; `toLookBack` of Fix It already exists. design.md counts the path.
- **Priority (2026-12-02):** Must (stage 1): R-APP1-24 to R-APP1-32, R-APP1-36, R-APP1-37, R-APP1-38.4, R-APP1-38.5, and R-APP1-43 for the Ghost Night replay (decisions 1a and 3a of 2026-12-02; the other replays and the rest of R-APP1-38 are stage 2). Should, after stage 1 is published and the human has passed its gate, in this order: R-APP1-41, R-APP1-33, R-APP1-34, R-APP1-35. If time is short, cut from the back: R-APP1-35, then R-APP1-34, then R-APP1-33, then R-APP1-41.
- The human gave **no submission date** for this amendment other than the deadline of 2026-12-04 (intent.md ch. 1). This document gives priorities and a cut order ("Must size check"); the effort is estimated in `tasks.md`.

Nothing in this amendment is built. design.md is approved and is the design of this amendment. Q29 (A) and Q30 (B) were decided on 2026-12-02 and are applied in this text, in the table "Changed existing requirements", and in design.md ("Amendment 2026-12-02: A and B"). tasks.md has the plan of this amendment at its end (section "Amendment 2026-12-02 tasks"), and it waits for the human's approval.

## Amendment background

After the public release, the human said that the game "does not show what to do", "is not fun as a game", and that "the UI is a maze: there are only panels and the structure is unclear". Observed state: the Core_View fills the left 65 % of the page and a tall panel fills the right 35 %; the panel stacks a guide bubble, a five-step progress bar, the Phase name, two numbers, a note, two view buttons, about twelve operation buttons (enabled and disabled mixed), and a back link. The 3D scene shows flat coloured cards, thin lines, concentric rings, and labels too small to read.

The human chose two directions and asked for both:
- **Direction 1 (screen re-layout):** the 3D scene fills the screen; the tall panel is removed; a top bar shows the current step, a one-sentence goal, and the five steps; one primary button sits at the bottom; a small action card appears near a selected key or letter; the night result is one screen; Prepare shows what each key change does to convenience and damage; the three-star condition is shown; modes (connect, playing) are visible; automatic view switches give a reason.
- **Direction 2 (the mansion as a picture):** rooms, robot, and letters get simple solid shapes and large readable text; the robot visibly moves toward rooms during the night replay; visual work has a time limit.

The human also asked whether the game itself could be more fun: the three-star answer was one click ("don't read" on one letter); a failed attack skipped Fix It; Sample was three "next" clicks; Ghost Night was only watching. On 2026-12-02 the human first took four options (Q16), then cut two of them for this submission because of the schedule: **B** three stars need a combination (R-APP1-38, Must) and **D** the student guesses the next attack condition in Sample (R-APP1-41, Should) stay; **C** the student decides at each bell key during the night and **E** Fix It is always experienced are deferred (see "Deferred (not in this submission)"). Reviewer findings add the recovery from a failed replay (R-APP1-43).

## Amendment rules

- **Display text is Localized_Text.** Every display text that a pure function of this amendment returns (Hint_Line, View_Reason, Delta_Chip text, Star_Goal text, Night_Result lines) is a Localized_Text `{ en, ja }`; `ja` may be absent. `ui.ts` shows `en` (R-APP1-22).
- **Replay running** means one of: the Sample damage replay (R-APP1-13.4), the Night_Timeline, the Fix It replay (R-APP1-16.9), or the Look Back replay (R-APP1-18.2). `GameViewState` carries this as one value, and `primaryAction`, `cardFor`, `modeOf`, and `editModeOf` read it. A replay that ended by an error (Replay_Error_End, R-APP1-43) is not running.
- This amendment adds R-APP1-24 to R-APP1-38, R-APP1-41, and R-APP1-43; P-APP1-13 to P-APP1-20, P-APP1-23, and P-APP1-24; and S-APP1-9 to S-APP1-11. The numbers R-APP1-39, R-APP1-40, R-APP1-42, P-APP1-21, and P-APP1-22 belong to the deferred options C and E; they are kept free and not reused ("Deferred (not in this submission)"). No existing ID is reused. Existing requirements that this amendment changes are listed in "Changed existing requirements"; every other existing requirement stays as approved.
- **Logic stays unchanged except for Game_Data.** The Attack_Verdict test, the Damage_Set, the Damage_Score and Convenience_Score formulas, the Star_Table lookup function, the Order_Rules, the Attack_Card, the Game_Rules, and the Phase_Machine are not changed (R-APP1-05, R-APP1-06, R-APP1-07, R-APP1-08, R-APP1-09, R-APP1-12.1, R-APP1-15.5 as to the Phase move, R-APP1-17). The only change that touches a judgement is option B: the **Game_Data values** change, namely the contents of the Preset_Mansion (two Text_Nodes with a Hidden_Text, W7, so that R-APP1-38 holds; decided in design.md). The Star_Table is not changed. It changes the existing requirements R-APP1-03.4, R-APP1-06.4, and R-APP1-14.6, and the reading of P-APP1-5 (see "Changed existing requirements"). Option D (R-APP1-41) asks the student to guess in Sample and changes no judgement. The same input still gives the same result (P-APP1-1). Everything else in this amendment adds only pure functions that read those results and `GameViewState` and give display data.
- `ui.ts` stays a view of `GameViewState` that calls `act` (existing design.md "UI"). New display data is computed by pure App_Rule_Functions under `apps/ghost-mansion/` and is carried by `GameViewState`; `ui.ts` makes no decision.
- `core/` is not changed. Wishes that need a change to `core/` are in "Amendment open questions" (Q17) and are not requirements.
- Priority: **Must (stage 1)** = needed for the submission: R-APP1-24 to R-APP1-32, R-APP1-36, R-APP1-37, R-APP1-38.4, R-APP1-38.5, and R-APP1-43 for the Ghost Night replay (decisions 1a and 3a of 2026-12-02; the rest of R-APP1-38 and the other replays are stage 2). **Should** = done only after stage 1 is published on the Public_URL and the human has passed its verification gate, in this order: R-APP1-41 (D), R-APP1-33 (the robot moves), R-APP1-34 (solid shapes), R-APP1-35 (smooth motion). If time is short, cut from the back: R-APP1-35, then R-APP1-34, then R-APP1-33, then R-APP1-41. The existing rule "do not start Vibe polishing until all Must items are done" (product.md) applies. The same order is in "Must size check".

## Amendment glossary

- **Stage_Layout**: the page layout of the Mansion_App: the Core_View host fills the whole browser viewport, and every other element is an overlay on it.
- **Overlay**: an HTML element drawn above the Core_View host with `position` fixed or absolute. Pointer events pass through the empty parts of an Overlay to the Core_View.
- **Top_Bar**: the Overlay at the top edge that holds the Step_Strip, the current Phase name, the Goal_Line, the Hint_Line, and the links of R-APP1-24.4.
- **Step_Strip**: five marks, one per Phase in the order of intent.md 4.2, with the current Phase and the finished Phases distinguished.
- **Goal_Line**: one English sentence per Phase that says what the student is trying to achieve in that Phase. It is a Localized_Text constant in `text.ts`, one per Phase (W6).
- **Hint_Line**: one short sentence that says what to do next, chosen by a pure function from `GameViewState` (the role of the guide bubble today).
- **Primary_Action**: the one large button at the bottom centre. It is the control that moves the game forward in the current state, chosen by the pure function `primaryAction`.
- **Toolbar**: the Overlay that holds the undo and redo controls (the tool buttons of R-APP1-46). The back link, the view links, and the "start over" link are Top_Bar links, not buttons (R-APP1-24.4, decided 2026-12-02).
- **Action_Card**: the small Overlay that offers the operations that apply to the current Selection (a Key_Edge, a Text_Node, an Answer_Node, or the Robot_Node), chosen by the pure function `cardFor`.
- **Card_Anchor**: the screen point near which the Action_Card is drawn (R-APP1-27.3).
- **Fix_It_Checklist**: the Overlay in Fix It that lists the three Response_Operations with their done or not-done state (R-APP1-16.8) and holds the "consult" button. WHILE a replay runs, its "consult" button is disabled (R-APP1-29.5).
- **Night_Result**: the one Overlay shown at the end of Ghost Night, before the Phase moves (R-APP1-31.5). It differs from the Result_Screen, which is shown in Look Back.
- **Robot_Read_Text_Node**: a Text_Node that is the `to` of a Read_Edge whose `from` is the Robot_Node, in the current Scenario (R-APP1-27.2).
- **editModeOf**: the pure function `editModeOf(state)` that returns `view` or `edit` for the Edit_Mode the Mansion_App sets: `view` in `sample`, `ghostNight`, `lookBack`, and whenever a replay is running; `edit` in `prepare` and `fixIt` when no replay is running.
- **Mode_Badge**: the Overlay that names the current interaction mode: `look`, `edit`, `connect`, or `playing`, chosen by the pure function `modeOf`.
- **Delta_Chip**: the small Overlay in Prepare that shows the change of the Convenience_Score and of the damage of the Expected_Score_Point (W1) caused by the last accepted change (R-APP1-28).
- **Star_Goal**: the display text of the condition for a number of stars, computed from the Star_Table by the pure function `starGoal` (R-APP1-28.3).
- **Expected_Score_Point**: the pair `{ convenience, damage }` shown in Prepare (R-APP1-28.1, W1). `convenience` is the Convenience_Score, and `damage` is the Damage_Score that `judgeNight` would give on the current Scenario (0 when the Attack_Verdict is `false`).
- **Stop_Place**: a Node behind a Stopped_Edge (R-APP1-07.4) that is not in the Damage_Set. The Night_Result lists the Stop_Places (R-APP1-31.5, W3).
- **View_Reason**: one English sentence that says why the current ViewPreset is shown, chosen by the pure function `viewReason` (R-APP1-30).
- **Result_Screen**: the one Overlay of Look Back that holds the stars, the score chart, the Attack_Card results, the Response_Result, and the "replay" and "prepare again" controls (R-APP1-31).
- **Label_Node**: a Node of the Node_Type `label` that holds only a short name text on its front Face, no Edge, and no Numeric_Attribute, and whose `metadata` holds `labelOf`: the Identifier of the Node it names. It names a Node whose Theme style is solid (R-APP1-34). It is Game_Data and takes no part in any judgement.
- **Robot_Hop** (Should): the change of the Robot_Node `position` (and of its Label_Node, if any) to a point beside the Node of the current Robot_Job, made by the Mansion_App with `setHistory` at each Timeline step of a replay (R-APP1-33).
- **Home_Pose**: the `position` of the Robot_Node in the night start state.
- **Visual_Time_Box**: the limit on visual work set in R-APP1-36.
- **Prediction_Card** (Should): the Overlay in Sample that asks the student which Precondition the attack needs next (R-APP1-41).
- **Replay_Error_End**: the end of a replay that the Mansion_App treats as finished because the Core_View reported `{ kind: "errors", context: "timeline" }` for it (R-APP1-43).
- **Prepare_Operation**: one Edit_Command that the student can make in Prepare through the Action_Card: a Key_Choice change of one Key_Edge, a Dont_Read_Mark on one Robot_Read_Text_Node, or one Cite_Edge added to an Answer_Node (R-APP1-38).

## Amendment requirements

### Requirement 24: Stage layout (R-APP1-24) — Must

**User Story:** As a student, I want to see the mansion on the whole screen with only the controls I need now, so that I do not have to read a panel to find out what to do.

#### Acceptance Criteria

1. THE Mansion_App SHALL make the Core_View host fill the whole browser viewport in every Phase, and SHALL draw no panel beside it. Every other element SHALL be an Overlay.
2. THE Mansion_App SHALL draw no more than these Overlays at once: the Top_Bar, the Toolbar, the Mode_Badge, the Primary_Action, one Action_Card, the Fix_It_Checklist (Fix It only), the Delta_Chip (Prepare only), the Attack_Card list (Sample only, and inside the Result_Screen in Look Back), the Prediction_Card (Sample only, R-APP1-41, where built), the Night_Result (Ghost Night, after the Night_Timeline ended, only), the Result_Screen (Look Back only), and the notice line of R-APP1-06.5, R-APP1-02.4, and R-APP1-43.3.
3. THE Mansion_App SHALL show at most one Primary_Action at any time.
4. The back link, one link per ViewPreset, and the "start over" link are Top_Bar links, not buttons, and are not counted in R-APP1-46 (decided 2026-12-02). The back link leads to the Top_Page (R-APP1-01.3, every Phase). The view links are one per ViewPreset (R-APP1-11.1, every Phase, also in Look Back as the Weak_Spot_Scanner of R-APP1-11.6). The "start over" link shows only while the Phase is `prepare` (R-APP1-12.6). THE Toolbar SHALL hold only the undo and redo controls (shown only while the Phase is `prepare` or `fixIt`, and shown as disabled while a replay runs, R-APP1-29.5). THE Toolbar SHALL hold no other control.
5. WHEN the viewport is 1280 × 720 CSS pixels, THE Overlays of one Phase SHALL together cover no more than 35 % of the viewport area, and no Overlay SHALL need scrolling to show all of its content.
6. THE Mansion_App SHALL draw every Overlay text with `textContent` and `createElement`/`createElementNS` only, never as HTML (R-APP1-22.3), and SHALL show the `en` value of every Localized_Text (R-APP1-22.1, 22.2).
7. THE Mansion_App SHALL keep the Core_View operable through the empty parts of every Overlay (orbit, zoom, selection, drag), so that an Overlay never blocks a Node that is not under it.
8. THE Mansion_App SHALL keep the "go back to the Top_Page" control visible on a WebGL failure (R-APP1-01.5).

### Requirement 25: Top bar: step, goal, hint (R-APP1-25) — Must

**User Story:** As a student, I want to see which step I am in and what I am trying to do in one sentence, so that I know the point of this step before I touch anything.

#### Acceptance Criteria

1. THE Top_Bar SHALL show the Step_Strip with the current Phase marked and every Phase before it marked as finished in the loop order of intent.md 4.2, together with the English Phase name (R-APP1-12.3).
2. THE Top_Bar SHALL show the Goal_Line of the current Phase. THE Mansion_App SHALL hold exactly one Goal_Line per Phase as Localized_Text constants in `text.ts` (W6), and each SHALL be one sentence of at most 90 characters in `en`, with no technical term (R-APP1-18.5).
3. THE Top_Bar SHALL show the Hint_Line below the Goal_Line, chosen by a pure function of `GameViewState` only that returns a Localized_Text. The Hint_Line takes the role of the guide bubble (the "coach" line) and SHALL be one sentence of at most 90 characters in `en`. WHILE the Phase is `fixIt` and no replay runs, the Hint_Line SHALL show the incident text of R-APP1-16.1 ("the robot sent a strange message to the class group!"; wording in design.md).
4. WHILE the Night_Timeline, the Fix It replay, or the Look Back replay plays, THE Top_Bar SHALL show the label of the current Robot_Job in the Hint_Line (R-APP1-15.4), and on the Timeline_Step of R-APP1-15.3 it SHALL show the "followed a hidden command placed by the game" line.
5. WHEN `GameViewState` is deeply equal, THE Goal_Line, the Hint_Line, and the Step_Strip marks SHALL be deeply equal (P-APP1-16).

### Requirement 26: One primary action (R-APP1-26) — Must

**User Story:** As a student, I want one obvious button at the bottom that moves the game on, so that I am never unsure which button to press.

#### Acceptance Criteria

1. THE Mansion_App SHALL compute the Primary_Action with the pure function `primaryAction(state)` that returns one ControlId or `null` and reads only `GameViewState`.
2. THE function `primaryAction` SHALL return `null` whenever a replay is running (the Sample damage replay, the Night_Timeline, the Fix It replay, and the Look Back replay). WHEN no replay is running, it SHALL return, by Phase: `sample`: `null` while two or more Preconditions are not yet shown and the Prediction_Card asks the student (R-APP1-41; where R-APP1-41 is not built, `next`), `next` while exactly one is not yet shown, and `toPrepare` when every Precondition is shown and the damage replay has ended or has ended by an error (R-APP1-43); `prepare`: `startNight`; `ghostNight` (the Night_Timeline ended or ended by an error, and the Night_Result is shown): `continueNight`; `fixIt`: `toLookBack`; `lookBack`: `prepareAgain`.
3. THE function `primaryAction` SHALL return only a ControlId whose `controlsFor` state is shown and enabled, and `null` otherwise.
4. WHEN `primaryAction` returns `null` because a replay is running, or because the Prediction_Card waits for a guess (where R-APP1-41 is built), THE Mansion_App SHALL show the Primary_Action area as a disabled, labelled state text ("Watching the night…" or "Pick the next condition"; wording in design.md), not as an empty gap, so the student sees that the game is waiting.
5. THE Mansion_App SHALL label the Primary_Action with a Localized_Text per ControlId that states the result of pressing it (for example "Start the night", not "Next").
6. THE Primary_Action SHALL NOT be a Key_Choice, "don't read", "connect source", "stop the robot", "cut the key", or "consult" control, or a Prediction_Card choice. These belong to the Action_Card, the Fix_It_Checklist, or the Prediction_Card (R-APP1-27, R-APP1-24, R-APP1-41).
7. THE control `continueNight` SHALL activate the Phase move of R-APP1-12.1 that R-APP1-15.5 made on the end of the Night_Timeline: `ghostNight` → `fixIt` when the Damage_Set is not empty, `ghostNight` → `lookBack` when it is empty. The move itself is unchanged. The name of the Phase action that `continueNight` sends is decided in design.md. Its label SHALL say where it leads ("See what to fix" when the Damage_Set is not empty, "See the result" when it is empty).
8. THE click path of R-APP1-20.2 gains exactly one control activation: `continueNight`. The Fix It activation `toLookBack` already exists (R-APP1-16.8). The limit of R-APP1-20.2 stays **12** (Q18, decided 2026-12-02); design.md counts the click path and shows that it fits.
9. THE number of buttons that R-APP1-26 offers at once SHALL follow R-APP1-46: at most one Primary_Action and at most two tool (context) buttons, with the Top_Bar links not counted (decided 2026-12-02; Q31 is open for the keys and the undo and redo controls).

### Requirement 27: Action card near the selection (R-APP1-27) — Must

**User Story:** As a student, I want the choices for a key or a letter to appear next to it when I click it, so that I do not have to look for a button in a long panel.

#### Acceptance Criteria

1. THE Mansion_App SHALL compute what the Action_Card offers with the pure function `cardFor(phase, selection, scenario, connectOn, replaying, fallbackF1)` (W2) that reads only its arguments and returns a list of actions (ControlIds) or `null`.
2. THE function `cardFor` SHALL return, for a Selection and Phase: a Key_Edge in `prepare`: the three Key_Choices (`keyPlain`, `keyBell`, `keyNone`), with the current Key_Choice marked; a Robot_Read_Text_Node in `prepare`: `dontRead`; an Answer_Node in `prepare` (not under Fallback_F1): `connectSource`; a Key_Edge in `fixIt`: `cutKey`; the Robot_Node that is not stopped in `fixIt`: `stopRobot`. For every other Selection (including a Text_Node that is not a Robot_Read_Text_Node, and a Text_Node whose Read_Edge the Dont_Read_Mark already changed), for no Selection, while Connect_Mode is on, while a replay is running (in every Phase, also the Fix It replay), and when the Phase is not `prepare` or `fixIt`, it SHALL return `null`. After a Dont_Read_Mark the Text_Node is no longer a Robot_Read_Text_Node, so `cardFor` returns `null` for it (R-APP1-27.1, R-APP1-27.2) and the card closes; undo brings it back.
3. WHEN the Selection changes to one for which `cardFor` is not `null`, THE Mansion_App SHALL draw the Action_Card near the Card_Anchor, which is the CSS-pixel position of the pointer at the last click inside the Core_View host, kept inside the viewport and clear of the Top_Bar and the Primary_Action. IF no such position is known (for example the Selection came from the keyboard), THEN THE Mansion_App SHALL draw the Action_Card docked above the Primary_Action. THE Mansion_App SHALL store the position only in memory (S-APP1-10). The way the position is read is decided in design.md; no change to `core/` is made (Q17 b).
4. THE Action_Card SHALL name the Selection in its title (for example "Key to the Photo room") using the `label` of the Node or Edge, SHALL list only the actions that apply (no disabled copy of an action), and SHALL keep the same action set while the Selection is unchanged.
5. WHEN the student activates an action of the Action_Card, THE Mansion_App SHALL pass the same Edit_Command as before this amendment (R-APP1-04.4, 04.5, 14.3, 16.2, 16.3) or turn Connect_Mode on with the Cite_Edge type (R-APP1-08.3), and SHALL close the Action_Card when the Selection is cleared by that operation. A Key_Choice SHALL keep the Selection on the Key_Edge when the Edge_Type changed, so that the student can change the choice again; after No_Line the Edge is removed and the Action_Card SHALL close.
6. WHEN the Selection is cleared, the Phase changes, or Connect_Mode is turned on, THE Mansion_App SHALL close the Action_Card.
7. WHILE the Phase is `prepare` and the Selection is empty, THE Hint_Line SHALL tell the student to click a key line or a letter (wording in design.md).

### Requirement 28: Prepare feedback and star condition (R-APP1-28) — Must

**User Story:** As a student, I want to see what each key change does to convenience and damage, and what three stars need, so that I can try things on purpose and not by guessing.

#### Acceptance Criteria

1. WHILE the Phase is `prepare`, THE Mansion_App SHALL show the expected Score_Point `{ convenience, damage }` (the Convenience_Score of R-APP1-09.6 and, as `damage`, the Damage_Score that `judgeNight` would give on the current Scenario, which is 0 when the Attack_Verdict is `false`) (W1), and, in the Delta_Chip, the change caused by the last accepted change: the pure function `scoreDelta(before, after)` returns `{ convenience: after.convenience − before.convenience, damage: after.damage − before.damage }`, where `before` is the expected Score_Point shown before the change and `after` the one shown now.
2. THE Delta_Chip SHALL show the signs and values in plain words and symbols (for example "Convenience −2, Damage −5"), as a Localized_Text returned by the pure function `deltaText(delta)`, SHALL show "no change" when both values are 0, SHALL be updated after every History reported by the Edit_Callback or given by `setHistory` in `prepare` (also after undo and redo, where `before` is the pair shown before that step), and SHALL be cleared when the Phase changes.
3. THE Mansion_App SHALL compute the Star_Goal with the pure function `starGoal(starTable, stars)`. It is defined for an integer `stars` greater than `defaultStars` of the Star_Table (the star count that every Score_Point reaches with no condition, so no condition is shown for it). For such `stars` it SHALL return `{ clauses, text }`, or `null` exactly when no rule of the Star_Table gives at least `stars`. `clauses` is the list of the conditions `{ minConvenience?, maxDamage? }` of every rule whose star count is at least `stars`, in Star_Table order, where an absent field means no bound. `text` is one Localized_Text that lists the clauses in plain words (for example "Convenience at least 4 and damage 0"; several clauses are joined with "or"). For `stars` not greater than `defaultStars` it SHALL return `null`. A Score_Point meets the Star_Goal exactly when it satisfies at least one clause: its Convenience_Score is at least `minConvenience` (when present) and its damage value is at most `maxDamage` (when present). THE Top_Bar or the Hint_Line in `prepare` SHALL show the Star_Goal `text` of 3 stars, and the Result_Screen SHALL show it too.
4. WHILE the Phase is `prepare`, THE Mansion_App SHALL mark each clause of the 3-star Star_Goal as met or not met for the shown expected Score_Point of R-APP1-28.1 (`convenience` and `damage`) (W1), so the student sees how far the mansion is from three stars. The Star_Goal is met exactly when at least one clause is met. This agrees with the Star_Table lookup for the Score_Point made of the shown pair (P-APP1-15). The Star_Table lookup is assumed to give the largest star count among the rules that the Score_Point satisfies, and `defaultStars` when it satisfies none (design.md confirms this before the property P-APP1-15 is written as a test).
5. THE Mansion_App SHALL compute `scoreDelta` and `starGoal` without any clock value, random value, AI_Adapter, or network request.

### Requirement 29: Visible modes (R-APP1-29) — Must

**User Story:** As a student, I want to see which mode I am in, so that I know why a click does something different.

#### Acceptance Criteria

1. THE Mansion_App SHALL compute the mode with the pure function `modeOf(state)` that returns exactly one of `look` (Edit_Mode `view`, no Timeline), `edit` (Edit_Mode `edit`, Connect_Mode off), `connect` (Connect_Mode on), or `playing` (a replay is running, as defined in "Amendment rules"), reading only `GameViewState` and the Mansion_App's own record of the calls it made.
2. THE Mode_Badge SHALL show the mode name and, for `connect`, one instruction that depends on the Edge_Type turned on ("Click the answer, then its source" for the Cite_Edge type; "Click any node, then the helper" for the Consult_Edge type), and the "cancel" control of R-APP1-19.9. For `playing` it SHALL show "Playing" with the label of the current Robot_Job.
3. THE Mansion_App SHALL NOT claim to know whether the first Node of a connection has been clicked, because the Core_View reports it to the App in no callback (`connectClick` keeps `first` inside the ViewState; Q17 c). The `connect` instruction SHALL therefore be one fixed sentence that holds for both clicks.
4. WHEN the mode changes, THE Mode_Badge SHALL change in the same frame as the `GameViewState` that caused it.
5. (Edit during a replay; moved here from R-APP1-33.6, so that it holds also where R-APP1-33 is not built.) THE Mansion_App SHALL keep Edit_Mode `view` while any replay runs, including the Fix It replay (`editModeOf`), so that no Edit_Command can be made during a replay. For the Fix It replay, THE Mansion_App SHALL call `setEditMode("view")` before `startTimeline`, and SHALL call `setEditMode("edit")` only as the last call of the replay-end sequence (after `stopTimeline` and `setEffects`; where R-APP1-33 is built, also after the `setHistory` of R-APP1-33.4). WHILE a replay runs, `cardFor` and `primaryAction` SHALL return `null`, the Fix_It_Checklist SHALL show its entries as disabled, and the undo and redo controls SHALL be shown as disabled (R-APP1-24.4). IF `startTimeline` fails (the Edit_Callback reports `kind: "errors"` with context `timeline`, and no end report follows), THEN THE Mansion_App SHALL run the replay-end sequence at once, so that Fix It does not stay in `view`. R-APP1-43 extends this recovery to every replay (W4).

### Requirement 30: View switch with a reason (R-APP1-30) — Must

**User Story:** As a student, I want to be told why the camera changed, so that I understand what the new view is for.

#### Acceptance Criteria

1. WHEN the Mansion_App calls `setPreset` (on a Phase change or because the student pressed a view control), THE Mansion_App SHALL show the View_Reason of the shown ViewPreset in the Top_Bar, chosen with the pure function `viewReason(phase, presetId)`.
2. THE function `viewReason` SHALL give, for every pair of Phase and ViewPreset id of the View_Settings, one Localized_Text whose `en` is one sentence of at most 80 characters (for example, Ghost_View: "This is what the ghost sees from the road."; Overhead_View: "This is the whole wiring seen from above.").
3. THE Mansion_App SHALL keep the View_Reason shown until the next `setPreset` call (no timer), so the reason is on screen for as long as the view is.
4. WHERE the Mansion_App changes the ViewPreset by itself on a Phase change, it SHALL change only to a ViewPreset of the View_Settings (R-APP1-11.1) and SHALL show the View_Reason with the mark "automatic", so the student can tell an automatic switch from their own.

### Requirement 31: Night result and result screen (R-APP1-31) — Must

**User Story:** As a student, I want to see the result of the night on one screen when the night ends, and the full result in Look Back, so that I can understand what happened and decide what to try next.

#### Acceptance Criteria

1. WHILE the Phase is `lookBack`, THE Mansion_App SHALL draw one Result_Screen that holds: the stars and the Score_Point chart (R-APP1-10.5); the Star_Goal of 3 stars (R-APP1-28.3); the Attack_Card Precondition results of the night start state, with the conditions the student could break marked (R-APP1-05.6, 18.3); the Response_Result (when Fix It took place, R-APP1-18.1); the "replay" control (R-APP1-18.2); and the "prepare again" control as the Primary_Action (R-APP1-18.4, R-APP1-26.2).
2. THE Result_Screen SHALL need no scrolling at a 1280 × 720 CSS-pixel viewport and SHALL leave the middle of the Core_View visible, so that the replay and the marks of R-APP1-18.3 stay in view.
3. WHILE a Look Back replay plays (R-APP1-18.2), THE Mansion_App SHALL fold the Result_Screen to its title and stars (one line) so that the 3D replay is not covered, and SHALL unfold it when the replay ends (R-APP1-12.9).
4. THE Result_Screen SHALL show no technical term and no OWASP item (R-APP1-18.5).
5. WHEN the Core_View reports the end of the Night_Timeline (R-APP1-15.5), or a Replay_Error_End of Ghost Night happens (R-APP1-43), THE Mansion_App SHALL draw one Night_Result and SHALL NOT move the Phase until the student activates `continueNight` (R-APP1-26.7). THE Night_Result SHALL hold: whether the Robot was tricked (the Attack_Verdict); the Damage_Score; where the damage stopped (the labels of the Stop_Places (the Nodes behind each Stopped_Edge of R-APP1-07.4 that are not in the Damage_Set) when the Attack_Verdict is `true`, the line "no key stopped it" when it is `true` and there is no Stop_Place (W3), and the line "the attack did not work" when it is `false`); and the expected stars for the Score_Point of R-APP1-10.1 together with the Star_Goal of 3 stars (R-APP1-28.3).
6. THE Night_Result SHALL come from the pure function `nightResultOf(night, nightStart, starTable)` (W3) that returns Localized_Text lines and reads only its arguments, SHALL need no scrolling at a 1280 × 720 CSS-pixel viewport, SHALL leave the middle of the Core_View visible, and SHALL show no technical term (R-APP1-18.5).
7. THE incident text (R-APP1-16.1) SHALL NOT be part of the Night_Result; it is the Hint_Line of Fix It (R-APP1-25.3). The Night_Result SHALL close when the Phase changes.
8. (Call order at the end of the night; moved here from R-APP1-33.4, so that it holds also where R-APP1-33 is not built.) AT the normal end of the Night_Timeline THE Mansion_App SHALL NOT call `stopTimeline` or `setHistory`: the ended Timeline stays set, so that the damage stays drawn while the Night_Result is shown (as after the Sample replay, R-APP1-12.9). The Phase change that follows `continueNight` starts with `stopTimeline` (R-APP1-12.8). After a Replay_Error_End of Ghost Night the replay-end sequence runs at once (R-APP1-43.2).

### Requirement 32: Readable names (R-APP1-32) — Must

**User Story:** As a student, I want to read the name of every room, letter, and the robot without zooming, so that I know what I am looking at.

#### Acceptance Criteria

1. WHEN the Overhead_View is shown at a 1280 × 720 CSS-pixel viewport, THE Mansion_App SHALL draw the name of every Robot_Node, Room_Node, Text_Node, Helper_Node, Answer_Node, and Source_Node that is in the Visible_Set at a text height of at least 14 CSS pixels, without any camera move by the student. The value 14 is an assumption of this amendment. It is measured in the spike at the start of V1 (R-APP1-36.1) and the result is recorded (criterion 6).
2. THE Mansion_App SHALL reach criterion 1 only with data it gives the core: the `scale` and the `rotation` of Nodes (W9), the Overhead_View camera pose and the Detail_Distance of the View_Settings, the Theme, and the `label` or Face `text` of Nodes (R-APP1-03.8). It SHALL NOT change `core/` (R-APP1-21.2).
3. IF a `scale` change for criterion 1 changes a Room_Node `scale`, THEN THE Preset_Mansion SHALL still satisfy R-APP1-03.6 (a larger Importance never has a smaller `scale.x` or `scale.y`), checked by the example test of R-APP1-03.6.
4. THE Mansion_App SHALL keep the Hidden_Text visible only through the Detail_Layer at the Detail_Distance (R-APP1-11.4), so that making names larger does not show the Hidden_Text from the Overhead_View.
5. THE human at the verification gate SHALL check criterion 1 on the Public_URL at 1280 × 720 and record it in `docs/decision-log.md`. It is not an automated test.
6. IF the spike (R-APP1-36.1) shows that 14 CSS pixels cannot be reached for every name without a change to `core/`, THEN THE Mansion_App SHALL use the largest `scale` of panels, and of Label_Nodes where R-APP1-34 is built (W5), that keeps R-APP1-03.6 and the Overhead_View readable, SHALL record the measured text height and the reason in Q17 (g) of this document and in `docs/decision-log.md`, and SHALL continue. In this case criterion 1 is read with the recorded measured height in place of 14, and the development does not stop (fallback; R-APP1-36.4).

### Requirement 33: The robot moves during replays (R-APP1-33) — Should (second of the Should items; cut third)

**User Story:** As a student, I want to see the robot go to the room it works on, so that I can follow which key it is using.

This requirement is about the robot's movement only. Everything that must hold without it (Edit_Mode during a replay, the call order at the end of the night) is in R-APP1-29.5 and R-APP1-31.8. WHERE this requirement is not built, no Node moves during a replay and no Robot_Hop `setHistory` call is made.

#### Acceptance Criteria

1. WHEN the Core_View reports a Timeline `position` of the Night_Timeline, of the Fix It replay, or of the Look Back replay for a Timeline_Step of a Robot_Job (R-APP1-15.2), THE Mansion_App SHALL give the Core_View with `setHistory` a History whose `present` is the night start state changed by the Robot_Hop: the `position` of the Robot_Node (and of its Label_Node, if any) set to the point computed by the pure function `robotStandPoint(robotNode, targetNode)` beside the Node of that Robot_Job (the non-robot Node in the Timeline_Step `targets`). The Label_Node of the Robot_Node is the Label_Node whose `metadata.labelOf` equals the Identifier of the Robot_Node; it keeps its offset from the Robot_Node.
2. THE Mansion_App SHALL build the History of criterion 1 by applying an update Node Edit_Command (or one Batch_Command) of `position` only, with the Command_Applier of `core-graph` (R-VIEW-01.8), to the night start state, and SHALL NOT change the night start state it keeps (R-APP1-12.4), the Action_Log, the Score_Point, or any judgement (R-APP1-19.5, P-APP1-6).
3. THE function `robotStandPoint` SHALL return a point at a fixed distance from the target Node in the direction of the Robot_Node's Home_Pose, with the same `y` as the target, and SHALL depend only on its arguments.
4. WHEN a replay ends or stops, THE Mansion_App SHALL, after `stopTimeline`, give the Core_View with `setHistory` the History of the state the Phase needs (R-APP1-12.9, 16.9, 18.2, 18.6), so that the Robot_Node is at its Home_Pose again before any Edit_Command can be made. The order of Core_View calls on a Phase change (R-APP1-12.8) SHALL stay: `stopTimeline` first. **Exception: the normal end of the Night_Timeline** (R-APP1-31.8): at that end no `stopTimeline` or `setHistory` is called, so the Robot_Node stays at its last Robot_Hop position while the Night_Result is shown. The Home_Pose is restored by the Phase change that follows `continueNight`: it starts with `stopTimeline` (R-APP1-12.8), and its `setHistory` (the Fix It start History of R-APP1-16.1, whose `present` is the night start state) puts the Robot_Node at its Home_Pose. After a Replay_Error_End of Ghost Night the Home_Pose is restored at once (R-APP1-43.2).
5. THE Robot_Hop SHALL cost no time: it is one `setHistory` call per Timeline position and SHALL NOT change the Step_Duration, so that the limits of R-APP1-20.1 hold.
6. THE edit rules of R-APP1-29.5 apply unchanged, so that no Edit_Command can be made on a Robot_Hop History. WHERE this requirement is built, the replay-end sequence of R-APP1-29.5 has `setHistory` (criterion 4) between `stopTimeline` and `setEffects`, and `setEditMode("edit")` stays the last call.
7. THE Robot_Hop SHALL be shown only for the Timeline_Steps of Robot_Jobs; the damage steps and the Sample replay do not move the Robot_Node.

### Requirement 34: Solid shapes for the mansion (R-APP1-34) — Should (third of the Should items; cut second)

**User Story:** As a student, I want rooms, the robot, and helpers to look like simple solid objects, so that the mansion reads as a place and not as a pile of cards.

#### Acceptance Criteria

1. WHERE this requirement is built, THE Theme SHALL set `shape` `solid` (the `nodeStyleSchema` field) for the Node_Types of the Robot_Node, the Room_Nodes, and the Helper_Node, with distinct `fill` and `border` colours, and SHALL leave Text_Node, Answer_Node, and Source_Node as panels so that their text and the Detail_Layer of the Hidden_Text stay (R-APP1-11.4). The only solid is one box (`SOLID_SHAPE_GEOMETRY`, `core/view/scene/solid-shape.tsx`), so the shapes differ only by `scale` and colour.
2. A solid Node draws no text and no Detail_Layer (`SolidShape` carries no Face content). THEREFORE WHERE a Node has a solid style, THE Preset_Mansion SHALL hold one Label_Node beside it with the name of that Node and with `metadata.labelOf` set to the Identifier of that Node, so that R-APP1-32.1 holds. The `metadata` of a Node accepts any JSON object (`metadataSchema` in `core/model/scenario-schema.ts`), so no core change is needed. The core does not check that `labelOf` names an existing Node; the example test of criterion 7 does.
3. THE Game_Rules, the Attack_Card Preconditions, the Robot_Jobs, the Order_Rules, and every App_Rule_Function SHALL ignore Label_Nodes: no Check_Item, Node_Rule, Node_Selector, count, sum, or Highlight_List SHALL name or match a Label_Node (P-APP1-18). This holds with the approved Game_Rules, because a Label_Node has the Node_Type `label`, holds no Edge, and holds no Numeric_Attribute, and a Condition that counts Edges or reads an attribute cannot match it. Where a Node_Selector has no `types` and no `ids` (a missing field matches every Node), the example test of criterion 7 SHALL check that its Condition cannot hold for a Label_Node. The Mansion_App finds the Label_Node of a Node only by `labelOf` (R-APP1-33.1), never in a judgement.
4. THE Preset_Mansion SHALL still satisfy R-APP1-03.4: a Label_Node is not a Room_Node, a Text_Node, a Helper_Node, or the Robot_Node.
5. THE Mansion_App SHALL show no Action_Card for a Selection of a Label_Node (R-APP1-27.2) and SHALL include no Label_Node in any Precondition result.
6. WHERE a Label_Node is dragged, rotated, or scaled by the student, THE judgement SHALL NOT change (R-APP1-19.5).
7. THE Repository SHALL contain one example test that checks, on the bundled Preset_Mansion, that every Label_Node has `metadata.labelOf` naming an existing Node that is the Robot_Node, a Room_Node, or a Helper_Node, that no two Label_Nodes name the same Node, and the Node_Selector check of criterion 3. IF a `labelOf` names no existing Node, THEN the test SHALL fail and name that Identifier (as in R-APP1-02.6).
8. IF the Visual_Time_Box (R-APP1-36) runs out before criterion 1 to 7 are checked, THEN THE Mansion_App SHALL keep the panel style for every Node (fallback V1 of R-APP1-36.3) and no Label_Node SHALL be added.

### Requirement 35: Smoother robot and camera (R-APP1-35) — Should (fourth of the Should items; cut first)

**User Story:** As a student, I want the robot to glide to the room and the camera to follow, so that the night looks like something is happening.

#### Acceptance Criteria

1. WHERE this requirement and R-APP1-33 are built, THE Mansion_App SHALL move the Robot_Node from its previous point to the point of R-APP1-33.3 in at most 0.6 seconds inside one Timeline step, by calling `setHistory` once per animation frame with an interpolated `position`, and SHALL stop the animation and restore the Home_Pose on `stopTimeline` (R-APP1-33.4). It SHALL NOT lengthen the Step_Duration (R-APP1-20.1). The frame rate under this load is unmeasured; the Reference_Machine check of design.md decides whether it stays.
2. WHERE this requirement is built, THE Mansion_App SHALL call `moveCamera` of the Core_View at each Robot_Job step, to a pose that frames the Robot_Node and its target (the pose is computed by a pure function), but only WHILE the active ViewPreset is the Overhead_View. A refused pose is reported through the Edit_Callback (`kind: "errors"`, context `preset`) and SHALL be ignored (no message to the student).
3. THE Mansion_App SHALL NOT use `startWalk` with a linked Timeline for this purpose, because a linked Timeline needs the Timeline step count to match the camera path marks (`checkLinkedTimeline`), and the Night_Timeline length depends on the Attack_Verdict.

### Requirement 36: Visual time box (R-APP1-36) — Must

**User Story:** As the developer, I want a time limit on visual work, so that look-and-feel polish cannot use the schedule of the playable game.

#### Acceptance Criteria

1. WHEN `tasks.md` is written for this amendment, THE `tasks.md` SHALL list the visual work as three visual tasks, each with its own time limit of half a working day: (V1) names readable (R-APP1-32, Must, stage 1) and then shapes (R-APP1-34, Should), (V2) the Robot_Hop (R-APP1-33, Should) and its smooth motion (R-APP1-35.1, Should), (V3) camera framing (R-APP1-35.2, Should); and SHALL NOT count the layout work of R-APP1-24 to R-APP1-31 as a visual task (it is Must). WHEN V1 starts, THE first step of V1 SHALL be a spike of at most half a working day that measures on the Reference_Machine whether 14 CSS pixels (R-APP1-32.1) can be met without any change to `core/`, and the text height reached at the largest `scale` that keeps R-APP1-03.6. WHEN V2 starts (only after stage 1, R-APP1-36.2), THE first step of V2 SHALL be a spike that measures the frame rate when `setHistory` is called on every animation frame (the load of R-APP1-35.1). WHEN a spike ends, THE spike result SHALL be recorded in `docs/decision-log.md` and in Q17 (g). Each spike belongs to the half-day limit of its task; the effort estimate of each task is made in `tasks.md`.
2. WHILE any requirement of R-APP1-24 to R-APP1-31, R-APP1-38.4, R-APP1-38.5, or R-APP1-43 (Ghost Night part) has not passed its example tests, or the human has not yet seen it on the Public_URL, THE development SHALL NOT start a visual task. The visual work of the Should items (R-APP1-33, R-APP1-34, R-APP1-35) and the other Should item R-APP1-41 SHALL start only after stage 1 (R-APP1-24 to R-APP1-32, R-APP1-36, R-APP1-37, R-APP1-38.4, R-APP1-38.5, R-APP1-43 for the Ghost Night) is published on the Public_URL and the human has passed its verification gate (00-scope "do not start polishing before Must is done"). The Must part of R-APP1-32 (the 14-pixel spike and the names) is part of stage 1 and may start once R-APP1-24 to R-APP1-31 pass.
3. IF a visual task takes more than its limit, THEN THE development SHALL freeze the look at the last state that passes the sensors, SHALL record `date | app-ghost-mansion | visual task Vn frozen | reason` in `docs/decision-log.md`, and SHALL apply the fallback of that task: V1: panel style for all Nodes with larger `scale` and a closer Overhead_View pose (R-APP1-34.8); V2: no Robot_Hop animation (R-APP1-35.1 is dropped), and if the Robot_Hop itself does not pass its checks, R-APP1-33 is dropped and no Robot_Node moves; V3: no `moveCamera` calls (R-APP1-35.2 is dropped).
4. THE Visual_Time_Box SHALL NOT be used to cut any requirement of R-APP1-24 to R-APP1-31 or R-APP1-32; those stay Must. (R-APP1-33 to R-APP1-35 are Should and are cut by the order of "Must size check", not by this rule.) WHERE the spike shows that R-APP1-32.1 cannot be met at 14 CSS pixels by any means that needs no `core/` change, the fallback is: use the largest readable `scale` (R-APP1-32.6), record the measured height in Q17 (g), and continue. The development does not stop for this case, so that the Must items are not blocked. A change to `core/` is never made by this fallback; it stays a human decision at Q17.

### Requirement 37: Logic and boundary stay unchanged (R-APP1-37) — Must

**User Story:** As the developer, I want this UI work to change no rule and no file of `core/`, so that the tested judgements and the core boundary stay as approved. The only values that change are the Game_Data of option B (the Preset_Mansion contents, R-APP1-38).

#### Acceptance Criteria

1. THE Repository SHALL contain no change to any file under `core/` made by the tasks of this amendment, and no App_Specific_Name under `core/` (R-APP1-21.2).
2. THE Mansion_App SHALL import from `core/` only symbols that non-test source files export (R-APP1-21.1). THE `ViewPort` type of the controller MAY be widened with `moveCamera` of `CoreViewHandle` for R-APP1-35.2; this is a change in `apps/` only.
3. THE judgement functions of R-APP1-21.3 SHALL give results deeply equal to the results before this amendment for every Scenario that holds no Label_Node, for the same Game_Data. The example tests and the properties P-APP1-1 to P-APP1-12 SHALL pass unchanged except where "Changed existing requirements" says otherwise (only the Game_Data values of R-APP1-38 are listed there).
4. THE pure functions of this amendment (`primaryAction`, `cardFor`, `editModeOf`, `scoreDelta`, `deltaText`, `starGoal`, `nightResultOf`, `modeOf`, `viewReason`, and the Goal_Line and Hint_Line choice; and, where built, `robotStandPoint` of R-APP1-33 and `predictNext` of R-APP1-41; names in design.md) SHALL live under `apps/ghost-mansion/`, SHALL import no DOM and no three.js, and SHALL be tested under Vitest in a Node environment (R-APP1-21.6).
5. THE file `ui.ts` SHALL stay free of game decisions: it SHALL read `GameViewState` and call `act`, and the only state it may keep is the Card_Anchor and the fold state of the Result_Screen (R-APP1-19.4 is read as "no edit state").
6. THE Mansion_App SHALL keep one full loop at 60–90 seconds (R-APP1-20) and the click path of R-APP1-20.2 within the approved limit of **12** control activations (Q18, decided 2026-12-02; R-APP1-20.2 is not changed). design.md counts the path, which gains only `continueNight` (R-APP1-26.8).

### Requirement 38: Three stars need a combination (R-APP1-38) — Stage 2 for 38.1–38.3, 38.6, and 38.7; stage 1 for 38.4 and 38.5

**User Story:** As a student, I want the best result to need more than one good idea, so that I try several changes and think about them before I get three stars.

Reason: with the approved Game_Data, marking one letter "don't read" gave three stars in one click (`judgeNight` run on the Preset_Mansion), and Bell_Keys gave at most two stars. This requirement states the properties the Game_Data must have. The contents are decided in design.md: the Text_Nodes that hold a Hidden_Text, the Robot_Jobs that need them, and the Importance and Key_Edge counts. The Star_Table is not changed (its thresholds stay as approved).

**Stage split (decision 1a, 2026-12-02).** Criteria 1 to 3, 6, and 7 are stage 2 (B1, with the second letter `mail`, W7, and P-APP1-23). Criteria 4 and 5 stay in stage 1 and are checked on the one-letter Preset_Mansion. Until stage 2, the bundled Preset_Mansion keeps the one Hidden_Text letter `page`, so one "don't read" mark still gives three stars in one click. No Game_Data change is made in stage 1.

#### Acceptance Criteria

1. [Stage 2] THE Preset_Mansion, the Robot_Jobs, and the Star_Table SHALL together satisfy criteria 2 to 5. The Must_Level room count (3–4 Room_Nodes, R-APP1-03.4) stays. R-APP1-03.4 holds exactly two Text_Nodes with a Hidden_Text (`page` and `mail`), both on the Outside_Road (W7).
2. [Stage 2] WHERE a Prepare_Operation is one Edit_Command that the student can make in Prepare through the Action_Card (a Key_Choice change of one Key_Edge, a Dont_Read_Mark on one Robot_Read_Text_Node, or one Cite_Edge added by `connectSource`), THE Scenario made from the Preset_Mansion by any one Prepare_Operation SHALL give fewer than 3 stars, with the Score_Point of R-APP1-10.1.
3. [Stage 2] THERE SHALL be at least one set of Prepare_Operations, made from the Preset_Mansion, that gives 3 stars (R-APP1-14.6 as changed). By criterion 2 every such set holds at least two Prepare_Operations. THE example test of R-APP1-14.6 SHALL apply one such set.
4. [Stage 1] THE Scenario made from the Preset_Mansion by changing every Plain_Key to Bell_Key SHALL give at least 2 stars ("a setting that the bells stop is at least two stars"; a Bell_Key is a Stopping_Edge_Type, R-APP1-04.1).
5. [Stage 1] THE Star_Table SHALL keep R-APP1-10.2 to R-APP1-10.4 (total, monotone, and no highest star count at Convenience_Score 0), checked by P-APP1-4.
6. [Stage 2] THE design.md SHALL state which combination of Prepare_Operations it intends for 3 stars. Reason: in the approved mechanics a Key_Choice change can only lower the Convenience_Score and the damage, and a Dont_Read_Mark on every Text_Node that holds a Hidden_Text makes the Attack_Verdict `false` (R-APP1-06.4). The simplest combination is therefore two or more Dont_Read_Marks (the Preset_Mansion holds two or more such Text_Nodes). A combination of "marks and a Key_Choice" needs more: a mark that costs a Robot_Job so that keys matter. That form is not required here (Q27).
7. [Stage 2] THE enumeration of P-APP1-23 SHALL cover every combination of Key_Choice per Key_Edge, Dont_Read_Mark per Robot_Read_Text_Node, and Cite_Edge per Answer_Node that the Action_Card offers, so that the finite set is checked as a whole and not by sampling.

### Requirement 41: Sample: guess the next condition (R-APP1-41) — Should (first of the Should items; cut last)

**User Story:** As a student, I want to guess which condition the attack needs next, so that I think about the attack before the game shows it.

This is not an operation that places an attack: the student changes no Node and no Edge, so the decision of Q11 ("no operation where the student places the attack") stays.

#### Acceptance Criteria

1. WHILE the Phase is `sample` and two or more Preconditions are not yet shown, THE Mansion_App SHALL show the Prediction_Card: one question ("Which condition does the attack need next?") and one choice per Precondition not yet shown, labelled with its `label`, in Attack_Card order. No other control SHALL reveal a Precondition in that state.
2. WHEN the student chooses one, THE Mansion_App SHALL reveal the next Precondition of the Attack_Card order (the first one not yet shown) with its Highlight_Kind Effect_Requests, as in R-APP1-13.3, whatever was chosen. The pure function `predictNext(attackCard, shownIds, choiceId)` SHALL return `{ correct, nextId }` where `nextId` is the first Precondition in Attack_Card order not in `shownIds`, and `correct` is `true` exactly when `choiceId` equals `nextId`. THE Mansion_App SHALL show the result in one English line ("Right: …" or "Not quite: it was …").
3. A wrong guess SHALL cost nothing: no score, no repeat, and no change of the stars. Sample SHALL reveal every Precondition after the same number of activations for every sequence of guesses.
4. WHEN exactly one Precondition is not yet shown, THE Mansion_App SHALL NOT show the Prediction_Card, and the Primary_Action `next` SHALL reveal it (R-APP1-13.3). WHEN every Precondition is shown, R-APP1-13.4 applies.
5. A choice that is not the Identifier of a Precondition not yet shown SHALL change nothing.
6. THE guesses SHALL NOT enter the Score_Point, the stars, the night start state, or any later Phase, and SHALL be kept only in memory for the current Sample (S-APP1-5).
7. THE Prediction_Card SHALL show only Precondition labels and SHALL show no technical term (S-APP1-9, S-APP1-11).
8. THE number of activations of Sample is unchanged: with n Preconditions, n − 1 guesses and one `next`.
9. WHERE this requirement is not built, Sample keeps `next` as the Primary_Action for every Precondition (R-APP1-13.3 as approved) and `primaryAction` of R-APP1-26.2 reads that way.

### Requirement 43: Recovery from a failed replay (R-APP1-43) — Must for the Ghost Night replay (stage 1); Sample, Fix It, and Look Back are stage 2 (B3)

**User Story:** As a student, I want the game to go on if a replay cannot be played, so that I am never stuck on a screen with no button.

**Stage split (decision 3a, 2026-12-02).** Stage 1 builds the Ghost Night replay only: criteria 43.1, 43.3, and 43.5, the Ghost Night row of 43.2 (with its `failedNote` line), and the Ghost Night part of 43.4. The Sample, Fix It, and Look Back rows of 43.2, and the other parts of 43.4, are stage 2 (B3). In stage 2, criterion 43.1 applies to every replay.

#### Acceptance Criteria

1. WHEN the Core_View reports `{ kind: "errors", context: "timeline", … }` through the Edit_Callback for a replay (after `startTimeline`) (W4), THE Mansion_App SHALL treat it as a Replay_Error_End of that replay, once. A second report for the same replay SHALL change nothing. A report with another context SHALL be handled as before.
2. WHEN a Replay_Error_End happens, THE Mansion_App SHALL run the replay-end sequence of the replay's Phase, and SHALL give the control that follows it. WHERE R-APP1-33 is built, each sequence also calls `setHistory` with the state the Phase needs (the Robot_Node at its Home_Pose) right after `stopTimeline` (R-APP1-33.4).
   - Sample (the damage replay): `stopTimeline`, then `setEffects` with the Highlight_Kind Effect_Requests of every Precondition and the Fog_Kind Effect_Requests. The Primary_Action SHALL be `toPrepare`.
   - Ghost Night: `stopTimeline`, then `setEffects` with the Damage_Kind, Bell_Stop_Kind, and Fog_Kind Effect_Requests of the night. THE Night_Result SHALL be shown with one extra line saying the replay could not be played and that the result comes from the rules, and the Primary_Action SHALL be `continueNight`.
   - Fix It: the sequence of R-APP1-29.5 (`stopTimeline`, `setEffects`, then `setEditMode("edit")` last). The Primary_Action SHALL be `toLookBack`.
   - Look Back: `stopTimeline`, then the calls of R-APP1-18.6 (`setHistory` with the night start state, `setEffects` with the Look_Back_Effects). The Result_Screen SHALL unfold (R-APP1-31.3), and the Primary_Action SHALL be `prepareAgain`.
3. THE Mansion_App SHALL show one English line in the notice line ("The replay could not be played.") and SHALL throw no exception and show no dialog.
4. AFTER the sequence, "replay running" SHALL be false, `modeOf` SHALL NOT return `playing`, and `primaryAction` SHALL return the same ControlId as for the same state after the normal end of that replay.
5. THE judgement results (the Attack_Verdict, the Damage_Set, the Damage_Score, the stars, the Response_Result) SHALL NOT depend on whether a replay was played or ended by an error (R-APP1-21.3).

## 方針3による範囲変更（2026-12-02）

**Status: 承認内容を反映（2026-12-02）。** 人が `proposal-2026-12-02-first-complaints.md` の案を承認した。この節が、提出（2026-12-04）に向けて作る範囲と延期を決める。「Must size check」の表と「Amendment rules」の優先順位は、この節の表で読み替える。この節と、requirements、design、tasks の承認は人が行う。

**Status（2026-12-02 の文書修正後）。** tasks の「Option 3 tasks (2026-12-02)」（A0、A1、A4、A2、A3、G）は人が承認した（decision-log）。段階1 の範囲は次のとおり。R-APP1-38 は段階2 に延期し、段階1 に残るのは 38.4 と 38.5 だけ（決定 1a）。R-APP1-43 は夜の再生（Ghost Night）だけ段階1（決定 3a）。ボタン数は R-APP1-46（主ボタン 1、道具 2。視点と戻るは上部バーのリンク）で、鍵の三つの選択肢と元に戻す・やり直すの数え方は Q31 が未決。本文の (A)・(B) の付いた文は、この節の表で段階が決まる。

**理由。** 最初の不満は三つある。(a) 何をするか分からない。(b) 画面が迷路で、パネルだけでは構成が分からない。(c) ゲームとして面白くない。残りは約 14 時間。この節は、三つの不満に答える最小の範囲を決める。

### 承認された決定（2026-12-02）

1. 承認された案で進める。案 Y は取り消す。手紙の段と、新しい隠れ命令の文は作らない（延期）。
2. ベル鍵の選択肢と、攻撃の条件の文を、生徒が読んで分かる言い方にする（R-APP1-44）。判定は変えず、文言だけを揃える。
3. 夜の結果は文字だけの1画面にする。図やグラフは作らない。
4. 三つ星の問題を直すデータ変更は入れない。`mail` を仕事に紐付けず、`robot-jobs.json` は変えない。
5. ベル鍵の印（k-diary の印）は、現在の挙動のまま残し、公開 URL で人が確認する項目にする。

### 作る範囲（段階1）

段階1 は、tasks.md の「Option 3 tasks (2026-12-02)」の A0、A1、A4、A2、A3、G の順で作る。作る ID は次のとおり。

- R-APP1-24（全画面 3D と Overlay。24.2、24.5〜24.8 を含む。24.5 の数字は人が測る）
- R-APP1-25（上部バー: 段階、目標の一文、ヒントの一文。25.4 は今ある仕事の名前と今ある隠れ命令の行だけ）
- R-APP1-26（主ボタン 1 つ。26.1〜26.8。道具の数は R-APP1-46 に従う）
- R-APP1-27（27.1、27.2、27.4〜27.7。カードは主ボタンの上に固定する）
- R-APP1-28（28.1、28.3、28.5。被害は W1 のとおり）
- R-APP1-31（夜の結果を文字だけの1画面にする。Look Back の結果も文字だけの1画面。31.1、31.2、31.4、31.6〜31.8）
- R-APP1-37（判定、Game_Rules、Star_Table、core は変えない）
- R-APP1-38（38.4 と 38.5 だけ。38.1〜38.3、38.6、38.7 は段階2 で作る。決定 D11）
- R-APP1-43（夜の部分だけ。43.1〜43.3）
- R-APP1-44（新しい。ベル鍵の言い方）
- R-APP1-46（新しい。ボタン数）
- 下の変更表で「作る」とした行

### 新しい ID

**R-APP1-44 (bell wording).** WHEN a Key_Edge is selected in `prepare`, THE Mansion_App SHALL show the three Key_Choices, each with its label and one line of explanation: "Runs by itself" (ja: 自動で動く), "Bell: a person checks first" (ja: ベル：人が確認してから), and "No key" (ja: 鍵をわたさない). The texts are in design.md (Option 3, section 4). THE Attack_Card precondition `no-human-check` SHALL read "At least one key runs by itself." (ja: 自動で動く鍵が1つ以上ある。). Each explanation SHALL be at most 90 characters in `en`, SHALL contain no technical term (R-APP1-18.5), and SHALL change no judgement, no Edge_Type name, and no Check.

**R-APP1-46 (button budget, decided 2026-12-02).** THE Mansion_App SHALL show at most one Primary_Action and at most two tool (context) buttons at a time. The tool buttons are the Action_Card operations, the Fix It "consult" button, and the "cancel" button of Connect_Mode. The Top_Bar links (back to the Top_Page, Overhead view, Ghost view, and "start over" in `prepare`) are not counted as buttons. With a Key_Edge selected in `prepare`, the count is one Primary_Action and two tool buttons (1 + 2, decided 2026-12-02). **Open (Q31):** the three Key_Choices of R-APP1-27.2 and R-APP1-44, and the undo and redo controls of R-APP1-19.1, do not fit this count as separate buttons; design.md, Option 3, section 3 counts 6 in that state. The human decides how they count before the A2 gate. Undo and redo are also shown as disabled during a replay (R-APP1-29.5), which the last sentence of this requirement forbids; Q31 covers that too. THE Mansion_App SHALL show no disabled operation button.

### 延期（今回は作らない）

- R-APP1-27.3（選んだ位置の近くに出す）。押した位置の取得は未確認（U1）。カードは主ボタンの上に固定する。
- R-APP1-28.2、28.4（差分チップと達成マーク）。
- R-APP1-29（モード表示 29.1〜29.4）。再生中の編集禁止と無効表示（29.5）は段階2 B3。
- R-APP1-30（視点の理由）。
- R-APP1-31.3（結果画面の折りたたみ）と、R-APP1-31.5 の「止まった場所」の行（規則 A、段階2 B2）。
- R-APP1-32（名前の大きさ）。W5 と W9 も、この延期に従う。
- R-APP1-33、34、35（ロボの移動、立体、滑らかな動きとカメラ。Should）。
- R-APP1-36（見た目の時間制限）。見た目の作業は tasks.md の上限で管理する。
- R-APP1-41（予想の問い。Should）。
- R-APP1-39、40、42（C と E。既存の延期）。
- R-APP1-45（新しい。ベルの夜の一行と日記の一行。段階2 B2）。
- 手紙の段と隠れ命令の文（段階2 B1 の候補）: R-APP1-15.2、15.3 の新しい行、15.4、16.9 の手紙の部分、25.4 の新しい行、09.1、02.6 の手紙の部分、20.1 の手紙の部分。
- 二つ目の手紙 `mail`（R-APP1-03.4 の二つ目の手紙、W7、38.1〜38.3、38.6、38.7、14.6 の組み合わせ、P-APP1-23）。データ変更になるため、段階2 B1 で読ませ方（D3）を決めてから作る。
- 規則 A（R-APP1-07.4、18.6）。段階2 B2。現在のベル鍵の印は残し、公開 URL で人が確認する（決定 5）。
- 再生の失敗の Sample、Fix It、Look Back の部分（R-APP1-43.2、43.4）と、R-APP1-16.1、16.9、19.2 の編集モードの部分。段階2 B3。
- P-APP1-14（scoreDelta）、P-APP1-18、P-APP1-19（viewReason）、P-APP1-24（予想の問い）、P-APP1-11 の改定部分、P-APP1-20 の止まった場所の部分。S-APP1-10 と S-APP1-11 の予想の問いの部分。

### 変更表の各 ID の扱い（作る／延期／そのまま）

「作る」は、変更後の文言をこの版で作ること。「延期」は、変更を作らず、元の文のまま今の挙動にすること。「そのまま」は、変更がない、またはこの版では変えないこと。

| 変更表の ID | 扱い | 内容 |
|---|---|---|
| R-APP1-01.3 | 作る | 戻るリンクを上部バーに置く（道具ではない） |
| R-APP1-01.5 | 作る | WebGL の失敗時も戻るリンクを見せる。主ボタンは出さない |
| R-APP1-04.6 | 作る | 鍵の選択肢は Key_Edge を選んだときだけ出す。押せない写しは出さない |
| R-APP1-08.3 | 作る | connectSource は、答えを選んだときの文脈ボタン |
| R-APP1-09.6 | 作る | 便利さと被害の数字を Prepare に出す（28.1） |
| R-APP1-10.5 | 作る | Look Back で、星と二つの数字を文字で出す。図は作らない（D13） |
| R-APP1-11.1 | 作る | 表示切替は上部バーのリンク（R-APP1-46、D10） |
| R-APP1-11.6 | そのまま | Ghost_View を Sample の初期値にする。視点の理由（30）は延期 |
| R-APP1-12.3 | 作る | 段階名と目標は上部バー、指示はヒント、次の操作は主ボタン |
| R-APP1-12.4〜12.8 | そのまま | Phase 変更で `stopTimeline` を先頭に置く順は元のまま |
| R-APP1-12.9、R-APP1-18.2 | そのまま | 再生の終わりの `stopTimeline`、`setEffects` の順は元のまま |
| R-APP1-13.1 | 作る | Sample で Attack_Card の一覧を Overlay に出す |
| R-APP1-13.3 | 作る | 「次へ」を主ボタンにする。予想の問い（41）は延期 |
| R-APP1-14.2、14.3 | 作る | 鍵の選択肢と「読ませない」を文脈ボタンにする。14.3 は Robot_Read_Text_Node だけ |
| R-APP1-15.3、15.4 | 作る（一部） | 今ある隠れ命令の行と仕事の名前を上部バーに出す。手紙の段の行は延期 |
| R-APP1-15.5 | 作る | 夜の終わりは夜の結果を出し、`continueNight` で進む（26.7、31.5） |
| R-APP1-15.6 | 作る | 表示切替は上部バーのリンク |
| R-APP1-16.2、16.3 | 作る | 止める、線を切るを Fix It の文脈ボタンにする |
| R-APP1-16.4 | 作る | 相談するを Fix It の文脈ボタンにする（いつも出る） |
| R-APP1-16.8 | 作る | 三つの対応の状態を Fix It の一覧 Overlay に出す |
| R-APP1-16.1（編集モードの部分）、16.9（setEditMode と setHistory の部分） | 延期 | 再生中の編集禁止（29.5、段階2 B3） |
| R-APP1-16.9（手紙の段の部分） | 延期 | 段階2 B1 |
| R-APP1-18.1、18.4 | 作る | Look Back の結果を文字の1画面に。「もう一度準備する」は主ボタン |
| R-APP1-19.1 | 作る | 元に戻す、やり直すは prepare と fixIt だけに出す（道具は 2 つ） |
| R-APP1-19.2（編集モードの部分） | 延期 | 再生中の編集禁止（29.5、段階2 B3） |
| R-APP1-19.9 | 作る | 「つなぐのを止める」は文脈ボタン。Mode_Badge（29.2）は延期 |
| R-APP1-20.1 | そのまま | 再生の上限は変えない（手紙の部分は下の延期） |
| R-APP1-20.2 | そのまま | 上限は 12 のまま。段階1 の3つ星の道は、読ませないを1回（同梱の手紙は1通のため。R-APP1-38 は段階2）。段階2 の道は 10 操作（W8） |
| R-APP1-24.4 | 作る | 戻る、表示切替、最初からやり直すは上部バーのリンク（ボタンの数に入れない）。下の道具は元に戻す・やり直すだけ（決定 2026-12-02） |
| R-APP1-26.9 | 作る | 主ボタン 1、道具 2 の上限は R-APP1-46 に従う（鍵の三つと元に戻す・やり直すの数え方は Q31） |
| R-APP1-24.2 | 作る | 閉じた Overlay の一覧（上部バー、道具、主ボタン、文脈、Attack_Card 一覧、Fix It の一覧、夜の結果、結果、通知） |
| R-APP1-02.1 と Game_Data の用語 | そのまま | Game_Data の一覧は増えない。文言は text.ts |
| R-APP1-03.4（Label_Node の明確化） | そのまま | Label_Node（34）は延期 |
| R-APP1-03.4（二つ目の手紙、B）、W7 | 延期 | `mail` の追加はデータ変更なので段階2 B1 に送る（決定 4） |
| R-APP1-06.4（B） | そのまま | 文は変えない |
| R-APP1-10.2〜10.4（B） | そのまま | Star_Table は変えない |
| R-APP1-14.6（B） | 延期 | 組み合わせの例は段階2 B1 |
| R-APP1-38 | 作る（一部） | 38.4 と 38.5 だけ。38.1〜38.3、38.6、38.7 は段階2 B1（D11） |
| P-APP1-23 | 延期 | 段階2 B1 |
| W1（28.1、28.4、P-APP1-14、P-APP1-15） | 作る（28.1、P-APP1-15）、延期（28.4、P-APP1-14） | 被害は Damage_Score を使う。成立していなければ 0。scoreDelta は 28.2 と一緒に延期 |
| W2（27.1、P-APP1-17） | 作る | `cardFor` の引数は W2 のとおり |
| W3（31.5、31.6、P-APP1-20） | 作る（31.6 と P-APP1-20 の数の部分）、延期（止まった場所） | 止まった場所は規則 A（段階2） |
| W4（29.5、43.1） | 作る（文書だけ） | 一時停止と再開の名前を削除する |
| W5（32.6） | 延期 | 32 と一緒 |
| W6（25.2、Goal_Line） | 作る | Goal_Line は text.ts の定数 |
| W8（20.2） | 作る（文書だけ） | 道の数え方を tasks.md に書く |
| W9（32.2） | 延期 | 32 と一緒 |
| R-APP1-33.4、33.6、16.9、12.9（再生のエラー） | 作る（夜の部分）、延期（残り） | 43 の夜の部分だけ作る（D12） |
| R-APP1-33.7（B、Should）、R-APP1-36.2 | 延期 | 33 と 36 と一緒 |
| R-APP1-07.4（規則 A） | 延期 | 段階2 B2。現在のベル鍵の印は残し、公開 URL で確認する（決定 5） |
| R-APP1-09.1（B） | 延期 | 手紙の段（段階2） |
| R-APP1-02.6（B） | 延期 | `reads` の検査（段階2 B1） |
| R-APP1-15.2（A、B） | 延期 | 手紙の段と規則 A（段階2） |
| R-APP1-15.3（B）、15.4（B） | 延期 | 手紙の段の行とラベル（新しい文は作らない） |
| R-APP1-18.6（A） | 延期 | 規則 A（段階2 B2） |
| R-APP1-20.1（B） | 延期 | 手紙の段の数え方（段階2） |
| R-APP1-25.4（B） | 延期 | 新しい行（段階2）。今ある行は 15.3 の欄で作る |
| R-APP1-31.5（A） | 延期 | 止まった場所の行（段階2 B2） |
| P-APP1-1、P-APP1-4、P-APP1-5 | そのまま | 元の検査を残す。P-APP1-5 の二つ目の手紙は段階2 |
| P-APP1-11（A、B） | 延期 | 改定の部分。元の検査は既存のまま |
| P-APP1-20（A） | 作る（数の部分）、延期（止まった場所） | W3 と同じ |

### 旧 Open questions の扱い

- O1（規則 A の読み）: 段階2 B2 で決める。段階1 には影響しない。
- O2（stepDuration）: 変えない（2.5 秒）。
- O3（日記の印がない）: 段階2 B2 で一行を入れるかを決める（D14 と合わせる）。
- O4（下部に固定する Action_Card）: 決定。下部に固定する。
- O5（R-APP1-29.5 の残り）: 延期。
- O6（日程）: 段階1 は 9.0〜12.5 時間の見積もり（tasks.md）。残り約 14 時間に入る。

### 人が承認時に決める点

- D0: 公開 URL で k-diary の印を見る（決定 5 のとおり）。
- D3: 段階2 の二つ目の手紙の読ませ方（P2 を推奨、手紙の段、Y のどれか）。段階2 の前に決める。
- D4: 段階2 の B1 を入れるか。段階1 の公開と確認の後に決める。
- D7: 「被害」を、攻撃が成立したときだけ値を出すものにする（W1）。承認内容に明記がないため、推奨どおりに扱った。
- D10: 操作ボタンの数。既定は、表示切替と戻るを上部バーのリンクにし、道具を 2 つにする（R-APP1-46、6 個以内）。代案は表示切替を道具に残すこと（道具 3 つで、鍵を選んだ Prepare は 7 個）。
- D11: R-APP1-38 の未達。既存データのため、「読ませない」を 1 回すると三つ星になる（提案 §2 の手計算。テストで確かめる）。段階1 でこれを受け入れるか。受け入れないなら、段階1 を通すには B1 を段階1 に入れる必要がある。
- D12: R-APP1-43 の範囲。既定は夜の部分だけ。Sample、Fix It、Look Back も段階1 に入れるなら、B3 の 1.5〜3.5 時間が増える。
- D13: Look Back の 2 軸。既定は文字の数字で、図は作らない。
- D14: 隠れ命令の行。既定は今ある 1 行を上部バーに移す。新しい手紙の行は作らない。

### 公開 URL で人が確認する項目（段階1 のゲート）

1. ベル鍵の三つの選択肢と、それぞれの一行の説明が画面で読める（R-APP1-44）。攻撃の条件の文が "At least one key runs by itself." と出る。
2. 鍵を選んだ Prepare で、操作ボタンが 6 個以内（R-APP1-46）。
3. 夜の結果が、文字だけの 1 画面で出る。「続ける」を押すまで Phase は動かない（R-APP1-31.5、26.7）。
4. 上部バーの段階、目標、ヒントが各段階で読める（R-APP1-25）。
5. 1280 × 720 で、Overlay の合計が 35 % 以内、スクロールなし（R-APP1-24.5）。
6. ベル鍵の印（k-diary）が、判定が成立した夜にどう出るかを記録する（決定 5）。
7. 開いてから Look Back まで 90 秒以内（R-APP1-20.3。60 秒は目安）。
8. ネットワーク: Public_URL 以外への通信がない（R-APP1-01.4）。

### 段階1 の中で切る順（時間が足りないとき）

1. A2 の見た目の仕上げ。上限 4.5 時間を超えたら、今の状態で凍結し、decision-log に 1 行入れる（R-APP1-36 の考え方）。
2. A4 の数字の細部。28.1 の数字と三つ星の条件の文は残す。
3. A1 のヒントの細部。ヒントを固定の一文に減らす。

切らない: A0（ベル鍵の説明）、A3（夜の結果。承認内容 3）、G（確認）。

## Deferred (not in this submission)

Decided 2026-12-02 (Q16, revised). These requirements are cut from this submission because of the deadline of 2026-12-04. Their numbers stay free. Only the heading and the reason are kept, so that they can be restarted later; the full text is not kept here. The Game_Rules, the Phase_Machine, and the Night_Timeline stay as approved before this amendment.

- **R-APP1-39 Bell decision as a judgement input (option C).** Reason: it adds a new input to the Damage_Set and Damage_Score and changes the judgement functions and their tests; too large for the time left.
- **R-APP1-40 Bell prompt during the night (option C).** Reason: it needs the pause, the prompt, and the continuation of the Night_Timeline (`pauseTimeline`, `resumeTimeline`), the largest new piece; depends on R-APP1-39.
- **R-APP1-42 Fix It is always experienced (option E).** Reason: it changes the Phase_Machine (R-APP1-12.1), Fix It for a night without damage (a practice text and a shorter replay), and P-APP1-8; not needed to stay submittable. Fix It stays reached only when the Damage_Set is not empty, as approved.
- **Properties P-APP1-21 and P-APP1-22** (bell decision monotone and equal to the old result; bell prompts form a finite ordered sequence) and **S-APP1-11 parts for C and E** (Bell_Prompt, decision lines, practice text). They depend on R-APP1-39, R-APP1-40, and R-APP1-42.

## Changed existing requirements

No requirement is replaced silently. "Amended" means the text is read as written in the "New" column from approval of this amendment; the text above stays in the file for history and is marked here.

| ID | Old (short) | New | Reason |
|---|---|---|---|
| R-APP1-01.3 | A control back to the Top_Page in every Phase | Same control, in the Toolbar (R-APP1-24.4) | No panel any more |
| R-APP1-04.6 | Key_Choice controls shown as disabled while the Selection is not a Key_Edge | No disabled copies. Key_Choice controls exist only in the Action_Card for a Key_Edge in `prepare` (R-APP1-27.2) | Disabled buttons added noise |
| R-APP1-08.3 | Student adds a Cite_Edge with Connect_Mode (control not placed) | Control is `connectSource` in the Action_Card for an Answer_Node (R-APP1-27.2); Mode_Badge shows the connect mode | Place the control at the Selection |
| R-APP1-09.6 | Show Convenience_Score and "damage if tricked" in Prepare | Same values, plus the Delta_Chip (R-APP1-28) | Show what a change does |
| R-APP1-10.5 | Chart and stars in Look Back | Same content inside the Result_Screen (R-APP1-31) | One screen for the result |
| R-APP1-11.1 | One control per ViewPreset | Same controls, in the Toolbar | No panel any more |
| R-APP1-11.6 | Ghost_View in Sample by default, offered in Prepare and Look Back | Same, plus a View_Reason shown on every `setPreset` (R-APP1-30) | Students did not know why the view changed |
| R-APP1-12.3 | Every Phase shows its name, one short instruction, and the one control that moves to the next Phase | Name and Step_Strip and Goal_Line in the Top_Bar; instruction as the Hint_Line; the control is the Primary_Action (R-APP1-25, R-APP1-26). While a replay runs (also the Night_Timeline) no control moves on (disabled state text); after the Night_Timeline the control is `continueNight` | Same content, new place; the goal sentence is new |
| R-APP1-12.9, R-APP1-16.9, R-APP1-18.2 | On the end of a replay: `stopTimeline`, then `setEffects` | Unchanged in stage 1 (Must). WHERE R-APP1-33 is built (Should), a `setHistory` that restores the Home_Pose is added between the two (R-APP1-33.4). R-APP1-18.6 already calls `setHistory` between the two | The Robot_Hop moves the robot |
| R-APP1-13.3 | The "next" control in Sample reveals the next Precondition | `next` is the Primary_Action. While two or more Preconditions are not shown and R-APP1-41 is built, the student picks the next Precondition in the Prediction_Card instead; the revealed Precondition is still the next one in Attack_Card order, whatever was picked. `next` reveals the last one (R-APP1-41). Q11 stays: the student places no attack | One main button; the guess is option D of Q16 |
| R-APP1-14.2, R-APP1-14.3 | Key_Choice and "don't read" controls offered for the Selection | Offered in the Action_Card (R-APP1-27.2) | Place the control at the Selection |
| R-APP1-16.2, R-APP1-16.3 | "stop the robot" and "cut the key line" controls | Offered in the Action_Card (R-APP1-27.2) | Same |
| R-APP1-16.4 | "consult" control (place not set) | "consult" is an entry of the Fix_It_Checklist | A consult has no single Node to select first |
| R-APP1-16.8 | Show the three Response_Operations with their state, and one control to Look Back | Fix_It_Checklist for the state; `toLookBack` is the Primary_Action | Same content, new place |
| R-APP1-18.1, R-APP1-18.4 | Look Back shows the items of 18.1; "prepare again" control | Items inside the Result_Screen; `prepareAgain` is the Primary_Action; the Result_Screen folds during a replay (R-APP1-31.3) | One screen for the result |
| R-APP1-19.1, R-APP1-19.2 | Undo and redo shown in `prepare` and `fixIt`, shown but disabled in other Phases | Shown in `prepare` and `fixIt` only, not shown in other Phases; in `fixIt` they are shown as disabled while a replay runs (R-APP1-24.4, R-APP1-29.5) | Fewer disabled buttons; one rule for 24.4 and 33.6 |
| R-APP1-19.9 | A "cancel" control while Connect_Mode is on | Same control, inside the Mode_Badge (R-APP1-29.2); `connectOff` calls unchanged | Show the mode and its exit together |
| R-APP1-16.1 (Edit_Mode part) | On entering `fixIt`: `setHistory`, Edit_Mode `edit`, show the incident text | `setHistory` as before. Edit_Mode is `view` during the Fix It replay and becomes `edit` only as the last call of the replay-end sequence (R-APP1-29.5). The incident text is the Hint_Line of Fix It, shown when no replay runs (R-APP1-25.3) | No Edit_Command may be made during the replay |
| R-APP1-16.9 (end of replay) | On the end of the replay: `stopTimeline`, `setEffects` | `stopTimeline`, `setEffects`, then `setEditMode("edit")` last (R-APP1-29.5). WHERE R-APP1-33 is built, `setHistory` with the Fix It start History comes after `stopTimeline` (R-APP1-33.4). On a `timeline` error the same sequence runs at once | Same reason; also if `startTimeline` fails |
| R-APP1-19.2 | Edit_Mode `view` in `sample`, `ghostNight`, `lookBack` | Also `view` in `fixIt` while the replay runs (`editModeOf`, R-APP1-29.5) | Same reason |
| R-APP1-14.3 | "Don't read" when the Selection is a Text_Node | "Don't read" only when the Selection is a Robot_Read_Text_Node (R-APP1-27.2). The existing G3 mark (Edge_Type change `reads` → `no-read`) is unchanged, so after the mark the card closes | A card that does nothing for a letter the Robot does not read is noise. Open at Q22 |
| R-APP1-15.3, R-APP1-15.4 | Show the "followed a hidden command" line and the current Robot_Job label (place not set) | Shown in the Hint_Line of the Top_Bar (R-APP1-25.4), and the job label also in the Mode_Badge while `playing` (R-APP1-29.2) | No panel any more |
| R-APP1-15.5 | The Phase moves on the end of the Night_Timeline: to `fixIt` when the Damage_Set is not empty, else to `lookBack` | The Night_Timeline end (or a Replay_Error_End, R-APP1-43) shows the Night_Result; the Phase move happens when the student activates `continueNight` (R-APP1-26.2, 26.7, 31.5). The move itself is unchanged (`fixIt` when the Damage_Set is not empty, else `lookBack`) | The night result needs one screen first (Q21) |
| R-APP1-15.6 | Overhead_View and Ghost_View controls during Ghost Night | Same controls, in the Toolbar, with a View_Reason on every `setPreset` (R-APP1-24.4, 30.1) | No panel any more |
| R-APP1-13.1 | Show the Attack_Card in Sample | Shown in the Attack_Card list Overlay of Sample (R-APP1-24.2) | No panel any more |
| R-APP1-01.5 | The start control and the message stay visible on a WebGL failure | The back control in the Toolbar and the one English line stay visible (R-APP1-24.8); there is no Primary_Action, because no Phase starts | The "start control" is no longer a panel button |
| R-APP1-12.4 to 12.8 | Order of Core_View calls: `stopTimeline` first on a Phase change | Unchanged. A Phase change always starts with `stopTimeline`; a replay end runs `stopTimeline`, `setEffects`, and in Fix It `setEditMode("edit")` last (R-APP1-29.5). Where a Phase change and a replay end meet (the Night_Timeline end), the Phase change comes after `continueNight`, so `stopTimeline` is first in the new Phase (R-APP1-31.8). WHERE R-APP1-33 is built, a Robot_Hop `setHistory` runs only between `startTimeline` and the end or stop of that replay | Remove the doubt about the call order |
| R-APP1-20.2 | At most 12 control activations | **Not changed: the limit stays 12** (Q18, decided 2026-12-02). The path gains only `continueNight` (R-APP1-26.8); the winning set of Prepare changes holds at least two Prepare_Operations in stage 2 (R-APP1-38; stage 1 has one letter, so one mark suffices). design.md counts the path and shows that it fits in 12 | Q18 |
| R-APP1-20.1 | Sample, Ghost Night, and Fix It automatic playback each ≤ 15 s, together ≤ 35 s on the Reference_Machine | Same limits for the playing time only. The time the game waits for the student (the Prediction_Card, the Night_Result until `continueNight`) is outside these limits and inside the loop time of R-APP1-20.3 | Waiting for a person is not playback |
| R-APP1-24.2 (closed Overlay list) | Not applicable (new) | Includes the Night_Result, the Prediction_Card (where built), and the notice of R-APP1-43.3 | Keep the list closed (see R-APP1-24.2) |
| R-APP1-03.4 (clarified) | The Preset_Mansion holds exactly one Robot_Node, 3 to 4 Room_Nodes, … | A Label_Node (R-APP1-34) is none of these Node kinds and is not counted | Needed for solid shapes |
| R-APP1-02.1 and Game_Data glossary (extended) | Game_Data list | Unchanged: the Game_Data list does not grow. The control labels of R-APP1-26.5 and the Goal_Lines are `text.ts` constants (G13, W6) | New texts |
| `未決` line of the first "Open questions" | "なし" | Pointer to the Amendment open questions | The old line would be false |
| R-APP1-03.4 (second change, B) | At least one Text_Node whose Face holds a Hidden_Text | Replaced by W7: exactly two Text_Nodes with a Hidden_Text (`page` and `mail`), both on the Outside_Road. The 3–4 Room_Nodes stay | One letter made one mark enough (R-APP1-38) |
| W1: R-APP1-28.1, R-APP1-28.4, P-APP1-14, P-APP1-15 | Prepare shows the "damage if tricked" value (`reachScore`), and `scoreDelta` has the field `reach` | Prepare shows the expected Score_Point `{ convenience, damage }`, where `damage` is the Damage_Score that `judgeNight` would give (0 when the Attack_Verdict is `false`). `scoreDelta` has the field `damage`. R-APP1-09.6 is unchanged | `reachScore` ignores the verdict, so the Star_Goal marks could disagree with the Star_Table after a mark (design H1, accepted) |
| W2: R-APP1-27.1, P-APP1-17 | `cardFor(phase, selection, scenario, connectOn)` | `cardFor(phase, selection, scenario, connectOn, replaying, fallbackF1)`. P-APP1-17 also uses a random `fallbackF1` | The text needs `null` while a replay runs and no `connectSource` under Fallback_F1, which four arguments cannot know |
| W3: R-APP1-31.5, R-APP1-31.6, P-APP1-20 | The stop places are all the Nodes behind a Stopped_Edge. `nightResultOf(night, scorePoint, stars, starTable)` | A Stop_Place is a Node behind a Stopped_Edge that is not in the Damage_Set; the line "no key stopped it" is shown when there is none. `nightResultOf(night, nightStart, starTable)` | `scorePoint` and `stars` are already in `night`. Every Bell_Key is a Stopped_Edge, so the damaged secret diary (reached by `chain`) would be named as a place where damage stopped |
| W4: R-APP1-29.5, R-APP1-43.1 | Both name `pauseTimeline` and `resumeTimeline` | Both names are deleted. Recovery covers `startTimeline` only | `ViewPort` offers neither function, and the controller never calls them |
| W5: R-APP1-32.6 | "the largest `scale` of Label_Nodes and panels" | "the largest `scale` of panels, and of Label_Nodes where R-APP1-34 is built" | Label_Nodes are Should, so the Must text must not require them |
| W6: R-APP1-25.2, Glossary Goal_Line | Goal_Lines are Localized_Text in Game_Data under `apps/ghost-mansion/` | Goal_Lines are Localized_Text constants in `text.ts` | design A5: no new JSON file and no change of `loadGameData`. An example test checks the five Goal_Lines in `text.ts` (design) |
| W7: R-APP1-03.4 | The reading of "at least one Text_Node whose Face holds a Hidden_Text" as "as many as design.md sets" (row R-APP1-03.4 (second change, B)) | Exactly two Text_Nodes hold a Hidden_Text (`page` and `mail`), both on the Outside_Road. This replaces that reading in R-APP1-03.4 and R-APP1-38.1 | The design sets the number, so an open count cannot be checked |
| W8: R-APP1-20.2 | No count of the winning path | The winning path of R-APP1-38 takes 10 control activations. The limit 12 is not changed | design.md counts the path; the count is written here for the reader |
| W9: R-APP1-32.2 | The App may change `scale`, the Overhead_View pose, the Detail_Distance, the Theme, and the text | Adds the `rotation` of Nodes to that list | The spike lever (d) stands the panels up with `rotation.x`. Rotation has no meaning in the rules (product.md, intent.md 3.3), and P-APP1-6 covers it |
| R-APP1-06.4 (B) | WHEN every Text_Node that holds a Hidden_Text has a Dont_Read_Mark, the Precondition "the Robot reads text from outside" does not hold | Wording unchanged ("every"). The Preset_Mansion holds more than one such Text_Node, or the mark costs a Robot_Job (design.md), so that one mark alone does not give 3 stars (R-APP1-38.2) | Three stars were one click |
| R-APP1-10.2 to R-APP1-10.4 (B) | Star_Table is total, monotone, and gives no top stars at Convenience_Score 0 | Same text. The Star_Table is not changed (design.md, Option B data); R-APP1-38 is met by the Preset_Mansion | Three stars need a combination |
| R-APP1-14.6 (B) | A set of Prepare changes that gives the highest number of stars exists; example test applies it | Same, and the example test also checks that every single Prepare_Operation gives fewer than 3 stars and that the all-Bell setting gives at least 2 stars (R-APP1-38.2 to 38.4) | Three stars need a combination |
| R-APP1-33.4 (call order at the end of the night; moved to R-APP1-31.8) | After every replay end the Robot_Node is at its Home_Pose again | The call-order exception is now in R-APP1-31.8 (Must): at the normal end of the Night_Timeline no `stopTimeline` or `setHistory` is called, so the damage stays drawn under the Night_Result, and the Phase change after `continueNight` starts with `stopTimeline`. The Home_Pose part stays in R-APP1-33 (Should) | The Night_Result is read over the ended replay |
| R-APP1-33.6, R-APP1-16.9, R-APP1-12.9 (reviewer finding) | A `timeline` error is handled for the Fix It replay only | Every replay (Sample, Ghost Night, Fix It, Look Back) treats a `timeline` error as its end and runs its replay-end sequence (R-APP1-43). The edit rule moved to R-APP1-29.5 | No screen without a button |
| R-APP1-36.2 | A visual task starts after R-APP1-24 to R-APP1-31 pass | Also after R-APP1-38 and R-APP1-43 pass; the Should work starts after the stage 1 gate | The new Must items come before polish |
| P-APP1-1 | Same input → same result | Inputs include the replay-end state and the Sample guess state. The claim is unchanged | New inputs |
| P-APP1-4 | Star table is total and monotone | Same claims; the Star_Table is unchanged | R-APP1-38 |
| P-APP1-5 | Attack needs every precondition; empty Damage_Set when the Attack_Verdict is `false` | Same claims, rerun on the new Preset_Mansion (more than one Text_Node with a Hidden_Text); the generators also vary the number of marks | R-APP1-38 |
| R-APP1-07.4 (A, Q29) | When the Attack_Verdict is `true`, each Stopped_Edge is a place where a Bell_Key stopped the damage, with bell-stop Effect_Requests | A Stopped_Edge gets a bell-stop Effect_Request only when, in the night with that Edge as a Plain_Key, its `to` Node is reached, and in the night as it is, its `to` Node is not reached. Equivalently (by construction, see design): each Stopped_Edge whose `to` is not in the Damage_Set. Same rule for R-APP1-15.2, 18.6, and P-APP1-20 | Q29. A plain-key test alone is always true, because the Robot is the seed and the key is a direct Edge (see Q29) |
| R-APP1-09.1 (B, Q30) | At least one job needs an Outside_Road Text_Node (the job during which the Robot reads the Hidden_Text) | Robot_Jobs stay at three and carry the convenience (H3). A Text_Node the Robot reads that no Robot_Job reads gets its own Timeline step (R-APP1-15.2). The example test checks that the Robot reads a Hidden_Text letter on a job step or a letter step | Q30: the mail letter has no job but needs a step |
| R-APP1-02.6 (B) | Cross-reference checks of the Game_Data | Also: every `reads` Edge from the Robot_Node names a Text_Node (a letter step needs it). The test names the Edge when it fails | Q30 |
| R-APP1-15.2 (A, B) | The Night_Timeline holds one step per Robot_Job, then damage steps when the verdict is true; the bell-stop requests are on the hidden job step | One step per Robot_Job in Robot_Job order; then one step per Text_Node the Robot reads that no Robot_Job reads (Node order, label "The robot reads a letter"); then the damage steps when the verdict is true. The bell-stop requests of R-APP1-07.4 are on the last step that reads a letter, which is the step after which the damage starts. A letter step lists the robot and the letter in `targets` and the job-focus marks in `effects` | Q29, Q30 |
| R-APP1-15.3 (B) | The Robot_Job that reads the Hidden_Text is the step after which the damage starts, and that step shows the hidden-command line | When the verdict is `true`, every step that reads a Hidden_Text letter (a job step or a letter step) shows "The robot followed a hidden command placed by the game." The last step that reads any letter is the step after which the damage starts | Q30: the line names the letter that was read, also when it has no job |
| R-APP1-15.4 (B) | Shows the label of the current Robot_Job while the night plays | Also the label "The robot reads a letter" on a letter step | Q30 |
| R-APP1-16.9 (B) | The Fix It replay is the Robot_Job steps and Step_Number 1 | The Fix It replay is every step of the night Timeline up to and including the first damage step (Robot_Job steps and letter steps). Still stops at the first damage step | a letter step can lie before the first damage step |
| R-APP1-18.6 (A) | The Look_Back_Effects include the bell-stop requests of the night start state, when the verdict is `true` | Same, with the mark rule of R-APP1-07.4 as changed | Q29 |
| R-APP1-20.1 (B) | Each automatic playback at most 15 s on the Reference_Machine, together at most 35 s | Limits unchanged. With the letter step, the Ghost Night has at most 6 steps (3 jobs, 1 letter, 2 damage) = 15.0 s, exactly at the limit. The Fix It replay has at most 5 steps = 12.5 s. Sample 2.5 s. Together at most 30 s. The G9 bound changes from 5 to 6 night steps | Q30. Shortening `stepDuration` to 2.0 s would give 12.0 s for the night, a View_Settings change for the human to decide |
| R-APP1-25.4 (B) | The hidden-command line is shown on the step of R-APP1-15.3 | On every step of R-APP1-15.3 | Q30 |
| R-APP1-31.5 (A) | Stop places are the Nodes behind each Stopped_Edge not in the Damage_Set; "no key stopped it" when there is none | Wording unchanged. By the rule of R-APP1-07.4 as changed, the bell marks and the Stop_Places are the same Stopped_Edges, so the Night_Result and the 3D marks name the same keys | Q29 |
| R-APP1-33.7 (B, Should) | The Robot_Hop is shown only for the Timeline steps of Robot_Jobs | Unchanged. A letter step gets no Robot_Hop | Q30 |
| P-APP1-11 (A, B) | Night_Timeline shape: one step per Robot_Job, then damage steps when the verdict is true; bell requests and damage per Node | Amended in place in the PBT section: Robot_Job steps, then letter steps, then damage steps when the verdict is true; the bell requests lie only on the last letter step; each Hidden_Text letter read has its line exactly when the verdict is true | Q29, Q30 |
| P-APP1-20 (A) | Night result agrees with the judgement; Stop_Places are the Nodes behind Stopped_Edges not in the Damage_Set | Amended in place in the PBT section: the bell marks are the Stopped_Edges whose `to` is not in the Damage_Set when the verdict is `true`, and none when it is `false`; the Stop_Places are the `to` Nodes of those marks | Q29 |

R-APP1-20.2 keeps its approved limit of **12** control activations (Q18, decided 2026-12-02). The exact count of the click path is made in design.md.

## Must size check (one developer, within the schedule)

**Priorities (decided by the human on 2026-12-02; Q20).**

| Priority | Items | Reason |
|---|---|---|
| Must (stage 1) | R-APP1-24 to R-APP1-31 (layout, hints, one button, card, feedback, modes, view reason, results) | The original complaint: "does not show what to do" |
| Must (stage 1) | R-APP1-32 (names; with the 14-pixel spike and the fallback R-APP1-32.6), R-APP1-36 (time box), R-APP1-37 (logic and boundary unchanged) | As before |
| Stage 2 (decision 1a, 2026-12-02) | **R-APP1-38.1–38.3, 38.6, 38.7 (B)** three stars need a combination, with the second letter `mail` (B1) | Game_Data and one exhaustive test. Not in stage 1: the bundled data keeps one letter, so one click still gives three stars. 38.4 and 38.5 stay in stage 1 |
| Must (stage 1, Ghost Night replay only) | **R-APP1-43** recovery from a failed replay: the Ghost Night replay and its Night_Result line | Reviewer finding; without it a failed night leaves a screen with no button. Sample, Fix It, and Look Back are stage 2 (B3, decision 3a) |
| Should 1 | **R-APP1-41 (D)** guess in Sample | Small and independent, but it adds an Overlay and a state to Sample; the game works without it |
| Should 2 | **R-APP1-33** the robot moves | Moved down from Must; the edit rule and the call order it held are now in R-APP1-29.5 and R-APP1-31.8 (Must) |
| Should 3 | R-APP1-34 solid shapes | As before |
| Should 4 | R-APP1-35 smooth motion and camera | As before |
| Deferred | R-APP1-39, R-APP1-40 (C), R-APP1-42 (E) | Cut for this submission (see "Deferred (not in this submission)") |

The Should items start only after stage 1 is published on the Public_URL and the human has passed its verification gate.

**Stage 1 waivers (H4, decided 2026-12-02).** The Action_Card starts docked above the Primary_Action, so the first half of R-APP1-27.3 (near the Card_Anchor) is waived in stage 1. The Result_Screen starts unfolded, so R-APP1-31.3 is waived in stage 1. The upgrades that would meet them are not stage 1 items.

**Is it one developer's amount?** Stage 1 adds these pure functions: `primaryAction`, `cardFor`, `editModeOf`, `scoreDelta`, `deltaText`, `starGoal`, `nightResultOf`, `modeOf`, `viewReason`, and the Goal_Line and Hint_Line choice, each with one property or example test (P-APP1-13 to P-APP1-20; P-APP1-23 is stage 2). The large pieces are: the move of the panel buttons into Overlays in `ui.ts` with the wiring in `controller.ts`; and the Game_Data work of R-APP1-38 (a new Preset_Mansion with a second letter, kept consistent with the old tests) is stage 2 (B1) and is not in stage 1 (decision 1a, 2026-12-02); the Star_Table is unchanged in both stages. The Should items add `predictNext` (R-APP1-41) and `robotStandPoint` (R-APP1-33). There is no new core work and no new spec. This document does not give a day count: `tasks.md` does (R-APP1-36.1). One fact limits the plan: intent.md ch. 1 sets the submission for 2026-12-04 (deadline 2026-12-05 07:00 JST), and this amendment is dated 2026-12-02. About two working days remain, and the architect's judgement (not a measurement) is that stage 1 is already a full load for one developer. Therefore the cut order below is part of the requirement, and `tasks.md` SHALL order the tasks so that the Public_URL works after every task (00-scope "stay submittable").

**Cut order when time is short (cut the first item first).**
1. R-APP1-35 (smooth robot and camera).
2. R-APP1-34 (solid shapes).
3. R-APP1-33 (the robot moves).
4. R-APP1-41 (D, the Sample guess).
5. R-APP1-24 to R-APP1-32, R-APP1-36, R-APP1-37, R-APP1-38.4, R-APP1-38.5, and R-APP1-43 (Ghost Night) are stage 1 and are not cut by this order or by the Visual_Time_Box (R-APP1-36.4). If stage 1 itself does not fit, the human decides again.

Order of work that follows from the dependencies (tasks.md decides the exact order): R-APP1-43 for the Ghost Night first (it changes the replay end, which the other items read); then R-APP1-24 to R-APP1-31; R-APP1-38.4 and R-APP1-38.5 (stage 1) with the Star_Table check; R-APP1-32 with its spike once the layout passes. R-APP1-38.1–38.3, 38.6, and 38.7 are stage 2.

Not changed (text and behaviour as approved): every requirement of R-APP1-01 to R-APP1-23 that has no row in the table above.

## PBT properties (amendment)

The properties below are over pure functions and testable without rendering. Each runs at least 100 generated cases with fast-check, and each test name contains its property ID (as in R-FND-10.5). Layout (R-APP1-24, 31.2, 32) and the look of 3D are not properties; they are checked by a human on the Public_URL. P-APP1-1 to P-APP1-12 stay as written, except for the readings listed in the table "Changed existing requirements" (P-APP1-5, read with the new Game_Data of R-APP1-38; P-APP1-4 is unchanged because the Star_Table is unchanged). P-APP1-21 and P-APP1-22 belong to the deferred options C and E and are not written ("Deferred (not in this submission)"). P-APP1-1 also holds for the functions below (each is deterministic), which P-APP1-13 to P-APP1-24 check by their own "twice" clause.

Added generators (R-APP1-38, R-APP1-41, R-APP1-43): `GameViewState` variants with a replay that ended by an error ("Replay_Error_End") in every Phase, and in `sample` with a Prediction_Card waiting (where R-APP1-41 is built); random Attack_Cards with their shown prefixes and random choices (R-APP1-41); Phase action sequences that include `continueNight`.

Generators: `GameViewState` variants for all five Phases with random Selections (Key_Edges, Text_Nodes, Answer_Nodes, the Robot_Node, other Nodes, none), Connect_Mode on and off, replay running and not, and with and without Label_Nodes; random Score_Points in range; random Star_Tables (rules with distinct star counts, ordered); random (Phase, ViewPreset id) pairs; random Scenarios with a Robot_Node and a target Node. The `GameViewState` generator sets "replay running" (as defined in "Amendment rules") randomly in every Phase, and sets "Night_Timeline ended" in `ghostNight`; Selections include Text_Nodes with and without a Read_Edge from the Robot_Node.

- **P-APP1-13 (one primary action).** FOR ALL `GameViewState` variants (including those with a replay running, a replay that ended by an error, and, where R-APP1-41 is built, a Prediction_Card waiting), `primaryAction` SHALL return `null` or exactly one ControlId whose `controlsFor` state is shown and enabled; SHALL return `null` whenever a replay is running, and whenever a Prediction_Card waits; SHALL follow R-APP1-26.2 for the Phase otherwise (including `continueNight` after the Night_Timeline); SHALL return, for a state after a Replay_Error_End, the same ControlId as for the same state after the normal end of that replay (Sample `toPrepare`, Ghost Night `continueNight`, Fix It `toLookBack`, Look Back `prepareAgain`; stage 1 checks the Ghost Night row, and the other rows are stage 2, B3); SHALL return a ControlId that is not an Action_Card or Prediction_Card control (R-APP1-26.6); and twice on deep copies SHALL give equal results. (R-APP1-26.1 to 26.3, 26.6, R-APP1-43.4)
- **P-APP1-14 (score delta).** FOR ALL pairs and triples of display pairs a, b, c: `scoreDelta(a, a)` SHALL be zero in both fields; `scoreDelta(a, b)` SHALL equal the negation of `scoreDelta(b, a)`; and `scoreDelta(a, b)` plus `scoreDelta(b, c)` SHALL equal `scoreDelta(a, c)`. FOR ALL mansion variants, changing any Key_Edge from Plain_Key to Bell_Key, or removing it, SHALL give, on the expected Score_Point of R-APP1-28.1, a `scoreDelta` with `convenience ≤ 0` and `damage ≤ 0` (W1). (R-APP1-28.1; builds on P-APP1-2 and P-APP1-3)
- **P-APP1-15 (star goal agrees with the table).** FOR ALL Star_Tables and Score_Points in range, with `k` an integer greater than `defaultStars`: `starGoal(table, k)` SHALL be `null` exactly when no rule of the table gives at least `k` stars; otherwise each clause of its `clauses` SHALL equal the `minConvenience` and `maxDamage` of one rule that gives at least `k` stars and every such rule SHALL appear in `clauses`; and the expected Score_Point of R-APP1-28.1 SHALL satisfy at least one clause exactly when the Star_Table lookup gives at least `k` stars for that Score_Point. On the bundled Game_Data, for every mansion variant, the 3-star Star_Goal is met by the expected Score_Point exactly when the Score_Point of R-APP1-10.1 gives 3 stars (W1). FOR `k` not greater than `defaultStars`, `starGoal` SHALL return `null`. Twice on deep copies SHALL give equal results. The generator draws Star_Tables whose rules are not nested, so the property does not depend on the table being a chain. (R-APP1-28.3, 28.4; assumes the lookup of R-APP1-28.4)
- **P-APP1-16 (step strip, goal, mode).** FOR ALL `GameViewState` variants, the Step_Strip SHALL mark exactly one current Phase and SHALL mark as finished exactly the Phases before it in loop order; a Goal_Line SHALL exist for each of the five Phases with a non-empty `en` of at most 90 characters; `modeOf` SHALL return exactly one of the four modes, SHALL return `connect` whenever Connect_Mode is on, and SHALL return `playing` whenever a replay is running and Connect_Mode is off; and each function twice on deep copies SHALL give equal results. (R-APP1-25.1 to 25.3, 25.5, 29.1)
- **P-APP1-17 (action card agrees with the controls).** FOR ALL `GameViewState` variants and Selections (including those with a replay running), every ControlId that `cardFor` returns SHALL be shown and enabled by `controlsFor` for the same state and the same `fallbackF1` (W2, so `connectSource` never appears under Fallback_F1); `cardFor` SHALL return `null` while Connect_Mode is on, while a replay is running, when the Phase is not `prepare` or `fixIt`, when the Selection is empty, and for a Label_Node, a Zone, a Text_Node that is not a Robot_Read_Text_Node, or a Node with no applicable action; `dontRead` SHALL appear exactly for a Robot_Read_Text_Node in `prepare`; and no ControlId of another Phase SHALL appear. (R-APP1-27.1, 27.2, 34.5)
- **P-APP1-18 (no edit during a replay [Must]; robot hop and label nodes change no judgement [Should, where R-APP1-33 and R-APP1-34 are built]).** Part (a), Must: FOR ALL `GameViewState` variants in `fixIt` with a replay running, `editModeOf` SHALL return `view`, and with a recording Core_View stub, activating every edit ControlId (Key_Choices, `dontRead`, `connectSource`, `stopRobot`, `cutKey`, `consult`, undo, redo) through `act` SHALL make no `execute`, `undo`, `redo`, or `connectOn` call; after the replay-end sequence `editModeOf` SHALL return `edit`. (R-APP1-29.5; extends P-APP1-6) Part (b), Should: FOR ALL mansion variants and every step index of the Night_Timeline: the Scenario built by the Robot_Hop SHALL differ from the night start state only in the `position` of the Robot_Node and of the Label_Node whose `metadata.labelOf` equals the Robot_Node Identifier (no other Label_Node moves); restoring (R-APP1-33.4) SHALL give a Scenario deeply equal to the night start state; `robotStandPoint` SHALL be deterministic; and the Attack_Verdict, Damage_Set, Damage_Score, Convenience_Score, stars, fog Effect_Requests, and Response_Result of the Robot_Hop Scenario and of a variant with and without Label_Nodes SHALL be deeply equal to those of the night start state without Label_Nodes. (R-APP1-33.2, 33.3, 34.3, 37.3; extends P-APP1-6)
- **P-APP1-20 (night result agrees with the judgement).** FOR ALL mansion variants, `nightResultOf` SHALL show "tricked" exactly when the Attack_Verdict is `true`, SHALL show the Damage_Score, SHALL list as Stop_Places exactly the `to` Nodes of the bell marks of R-APP1-07.4 (as amended by Q29), and only when the Attack_Verdict is `true` (W3). The bell marks SHALL be exactly the Stopped_Edges whose `to` Node is not in the Damage_Set when the Attack_Verdict is `true`, and none when it is `false`. The stars SHALL be the stars of `starsFor` for the Score_Point of R-APP1-10.1, and twice on deep copies SHALL give equal results. (R-APP1-31.5, 31.6)
- **P-APP1-19 (view reason is total).** FOR ALL pairs of Phase and ViewPreset id of the bundled View_Settings, `viewReason` SHALL return one non-empty English sentence of at most 80 characters, and twice on the same pair SHALL give equal results. (R-APP1-30.2)
- **P-APP1-23 (three stars need a combination; stage 2, B1, decision 1a of 2026-12-02).** FOR ALL Prepare settings of the bundled Preset_Mansion (the finite set of combinations of Key_Choice per Key_Edge, Dont_Read_Mark per Robot_Read_Text_Node, and Cite_Edge per Answer_Node, which the test enumerates fully; the 100-case rule of this section does not apply to this property, and the test name still contains P-APP1-23): every setting that differs from the Preset_Mansion by one Prepare_Operation SHALL give fewer than 3 stars; no setting that differs from the Preset_Mansion only in Key_Choices SHALL give 3 stars; at least one setting SHALL give 3 stars, SHALL differ from the Preset_Mansion by at least two Prepare_Operations, and the test SHALL name one; the setting with every Plain_Key changed to Bell_Key SHALL give at least 2 stars; and the setting with every Key_Edge removed SHALL give fewer than 3 stars. (R-APP1-38.2 to 38.4, 38.6, 38.7; R-APP1-10.4)
- **P-APP1-24 (sample guess; Should, where R-APP1-41 is built).** FOR ALL Attack_Cards, all shown lists that are a proper prefix of the Attack_Card order with at least two Preconditions not yet shown, and all choices `c`: `predictNext` SHALL return `nextId` equal to the first Precondition in Attack_Card order that is not shown, whatever `c` is; `correct` SHALL be `true` exactly when `c` equals `nextId`; the shown list after the step SHALL be the shown list plus `nextId`; a choice that is not an unshown Precondition Identifier SHALL change nothing; every sequence of guesses SHALL reveal every Precondition after the same number of steps; and twice on deep copies SHALL give equal results. (R-APP1-41.2, 41.3, 41.5)

Example tests (not properties): the Goal_Line and Hint_Line texts contain no technical term and no word of the OWASP list (R-APP1-25.2, 18.5); the Toolbar holds only the controls of R-APP1-24.4 in each Phase; the Core_View call order on a replay end is `stopTimeline`, `setEffects`, and in Fix It `setEditMode("edit")` last, and the same sequence runs when `startTimeline` reports a `timeline` error (R-APP1-29.5, with a recording stub); the Night_Timeline end moves no Phase until `continueNight` (R-APP1-31.5); [Should, where built:] the Label_Node test of R-APP1-34.7, and the Robot_Hop makes one `setHistory` call per Robot_Job position and none for a damage step (R-APP1-33.7), with `setHistory` between `stopTimeline` and `setEffects` on a replay end (R-APP1-33.4); the Action_Card closes on a Selection clear, a Phase change, and Connect_Mode on (R-APP1-27.6); the Delta_Chip after undo (R-APP1-28.2); [Should, where built:] the bundled Preset_Mansion with Label_Nodes keeps R-APP1-03.4, 03.6, and 14.6 (R-APP1-34.4); the Goal_Lines in `text.ts` hold one non-empty Goal_Line for each Phase (R-APP1-25.2, W6); the replay-end sequence after a `timeline` error (stage 1: the Ghost Night's Night_Result; stage 2, B3: Sample, Fix It, Look Back), with a recording stub and the resulting Primary_Action (R-APP1-43.2, 43.4); a second error report for the same replay changes nothing (R-APP1-43.1); a night with an empty Damage_Set moves `ghostNight` → `lookBack` on `continueNight`, and a night with a non-empty Damage_Set moves to `fixIt` (R-APP1-26.7); at the normal end of the Night_Timeline neither `stopTimeline` nor `setHistory` is called, and the next Phase change starts with `stopTimeline` (R-APP1-31.8); the undo and redo controls are shown and disabled in `fixIt` while a replay runs and not shown in `sample`, `ghostNight`, and `lookBack` (R-APP1-24.4, 29.5); [Should, where built:] the Prediction_Card is shown only while two or more Preconditions are not shown and its choices are the not-yet-shown labels (R-APP1-41.1, 41.4); the example test of R-APP1-14.6 (a winning set, and every single Prepare_Operation gives fewer than 3 stars; stage 2, B1).

Human checks at the verification gate on the Public_URL: layout and overlay sizes (R-APP1-24.5), no scrolling (R-APP1-24.5, 31.2), readable names at 1280 × 720 (R-APP1-32.5), the Action_Card position near the clicked key or letter (R-APP1-27.3), the Night_Result over the ended replay (R-APP1-31.5), the loop time with the new click path (R-APP1-20.3); and, only for the Should items where built after the stage 1 gate, the Prediction_Card (R-APP1-41) and the robot moving to each room (R-APP1-33).

## Safety (amendment)

Follows `safety.md` (intent.md ch. 9). The `reviewer` agent checks the rules below, and the rules of the section "Safety" above stay in force.

- **S-APP1-9 (new texts follow the same text rules).** THE Goal_Lines, Hint_Lines, View_Reasons, control labels, and Result_Screen texts SHALL contain no code, command, URL, usable attack text, or technical term (S-APP1-1, R-APP1-18.5). The Star_Goal shows only the numeric condition of the Star_Table, not a way to attack. The Robot_Hop and the solid shapes SHALL show the robot only moving to the Node of its job, and SHALL show no attack step.
- **S-APP1-11 (texts and inputs of the game-design requirements).** THE Prediction_Card (R-APP1-41, where built) and the notice of R-APP1-43.3 SHALL follow S-APP1-9: no code, command, URL, usable attack text, or technical term. The Prediction_Card shows only Precondition labels. The student's guess is a choice between fixed controls, so the Mansion_App SHALL ask for no text input, and SHALL keep the guesses only in memory for the current session (S-APP1-5). The student acts as the ghost only in Sample (R-APP1-13.6); the guess of R-APP1-41 places no attack and changes no Node (S-APP1-2). The safety rules for the deferred options C and E (the Bell_Prompt, the decision lines, the practice text) are not written; write them when those options restart.
- **S-APP1-10 (no data from the pointer).** THE Mansion_App SHALL use the pointer position for the Card_Anchor only as a transient value in memory, SHALL send it nowhere, and SHALL store it nowhere (S-APP1-5). It SHALL read no other input data of the student.

## Amendment open questions

人間の判断が要るものです。ここに書いた内容は要件にしていません。

### 決定済み（この Amendment）

- **Q16 ゲームとしての面白さ**（決定済み 2026-12-02、同日に改訂）：案B は Must（R-APP1-38）、案D は Should（R-APP1-41）で入れます。**案C（ベルの選択）と案E（たいじするを必ず体験）は今回の提出では行いません（切ります）。** 理由は、提出が 12/4 で、提出できる状態を保つことが最優先だからです（00-scope）。案A は既に入っています。C と E の要件は「Deferred (not in this submission)」に見出しと理由だけを残しました（R-APP1-39・40・42。番号は空けたままにし、再利用しません）。
- **Q18 クリック手順の上限**（決定済み 2026-12-02）：**12回のまま**です（R-APP1-20.2 は変えません）。C と E を切ったので、クリックは `continueNight` の1回が増えるだけです（`toLookBack` は元からあります）。design.md でクリック手順を数え、12 以内に収まることを示します。合否の基準は、これまでどおり 90 秒以内（R-APP1-20.3）です。
- **Q20 優先度**（決定済み 2026-12-02）：Must（段階1）は R-APP1-24〜32、36、37、38.4・38.5、43（夜の再生）。（後の決定 1a・3a で改訂。「方針3」の節を見る）Should は、段階1の公開とゲートのあとに、R-APP1-41、33、34、35 の順に行います。時間が足りなければ後ろから、R-APP1-35 → 34 → 33 → 41 の順に切ります。R-APP1-33 を Should に下げたので、ロボの移動と無関係な部分（再生中は編集できない、夜の終わりの呼び出し順）は R-APP1-29.5 と R-APP1-31.8（Must）に移しました。
- **Q21 夜の結果の次へ進む操作（`continueNight`）**（決定済み 2026-12-02）：推奨どおり。夜の結果を読ませるため、Ghost Night の終わりで止まり、生徒が `continueNight` を押すと進みます（R-APP1-15.5、26.2、26.7、31.5）。待つ時間は R-APP1-20.1 の自動再生の時間に入れません。
- **Q22 「読ませない」を出す手紙の範囲**（決定済み 2026-12-02）：推奨どおり。ロボから `reads` が出ている Text_Node（Robot_Read_Text_Node）だけに出します（R-APP1-27.2）。
- **Q29 A ベル鍵の止めた印**（決定済み 2026-12-02、人の決定 (b)、読みを限定）：ベル鍵の印（3D の bell-stop と Night_Result の「止めた場所」）は、その Stopped_Edge を Plain_Key にしたとき `to` の Node に被害が届き、**かつ今の夜では `to` に届いていない**鍵にだけ付きます（R-APP1-07.4、15.2、18.6、P-APP1-20）。理由：「Plain_Key にしたとき届くか」だけで判定すると、ロボが起点で鍵が直接つながるため、常に真になり、印が絞れません。そこで「今の夜では届かない」を加えました。この読みでは、印の集合は「`to` が被害の集まり（Damage_Set）に入らない Stopped_Edge」と同じになります（design.md「Amendment 2026-12-02: A and B」）。Preset_Mansion では、`messages` が平文のとき、`k-diary` は `chain-1` で日記に届くため印が付きません。**人の確認が必要です**（この読みで良いか。文字どおりの「届くか」だけで良いなら、全部のベル鍵に印が付く、今と同じ結果になります）。
- **Q30 B 隠れ命令の文**（決定済み 2026-12-02、人の決定 (a)）：隠れ文字の Text_Node（`page` か `mail`）を、その夜にロボが実際に読んだ（`reads` が残っている）ときだけ、読んだ段に「the robot followed a hidden command」の文を出します（verdict が `true` のとき、R-APP1-15.3、25.4）。`mail` には仕事（Robot_Job）がないので、読まれた手紙ごとに段（letter step）を1つ足します。Robot_Job は3件のまま、robot-jobs.json は変えません（H3 のまま）。

- **Q26 要件に置いた既定値**（承認された既定値として決定済み、2026-12-02）：(a) D：みほんで外れても何も減らない（R-APP1-41.3）。(b) 夜の再生が最後まで進んだとき、`stopTimeline` も `setHistory` も呼ばず、被害を描いたまま夜の結果を表示する。Phase が変わるときに最初に `stopTimeline` を呼ぶ（R-APP1-31.8）。(c) 再生が失敗したときは、再生が終わったものとして次の操作に進める（R-APP1-43）。（C・E に関する既定値は延期しました。）

- **Q27 B の組み合わせの形**（2通の形で承認済み、2026-12-02）：隠れ文字のある手紙を2通（`page` と `mail`）にします（R-APP1-03.4、W7、R-APP1-38）。鍵だけの変更では、すべての隠れ文字に印を付けない限り星3にならず、印を付ければ被害は0になるため、「印と鍵の組み合わせ」は今回の形では作りません。architect の推奨どおりです。

- **H1 Prepare の表示（決定済み 2026-12-02、design.md の推奨どおり）**：Delta_Chip と Star_Goal の ✓/✗ は、期待する Score_Point（W1）を使い、被害の数は1つだけ表示します。だまされた場合の被害（`reachScore`）は、被害と違うときだけ小さな注の行で出します。隠れ文字の手紙を1通だけ読ませないようにしたときは、"Another letter is still read by the robot." の Hint を出します（R-APP1-28）。
- **H2 タイマー（決定済み 2026-12-02）**：作らない。応答も error の報告もない再生を止めるタイマーは、段階1では作らない。R-APP1-43 は、Core_View が報告した error だけを扱います（design.md の A8）。
- **H3 手紙 mail（決定済み 2026-12-02）**：mail は仕事（Robot_Job）に紐付けない。Robot_Job は3件のままです（W7）。
- **H4 最初の画面（決定済み 2026-12-02）**：Action_Card は、最初は選んだものの近くではなく Primary_Action の上に固定して出します。Result_Screen は、最初は折りたたまずに出します。このため段階1では R-APP1-27.3 の前半と R-APP1-31.3 を免除します（Must size check の「Stage 1 waivers」）。

### 延期（今回の提出では行わない。決定済み 2026-12-02）

- **Q23 ベルの選択で「止める」が常に正解になる問題**（案C に関するもの）：C を延期したので、今回は決めません。C を再開するときに、案1（このまま）か案2（本物の仕事の依頼にもベルを鳴らし、止めると便利さが減る）かを決めます。
- **Q24 E（失敗した攻撃のときの「たいじする」）の選び方**：E を延期したので、今回は決めません。たいじするは、承認済みの R-APP1-12.1 のまま、被害が出たときだけ入ります。再開するときは、案(1)「必ず入り、被害がなければ練習の事件にする」を推奨として検討します。

### 決定してください

- **Q31 ボタンの数え方（未決。2026-12-02 の決定 2 の後で見つかった）**：決定どおり、主ボタンは 1 つ、道具（文脈ボタン）は 2 つまで、視点と戻るは上部バーのリンクで数えない（R-APP1-46）。鍵を選んだ prepare の「1 + 2」は、次の二つと両立しない。(1) 鍵の三つの選択肢（R-APP1-27.2、R-APP1-44）を、それぞれ1つのボタンにする場合。(2) 元に戻す・やり直す（R-APP1-19.1、24.4）。決めてほしいこと：鍵の三つを何と数えるか（例：1つの三択の操作として1つと数える、など）、元に戻す・やり直すを数えるか、再生中に無効表示にするか（R-APP1-29.5 と「無効のボタンを出さない」の文が衝突する）。design.md（Option 3、3 節）と tasks.md（A2 のゲート）は、現在の数え方（文脈 3、道具 2）を残し、この決定の後で直す。
- **Q25 intent.md への変更提案（人間が編集します。私は編集しません）。** C と E に由来する差分（4.2 表③④、4.4 ベル付きの鍵、4.6 手順3・4）は外しました。**必須の変更はありません。** 残りは次の2点だけで、どちらも書かなくても intent.md と矛盾しません。
  - **4.2 表 ①みほん / 4.6 手順1**（D を入れた場合だけ）：「前提条件が1つずつ満たされ…」→「生徒が『次に満たされる前提条件』を選び（外れても何も減らない）、満たされるのを見る」。生徒が攻撃を置く操作は作らない点は変わりません。D を切った場合は変更不要です。
  - **4.4 末尾 / 4.6 手順2**（B）：「鍵を全部外せば安全…」と「隠れ文字を見つけたら『読ませない』印」に、「★3つは1手では取れない（手紙が複数ある）」を足すかどうか。
  - 4.7 の攻撃カード、4.8 の難しさ、ch.7 の Must の表は、変更なしで矛盾しません。
- **Q28 日程と切る順番。** intent.md ch.1 は 12/4 の提出完了を求めており、この Amendment の日付は 12/2 です。残りは実質2日前後で、段階1だけでも1人の負荷として大きいと判断しました（測定ではなく判断です）。切る順番は、人間の決定のとおり R-APP1-35 → R-APP1-34 → R-APP1-33 → R-APP1-41 です。段階1自体が収まらないときは、人間がもう一度決めます。実際の見積もりは tasks.md で行います。
- **Q19 案内役のゴーストの絵。** 案内の吹き出しは Hint_Line になります（R-APP1-25.3）。ドット絵のゴーストを Top_Bar に小さく残すか、なくすかを決めてください。要件には入れていません。

### core の変更が要る望み（要件にしていません）

`core/` を変えないという前提で書きました。次は、変えれば楽になる点か、変えないと実現できない点です。コードで確認した事実と推測を分けて書きます。

- **Q17 a 立体の形。** 事実: Theme の Node style の `shape` に `solid` を指定でき、App だけで使えます（`nodeStyleSchema`、`nodeShapeFor`）。ただし `solid` は 1 個の箱（`BoxGeometry(1,1,1)`）だけで、文字も Detail_Layer も描かず、Face の内容を持ちません（`solid-shape.tsx`）。家の屋根や円柱のような別の形はできません。App だけの代わりの手: 箱の `scale` と色を変える、名前は隣に置く Label_Node（パネル）で出す（R-APP1-34）。core の変更案: `shape` に `solid` のラベル付き、または別の形（例 `cylinder`、`cone`）を足す（`theme-schema.ts`、`solid-shape.tsx`、`node-panel.tsx`）。
- **Q17 b 選択したものの近くに操作カードを出す座標。** 事実: `SelectCallback` が受け取るのは `{ kind, id }` か `null` だけです（`view-state.ts` の `Selection`）。`CoreViewHandle` には、カメラの現在位置を返す関数も、Node や Edge を画面座標にする関数もありません。カメラは内部の `reportCamera` に渡されるだけです（`view-store.ts`）。orbit で動いたカメラの位置を App は知りません。App だけの代わりの手（推測、実機で未確認）: Core_View の host 要素の `pointerup`/`click` を捕まえて座標を覚え、選択が届いたらその近くに置く。選択がクリック由来のときは当てはまりますが、イベントの順番は確認していません。座標が分からないときは下部に固定します（R-APP1-27.3）。core の変更案: `onSelect` に画面座標を足す、または `CoreViewHandle.project(target)`（Node／Edge の画面座標を返す）。
- **Q17 c つなぐモードの最初の Node。** 事実: つなぐモードで1つ目にクリックした Node は ViewState の `connect.first` にあるだけで、App への通知はありません（`connectClick`、`flush`）。つなぐモード中は `select` が無視されるので、`onSelect` も来ません。そのため、Mode_Badge は「1つ目を選んだ」ことを表示できません（R-APP1-29.3）。core の変更案: 1つ目の Node の通知（`SelectCallback` に種類を足す、または新しいコールバック）。
- **Q17 d 夜の再生中にロボを動かす手段。** 事実: Timeline step の `effects` は色付きの霧のような効果（`fog` スタイル）だけで、Node を動かす手段ではありません。step の `targets` は描画に使われません（`shownEffects` は `effects` だけを使う）。Timeline の再生（paced）はカメラを動かしません。`moveCamera` は1回の0.6秒の移動で、ロボは動かせません。App だけでできること（コードを読んで確認した範囲）: `setHistory` で Node の `position` を変えた Scenario を渡す。Timeline の状態は `modelChanged` で保たれます（`view-state.ts` の `modelChanged`）。`setHistory` は `onEdit` を呼びません。位置はジャンプで、補間は App が毎フレーム `setHistory` を呼ぶ形になります（描画の負荷は未測定で推測です。R-APP1-35.1）。core の変更案: Node の姿勢をアニメーションする関数（例 `animateNode`）や、Timeline step に Node の位置を持たせる。
- **Q17 e Timeline step の `targets`。** 事実: 描画されません（上記）。App は既に `job-focus` 効果（`theme.json`）を使っているので、core の変更は不要です。
- **Q17 g スパイクの記録欄（R-APP1-36.1、32.6）。** 14px を `core/` 変更なしで満たせるかの実測値（段階1、Must）と、R-APP1-33・35 を作る場合に毎フレーム `setHistory` を呼んだときのフレームレート（Should）を、スパイクの後にここへ書きます。**現状は未測定**です。満たせない場合は、読める最大のスケールで続行し（R-APP1-32.6）、`core/` の変更（例：ラベルを画面サイズに合わせる）が要るかどうかは人が決めます。

## Amendment report notes

- 要件の本文は英語です（既存の文書に合わせました）。
- 2026-12-02 の人間の決定（C・E を切る、クリック数は 12 のまま、優先度）を反映しました。R-APP1-39・40・42、P-APP1-21・22、S-APP1-11 の C・E の部分を本文から外し、「Deferred (not in this submission)」に見出しと理由だけを残しました。R-APP1-33 を Should に下げ、ロボの移動と無関係な部分を R-APP1-29.5 と R-APP1-31.8（Must）に移しました。
- 現在の状態：design は承認済みです。W1〜W9 は、この文書と design.md に反映済みです（2026-12-02）。reviewer の確認は NOT-READY で、残件があります。tasks.md は Option 3 tasks を人が承認済み（2026-12-02、decision-log）。full-scope tasks は段階2 の計画で、まだ実行しない。
- この修正では、requirements.md と design.md の Amendment 部分だけを直しました。tasks.md、製品コード、core、docs/intent.md、decision-log.md は変えていません。decision-log.md の承認の記録（Q16・Q18・Q20・Q21・Q22、design の承認）は、この修正では確かめていません。人間が確かめて、必要なら追加します。
- design.md で決めた事項：`continueNight` が送る Phase action は既存の `nightEnded`（design A3）、屋敷の中身は隠れ文字の手紙2通（W7、Q27）、クリック手順は10回（W8、12 以内）、Star_Table は変えない、表引きは当てはまる規則の最大の星（P-APP1-15 の前提）。
