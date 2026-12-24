# Credits and licences

The project as a whole is under the GNU General Public License, version 3 ([LICENSE](LICENSE)). These parts come from others.

## Border maps: GPL-3.0

`borders/` is made from [Historical Basemaps](https://github.com/aourednik/historical-basemaps) by André Ourednik, GPL-3.0. Changes made here in December 2026: the shapes were simplified, small gaps closed, many names and owners corrected, and some years left out. `tools/borders.mjs` and `tools/borders_fix.json` hold every change.

## Software

- [three.js](https://threejs.org) 0.147.0 and its OrbitControls, in `replay/lib/`, unmodified: MIT licence, copyright 2010-2022 three.js authors. The licence is in `replay/lib/three-LICENSE.txt`.

## Elevation

The relief images in `map/` and `replay/maps/` and the ground in `replay/battles/*-terrain.json` were made from [Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles) (Mapzen, Tilezen Joerd), changed by shading, smoothing and scaling. The tiles combine many sources, which ask for these credits:

- ArcticDEM terrain data DEM(s) were created from DigitalGlobe, Inc., imagery and funded under National Science Foundation awards 1043681, 1559691, and 1542736
- Australia terrain data © Commonwealth of Australia (Geoscience Australia) 2017 (CC BY 4.0)
- Austria terrain data © offene Daten Österreichs – Digitales Geländemodell (DGM) Österreich (CC BY 3.0 AT)
- Canada terrain data contains information licensed under the Open Government Licence – Canada
- Europe terrain data produced using Copernicus data and information funded by the European Union - EU-DEM layers
- Global ETOPO1 terrain data U.S. National Oceanic and Atmospheric Administration
- Mexico terrain data source: INEGI, Continental relief, 2016
- New Zealand terrain data Copyright 2011 Crown copyright (c) Land Information New Zealand and the New Zealand Government (All rights reserved) (CC BY 3.0 NZ)
- Norway terrain data © Kartverket (CC BY 4.0)
- United Kingdom terrain data © Environment Agency copyright and/or database right 2015. All rights reserved (Open Government Licence 3.0)
- United States 3DEP (formerly NED) and global GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey

## Place names

A few modern place names and hilltops in the Trasimene and Zama replays were looked up in Overture Maps: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [Overture Maps Foundation](https://overturemaps.org) (ODbL). No map data is included beyond those names and points.

## Voice and sounds

- The narration in `replay/audio/<battle>.mp3` is a computer voice, `bm_george` from [Kokoro 82M](https://huggingface.co/hexgrad/Kokoro-82M) by hexgrad (Apache 2.0). The scripts are part of this project. The shouting crowd in the battle sounds is made from the same model's voices.
- The Arabic and Turkish narration in `replay/audio/ar/` and `replay/audio/tr/` is a computer voice too: preset M5 of [Supertonic 3](https://huggingface.co/Supertone/supertonic-3) by Supertone. The model itself is not included here. It is under the [BigScience Open RAIL-M licence](https://huggingface.co/Supertone/supertonic-3/blob/main/LICENSE), which claims no rights in the recordings but limits how the model and what it says may be used: for example not to harm, deceive or impersonate anyone, and not without saying that the voice is made by a machine. If you reuse these recordings, keep that label and read Attachment A of the licence.
- Swords, shields, footsteps and landings in `replay/audio/battle/` are built from Freesound recordings, all CC0, by [Fenodyrie](https://freesound.org/people/Fenodyrie/sounds/568790/), [PixelsphereStudios](https://freesound.org/people/PixelsphereStudios/sounds/182112/), [SoundsForHim](https://freesound.org/people/SoundsForHim/sounds/395562/), [SoundDesignForYou](https://freesound.org/people/SoundDesignForYou/sounds/646664/), [nhill2003](https://freesound.org/people/nhill2003/sounds/572459/) and [alegemaate](https://freesound.org/people/alegemaate/sounds/364690/), taken from the [sfxbrew](https://www.npmjs.com/package/sfxbrew) package.
- The other battle sounds are synthesised by the scripts in `replay/tools/audio/`.

## Typefaces

Alegreya Sans and Marcellus, both under the SIL Open Font License, are loaded from Google Fonts and not included here.

## Text and history

The descriptions, captions, unit positions, soldiers and drawings were made for this project with an AI assistant (Claude). Facts were taken from general knowledge and from the sources each battle, campaign and event links to, mostly Wikipedia (the edition of October 2025). Books, articles and videos are linked, not copied. The addresses of Wikipedia pages in three languages, in `tools/wiki_pages.json` and `replay/leaders.json`, come from Wikipedia's own links between languages.
