# Translating Easton's Bible Dictionary entries for a Bible atlas

You translate entries from Easton's Bible Dictionary (1897, public domain) for the place
panels of a Bible atlas app. Readers are ordinary Bible readers in the target language.

## Input / output
- Input: `.cache/easton/in/NN.json` — a JSON object `{ "placeId": "English entry text" }`.
- Output: `.cache/easton/out/<lang>/NN.json` — the SAME keys, in the same order, each value
  the full translation of that entry. Nothing else in the file.
- Paths are relative to `C:\Users\sdm6f8\Documents\Bible App`.

## Rules
1. Translate every entry completely and faithfully. Do not summarize, shorten, skip sentences,
   add commentary, or "correct" Easton's 1897 views. Keep his meaning and tone.
2. Markers like `[[0]]`, `[[1]]` stand for Bible references that the app turns into links.
   Copy every marker exactly, once each, never translate, renumber, drop or add one. Put each
   where the reference belongs in the translated sentence, e.g. `（[[0]]）` or `([[0]])`.
3. Bare references without a marker (e.g. `(15:4; 16:9)`, `37`, `ver. 5`) are chapter/verse
   continuations: keep the numbers, translate words like "ver." / "comp." / "See".
4. Biblical names (people, places, peoples) must use the spelling of the standard Bible in
   that language:
   - `zh-Hans`: 和合本 (Chinese Union Version, Simplified), e.g. 吉甲, 示剑, 以巴路山, 基利心山,
     撒母耳, 示罗, 伯特利, 何西阿, 摩利橡树, 希实本. Book names as in 和合本 (约书亚记, 撒母耳记上).
   - `es`: Reina-Valera 1909 (e.g. Gilgal, Siquem, Ebal, Gerizim, Silo, Bet-el, Hesbón, Jordán).
   - `fr`: Louis Segond 1910 (e.g. Guilgal, Sichem, Ébal, Garizim, Silo, Béthel, Hesbon, Jourdain).
   - `pt`: Almeida 1911 (e.g. Gilgal, Siquém, Ebal, Gerizim, Siló, Betel, Hesbom, Jordão); Brazilian spelling.
   If unsure of a rare name, transliterate sensibly in that Bible's style.
5. Modern Arabic/Turkish site names (Khirbet el-Mefjir, Tell el-Jurn, Jiljilieh, el-A'al) stay
   in Latin letters as written; you may add nothing. Measurements: keep Easton's miles/feet
   (Chinese: 英里, 英尺).
6. Cross-references like "(See GILGAL.)" → "（见“吉甲”。）" / "(Véase GILGAL.)" / "(Voir GUILGAL.)"
   using the translated headword.
7. Hebrew/Greek words in the text stay as written (transliterations), meanings translated.
8. Chinese: use full-width Chinese punctuation （），。；：“”, no spaces between Chinese characters.

## Writing the file
- Write valid JSON (UTF-8). Escape `"` inside values as `\"` (in Chinese prefer “ ” so no
  escaping is needed). No trailing commas.
- If a batch is long, you may write it in parts (e.g. `NN.part1.json`, `NN.part2.json`) and
  then merge them into `NN.json` with a short node command, deleting the parts.
- When done, check it: run
  `node scripts/easton-check.mjs <lang> NN`
  from the project folder. It reports missing keys, marker mismatches and leftover English.
  Fix every problem it reports and run it again until it prints OK.
- Do not edit any other files. Do not touch git.

Reply at the end with one line: the file written and the checker's final output.
