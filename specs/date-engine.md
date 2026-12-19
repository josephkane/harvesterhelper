# Date engine

Calculates every date in a planting's schedule, decides what moves when something is edited, and produces warnings, conflicts and suggestions. This is the core logic of the app. It is always called the **date engine**, never just "the engine" (glossary).

## Architecture constraints

- **DE-0.1** The date engine is a set of **pure functions**: no database, network, clock or randomness. Anything time-dependent (e.g. "today") is passed in. Persistence stores the inputs and the date engine's outputs; it never re-implements date-engine logic. The same code runs in the browser (live preview, DE-12) and on the server (validation and saving) (D-31).
- **DE-0.2** All dates are **calendar dates** (no time, no timezone). Adding *n* days means calendar days; leap years come from the date library.
- **DE-0.3** Every test vector below is an automated test. The date engine is not done until all of them pass.

## Steps and durations

Transplant chain:

```
seedStart ──(greenhouseDays)──▶ inGround ──(DTM)──▶ harvestStart ──(harvestWindow)──▶ harvestEnd
                  hardeningStart = inGround − hardeningDays
                  prepStart      = inGround − prepDays        (only when prepDays > 0)
```

Direct-sow chain:

```
inGround ──(DTM)──▶ harvestStart ──(harvestWindow)──▶ harvestEnd
                  prepStart = inGround − prepDays             (only when prepDays > 0)
```

- **DE-1** A planting holds its own durations, copied from its variety for the planting's method when the planting is created, and its own `prepDays`, copied from the farm's `bedTurnoverDays` (default 0). All are editable per planting. Editing the variety or the farm default afterwards doesn't change them (D-16, D-22).
- **DE-2** Hardening happens inside the greenhouse period. It adds no time. `hardeningDays ≤ greenhouseDays`, otherwise the planting is invalid.
- **DE-3** `harvestEnd = harvestStart + harvestWindowDays`. DTM, greenhouse days and harvest window must be ≥ 1; hardening days and prep days ≥ 0.
- **DE-3.1 Bed prep.** `prepDays` reserves the bed before the in-ground date (e.g. discing and tarping for 2 weeks). Prep time is part of the planting's occupancy and appears on the calendar as a `prepStart` event. It's independent of greenhouse time: a transplant's greenhouse period and its bed prep can overlap.
- **DE-3.2 Validation.** The date engine checks a planting's durations against DE-2 and DE-3 (whole days, the ranges, `hardeningDays ≤ greenhouseDays`) and reports every rule broken, not only the first. Other code (API schemas, forms) calls this check and never restates the rules. Frost dates and frost offsets are not checked here: they belong to the plot and crop and are checked where those are saved (INV-4).

## Anchors

- **DE-4** Every planting has exactly one **anchor**: a step and a date. All other step dates are calculated from the anchor through the durations, forward and backward.
- **DE-5 Auto.** In Auto mode the anchor step is `inGround` and its date is the **frost-rule date**: `referenceFrost(seasonYear) + frostOffset(crop, method)`, where `referenceFrost` is the plot's last spring frost or first fall frost, per the crop's `frostReference`. When the plot's frost dates, the crop's reference or offsets, or the planting's `seasonYear` change, Auto plantings recalculate.
- **DE-5.1 Frost reference.** Crops are timed from `lastSpring` frost by default. Crops like garlic are set to `firstFall` (UI: a "Time plantings from fall frost" checkbox on the crop). A planting that doesn't fit its crop's reference (e.g. overwintered spinach) is simply Pinned by the farmer.
- **DE-6 Pinned.** In Pinned mode the anchor's date is fixed and does not follow frost dates.
- **DE-6.1 Pin source.** A pinned planting records who set its date (`pinSource`, D-23), automatically; the user never enters it. `user` when the user saved a date (DE-7, including accepting a suggestion, DE-18), or `afterPreviousPlanting` when the date engine placed it (DE-11, DE-9). Shifting the plan (DE-14) keeps the source. The planting view shows it (SC-45), e.g. "Pinned: after previous planting".
- **DE-7 Editing a date.** When the user saves an edited step date, that step becomes the anchor, the mode becomes Pinned, and the whole chain shifts with it (durations unchanged).
- **DE-8 Editing a duration.** The anchor stays fixed (step, date and mode); the other dates recalculate around it.
- **DE-9 Reset to earliest date.** The user can return a planting to the app's own placement: the date engine re-applies DE-10 and DE-11 as if the planting were new, ignoring the planting's own current occupancy. The result is Auto at the frost-rule date if the bed is free then, otherwise Pinned at the bed-earliest date with `pinSource = afterPreviousPlanting` (D-25). Reset is offered only while the planting has no actual dates.

## Creating and editing a planting

- **DE-10** On creation the date engine computes:
  - the **frost-rule date** (DE-5), and
  - the **bed-earliest date**: the earliest date *d* ≥ frost-rule date such that the new planting's occupancy, starting at *d*, doesn't overlap the occupancy of any non-terminated planting whose bed segment overlaps it.
