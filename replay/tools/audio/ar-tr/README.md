# Arabic and Turkish narration

The voice is [Supertonic 3](https://huggingface.co/Supertone/supertonic-3), preset M5, a computer voice. The spoken text is the translated caption, with numbers written as words and the year spoken first (`norm.py`).

`pip install supertonic faster-whisper librosa soundfile numpy` and install ffmpeg. Put the model files (`config.json`, `onnx/`, `voice_styles/M5.json`) in `m/` beside these scripts, and run everything in this folder.

When captions change:

1. `changed.py` lists them, and `refresh.py` takes over those that are translated.
2. `prep.py` writes `spoken.json`. `rec.py 0 1 6000` records every line that has no recording yet, one WAV file per text.
3. `pack.py <ids>` writes `audio/ar/<id>.webm` and `audio/tr/<id>.webm` (Opus, 20 kbit/s) and the `ar` and `tr` blocks in `battles/<id>-voice.json`. It needs all lines of a battle; `rec.py` makes missing ones again.
4. `verify.py` compares all files. `check.py tr 0 6 600` lets a speech recogniser listen; `M=small` is fast.

The model is under the [BigScience Open RAIL-M licence](https://huggingface.co/Supertone/supertonic-3/blob/main/LICENSE), with rules on how it may be used. See [CREDITS.md](../../../../CREDITS.md).
