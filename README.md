# Idle Party RPG

Two games on one title screen, served by a small server (`server.mjs`).
Pick one to play.

## The two modes

- **Idle RPG** (`idle.html`): your party fights by itself, even while you are away.
  Collect gear, catch falling stars, and build a team worth bragging about.
- **Plaza Picker** (`picker.html`): can't decide who goes first? Add some names, pick a
  draw mode, and tiny fighters battle it out until one is picked. The three draw modes
  are free-for-all, bracket, and gauntlet.

Plaza Picker remembers the names you enter in your browser, so they are still there
next time you open it. Idle RPG progress is saved only in each player's own browser
for that exact address — open it from a different address and it starts fresh.

## Log in, or play as a guest

Log in with your Jellyfin account (username and password), or with Quick Connect
if Jellyfin has it switched on. Logging in keeps your Idle RPG progress on the
server, so it follows you between browsers and devices.

You can also play as a guest without an account. Guest progress stays in your own
browser for that address.

The server is given the address of Jellyfin by the `JELLYFIN_URL` setting. Without
that setting, login is switched off and everyone plays as a guest.

Passwords are never stored. They are passed on to Jellyfin to check, and are not
saved or written to the server's output.

## Run with Docker

From this directory:

```bash
docker compose up -d --build
# open http://<host>:5691
```

First, make the folder that holds everyone's progress, and give it to user 1000
(the user the container runs as):

```bash
mkdir -p plaza-picker/data
chown 1000:1000 plaza-picker/data
```

The container uses `./plaza-picker/data` as its data folder. Keep that folder in
your backups: it holds every logged-in player's progress.

A push to `main` publishes `ghcr.io/nicktn4/plaza-picker:latest`. After that
Action finishes, a host that only pulls can run `docker compose pull` and
then `docker compose up -d`.

## Run without Docker

From this directory, with Node 22.13 or newer:

```bash
PORT=5693 DATA_DIR=./plaza-picker/data JELLYFIN_URL=http://<jellyfin>:8096 node server.mjs
# open http://localhost:5693
```

`JELLYFIN_URL` is optional: without it, login is off and everyone plays as a guest.

## Test tools

`idle.html?test` shows the Idle RPG test tools (skip ahead, drop stars, and the
like). They are hidden by default.

## Tests

From this directory (`app`):

```bash
node --test tests/server.test.mjs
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
