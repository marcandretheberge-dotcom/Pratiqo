# Incheon to Seoul: recorded arrival preview

Route: `/yo/langues/coreen/parcours/arrivee?lang=fr` (local development or Vercel Preview only). The country page links to it. The existing 12-stop course and final assessment still use their usual routes and storage keys.

Two fictional scenes: find the exit and airport bus at Incheon; check in as Kim Minseo in Seoul and ask about breakfast. Directions, breakfast time and reservation describe the exercise, not the real airport or a specific hotel's policies. Each stop teaches the full dialogue in Korean before four one-touch exchanges. Speaker roles and line-specific glosses are available in FR/EN/ES. Correct responses play recorded speech; mistakes go to retry/review. The optional silent mode and preview-only bookmark stay on this browser. Nothing spends a pass, unlocks an existing course or syncs to a learner account.

## Audio

12 local MP3 files; no cloud synthesis, ElevenLabs charge or browser voice. The recordings are **synthetic preview voices**, not native speaker validation. The script, translations and speaker identities live in `lib/yo/korean/arrival-lines.json`. The written stay length is 2박; the spoken input expands the numeral to 이 박. Check the number of nights, name 김민서 and directions on a physical iPhone before considering release.

Rendered offline with [Supertonic 3](https://huggingface.co/supertone-oss-archive/supertonic-3/tree/aafc6e32416a594460b32413efc49d7fe4ce6d46), its stock F1 (Minseo) and M1 (staff) presets, Korean mode at 1.0× and 12 steps. Model [license](https://huggingface.co/supertone-oss-archive/supertonic-3/blob/aafc6e32416a594460b32413efc49d7fe4ce6d46/LICENSE). No model, reference voice or runtime ships to the learner. Voluntary reproduction: install `supertonic==1.3.1` and `lameenc==1.8.1` in a separate environment, download the pinned public model, then run `python scripts/yo/render_korean_arrival.py PATH_TO_MODEL`. Existing clips are skipped.

## Images

- Arrivals: [Incheon International Airport Terminal 1 Arrival](https://commons.wikimedia.org/wiki/File:Incheon_International_Airport_Terminal_1_Arrival.jpg), Arne Müseler / arne-mueseler.com, [CC BY-SA 3.0 DE](https://creativecommons.org/licenses/by-sa/3.0/de/).
- Hotel scene: [Millennium Seoul Hilton Atrium](https://commons.wikimedia.org/wiki/File:Millennium_Seoul_Hilton_Atrium.jpg), Cmhcjj, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Archival interior used as scenery, not a present-day recommendation.
- Both WebP derivatives are resized, cropped for display and retain their respective licenses. Source, author and license are linked beneath each photograph. The Incheon–Seoul route drawing is schematic, not navigation.

## Review

Test with the first tap on **Partir avec Yoppo**, retry a wrong response, leave/reload and resume, then complete the hotel. The browser regression runs against a local/branch preview with `QA_ARRIVAL=ko PRODUCT_QA_URL=... node --import tsx tests/ui/dominicanArrivalJourney.browser.ts`; omit `QA_ARRIVAL` to exercise the original Dominican version of the shared player. No production release or paid audio authorized.
