# Sound and music (issue #18)

Status: decided by Claude.

## Approaches

| Approach | Trade-off |
|---|---|
| **A. Sounds made by the browser's synthesiser (chosen)** | No files, no licences, no extra download. Simple, toy-like sounds that set the mood |
| B. Licensed or commissioned recordings | Richer; the design doc wants them for launch, and they must be bought by the owner |
| C. Free sound packs | Better than synthesis; downloads and licence checks |

## Sounds

| Sound | When |
|---|---|
| Engine | While driving: a buzz that rises with speed |
| Drift | A skid hiss while drifting |
| Boost | A rushing sound while boosting |
| Countdown and GO | Beeps |
| Item taken, power used, wall bump, finish | Short cartoon cues |
| Menu | A click when changing kart or screen |
| Music | A bouncy major-key loop on every screen, quieter while racing |

## Mute

A button always in the bottom left corner, and the `M` key (the developers' kart speed test moves to `P`). The choice is remembered. Nothing sounds before the first key press or click, as browsers require.

## Done when

Tests cover the mute memory, the engine pitch, the music loop and the cues; the owner listens. `/code-review` has run.
