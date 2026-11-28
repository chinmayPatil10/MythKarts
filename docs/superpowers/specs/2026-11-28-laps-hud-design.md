# Laps and race screen (issue #7)

Status: approved by the owner on 2026-11-28, including the calls at the end.

## Intent

Driving the track becomes a race: three timed laps, shown on a screen that looks modern and polished and still belongs to the Toybox game.

## Goals

- Count and time three laps, and remember the best lap.
- A race screen in the look the owner approved: soft toy cards with arcade lettering.
- Racing again takes one key press.
- 30 FPS or better on the test machine (Intel UHD 617).

## Non-goals

Race position and bots (#8). Start countdown, menus and full start and finish screens (#9). A minimap. Sound, mute and the boss key (#18, #20). Touch controls (#19).

## Anti-goals

- A screen that hides the road or distracts from driving.
- A lap that counts without being driven.
- A screen that lowers the frame rate.

## Approaches

| Approach | Trade-off |
|---|---|
| **A. Web page elements over the game (chosen by the owner)** | Sharp at any size, matches the design doc, cheap if only changed values are redrawn. A layer separate from the 3D view |
| B. A second flat drawing surface | Full control over artwork; repainted every frame and can look soft |
| C. Inside the 3D scene | No page layer; crisp text and outlines are hard |

## Race rules

| Rule | Value |
|---|---|
| Laps | 3 |
| Start | 26 m before the start line, 3.5 m left of centre. This corrects the driving design, which said after the line; the test started before it |
| Clock | Starts at the first forward crossing of the line. Runs on the fixed driving step |
| Lap counts | When the kart's forward progress reaches one more full lap. Driving backwards takes progress away, so no lap can be gained by reversing |
| Back on the road (`R` or water) | The clock keeps running and progress is kept |
| Finish | After lap 3 the times freeze. The kart can still be driven |
| Race again | `Enter` on the finish card: back to the start, times cleared |
| Best lap | The fastest single lap, saved in this browser. Without storage it lasts until the page closes |
| Leaving drive view | The race pauses and continues on return |

## The race screen

Shown only while driving.

```
┌──────────┐        ╱ 1:28.4 ╱        ┌──────────┐
│ LAP  ▌▌  │                          │ BEST LAP │
│ 2/3  ▌▌  │                          │  1:04.8  │
└──────────┘                          └──────────┘

                                           ╭─────╮
                                           │ 187 │
                                           │ km/h│
                                           ╰─────╯
                                   BOOST ▰▰▰▰▱
```

- **Lap card**, top left: white, rounded, navy outline and hard shadow, with the orange and yellow slanted stripe.
- **Race time**, top centre: navy slanted pill with an orange shadow. Total time since the clock started.
- **Best lap**, top right: yellow card. Shows `–:––` until there is one.
- **Speed dial**, bottom right: round white dial, large slanted number, orange arc that is full at 202 km/h.
- **Boost bar**, under the dial: five slanted blocks, yellow to deep orange. While drifting they fill with the charge. While boosting they show the time left against the longest boost (1.7 s). Sparks keep their own colours.
- **Finish card**, centre: the three lap times, the total, the best lap of the race marked, and "Enter to race again".
- Navy `#1D2B53`, orange `#FF6B35`, sun `#FFD23F`, Fredoka, slanted.

## Stats panel

While driving it is hidden, and `H` shows and hides it. A small "H for stats and keys" note shows for 5 seconds on first driving. The tour, flying and kart views keep the panel as it is now.

## Structure

A pure module in `src/drive/` holds the race rules and is tested in Node; bots and the server can use it later. The race screen is its own module in `src/viewer/`, using page elements and inline vector shapes. It writes to the page only when a shown value changes, and uses no blur or filters.

## Done when

- Tests cover every rule in the table, including a scripted three-lap race.
- The race screen shows the right values for lap, times, speed and boost.
- The owner has raced it and approved the look.
- `/code-review` has run.

## Left to the builder

Exact spacing, short animations, file names and how the page elements are built.

## Calls Claude made (approved with the design)

1. Laps are counted by forward progress, which is stricter than the "passed halfway" rule I described.
2. `Enter` works only after finishing. There is no restart in the middle of a race.
3. The race pauses when you switch to another view.
4. Times show tenths while racing and hundredths on the finish card. A new best lap makes the best card pulse once.
5. The cards are the mockup's size on a large window, shrinking to no less than 60 % on small ones.
6. The three small lap bars from style A are dropped, and the finish card, which was not in the mockup, uses the same card style.
