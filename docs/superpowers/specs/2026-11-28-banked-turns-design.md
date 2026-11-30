# Banked turns (issue #13)

Status: decided by Claude in the M1 run: **no banking for now**. The issue asks for the decision to follow a drive, so it stays open until the owner has driven the finished track.

## What was measured

The lap is 2,835 m. The tightest corner has a radius of about 54 m; about 3 % of the lap is tighter than 80 m and 9 % tighter than 150 m. Bots take every corner without braking hard or hitting walls.

## Approaches

| Approach | Trade-off |
|---|---|
| **A. No banking now (chosen)** | Nothing to retune. Corners may look and feel flat |
| B. Bank the tight corners | More drama; the road, ground, walls, handling and bots all need work and retuning |
| C. Tilt the look only | Cheap; the kart and the road would disagree |

## If banking is wanted after driving

Name the corners that feel flat. The work is then: bank the road mesh, reshape the ground beside it, tilt karts with it (already follows the surface) and retune hill and grip.
