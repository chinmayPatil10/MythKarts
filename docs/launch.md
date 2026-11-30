# Launching Myth Karts

What is built, and what only you can do.

## Build and try

| Command | Result |
|---|---|
| `npm run dev` | The game at http://localhost:5173 |
| `npm run server` | The race server on port 8787 |
| `npm run build` | `dist/index.html`, for your own website |
| `npm run build:crazygames` | `dist-crazygames/index.html` |
| `npm run build:poki` | `dist-poki/index.html` |

## Needs you

1. **Name.** "Myth Karts" is a working name. Check it is free to use before submitting.
2. **Website hosting.** Upload `dist/index.html` to any static host.
3. **Race server hosting.** Run `npm run server` on a machine reachable from the internet, behind HTTPS so that browsers can use `wss://`. Point the game at it with `?server=wss://your-host`, or change `serverAddress` in `src/viewer/lobbyScreen.ts`. Before opening it to the public, add limits per address and monitoring.
4. **CrazyGames and Poki.** Create developer accounts, read their current requirements and submit each build. The ad calls were written from their public documentation and have not been run against the real scripts: test each build in the portal's own tester (CrazyGames offers a sandbox mode).
5. **Online play on portals.** Each portal has rules about connecting to outside servers and about player names. Check them before enabling it.
6. **Fonts.** The page loads Fredoka from Google Fonts. If a portal forbids outside requests, the font file must be bundled.
7. **Sound.** The sounds are synthesised. The design doc asks for licensed or commissioned sound at launch.
8. **Privacy policy.** Names typed for online play go to your server, and the portals' ad scripts have their own data rules.
9. **Billboards.** Brands are made up and listed in `src/scenery/billboards.ts`.
