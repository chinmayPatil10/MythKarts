# Scenery polish: road, trees, rocks and landforms (issue #11)

Status: decided by Claude in the M1 run (see `m1-decisions.md`).

## Approaches

| Approach | Trade-off |
|---|---|
| **A. Better shapes built in code, still drawn in batches (chosen)** | Cheap, matches the style, no downloads |
| B. Free model packs | Richer; download size and a style-matching job |

## Changes

| Part | Change |
|---|---|
| Road | White edge lines, two darker worn tracks, finer speckle |
| Trees | Two kinds, drawn in batches: tiered pines and round broadleaf trees, each tree its own green |
| Rocks | Lumpy, uneven boulders instead of a regular twenty-sided shape |
| Road cuts | Gentler: the ground blends back to nature over 68 m instead of 43 m |
| Lake | A more irregular shore, with bays and headlands |

Trees, rocks and billboards stay behind the walls. Walls and driving rules do not change.

## Done when

Tests cover the two tree kinds, uneven rocks, gentler cuts and the irregular lake, with one river crossing as before; screenshots; `/code-review`. The owner judges the look at the end of the run.
