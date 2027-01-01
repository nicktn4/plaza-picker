# Plaza Picker

A random name-draw game: add names, pick a draw mode, and the plaza decides.
The winner of each battle is the pick; repeat until one name remains.

Modes:
- **FFA Draw** — everyone enters, last standing is picked, losers return
- **1v1 Bracket** — loser is eliminated, winner advances
- **Champion Gauntlet** — one champion defends against challengers

Classes are rolled once per run and kept until the run completes.
State is in-memory only — refreshing resets the draw.

## Run with Docker

```bash
cd app
docker compose up -d --build
# open http://<host>:5691
```

No volume is needed. If `mediarrnetwork` / `revproxy` don't exist on your
host, remove the `networks:` sections from `docker-compose.yml` (or set
`external: false`).

## Run without Docker

```bash
python3 -m http.server 5691 --directory app
```

## Art note

The plaza, tower, and chibi sprites are original pixel art drawn for this
app, in the style/composition of the reference Short (Sorceress . Games,
`sZA6GX7bAdA`): top-down dusk-purple plaza, circular cobblestone ring,
north–south path, six lanterns, conical-roof tower. No frames or assets
were taken from the video.
