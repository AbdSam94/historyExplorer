# The 3D replay viewer

`index.html#<id>` opens one battle. Start a web server in the folder above, see the [main README](../README.md).

- `viewer.js`, `figures.js` (people and horses), `models.js` (guns, chariots, ships, tanks, planes), `outfits.json`, `map.js` (where it happened), `plan.js` (the 2D plan), `sound.js`: the viewer. Nothing in them is specific to a battle.
- `battles/index.json`: list of battles. `battles/<id>.json` and `battles/<id>-terrain.json`: one battle. `battles/cannae.json` is the reference example.
- `maps/`: relief images for the location map.
- `specs/`, `meta/`: what `tools/gen.py` builds battles from, and the positions of their map images.
- `tools/speeds.py` lists moves that are too fast for the soldiers' stride.
- `lib/`: three.js 0.147.0 (MIT).

## Panels
One card at the top left (title, both armies), the story inside the play bar, one View menu and a Hide button (H key). Folding is kept in localStorage under `panels` (`replayCard`, `replayStory`, `replayMap`, `replayOverview`), shared with the world map. Inside a frame the card shows a back button that posts `{type: 'back-to-map'}` to the parent.

## 2D and 3D
The 2D plan draws each unit from its `track`: `width`, `depth`, bend and heading give the shape, `alive` gives the pale part. No extra data is needed. In 3D, figures that would look smaller than 15 pixels are drawn larger, and fewer of them. The last choice is kept in localStorage under `replayMode` (`2d` or `3d`); keys 2 and 3 switch.

## Battle file
- `frame.bearing`: compass direction of `f` (forward). Positions are metres from `locator.at`, `r` right and `f` forward.
- `figure`: `{men, height}`. A unit can set `each` (men per figure), such as 1 for elephants.
- `sides.<id>`: `name`, `short`, `color`, `leaders: [[name, role, fate]]`. Side ids are your choice (letters only); `color` must be dark enough for white text.
- `numbers`: `{table: rows of cells, first row is the heading, note}`. `dress`: a sentence on where the clothing comes from.
- `sides.<id>.countWord` (optional): what the number counts, such as "ships". Sides that start below 3,000 are shown exactly, larger ones to the nearest hundred.
- `lossWord` (optional): the word after each side's losses, "killed" unless you say otherwise, such as "lost".
- `phases`: `start`, `end`, `play` (seconds), `title`, `text`, `sure: [[attested|approximate|disputed|guess, text]]`, `camera {r, f, dist, turn, tilt}`.
- `units`: `id, side, kind (foot|light|horse|elephant|chariot|gun|ship|tank|plane), label, men, led, about, sure, source, track` (columns in `trackColumns`), plus
  - `look: [[outfit, share]]`, outfits listed in `figures.js`; `companies: n` dresses whole blocks of n files alike
  - outfits come from `figures.js`, `outfits.json` or the battle file, see Outfits below. An unknown name becomes a plain spearman, an unknown kind moves as foot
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
`kind`: town, city (150 houses), camp, hill, pass, water, wall, trench. `size` in metres for town, city and camp. A wall or trench needs `line: [[r, f], ...]` and may have `height` and `color`; a wall gets towers and battlements.

## Sound
`sound.js` (optional) defines `window.makeSound(battle, {starts, total, bar, speed})` and returns `{limit(now, next), tick(state)}`. The viewer works without it.
