# Plaza Picker

Static browser game served by nginx. No backend, package manager, build step or test suite.

- `index.html`: everything that runs: roster, game rules, commentary and drawing. One 2D canvas at the screen's own resolution draws the plaza, fighters, effects and labels in 960x540 world units.
- `sprites/<class>/<action>.webp`: all eight fighters, painted and animated by Grok, 216 px a body. Written by `../art/pack_fighters.py`, which also rewrites the `SHEETS` table between the `fighters:start` and `fighters:end` marks in `index.html`. Don't hand-edit either.
- `plaza/`: the plaza at 1920x1080 (`ground.webp`) and the trees, lamps, banner poles and cloth that stand in front of fighters or move. Written by `../art/plaza-pilot/bake_plaza.py`. If you move something in `PROPS`, move its shadow in that script too.
- `fonts/`: bundled fonts with their licences.

## Commands
- Run without Docker: `npx --yes http-server -p 5691 -c-1` (in the background; Python is not installed on this PC), then open http://localhost:5691
- Build and run a local image: `docker build -t plaza-picker:dev .` then `docker run -d --name plaza-picker-dev -p 5691:80 plaza-picker:dev`
- Logs: `docker logs --tail=100 plaza-picker-dev`
- Syntax check: copy the `<script>` from `index.html` to a temporary `.js` file and run `node --check` on it
- `docker compose up -d --build` is for the server: it needs the external networks `mediarrnetwork` and `revproxy`.

## Workflow
- For changes over 3 files, give a short plan first.
- Before saying you're done, run the syntax check and load the page if you can. Say what you couldn't verify.
- Never leave dev servers running in the foreground.
- A push to `main` publishes `:latest` to GHCR. Never push without asking.

## Game
- Keep rules in `index.html` separate from rendering and input.
- For new or reworked simulation code, use a fixed timestep and seeded randomness. The battle simulation already does both (`STEP`, `simRandom`); `Math.random()` is for looks only.
- An attack takes `ATTACK_TIME`; the blow lands (`land()`) at `HIT_AT`, on the sheet's `hit` frame. The hurt pose must never interrupt an attack.
- Each fighter gets one special move a fight (`SPECIALS`, `startSpecial()`, `runSpecial()`); `drawSpecial()` only draws it. A class with a `special` sheet plays that; one without falls back to its swing.
- The last blow of a fight runs in slow motion with a close-up (`finale`). Results are settled at once; only the winner's name, confetti and sound wait for it.
- If you change damage, timing or reach, re-measure the `EVEN` table so no class is the lucky one.
- Group tuning values as named constants instead of scattering numbers.
- If you add tests, test game rules without a renderer.

## Docker
- New files the page needs must be added as a `COPY` line in `Dockerfile`.
- Prefer pinned versions and a non-root user. Use multi-stage builds if a build step is added.
- Keep the healthcheck and `.dockerignore`.
- Never put secrets in images or commit `.env`.
- Never delete volumes without asking.
