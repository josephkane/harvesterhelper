# V1 scope

What ships in V1, what comes later, and what's never in scope. Each V1 item becomes one or more stories in Shortcut, and each story links back to the IDs here.

## Product-wide

- **SC-1** Mobile-responsive web app. The **layout editor** is desktop/tablet-first (usable on a phone, not optimized for it). The **field view** is phone-first.
- **SC-2** Light and dark mode follow the device setting.
- **SC-3** Branding (logo, color palette, type) is defined once, as design tokens, and nothing else hardcodes it.
- **SC-4** US-only in V1. Display units imperial or metric, chosen per user; storage is always metric.

## In V1

**Accounts and farms**
- **SC-10** Accounts are invite-only: an account is created only by accepting an invite (a manager's invite, SC-12, or a new-farm invite from support, SC-11). There's no public sign-up (D-38). Sign-in, sign-out and password reset. Every account's email is verified when the account is created, because the invite link was delivered to it (INV-23).
- **SC-11** Create a farm; the creator becomes its manager. The starter catalog is copied in (INV-2). Any signed-in user can create a farm. A new farmer gets in through a **new-farm invite** from support: accepting it creates their account and opens "Name your farm". Until the internal admin exists, support creates new-farm invites with a reviewed command (ST-8's pattern).
- **SC-12** Invite members by email with a role; the invite email is sent in the background, and the pending list shows whether it has been sent yet. Accept an invite: sign in if the email already has an account, or create the account if it doesn't (INV-24, INV-25). Revoke a pending invite; re-sending means revoking and inviting again. Change roles; remove members (INV-3, INV-17, INV-18).
- **SC-13** A user can belong to several farms and switch between them. Signing in opens the farm the user last used.
- **SC-16** Optional profile photos for users and farms, with initials as the fallback. Shown in the member list, the farm switcher and "Done by" in the field view.

**Plots and layouts**
- **SC-20** Create a plot with name, manually entered frost dates (last spring, first fall) and optional directions (an address or coordinates).
- **SC-21** Create a layout, optionally on an aerial photo. With a photo: calibrate with one reference line (optional second line for the other axis); changing the calibration later asks the user to keep sizes or keep positions on the photo (INV-21); replacing the photo clears the calibration (INV-27). Without a photo: a blank canvas with a grid, in meters (D-28).
- **SC-22** Draw the plot boundary as a polygon (optional).
- **SC-23** Draw beds by click-dragging rotatable rectangles, or add a bed by entering dimensions. A bed may stay unplaced (INV-20) and be placed on the map later. Dimensions shown in display units.
- **SC-24** Draw and label obstacles as polygons.
- **SC-25** Optional grid overlay with snapping, after calibration (or on the blank canvas).
- **SC-26** Copy a layout forward to a new effective date, with carry-over locking for occupied beds.
- **SC-27** View a layout as of any date (date picker), showing the plantings in place on that date. Unplaced beds are listed beside the map.
- **SC-28** Add beds in bulk: count, name pattern (e.g. "Bed 1"…"Bed 12"), width and length. Bulk-added beds are unplaced.

**Crops and varieties**
- **SC-30** Starter catalog of roughly 40–60 crops with typical values.
- **SC-31** Add or edit crops and varieties; a new variety is prefilled from its crop. The crop list is grouped by family. Editing a crop or variety never changes existing varieties or plantings (D-16).
- ~~**SC-32**~~ (removed: seed lots are Later, D-20)
- ~~**SC-33**~~ (removed: seed inventory is Later, D-20)
- **SC-34** Archive crops and varieties (INV-13): hidden from pickers and lists by default, shown wherever history references them, restorable. A row nothing references may be deleted instead.

**Plantings**
- **SC-40** Create a planting by click-dragging a segment within a bed on the map, or by selecting an empty stretch of a bed's row in the bed timeline (SC-46); then choose variety and method. Always full bed width.
- **SC-41** Dates prefilled and maintained by the date engine (`date-engine.md`): Auto/Pinned behavior, live preview of edits with explicit Save (DE-12), reset to earliest date (DE-9), warnings and conflicts.
- **SC-42** Plant, seed and tray counts and expected stand (`planting-calculations.md`), from the planting's own spacing, seeding values and germination rate.
- **SC-43** Record actual dates for steps; status derived from them.
- **SC-44** Terminate a planting with date, reason and note; suggestions offered to later plantings.
- **SC-45** Planting view: one page per planting showing its bed segment, variety and method, every step's planned and actual dates, status, counts (SC-42), warnings and conflicts, who pinned it (DE-6.1), seeding tool, and notes. Editing from here follows the date engine.
- **SC-46** Bed timeline: one row per bed (placed or unplaced) in the layouts in effect over a chosen date range, grouped by plot; time runs across; each planting is a bar over its occupancy, showing status, with conflicts highlighted. Works with or without a map (D-28).

**Calendar and tasks**
- **SC-50** Calendar of all step events and ad-hoc tasks, filterable by plot.
- **SC-51** Create, edit and complete ad-hoc tasks, optionally tied to a plot or bed.
- **SC-52** Field view: this week's events, mark done (records who did it, shown as "Done by"), record actual dates, add notes, and a directions link for each event's plot when the plot has directions.
- **SC-53** Calendar subscription feed: one private ICS link per member, for the whole farm or one plot, as all-day events. Each member can regenerate their own link; removing a member invalidates theirs (D-27).
- **SC-54** Download a single event as an .ics file.

## Roles and permissions

- **SC-14** Every permission check asks for a **capability** (`can(user, farm, "planting.terminate")`), never a role. Roles are named bundles of capabilities, defined in a single module. No other code compares role names.
- **SC-15** V1 ships two fixed roles. Per-member capability grants are **later**; they'll be an override table on Membership, and no permission check will need to change.

| Capability | What it allows | Manager | Crew |
|---|---|---|---|
| `farm.view` | View everything in the farm | ✓ | ✓ |
| `farm.members.manage` | Invite, revoke invites, remove, change roles | ✓ | – |
| `plot.edit` | Edit plots, layouts, beds, obstacles | ✓ | – |
| `catalog.edit` | Edit crops and varieties | ✓ | – |
| `planting.edit` | Create and edit plantings, resolve "needs decision" | ✓ | – |
| `planting.terminate` | Terminate a planting | ✓ | – |
| `event.record` | Record actual dates, complete events, add notes | ✓ | ✓ |
| `task.create` | Create ad-hoc tasks; edit or delete the ones they created | ✓ | ✓ |
| `task.manage` | Edit or delete any ad-hoc task | ✓ | – |

Creating a farm (SC-11) needs no capability: any signed-in user may. New-farm invites are created by support, outside the app, until the internal admin exists.

## Later (not V1)

- Frost dates looked up from NOAA climate normals by location (a plot location field arrives with it, D-30).
- **Seed inventory** (D-20): seed lots (per-packet germination, year, supplier, cost), seed usage tracking, importing varieties and seed lots from a farmer's order (CSV or pasted confirmation), and a season seed-order estimate (seed needed per variety across the plan).
- **Harvest log** (D-24): record each harvest (date, quantity, unit) per planting. Enables yield comparison, e.g. between plantings that differ only in `irrigation_method`.
- **Field photos** (D-39): photos taken in the field view and attached to events (e.g. in-ground, harvest) as a visual record. Fits the storage design: a new photo table registered with the storage sweep (ST-22). Needs its own work on phone-side resizing (tested on iOS) and upload retries on weak signal; the date a photo was taken may be worth reading from its metadata before it's stripped.
- **Variety traits**: resistances and tolerances (disease, pest, drought), possibly as a shared vocabulary once a feature (e.g. weather data) can use them. In V1, farmers use variety notes.
- **My day across farms** (D-30): one field view combining today's events from every farm the user belongs to. Needs INV-1 amended to allow combining across the requester's own memberships. In V1, users switch farms.
- **Internal admin** (D-31): screens for support's non-developer staff to look up and correct data (users, farms, memberships, records) and to create new-farm invites, behind their own staff capabilities and with every change audit-logged. Never raw database access.
- **Public sign-up** (D-38): self-serve registration, with an email-verification step for accounts not created from an invite.
- Notifications (email digest first; web push later).
- Two-way calendar sync through the Google/Apple APIs.
- Satellite base map as an alternative to uploaded photos.
- Crop rotation warnings (same family in the same bed recently).
- Irrigation features (zones, drip lines, water use) and cost features; financial reporting (V2).
- Partial losses within a planting.
- Multiple plantings sharing a bed's width (intercropping).
- Assigning tasks to crew members.
- Per-member capability grants and custom roles (SC-15).

## Never

- Perennials as plantings. Users add them as obstacles.
- Stored paths. Paths are implied.
- Planning without beds (a planting with no bed segment). Conflicts, bed-earliest dates and suggestions all depend on beds (D-28).

## Open questions

- ~~**OQ-1**~~ Resolved → SC-14, SC-15 (crew can create tasks, can't terminate).
- ~~**OQ-2**~~ Resolved → field-by-field pass done for every entity (domain-model). Seed lots removed from V1 (D-20); irrigation captured as `irrigation_method` on Planting (D-24), no irrigation fields on Bed (D-21).
