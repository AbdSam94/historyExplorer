# Languages
The app is written in English. `lang.js` swaps each text for its translation as it appears on the page, so the other files stay English.

- `ar/*.json` and `tr/*.json`: `{ "English text": "translation" }`. Edit them directly. A text that is missing, or whose English was changed, shows in English.
- Files: `ui` (menus and sentence patterns), `battles`, `wars`, `engagements` (smaller battles), `events`, `campaigns`, `borders` (country names).
- Patterns: `{n}` number, `{d}` date, `{c}` century, `{t}` any text (translated too), `{q}` text left as it is. Numbers in Arabic can have forms: `{ "two": ..., "few": ..., "many": ..., "other": ... }`.
- Dates, centuries, and lists such as "Paris, France" are translated by the code. Arabic uses Western digits and "ق.م". Turkish puts "MÖ" before the year.
- Book and video titles stay in their own language (`.refs li`), and so does anything marked `translate="no"`.
- What is still missing: `node tools/lang_todo.mjs . lang ar` (or `tr`), run in the main folder. Names that are the same in Turkish are listed too.
- Text drawn on a canvas needs `lang.tr(text)` in the code. After a change of language the window gets a `language` event.
- The same `lang.js` serves the replays from `replay/lang/`, with one file per battle.

The translations were written by Claude and have not been checked by a native speaker.
