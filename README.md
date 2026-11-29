# best-physics-sandbox-game-20261129-0300

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/baystrust2/best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/baystrust2/best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

**Tumbleworks** — a physics sandbox game. Spawn balls, boxes, planks, wheels and balloons, weld them into towers, bridges and catapults, then knock it all down. A custom 2D rigid-body engine (gravity, collisions, joints, springs) runs entirely in the browser with no network and no build step.

## How to play

- **Spawn tools** (left toolbar): Ball, Box, Plank, Wheel, Bouncy, Crate, Balloon — click anywhere in the yard to drop one. Pick a material (Wood, Metal, Rubber, Stone) to change weight and bounce.
- **Grab** — drag any part around with a springy mouse joint. **Weld** — click two parts to bolt them together. **Pin** — freeze a part in mid-air. **Erase** — remove parts. **Blast** — detonate a shockwave that throws everything.
- **Presets** (top bar): Tower, Domino Run, Bridge, Catapult, Pendulum, Marble Run — one click builds a full scene.
- **Challenges**: Sky High (build a tower to the star line), Demolition (knock every target off its perch), Bridge the Gap (span the gap and roll the ball to the flag). Earn up to 3 stars each.
- **World controls**: gravity slider, wind, pause, slow motion, sound on/off, clear yard.
- Keyboard: `1–7` spawn shapes, `G` grab, `W` weld, `P` pin, `E` erase, `B` blast, `Space` pause, `C` clear, `R` reset challenge.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 — the game is plain static files under `game/`, no build step, no network requests.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the kit's vendored `buildDossier` library.

---

<sub>Entered on [make.fun](https://make.fun/?ref=zjeq8z4z&utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards</sub>