- **DE-11** If bed-earliest = frost-rule date, the planting is created **Auto**. Otherwise it's created **Pinned** at `inGround = bed-earliest`, with `pinSource = afterPreviousPlanting` (shown as "after previous planting").
- **DE-12 Preview, then save.** On a new planting the user may change any prefilled date or duration before saving; on an existing one, any date or duration. While editing, dates, warnings and conflicts recalculate live from the date engine, but nothing is stored and nothing is pinned until the user saves; cancelling discards every change (D-26). DE-7 and DE-8 apply to what is saved.

## Actuals and termination

- **DE-13** Recording an actual date fixes that step. Steps after the latest actual are calculated forward from it through the durations. Steps before it that have no actual keep their planned dates.
- **DE-14 Actual upstream of a pin.** When an actual is recorded that differs from plan, and a later step is Pinned, the user chooses:
  - **Keep the pinned date.** The duration between them changes (e.g. a shorter greenhouse period), and the planting carries a `DURATION_CHANGED` warning.
  - **Shift the plan.** The pinned date moves by the same difference. The planting stays Pinned, at the new date.
- **DE-14.1** If the person recording the actual can't edit plantings (crew), the pin is kept, `DURATION_CHANGED` is raised, and the planting is marked **needs decision** for anyone who can edit it. That person then sees the same two choices.
- **DE-15** Terminating a planting sets `terminatedOn`. Its step events after that date become `cancelled`, and its occupancy ends on `terminatedOn`.

## Neighbors never move each other

- **DE-16** A change to one planting (edit, termination, actual) never changes another planting's dates. It can only produce **conflicts** or **suggestions** on its neighbors.
- **DE-17 Conflict.** Two non-terminated plantings whose bed segments overlap and whose occupancies overlap in time are both flagged `CONFLICT`. Conflicts are warnings; saving is allowed.
- **DE-18 Suggestion.** When a planting is terminated or its occupancy shrinks, every later planting on an overlapping bed segment whose bed-earliest date is now earlier than its in-ground date receives a **suggestion**: a prefilled, editable new in-ground date = max(frost-rule date, new bed-earliest date). Accepting it pins the planting at the date the user confirms (DE-7). Dismissing it discards the suggestion.

## Warnings

- **DE-19** The date engine raises these warnings on a planting. Warnings are derived, never stored, and never block saving.

| Code | Condition |
|---|---|
| `TOO_EARLY` | `inGround` is earlier than the frost-rule date. |
| `FALL_FROST` | Crop is `tender` and `harvestEnd` is later than `firstFallFrost(seasonYear)`; or crop is `halfHardy` and `harvestEnd` is later than `firstFallFrost(seasonYear) + halfHardyGraceDays` (farm setting, default 14, read live). Never for `hardy`. |
| `CONFLICT` | DE-17. |
| `DURATION_CHANGED` | DE-14: the time between two steps differs from the planting's own duration because an actual was recorded against a kept pin. |

## Test vectors

Shared inputs: `seasonYear = 2027`, last spring frost **Apr 20**, first fall frost **Oct 15**. All plantings in vectors 10–13 and 22 occupy overlapping bed segments. Pinned plantings have `pinSource = user` unless the table says "after previous planting".

"Created, empty bed" (vectors 1, 8, 15, and those built on them): with no other planting on the bed, the bed-earliest date is the frost-rule date (DE-10), so the planting is created Auto (DE-11). A story without DE-10 and DE-11 tests these vectors from an Auto anchor.

**Varieties**

| Variety | Method | Frost offset | Greenhouse | Hardening | DTM | Harvest window | Tolerance |
|---|---|---|---|---|---|---|---|
| Broccoli | transplant | −14 | 35 | 7 | 65 | 21 | halfHardy |
| Carrot | directSow | −21 | – | – | 70 | 14 | hardy |
| Squash | directSow | +14 | – | – | 50 | 30 | tender |
| Garlic | directSow | +7, from **first fall** frost | – | – | 260 | 14 | hardy |

**Vectors** (dates are 2027, `MM-DD`)

