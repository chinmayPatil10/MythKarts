# Kart look and first kart (issues #1 and #2)

Status: approved by the owner on 2026-11-27, including the calls at the end.

## Intent

Karts the player is happy to look at for a whole race: chunky, friendly Toybox shapes with a visible driver, in three eras. They must stay cheap enough for 8 on screen on the lowest-end test machine (Intel UHD 617).

Reference: the approved twelve-kart preview, branch `spike/kart-look` (commit 1380e3f), file `src/spike/karts.ts`. It is throwaway code: copy shapes, sizes and colours, not structure.

## Goals

- Build the first kart, the **Bolt Racer**, properly, with its driver, on the track.
- Set the structure that the other eleven karts will reuse.
- Keep 30 FPS or better with 8 karts.

## Non-goals

- The other eleven karts (issue #3).
- Driving, collisions, sparks and flames (issues #4 and #5).
- Garage screen, stats and unlocks (issue #16).

## Anti-goals

- Karts that look plainer than the approved preview up close.
- A look that only works by dropping the frame rate below 30.

## The roster (owner approved the preview)

| Era | Karts |
|---|---|
| Greek myth | Helios Chariot (horses), Ares Bull Chariot (bulls), Pegasus Chariot (winged horses), Poseidon Tide (finned sea horses) |
| Toy classic | Bolt Racer, Monster Hopper, Cherry Roadster, Rocket Dragster |
| Future | Hover Pod, Neon Dart, Orbit Saucer, Twin Jet Sled |

## Approaches

| Approach | Trade-off |
|---|---|
| **A. Build in code (chosen by the owner)** | Keeps the approved look, small download, both detail levels from one source, easy part swapping. Shapes stay simple; every change goes through code |
| B. Free model packs | Smoother where a pack fits; packs may lack chariots, bulls and hover craft; styles can clash; larger download |
| C. Mix of both | Better animals and drivers; two ways of working and a style-matching job |

## Look

- Rounded, chunky shapes in flat bright colours. No image textures.
- Dark navy outline (`PALETTE.ink`) on close karts.
- Driver with a face (eyes, nose, mouth), arms, and hands on the wheel or reins. Headgear per era: crested helmet, racing helmet with goggles, space cap with antenna.
- Bolt Racer: orange wedge nose and side pods, yellow lightning bolts on both sides, rear wing with yellow end plates, twin exhausts, small front and large rear tyres.

## Structure

- Each kart is data plus builder functions in `src/karts/`, with no WebGL needed to build its geometry, so it is unit-tested in Node like the terrain.
- Slots: **body, wheels, engine, flair** (design doc), plus the **driver**. Each slot returns its own geometry and has named attachment points, so a part from one kart can sit on another later. Slots are merged per kart when drawn.
- +Z forward, +Y up, metres. The kart's origin is on the road, under its centre.
- Wheels spin and the front pair steers, driven by a speed and a steering value.
- Animals (later, #3) belong to the chariot body and animate their legs in the shader.

## Detail and performance

- Two levels per kart, built from the same functions: **close** and **far**.
- Close detail and outline: the player's kart and at most the 2 nearest others within 24 m. Everything else uses far detail.
- A soft dark patch under each kart replaces real kart shadows.
- Matching karts share geometry.
- Triangle limits, without outline: toy and future karts 7,000 close and 1,600 far; chariots 13,000 close and 4,000 far.
- Frame cost of 8 karts: at most 3 ms per frame more than no karts, on the test machine. The preview measured 1.8 ms (26.0 ms without karts, 27.8 ms with 8; one run, one viewpoint).

## Done when

- The Bolt Racer stands and moves its wheels on the track, matching the preview up close.
- A key shows 8 of them, and the frame cost is within the limit.
- Tests cover the triangle limits, the slots, and that no vertex is below the road.
- `/code-review` has run and the owner has checked it on screen.

## Left to the builder

File layout inside `src/karts/`, helper functions, and exact segment counts within the triangle limits.

## Calls Claude made (approved with the design)

1. **First kart is the Bolt Racer**: wheeled and simple, so it suits testing driving.
2. **All karts will share one collision size** when driving arrives. Chariots with animals are about 6 m long against about 4.5 m for the others, so #3 will shorten them to fit.
3. **Look settings above** (outline, patch shadows, nearest-2 rule) are as in the preview.
4. **Terrain look is separate.** This work starts from `main`, which still has the old terrain; the Rich look arrives with #10.
