# Plaza Picker

Static browser game served by nginx. No backend, package manager, build step or test suite.

- `index.html`: roster, game rules, commentary, and every word on screen (labels are drawn on a canvas over the stage). Also the fallback renderer. Posts a snapshot to the stage each frame.
- `fonts/`: bundled fonts with their licences.
- `battle-stage.js`: source for the fighter drawing in the WebGL2 stage.
- `stage.html`: generated, with `battle-stage.js` inlined by `../tools/agent-sprite-forge/skills/generate2dmap/scripts/top_down.py build --data ../art/plaza-pilot/pack-2 --game battle-stage.js --title "Plaza Picker" --output stage.html --overwrite`. `pack-2` comes from `../art/plaza-pilot/paint_ground.py` (light, normals), then `fit_floor.py` (the Grok-painted floor). Don't hand-edit it; change `battle-stage.js` and rebuild, or say so if you can't rebuild.
- `sprites/`, `plaza.png`: art assets. All eight classes are painted and animated by Grok; lancer, mystic, monk and berserker are packed by `../art/pack_fighters.py`, which also updates the sprite tables; cell sizes and anchors are listed in both `index.html` and `battle-stage.js`.

## Commands
- Run without Docker: `npx --yes http-server -p 5691 -c-1` (in the background; Python is not installed on this PC), then open http://localhost:5691
- Build and run a local image: `docker build -t plaza-picker:dev .` then `docker run -d --name plaza-picker-dev -p 5691:80 plaza-picker:dev`
- Logs: `docker logs --tail=100 plaza-picker-dev`
- Syntax check: `node --check battle-stage.js`
- `docker compose up -d --build` is for the server: it needs the external networks `mediarrnetwork` and `revproxy`.

## Workflow
- For changes over 3 files, give a short plan first.
- Before saying you're done, run the syntax check and load the page if you can. Say what you couldn't verify.
- Never leave dev servers running in the foreground.
- A push to `main` publishes `:latest` to GHCR. Never push without asking.

## Game
- Keep rules in `index.html` separate from rendering and input.
- For new or reworked simulation code, use a fixed timestep and seeded randomness. The battle simulation already does both (`STEP`, `simRandom`); `Math.random()` is for looks only.
- Group tuning values as named constants instead of scattering numbers.
- If you add tests, test game rules without a renderer.

## Docker
- New files the page needs must be added as a `COPY` line in `Dockerfile`.
- Prefer pinned versions and a non-root user. Use multi-stage builds if a build step is added.
- Keep the healthcheck and `.dockerignore`.
- Never put secrets in images or commit `.env`.
- Never delete volumes without asking.
