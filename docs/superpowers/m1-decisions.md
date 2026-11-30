# M1 run: decisions made without check-ins

From 2026-11-28 the owner asked for the remaining M1 issues to be finished in order, kept local, and tested at the end. These are the choices Claude made on the way, for the owner to review.

## #3 Kart bodies

1. All eleven other karts from the approved twelve-kart preview are built, not just two: the approved kart design says this issue covers them, although the issue text says "other two".
2. Chariots are shortened to about 5 m (the preview was about 6 m) by moving the animals closer and drawing them a little smaller, as the kart design asked.
3. Each of the twelve karts keeps its preview colours. No extra colour variants.
4. Animal legs move with the kart's speed and stand still when it stops.
5. In the kart view (`K`), `N` shows the next of the twelve karts.

## #8 Bots

6. The player starts in the last row of eight, so there are karts to overtake.
7. Bots drive at the tuned 1.05 speed, spread by skill, and slow or speed up by up to 10 % depending on how far ahead of or behind you they are. This is the main setting to judge by playing.
8. Bots use boost pads but do not drift or store boost.
9. All karts bump with one shared shape, whatever they look like.

## #9 Race flow

10. The page opens on a title screen where you pick one of the twelve karts with the arrow keys.
11. The race clock now starts at GO, not at the start line, so that finishing order and times agree. This changes the rule from #7.
12. `Backspace` returns to the title. The developer views stay on `1`, `2` and `K`.

## #10 Terrain look

13. The "Rich Toybox" preview is used, with calmer cliffs and thinner haze than you saw, as the issue asked.

## #11 Scenery

14. Road cuts are made gentler and the lake shore more irregular (the two things the issue left to decide).

## #12 Performance and loading

15. The game lowers resolution, then shadows, when frames get slow, and raises them again when there is room. There is no settings menu.
16. The 30 FPS goal is not confirmed: it needs your test on this Mac.

## #13 Banked turns

17. No banking for now. The tightest corner is about 54 m in radius and only about 3 % of the lap is tighter than 80 m. Please judge after driving; the issue stays open until then.

## Minor review findings left open

| Issue | Finding |
|---|---|
| #3 | The ends of long chariots may be cut off in the single-kart view on a narrow window |
| #8 | A bump can push a kart slightly past a wall for one step |
| #9 | `Backspace` leaves a race without asking; the title can crowd the kart on short windows |
| #10 | Water no longer receives shadows; tiles still compute colours that are never shown |
| #10, #11 | Loading is somewhat longer (terrain bake, wider road field); the ground costs more per pixel |
| #11 | Large round trees can overhang the wall slightly; pines are hollow seen from below |
| #12 | Early quality steps do little on non-retina screens; quality may switch about once a minute on a borderline machine |
| #7 | The best-lap card pulses again on returning to the race; `M` result is hidden unless the panel is open; a best lap is saved whatever the hill setting; cards can overlap below about 400 px wide; finish lap times may differ from the total by hundredths |

## Not verified

- Frame rate on the test machine.
- How the driving, bots and screens feel when played by hand.

## After the owner's first test

18. Bots are eased to moderate difficulty: their own speeds from 86 % to 98 % of yours (was about 100 % to 105 %), less catch-up. In simulation a clean driver who never boosts finishes about 2nd, an average one about 4th, a slow one about 7th. This replaces decision 7.
19. Drift sparks are now glowing streaks with white-hot centres instead of small blocks.

## The rest of the tickets (2026-11-30)

The owner asked for all remaining tickets, kept local. They chose the small `ws` library for the server. Each ticket has a design in `docs/superpowers/specs/` dated 2026-11-30, with the full rules and numbers.

20. Terrain polish: crisper ground colours, warmer light, and grass, flowers and bushes by the road. No photo textures or film-style effects.
21. #14 Race server: the server runs the driving rules and is the referee; browsers send only held keys. Up to 8 per race, bots fill the rest.
22. #15 Lobbies: quick play and private codes, held in server memory (no database). Rooms and scores end when the server restarts.
23. #16 Garage: parts are mixed from the twelve karts and trade stats by a few percent. Coins and parts are saved in the browser, with a save code to move them. No accounts.
24. #25 and #17 Powers and teams: five mythology powers from item boxes (`E`), and Gods against Titans. The other powers on the idea list are not built.
25. #18 Sound: all sounds and music are synthesised in the browser. `M` mutes; the kart speed test moved to `P`.
26. #19 Office: the boss key is `B` or backtick (not `Esc`), the break reminder is off by default, and touch screens get on-screen buttons.
27. #20 Portals: separate CrazyGames and Poki builds, with ads only between races or by choice. "Myth Karts" stays the working name. What only you can do is in `docs/launch.md`.
28. The tickets stay open on GitHub, and nothing is pushed or merged, until you have tested.

### Review findings left open (all minor)

| Area | Finding |
|---|---|
| Terrain | Grass and flowers add drawing work until quality drops to step 3 |
| Sparks | May blend in the wrong order next to water or tree tops |
| Server | A screen faster than 200 frames a second would be disconnected; private codes could be guessed by trying many; a browser can use parts it has not bought |
| Online | Your kart may jitter in bumps; a stalled connection keeps growing the replay; the finish card offers "race again" to non-hosts and is missing for unfinished players; `Space` does not press a focused button |
| Garage | Stays open under developer views; some borrowed parts may overlap the body; best laps from different builds are compared |
| Powers | May make offline races harder than the moderate setting; your shield bubble may hide the road; the team result can change after you finish |
| Sound | Starts on at the first key press; a blocked start is not retried; muted games still do sound work |
| Office and touch | No touch buttons for return-to-road or leaving; boss key ignored while typing; buttons may wrap on narrow phones |
| Portals | An ad that never answers would freeze the game; a failed rewarded ad removes the offer; fonts still load from Google |

### Not verified

- Frame rate on the test machine, with the new meadow, items and sound.
- How driving, powers, sound (never heard) and screens feel by hand.
- Item and power effects by eye beyond a few screenshots.
- Touch controls on a real device.
- Online play between separate machines (checked with one browser and a local server).
- Ad calls against the real portal scripts.

`npm audit --omit=dev` finds nothing in what the game and server run on. The full audit lists 6 notices (2 critical) in the build and test tools (Vite and Vitest and what they use). Fixing them means a major Vitest upgrade, which has not been done.
