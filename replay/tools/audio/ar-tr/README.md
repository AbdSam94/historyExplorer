# Arabic and Turkish narration

Arabic is spoken by [Chatterbox Multilingual](https://huggingface.co/ResembleAI/chatterbox) v3 by Resemble AI, Turkish by [VoxCPM2](https://huggingface.co/openbmb/VoxCPM2) by OpenBMB. Both are computer voices. The two sample voices, `ar-vox-0.wav` and `tr-vox-0.wav`, were designed from a description in words; no real person is copied. The spoken text is the translated caption, with numbers written as words and the year spoken first (`norm.py`).

Run everything in this folder. You need ffmpeg, both models with their Python packages, and `pip install faster-whisper librosa soundfile numpy`.

1. `changed.py` lists the captions that changed, `refresh.py` takes over those that are translated, and `prep.py` writes `spoken.json`.
2. Arabic needs all vowel marks. `marks/*.txt` holds the marked lines and `expand.py` makes `full.json` from them, with the same numbers as `lines.json`. Recordings are named after the md5 of the unmarked line.
3. Turkish: `vb.py jobs out 7000` with `REF=tr-vox-0.wav` and `REFTEXT` set to the text in `reftr`. Arabic: `cbw.py jobs at 900` for the speech tokens, then `snd.py 0 1 5000` for the sound, with `REF=ar-vox-0.wav`. Jobs are lines of `{"name","text"}`. On a processor without AMX set `F32=1`, and `AC=0` for `snd.py`; otherwise they are many times slower.
4. Split lines longer than about 150 letters (Turkish) or 170 (Arabic) at the end of a sentence, in two files whose names end in `a` and `b`, and join them with `joinfix.py`. Long lines sometimes lose their last words or repeat some.
5. `check2.py ar 0 2` lets a speech recogniser listen to all lines, and `again.py ar 0.08` listens to doubtful ones again.
6. `pack.py <ids>` writes `audio/ar/<id>.webm` and `audio/tr/<id>.webm` (Opus, 20 kbit/s) and the `ar` and `tr` blocks in `battles/<id>-voice.json`. It needs all lines of a battle. `verify.py` compares everything.

Credits are in [CREDITS.md](../../../../CREDITS.md).
