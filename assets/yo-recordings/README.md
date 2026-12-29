# YoPratiqo lesson recordings

Run `npm run prepare:yo-recordings` after checkout before isolated tests or an offline export.
The dev and build scripts run it automatically. No provider, key or network access is required.
A failed hash, missing clip or different text mapping stops the build.

The manifest tracks 1,078 new synthetic recordings and five speech files repackaged
with seek indexes. The 11 foundation retakes and two Bologna lines are tracked
as individual MP3 files in their existing directories. All other new files are
generated from the checked-in batches. Their output paths under public are ignored
by Git. Clients download only the MP3 they need.

## Source and verification

Each gzip batch contains one JSON object mapping public URLs to base64 MP3 bytes.
Batches group a single language in numeric order. To revise one entry, decode
its batch with Node's gunzipSync and JSON.parse, replace the clip and recompress
with gzipSync. Update the SHA-256 of both the compressed file and the new MP3,
its source WAV hash, duration, spoken form and voice in manifest.json. Keep
unchanged paths stable and update the corresponding language index for text edits.
The manifest includes the lesson text and any pronunciation override. Japanese
uses the authored reading. Korean numbers, times and letter names use spoken forms.

The speech was generated offline with stock voices from Supertonic 3, Piper
(pt_BR-faber-medium and es_MX-claude-high) and Kokoro 82M (Mandarin).
The five repackaged sources keep their source URLs and hashes. Foundation
retakes have separate transcript evidence in docs/product/yopratiqo-foundation-retakes.json.
Synthetic voices do not imply regional accent certification.

## Browser checks

Run `REPLY_BROWSER=webkit node --test tests/yo/journeyRecordedAudio.test.mjs` and repeat
with chromium. Each new clip is decoded in full and must advance at both rates.
Korean, foundation retakes and Italian play to completion. The other sets check the
clock after half a second of playback at each rate. Set `YO_AUDIO_FULL=1` to wait
for every clip to end. Real course tests also exercise taps, interruptions, resume
and missing voice behavior. These are mobile browser checks, not native device tests.
