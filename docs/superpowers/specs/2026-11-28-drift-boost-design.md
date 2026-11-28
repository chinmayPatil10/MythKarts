# Drifting and boost (issue #5)

Status: approved by the owner on 2026-11-28, including the calls at the end.

## Intent

Drifting through corners and boosting out of them is the most fun part of the driving test. This brings it to the real track, with the sense of speed that goes with it.

## Goals

- Drift with `Shift` or `Space` while turning, and earn one of three boosts.
- Boost pads on the road.
- Sparks, flames and speed lines that show what is happening.
- 30 FPS or better on the test machine (Intel UHD 617).

## Non-goals

Sound (#18). Items (#17). Bots (#8). Lap counting and the full race HUD (#7). Camera shake.

## Anti-goals

- Drifting that feels twitchy or starts with a jerk.
- Effects that hide the road or drop the frame rate.
- A drift that gets the kart stuck on a wall.

## Approaches

| Approach | Trade-off |
|---|---|
| **A. Drift and boost as rules in the fixed step, effects drawn separately (chosen by the owner)** | Testable, same at any frame rate, reusable by bots and the server. Two parts to keep in step |
| B. Everything in the drawing loop, like the test | Quick to copy; frame-rate dependent, hard to test |
| C. Physics tyres (Rapier) | Natural slides; would replace the tuned handling |

## Drift

| Rule | Value |
|---|---|
| Starts | A drift key is held, the kart is steering and faster than 14 m/s. Its direction is the way it is steering |
| Turn rate | 2 rad/s × (0.8 × drift direction + 0.5 × steering) × the speed factor used for normal steering. The drift part eases in over 0.2 s |
| Slide | Grip falls from 7.5 to 2.5 |
| Charge | Grows by 1.4 per second steering into the drift, 0.8 otherwise |
| Ends | The key is released, which gives the boost earned, or speed falls below 9 m/s, which gives none (changed after code review) |
| Boost earned | Charge above 0.7: 0.6 s. Above 1.4: 1.1 s. Above 2.4: 1.7 s |
| Grass | Charge pauses while off the road |
| Wall hit | The drift ends and the charge is lost. The key must be pressed again to drift |

## Boost

- Speed jumps to at least 47.6 m/s once, as the boost is given, and the cap is 56 m/s (adjusted by hills like normal top speed).
- A new boost lasts the longer of what is left and what is given.
- It ignores the off-road slowdown. Braking ends it. A wall hit does not.
- When it ends, speed falls back at 18 m/s².

## Boost pads

Three pads, about 12 %, 47 % and 80 % round the lap, 7 m wide and 10 m long on the road centre. Touching one gives 0.9 s.

## What you see

- The kart angles 0.4 rad into the drift and does a small hop (0.5 m, 0.25 s) as it starts.
- **Sparks** from the rear wheels while drifting: grey, then blue, orange and pink as the boost level rises.
- **Flames** from the exhausts while boosting.
- **Speed lines** at the screen edges above 36 m/s, stronger while boosting.
- The camera's view widens 6° more during a boost.
- A **boost meter** in the panel shows drift charge, and is full while boosting.

## Structure

`src/drive/` holds the rules as pure modules, tested in Node. Effects live in their own modules, read the kart's state and add at most 3 draw calls. Speed lines are a page overlay.

## Done when

- Tests cover every rule in the tables, and the existing lap and wall tests still pass.
- The owner has driven it and confirmed the drift feel.
- `/code-review` has run.

## Left to the builder

Spark and flame shapes, pad artwork, overlay styling and file layout.

## Calls Claude made (approved with the design)

1. The drift turn eases in over 0.2 s, and the kart angles 0.4 rad.
2. After a wall hit the drift key must be pressed again.
3. Braking ends a boost, and hills still affect boost speed.
4. No camera shake.
