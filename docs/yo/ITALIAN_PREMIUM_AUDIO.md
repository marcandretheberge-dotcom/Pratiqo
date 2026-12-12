# Italian recorded speech: production sheet

This is a recording plan and local QA record, not a release manifest. No generated file should be added
to the playback index just because it appears here. Prices below are estimates for
speech only, not authorizations, spending caps, dollars or prepaid OpenAI credits.

## Current local status

- All 15 batches completed. Actual spend: 26 Creative Claw credits for batch 1,
  then 402 for batches 2–15 (428 total). No retakes or paid transcription.
- Batches 2–15 added 643 files for 666 remaining prompts. With the 90 from batch 1
  and 36 existing Violetta interest clips, all 794 inventoried Italian text keys
  now resolve to 769 distinct local recordings. No legacy or device voice is
  needed for these prompts. The older recordings have not been removed.
- Each source was transcribed independently with local Whisper small in Italian.
  Listening checks included transcript differences and cut boundaries, notably
  numbers, spaghetti, doccia and the edited direction "Giri a sinistra."
  See [the recording log](../product/italian-voice-provenance.json) for source
  and clip hashes, timings and review notes. This is not a native-speaker review.
- Chromium with networking disabled loaded all 769 files from disk and played a
  sample to completion after a button tap. No HTTP requests. The focused
  regression suite passed (30 tests); scoped lint had no errors and one
  pre-existing reduced-motion warning in YoFlashcardPreview.
- Offline package verified at media revision `b15ca4d6`: 12 units, 36 lessons.
  With networking disabled, Chromium played local audio, preserved the second
  unit and checkpoint on cold restart, and checked the Rome–Palermo flight.
  The builder also archives older files for content outside the spoken-prompt
  inventory, including printed options. The 794 count applies to the speaking
  plan, not every archive entry. No signed app or physical phone test.
- The scope checks pin the exact prompt-to-file mapping independently of the
  index, verify each added MP3's bytes, and reject changes to existing files.

## Reproduce locally

```sh
node --import tsx scripts/plan-yo-italian-premium.ts
node --import tsx scripts/plan-yo-italian-premium.ts --violetta-only --json
```

The second command only plans outstanding recordings. With complete coverage
there are none. To reproduce each historical script hash, compute SHA-256 on
the UTF-8 bytes of `batch.clips.map(clip => clip.script).join("\n")` from the
recording log, without a trailing newline. Neither command generates audio.

The plan tracks authored Italian utterances across introduction, word bank, guides,
six first-unit variants, older retained lessons, reviews, listening and assessment
examples, Florence discovery, Bologna and personal interests. It does not synthesize
translations, learner input, written-only distractors, effects or video soundtracks.
A legacy path is a link, not proof that its server is available. An existing MP3
or transcript check is not proof of a native accent.

## Original synthesis estimate (before batch 1)

Creative Claw, ElevenLabs v4, Violetta (same voice as the recorded interest units),
Italian, timestamps, MP3 44.1 kHz 128 kb/s, stability 0.5 and similarity 0.75.
One request per batch; each take must be split and checked, not played as a list.
No retakes, transcription charges or top-ups included.

- 794 unique prompt keys: 108 resolve to ElevenLabs (36 Violetta, 72 other voice,
  including two spoken number equivalents), 594 have older paths, 92 lack a path.
- Batches 1–14: 663 takes for 686 prompt keys, 401 credits to keep both voices.
- Batch 15 adds 70 takes for 72 keys, bringing the single-voice edition to
  733 takes and 428 credits total. Do not add 401 to 428.
- First priority: 90 takes for 92 missing keys, 26 credits. Two number lists
  differ only by initial capitalization. No retake of existing interest audio.

| # | Scope | Takes | Est. credits | SHA-256 prefix |
|---|---|---:|---:|---|
| 1 | gaps | 90 | 26 | `4c5b8d3fce44` |
| 2 | arrival | 89 | 31 | `c25d0e925dfc` |
| 3 | course | 70 | 32 | `5275c269696d` |
| 4 | course | 65 | 32 | `bf20716fa719` |
| 5 | course | 56 | 32 | `5acbe4d2443c` |
| 6 | course | 40 | 29 | `2d5034893877` |
| 7 | course | 39 | 31 | `642e81fb7dfd` |
| 8 | course | 35 | 30 | `1e2c004832e7` |
| 9 | course | 35 | 28 | `5d5c9c9d6659` |
| 10 | course | 31 | 32 | `286f9705c99c` |
| 11 | course | 35 | 32 | `64ca16849884` |
| 12 | course | 24 | 30 | `c0a515dc1843` |
| 13 | course | 48 | 32 | `0d29c54775af` |
| 14 | course | 6 | 4 | `a682037fe4ac` |
| 15 | otherVoice | 70 | 27 | `4e399a8b5032` |

## Acceptance before switching playback

1. Keep original text, accent and punctuation keys. Only the spoken script expands
   dates, times, prices and word-list separators. Preserve original audio as fallback.
2. For an authorized generation, retain the job ID, actual credit charge, source
   hash and timings. Do not retry automatically. Check segment boundaries for
   clipped vowels or a neighboring word, especially isolated syllables.
3. Compare actual speech with the intended text independently of the prompt.
   In particular listen for *e* (conjunction, not *è*) and *Paris* (not *Parigi*).
   Quarantine failed lines. Do not register an unverified clip or claim native review.
4. Only after review, update the correct manifest and compact playback index;
   regenerate the offline bundle. Verify the original text resolves to the local MP3,
   also for slow playback and review, and that other languages retain their voices.
5. Recheck playback and interruption on physical iOS and Android before release.
   No course, pass, entitlement or learner-data change is required for this sheet.

## Historical local checks before generation (old package only)

The 110 existing Italian ElevenLabs files passed SHA-256 and FFmpeg decode checks.
The local Italian offline build assembled 12 units / 36 lessons; 100 ElevenLabs
files in that package loaded in offline Chromium with no HTTP requests. The offline
exercise test observed playback time advancing from disk and a checkpoint surviving
cold restart. These are technical checks, not an accent review or a physical phone test.
