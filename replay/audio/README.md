# Narration and battle sounds

Battle sounds are on by default and start with Play. Narration is off until its button is pressed. The code is `../sound.js`; nothing in it is specific to a battle.

- `../battles/<id>-voice.json`: the script, one line per phase, in phase order. If the number of lines differs from the number of phases, or the file is missing, the Narration button stays hidden.
- `<id>/1.mp3` and so on: the recorded lines. Aim for a line about as long as the phase's `play` seconds (about 2.4 words a second). The replay waits for a longer one.
- `battle/`: loops. Only the ones a battle needs are loaded. They are mixed live from what the units do. Machines are recognised by `kind` and by the model names in `look`; a new model name for a gun, ship or machine gun must be added to the patterns in `sound.js`.
- Above 2x speed the narrator is silent.

## Recording

1. `pip install kokoro-onnx soundfile numpy` and install ffmpeg.
2. Download `kokoro-v1.0.onnx` and `voices-v1.0.bin` from the releases of [kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx). Save them as `kok/m.onnx` and `kok/v.bin` in the folder you work in.
3. `python3 tools/audio/narrate.py battles/<id>-voice.json <output folder> bm_george 0.97`
4. `ffmpeg -i N.wav -af loudnorm=I=-16:TP=-1.5,aresample=24000 -ac 1 -b:a 64k N.mp3` for each line.

`battle-loops.py`, `gun-loops.py` and `machine-loops.py` in `tools/audio/` rebuild the loops into the folder you name. The first and the last also need the sfxbrew npm package unpacked in `npm/x/brew/package/`, and the first needs the voice model.

Credits are in [CREDITS.md](../../CREDITS.md).
