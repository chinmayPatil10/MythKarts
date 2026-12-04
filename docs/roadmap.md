# Myth Karts plan

Goal of the current milestone (M1): **fun alone against bots** on the Olympus track: 3 laps, 7 bots, drifting, boosts and results.

Each task below becomes one GitHub issue. We work through them in order, one at a time.

Every issue is finished the same way: tests pass, `/code-review` has reviewed the code, the owner has checked it on screen, and it holds at least 30 FPS on the lowest-end test machine (Intel UHD 617).

Already done: Olympus terrain and track, lake, river and bridge. A throwaway "Rich Toybox" look preview is kept on the `spike/terrain-look` branch.

## M1: single player

### 1. Kart look: agree the design of the first kart
Settle what the karts should feel like before modelling.
- [ ] Style, detail level and driver agreed, with a reference picture or preview
- [ ] First body chosen (garage art: Helios Chariot, Bolt Racer, Hover Pod)
- [ ] Short design document written and approved

### 2. Kart model: build the first kart and show it on the track
Depends on 1.
- [ ] Low-poly, flat-shaded kart with driver in the Toybox palette
- [ ] Separate body, wheels, engine and flair pieces so parts can be swapped later
- [ ] Wheels spin and steer
- [ ] 8 karts on screen stay within the frame rate budget

### 3. Kart bodies: build the other two bodies
Depends on 2.
- [ ] The other two garage bodies modelled with the same part slots
- [ ] 8 karts can use different bodies and colours

### 4. Driving: drive a kart on the terrain
Depends on 2. Starting feel values from the driving test: top speed 45, acceleration 20, steering 2, grip 7.5, drift grip 2.5, boost speed 56, camera distance 14.
- [ ] Keyboard controls (arrows or WASD)
- [ ] Kart follows the road's height and slope on climbs and drops
- [ ] Chase camera with speed widening; distance and height settled by the owner
- [ ] Feel checked on the 11.6 % climbs and retuned if needed

### 5. Drifting and boost
Depends on 4.
- [ ] Drift with Shift or Space while turning
- [ ] Three drift boost levels (0.6, 1.1, 1.7 s) with blue, orange and pink sparks
- [ ] Boost pads on the road
- [ ] Boost flames and speed lines

### 6. Track limits: walls, off-road and the bridge
Depends on 4.
- [ ] Off-road halves top speed
- [ ] Soft walls keep karts on the course
- [ ] Bridge railings act as walls and no kart can reach the water

### 7. Laps and race HUD
Depends on 4.
- [ ] 3 laps counted, with shortcuts through the lap line rejected
- [ ] Lap time, race time and best lap
- [ ] Speed and boost meter

### 8. Bots: seven opponents
Depends on 5 and 6.
- [ ] 7 bots follow the track at the tuned speed (bot speed 1.05)
- [ ] Bots ease off or catch up a little to keep races close
- [ ] Kart-to-kart bumping

### 9. Race flow: start to results
Depends on 7 and 8.
- [ ] Title screen, countdown, positions during the race
- [ ] Finish screen with place and lap times, and race again
- [ ] A race lasts 3 to 4 minutes

### 10. Terrain look: ground, sky and water
Rebuild the preview properly.
- [ ] Blended grass, sand and rock with calmer cliffs
- [ ] Gradient sky with clouds, haze that keeps distant hills clear
- [ ] Moving water with shore foam

### 11. Scenery polish: road, trees, rocks and landforms
Depends on 10.
- [ ] Road surface and edges
- [ ] Better tree and rock shapes
- [ ] Decide on gentler road cuts and a more irregular lake

### 12. Performance and loading
- [ ] At least 30 FPS in a full window on the lowest-end test machine with 8 karts racing
- [ ] Resolution and shadow quality adjust if the frame rate drops
- [ ] First view in about 10 seconds

### 13. Banked turns
- [ ] Decide whether the track needs them, after driving it
- [ ] If yes, bank the road and reshape the ground beside it

## M2: online play

### 14. Race server
- [ ] Server decides positions and finish order for up to 8 karts
- [ ] Own kart responds instantly; other karts move smoothly

### 15. Quick play and private lobbies
Depends on 14.
- [ ] One-button quick play with bots filling empty spots
- [ ] Private lobby with link and short code, host settings, scoreboard between races

## M3: garage and items

### 16. Garage and kart parts
- [ ] Garage screen with turntable preview, part tabs and stat bars
- [ ] Parts with small trade-offs, unlocked with race coins; guest play with optional saved account

### 17. Items and team mode
- [ ] A few mythology items from item boxes, stronger for karts further back
- [ ] Gods against Titans team scoring

## M4: polish and launch

### 18. Sound and music
- [ ] Engine, drift, boost and menu sounds, music, always-visible mute button

### 19. Office-break features
- [ ] Boss key (key to be decided) that pauses, silences and shows a dull spreadsheet
- [ ] Optional break reminder; touch controls for phones

### 20. Portal builds and launch
- [ ] Builds with the CrazyGames and Poki ad SDKs, plus own website
- [ ] Final game name and billboard brands
