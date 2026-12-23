# The 3D replay viewer

`index.html#<id>` opens one battle. Start a web server in the folder above, see the [main README](../README.md).

- `viewer.js`, `figures.js` (people and horses), `models.js` (guns, chariots, ships, tanks, planes), `outfits.json`, `map.js` (where it happened), `plan.js` (the 2D plan), `towns.js` (houses, forts, bridges), `weather.js` (sun, sky, rain, snow), `sound.js`: the viewer. Nothing in them is specific to a battle.
- `battles/index.json`: list of battles. `battles/<id>.json` and `battles/<id>-terrain.json`: one battle. `battles/cannae.json` is the reference example.
- `maps/`: relief images for the location map.
- `lang/`: Arabic and Turkish texts, one file per battle. `leaders.json`: Wikipedia pages of the leaders.
- `specs/`, `meta/`, `sky.txt`: what `tools/gen.py` builds battles from, and the positions of their map images.
- `tools/speeds.py` lists moves that are too fast for the soldiers' stride.
- `lib/`: three.js 0.147.0 (MIT).

## Panels
One card at the top left (title, both armies), the story inside the play bar, one View menu and a Hide button (H key). Folding is kept in localStorage under `panels` (`replayCard`, `replayStory`, `replayMap`, `replayOverview`), shared with the world map. Inside a frame the card shows a back button that posts `{type: 'back-to-map'}` to the parent.

## 2D and 3D
The 2D plan also shows the weather and light of `sky`, and arrows, stones, shots, smoke and bombs for units that are in a `fight`, by the weapon of their `look` (`Figures.shoots` in `figures.js`). It draws each unit as equal blocks, each a round number of men (guns, ships and other machines have their own number). `men` gives the number of blocks, `track` the front, bend and heading, and `alive` the pale blocks. No extra data is needed. The strength bars use the same blocks. In 3D, figures that would look smaller than 15 pixels are drawn larger, and fewer of them. The last choice is kept in localStorage under `replayMode` (`2d` or `3d`); keys 2 and 3 switch.

## Battle file
- `frame.bearing`: compass direction of `f` (forward). Positions are metres from `locator.at`, `r` right and `f` forward.
- `figure`: `{men, height}`. A unit can set `each` (men per figure), such as 1 for elephants.
- `sides.<id>`: `name`, `short`, `color`, `leaders: [[name, role, fate]]`. Side ids are your choice (letters only); `color` must be dark enough for white text.
- `numbers`: `{table: rows of cells, first row is the heading, note}`. `dress`: a sentence on where the clothing comes from.
- `sides.<id>.countWord` (optional): what the number counts, such as "ships". Sides that start below 3,000 are shown exactly, larger ones to the nearest hundred.
- `clock: "days"` (optional): for sieges and long battles squeezed into one replay. Shows "Time shortened" instead of a clock time.
- `month` (1 to 12, optional): with the latitude it gives the real path of the sun. Without `sky` the light just follows the clock.
- `sky` (optional): `[{at, light, weather, ground, sure, note}]`, one entry per change. `light`: night, dawn, day, dusk, or `clock` to follow the clock again. `weather`: clear, cloud, haze, fog, rain, storm, snow, dust. `ground`: dry, wet, mud, snow, ice. `sure`: attested or assumed, about the weather. `note` appears under "How sure is this?". What an entry leaves out stays as it was. The 2D plan shows none of this.
- `leaders.json`: `{name: {en, ar, tr}}` with Wikipedia addresses for all battles; leaders found there become links.
- `lossWord` (optional): the word after each side's losses, "killed" unless you say otherwise, such as "lost".
- `phases`: `start`, `end`, `play` (seconds), `title`, `text`, `sure: [[attested|approximate|disputed|guess, text]]`, `camera {r, f, dist, turn, tilt}`.
- `units`: `id, side, kind (foot|light|horse|elephant|cattle|chariot|gun|ship|tank|plane), label, men, led, about, sure, source, track` (columns in `trackColumns`), plus
  - `look: [[outfit, share]]`, outfits listed in `figures.js`; `companies: n` dresses whole blocks of n files alike
  - outfits come from `figures.js`, `outfits.json` or the battle file, see Outfits below. An unknown name becomes a plain spearman, an unknown kind moves as foot
  - `cattle` is a herd: `men` is the number of animals, looks `cattle`, `cattleBlack`, `cattleWhite` (mix them in `look`). It moves like horse, stands loosely, and is not counted among the men of its side
  - `fight: [[from, to, front|edges|rear|all]]`
  - `from`, `until`: clock times. Outside them the unit is not drawn and has no label, but it still counts in the strength bar
  - `labelFrom: time`; `lanes: {count, until, share}` for blocks with straight gaps between them
- `land`: `soil, scrub, rock, damp, grass, waterColor`; `water` (level in metres, omit if none); `base` (metres taken off every height); `sea` (polygon of [east, north] metres for water beyond the measured square; `true` only suits a coast crossing the north and east edges); `surround`; `fields` 0 to 1; `cover {olive, oak, poplar, bush, stone, groves, hills, open, clear}` (trees are kept off all ground the units cross unless `clear` is false).
- `land.woods`: list of outlines, each `[[r, f], ...]`, planted with dense oaks.
- `exaggeration` (default 3), `mist: [[time, 0 to 1]]`, `wind: [east, north]`, `views {wide, top}` (optional, worked out from the units if left out), `river` (optional), `places`, `alternatives`, `locator`, `doubts`, `sources`.
- Keep foot under about 70 m per playback second and horses under 100, or feet cannot keep up and units seem to slide.

