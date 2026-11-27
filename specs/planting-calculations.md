# Planting calculations

Rows, plant counts, seed counts and tray counts for a planting. Same constraints as the date engine: pure functions, every test vector is an automated test. Seed inventory (lots, reserved and consumed seed) is not in V1 (D-20).

## Numeric rules

- **PC-0.1** Lengths are meters internally. Conversions are exact: 1 in = 0.0254 m, 1 ft = 0.3048 m.
- **PC-0.2** Counting divisions use `floor(a / b + 1e-9)` so float error can't drop a unit (100 ft ÷ 1 in MUST give exactly 1200). Rounding up uses `ceil(x − 1e-9)` so float error can't add one (200 × 1.1 MUST give 220, not 221).
- **PC-0.3** Counts are integers. Fractions of seeds, cells or trays always round **up**; plant positions always round **down**.

## Layout of plants

- **PC-1 Rows.** `rows = planting.rows` if overridden, else `floor(bed.width / between_row_spacing)`, minimum 1.
- **PC-2 Spots per row.** `floor(segment_length / in_row_spacing)`. A result of 0 is a validation error ("segment shorter than spacing").
- **PC-3 Spots.** `rows × spots_per_row`.

Every input here except the bed's dimensions is the planting's own value: spacing, seeding values and germination rate copied from its variety, loss buffer and tray size copied from its farm (D-16, D-19, D-20, D-22).

## Direct sow

- **PC-4** `seeds = ceil(spots × seeds_per_spot × (1 + oversow_pct / 100))`. `seeds_per_spot` is an integer ≥ 1; `oversow_pct` is 0–200, default 0.
- **PC-4.1** The UI offers "Match germination", which sets `oversow_pct = round((1 / g − 1) × 100)` (g 0.80 → 25%).
- **PC-5** `expected_stand = floor(spots × (1 − (1 − g)^e))`, where *g* is the germination rate (PC-10) and `e = seeds_per_spot × (1 + oversow_pct / 100)`. Oversowing raises the stand but never guarantees every spot.

## Transplant

- **PC-6** `units_needed = ceil(spots × (1 + loss_buffer))`. `loss_buffer` covers losses after germination (transplant shock, pests, culls). It's copied from the farm default (0.10) when the planting is created, and editable per planting.
- **PC-7** `cell_success = 1 − (1 − g)^seeds_per_cell`: the chance a cell produces at least one seedling.
- **PC-8** `cells = ceil(units_needed / cell_success)`; `seeds = cells × seeds_per_cell`; `trays = ceil(cells / tray_size)`. `tray_size` is copied from the farm default (72) when the planting is created, and editable per planting.
- **PC-9** `plants = spots × plants_per_cell` (reported; multi-sown clumps count every plant).

## Germination

- **PC-10 Germination rate *g*.** The planting's own `germination_rate`, copied from its variety when the planting is created and editable per planting (D-16, D-20). `0 < g ≤ 1`; anything else is a validation error.
- ~~**PC-11**~~ (removed: seed lots are Later, D-20)
- ~~**PC-12**~~ (removed: reserved and consumed seed are Later, D-20)
- ~~**PC-12.1**~~ (removed: as PC-12)
- ~~**PC-13**~~ (removed: `SEED_SHORTFALL`, `LOT_OVERDRAWN` and `NO_LOT_ALLOCATED` need seed lots, D-20)

## Test vectors

Verified by running code. Inputs are in display units; the math runs in meters.

| # | Scenario | Inputs | Expected |
|---|---|---|---|
| 1 | Carrot, direct sow | bed 30 in wide, segment 100 ft, between-row 6 in, in-row 1 in, 1 seed/spot, g 0.80 | rows 5, spots/row 1200, spots 6000, seeds 6000, expected stand 4800 |
| 2 | Broccoli, 1 seed/cell | bed 30 in, segment 50 ft, between-row 12 in, in-row 18 in, g 0.85, buffer 0.10, tray 72 | rows 2, spots/row 33, spots 66, units 73, cells 86, seeds 86, trays 2 |
| 3 | Broccoli, 2 seeds/cell, thin to 1 | as 2, seeds/cell 2 | cell success 0.9775, cells 75, seeds 150, trays 2 (72-cell) or 1 (128-cell) |
| ~~4~~ | (removed: lot-weighted germination, D-20) | | |
| ~~5~~ | (removed: seed shortfall, D-20) | | |
| 6 | Carrot, "Match germination" | as 1, g 0.80 | oversow 25%, seeds 7500, expected stand 5197 |
| ~~7~~ | (removed: reserved vs. consumed, D-20) | | |
| ~~8~~ | (removed: release on termination, D-20) | | |
| 9 | Onions, multi-sown | bed 30 in, segment 100 ft, between-row 12 in, in-row 12 in, g 0.75, 6 seeds/cell, 4 plants/cell, buffer 0.10, tray 72 | spots 200, units 220, cells 221, seeds 1326, trays 4, plants 800 |
| 10 | 100% germination (rounding-up guard) | as 9, g 1.0, 1 seed/cell, 1 plant/cell | units 220, cells 220 (not 221), trays 4, plants 200 |
| 11 | Squash hills | bed 30 in, segment 50 ft, between-row 30 in, in-row 24 in, g 0.85 | rows 1, spots 25. 1 seed/spot: seeds 25, stand 21. 2 seeds/spot: seeds 50, stand 24 |
| 12 | Invalid germination | as 2, g 0 | validation error (PC-10) |
| 13 | Segment shorter than spacing | as 2, segment 1 ft | validation error (PC-2) |
| 14 | Rows overridden | as 2, rows 3 | spots 99, units 109, cells 129, seeds 129, trays 2 |

## Open questions

- ~~**OQ-1**~~ Resolved → PC-4, PC-4.1 (`oversow_pct`).
- ~~**OQ-2**~~ Resolved → PC-12.1 (reserved seed is released). PC-12.1 since removed (D-20).
- ~~**OQ-3**~~ Resolved → PC-12 (on hand, reserved, available). PC-12 since removed (D-20).
- ~~**OQ-4**~~ Resolved → D-20: seed inventory (PC-11–13) removed; layout, sowing quantities and germination kept, with *g* from the planting (PC-10).
