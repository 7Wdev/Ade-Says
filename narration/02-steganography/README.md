# Steganography narration

The numbered scripts correspond to the original AI Studio session with Gemini 3.8 Flash TTS, Riko, Friendly. Each language contains the introduction and history, pixels and binary arithmetic, then the experiment and challenge. The scripts expand inline notation, describe the code example and omit the implementation of the interactive diagrams.

## Recording and synchronization

- Run `node scripts/steganography-narration.mjs` from the project root to rebuild the six texts from the post. Review them before recording. Changing the words requires fresh alignment.
- `node scripts/assemble-steganography.mjs` uses FFmpeg to join the original exports in Downloads by their exact durations. It refuses ambiguous inputs and existing output files. The WAV masters are local. Only the MP3 copies under the post's audios directory are served.
- The timing files under the post's transcripts directory contain ordered triples of start milliseconds, end milliseconds and zero-based speech target index. Each chapter was aligned locally against its recording with Cohere Transcribe 2, then offset by the exact duration of preceding WAVs. Expanded terms share a single highlight. The table, code walkthrough and unmatched spellings use surrounding word boundaries.
- The reader resolves targets with `getNarrationTargets` after the virtual blocks render. Bookmark positions are independent. Regenerate the timing files when replacing recordings or changing the rendered text. Check the first and last sentences, formulas, hex values, and backward seeks in both languages.
