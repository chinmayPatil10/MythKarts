# Race server (issue #14)

Status: decided by Claude. The owner chose the small `ws` library over Colyseus.

## Approaches

| Approach | Trade-off |
|---|---|
| **A. The server runs the same driving rules and is the referee; each player predicts their own kart (chosen)** | Cheating is hard and own steering is instant. The server does the physics for every race |
| B. Players send positions, the server relays them | Very cheap; easy to cheat, no single truth about finishing |
| C. Lockstep: everyone simulates from shared inputs | Tiny traffic; everyone waits for the slowest player |

## Rules

| Rule | Value |
|---|---|
| Referee | The server steps all karts at 120 Hz with the game's own driving, wall, bump and lap rules, and decides positions and finishing order |
| Players | Up to 8 in a room; bots fill the rest. A player who leaves is driven by a bot |
| Sent by players | Only which keys are held, numbered by step. Never positions |
| Sent by the server | All karts, 20 times a second |
| Own kart | Moves at once; corrected to the server's word, replaying keys the server has not seen yet |
| Other karts | Drawn 100 ms in the past, smoothly between the server's snapshots |
| Untrusted input | Every message is checked for shape and size; bad ones are dropped |
| Race end | When every player has finished, or 60 s after the first player does |

## Running it

`npm run server` builds and starts the server on port 8787. Putting it on the internet needs a host and is left to the owner.