| # | Scenario | Mode / anchor | seedStart | hardening | inGround | harvestStart | harvestEnd | Warnings |
|---|---|---|---|---|---|---|---|---|
| 1 | Broccoli created, empty bed | auto / inGround | 03-02 | 03-30 | 04-06 | 06-10 | 07-01 | – |
| 2 | From 1: user sets inGround 04-13 | pinned / inGround | 03-09 | 04-06 | 04-13 | 06-17 | 07-08 | – |
| 3 | From 1: user sets harvestStart 06-12 | pinned / harvestStart | 03-04 | 04-01 | 04-08 | 06-12 | 07-03 | – |
| 4 | From 3: DTM 65 → 70 | pinned / harvestStart | 02-27 | 03-27 | 04-03 | 06-12 | 07-03 | TOO_EARLY |
| 5 | From 1: greenhouse 35 → 42 | auto / inGround | 02-23 | 03-30 | 04-06 | 06-10 | 07-01 | – |
| 6 | From 1: last frost Apr 20 → Apr 27 | auto / inGround | 03-09 | 04-06 | 04-13 | 06-17 | 07-08 | – |
| 7 | From 2: last frost Apr 20 → Apr 27 | pinned / inGround | 03-09 | 04-06 | 04-13 | 06-17 | 07-08 | – (unchanged) |
| 8 | Carrot created, empty bed | auto / inGround | – | – | 03-30 | 06-08 | 06-22 | – |
| 9 | From 1: actual seedStart 03-05 | auto / inGround | 03-05 (actual) | 04-02 | 04-09 | 06-13 | 07-04 | – |
| 10 | Carrot created after broccoli (1) | pinned / inGround, "after previous planting" | – | – | 07-02 | 09-10 | 09-24 | – |
| 11 | Squash pinned at inGround 08-20 | pinned / inGround | – | – | 08-20 | 10-09 | 11-08 | FALL_FROST |
| 12 | Broccoli (1) terminated 05-15 | – | – | – | – | – | – | Broccoli events after 05-15 cancelled; carrot (10) unchanged and gets suggestion inGround **05-16** |
| 13 | Broccoli (1) DTM 65 → 90, carrot (10) exists | auto / inGround | 03-02 | 03-30 | 04-06 | 07-05 | 07-26 | CONFLICT on broccoli and carrot; carrot unchanged |
| 14 | As 10, carrot has prepDays 14 | pinned / inGround, "after previous planting" | – | – | 07-16 (prepStart 07-02) | 09-24 | 10-08 | – |
| 15 | Garlic created, empty bed | auto / inGround | – | – | 10-22 | **2028**-07-08 | **2028**-07-22 | – (crosses a leap day) |
| 16 | From 2 (pinned 04-13): actual seedStart 03-12, user keeps pin | pinned / inGround | 03-12 (actual) | 04-06 | 04-13 | 06-17 | 07-08 | DURATION_CHANGED (greenhouse 32, not 35) |
| 17 | From 2 (pinned 04-13): actual seedStart 03-12, user shifts | pinned / inGround | 03-12 (actual) | 04-09 | 04-16 | 06-20 | 07-11 | – |
| 18 | As 16, but recorded by crew | pinned / inGround | 03-12 (actual) | 04-06 | 04-13 | 06-17 | 07-08 | DURATION_CHANGED; planting marked needs decision |
| 19 | Fall broccoli pinned at inGround 08-01 (half-hardy, grace 14 → limit 10-29) | pinned / inGround | 06-27 | 07-25 | 08-01 | 10-05 | 10-26 | – |
| 20 | Fall broccoli pinned at inGround 08-10 | pinned / inGround | 07-06 | 08-03 | 08-10 | 10-14 | 11-04 | FALL_FROST |
| 21 | From 2: user resets (DE-9), empty bed | auto / inGround | 03-02 | 03-30 | 04-06 | 06-10 | 07-01 | – (same as 1) |
| 22 | From 10: user saves inGround 07-20, then resets (DE-9) | pinned / inGround, "after previous planting" | – | – | 07-02 | 09-10 | 09-24 | – (same as 10) |
| 23 | From 9 (has an actual): user resets | – | – | – | – | – | – | rejected: reset isn't offered once a planting has actuals |
| 24 | As 1, with prepDays 14 | auto / inGround | 03-02 | 03-30 | 04-06 (prepStart 03-23) | 06-10 | 07-01 | – (bed prep overlaps the greenhouse period, DE-3.1) |

**DE-3.2 vectors** (validation). Each starts from vector 1's broccoli (greenhouse 35, hardening 7, DTM 65, harvest window 21, prep 0) and changes what the table says. Errors are compared as a set; their order is not specified.

| # | Change | Result |
|---|---|---|
| 1 | hardeningDays 36 | invalid: `HARDENING_EXCEEDS_GREENHOUSE` |
| 2 | hardeningDays 35 | valid: hardeningStart 03-02, the same day as seedStart; other dates as vector 1 |
| 3 | hardeningDays 0 | valid: hardeningStart 04-06, the same day as inGround; other dates as vector 1 |
| 4 | dtm 0 | invalid: `DURATION_INVALID` (`dtm`) |
| 5 | harvestWindowDays 0 | invalid: `DURATION_INVALID` (`harvestWindowDays`) |
| 6 | greenhouseDays 0 | invalid: `DURATION_INVALID` (`greenhouseDays`) and `HARDENING_EXCEEDS_GREENHOUSE` |
| 7 | prepDays −1 | invalid: `DURATION_INVALID` (`prepDays`) |
| 8 | dtm 65.5 | invalid: `DURATION_INVALID` (`dtm`): whole days only |

## Open questions

- ~~**OQ-1**~~ Resolved → DE-14, DE-14.1 (the user chooses; crew can't, so managers are asked).
- ~~**OQ-2**~~ Resolved → DE-1, DE-3.1 (`prepDays`, farm default + per-planting override). Since D-22, the farm default is copied at creation.
- ~~**OQ-3**~~ Resolved → DE-5, DE-5.1 (`frostReference` per crop).
- ~~**OQ-4**~~ Resolved → `FALL_FROST` fires for `halfHardy` after a grace period (farm default 14 days).
