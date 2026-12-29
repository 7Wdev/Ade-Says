# Record an article

Each language gets one MP3 file and one timing file, which highlights the words while the audio plays. The site only serves these two. Everything else stays on your computer.

| File | What it is |
| --- | --- |
| `narration/<slug>/en-1.txt` | The text to record, one file per chapter |
| `narration/<slug>/en.json` | How formulas, code and symbols are spoken. Optional |
| `narration/<slug>/en-1.wav` | Your recording. Not in Git |
| `src/content/posts/<slug>/audios/en/full.mp3` | The published audio |
| `src/content/posts/<slug>/transcripts/en.json` | The published timing |

Arabic uses `ar` instead of `en`. The tools only handle articles with a single page.

You need `ffmpeg` and `ffprobe`, Chromium for Playwright (`npx playwright install chromium`), and for the timing a Windows computer with an NVIDIA card. The examples use PowerShell and the first article.

## 1. Prepare the text

```powershell
npm run narration:prepare -- 01-my-first-post
```

This writes drafts to `.cache/narration/<slug>/draft`, split into chapters of about 2,200 characters. `[REVIEW 1]` marks notation without a spoken form. Add it to the dictionary and run the command again:

```json
{
  "2^7 = 128": "two to the seventh power equals one hundred twenty eight",
  "#FFC359": "hash, double F, C three, five nine",
  "pixel.r & 1": "pixel dot R, bitwise AND one"
}
```

The Arabic dictionary has the same keys:

```json
{
  "2^7 = 128": "اتنين أُسّ سبعة بساوي ميّة وتمانية وعشرين",
  "#FFC359": "شُبّاك، إف إف، سي تلاتة، خمسة تسعة",
  "pixel.r & 1": "بِكسِل دوت آر، وعملية أند على مستوى البِتّات مع واحد"
}
```

Then read every line, even without marks:

- Write formulas without their dollar signs, and a backslash as `\\`.
- Say how a formula is grouped: "the sum of x and y, divided by z".
- Read hex values in pairs and keep leading zeros.
- Describe what code does instead of reading its characters.
- Keep the Palestinian wording. Add vowel marks only where a word could be misread, as in قرّرت or بِتّ.
- Chapter one starts with the title on its own line. Later chapters do not repeat it.
- End a chapter at a natural pause, never inside a sentence.

Copy the finished drafts to `narration/<slug>/`, numbered without gaps.

## 2. Record

1. Open [Google AI Studio](https://aistudio.google.com/generate-speech) in a normal browser and create a new dialog. The model is **Gemini 3.8 Flash TTS**.
2. Choose the voice **Riko** for Speaker 1 and the style **Friendly**. The play button next to a voice only plays a sample.
3. Paste one chapter, and nothing else, into the speech block.
4. Press **Run** and wait until **Download** is active. Listen to the end.
5. Download the file and check that it is really on your disk before you go on. Save it next to its text with the same name: `en-1.wav`. The tools expect the format AI Studio exports: WAV, mono, 24 kHz, 16 bit.

If a sentence is missing or the voice changes, record that chapter again.

## 3. Time the words

Build and serve the site:

```powershell
npm run build
```

```powershell
npm run preview -- --host 127.0.0.1 --port 4323
```

In a second terminal, install the speech model once. It needs a few GB in `.cache/align`.

```powershell
./scripts/narration/install-aligner.ps1
```

Let the model write down what it hears and compare that with your text. It may spell words differently, but nothing should be missing.

```powershell
npm run narration:assemble -- 01-my-first-post en asr
```

Then build the audio and its timing:

```powershell
npm run narration:assemble -- 01-my-first-post en stage
```

The result is in `.cache/narration/<slug>/en`. A cue is `[start, end, word]`: milliseconds, and the number of the word on the page, starting at zero. A formula or a code block counts as one word.

If the command stops at a target, look it up in `targets.json`. The key in your dictionary has to be exactly the text shown there. Fix the text or the dictionary, never the timing.

The preview has to run on port 4323. Set `NARRATION_PORT` to use another one.

## 4. Publish

```powershell
npm run narration:assemble -- 01-my-first-post en publish
```

This copies both files next to the article. Name them once in its front matter:

```yaml
audioEn: ./audios/en/full.mp3
audioAr: ./audios/ar/full.mp3
transcriptEn: ./transcripts/en.json
transcriptAr: ./transcripts/ar.json
```

Build again, restart the preview, and check that the timing fits the page:

```powershell
npm run narration:assemble -- 01-my-first-post en check
```

Then open the article and listen. Check the first and last words, jump forward and back between chapters, and look at a formula, a hex value and the Arabic version.
