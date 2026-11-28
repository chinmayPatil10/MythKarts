# Boost control: store boost and spend it with Shift (issue #26)

Status: approved by the owner on 2026-11-28, including the calls at the end.

## Intent

The player earns boost and chooses when to use it. This changes the drift boost of issue #5, which fires by itself.

## Goals

- Drifting stores boost; holding `Shift` spends it.
- The race screen shows what is stored and what a drift is about to add.
- 30 FPS or better on the test machine (Intel UHD 617).

## Non-goals

Powers and item boxes (#25). Bots (#8). Sound (#18). Touch controls (#19). New boost pads.

## Anti-goals

- Tapping `Shift` as a free way to recover speed after a crash.
- A bar that shows more boost than the player has.
- Losing stored boost by accident.

## Approaches

Behaviour: the owner chose a fuel bar over whole stored boosts or a full-bar-only boost.

| Way to build it | Trade-off |
|---|---|
| **A. Add stored boost to the drift rules (chosen by the owner)** | Smallest change, all boost rules tested in one place. That module grows |
| B. A separate boost module | Tidier for powers later; more wiring now |
| C. One tank filled by drifts and pads | Simplest idea, but pads would stop firing at once |

## Rules

| Rule | Value |
|---|---|
| Keys | Either `Shift` boosts. `Space` drifts |
| Earning | Ending a drift by letting go of `Space` stores 0.6, 1.1 or 1.7 s, by charge as today. A drift ended by a wall or low speed stores nothing |
| Capacity | 3.4 s. The rest is lost |
| Spending | While `Shift` is held, stored boost drains in real driving time |
| Letting go | The bar keeps draining while the kart is still faster than its normal top speed from that boost, then keeps the rest. Braking pauses this; a pad boost ends it (added after code review, chosen by the owner, as tapping `Shift` beat holding it) |
| Speed | Top speed 56 m/s, adjusted by hills. Accelerates at 40 m/s² (normal is 20), with or without the gas. No instant jump |
| Not spent while | Braking, reversing, or while a pad boost is running |
| Grass | Boost ignores the off-road slowdown, as today |
| After boost | Speed falls back at 18 m/s², as today |
| Drifting | Boosting and drifting can happen together |
| Boost pads | Unchanged: they fire at once, jump the speed and last 0.9 s |
| Wall hit | Stored boost is kept. Holding `Shift` keeps boosting after the usual speed loss |
| `R`, water, another view | Stored boost is kept |
| New race | The bar is empty |

Flames, speed lines and the wider camera view show during either kind of boost.

## Race screen

```
stored 1.7 s        BOOST ▰▰▱▱▱
drifting, +1.1 s    BOOST ▰▰▓▓▱     ▓ = faded: about to be added
full                SHIFT ▰▰▰▰▰
```

- Five blocks, 0.68 s each. A block fills in tenths, never showing more than is stored (changed after code review, as some earned boost showed no change).
- A faded stretch shows what letting go now would add. Spark colours still show the drift level.
- The label reads `SHIFT` instead of `BOOST` while there is boost to spend.
- Pad boosts no longer show on the bar.

The key help reads `Space drift · Shift boost`.

## Best lap

A best saved before this change is not carried over, as boost now works differently (added after code review).

## Structure

The rules go into `src/drive/drift.ts` and stay testable in Node. The keys, speed rule, effects, race screen values and race screen change to match. Bots can later press the same boost input.

## Done when

- Tests cover every rule in the table.
- The owner has driven it and confirmed the feel.
- `/code-review` has run.

## Left to the builder

Names, how the faded blocks look and file details.

## Calls Claude made (approved with the design)

1. Boost pushes you forward even without the gas.
2. A block lights only when full, except the first (replaced after code review: blocks now fill partly).
3. Pad boosts no longer show on the bar.
4. The label changes to `SHIFT` when there is boost to spend.
5. Stored boost survives crashes, `R`, water and view changes; only a new race empties it.
