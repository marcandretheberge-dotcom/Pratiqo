# Italian course on a device (#417 internal review)

The offline build uses the actual Italian course entry, unit pages, interest editions,
assessments, vocabulary and achievement pages. Positions and coursework stay in a
separate on-device store, including when the web view is recreated. There is no account
or cross-device sync. A fresh install begins with onboarding, not a seeded checkpoint.
The eight standalone missions retain their earlier storage. Live teachers, purchases,
social rankings and the Cafe are not offline activities.

## Prepare (not an EAS submission)

1. Provide the already recorded public Italian MP3s under
   `build/italian-offline/it`, preserving the subpaths after `yo/it/`.
   A read-only export of this one prefix of the local test media volume works;
   the builder accepts plain MP3s or single-version local Storage directories.
   No credentials, production database, personal data or speech generation.
2. At an already publicly reachable media revision, run
   `node --import tsx tools/italian-device/build.ts`. All published recordings and
   listening stimuli must resolve. Repository media must match the Git blobs at
   that revision. The player is compiled locally, not downloaded as code.
3. Run `node --import tsx tools/italian-device/test.ts`. The browser test opens real files
   with networking disabled. A fixture produced by the course's own scoring function
   represents a returning learner; it does not seed the app distributed to testers.
4. Export both native platforms with the isolated `italian-review` profile,
   then run `node apps/mobile/scripts/verify-offline-export.mjs --italian`. The prepared data
   under `apps/mobile/src/offline/italian/prepared` is local signing input and is
   deliberately not committed. Missing preparation fails the Italian build. The
   ordinary `offline-review` profile still independently tests all eight public missions.

The app retrieves illustrations and repository-backed media from the immutable public
Git revision only when installing the course. The other recordings and the signed
player travel inside the internal binary. Interrupted downloads reuse verified files;
the receipt is written last. The installed player reads only local assets, blocks
network requests and sends progress to native storage rather than relying on a web cache.
Progress belongs to this installation; deleting the app may erase it. Online services
and purchases are neither simulated nor unlocked. No real account is needed.

## Physical acceptance

Install the new internal build. With Wi-Fi on choose **Mon voyage en Italie →
Télécharger le cours**. Wait for the map, switch on airplane mode and turn Wi-Fi off.
Open the first available city, play a recording and advance to another expression.
Force-close and reopen the app without reconnecting. Check the exact expression, audio
and map. A subsequent city must remain locked until permitted by the course.
Repeat on both operating systems; a desktop browser test is not device acceptance.
