# Bots: seven opponents (issue #8)

Status: decided by Claude in the M1 run (see `m1-decisions.md`).

## Approaches

| Approach | Trade-off |
|---|---|
| **A. Bots press the same keys as the player (chosen)** | They obey the same handling, walls and pads, and a server can run them. They need steering rules |
| B. Bots slide along the track line | Never crash, cheap. They would look and bump like trains |

## Rules

| Rule | Value |
|---|---|
| Field | The player and 7 bots, each in a different kart |
| Grid | Four rows of two behind the line, 5, 12, 19 and 26 m back, 3.5 m either side. The player is in the last row on the left, as before |
| Steering | Toward a point ahead in the bot's lane; the lane moves to pass a kart close in front |
| Speed | Each bot's own top speed, 86 % to 98 % of the player's; faster ones start further up (eased after the owner found the first bots, at 1.05, too hard) |
| Keeping it close | Up to 8 % slower when 150 m or more ahead of the player, up to 3 % faster when as far behind |
| Corners | Off the gas when the turn needed is sharp and the bot is fast |
| Stuck or facing backwards for 2 s | Put back on the road in its lane |
| After finishing | Bots slow to 70 % and keep driving |
| Bumping | Each kart is a 5.2 × 2.8 m rounded shape. Overlapping karts are pushed apart equally and trade part of their closing speed (40 % bounce) |
| Positions | Finishers in finishing order, then by distance driven |

Bots do not drift or store boost. The countdown and the position display belong to #9.

## Done when

Tests show that seven bots finish a three-lap race without leaving the course or staying stuck, and that bumping separates karts. `/code-review` has run. The owner judges how close the racing feels at the end of the run.
