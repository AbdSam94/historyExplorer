# The 3D replay viewer

`index.html#<id>` opens one battle. Start a web server in the folder above, see the [main README](../README.md).

- `viewer.js`, `figures.js` (people and horses), `models.js` (guns, chariots, ships, tanks, planes), `outfits.json`, `map.js` (where it happened), `machines.js` (tanks, aircraft and guns by type), `march.js` (how units move), `strike.js` (how men shoot, fight and fall), `walls.js` (ways over and through walls), `crews.js` (gun crews), `cinema.js` (the cinematic camera), `plan.js` and `ground.js` (the 2D plan and its ground), `towns.js` (houses, forts, bridges), `weather.js` (sun, sky, rain, snow), `titles.js` (the titles on the time bar), `calm.js` and `calm.css` (panels that fade while a battle plays), `sound.js`, `phone.js` and `phone.css` (the layout and touch on phones): the viewer. Nothing in them is specific to a battle.
- `battles/index.json`: list of battles. `battles/<id>.json` and `battles/<id>-terrain.json`: one battle. `battles/cannae.json` is the reference example.
- `maps/`: relief images for the location map.
- `lang/`: Arabic and Turkish texts, one file per battle. `leaders.json`: Wikipedia pages of the leaders.
- `specs/`, `meta/`, `sky.txt`: what `tools/gen.py` builds battles from, and the positions of their map images.
- `tools/speeds.py` lists moves that are too fast for the soldiers' stride.
- `lib/`: three.js 0.147.0 (MIT).

## Panels
One card at the top left (title, both armies, the rest behind Info), the story inside the play bar, and one Menu, where Hide everything (H key) stands too. They step aside while a battle plays: see "Calm view". Folding is kept in localStorage under `panels` (`replayCard`, `replayStory`, `replayMap`, `replayOverview`), shared with the world map. Inside a frame the card shows a back button that posts `{type: 'back-to-map'}` to the parent.

## 2D and 3D
The 2D plan also shows the weather and light of `sky`, and arrows, stones, shots, smoke and bombs for units that are in a `fight`, by the weapon of their `look` (`Figures.shoots` in `figures.js`). It draws each unit as equal blocks, each a round number of men (guns, ships and other machines have their own number). `men` gives the number of blocks, `track` the front, bend and heading, and `alive` the pale blocks. No extra data is needed. The strength bars use the same blocks. In 3D, figures that would look smaller than 15 pixels are drawn larger, and fewer of them. The last choice is kept in localStorage under `replayMode` (`2d` or `3d`); keys 2 and 3 switch.

## Battle file
- `frame.bearing`: compass direction of `f` (forward). Positions are metres from `locator.at`, `r` right and `f` forward.
- `figure`: `{men, height}`. A unit can set `each` (men per figure), such as 1 for elephants.
- `sides.<id>`: `name`, `short`, `color`, `leaders: [[name, role, fate]]`. Side ids are your choice (letters only); `color` must be dark enough for white text.
- `numbers`: `{table: rows of cells, first row is the heading, note}`. `dress`: a sentence on where the clothing comes from.
- `sides.<id>.countWord` (optional): what the number counts, such as "ships". It also stands in the losses ("18 ships lost"). Sides that start below 3,000 are shown exactly, larger ones to the nearest hundred.
- `numbers.estimated` (optional): the sides for whose losses no source gives a number, such as `["a"]`. The count then reads "about 300 killed" and explains itself when pressed.
- `clock: "days"` (optional): for sieges and long battles squeezed into one replay. Shows "Time shortened" instead of a clock time.
- `when` on a phase (optional): a short text such as `"The next morning"`, shown instead of the clock time while that phase plays.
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
- Clothes: `tunic`, `hem`, `chest`, `sleeve`, `trousers`, `cloak`, `sash`, `belts` (crossed), `pack`, `roll`, `shoes`, `greatcoat` (a long winter coat of that colour, with `collar`), `skin`, `hair`, `long`, `beard`, `moustache`, `band`.
- `armour`: mail, plate, cuirass, scale, linen or none; `metal`, `steel` and `skirt` recolour it. Also `coif`, `greaves`.
- `helmet`: helmet (Roman), cone, crested, phrygian, kettle, great, morion, spiked, turban, tall, hood, cap, wolf, straw, shako, bearskin, busby, tricorne, bicorne, crestedDragoon, kepi, slouch, flatcap (1914 cloth cap), pith (sun helmet), ushanka (`cap`, `fur`), bascinet (visored, 1350 to 1450), spike, steel, brodie, coal, or bare. `cap` colours cloth hats, `metal` metal ones, `plume` the plume.
- `weapon`: spear, lance, pike, pilum, javelin, sword, sabre, short, axe, halberd, bow, crossbow, sling, musket, rifle, smg. `bayonet: false` leaves it off.
- `shield`: round, big, oval, tall, kite, heater or none, with `shieldColor` and `shieldRim`.
- `fight` (thrust, slash, throw, sling, shoot) is worked out from the weapon if left out. Muskets and rifles give off smoke when the unit fights.

