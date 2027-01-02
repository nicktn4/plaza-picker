# Idle Party RPG

Two games on one title screen. Pick one to play.

## The two modes

- **Idle RPG** (`idle.html`): your party fights by itself, even while you are away.
  Collect gear, catch falling stars, and build a team worth bragging about.
- **Plaza Picker** (`picker.html`): can't decide who goes first? Add some names, pick a
  draw mode, and tiny fighters battle it out until one is picked. The three draw modes
  are free-for-all, bracket, and gauntlet.

Plaza Picker remembers the names you enter in your browser, so they are still there
next time you open it. Idle RPG progress is saved only in each player's own browser
for that exact address — open it from a different address and it starts fresh.

## Run with Docker

From this directory:

```bash
docker compose up -d --build
# open http://<host>:5691
```

No volume is needed. If the host does not have the named networks in
`docker-compose.yml`, remove the `networks:` sections (or set `external: false`).

A push to `main` publishes `ghcr.io/nicktn4/plaza-picker:latest`. After that
Action finishes, a host that only pulls can run `docker compose pull` and
then `docker compose up -d`.

## Run without Docker

From this directory:

```bash
python3 -m http.server 5691
# open http://localhost:5691
```

## Test tools

`idle.html?test` shows the Idle RPG test tools (skip ahead, drop stars, and the
like). They are hidden by default.

## Tests

From this directory (`app`):

```bash
node --test tests/site.test.mjs
```

From `idle`:

```bash
node --test tests/rules.test.mjs
```

## Art note

The plaza (`plaza/`) and all eight fighters (`sprites/`) are painted with Grok, and
the fighters are animated from Grok video clips. The browser draws everything on
one canvas at the screen's own resolution, so no WebGL or GPU is needed in the
container. Fonts (Jersey 15, Nunito) are bundled in `fonts/` under the SIL Open Font
License. No frames or assets were taken from the reference Short.
