# Terrain look: ground, sky and water (issue #10)

Status: decided by Claude in the M1 run (see `m1-decisions.md`).

## Approaches

| Approach | Trade-off |
|---|---|
| **A. Rebuild the preview as shaders over the existing terrain (chosen)** | Keeps the look the owner saw; one small texture bake at load. Costs graphics time per pixel |
| B. Paint more detail into the vertex colours | Almost free to draw; blocky blends and no moving water |
| C. Image textures | Rich; large download and against the flat Toybox style |

## Look

| Part | Rule |
|---|---|
| Ground | Grass in three greens, sand on road shoulders and shores, snow high up, blended with noise. Smooth lighting from a height map baked at load |
| Cliffs | Calmer than the preview: rock starts on steeper ground and its bands have less contrast |
| Sky | Blue to pale at the horizon, soft moving clouds, a sun glow |
| Haze | Starts 350 m away and is full at 2,600 m, so far hills stay clear |
| Water | Moving ripples, darker with depth, sky reflection, sun glints, foam along shores |
| Trees | Each tree its own shade of green |

## Limits

- No image files. The bake adds under half a second to loading.
- Frame rate is handled in #12.

## Done when

Tests cover the bake, the noise and the scene set-up; a screenshot shows the new look; `/code-review` has run. The owner judges the look at the end of the run.