## Machines
- Ships by period: `liburnian` (small, two rows of oars), `heavy-galley` (high, with towers), `galleon` (Spanish), `galleon-english`, `carrack`, `round-ship`, `river-boat`, `river-boat-viet`, `japan-boat` (red flag), `japan-boat-white`, `fire-boat`, `river-ironclad`, `assault-boat`, `landing-craft`. Boats that carry men: `amtrac`, `landing-boat`, `ship-boat-red`, `ship-boat-khaki`, `ship-boat-turk`.
- Greek and Persian triremes, 480 BC: `trireme-athens`, `trireme-greek`, `trireme-aegina` (low and small, armoured men on deck), `trireme-phoenicia`, `trireme-cilicia`, `trireme-ionia` (higher stern and deck, archers and Persian marines). Each also has a `-2` form with another hull colour; mix them, such as `[["trireme-athens", 0.6], ["trireme-athens-2", 0.4]]`. Deck crews follow Herodotus 7.89 to 7.96 and Plutarch, Themistocles 14; hull colours, stripes and the shields along the rail are judgement.
- Every ship flies a plain flag in its side's colour (from `sides.<id>.color`), so the fleets can be told apart. The viewer adds it; it is not a historical flag. Ships steer: the bow comes round first, then the ship gathers way, and it leaves a wake. Only rowed ships back water, and only slowly. In `track`, give a ship unit time to turn, and let `heading` stay put when a fleet backs water.
- `"craft": "amtrac"` on a unit: while it is on the sea, up to 16 of these boats are drawn instead of its men. Any ship model works. Tanks use `landing-craft` without being told. Foot soldiers and riders without `craft` wade, so give every unit that crosses deep water a `craft`.
- `traction-trebuchet` (pulled by men, before about 1200 in Europe and with the Mongols), `trebuchet` (with a weight). `legionaryOverhead`: shield held over the head; any outfit can have `overhead: true`.
- `"extra": true` on a unit leaves its men out of the total and the losses of its side. `"strengthNote"` on a side is a short text under its total.

`"flag": "#1f1f1f"` (or a list of colours) on a unit: some of its men carry flags in 3D. War rockets on a stand: `rocket-stand-1813`, `rocket-stand-1879` (kind `gun`).
Sail ships of the line: `sail`, `sail-nelson` (yellow and black), `sail-french`, `sail-spanish`. Galleys: `galley` (one lateen sail set), `galley-rowed` (the sail rolled up, for a fight under oars), `galley-league` and `galley-ottoman` (the same with banners). Ancient ships: `trireme`, `trireme-battle`. Outfits may also have `patches` (list of colours), `armband`, `spots` (animal skin on the cloak) and the weapon `panzerfaust`.

