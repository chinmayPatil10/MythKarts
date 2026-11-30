# Garage and kart parts (issue #16)

Status: decided by Claude.

## Approaches

| Approach | Trade-off |
|---|---|
| **A. Parts mixed from the twelve karts, saved in the browser (chosen)** | Hundreds of karts with no new art; no server accounts. A save can be lost with browser data, and can be edited |
| B. New part models | More variety; much more art work |
| C. Accounts and a database | Safe saves across devices; needs hosting and sign-in |

## Parts

All twelve bodies are free. Wheels, engine and flair can each be taken from another kart. Hovering bodies have no wheels. Every part trades one stat for another by a few percent, so no build is simply best.

| Part | Taken from | Speed | Acceleration | Grip | Boost | Coins |
|---|---|---|---|---|---|---|
| Stock (each slot) | The body | 0 | 0 | 0 | 0 | free |
| Racing slicks | Bolt Racer | +2 % | 0 | −3 % | 0 | 150 |
| Monster wheels | Monster Hopper | −2 % | 0 | +4 % | 0 | 150 |
| Whitewalls | Cherry Roadster | 0 | −3 % | +3 % | 0 | 150 |
| Drag wheels | Rocket Dragster | +3 % | −4 % | 0 | 0 | 250 |
| Twin pipes | Bolt Racer | 0 | +4 % | 0 | −4 % | 150 |
| Rocket motor | Rocket Dragster | +3 % | 0 | 0 | −5 % | 300 |
| Jet nozzles | Twin Jet Sled | −2 % | 0 | 0 | +8 % | 300 |
| Sun orb | Helios Chariot | 0 | −4 % | 0 | +8 % | 250 |
| Rear wing | Bolt Racer | −1 % | 0 | +3 % | 0 | 100 |
| Roll bars | Monster Hopper | 0 | +3 % | 0 | −3 % | 100 |
| War horns | Ares Bull Chariot | +1 % | 0 | −2 % | 0 | 100 |
| Pegasus emblem | Pegasus Chariot | 0 | 0 | −2 % | +4 % | 200 |

Speed is top speed; grip is how little the kart slides; boost is how fast a drift earns it.

## Coins

Each finished race pays by place: 100, 80, 65, 50, 40, 30, 25, 20.

## Screen

`G` on the title opens the garage: the kart turning, tabs for wheels, engine and flair, stat bars, coins, and buy or fit buttons.

## Saving

Guest play, saved in the browser. A save code can be copied out and pasted into another browser. True accounts need a server database and are not built.

Online, a player's build is sent when joining and the server drives their kart with it.
