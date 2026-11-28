# Driving on the terrain (issue #4)

Status: approved by the owner on 2026-11-27, including the calls at the end.

## Intent

The player drives the Bolt Racer round the Olympus track and it feels like the owner's tuned driving test, now with real hills. This tests the biggest unknown before drifting, walls, laps and bots are built on it.

## Goals

- Drive a full lap with the keyboard, with the kart following the ground.
- Hills change speed gently.
- A chase camera whose distance and height the owner settles by driving.
- 30 FPS or better on the test machine (Intel UHD 617).

## Non-goals

Drifting, boost and boost pads (#5). Walls, off-road slowing and bridge railings as walls (#6). Lap counting and race HUD (#7). Bots (#8). Sound (#18). Touch controls (#19). Banked turns (#13). Collisions with scenery.

## Anti-goals

- Handling that feels different from the tuned test on flat road.
- A kart that jitters, sinks into the ground or floats on hills.
- Getting stuck somewhere with no way back.

## Approaches

| Approach | Trade-off |
|---|---|
| **A. Own arcade handling (chosen by the owner)** | Keeps the tuned numbers, testable, light, reusable by the race server. Jumps and collisions must be written by us |
| B. Rapier vehicle physics | Collisions and jumps built in; tuned numbers stop applying; extra download |
| C. Kart locked to the track line | Simplest; free steering and drifting would feel fake |

## Handling (from the driving test)

| Setting | Value |
|---|---|
| Top speed | 45 m/s |
| Acceleration (gas, below the cap) | 20 m/s² |
| Slowing when above the cap | 18 m/s² |
| Brake while moving forward | 34 m/s² |
| Reverse (brake held when stopped) | 12 m/s², down to −9 m/s |
| Coasting | slows 7 m/s² toward zero |
| Steering | 2 rad/s × s × e, where s = min(\|v\|/10, 1) × (1 − 0.35 × min(\|v\|/56, 1)) × (1 − 0.2 × min(\|v\|/45, 1)); reversed when backing up |
| Steering ease (added after the owner's first drive) | e eases from 0 to full in 0.2 s while a key is held and back in 0.1 s; swapping sides passes through straight. The last factor of s (20 % gentler at top speed) was added with it |
| Grip | velocity moves toward heading × speed by 1 − e^(−7.5·dt) |

The simulation runs in fixed steps of 1/120 s, so it behaves the same at any frame rate.

## Hills (owner chose B)

The top-speed cap is multiplied by `1 − strength × 0.69 × grade`, where grade is the rise per metre in the direction the kart faces. At strength 1 this is about 8 % slower up the 11.6 % climb and 8 % faster down it. Strength starts at 1 and can be set from 0 to 3 while driving. The effect acts on the cap only: without gas, a hill does not push the kart.

## Ground

- On the road and curbs the kart sits on the road surface; off it, on the terrain, blending over 1 m at the edge so there is no step.
- The kart tilts with the ground, front to back and side to side, smoothed.
- It is put back on the road, standing still and facing forward, when: it goes into water; it drops off the side of the bridge deck (11 m from the centre), or climbs into it from lower ground, by more than 0.5 m; it is more than 60 m from the road; or the player presses **R**.

## Camera

Starts 14 m behind and 5.1 m above, looking 4 m ahead of the kart, following its heading with a short lag. The view widens from 68° with speed (up to 82° at 56 m/s). It never goes below the ground or water.

## Controls and screen

- **3** starts driving. 1 (tour) and 2 (fly) still work, and the kart views stay on K.
- Arrows or WASD drive. **R** returns to the road.
- **Z / X** camera closer or further. **C / V** camera lower or higher. **[ / ]** hill effect weaker or stronger.
- The panel shows speed in km/h, camera distance, camera height and hill strength.
- Keys are cleared when the window loses focus.

## Structure

Pure modules in `src/drive/` (input, handling, ground, camera) with no WebGL, unit-tested in Node. `main.ts` only wires them. The handling takes input and ground information and returns the new state, so a server can run it later.

## Done when

- The owner can drive a lap and has settled camera distance, camera height and hill strength; the values are saved as defaults.
- Tests cover each handling rule, the hill effect, the return-to-road rules, and that a scripted full lap stays on the ground.
- Flat-road top speed is 45 m/s.
- `/code-review` has run and the owner has checked it on screen.

## Left to the builder

File layout inside `src/drive/`, smoothing constants for tilt, and HUD wording.

## Calls Claude made (approved with the design)

1. Hills act on the top-speed cap only.
2. The return-to-road rules and distances above, until walls arrive in #6.
3. The keys for driving, camera and hill strength.
4. Driving starts on the road about 26 m after the start line, as in the test.
