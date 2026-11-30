# Portal builds and launch (issue #20)

Status: decided by Claude. Accounts, submissions and the final name are the owner's.

## Approaches

| Approach | Trade-off |
|---|---|
| **A. One game, a small adapter per portal chosen at build time (chosen)** | Each build carries only its own ad script; the game code does not know which portal it is on |
| B. One build that detects the portal | One file to upload; portals forbid each other's ad scripts |
| C. A third-party ad wrapper | Many portals at once; another dependency and a revenue share |

## Builds

| Command | Output | Ads |
|---|---|---|
| `npm run build` | `dist/` | none (own website) |
| `npm run build:crazygames` | `dist-crazygames/` | CrazyGames SDK v3, loaded from CrazyGames |
| `npm run build:poki` | `dist-poki/` | Poki SDK v2, loaded from Poki |

## Rules

- The portal is told when loading ends, and when play starts and stops.
- A commercial break is requested only between races: on "race again" from the results.
- A rewarded break is offered by a button on the finish card, "Watch an ad: double coins", and pays only if the portal says it was watched.
- The game is silent and ignores keys during an ad.
- If the ad script is blocked or fails, the game carries on without ads.
- Billboards show only made-up brands, listed in one place (`src/scenery/billboards.ts`). Real billboard ads are not allowed on Poki or CrazyGames.

## Name

"Myth Karts" stays as the working name until the owner confirms it.