Named types (machines.js) come first; the plain names below them are for units without a known type.
- tank: t-34, t-34-85, t-34-white, kv-1, panzer-iii, panzer-iv (both also -sand), panzer-iv-late, tiger, tiger-grey, sherman, sherman-sand, sherman-late, super-sherman, chaffee, chaffee-nationalist, pershing, patton, patton-sand, crusader-tank, m13-40, chi-ha, t-54, t-55, t-62, centurion, mark-i
- plane: stuka, bf-109, he-111, ju-88, ju-52, spitfire, hurricane, hurricane-sand, kittyhawk, p-40, boston, lancaster, flying-fortress, thunderbolt, mustang, mustang-china, dauntless, devastator, hellcat, corsair, zero, val, kate, il-2, yak-1, i-16, i-15, bearcat, invader, dakota, skyraider, phantom, phantom-israel, skyhawk, mirage, mig-17, mig-21, su-7, huey
- gun: field-cannon (1700 to 1815), napoleon, parrott, rifled-gun, gatling, maxim-1898, siege-mortar, gun-1900, gun-75, gun-77, howitzer-heavy, howitzer-11-inch, maxim, vickers, mortar, zis-3, pak-40, flak-88, aa-gun-3-inch (American, 1941), 25-pounder, howitzer-105, gun-122, katyusha. `field-cannon@#9c3b2e@tricorne` gives the men a coat colour and, if wanted, a `helmet` from the list above.
- ship: panokseon, turtle-ship, atakebune, sekibune, galleass
- `sortie: {radius, bombs, r, f}` on an aircraft unit: it circles in waves during its `fight` times and drops bombs. Without `r` and `f` the circle lies round the unit's own place.

Plain names:
Use these names in `look`. `men` counts guns, ships, tanks or aircraft; the viewer draws at most a few dozen and `each` overrides that. `size` scales a unit.
- gun: field-gun, siege-gun, bombard, machine-gun, cannon, howitzer, catapult, trebuchet, siege-tower
- chariot: chariot, scythed-chariot
- ship: canoe, galley, galley-rowed, brigantine, trireme (under sail), trireme-battle (mast down, three rows of oars), round-ship, carrack, junk, sail, frigate, steam, ironclad, battleship, carrier. Lost ships sink. `kind: ship` needs `land.water`.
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
- Single fighters: a unit with `"men": 1` and `"duel": "<id of the opponent>"` is drawn three times as large, always with its name, and as a ring in 2D. Give it `from` and `until`, `"fight": [[from, until, "all"]]`, and put the pair about 2.8 times `figure.height` apart (28 m at 10). While such units are out, the 2D view looks at them. 
- Religious figures: `"faceless": true` on a unit, one man or many, draws plain white cloth in place of the face. Nobody is shown as a light any more; the old `marker` now also means faceless.

- `kind: "stakes"` with `line`: sharpened stakes that point to the left of the line's direction (drawn from left to right as the defenders see it). `style: "beach"` makes steel and log obstacles, `style: "abatis"` felled trees. `rows`, `from` and `until` are optional. A place without `name` gets no label.
- `ruin: [["09:06", 0], ["12:00", 0.35]]` on a town or city: how much of it is destroyed at that time, with fire and smoke while the share grows.
- `kind: "platforms"` with `line` and `count`: high wooden platforms for archers. A trench with `"wet": true` has water in it.
- `"wrecked": "13:00"` on a camp: from then on its tents lie torn on the ground and its fires are out. `land.cleared: [{r, f, radius, from}]`: the trees in that circle are cut down at that time (3D only).
- With a `line`: `kind: "causeway"` (raised road, `width`), `"hurdles"` (screens of woven branches), `"heaps"` (bricks or stones, `color`). `land.flood: [{from, line: [[r, f], ...]}]`: water covers that outline from a clock time on.
- `"tied": ["09:30", "11:45"]` on a ship unit: ropes and planks join each ship to its neighbours between those times.
- `kind: "camels"` with `count`, `width`, `depth`: camels lying down.
- `land.crops: [[[r, f], ...]]`: fields of tall crops. They are trampled where units walk. `land.swell` (0 to 1.3): long waves, ships rise and fall.
- A wall with `style: "wagons"` is a line or ring of wagons tied together (`cover: false` for open carts), `style: "plain"` a low wall without towers.
- Town styles `brick` (about 1860 to 1925) and `inca`, landmarks `inca` and `keep` (Japanese castle).
- A wall with `style: "palisade"` is a fence of pointed logs. For earthworks open at the back use a `trench` whose `line` leaves the back out.

