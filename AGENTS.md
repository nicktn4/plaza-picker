# Plaza Picker

Browser games with a small Node server: a title screen with login, and two modes. No packages and no build step.

- `server.mjs`: sends the files, checks logins with Jellyfin (password or Quick Connect), keeps sessions and saves in SQLite in `DATA_DIR`. Passwords and Jellyfin tokens are never stored or logged: keep it that way. Only one device may save at a time (`lease`). The last 20 older saves of each player are in the `backups` table.
- `account.js`, `idle/cloud.js`: the browser side. Guests save in `localStorage`, accounts on the server with a copy in the browser.
- In Docker, login stays off until `/data` is a folder on the host, because progress would be lost with every update.

- `index.html`, `title.js`: the title screen. It shows the login page first, then the modes.
- `idle.html`, `idle/`: the Idle RPG. Rules: `fight.js`, `rules.js`. Content: `data.js`, `powers.js`, `upgrades.js`, `upgrades2.js`, `looks.js`, `awaken.js`. Screen: `main.js`, `stage.js`, `shine.js`, `reveal.js`, `sound.js`, `scenes.js`. Art addresses count from the page, not from `idle/`. `idle.html?test` shows the test tools.
- Friends have saves in their browsers under `idle-party-rpg-road`. Never rename that key. When the shape of a save changes, raise `v` and extend `migrate` in `rules.js`.
- `picker.html`: all of Plaza Picker: roster, game rules, commentary and drawing. One 2D canvas at the screen's own resolution draws the plaza, fighters, effects and labels in 960x540 world units.
- `sprites/<class>/<action>.webp`: all eight fighters, painted and animated by Grok, 216 px a body. Written by `../art/pack_fighters.py`, which also rewrites the `SHEETS` table between the `fighters:start` and `fighters:end` marks in `picker.html`. Don't hand-edit either.
- `plaza/`: the plaza at 1920x1080 (`ground.webp`) and the trees, lamps, banner poles and cloth that stand in front of fighters or move. Written by `../art/plaza-pilot/bake_plaza.py`. If you move something in `PROPS`, move its shadow in that script too.
- `fonts/`: bundled fonts with their licences.

## Commands
- Run without Docker: `HOST=127.0.0.1 PORT=5693 DATA_DIR=../data JELLYFIN_URL=<address> node server.mjs` (in the background). Without `JELLYFIN_URL` everyone is a guest. For tests use `tests/jellyfin-fake.mjs`, never real accounts.
- Tests: `node --test tests/site.test.mjs tests/server.test.mjs`; and from `idle/`: `node --test tests/rules.test.mjs`, `node tests/balance.mjs 24 7`, `node tests/strength.mjs`
- Build and run a local image: `docker build -t plaza-picker:dev .` then `docker run -d --name plaza-picker-dev -p 5691:80 plaza-picker:dev`
- Logs: `docker logs --tail=100 plaza-picker-dev`
- Syntax check: copy the `<script>` from `picker.html` to a temporary `.js` file and run `node --check` on it
- `docker compose up -d --build` is for the server: it needs the external networks `mediarrnetwork` and `revproxy`.

## Workflow
- For changes over 3 files, give a short plan first.
- Before saying you're done, run the syntax check and load the page if you can. Say what you couldn't verify.
- Never leave dev servers running in the foreground.
- A push to `main` publishes `:latest` to GHCR. Never push without asking.

## Plaza Picker
- Keep rules separate from rendering and input.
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