## Outfits
`outfits.json` holds the shared troop types; `outfits: {...}` in a battle file adds or replaces some. Example: `"norman-knight": {"mount": true, "tunic": "#7a5a3a", "armour": "mail", "coif": true, "helmet": "cone", "weapon": "lance", "shield": "kite", "shieldColor": "#b8392e"}`. `like: "redcoat"` starts from another outfit in the same list. Colours are hex strings.
- `mount` true puts him on a horse: `coat`, `mane`, `cloth`, `bareback`, `pony`.
- Clothes: `tunic`, `hem`, `chest`, `sleeve`, `trousers`, `cloak`, `sash`, `belts` (crossed), `pack`, `roll`, `shoes`, `skin`, `hair`, `long`, `beard`, `moustache`, `band`.
- `armour`: mail, plate, cuirass, scale, linen or none; `metal`, `steel` and `skirt` recolour it. Also `coif`, `greaves`.
- `helmet`: helmet (Roman), cone, crested, phrygian, kettle, great, morion, spiked, turban, tall, hood, cap, wolf, straw, shako, bearskin, busby, tricorne, bicorne, crestedDragoon, kepi, slouch, spike, steel, brodie, coal, or bare. `cap` colours cloth hats, `metal` metal ones, `plume` the plume.
- `weapon`: spear, lance, pike, pilum, javelin, sword, sabre, short, axe, halberd, bow, crossbow, sling, musket, rifle, smg. `bayonet: false` leaves it off.
- `shield`: round, big, oval, tall, kite, heater or none, with `shieldColor` and `shieldRim`.
- `fight` (thrust, slash, throw, sling, shoot) is worked out from the weapon if left out. Muskets and rifles give off smoke when the unit fights.

## Machines
Use these names in `look`. `men` counts guns, ships, tanks or aircraft; the viewer draws at most a few dozen and `each` overrides that. `size` scales a unit.
- gun: field-gun, siege-gun, bombard, machine-gun, cannon, howitzer, catapult, trebuchet, siege-tower
- chariot: chariot, scythed-chariot
- ship: canoe, galley, brigantine, trireme, round-ship, carrack, junk, sail, frigate, steam, ironclad, battleship, carrier. Lost ships sink. `kind: ship` needs `land.water`.
- tank: tank, tank-grey, tank-sand, tank-ww1
- plane: plane, plane-blue, plane-pale, biplane, bomber, jet. `altitude` in viewer metres, default 260.

## Places
`kind`: town, city (150 houses), camp, fort, bridge, hill, pass, water, wall, trench. `size` in metres for town, city and camp. A camp with `open: true` has tents but no bank. A wall or trench needs `line: [[r, f], ...]` and may have `height` and `color`; a wall gets towers and battlements.
  - Houses follow the year in `title` and `locator.at`. Override with `style` on a place or the whole battle: europe, thatch, roman, south, desert, ancient, asia, africa, aztec, modern.
  - `landmark` picks the main building: church, temple, mosque, ziggurat, pagoda, pyramid, hall, kraal, works, or `null` for none. `count` sets the number of houses, such as 1 for a single farm.
  - `kind: "fort"` with `size` draws a small walled square. `kind: "bridge"` crosses the river at the nearest point (`style: "wood"`, `length` and `turn` are optional).
  - Nothing is built in water. A village moves up to 200 m to dry ground, or up to 500 m when all of it was in water.

  - A camp gets tents that fit the time and place (tipi, yurt, ridge, desert, pavilion, bell, wagon, huts). `style` on the camp chooses another. Men walk round tents and houses.
  - `kind: "chain"` with `line`: a chain on floats across a harbour. `kind: "logroad"` with `line` and optional `width`: a road of logs for ships. A ship unit with `"hauled": true` loses its sail and oars and stands on rollers wherever the ground is dry.
  - Walls and forts can break: `"breaches": [{ "r", "f", "width": 140, "from": "08:00", "open": "15:00" }]`. The guns start to hurt the wall at `from`; at `open` it is down and a low heap of rubble stays.
  - `from` and `until` (clock times) on a bridge, wall, trench, fort, chain or log road: it is only there between them. A bridge leaves its stumps. `"pontoon": true` makes a bridge of boats. Towns, houses and tents do not come and go.
- Ground beyond the measured square (1.5 to 4.5 km) is invented: the hills are mirrored and run out into a plain, rivers flow on, narrow arms of the sea end in a cove. Keep land units inside the square all the same.
- Single fighters: a unit with `"men": 1` and `"duel": "<id of the opponent>"` is drawn three times as large, always with its name, and as a ring in 2D. Give it `from` and `until`, `"fight": [[from, until, "all"]]`, and put the pair about 2.8 times `figure.height` apart (28 m at 10). While such units are out, the 2D view looks at them. `"marker": "light"` draws a column of light and no person.

## Sound
`sound.js` (optional) defines `window.makeSound(battle, {starts, total, bar, speed})` and returns `{limit(now, next), tick(state)}`. The viewer works without it.