## Effects
`effects` in the battle file: single events that a source names, drawn in 2D and 3D. Each has `kind`, `r`, `f`, `from`, `until` (clock times), and where it fits `width`, `depth`, `face` (degrees, like units), `count` and a `note`. `firepots` (`count` a second, `to: [r, f]`): pots or bombs thrown from a wall. Use them only with a source. A `fire` with `unit` (id) and `count` burns on that many ships or machines of the unit and moves with them; `r` and `f` then give its place in 2D.
- `gas` (yellow-green cloud), `fire` (burning grass with smoke), `steam` (hot springs), `flame` (`count` flamethrowers that point to `face`), `mine` (one explosion at `from`, `width` of the crater), `searchlights` (`count` beams with `reach`, seen only at night), `rockets` (`count` a second, `to: [r, f]`).

## Ground in 2D
It is the 3D ground seen from above (see "The ground in 2D"). `land.woods: [[[r, f], ...]]` are wood outlines. `land.marsh: [[[r, f], ...]]` (outlines) and `land.roads: [[[r, f], ...]]` (lines) are drawn in both views when the sources give them. `land.fields` from 0 to 1 says how much farmland there is; use 0 in deserts.

## Story camera
Each phase has a `camera`. The viewer moves it so that the nearest unit is in sight. While a unit near it fights, the nearest enemy comes into the picture too, beside or below the card: the camera slides first and then moves back, at most to 2.6 times `dist` or 3 km.

## Cinematic camera (cinema.js)
A switch in the Menu (key C) lets the camera film the battle by itself: it shows the whole field, flies down to the most important thing that happens, and pulls back again. It is off at first, the choice is kept in localStorage `replayCamera`, and a drag, zoom or turn stops it at once. The button that then appears in the play bar starts it again.
- The shots come from the battle file, nothing has to be marked: walls that break and gates (when somebody is near), bridges and ice, duels, units that begin to fight, lose men, charge or flee. Units seen before count less. `plan` makes the list, `choose` weighs what happens.
- A close shot lasts about 8 seconds and is followed by the whole field for about 5. Only a wall, bridge or lake that breaks right afterwards may follow a close shot directly. At a higher playing speed the shots stay as long for the viewer.
- The camera stays on the side from which the phase's `camera` looks, as far as possible, and rises until no hill, house or wall stands in the way.
- With "reduce motion" switched on in the system it cuts instead of flying. In 2D nothing changes, and switching it on in 2D goes to 3D.

## Movement
`march.js`, `strike.js` (losses, arrows) moves the companies of a unit (3D) and its blocks (2D) one by one: they set off, turn and arrive at slightly different times, close up, and keep clear of other units. `order: "tidy"` or `"loose"` on a unit changes how much they stray. The track stays the unit's true place.
- `walls.js`: walls, breaches, gates, ladders and ramps, who may pass where and when
- `cinema.js`: the cinematic camera
- `crews.js`: gun crews that leave their guns, bridges and who is on them when they break

## Sound
`sound.js` (optional) defines `window.makeSound(battle, {starts, total, bar, speed})` and returns `{limit(now, next), tick(state)}`. The viewer works without it.

