# Domain model

Entities, relationships, ownership and invariants. Every entity has a field table with purposes (README, Field purposes). Parent foreign keys, `id`, `created_at` and `updated_at` aren't listed. Seed lots are not in V1 (D-20).

## Tenancy

- **INV-1** Every entity except `User`, `NewFarmInvite` and the auth library's tables (which belong to a User) belongs to exactly one `Farm`, directly or through its parent. Every query is scoped to a farm the requesting user is a member of. No endpoint returns data across farms.
- **INV-2** The starter catalog is **copied** into a farm when the farm is created. After that, the farm's crops are its own rows and may be edited freely. Later updates to the starter catalog don't propagate to existing farms (accepted trade-off: simpler queries, no global/farm split).

## Entities

### User

User is Better Auth's `user` model, with its fields mapped to the column names below (D-34). `display_units` and `last_farm` are added fields that only our code writes. Accounts are created only by accepting an invite (INV-23).

| Field | Type / rule | Purpose |
|---|---|---|
| `email` | unique, case-insensitive | used-by: sign-in (SC-10), invites (SC-12), new-farm invites (SC-11) |
| `name` | text, required | used-by: member list (SC-12), "Done by" in the field view (SC-52) |
| `email_verified` | boolean; owned by the auth library (Better Auth's `emailVerified`); set to true when the account is created (INV-23) | used-by: accepting an invite requires a verified email (INV-25) |
| `photo` | optional; an object-storage key (Better Auth's `image` field, mapped to this column; ST-21); initials shown when empty | used-by: profile photos (SC-16) |
| `display_units` | `imperial` \| `metric`; default `imperial` | used-by: display units (SC-4) |
| `last_farm` | nullable Farm | used-by: open the last farm after sign-in (SC-13) |

A user can hold memberships on several farms. Two people on the same farm may see different units.

`email_verified` replaced `email_verified_at`: Better Auth stores a boolean, and nothing read the timestamp (D-34). With invite-only accounts it's always true; it stays because Better Auth owns the column and INV-25 checks it.

#### Auth library tables

Better Auth owns three more tables: `session` (signed-in sessions), `account` (holds the password hash) and `verification` (password-reset tokens, stored hashed: ST-18). Their columns are set by the pinned Better Auth version, not by this spec, so they have no field tables and the field-purpose check skips them. Purpose of each whole table: `used-by: sign-in, sessions, password reset (SC-10)`. They're migrated with drizzle-kit like every other table. No farm data is ever stored in them (ST-10).

### Farm

| Field | Type / rule | Purpose |
|---|---|---|
| `name` | text, required | used-by: farm switcher (SC-13), invite emails (SC-12) |
| `photo` | optional; an object-storage key (ST-21); initials shown when empty | used-by: profile photos (SC-16) |
| `bed_turnover_days` | int ≥ 0; default 0 | used-by: copied to new plantings as `prep_days` (DE-1) |
| `loss_buffer` | ≥ 0; default 0.10 | used-by: copied to new plantings (PC-6) |
| `tray_size` | int ≥ 1; default 72 | used-by: copied to new plantings (PC-8) |
| `half_hardy_grace_days` | int ≥ 0; default 14 | used-by: `FALL_FROST` (DE-19) |

- `bed_turnover_days`, `loss_buffer` and `tray_size` are templates: a new planting copies them (D-22). `half_hardy_grace_days` is read live, because it only feeds a warning.
- No timezone. "Today" (the field view's week, the default date when marking something done) comes from the user's device; dates carry no timezone (D-12).

### Membership

Membership, Invite, NewFarmInvite and roles are our own tables and code, not the auth library's (D-34, ST-10).

| Field | Type / rule | Purpose |
|---|---|---|
| `user` | FK, required | used-by: members (SC-12), farm switching (SC-13) |
| `role` | `manager` \| `crew` | used-by: capabilities (SC-14, SC-15) |
| `calendar_feed_token` | random, unique; stored as-is so the member's link can be shown again; regenerable | used-by: calendar feed (SC-53) |

- **INV-3** Every farm has at least one manager. Removing or demoting the last manager is rejected.
- **INV-17** A user has at most one membership per farm. Removing a membership invalidates its calendar feed link (D-27).
- **Permissions are checked by capability, never by role.** A role is a named bundle of capabilities, defined in one place in code (see `v1-scope.md`). No other code compares role names.

### Invite

A manager's invite to join one farm with one role (SC-12).

| Field | Type / rule | Purpose |
|---|---|---|
| `email` | case-insensitive, stored lowercased | used-by: invites (SC-12), accepting requires a matching email (INV-25) |
| `role` | `manager` \| `crew` | used-by: invites (SC-12) |
| `token_hash` | SHA-256 of the token in the emailed link; empty until the email is sent; set by the worker; the raw token is never stored (INV-22) | used-by: accepting an invite (SC-12), "sent" in the pending list (SC-12) |
| `invited_by` | FK User | used-by: the invite email names who sent it (SC-12) |
| `expires_at` | empty until the email is sent, then 7 days after sending (INV-22) | used-by: accepting an invite (SC-12) |
| `accepted_at` | nullable | used-by: pending invites list (SC-12), single use (INV-25) |

- **INV-18** At most one pending (unaccepted, unexpired) invite per farm and email; an invite whose email hasn't been sent yet counts as pending. Inviting an email that already has a membership on the farm is rejected. Revoking an invite deletes it.
- Creating an invite inserts the row and queues its email job in one transaction (ST-17). The job carries only the invite's ID.
- "Sending" and "sent" in the pending list are derived: `token_hash` is empty or set.

### NewFarmInvite

Support's invitation to a new farmer (SC-11). Belongs to no farm (INV-1).

| Field | Type / rule | Purpose |
|---|---|---|
| `email` | case-insensitive, stored lowercased | used-by: new-farm invites (SC-11), accepting requires a matching email (INV-25) |
| `token_hash` | as Invite's (INV-22) | used-by: accepting a new-farm invite (SC-11) |
| `expires_at` | as Invite's (INV-22) | used-by: accepting a new-farm invite (SC-11) |
| `accepted_at` | nullable | used-by: single use (INV-25) |

- **INV-26** At most one pending new-farm invite per email. Creating one for an email that already has an account is rejected: that user can create a farm themselves (SC-11). Revoking deletes it.
- Created by support with a reviewed command until the internal admin exists (SC-11).

### Invite rules (both kinds)

- **INV-22 Invite tokens.** The token is created by the worker when the invite email is sent, never in the request: 32 random bytes from a secure random source, written URL-safe. Only its SHA-256 hash is stored. The worker stores the hash and sets `expires_at` (7 days later) and commits, **then** sends the email; an update that matches no row (revoked or accepted meanwhile) means nothing is sent. A retry creates a new token and replaces the hash, so a link from an earlier attempt stops working. The link is `/invite#<token>`: the token is in the URL fragment, so it never reaches server logs or `Referer` headers.
- **INV-23 Accounts come only from invites.** There's no public sign-up (SC-10). Accepting an invite whose email has no account creates the account with `email_verified = true`: the link was delivered to that inbox. An invite never changes the verification of an account that already existed.
- **INV-24 Invite lookup.** Given a token, the app reveals a pending invite's farm name, inviter name and role (none for a new-farm invite), its email, and whether that email already has an account. It looks up the token's hash only. Unknown, expired and accepted tokens all get one identical answer. The lookup needs no sign-in and is rate-limited; the token is the credential.
- **INV-25 Accepting.** Accepting requires a pending, unexpired invite, and a signed-in user whose email equals the invite's (case-insensitive) and is verified; a new account is created and signed in first when the email has none (INV-23). A signed-in user with a different email is asked to sign out; nothing is accepted. For an Invite, one transaction locks the invite row, rejects if the user is already a member (INV-17), creates the membership with a new `calendar_feed_token`, sets `accepted_at` and the user's `last_farm`. For a NewFarmInvite, accepting sets `accepted_at` and opens "Name your farm" (SC-11); the farm is created there, as by any signed-in user.

### Plot

| Field | Type / rule | Purpose |
|---|---|---|
| `name` | text, required; unique per farm, case-insensitive | used-by: plots (SC-20), filter by plot (SC-50, SC-53) |
| `last_spring_frost` | month and day | used-by: frost rule (DE-5) |
| `first_fall_frost` | month and day | used-by: frost rule (DE-5), `FALL_FROST` (DE-19) |
| `directions` | optional text: an address, or coordinates pasted from a map app | used-by: directions link (SC-52) |

- Frost dates are stored as month + day and applied to whichever year a planting falls in. (V1: entered manually.)
- **INV-4** `last_spring_frost` falls before `first_fall_frost` in the calendar year. Neither may be Feb 29, so both exist in every year.
- No `location` field in V1: its only consumers (NOAA frost lookup, satellite base map) are Later, and a location can be entered when they ship (D-30).

### Layout

| Field | Type / rule | Purpose |
|---|---|---|
| `name` | optional; shown as "Layout from ‹effective_from›" when empty | used-by: layout picker (SC-26, SC-27) |
| `effective_from` | date, required | used-by: layout in effect on a date (SC-26, SC-27) |
| `aerial_photo` | optional; an object-storage key (ST-21) | used-by: drawing on the photo (SC-21) |
| `photo_width_px`, `photo_height_px` | the stored image's real dimensions, read from its header when the upload is confirmed (ST-21); present exactly when there's a photo | used-by: calibration and rendering (SC-21) |
| `calibration_lines` | 1–2 lines, each two pixel endpoints and a real length in m; only with a photo | used-by: calibration (SC-21), recalibration (INV-21) |
| `boundary` | optional polygon (m) | used-by: plot boundary (SC-22) |

- The layout in effect on date *d* is the one with the latest `effective_from` ≤ *d*.
- **INV-5** No two layouts of one plot share an `effective_from`.
- **Without a photo** the layout is a blank canvas with a grid, drawn directly in meters (D-28). With a photo, beds can be placed on it only after calibration.
- **Calibration.** `meters_per_px_x` and `meters_per_px_y` are derived from the lines, never stored (equal when only one line is given).
- **Coordinates.** All geometry is stored in meters, in the layout's own coordinate system (origin at the photo's top-left, x right, y down). Display units are converted at the edge.
- **INV-21 Recalibration.** When a layout's calibration changes and it has placed beds, obstacles or a boundary, the user chooses (D-29):
  - **Keep sizes.** Geometry keeps its meters and may shift on the photo.
  - **Keep positions on the photo.** Each placed bed keeps its center's pixel position; with *rx*, *ry* = new ÷ old meters-per-pixel on each axis and θ its rotation, its length scales by √((rx·cosθ)² + (ry·sinθ)²), its width by √((rx·sinθ)² + (ry·cosθ)²), and its rotation becomes atan2(ry·sinθ, rx·cosθ). Obstacle and boundary points keep their pixel positions. Offered only if no bed in the layout is frozen (INV-14) and every planting still satisfies INV-7 afterwards.
- **INV-27 Replacing the aerial photo.** Replacing a layout's photo (or adding one to a blank-canvas layout) clears `calibration_lines`: the old lines are in the old image's pixels. Placed beds, obstacles and the boundary keep their geometry in meters and aren't drawn on the photo until it's calibrated. Calibrating the new photo is a first calibration, not INV-21: there's no "keep positions" choice, because nothing has a position on the new photo yet. Removing the photo returns the layout to a blank canvas with the same geometry. Copying a layout forward copies the photo's key, so both layouts share one stored object (ST-22).

**Recalibration vectors** ("keep positions on the photo"; verified by running code). Bed: center (10 m, 20 m), 30 in × 100 ft (0.762 × 30.48 m). Old calibration 0.05 m/px on both axes.

| # | New calibration (m/px, x / y) | Rotation | Expected center | Expected width × length | Expected rotation |
|---|---|---|---|---|---|
| 1 | 0.0525 / 0.0525 | 0° | (10.5, 21.0) | 0.8001 × 32.004 | 0° |
| 2 | 0.05 / 0.06 | 0° | (10.0, 24.0) | 0.9144 × 30.48 | 0° |
| 3 | 0.05 / 0.06 | 90° | (10.0, 24.0) | 0.762 × 36.576 | 90° |

### Bed
`layout`, plus the fields below.

| Field | Type / rule | Purpose |
|---|---|---|
| `name` | text, required; unique per layout, case-insensitive; the editor suggests "Bed N" | used-by: layout editor (SC-23), bed timeline (SC-46), calendar (SC-50), field view (SC-52) |
| `center` | optional (x, y) m; together with `rotation_deg` (INV-20) | used-by: map (SC-23, SC-27) |
| `rotation_deg` | optional degrees; together with `center` | used-by: map (SC-23, SC-27) |
| `width_m` | > 0; the **growing width** (bed top), not on-center spacing. UI label: "Growing width" | used-by: rows (PC-1) |
| `length_m` | > 0 | used-by: bed segments (INV-7), spots per row (PC-2) |
| `carried_from` | nullable Bed | used-by: carry-over, layout as of a date (SC-26, SC-27) |
| `notes` | text | used-by: layout editor (SC-23) |

- **INV-20 Placement.** `center` and `rotation_deg` are both set (a **placed** bed) or both empty (an **unplaced** bed). Unplaced beds work everywhere except the map: plantings, the date engine, counts and the bed timeline need only name, width and length (D-28). An unplaced bed can be placed later.
- A bed's "start" end is the end at −length/2 along its rotated long axis. Bed segments are measured from it. For an unplaced bed, "start" is simply where segment positions are measured from.
- **Locked** is derived, never stored (see Carry-over).
- No irrigation fields on Bed. Irrigation infrastructure is likely organized by zone (one valve or header covering several beds), so it waits for the irrigation feature to define its shape (Later). How a planting was watered is on Planting.
- **INV-6** Placed beds that overlap each other or an obstacle are **allowed** and flagged with a `BED_OVERLAP` warning in the editor and the API response. They're never rejected. Unplaced beds have no overlap.
- **INV-14 Geometry freeze.** While every planting on a bed is still planned (no actuals, not terminated), the bed's width and length may be edited, but not so that any planting's segment would extend past the bed's end (INV-7). Once any planting on it has an actual or is terminated, width and length are frozen; to change them, copy the layout forward (D-21). Center and rotation may always be edited, except on a locked bed.
- **INV-15** A bed that any planting references can't be deleted. To retire it, copy the layout forward and delete it from the new layout.

### Obstacle
`layout`, plus the fields below. Obstacles exist only on a map; a layout without a drawn map has none.

| Field | Type / rule | Purpose |
|---|---|---|
| `label` | text, required | used-by: obstacles (SC-24) |
| `polygon` | at least 3 points (m) | used-by: obstacles (SC-24), `BED_OVERLAP` (INV-6) |

### Crop
`farm`, plus the fields below. A crop's values are a **template** (D-16): they prefill a new variety and are never read again by existing varieties or plantings.

| Field | Type / rule | Purpose |
|---|---|---|
| `name` | text, required; unique per farm, case-insensitive | used-by: crop editing (SC-31) |
| `family` | one of the families below; required | used-by: crop list grouped by family (SC-31). Later: crop rotation warnings |
| `frost_tolerance` | `hardy` \| `half_hardy` \| `tender`; required | used-by: `FALL_FROST` warning (DE-19) |
| `frost_reference` | `last_spring` \| `first_fall`; default `last_spring` | used-by: frost rule (DE-5, DE-5.1) |
| `transplant_frost_offset_days` | int, may be negative; in the transplant set | used-by: frost rule (DE-5) |
| `direct_sow_frost_offset_days` | int, may be negative; in the direct-sow set | used-by: frost rule (DE-5) |
| `typical_<field>` | one for every Variety planning field (including `germination_rate`), with the same type, rule and method set | used-by: prefill a new variety (SC-31) |
| `notes` | text | used-by: crop editing (SC-31) |
| `archived_at` | nullable | used-by: archiving (SC-34) |

**Families** (stored key → label shown in the UI):

| Key | Label |
|---|---|
| `amaryllidaceae` | Amaryllidaceae (onion family) |
| `amaranthaceae` | Amaranthaceae (beet and spinach family) |
| `apiaceae` | Apiaceae (carrot family) |
| `asteraceae` | Asteraceae (lettuce family) |
| `brassicaceae` | Brassicaceae (cabbage family) |
| `cucurbitaceae` | Cucurbitaceae (squash family) |
| `fabaceae` | Fabaceae (legume family) |
| `lamiaceae` | Lamiaceae (mint family) |
| `malvaceae` | Malvaceae (okra) |
| `poaceae` | Poaceae (corn and grasses) |
| `polygonaceae` | Polygonaceae (buckwheat) |
| `solanaceae` | Solanaceae (nightshade family) |
| `convolvulaceae` | Convolvulaceae (sweet potato) |
| `other` | Other |

- **INV-11 Crop method sets.** A crop's **transplant set** is `transplant_frost_offset_days` plus the `typical_` twins of the variety's transplant set; its **direct-sow set** is the same for direct sow. Each set is all filled or all empty, and at least one is filled. A crop offers a method only when that method's set is filled. Sets may be filled or cleared at any time.

### Variety
`farm`, `crop`, plus the fields below. A new variety is prefilled from its crop's `typical_` values. After that it's a **template** for new plantings, which copy its values (D-16).

| Field | Set | Type / rule | Purpose |
|---|---|---|---|
| `name` | – | text, required; unique per crop, case-insensitive | used-by: variety editing (SC-31) |
| `harvest_window_days` | – | int ≥ 1; required | used-by: date chain (DE-3) |
| `germination_rate` | – | 0 < g ≤ 1; required | used-by: expected stand, cell success (PC-5, PC-7, via PC-10) |
| `transplant_in_row_spacing_m` | transplant | > 0 | used-by: spots per row (PC-2) |
| `transplant_between_row_spacing_m` | transplant | > 0 | used-by: rows (PC-1) |
| `dtm_transplant` | transplant | int ≥ 1 | used-by: date chain (DE-1) |
| `greenhouse_days` | transplant | int ≥ 1 | used-by: date chain (DE-1) |
| `hardening_days` | transplant | int ≥ 0, ≤ `greenhouse_days`; default 7 | used-by: date chain (DE-2) |
| `seeds_per_cell` | transplant | int ≥ 1 | used-by: cells and seeds (PC-7, PC-8) |
| `plants_per_cell` | transplant | int ≥ 1 | used-by: plant count (PC-9) |
| `direct_sow_in_row_spacing_m` | direct sow | > 0 | used-by: spots per row (PC-2) |
| `direct_sow_between_row_spacing_m` | direct sow | > 0 | used-by: rows (PC-1) |
| `dtm_direct_sow` | direct sow | int ≥ 1 | used-by: date chain (DE-1) |
| `seeds_per_spot` | direct sow | int ≥ 1 | used-by: seeds and expected stand (PC-4, PC-5) |
| `notes` | – | text | used-by: variety editing (SC-31); also where resistances go in V1 (OQ-3) |
| `archived_at` | – | nullable | used-by: archiving (SC-34) |

- Spacing is per method (D-19): direct-sown beets at 2 in and transplanted multi-sown beet clumps at 6 in are both normal for the same variety.
- `germination_rate` is the rate of the seed currently on hand, read off the packet. Farmers update it when new seed arrives (typically once a season); plantings created afterwards copy the new value (D-20).
- **INV-12 Variety method sets.** Each set is all filled or all empty, and at least one is filled. A variety offers a method only when that method's set is filled. When the user picks a method the variety doesn't offer, the planting form offers to fill the set, prefilled from the crop's `typical_` values where they're filled. Clearing a set never affects existing plantings (they hold their own copies).

### ~~SeedLot~~, ~~LotUsage~~
Removed from V1 (D-20). Seed inventory is on the Later list in `v1-scope.md`.

### Planting
`bed`, plus the fields below. A planting holds every value the date engine and planting calculations need: planning values copied from its variety and defaults copied from its farm when it's created, all editable per planting (D-16, D-22).

| Field | Type / rule | Source | Purpose |
|---|---|---|---|
| `bed` | FK, required; the bed in the layout where it was planted | map or bed timeline (SC-40) | used-by: occupancy, layout as of a date (INV-10, SC-27) |
| `segment_start_m` | ≥ 0 (INV-7) | map or bed timeline (SC-40) | used-by: occupancy, conflicts (DE-17) |
| `segment_length_m` | > 0 (INV-7) | map or bed timeline (SC-40) | used-by: occupancy, spots per row (PC-2) |
| `variety` | FK, required; must offer `method` (INV-12) | user | used-by: planting creation (SC-40) |
| `method` | `transplant` \| `direct_sow`; required | user | used-by: step chain (DE-1, INV-9), counts (PC-4, PC-6) |
| `season_year` | int, required; defaults to the year of the date the layout view or bed timeline shows at creation | user | used-by: frost rule (DE-5), `FALL_FROST` (DE-19) |
| `in_row_spacing_m` | > 0 | variety | used-by: spots per row (PC-2) |
| `between_row_spacing_m` | > 0 | variety | used-by: rows (PC-1) |
| `dtm` | int ≥ 1 | variety | used-by: date chain (DE-1) |
| `harvest_window_days` | int ≥ 1 | variety | used-by: date chain (DE-3) |
| `germination_rate` | 0 < g ≤ 1 | variety | used-by: germination (PC-10) |
| `greenhouse_days` | transplant only; int ≥ 1 | variety | used-by: date chain (DE-1) |
| `hardening_days` | transplant only; int ≥ 0, ≤ `greenhouse_days` | variety | used-by: date chain (DE-2) |
| `seeds_per_cell` | transplant only; int ≥ 1 | variety | used-by: cells and seeds (PC-7, PC-8) |
| `plants_per_cell` | transplant only; int ≥ 1 | variety | used-by: plant count (PC-9) |
| `loss_buffer` | transplant only; ≥ 0 | farm | used-by: units needed (PC-6) |
| `tray_size` | transplant only; int ≥ 1 | farm | used-by: trays (PC-8) |
| `seeds_per_spot` | direct sow only; int ≥ 1 | variety | used-by: seeds and expected stand (PC-4, PC-5) |
| `oversow_pct` | direct sow only; 0–200; default 0 | – | used-by: seeds and expected stand (PC-4, PC-5) |
| `prep_days` | int ≥ 0 | farm `bed_turnover_days` | used-by: bed prep (DE-3.1) |
| `rows` | nullable int ≥ 1; null means calculated | user | used-by: rows (PC-1) |
| `anchor_step` | a step of the planting's method | date engine | used-by: anchors (DE-4) |
| `anchor_mode` | `auto` \| `pinned` | date engine | used-by: anchors (DE-5, DE-6) |
| `anchor_date` | date | date engine | used-by: anchors (DE-4, INV-8) |
| `pin_source` | `user` \| `after_previous_planting`; null exactly when `anchor_mode = auto`; set automatically, never entered by the user | date engine | used-by: planting view shows who pinned it (DE-6.1, SC-45) |
| `needs_decision` | bool; default false | date engine | used-by: needs decision (DE-14.1) |
| `terminated_on` | nullable date | user | used-by: termination (SC-44, DE-15) |
| `termination_reason` | `flood` \| `pest` \| `disease` \| `weather` \| `other`; required exactly when terminated | user | used-by: termination (SC-44) |
| `termination_note` | text | user | used-by: termination (SC-44) |
| `seeding_tool` | text, optional; autocomplete from the farm's earlier values | user | used-by: shown on the `seed_start` / `in_ground` event (SC-52) and planting view (SC-45) |
| `irrigation_method` | `drip` \| `overhead` \| `furrow` \| `hand` \| `none`; nullable | user | captured: later (Harvest log) (D-24) |
| `notes` | text | user | used-by: planting view (SC-45) |

- **INV-16 Method fields.** The transplant-only fields are filled exactly when `method = transplant`; the direct-sow-only fields exactly when `method = direct_sow`.
- Changing a planting's `method` re-copies that method's values from the variety, and `loss_buffer` and `tray_size` from the farm when switching to transplant.
- **INV-7** `segment_start_m ≥ 0` and `segment_start_m + segment_length_m ≤ bed.length_m`.
- **INV-8** If `anchor_mode = auto`, then `anchor_step = in_ground` and `anchor_date` equals the frost-rule date (it's a cached value the date engine maintains).
- Plantings always take the full bed width (V1).
- `season_year` can't come from the in-ground date, because that date is calculated from the season's frost dates. Garlic planted in October 2027 is season 2027. Changing `season_year` recalculates an Auto planting.
- Edits are previewed and saved explicitly (DE-12): nothing on a planting changes, and nothing is pinned, until the user saves.

### Event
`farm`, plus the fields below. An event is either a planting **step** or an **ad-hoc task**.

| Field | Type / rule | Purpose |
|---|---|---|
| `kind` | `prep_start` \| `seed_start` \| `hardening_start` \| `in_ground` \| `harvest_start` \| `harvest_end` \| `adhoc` | used-by: calendar (SC-50), one event per step (INV-9) |
| `planting` | FK; see INV-19 | used-by: stored step dates (DE-0.1), calendar (SC-50) |
| `title` | text; see INV-19. Step events get a generated title (e.g. "Seed Belstar broccoli: Bed 4"), never stored, so renaming a bed or variety updates it | used-by: ad-hoc tasks (SC-51) |
| `plot` | nullable Plot; see INV-19 | used-by: ad-hoc tasks (SC-51), filter by plot (SC-50), directions link (SC-52) |
| `bed` | nullable Bed; see INV-19 | used-by: ad-hoc tasks (SC-51) |
| `planned_date` | date, required; maintained by the date engine for steps, set by the user for ad-hoc tasks | used-by: calendar (SC-50), calendar feed (SC-53) |
| `actual_date` | nullable date. For a step, its actual (DE-13); for an ad-hoc task, the day it was done. An event is **done** when this is set | used-by: actuals (DE-13, SC-43), field view (SC-52) |
| `completed_by` | nullable User; set automatically when `actual_date` is recorded, cleared with it | used-by: "Done by" in the field view (SC-52) |
| `cancelled` | bool; default false; steps only | used-by: termination (DE-15) |
| `created_by` | User; ad-hoc tasks only | used-by: crew edit the tasks they created (SC-51, `task.create`) |
| `notes` | text | used-by: field view notes (SC-52) |

- **INV-9** A planting has exactly one event per step for its method, plus a `prep_start` event when its prep days > 0.
- **INV-19 Event shape.** A step event has `planting` and no `title`, `plot`, `bed` or `created_by`; its plot comes through its planting's bed. An ad-hoc event has `title` and `created_by` and no `planting`; `plot` and `bed` are optional, and if `bed` is set, `plot` is set to the bed's plot.
- Step events are created and their `planned_date` maintained by the date engine. Users edit dates through the planting, which re-runs the date engine.

## Layout versioning and overwintering

- **Copy forward.** Creating a new layout from an existing one copies boundary, beds (placed and unplaced, with `carried_from` set), obstacles, photo (the same storage key) and calibration. The new photo and calibration may then be replaced (INV-27).
- **INV-10** A planting stays attached to the bed it was planted in, forever. History is never rewritten.
- **Carry-over.** When copying forward, a copied bed whose source bed has a planting with occupancy extending past the new `effective_from` is **locked**: it can't be moved, resized or deleted until that occupancy ends (harvest end or termination).
- **Viewing date *d*.** Show the layout in effect on *d*, plus every planting whose occupancy includes *d*, on either a bed of that layout or a bed it was `carried_from`. Unplaced beds are listed beside the map.

## Archiving

- **INV-13** A crop or variety that anything references is archived, never deleted (SC-34). Archived rows are hidden from pickers and lists by default and keep appearing wherever history references them. A row nothing references may be hard-deleted.

## Derived values (never stored)

- **Planting status:** `terminated` if `terminated_on` is set; otherwise the latest step with an actual date decides it: none → `planned`, `seed_start` → `started`, `in_ground` → `in_ground`, `harvest_start` → `harvesting`, `harvest_end` → `finished`.
- **Bed locked:** see Carry-over.
- **Bed placed / unplaced:** INV-20.
- **Meters per pixel:** from `calibration_lines`.
- **Occupancy:** bed segment × [`prep_start`, `harvest_end`] (inclusive; `prep_start` = `in_ground` when prep days = 0), or × [`prep_start`, `terminated_on`] when terminated. Actual dates take precedence over planned ones.
- **Step event titles:** generated from the step, variety, crop and bed.
- **Invite sent / sending:** `token_hash` set or empty (INV-22).
- **Photo URLs:** signed GET URLs, generated per response from the stored key (ST-20); never stored.
- **Plant, seed and tray counts:** see `planting-calculations.md`.
- **Bed availability, conflicts, suggestions, warnings:** see `date-engine.md`.

## Open questions

- ~~**OQ-1**~~ Resolved → User `display_units` (per user).
- ~~**OQ-2**~~ Resolved → INV-6 (warn, never reject).
- ~~**OQ-3**~~ Resolved → Variety resistances and traits aren't stored in V1; farmers use variety `notes`. "Variety traits" is on the Later list.
