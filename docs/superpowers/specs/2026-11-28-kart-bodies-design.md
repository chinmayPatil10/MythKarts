# The other kart bodies (issue #3)

Status: decided by Claude in the M1 run (see `m1-decisions.md`). The look was approved earlier in `2026-11-27-kart-look-design.md`.

## Scope

Port the other eleven karts from the preview (`spike/kart-look`, `src/spike/karts.ts`) into the kart structure of issue #2: same slots (body, engine, flair, driver, wheels), close and far detail, shared geometry.

## Additions to the structure

| Part | Used by |
|---|---|
| `glow`: unlit coloured parts | Future craft, Helios orb, Poseidon shell, Rocket Dragster flame |
| `glass`: see-through canopy | Future craft |
| `hover`: a bobbing body and a light patch on the road, no wheels | Future craft |
| Leg swing marked per vertex, animated in the shader | Chariot animals |

## Limits

- Triangles without outline: toy and future 7,000 close and 1,600 far; chariots 13,000 close and 4,000 far.
- No kart longer than 5.2 m or wider than 3.9 m. All karts share one collision size (issue #8).
- At most the nearest 3 karts at close detail, as before.

## Done when

- All twelve karts pass the size and triangle tests and can stand on the road together.
- `/code-review` has run. The owner checks the look at the end of the M1 run.