## Streams, pits and later looks
- `land.lakes`: `[{ "name", "ice": true, "line": [[r, f], …] }]`, lakes at any height. The line is the shore, smoothed and closed. With `ice` it is frozen, with blown snow and cracks, and men may walk on it; without, plain water in `land.waterColor`. The sheet lies 1 m above the middle height of the ground inside, so level that ground in the terrain file, a little beyond the shore, and leave out `land.water` unless there is also a sea. No trees, bushes or tufts grow on it. Drawn in 2D and 3D.
- `land.streams`: `[{ "name", "width": 36, "line": [[r, f], …] }]`, small streams besides the one river. Troops walk through them. Drawn in 2D and 3D.
- Place kind `pits`: `line` of two points, `width` across it and `count`: rows of small pits, some still hidden under branches.
- Weapon `handgun`: a short metal tube on a pole, for guns before about 1500 (`barrel` sets the colour of the metal). Helmets `quilted` (`cap` cloth, `plume` band) and `burgonet` (open helmet of the 16th century).
- Looks `elephant-armoured` (plates and two shooters), `siege-tower-hides` (leather on all sides) and `junk-guns` (a junk that also fires).
- Helmets `mitre` (grenadiers from 1700: `cap` cloth, `metal` plate, `plume` rim), `bonnet` (flat Scottish bonnet), `furcap` (`cap`, `fur`), `lobster` (riders of the 1640s).
- Clothes: `robe: true` (long coat, or a colour), `strips` (cloth strips on the back), `sash` (scarf from shoulder to hip), `blanket` (rolled over the shoulder), `fork: true` (forked rest for a long musket).
- Place kind `ladders`: `line`, `height`, `lean` (1 or -1: to which side they lean). `heaps` with `style: "sticks"`: bundles of sticks. Both can have `from` and `until`.
- Looks `fire-camels` (kind `cattle`, with a `fire` effect that names the unit) and `gun-platform` (a heavy gun on a platform with oxen and an elephant).
- Place kind `bushes`: low bushes in a strip along `line` (`width`, `count`), with `burrows` rabbit holes between them.
- Weapon `ak47` (curved magazine). Helmets `fieldcap` (flat cap without a peak; `plume` is its band); `slouch` takes a `plume` too.
- Machines: `renault-ft`, `tankette-94`, `lorry-1920` (kind tank), `volley-gun` (kind gun, 25 barrels), `bf-110`, `do-17` (planes).
- Effects: `smoke` (a white smoke screen), `jets` (`count` streams of water from `r`, `f` to `to`, `width`). `searchlights` with `unit`: the beams come from that unit's ships and move with them. Changes of light fade in over about 5% of the battle, so put a night a little before the beams.
- `stakes` with `style: "wire"`: a belt of barbed wire. Place kind `bank`: a steep step in the ground along `line` (`height`, `width`, `color`), falling to the right of the line's direction.

## Phones

`viewer.js` calls a screen a phone when it is touched with a finger and its short side is under 600 px, and gives the `html` element the class `phone`. On a phone there are no shadows and no grass tufts, fewer and simpler trees, very fine ground is halved, and at most about 3,500 men are drawn, a little larger. The sharpness falls in steps (2, 1.5, 1.25, 1) when pictures come too slowly. Only the most important names are shown: who fights now and large units first. In an upright picture the story camera turns so that one side stands behind the other.

Touch, on every touch screen: one finger moves the ground; two fingers zoom and turn round the spot between them; two fingers up or down together tilt; a double tap zooms in.

`cover()` tells what `#dock` hides: a strip along the bottom, or, when it is narrower than 70% of `#stage`, a column at one side. The layout itself is in `phone.css` and `phone.js`.

## Calm view (calm.js, calm.css)

Little stands on the screen and more comes on a press. Do not add lines, buttons or panels that are always there: details belong behind Info, switches in the Menu.

