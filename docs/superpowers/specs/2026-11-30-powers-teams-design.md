# Powers, items and teams (issues #25 and #17)

Status: decided by Claude. The first five powers are the ones suggested to the owner when #25 was created.

## Approaches

| Approach | Trade-off |
|---|---|
| **A. Powers as rules in the shared race step (chosen)** | Offline, bots and the server all obey the same rules; testable |
| B. Powers decided by each browser | Snappy; easy to cheat and players could disagree |

## Item boxes

Three rows of four boxes at 22 %, 58 % and 90 % of the lap. Driving through one gives a power if you hold none; the box returns after 5 s. `E` uses the power.

## Powers

| Power | Effect | Given to |
|---|---|---|
| Hermes' Sandals | A 2 s boost that ignores grass | Anyone |
| Aegis Shield | Blocks the next hostile power, for up to 8 s | Front |
| Zeus' Bolt | The rival one place ahead is slowed to 60 % for 2.5 s | Middle and back |
| Medusa's Gaze | Rivals within 35 m ahead turn to stone for 1.2 s: no steering, drifting or boosting | Middle and back |
| Ariadne's Thread | A 1.8 s boost at once, only offered when someone is far ahead | Back |

Chances by place (front third, middle, back third) favour the karts behind. Bots use a power a second or two after getting it, holding attacks until someone is in range.

## Teams

Gods against Titans, alternating down the field. Team points are the sum of members' place points (10, 8, 6, 5, 4, 3, 2, 1). Hostile powers never hit a teammate. Offline, `T` on the title turns teams on; online, the host does, and can turn powers off.

## Not built

Puddle, Chronos' Hourglass, Pandora's Box and Icarus Wings from the idea list, and the thread's rope.
