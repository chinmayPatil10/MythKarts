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
