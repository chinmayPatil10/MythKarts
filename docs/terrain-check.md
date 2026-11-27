# Olympus terrain check — what to look at

Open the **Myth Karts terrain test** artifact: https://claude.ai/artifact/2CSRgCMJoTMFsvBsNqo2VH
(or run `npm run dev`, or open `dist/index.html` after `npm run build`).

Keys: **1** tour camera (drives the lap at race speed) · **2** fly camera (WASD to move, Q/E down/up, drag to look, Shift for speed).

Please note these on your work laptop:

| Check | Where to read it | Goal |
|---|---|---|
| Load time | HUD "Load" | about 10 s or less (measured in the cloud: 0.8–1 s) |
| Frame rate in tour mode | HUD "FPS" | 60; 30 at the very least |
| Draw calls | HUD "Draw calls" | 150 or fewer (measured: 29–49) |
| Lap time | HUD lap timer, tour mode | 65–80 s (the loop is 2835 m: 74.6 s at 38 m/s) |
| Scale | your eyes | Does a 2.8 km climb to a 98 m summit feel big enough? Are the hills too grey? |

Also worth a look:

- The road is continuous and no grass pokes through it, including at the summit and the hairpins.
- The summit temple stands beside the road at the top.
- Snowy mountains ring the valley on the horizon.
- The lake sits in the middle of the loop; the river runs south from it, under the bridge about 60–130 m after the start line, into a pond. In tour mode you cross the bridge about 2–3 s into the lap.
- At the bridge ends no grass or sand pokes through the road, and nothing floats or sinks at the girders.
- In fly mode you can skim the lake but not dive under it.
- Resize the window or turn a phone sideways: the picture should never stretch.

Known for now:

- Road cuts into hillsides show as grey rock (steeper than 35°). If that reads as too much rock, the fix is a gentler carve, not a colour change.
- Distant tiles use coarser detail, so a far-off tree can look slightly sunk or lifted; it settles as you approach.
- No karts, driving or banked turns yet: those come in the driving plan.
