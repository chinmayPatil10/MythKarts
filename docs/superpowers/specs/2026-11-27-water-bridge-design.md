# Olympus water and bridge — short design

Date: 2026-11-27 · Status: approved by the owner 2026-11-27 · Builds on: Olympus terrain plan (branch `olympus-terrain`)

## Intent
The owner wants water in the middle of the map and a bridge. The bridge should be on the race route, so karts cross it every lap, and the lake should be part of the view, especially on the summit descent. Same Toybox look, same performance budgets.

## Approaches (owner picked 1)
1. **Lake in the middle + river south under the road just after the start line, bridge there.** Track unchanged; bridge on every lap; lake seen from the summit. *Picked.*
2. Lake in the middle with a footbridge to an island. Scenery only; karts never cross it.
3. Reroute the road through the middle across the lake on a long, tall bridge. Most dramatic, but reshapes the lap (length, grades, lap time all redone).

## Goals
- A lake about 260 m across in the middle of the loop, dug into the hill, with sandy shores.
- A river about 28 m wide flowing from the lake's south shore, under the road about 90 m after the start line, into a small pond further south.
- A bridge where the road crosses the river: deck under the road, orange side girders, white railings, cream round piers, abutments at each end. Low and short (about 4 m above the water, about 50 m long), because the road is near its lowest point there.
- Water is one flat surface in a bright Toybox blue, slightly see-through, with a gently drifting ripple pattern.

## Non-goals
- No change to the track's control points, lap length (2835 m) or lap time.
- No splashes, reflections, flowing-river simulation or driving physics on water (driving comes in the next plan).

## Anti-goals
- Grass or terrain poking through the road anywhere, including at the bridge ends.
- Water appearing in random low spots elsewhere on the map.
- Trees or rocks standing in the water.
- Breaking the budgets: still ≤ 150 draw calls (the water adds 1, the bridge about 3) and the world still builds in well under 1.5 s.

## Constraints
- One water level for everything, about 3 m below the road at its lowest point.
- Over the river the road carve is switched off so the channel runs under the road; everywhere else terrain stays just under the road, as now.
- The fly camera stays above the water as well as the ground.

## What's decided (as the owner decided it)
- Option 1 above.

## Left to the builder (my calls, open to correction)
- Exact lake centre and river course; the crossing sits about 90 m after the start line, clear of the start arch and the first billboard.
- The bridge style: Toybox colours from the existing palette (orange girders, white rails, cream piers like the temple).
- The water colour, `#3FB8E8`, added to the palette.
- How to test it: the river crosses the road exactly once; terrain under the bridge is below the water; terrain stays under the road everywhere else; nothing is scattered underwater; no water elsewhere on the map; the draw-call budget still holds.
