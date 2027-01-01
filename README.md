# Plaza Picker

A random name-draw game: add names, pick a draw mode, and the plaza decides.
The winner of each battle is the pick; repeat until one name remains.

Modes:
- **Free-for-all**: everyone fights, the last one standing is picked, the rest go again
- **Bracket**: one-on-one knockout in rounds until one champion is left
- **Gauntlet**: one champion faces everyone in turn; beat the champion to take over

Everyone stands in the plaza before a run and watches from the rim while they wait.
Classes (wizard, knight, rogue, archer, lancer, mystic, monk, berserker) are dealt at
random once per run. Damage is tuned so no class is a clear favourite, and every name
has the same chance. State is in-memory only, so refreshing resets the draw.

Space starts the next round. Paste a list into the name box to add everyone at once.

## Run with Docker

From this directory:

```bash
docker compose up -d --build
# open http://<host>:5691
```

No volume is needed. If `mediarrnetwork` / `revproxy` don't exist on your
host, remove the `networks:` sections from `docker-compose.yml` (or set
`external: false`).

A push to `main` publishes `ghcr.io/nicktn4/plaza-picker:latest`. After that
Action finishes, a host that only pulls can run `docker compose pull` and
then `docker compose up -d`.

## Run without Docker

From this directory:

```bash
python3 -m http.server 5691
```

## Art note

The plaza is the living Agent Sprite Forge map (wind, lamps, banners, petals)
in `stage.html`. Wizard, knight, rogue and archer are
forge chibi sets in `sprites/`. Lancer, mystic, monk and berserker are code-drawn
(no image model) and can be replaced with forge sets of the same layout. The browser
draws the plaza with WebGL2, so the nginx container does not need a GPU.
`plaza.png` is the still fallback if WebGL is missing. The ground is code-drawn.
Fonts (Jersey 15, Nunito) are bundled in `fonts/` under the SIL Open Font License. No frames or assets
were taken from the reference Short.