- Always there: the battle's name with both armies' numbers and the Info button, one button for 2D or 3D, + and − (not on phones), Menu, and the play bar with the title, the first line of the story and the section titles.
- Info (`#foldbar`) opens the card: place and Map, both sides with leaders and losses, Numbers and leaders, How sure is this?, Sources. It starts folded in every battle.
- The story (`#captext`) is one line (three on a phone held sideways) and opens on a press. An opened story stays open in the next battles too.
- Menu: battle sounds, narration, Follow the story or Cinematic camera, views, unit names, the legend in 2D (`#key`, `#unitkey`), Overview map, Hide panels while playing, speed (phones only, on the Mac it is in the play bar), language, Hide everything (key H).
- While the battle plays, `body` gets the class `quiet` after 4 seconds without a mouse move, key or press. The panels then only fade and the play bar is cut to its lowest line with `clip-path`, so the layout, `cover()` and the story camera do not change. The slim bar shows Play, the title of the moment (`#now`), the slider, Narration and, on the Mac, the speed.
- Moving the mouse, a tap on the field, a key, a press or a pause ends `quiet`. On a phone a second tap hides the panels at once. Turning the wheel, dragging and two fingers do not count. What somebody opened (Info, story, a unit's card) stays open; the Menu, a page or the map keeps everything open.
- When a new part begins in `quiet`, its first sentence stands above the bar (`#lead`) for as long as it takes to read, unless narration is on.
- A tap or click on the empty field closes the card of a unit.
- Kept in localStorage `panels`: `calm` (false when the hiding is switched off) and `short` (the story was folded once for everybody).

## Progress bar

`#marks` has one button per phase with its title; `viewer.js` fills it and sets `done` and `aria-current`. `titles.js` gives each section the width its title needs: one line where all fit, else two lines (14 down to 12 px letters), on a phone one line that scrolls with the story. In the Hide view only the coloured lines stay. A phase title should stay short: two lines in a window of 760 px are enough for ten phases of about 25 letters.

## Walls and how to cross them
walls.js keeps every man in 3D and every block in 2D from walking through a wall. It looks at places of kind `wall`, `fort` and `palisade` that have a `line` and are more than 5 m high, at `style: "wagons"`, and at anything lower that has `crossings`. Trenches, stakes and banks do not stop anybody.
- A man whose way crosses a standing wall goes to the nearest opening that is open at that time, waits for his turn, squeezes through or climbs, and spreads out again behind it. If nothing is open he stops at the wall. Men who stand on the wall from the start stay on it. A short wall can be passed round its free ends (within about 400 m, not through water or another wall).
- An open breach (`breaches`, open from `open`) is an opening by itself.
- Other openings: `"crossings": [{ "kind": "gate", "r": 0, "f": 0, "width": 40, "from": "08:00", "until": "10:00", "side": 1 }]`. `from` is the time when the first man may pass, without times the opening is always there. `gate`: two leaves that swing open and shut. `ladders`: they lean on the wall, men climb over. `tower`: a siege tower (drawn only when no unit is one). `ramp`: earth up to the top of the wall. `over`: a low fence or carts, climbed along the whole width. `side` 1 or -1, seen along the line, is the side the attackers come from; without it the viewer takes the side of the first unit that crosses.
- A track may still lead straight through the wall, the men go round by themselves, but they need time: give the opening at least 40 m and the unit 10 seconds of replay or more.

## Guns that are taken, bridges that break
crews.js works these out for every battle, nothing has to be marked.
- A gun with a crew (kind `gun`) is taken when an enemy unit on foot, on horse or in tanks comes within 25 m of it, with no standing wall between. When part of a battery is lost and none of its own foot is near, the next guns give up sooner. From then on the gun is silent and stays where it is without men; about four in ten of its men fall, the others run to the nearest own unit away from the enemy, or kneel down and give up if there is none. When the enemy has gone and own troops stand there, they come back (Waterloo). A gun hit by fire loses its crew too. In 2D the blocks of a battery fade as its guns are lost. The men of the crews are not counted anywhere.
- Where a source says something else, on the gun unit: `"taken": "15:20"` (when), `"crew": "run"`, `"fall"`, `"surrender"` or `"stay"` (they never leave).
- Bridges (place of kind `bridge`): units on foot and on horse whose way crosses the river within about 100 m of a bridge go over it in a narrow column. The bridge is drawn at the point of the river nearest to its `r`, `f`. Elsewhere men wade.
- At `until` the bridge breaks: the deck falls in pieces and whoever is on it falls with it. They are taken from the losses which the same unit has after that time, so the totals stay. To show a disaster give a unit a narrow, deep formation on the bridge at `until`, and a loss after it.
- `"free": 1` on a bridge: it stands exactly at its `r`, `f` instead of at the nearest point of the river. `turn` is then the direction in which it runs, like the heading of a unit, and `length` its length (the drawbridge of Orléans).
- `"breaks": "15:19"` on a lake with ice (`land.lakes`): holes open in the ice where units stand on it, and the men there go under, taken from their unit's later losses as on a bridge.
- `"yields": "13:39"` on a unit: from then on it no longer fights or shoots, men on foot kneel, and its blocks in 2D turn pale.

## Losses, deaths and missiles (strike.js)
- The keyframes say how many of a unit are left. `strike.js` decides when between two keyframes men fall, who falls, and by what: a blow (an enemy in reach), an arrow, javelin, sling stone, bullet or shell (an enemy in his `fight` time and in range), gas or fire (`effects`). A man hit by an arrow falls when the arrow lands. Losses with no enemy near move to the unit's nearest fight, except when more than a fifth of the unit is lost at once: these men sink to their knees, as men who gave up. So the number shown at a keyframe can differ a little from the file; the number at the end does not.
- Two units that fight hand to hand at the same time (`fight` on both) close a gap of up to 400 m by themselves, unless water or a wall lies between. Put them in contact in the file where you can.
- `"shoots": "arrow"` (or `javelin`, `sling`) on a unit: men shoot from it during `fight`. For ships and elephants. Chariots with an archer shoot without it, scythed chariots do not.
- Looks with a pilum throw it once, when the unit's first fight begins.
- Weapons `bow` (short, curved), `longbow` and `yumi` (Japanese, held a third of the way up) have jointed arms, a quiver and a string that is drawn. `bow: { half, bend, tip, wood, grip, off }` in an outfit changes the bow, `quiver` and `fletch` its colours.
- New looks: riders `mamluk-bow`, `qizilbash-bow`, `mughal-bow`, `afghan-bow`, `byzantine-bow`, `samurai-bow-rider`, `persian-javelin-rider`; on foot `byzantine-foot-bow`, `samurai-bow`, `zhou-bow`, `shang-bow`, `ming-bow`, `german-javelin`, `zulu-javelin`, `zulu-veteran-javelin`, `ligurian-javelin`, `spaniard-javelin`, `gaul-javelin`, `libyan-javelin`.
- In 2D archers carry a small bow on their blocks and javelin men a small javelin.
- `window.oddLosses` lists the losses for which no enemy is near.
- Guns, muskets, rifles, machine guns, tanks and warships fire during `fight`, in 3D too (strike.js, `fire`): flash and smoke at the muzzle, in time with the recoil, shells that fly and burst, bright lines for bullets, bursts for machine guns. Rate, smoke and bursts follow from the year in the title. A gun without `fight` never fires. A look fires when its model has a `puff` value or Figures.guns / bombs / arrows names it; fighters have machine guns, bombers also gunners.
- The number in the bar is counted from the fallen on the field, so the two always agree. Between two keyframes it can differ from an even line through the file, because losses fall in the time of the fighting.


## The ground in 2D
- Since 24 December 2026 the plan shows the 3D ground itself from straight above (`photo` in viewer.js): same colours, water, trees, roads, houses, light and weather. ground.js adds stronger shade on slopes, contour lines, the shore line and standing corn. The picture is taken again when the view moves and once a second while playing. Whatever buildLand and buildPlaces add to the scene appears in 2D by itself; things added later do not.
