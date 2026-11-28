# Track limits: walls, off-road and the bridge (issue #6)

Status: approved by the owner on 2026-11-28, including the calls at the end.

## Intent

The track behaves like a race course: leaving the road costs speed, walls keep the kart in, and the bridge cannot be driven off. This replaces the put-you-back workarounds at the bridge before laps and bots are built on the driving.

## Goals

- Off-road halves top speed.
- No kart can leave the course or reach the water.
- Hitting a wall is gentle and never traps the kart.
- Players can see walls where they are likely to hit them.
- 30 FPS or better on the test machine (Intel UHD 617).

## Non-goals

Drifting and boost (#5). Laps (#7). Bots and kart-to-kart bumping (#8). Collisions with other scenery. Wall sounds (#18). A shortcut through the walls.

## Anti-goals

- Sticking to a wall, or losing nearly all speed from a light touch.
- Jumping through a wall at top speed.
- A fence round the whole lap that boxes in the scenery.

## Approaches

| Approach | Trade-off |
|---|---|
| **A. A boundary measured from the road (chosen by the owner)** | Simple, cheap, cannot be tunnelled through, testable, reusable by bots and the server. Only walls that follow the road |
| B. Physics library (Rapier) | Any shape; large addition that would change how driving behaves |
| C. Collision with each barrier piece | Obstacles anywhere; more code, with snagging between pieces |

## Where the walls are

Each side of every track sample has a **wall line**, a distance from the road centre. The kart's centre may come within 1.7 m of it (half the kart's width).

| Place | Wall line |
|---|---|
| Open road | 23 m (the driving test's value) |
| Bridge, including 3 samples past each end | 10.8 m (the railings) |
| Start arch posts | 10.4 m (the inner face of the posts) |

The line narrows and widens smoothly over 40 m before and after the bridge and the start arch (the arch was 15 m; changed after code review, as it shoved the kart sideways). Where it narrows, the wall is hit like any other wall. It never lets the kart's centre reach water.

## Hitting a wall

- The kart is held at the limit.
- The part of its velocity going into the wall is reversed at 30 %: a small bounce. The part along the wall is kept.
- Speed drops once per hit, by half of the head-on share: nothing for a graze, 50 % for straight on.
- While touching, the heading turns toward the wall's direction at up to 2 rad/s, so the kart slides along and does not stick.

## Off-road

Beyond 10.6 m from the centre (past the curbs), and not on the bridge, the top-speed cap is halved and speed above it falls at 40 m/s², as in the driving test.

## Barriers

- Tyre stacks in red and white along the wall line on the **outside** of corners tighter than 80 m radius.
- A striped fence along the narrowing approaches to the bridge, meeting the railings, and along the narrowing at the start arch (added after code review).
- Everywhere else the wall is invisible.
- Drawn with instancing, at most 2 extra draw calls.

## Scenery

Trees and rocks start at least 25 m from the road centre, and billboards stand 31 m out (their 14 m panels would reach inside the wall any closer), so nothing is driven through. The summit temple is already further away.

## Return to the road

The bridge deck jump rules are removed. Falling into water and straying more than 60 m remain as safety nets, and **R** still works.

## Structure

A pure module `src/drive/limits.ts` gives the wall line and resolves a hit; the fixed driving step calls it. Barrier meshes live beside the other track meshes. No change to the handling numbers.

## Done when

- A test drives hard into the walls all round the lap and the kart never passes a limit, never reaches water and never stops dead from a graze.
- The scripted lap still takes 55 to 80 s without touching a wall.
- Off-road top speed is 22.5 m/s on the flat.
- `/code-review` has run and the owner has driven it.

## Left to the builder

Barrier shapes and spacing, how corner radius is measured, and file layout.

## Calls Claude made (approved with the design)

1. Bounce 30 %, up to 50 % speed lost head-on, and the 2 rad/s turn along the wall.
2. Walls narrow at the start arch so its posts are solid.
3. Trees, rocks and billboards move out beyond the walls.
4. Water and 60 m rules stay; bridge deck rules go.
