# Performance and loading (issue #12)

Status: decided by Claude in the M1 run (see `m1-decisions.md`).

## Approaches

| Approach | Trade-off |
|---|---|
| **A. Lower and raise picture quality from the measured frame time (chosen)** | Works on any machine with no settings screen. The picture softens on slow machines |
| B. A settings menu | Predictable; players must find and tune it |
| C. Fixed low quality | Simple; wastes good machines |

## Quality steps

| Step | Resolution (times the screen's own, at most) | Shadows |
|---|---|---|
| 0 | 1.5 | 2048, trees cast |
| 1 | 1.25 | 2048, trees cast |
| 2 | 1.0 | 1024, trees cast |
| 3 | 1.0 | 1024, no tree shadows |
| 4 | 0.8 | off |
| 5 | 0.65 | off |

## Rules

- The frame time is averaged over 2 seconds. The first 3 seconds and any frame of 1 s or more are ignored (raised after code review, so very slow machines still adapt).
- Slower than 31 ms (under about 32 FPS): one step down.
- 18 ms or faster for 10 seconds: one step up. A step that has just proved too slow is not tried again for 60 seconds.
- The stats panel shows the step.
- Karts that are rebuilt release their old graphics data.

## Loading

The first view must come in about 10 seconds. The world builds in a few seconds already; the load time shows in the stats panel.

## Done when

Tests cover the rules and the settings applied. The 30 FPS goal can only be confirmed by the owner on the test machine. `/code-review` has run.
