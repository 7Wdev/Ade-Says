# Record a bilingual article with Gemini and Riko

Use this runbook for a new article or a replacement take. The first post is a working single-chapter example. Steganography demonstrates the editorial treatment of math, code, demonstrations and long chapters. Its original six-part assembly scripts are specific to that post.

## What belongs where

| File | Purpose | Version control |
| --- | --- | --- |
| `src/content/posts/<slug>/index.md` | Authoritative visible text and relative media references | Track |
| `narration/<slug>/en-1.txt`, `ar-1.txt` | Exact scripts pasted into AI Studio, including punctuation and vowel marks | Track |
| `narration/<slug>/en.json`, `ar.json` | Optional expression-to-speech dictionaries | Track when used |
| `narration/<slug>/en-1.wav`, `ar-1.wav` | Original numbered takes for editing and realignment | Local only |
| `.cache/narration/<slug>/` | Drafts, rendered target lists, recognition results and staged media | Temporary |
| `.cache/align/` | Portable local speech recognition tools and weights | Temporary |
| `src/content/posts/<slug>/audios/<lang>/full.mp3` | One browser-ready track per language | Track |
| `src/content/posts/<slug>/transcripts/<lang>.json` | The matching highlight timeline | Track |

The website needs only the final MP3 and cue file. Generation runs separately from Astro. No visitor needs a Google account, model download or API key. Keep recordings local until publication is authorized. Use only article text approved for submission to Google. Stop if Studio asks for payment, a new key or account changes outside the task.

## 1. Decide what needs recording

1. Start in the repository root. Inspect the article, its current scripts and media, and any uncommitted edits. Preserve existing takes until the replacement has passed review.
2. Compare the article against the approved scripts in both languages. Reuse takes when their spoken content and delivery remain correct. A spelling or markup change that changes target boundaries may require new timing even when the audio can stay.
3. For a new post, create its folder and title fields following [content authoring](CONTENT-AUTHORING.md). Keep the English body above `===AR===` and Arabic below. This tool handles a single Markdown page. A multi-page post needs a timeline for each separately mounted page before enabling playback.
4. Install project dependencies with Node 24 and npm. Check `ffmpeg -version` and `ffprobe -version` on PATH. Install the project Chromium runtime with `npx playwright install chromium` if necessary. Use PowerShell from the checkout for the examples.

```powershell
$slug = '01-my-first-post'
npm run narration:prepare -- $slug
Get-ChildItem ".cache/narration/$slug/draft"
```

Replace the example slug in real use. The generator reads the same frontmatter and bilingual delimiter as the site. It writes disposable drafts only. It groups whole paragraphs around 2,200 characters and leaves long paragraphs intact. Use the chapter counts printed for this run. Ignore any higher-numbered drafts left from an older run. Check the first and last sentences of every chapter against the page.

## 2. Edit the spoken script

Open both draft texts and both review JSON files. A nonzero exit with `[REVIEW 1]` means expression number one needs a spoken form. The review list uses the same order, starting with its first entry. Put reviewed replacements in the corresponding language dictionary under `narration/<slug>/`, then prepare again. For example, an English dictionary could contain

```json
{
  "2^7 = 128": "two to the seventh power equals one hundred twenty eight",
  "#FFC359": "hash, double F, C three, five nine",
  "pixel.r & 1": "pixel dot R, bitwise AND one",
  "A": "the letter A",
  "F": "the letter F"
}
```

For Arabic, use the exact same displayed keys and write the intended pronunciation.

```json
{
  "2^7 = 128": "اتنين أُسّ سبعة بساوي ميّة وتمانية وعشرين",
  "#FFC359": "شُبّاك، إف إف، سي تلاتة، خمسة تسعة",
  "pixel.r & 1": "بِكسِل دوت آر، وعملية أند على مستوى البِتّات مع واحد",
  "A": "حَرف إيه",
  "F": "حَرف إف"
}
```

- Copy math keys without dollar delimiters. Escape a backslash as `\\` inside JSON. Read the grouping out loud. For a fraction with a sum above the bar, say “the sum of x and y, divided by z” or “مجموع إكس وواي، مقسوم على زِد”. Distinguish a negative exponent from subtraction. For a matrix or table, state row order and units. Verify the result against the rendered formula.
- Preserve leading zeros in hex and binary. Read hex by pairs and distinguish the letter O from zero. Spell a variable by name only when it is a variable. Leave the English article “a” alone.
- Read code by meaning. Distinguish bitwise AND from logical AND, assignment from equality, and object properties from decimal points. Summarize a complete code frame in one coherent passage. Omit the internal HTML of live demonstrations. Explain what readers can observe when the article does so.
- Keep the author's Palestinian phrasing. Add selective marks such as “قرّرت”, “أوثّق” and “بِتّ” to disambiguate. Keep mixed-language words inside the same speaker block. Use “وبالإنجليزي” only when the surrounding sentence introduces a translation. Check that proper names and technical terms sound consistent across boundaries.
- Review every line even if the automated scan passes. It covers common Markdown patterns, not arbitrary HTML or every numeric literal. Check for URLs, captions, misplaced punctuation, unexpanded symbols and omitted paragraphs. Never paste review markers into the speech field.
- Keep the spoken title alone on line one of chapter one. The title is outside the highlight region. Do not repeat it in later chapters. Use blank lines between paragraphs. Split long material at a natural pause, typically every two to four minutes. Keep one sentence entirely in one take.

Copy approved text to `narration/<slug>/<lang>-1.txt`, then `-2.txt` and so on without gaps. Use UTF-8. The draft command never edits those files. Avoid changing printed article content to address a pronunciation problem.

## 3. Generate and save a take

