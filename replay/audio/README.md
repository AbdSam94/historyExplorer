# Narration and battle sounds

Battle sounds are on by default and start with Play. Narration is off until its button is pressed. The code is `../sound.js`; nothing in it is specific to a battle.

- `../battles/<id>-voice.json`: `lines` (the script, one line per phase, in phase order) and `at` (start and length in seconds of each line in the recording). If the file is missing or the count differs from the phases, the Narration button stays hidden.
- `<id>.mp3`: the whole narration of a battle, with 0.8 s of silence between lines. Aim for lines no longer than the phase's `play` seconds (about 2.4 words a second). The replay waits for a longer one.
- `ar/<id>.webm`, `tr/<id>.webm`: the same in Arabic and Turkish. Their lines and times are the `ar` and `tr` blocks in the voice file. Without them the replay speaks English. All voices are computer voices, and the replay says so in its sources window.
- `scripts/<id>-voice.json`: the script before recording. The app does not need it.
- `battle/`: loops. Only the ones a battle needs are loaded. They are mixed live from what the units do. Machines are recognised by `kind` and by the model names in `look`; a new model name for a gun, ship or machine gun must be added to the patterns in `sound.js`.
- Above 2x speed the narrator is silent.

## Recording

1. `pip install kokoro-onnx soundfile numpy` and install ffmpeg.
2. Download `kokoro-v1.0.onnx` and `voices-v1.0.bin` from the releases of [kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx). Save them as `kok/m.onnx` and `kok/v.bin` in the folder you work in.
3. Write `audio/scripts/<id>-voice.json`. Then, in the `replay` folder: `python3 tools/audio/narrate.py audio/scripts/<id>-voice.json rec/<id> bm_george 0.97` gives one WAV file per line. The folder `rec/<id>` must exist.
4. `python3 tools/audio/join-narration.py . rec <id>` joins them and writes the voice file. To change one line later, record the whole battle again.

`battle-loops.py`, `gun-loops.py`, `machine-loops.py` and `weapon-loops.py` in `tools/audio/` rebuild the loops into the folder you name. The first and the last also need the sfxbrew npm package unpacked in `npm/x/brew/package/`, and the first needs the voice model.

Arabic and Turkish: see [tools/audio/ar-tr/](../tools/audio/ar-tr/README.md).

Credits are in [CREDITS.md](../../CREDITS.md).
