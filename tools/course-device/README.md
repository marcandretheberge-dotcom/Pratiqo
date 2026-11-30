# Offline course review (#417)

This is an internal signed app, not an OTA update or a store release. It has
no account, production backend, billing, microphone upload or shared ranking.
Teacher search, live conversations and account sync are not offline activities.

1. Prepare/retain the [Italian pack](../italian-device/README.md). Its native
   directory, progress keys and installation receipt are unchanged.
2. At the repository root run `node --import tsx tools/course-device/build.ts`.
   English, Spanish, Quebec French, German, Brazilian Portuguese, Japanese and
   Mandarin use the real route components, course layouts and course progress
   engines. Public prerecorded originals not tracked by Git are read once,
   without credentials, into the ignored local build cache; no voice is generated.
   The reviewed player and those original clips are included in the signed app.
   Other media downloads on course selection from immutable Git files, verified
   against the recorded byte length and SHA-256 before receiving an install receipt.
3. Run `node --import tsx tools/course-device/test.ts` and the Italian test.
   The browser is offline from launch; a synthetic, previously passed checkpoint
   allows testing the next city without changing access rules. Each cold launch
   uses a fresh browser process and only the saved native-bridge values.
4. In the isolated Expo environment, export for iOS and Android with
   `EAS_BUILD_PROFILE=courses-review`, output `.expo/offline-only`. Check
   `node scripts/verify-offline-export.mjs --courses` from apps/mobile. After
   internal signing verify each downloaded binary with
   `python tools/italian-device/verify_artifact.py <file> --courses`.

Physical check: install over the previous internal version, download a course
on Wi-Fi, and wait for its map. Disable Wi-Fi and cellular data. Open an
unlocked city, advance in the lesson, listen, close the app from the app
switcher, and relaunch. Verify the current activity, then switch back to the
library: another language must not share the first language's progress.

The existing EN/ES/FR-CA course inventories report 3/7/1 optional phrases
without published recordings. Their written material remains available.
Device voice previews, where offered by the authored lesson, depend on
installed OS voices; they are not advertised as downloaded recordings.
