# Steganography narration

Recorded in Google AI Studio with Gemini 3.8 Flash TTS, voice Riko, style Friendly. Each language has three chapters: introduction and history, pixels and binary numbers, experiment and challenge. The texts spell out all notation, describe the code example and leave out the interactive parts.

- `node scripts/narration/02-steganography/write-scripts.mjs` writes the six texts from the article. How notation is spoken is in `spoken-notation.mjs` next to it.
- `node scripts/narration/02-steganography/join-recordings.mjs` finds the original WAV files in Downloads by their length and joins them with FFmpeg. It never overwrites a file.

The WAV files stay on the recording computer. The site serves the MP3 files in the article's `audios` folder and the timing in `transcripts`. The table, the code and a few words with a different spelling share the timing of the words around them.

A new recording or a changed text needs new timing. See [Record an article](../../docs/NARRATION.md).
