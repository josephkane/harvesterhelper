# Glossary

Canonical terms. Code identifiers, UI copy, specs and agent prompts use these words exactly. To introduce a new term, add it here first.

## Organization

| Term | Meaning |
|---|---|
| **User** | A person who can sign in. May belong to several farms. Accounts are created only by accepting an invite (D-38). |
| **Farm** | The tenant. Owns every plot, crop, variety, planting and event. Every record except User, new-farm invites and the auth library's tables belongs to exactly one farm. |
| **Membership** | A user's role on one farm. |
| **Capability** | One permission, e.g. `planting.terminate`. Code checks capabilities, never roles. |
| **Role** | A named bundle of capabilities. V1 has two. |
| **Manager** | Role that can edit the plan, the catalog and members. |
| **Crew** | Role that can view everything, record what happened in the field, and create tasks (see `v1-scope.md`). |
| **Invite** | A pending membership sent to an email address by a manager: one farm, one role. Accepting it creates the account if the email has none. |
| **New-farm invite** | An invitation from support to a new farmer: no farm and no role. Accepting it creates the account and opens "Name your farm". |
| **Support** | Us: the people who run the app. Never a farm role. Support works through reviewed commands until the internal admin exists (Later). |
| **Calendar feed** | A member's private ICS link to the farm's events (or one plot's). One per member; dies with the membership. |

Farm managers sometimes call themselves "operators"; the app never uses "operator" for support or for a role.

## Space

| Term | Meaning |
|---|---|
| **Plot** | A piece of land with frost dates and optional directions. Its physical arrangement lives in layouts. |
| **Directions** | A plot's address or coordinates, used for a one-tap directions link. |
| **Layout** | One version of a plot's physical arrangement (beds, and optionally a boundary, obstacles and an aerial photo), in effect from its `effectiveFrom` date until the next layout's. |
| **Map** | A layout drawn spatially: on an aerial photo, or on a blank canvas with a grid. Optional; planning works without it. |
| **Aerial photo** | The image a layout's map is drawn on. Optional. |
| **Calibration** | The mapping from photo pixels to meters, set by drawing one reference line of known length (optionally a second, on the other axis). |
| **Boundary** | The polygon outline of the plot in a layout. Optional. |
| **Bed** | A rectangle where crops grow, with a name, growing width and length. Tractor-scale farmers may call these "rows"; the app always says **bed**. |
| **Placed bed / unplaced bed** | A bed with a position and rotation on the map, or one without. Unplaced beds work everywhere except the map. |
| **Growing width** | A bed's width: the planted top of the bed, not its on-center spacing. |
| **Row** | A line of plants running the length of a bed. A bed holds one or more rows. |
| **Bed segment** | A span along a bed's length, from `start` to `start + length`, always the full bed width. Plantings occupy bed segments. |
| **Obstacle** | A labeled polygon on the map that can't hold plantings: tree, stream, building, perennial border. |
| **Path** | Any space that isn't a bed or obstacle. Implied, never stored. |

## Crops

| Term | Meaning |
|---|---|
| **Crop** | Species-level plant, e.g. broccoli. Holds family, frost tolerance, frost offsets and typical values. |
| **Family** | A crop's botanical family, from a fixed list (e.g. Brassicaceae). |
| **Typical value** | A crop's default for a variety planning field, copied into each new variety. |
| **Starter catalog** | A curated list of crops copied into every new farm. |
| **Catalog** | A farm's crops and varieties. |
| **Variety** | A named cultivar of a crop, e.g. 'Belstar'. Holds DTM, spacing, germination rate and seeding defaults. Not supplier-specific. |
| **Method set** | The fields a crop or variety needs for one method. A method is offered only when its set is filled. |
| **Archive** | Hide a crop or variety from pickers and lists while keeping it for history. |

Seed lot, inventory, lot usage and harvest log are not V1 terms (D-20, D-24).

## Planning

| Term | Meaning |
|---|---|
| **Planting** | One variety, in one bed segment, over one date range. Holds its own copy of the variety's planning values and the farm's defaults. |
| **Bed timeline** | A view with one row per bed and time running across; each planting is a bar over its occupancy. Works with or without a map. |
| **Method** | `transplant` or `directSow`. |
| **Seeding tool** | Jang, paper pot, hand, etc. Farmers sometimes call this the "planting method"; in this app, **method** always means transplant vs. direct sow. |
| **Irrigation method** | How a planting is watered: `drip`, `overhead`, `furrow`, `hand` or `none`. |
| **Step** | A dated milestone in a planting's schedule: `prepStart`, `seedStart`, `hardeningStart`, `inGround`, `harvestStart`, `harvestEnd`. Direct-sown plantings have no `seedStart` or `hardeningStart`; `prepStart` exists only when prep days > 0. |
| **Prep days** | Days the bed is reserved before the in-ground date (discing, tarping). Copied from the farm's `bedTurnoverDays` when the planting is created; editable per planting. |
| **In-ground date** | The transplant date (transplant) or sowing date (direct sow). |
| **Duration** | One of: greenhouse days, hardening days, DTM, harvest window days. |
| **Greenhouse days** | Days from seed start to in-ground. Includes hardening. |
| **Hardening days** | The last N greenhouse days, spent hardening off. Adds no time. |
| **DTM** | Days to maturity. Counted from the in-ground date for both methods (catalog convention: from transplant for transplants, from sowing for direct sow). Variety-specific; separate values for each method. |
| **Harvest window** | Days from harvest start to harvest end. |
| **Season year** | The year whose frost dates a planting is timed from. Garlic planted in fall 2027 is season 2027. |
| **Anchor** | The one step whose date all other steps are calculated from. |
| **Auto** | Anchor mode: the anchor is the in-ground step, dated by the frost rule, and moves when frost dates change. |
| **Pinned** | Anchor mode: the anchor date was set by the user (or placed after a previous planting) and doesn't follow frost dates. |
| **Pin source** | Who set a pinned planting's date: `user` or `afterPreviousPlanting`. Recorded automatically; the user never enters it. |
| **Preview** | Editing a planting's dates or durations shows the recalculated chain, warnings and conflicts live; nothing is stored or pinned until Save. |
| **Reset to earliest date** | Return a planting to the app's own placement: Auto at the frost-rule date if the bed is free then, otherwise pinned after the previous planting. Not offered once a planting has actuals. |
| **Actual** | The date a step really happened, recorded by a person. |
| **Last spring frost / first fall frost** | The plot's frost dates. Entered by the user in V1. |
| **Frost reference** | Which frost date a crop is timed from: `lastSpring` (default) or `firstFall` (garlic). |
| **Frost offset** | Days relative to the reference frost that a crop goes in the ground, per method. Negative means before the frost date. |
| **Frost-rule date** | Reference frost + frost offset. The in-ground date the frost rule gives. |
| **Frost tolerance** | `hardy`, `halfHardy` or `tender`. |
| **Occupancy** | The space × time a planting holds: its bed segment, from prep start (= in-ground when there's no prep) to harvest end, or to its termination date. |
| **Needs decision** | A planting where crew recorded an actual date against a pinned plan; someone with `planting.edit` must choose to keep the pin or shift. |
| **Oversow** | Sowing extra seed in a direct-sown planting to make up for germination, as a percentage. |
| **Succession** | Plantings that use the same bed space one after another. |
| **Conflict** | Two non-terminated plantings whose occupancies overlap in both space and time. |
| **Suggestion** | A date change the app proposes. Never applied without the user. |
| **Termination** | Ending a planting early (flood, pest, disease, weather, other). Frees its space from the termination date. |
| **Planting status** | Derived from actuals and termination: planned, started, in ground, harvesting, finished, terminated. Never stored. |
| **Event** | A calendar item: either a planting step or an ad-hoc task. |
| **Ad-hoc task** | A user-created event not tied to a planting step (add compost, tarp, till). |
| **Done** | An event with an actual date. Records who completed it ("Done by"). |
| **Season** | A date range for viewing. Not an entity. |

## Seed math

| Term | Meaning |
|---|---|
| **Spot** | One planting position: the intersection of a row and an in-row spacing interval. |
| **Cell** | One compartment of a seedling tray. One cell becomes one transplant unit. |
| **Transplant unit** | What goes into one spot when transplanting: one cell's contents (one plant, or a clump when multi-sowing). |
| **Tray size** | Cells per tray (72, 128, …). Copied from the farm default to each transplanted planting. |
| **Germination rate** | Fraction of seeds that germinate, read off the seed packet. Stored on the variety and copied to each planting. |
| **Loss buffer** | Extra transplant units grown to cover losses after germination (transplant shock, pests, culls), as a fraction. Copied from the farm default to each transplanted planting. |
| **Expected stand** | Spots expected to have a plant after germination. |

## System

| Term | Meaning |
|---|---|
| **Date engine** | The pure functions that calculate a planting's step dates, warnings, conflicts and suggestions (`date-engine.md`). One copy, shared by the browser and the server (D-31). |
| **Planting calculations** | The pure functions for rows, plant counts, seeds, cells and trays (`planting-calculations.md`). |
| **Worker** | The long-running process that runs queued jobs, such as sending email (ST-13). |
| **Internal admin** | Later: screens for support to look up and correct data, with every change audit-logged. Not a farm role. |

Name every engine specifically: **date engine**, never just "engine", in specs, code, package names and agent prompts. Later engines get their own names (e.g. notification engine) and their own glossary entries.

## Harness and loop

Words for how the app is built (`harness.md`), not for the app: they never appear in app code or UI copy. **Role** on its own always means the farm role defined under Organization; the implementer and the reviewer have **agent roles**.

| Term | Meaning |
|---|---|
| **Owner** | The person who runs the project: marks stories Ready, answers in Needs you, and merges (HR-7). Not a farm role. |
| **Harness** | Everything in and around the repository that keeps agents' work correct: instructions, checks, guards, skills and CI. |
| **Loop** | The steps that turn a story into merged code (HR-3). |
| **Story** | One unit of work in Shortcut: one branch, one worktree, one PR (HR-1). |
| **Definition of ready** | What a story must have before it's marked Ready (HR-9). |
| **Agent role** | A job an agent does in the loop: implementer or reviewer (HR-12). |
| **Implementer** | The agent that writes a story's tests and code. |
| **Reviewer** | The agent, from a different vendor, that checks a PR against its story and the specs. |
| **Orchestrator** | What moves a story between steps: code, with no model. The owner, during Phase 0. |
| **Role instructions** | The file that tells an agent role how to do its job, at the start of its brief (HR-32). |
| **Loop run** | One story's trip through the loop, from pick-up to merged or dropped (HR-36). |
| **Agent run** | One stretch of work by one agent within a loop run: the first implementation, a fix, a review (HR-36). |
| **Brief** | Everything an agent is given at the start of an agent run. |
| **Handoff** | The JSON the implementer ends an agent run with (HR-16). |
| **Verdict** | The JSON the reviewer ends a review with (HR-18). |
| **Finding** | One problem in a verdict: **blocking** (cites a rule or shows a failure) or a **nit** (never starts another round). The owner's findings (HR-3.10) are problems the owner found before merging. |
| **Check-fix attempt** | One try at fixing a red CI run or a refused push (HR-6). |
| **Review round** | One review and, when it requests changes, the fixes to it (HR-6). |
| **Needs you** | The Shortcut state of a story waiting for the owner (HR-4). Not **needs decision**, which is about a planting. |
| **Harness file** | A file only the owner, or a story that says so, may change (HR-15.3). |
| **Allowance** | The harness files one story may change, as a file the guards read (HR-21). |
| **Push check** | The git hook that judges every push (HR-20). |
| **Edit guard** | The Claude Code hook that refuses an edit a story may not make, when the implementer tries it (HR-23). |
| **Skill** | A procedure an agent loads only when an agent run needs it (HR-27.3). |
| **Run record** | The report on one loop run: how well the loop worked, not what it built (HR-36). |
| **Runbook** | The steps the owner follows by hand to run the loop in Phase 0 (HR-8). |
| **Smoke test** | The runbook's check that the guards, tools and models work before a story relies on them (HR-26). |
| **Friction** | Anything in a loop run that slowed it down or needed the owner unexpectedly, noted in the run record (HR-38). |
