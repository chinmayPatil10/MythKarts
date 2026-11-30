# Race flow: title to results (issue #9)

Status: decided by Claude in the M1 run (see `m1-decisions.md`).

## Approaches

| Approach | Trade-off |
|---|---|
| **A. A small state machine with page overlays over the live 3D view (chosen)** | One page, instant, testable. Menus stay simple |
| B. Separate pages for menu and race | Clear split; reloads and loses the built world |

## Flow

```
title ──Enter──▶ countdown ──GO──▶ racing ──lap 3──▶ results
  ▲                ▲                                   │
  └──Backspace─────┼───────────────────────────────────┤
                   └──────────────Enter────────────────┘
```

| Screen | What it shows | Keys |
|---|---|---|
| Title | The game name, the chosen kart turning on the road, its name and era, controls | `←` `→` (or `A` `D`) change kart, `Enter` race |
| Countdown | 3, 2, 1 then GO, one second each; karts wait on the grid | `Backspace` to title |
| Racing | The race screen plus your place (1st to 8th) | `Backspace` to title |
| Results | Your place, your lap times, and all eight in order with their times | `Enter` race again, `Backspace` title |

## Rules

- The page opens on the title. The chosen kart is remembered in the browser.
- The race clock starts at GO for everyone, so finishing order and times agree. The first lap includes the run up to the line. (This replaces "clock starts at the line" from #7.)
- Results fill in as the other karts finish; unfinished ones show "racing".
- Switching to a developer view (`1`, `2`, `K`) pauses; `3` returns to the race, or starts one from the title.

## Done when

Tests cover the flow, the countdown holding the karts, places and the results list; a full race takes 3 to 4 minutes; `/code-review` has run. The owner judges the screens at the end of the run.
