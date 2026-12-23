# Specs

These files are the source of truth for what the app does (D-43). Humans and agents both read them. Agents implementing a story read the relevant spec first and cite requirement IDs in their PRs. Spec changes go through pull requests, like code. The claude.ai Project keeps a mirror of this folder, updated at the end of a working session.

| File | What it defines |
|---|---|
| `glossary.md` | The words. Code, UI copy and specs use these terms exactly. |
| `domain-model.md` | Entities, fields and their purposes, relationships, ownership and invariants. |
| `date-engine.md` | How a planting's dates are calculated, edited, pinned and re-planned. |
| `planting-calculations.md` | Rows, plant counts, seed and tray counts, expected stand. |
| `v1-scope.md` | What's in V1, what's later, what's never. Roles and permissions. |
| `tech-stack.md` | What the app is built with, each choice's status, and the harness rules that follow from it. (In the Project mirror: `claude/tech-stack.md`.) |
| `harness.md` | The loop: how a story becomes merged code, who does each step, and where it stops for a human. (In the Project mirror: `claude/harness.md`.) |
| `decisions.md` | Why things are the way they are. Read before proposing a change. |

## IDs

| Prefix | File | Numbers |
|---|---|---|
| `SC-n` | v1-scope | Scope items, numbered in tens by section (SC-10s accounts, SC-20s plots and layouts, …) |
| `INV-n` | domain-model | Invariants and domain rules |
| `DE-n` | date-engine | Requirements |
| `PC-n` | planting-calculations | Requirements |
| `ST-n` | tech-stack | Architecture and tooling rules |
| `HR-n` | harness | Loop rules |
| `D-n` | decisions | Decisions (the reasons behind requirements; not requirements themselves) |
| `OQ-n` | each spec, numbered separately | Open questions. Not unique across files: cite as `<file> OQ-n` from another file |

- Sub-items add a decimal point: `DE-5.1`, `PC-0.2`.
- Test vectors are numbered per table and cited by the table's prefix or rule: "DE vector 10", "PC vector 9", "INV-21 vector 2".
- IDs are stable. Never renumber; retire an ID by marking it `~~struck~~ (removed: reason)`. Test vector numbers follow the same rule.
- A new spec file gets its own prefix, registered in this table.

## Field purposes

Every field in `domain-model.md` has a **Purpose**, so that no field exists without a reason, a change shows which fields it touches, and data captured early isn't forgotten.

- **Which fields.** Every field except `id`, the parent foreign key (`farm`, `layout`, `bed`, …) and timestamps. The auth library's own tables (`session`, `account`, `verification`; domain-model, Auth library tables) have one purpose per table instead, because their columns belong to the pinned library version (D-34).
- **`used-by: <name> (<ID>)`** A V1 feature needs the value to do its job, e.g. `used-by: rows (PC-1)`. The ID is a requirement (`SC`, `INV`, `DE`, `PC`), never a decision. Showing a field on its own edit form doesn't count as a use. A purpose that can't cite a requirement ID is a signal: either a requirement is missing or the field has no real consumer.
- **`captured: later (<Later item>) (D-n)`** Stored in V1, read only by a feature on v1-scope's Later list, admitted by decision D-n, e.g. `captured: later (Harvest log) (D-24)`.
- **Admission rule for `captured: later`.** All four must hold: (1) a Later item will read it; (2) it can't be recovered afterwards; (3) it's cheap to enter at the moment it's known; (4) it's stored in the shape the later feature needs. Otherwise, wait for the feature.
- **Lifecycle.** When a Later feature ships, its story changes its fields' tags to `used-by`. When a requirement is struck, every field citing only that requirement is removed or re-justified in the same change. Dropping a Later item orphans the fields that cite it; resolve them in the same change.
- **Enforcement.** Reviewers (human or agent) reject a change that adds a field without a purpose. Planned harness check: parse the `domain-model.md` tables, compare them with the model definitions, and fail on any field that's untagged, missing from the spec, or cites an ID that doesn't exist. It skips the auth library's tables. To keep that possible, every field table has a `Field` and a `Purpose` column. Purposes live in the spec only, never duplicated into code comments.

## Other conventions

- **MUST / SHOULD / MAY** carry their usual meaning.
- **Test vectors** are tables of inputs and expected outputs. Each one becomes an automated test, and a story isn't done until its vectors pass.
- **Open questions** list what's undecided. An agent that hits an open question stops and escalates; it doesn't guess.
- **Timestamps.** Every entity has `createdAt` and `updatedAt`. They aren't listed or tagged in `domain-model.md`. A `createdBy` field is added only where a feature reads it.
- **Names in code.** camelCase in these specs, in code and in API JSON; codes are UPPER_SNAKE; database columns are snake_case, made by Drizzle (ST-29).
- **Naming.** Engines are always named specifically: "date engine", never "engine" (glossary, ST-9). Support is "support", never "operator" (glossary).
- Lengths are stored in **meters**; dates are **calendar dates with no time or timezone**.

## Status

| File | Status |
|---|---|
| glossary | Draft v1; support and new-farm invite added (D-38); harness and loop terms added (D-53, D-56, D-57) |
| domain-model | Draft v1; field pass complete for every entity; User mapped onto the auth library (D-34); invite rules and NewFarmInvite (D-37, D-38); photo replacement (INV-27) |
| date-engine | Draft v1 |
| planting-calculations | Draft v1 (seed inventory removed, D-20) |
| v1-scope | Draft v1; accounts invite-only (D-38); field photos on the Later list |
| tech-stack | Stack and harness rules decided (D-31–D-44); names in code (D-49). OQ-9 to OQ-11 (vendors) deferred to the deployment story |
| harness | Draft v1: loop shape, definition of ready and agent roles decided (D-45–D-47), consistency fixes (D-48), guards (D-51), skills (D-52), role instructions and schemas (D-53), run records (D-54), models and Phase 0 plan (D-55), runbook and the gaps it showed (D-56), the guards as built (D-57); OQ-6 (orchestrator) and OQ-8 (model escalation) wait until after Phase 0 |