1. Open [Google AI Studio speech generation](https://aistudio.google.com/generate-speech) in a browser that supports file downloads. Choose **Create new dialog**. Check the model in Run settings is **Gemini 3.8 Flash TTS**. If the UI changes, inspect the displayed model and controls before proceeding.
2. Click **Speaker 1** in the speech block. Search for **Riko**, select the voice itself, verify it is marked current and close the panel. The preview triangle only auditions a sample.
3. Open **Style** on the main speech block and select **Friendly**. The tested description was “Warm and neutral delivery with micro-pauses”. The speaker search style filter does not set delivery. Check that the block shows **Speaker 1 – Riko** and **Friendly** together.
4. Paste the approved chapter into **Speech block text**. Keep one speaker and one block. Verify the opening, ending and paragraph count. Keep instructions, file names, Markdown and stage directions out of the text.
5. Choose **Run**. While generation is in progress, the duration can still grow and Download can remain disabled. Wait until Stop changes back to Run and Download is enabled. Listen through the ending. Check breathing, energy, rhythm, language switches and every critical number.
6. Click the downward arrow beside the bottom playback timer. Check the browser download list and verify a nonempty WAV exists on disk before replacing the block or closing the tab. An embedded browser may show a completed player without saving the file. In that case use a regular browser and verify the download there. Avoid assuming the session will be recoverable from history.
7. Copy that specific export into the approved script folder with the same stem. For example, `en-1.txt` pairs with `en-1.wav`. Verify the duration and language immediately. Never infer identity from download order or reuse an old file because its length seems close.
8. Repeat for each numbered take and language, keeping Riko and Friendly selected. If a take skips a line or changes voice, retake that chapter. Save the exact final input text. Reassemble the whole affected language because later offsets may have moved.

## 4. Align and review locally

Build a preview with the current article content and valid metadata. On a new post, add media references only after the files exist. Run these commands in a separate terminal from the recording workflow.

```powershell
npm run build
npm run preview -- --host 127.0.0.1 --port 4323
```

In a second terminal, set the slug again. The installer targets Windows x64 with a compatible NVIDIA CUDA driver. It downloads checksum-pinned audio.cpp binaries, CUDA libraries and Cohere Transcribe 2 Q8 weights into the ignored cache. Allow several GB of free space. A hash failure stops installation. Check the upstream release before changing a digest.

```powershell
$slug = '01-my-first-post'
$env:NARRATION_PORT = '4323'
& ./scripts/narration/install-aligner.ps1
npm run narration:assemble -- $slug en asr
npm run narration:assemble -- $slug ar asr
```

Read the independent recognition output while listening. Recognition may normalize punctuation, Arabic spelling or contractions. A difference is a cue to inspect the sound. Forced alignment assumes the words were spoken and cannot by itself prove pronunciation or completeness.

```powershell
npm run narration:assemble -- $slug en stage
npm run narration:assemble -- $slug ar stage
```

Each chapter must be mono 24 kHz signed 16-bit PCM WAV. The tool reads the actual reader in local Chromium, waits for deferred blocks and runs the same target selector used during playback. It aligns the approved text on the GPU, offsets chapter timestamps by raw sample counts, and encodes a single 160 kbps MP3. Inspect `.cache/narration/<slug>/<lang>/full.mp3`, `targets.json` and `timeline.json`.

A cue is `[startMs, endMs, targetIndex]`. The end is exclusive. Gaps clear the highlight. The target index is zero-based and separate from bookmark indices. A whole KaTeX expression, code frame or hex chip receives one highlight for its expanded phrase. The matcher ignores punctuation and vowel marks and requires the remaining letters and numbers to agree in sequence.

If alignment stops at a target, inspect its index in `targets.json` and the corresponding entry in `align/words_<lang>1.json`. Check the active preview, language, chapter order and title. Use the exact rendered target key for the spoken replacement. Some frames include additional UI text, so the rendered key may differ from the Markdown key. Repeated keys use one replacement. If the same key needs different readings, or several rendered words must share one spoken word, review the mapping manually before publishing. Never force the count or stretch the timeline to fit.

## 5. Replace the local assets and test

After reviewing both staged tracks, run only the commands for the languages being replaced. The publish mode rechecks alignment and overwrites the corresponding local media pair. It does not deploy, commit, send notifications or edit frontmatter.

```powershell
npm run narration:assemble -- $slug en publish
npm run narration:assemble -- $slug ar publish
```

Add the following to the existing frontmatter once. Omit keys for any unavailable language.

```yaml
audioEn: ./audios/en/full.mp3
audioAr: ./audios/ar/full.mp3
transcriptEn: ./transcripts/en.json
transcriptAr: ./transcripts/ar.json
```

Rebuild, refresh the preview and validate the rendered target counts. Check mode works without the model or source WAVs.

```powershell
npm run verify
npm run narration:assemble -- $slug en check
npm run narration:assemble -- $slug ar check
$env:PLAYWRIGHT_TEST_BASE_URL = 'http://127.0.0.1:4323'
npx playwright test tests/e2e/article-interactions.spec.ts
```

Open `/post/<slug>`. Confirm no MP3 request appears before opening narration. Use Article actions, open narration, then play. Check the title has no body highlight, the opening words match, and long pauses clear the active word. Seek backward and forward near each chapter boundary and the last sentence. Switch to Arabic with the player open. Check Arabic text, right-to-left controls and left-to-right progress. Verify equations, exponents and hex values have dark text on yellow in both themes. Test collapse, resume and keyboard seeking. Update timing-specific tests after an intentional retake.

Review the diff for unintended article edits and generated files. Retain approved scripts and local masters. Remove only temporary downloads made for this run and the corresponding ignored alignment and staging directories after checking their resolved paths. Leave unrelated downloads, caches and other articles alone. Report any unverified pronunciation, failed checks and remaining blockers to the author.
