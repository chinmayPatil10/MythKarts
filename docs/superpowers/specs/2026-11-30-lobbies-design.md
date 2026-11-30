# Quick play and private lobbies (issue #15)

Status: decided by Claude.

## Approaches

| Approach | Trade-off |
|---|---|
| **A. Rooms held in the race server's memory, joined by code (chosen)** | Simple, no database; rooms end when the server restarts |
| B. A database of rooms and scores | Survives restarts; needs hosting and accounts |
| C. A separate matchmaking service | Scales further; far more to run |

## Rules

| Rule | Value |
|---|---|
| Quick play | One button. Joins a public room with space that is not racing, or opens one. It starts by itself 10 s after the first player arrives, and 15 s after results |
| Private lobby | "Create lobby" gives a code such as `ZEUS-4821` and a link. Friends join by link or code. The host starts |
| Host settings | Laps 1, 3 or 5; bots on or off. Track and era are fixed while there is one track. Items and teams arrive with #17 |
| Scoreboard | After each race people score 10, 8, 6, 5, 4, 3, 2, 1 by place; totals show in the lobby until the room closes |
| Room life | An empty private room is kept for 12 hours, an empty public one is closed. At most 200 rooms |
| Names | Up to 16 characters, remembered in the browser |
| No server | The game says the race server cannot be reached; single player is unaffected |

The page finds the server at port 8787 on the host that served it, or at the address in `?server=`.
