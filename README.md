# History Explorer

A world map of history you can watch. Pick a century, a war or a campaign, press a battle, and see it replayed in 3D on the real ground where it was fought.

![The world map with battles and events](docs/world-map.jpg)
![The Battle of Cannae, 216 BC, replayed in 3D](docs/cannae.jpg)

## What is in it

- **World map** with 201 major battles from 1457 BC to 1973, linked to 125 wars, plus 1137 smaller battles and sieges. Each major battle shows leaders, forces and losses for both sides, and what to read and watch about it.
- **3D replays** of 201 battles, on real terrain, with a timeline, a cinematic camera, a flat 2D plan, weather and light, a caption for each phase, battle sounds, and spoken narration.
- **Borders over time**: 40 maps of who ruled where, from 1500 BC to 1994.
- **Events**: 277 moments beside the battles, such as Everest, Columbus and the typewriter, in layers you can switch on and off.
- **Search** over all of it, in three languages, with other names and small spelling mistakes.
- **Campaigns**: 11 routes to follow stop by stop, such as those of Hannibal, Alexander, Saladin and Napoleon.
- **Languages**: English, Arabic and Turkish. The narration follows the language you choose.
- **Phones**: the app has its own layout on a phone, upright and sideways.

## How far to trust it

This is a hobby project made with an AI assistant (Claude), not a scholarly source. Every replay lists its sources and marks what is attested, approximate, disputed or guessed. Most replays are outlines: the main events come from the listed sources, but unit positions, routes and clock times are reconstructed.

The facts of the battles were compared mostly with Wikipedia, which is not a second independent check. Some smaller battles and texts are still unchecked, many pins are estimates, and the border maps are rough. The Arabic and Turkish texts were written by the assistant and not checked by a native speaker. Corrections are welcome, best with a source.

## Run it on your computer

You need a browser with WebGL and any plain web server. There is nothing to install or build. With Python:

```
python3 -m http.server 8000
```

Run that in this folder and open <http://localhost:8000>. Opening `index.html` straight from the disk does not work, because browsers block pages on disk from loading data files.

The only thing loaded from elsewhere is two typefaces from Google Fonts. Without them the page uses your system's fonts.

### Host it on GitHub Pages

All addresses in the app are relative, so it runs as it is. In the repository's settings, open Pages, choose "Deploy from a branch", then your main branch and the root folder.

## How it is built

Plain JavaScript, HTML and CSS, with no framework and no build step. The 3D replays use [three.js](https://threejs.org), included in `replay/lib/`. The data is JSON, made from text files by small Python scripts.

| Where | What |
|---|---|
| `index.html`, `app.js`, `map.js` | The world map, search, centuries and wars |
| `borders.js`, `campaigns.js`, `events.js`, `search.js`, `sheet.js` | Borders, campaigns, event layers, search, and the list as a sheet on phones |
| `data/` | Battles, wars, events, campaigns and reading lists |
| `lang/`, `replay/lang/` | Arabic and Turkish. [`lang/README.md`](lang/README.md) explains how to add or correct texts |
| `map/`, `borders/` | Relief images and border maps |
| `replay/` | The 3D viewer. It also works alone: `replay/index.html#cannae` |
| `replay/battles/`, `replay/maps/`, `replay/audio/` | One set of files per battle |
| `replay/specs/`, `replay/tools/` | Short battle descriptions, and the scripts that turn them into replays |
| `tools/` | Text files and scripts behind `data/`, `map/` and `borders/` |

The app opens a replay in a frame, so the map and the viewer stay independent. A battle gets its 3D replay as soon as its id is in `replay/battles/index.json`.

## Add something

The scripts need Python 3, and the ones that draw maps also need `pip install numpy pillow` and an internet connection for elevation data.

### A battle on the map

1. Add a line to `tools/more_battles.txt`. The fields, separated by `|`, are: id, name, year (negative for BC), date, country, latitude, longitude, note on the place, war id, result, leaders of side A, leaders of side B, what happened, why it matters, Wikipedia page, name of side A, name of side B, forces A, forces B, losses A, losses B, and the name the same battle has in `tools/engagements.txt`, if it is there, so that it is not shown twice.
2. If its war is new, add a line to `tools/wars.txt`: id, name, first year, last year, group, description. Give its English Wikipedia page in `tools/wiki.txt`: id, `en`, page name.
3. Run `python3 tools/build_db.py`. It rebuilds `data/` and stops if a link is broken. Books and videos go in `tools/reading.txt`, then `python3 tools/build_reading.py`.
4. If the battle is somewhere the map has no close-up yet, run `python3 tools/worldmap.py`. It draws only the missing images.

### A 3D replay

1. The battle must be on the map first, because the replay takes its leaders and numbers from there.
2. Write `replay/specs/<id>.txt`. The format is explained at the top of `replay/tools/gen.py`; `replay/specs/leuctra.txt` is a short example.
3. Add a line for the weather to `replay/sky.txt`. The format is at the top of `replay/tools/sky.py`.
4. In the `replay` folder, run `python3 tools/gen.py <id>`. It fetches the ground and writes the battle, its terrain and its maps.
5. Run `python3 tools/check.py <id> 4000` to list units that end up in water or move too fast, and to draw the battle over time as `<id>-check.png`. The last number is the distance in metres from the middle of the field to the edge of the picture.
6. Add a line to `replay/battles/index.json`, start the web server and look at it in the browser.

You can also write or edit `replay/battles/<id>.json` by hand. Cannae, Trasimene, Zama and Hastings have no spec and are edited that way. Leaders link to Wikipedia through `replay/leaders.json`. [`replay/README.md`](replay/README.md) describes every field, the soldiers' clothing, the machines and the sound.

### A campaign

Add an entry to `data/campaigns.json`. Each stop is either a battle's id or its own place, date and text. The comment at the top of `campaigns.js` explains the fields.

### An event

Add a line to `tools/events.txt`: id, layer, name, year, date, latitude, longitude, place, who, what, why, Wikipedia page, note. Layers are `explore`, `invent`, `science`, `build`, `art`, `turn` and `harm`. A voyage can get a route in `tools/event_routes.txt`. Books and videos go in `tools/event_refs.txt`. Then run `python3 tools/build_events.py`.

### Everything in one database

`python3 tools/build_sqlite.py` writes `battles.db`, a SQLite file with the battles, sides, units, campaigns, events and reading lists. The app does not use it; it is there for your own questions.

## Licence

GPL-3.0, see [LICENSE](LICENSE). Some parts come from others and keep their own terms; [CREDITS.md](CREDITS.md) lists them.
