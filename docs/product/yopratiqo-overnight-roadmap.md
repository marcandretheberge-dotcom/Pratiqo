# YoPratiqo roadmap

## December 4 delivery and remaining acceptance checks

Four of the twelve numbered items are complete (1–4). The following checks record what works on each surface and what evidence will close the remaining items.

Production returned HTTP 200 on the full course landing pages for Italian, Spanish, English, Québec French, German, Brazilian Portuguese, Japanese and Mandarin. The Dominican Spanish introduction rendered the 0.75×, 1× and 1.25× phrase controls. Curriculum depth, audio coverage and assessment acceptance are tracked separately below.

| Item | Verified | Remaining acceptance check |
| --- | --- | --- |
| 5 · Prototype archive | Current Git tree and removal history were checked. | The authorized administrator of the retired external project confirms its access settings privately. |
| 6 · Retention | Hard deletion removed one learner’s records across 16 tables in isolated PostgreSQL and preserved a second learner. [#526](https://github.com/marcandretheberge-dotcom/Pratiqo/pull/526) | The privacy officer kept the [learner-wide retention rule in draft](https://github.com/marcandretheberge-dotcom/Pratiqo/pull/534). Immediate erasure on an accepted request, approval of the expiry policy and its production worker remain open. |
| 7 · Product claims | Disabled voice availability appears before a sign-in invitation. The Dominican discovery page now uses the course-home checkout gate and describes its audio examples and vocabulary cards in all three interface languages. Its closed-offer regression renders the entire discovery body. The French and English hub now links directly to the free Dominican exercise and describes the current Québec French course. [#539](https://github.com/marcandretheberge-dotcom/Pratiqo/pull/539) [#531](https://github.com/marcandretheberge-dotcom/Pratiqo/pull/531) · [#535](https://github.com/marcandretheberge-dotcom/Pratiqo/pull/535) | Verify the corrected discovery page and the hub’s free-introduction link on production after deployment. Complete the learner, teacher and checkout wording audit against each enabled experience. |
| 8 · Accessible lessons | Legacy phrase decks offer speed controls. First missions in eight languages completed and resumed at 320 or 393 CSS pixels in Chromium and WebKit. The shared introductions remember reading mode and mark transcript use as assistance. The Dominican introduction replaces its placeholder with three recorded travel questions. Learners can read each phrase and see how many answers they got right before opening the text. [#538](https://github.com/marcandretheberge-dotcom/Pratiqo/pull/538) [#525](https://github.com/marcandretheberge-dotcom/Pratiqo/pull/525) · [#532](https://github.com/marcandretheberge-dotcom/Pratiqo/pull/532) | Extend keyboard and doubled-text checks beyond the Dominican introduction. Finish the recording and listening review. |
| 9 · Interest-based curriculum | Italian unit 1 retains the exact exercise from a previous interest edition. The eight missions now have distinct speaking and writing prompts. [#522](https://github.com/marcandretheberge-dotcom/Pratiqo/pull/522) | Author and review the main Spanish lessons across all twelve units, including the audio, video and assessed tasks tied to each selected interest. |
| 10 · Assessed completion | Italian checkpoints preserve skipped questions and help. Five other course players support a return to practice and resume. [#536](https://github.com/marcandretheberge-dotcom/Pratiqo/pull/536) adds attempt-specific feedback and keyboard-accessible corrections to those five. | Persist versioned, server-graded evidence and validate adaptive placement and teacher signals. |
| 11 · Account review | Two sign-ins restored due Italian practice on a disposable database. A later write from a closed account was rejected. The isolated [scheduler storage candidate](../yo/scheduler-v2-storage-candidate.sql) now retains a first or late lesson exposure without creating a grade or advancing a newer review. [#528](https://github.com/marcandretheberge-dotcom/Pratiqo/pull/528) · [#530](https://github.com/marcandretheberge-dotcom/Pratiqo/pull/530) | The six Italian SRS/daily tables were absent from production on December 4. Verify full resume and reset on two devices, server grading and capture from actual lesson screens before enabling this pilot. |
| 12 · Tutor handoff | The existing bridge restricts summaries to the booked lesson, language and consent. | Verify a 24-hour refresh within the previewed consent, a tutor-tagged objective after a completed lesson, withdrawal, cancellation and the next scheduled review. |

The [Québec francisation preview](https://github.com/marcandretheberge-dotcom/Pratiqo/pull/494) still needs human listening and pedagogical review. Live speech and paid checkout retain their separate release gates.

## Active 30-day plan · November 27, 2026

Claude Cowork’s November 27 review sets the order for the next four weeks. Start with the privacy of the learner–teacher handoff and the accuracy of the progress it reports. The week labels are planning targets. The release ledger below records earlier deliveries.

**Starting point.** Claude reviewed source code without running the app, tests or production database queries. The [eight-language inventory](yopratiqo-parity-audit.md) records twelve authored units or modules in each language, placement, optional interest missions, recorded audio and device-local dated review. The [speaking implementation](https://github.com/marcandretheberge-dotcom/Pratiqo/pull/479) and animated [onboarding companion](https://github.com/marcandretheberge-dotcom/Pratiqo/pull/498) also exist. Live speaking, account-synced review and twelve modules of substantive interest-based teaching each need their own evidence. Check the legacy Dominican course, shared introductions and current main courses separately before changing a shared feature.

### Week 1 · Protect learner records and make teacher summaries trustworthy

- [x] **1. Verify and enforce who can write progress and read a booking summary.** Compare effective production permissions with the intended server write path. Confirm that every teacher read uses the actual booking relationship and active consent, including for previously saved rows. Keep summaries bounded and limited to approved fields. Close with permission tests covering the learner, the booked teacher, a different teacher and withdrawn consent.
- [x] **2. Show only what a learner demonstrated.** Remove preset strengths, difficulties, suggested focus and score bands wherever a module completion supplies them. For a learner with insufficient evidence, return `not_enough_signal` and omit the band. Check flashcard rating controls on each route. Keep working dated review available and hide or clearly label controls that only offer practice.
- [x] **3. Scope sharing to the appointment.** A learner can grant sharing for an upcoming pending or confirmed booking and withdraw consent afterward. Build the summary from the booked language and display the row for that appointment. Limit requests by account and IP on progress and sharing routes. Verify with a bilingual learner, two bookings and a withdrawal.
- [x] **4. Preserve valid progress.** Validate each course–module pair against its catalog, including supported legacy IDs. Bound stored and returned data so genuine progress remains visible. Repeated completion keeps the first completion date. A late “started” event cannot erase it. Check retries and out-of-order saves.
- [ ] **5. Review the legacy prototype archive.** Establish whether it is still distributed, remove obsolete tracked copies, and verify access restrictions for the associated external project. Record the disposition privately.

**Week 1 delivery evidence for items 2–3.** Completion-only records now contribute authored module titles in the booked language. The learner sees the list before sharing and can withdraw it from the appointment. Older unscoped summaries require fresh consent. The booking-summary integration test covers Spanish and Japanese bookings for one learner, a changed preview, withdrawal, cancellation and teacher row visibility. Rate limits and the flashcard controls have separate acceptance checks.

**Week 1 status · December 3, 2026.**

- **Item 1 · done.** [PR #504](https://github.com/marcandretheberge-dotcom/Pratiqo/pull/504) removes learner INSERT/UPDATE on `booking_yopratiqo_learning_summaries` and `yopratiqo_progress_snapshots`, binds teacher reads to the booking's teacher and bounds the summary size (`tests/security/yopratiqoServerOnlyWrites.test.ts`). [PR #506](https://github.com/marcandretheberge-dotcom/Pratiqo/pull/506) scopes each summary to its appointment; its migration was applied and checked in production before deployment. `tests/yo/yopratiqoScopedBookingSummary.test.ts` checks PostgreSQL row visibility for the learner, the booked teacher, a different teacher and withdrawn consent.
**Item 2 · verified December 4.** The booking-summary and Dominican completion tests exercise completion-only evidence, insufficient signal and withdrawal. The learner-facing controls resolve as follows.

| Entry | What a learner can do | Verification |
| --- | --- | --- |
| English, Spanish, Québec French, Italian and Japanese `/intro`; Dominican discovery, intro and modules 2–5 | Flip or rate a card in the shared preview. Its FR/EN/ES notice identifies session-only practice. | Shared component call sites, PR #511 browser interaction and 19 Dominican flashcard and printable checks |
| Québec French module 1 preview and lesson 3 | Reveal a phrase. Lesson 3 also remembers the card position while the lesson is open. Neither control schedules a grade. | Native disclosure in the module and a rendered flip, previous, next and remount test for lesson 3 |
| Shared starts for seven target languages | Checked answers feed a dated queue on this device. | `yopratiqoLocalReviewUi.test.tsx` exercises all seven starts in three interface languages, including storage failure |
| All eight full courses and Today | Reopen the authored exercise and practise it. A local review changes the local review state independently of the course score. | `yopratiqoCourseReview.test.tsx` covers six text courses, Japanese and Mandarin. Account-backed Italian reviews have a separate pilot under item 11. |
- **Item 3 · done.** PR #506 delivered appointment-scoped sharing in the booked language, learner preview and withdrawal, and fresh consent for older unscoped summaries. `lib/yopratiqo/routeRateLimits.ts` now limits `app/api/yo/progress/route.ts` and `app/api/bookings/[id]/yopratiqo-bridge/route.ts` per IP before authentication and per account after it (one-minute and one-hour windows, separate counters for reads and writes). Like the other limited routes, production fails closed with a 503 if Upstash Redis is unavailable. `tests/security/yopratiqoRouteRateLimits.test.ts` runs in `npm run test:security`. Production check after deployment: confirm a normal module save and sharing change still succeed.
- **Item 4 · database verified in production (PRs #512 and #517).** Authored catalog validation and catalog-bounded owner reads cover current and legacy course IDs. A rollback-only production test saved a completion, repeated it with a later timestamp, then sent a late start. The first completion date and latest activity were preserved. A second late start after review kept the reviewed state. The account had zero persisted test rows afterward. The signed-in browser save and appointment consent smoke test remains tracked under item 3.
- **Item 5 · partially verified; external check open.** Current tracked tree has no retired prototype archive; `.gitignore` excludes it. Git history confirms the archive was removed from the tracked path in the November 24 cleanup. Historical copies can remain accessible; verify the retired external project's access restrictions with its authorized administrator and record the disposition privately. No configuration values are reproduced here, and no history rewrite or external change has been made.

### Week 2 · Make retention, product claims and lesson controls match the learner experience

- [ ] **6. Enforce deletion and retention.** Trace an account deletion through progress, shared summaries and any new review records. Implement cleanup for eligible learning data and a scheduled, rerunnable purge for expired records. Verify the policy’s stated “access + one year” period and its start event with the policy owner. A deletion test and a retention-boundary test must show what was removed and when.
- [ ] **7. Align learner, teacher and checkout copy.** Distinguish content aimed at a CEFR level from a learner’s assessed proficiency. Remove any fallback that assigns A1 without evidence. Describe Yoppo, available recordings, optional microphone use, provider processing and retention as each enabled experience actually works. Check the public offer against the playable itinerary and current checkout state before a paid launch.
- [ ] **8. Finish an accessible lesson with sound on or off.** Inventory recordings by phrase, use them when available, label device-voice fallback, and provide transcripts and playback speed controls. Check that learners can read, answer and continue with 200% zoom, large system text and keyboard-only navigation on narrow screens. Add automated accessibility checks to CI and record device results.

**Item 6, December 4.** Account deletion requests check active bookings, preserve the first request date on retry and report persistence failures. The isolated PostgreSQL test in `tests/security/yoLearningRecordDeletion.ts` follows a request and a subsequent hard deletion through 16 learning tables, including shared summaries, progress, review, speech and rankings. It checks both ends of social relationships, a second learner and the shared provider budget. The owner kept the proposed expiry rule under review. Draft PR #534 tests its boundary without activating an expiry job.

**Item 7 follow-up:** the learner companion card no longer interprets a course's level label as assessed proficiency. It displays an honest not-assessed state and separates a failed progress request from a genuinely empty account, with an explicit retry. Broader checkout, voice and course claims remain open.

### Weeks 3–4 · Connect assessment, personalized teaching and review

- [ ] **9. Version the shared curriculum and its interest variants.** Give each core objective a stable ID. Store the exact version of each prompt, answer and media item used. Start with Spanish across all twelve modules, use Italian as the reference, and track the other six languages in the parity inventory. Selected interests should change the main texts, audio, video, vocabulary and tasks. Switching interests preserves prior assessment, review dates and earned XP. Grade the exact variant and map equivalent tasks to one reward slot. [Curriculum specification](yopratiqo-interest-adaptive-curriculum.md)
- [ ] **10. Tie completion and teacher signals to assessed work.** Save quiz and challenge outcomes server-side, including assistance and content version. Apply each course’s pass rule. “Skip for now” permits continued practice while keeping the objective open. Derive a score band only from sufficient assessed evidence. Extend existing placement against the audit’s proposed 8–12 adaptive items spanning listening, reading and production, plus self-estimate. Verify that moving down preserves earned progress.
- [ ] **11. Make dated review follow the learner.** Extend existing local queues and inspect the gated server review work before adding storage. Persist grades, interval and next due date per learner and objective, retaining the exact exercise for review. Queue failed saves, show pending status and retry safely when online. Prove that a second device restores the same due work and that reconnecting or switching interests cannot duplicate a grade or reward.
- [ ] **12. Close the tutor feedback loop.** Refresh the appointment-specific summary about 24 hours before the lesson while consent and eligibility remain valid. Recheck both at read time. After the lesson, let a tutor tag a practiced objective and put it in the learner’s review queue. Verify a cancelled booking, withdrawn consent, and one successful handoff from a completed lesson to the next review.

**Item 12, December 7 · code and tests complete; production steps open.** [PR #552](https://github.com/marcandretheberge-dotcom/Pratiqo/pull/552) (not merged).
- *Refresh.* `lib/yopratiqo/bookingBridgeRefresh.ts` rebuilds the consented summary for lessons starting 23–25 hours ahead, through `app/api/cron/yopratiqo/bridge-refresh/route.ts` (cron secret required) and the hourly `.github/workflows/yopratiqo-bridge-refresh.yml`. It only touches a booking that is still `confirmed`/`pending_payment`, whose consent row is granted for the same learner, teacher, booked language and summary version. It writes only the `summary` column, conditional on the row being unchanged since it was read, so a withdrawal during the run wins. It never replaces a shared list with an empty one and writes nothing when the evidence is unchanged. Content stays inside the previewed scope: authored module titles only, no strengths, `not_enough_signal`, no level.
- *Read-time recheck.* The teacher read path is the `byls_scoped_teacher_read` policy (migration `20261201044408`), which rechecks consent and booking status on every read; the learner route shares the same rule through `lib/yopratiqo/bookingBridgeContext.ts`.
- *Tutor tags.* `app/api/bookings/[id]/yopratiqo-objectives/route.ts` lets only the booked tutor (`teachers.user_id`) tag up to five objectives after a `completed` lesson, within 14 days. The body carries identifiers only; each is resolved server-side against the booked language's authored catalog (`listBookedObjectives` / `resolveBookedObjective` in `lib/yopratiqo/bookingBridgeProgress.ts`). Each tag is due one standard review interval (one day) after the lesson ends. The learner reads the queue at `app/api/yo/tutor-reviews/route.ts` (`due` / `upcoming`, per language). Tags carry no score, level or note.
- *Storage.* The server SRS table is item-level and gated to the Italian pilot, and the scheduler-v2 tables are an isolated candidate, so tags use a new table: `supabase/migrations/20261207120000_yopratiqo_tutor_review_handoffs.sql`. RLS: the learner reads own rows; clients cannot write; a trigger refuses a row unless the booking is completed with the same learner and teacher. Rows cascade with the account and the booking. **Not applied to production.**
- *Tests.* `tests/yo/yopratiqoTutorFeedbackLoop.test.ts` (`npm run test:yo-tutor-loop`, also run by `npm run test:security`) covers: a cancelled booking gets no refresh and no tag; withdrawn consent blocks the refresh and the teacher read, including a withdrawal during the run; a different teacher and the learner cannot tag; objectives outside the booked catalog and extra fields are refused; one completed lesson is handed to the learner's next scheduled review. PostgreSQL checks run the shipped migrations in PGlite. `tests/security/yopratiqoServerOnlyWrites.test.ts` now covers the new writers.
- *Open.* (1) Apply the migration in production after review; until then the tag and queue routes answer 503. (2) Observe one production run of the hourly workflow (it reuses the existing `CRON_SECRET` repository secret) against a real consented booking. (3) A teacher tagging control and a learner surface for the `tutor-reviews` queue (Today or the dated review) are not built. (4) Add the new table to the item 6 deletion test.

### Follow-up work from the review

| Work | Completion evidence |
| --- | --- |
| Speaking and conversational Yoppo | Confirm provider configuration, consent, training and retention settings, cost limits and eight-language live audio quality before activation. Use bounded server-side turns, structured course context, level-appropriate output and no model tools or default audio logging. Assess speaking quality before reporting a speaking score. |
| Companion credits and motivation | Verify paid, completed, non-refunded booking eligibility. Set a minimum qualifying value and per-pair caps, and cover refunds and duplicate events. Retain the existing accumulation-only achievement policy and the decision against attendance streaks. |
| Platform maintenance | Verify nonce-based script policy compatibility, return actionable client errors without internal database details, update companion authentication, correct launch-readiness documentation and clean up obsolete local logs. |
| Marketplace lifecycle | Run a separate review of booking, rescheduling, packages, refunds and their effect on rewards and teacher sharing. Record its findings independently of YoPratiqo lesson progress. |

**Tracking.** For each item, record the affected journey, the change or evidence already satisfying it, and the result of its acceptance check. When a change depends on a deployment, provider or database setting, record the environment verified. Keep unresolved items open. Eight-language parity, destination-specific cinema, human listening review, Québec francisation and the Yoppo Pass pilot continue under their existing product briefs.

## Release ledger · November 24–27, 2026

## Direction and release authority

The founder asked for autonomous review, implementation and sequential releases,
with all eight languages as polished as Italian. Independent reviewers can decide
routine implementation and creative choices. This does not supply credentials,
approve a provider identity challenge, certify pronunciation or turn test purchases
into live sales. Blocked operations stay visibly unfinished.

Preserve these decisions: no attendance streaks; accumulation-only achievements;
shared engines from the beginning; Spanish as a market priority; Italian as the
reference journey; optional interest selection that shapes the main learning
materials throughout all twelve modules; no sale of
unbuilt content; and no new entitlement inferred from local practice or placement.
English remains in the eight-language scope; it is not silently parked to make a
parity metric pass.

### Interest-based curriculum clarification — November 27

The founder clarified that interests must shape the whole parcours: substantive
texts, audio, educational video, vocabulary and tasks about selected subjects,
while language objectives and progression remain coherent. A history-oriented
learner and a learner choosing sports plus music should encounter different main
material throughout all twelve modules. The history of sport or music remains
eligible under those interests without selecting general history.

The existing 48 optional mini-missions do not fulfil that requirement. Their
delivery must not close the curriculum-personalization workstream. The
[corrected curriculum brief](yopratiqo-interest-adaptive-curriculum.md) records the
full Spanish coverage proposal, the assessed Gemini curriculum/CMS/onboarding
ideas, mixed-interest rules, exact content and XP identities, media requirements
and optional tutor handoff. A fixed 70/30 split and A1-to-B1 label are not adopted
as proven curriculum requirements. The first complete implementation target is
Spanish across twelve modules; all eight languages remain in scope.

Sources reconciled: the founder's November 23 Codex/cinematic and first-sale briefs,
the November 24 phase-brief index, the actual main tree at `5631295`, PRs #472,
#476 and #479, and the route/catalog/recording audits. The phase index identifies
about 142 engineering days and 145–215 content-authoring days in its original
estimate, plus an unsized B1 program. These are planning estimates, not evidence
of delivery or a promise that an overnight change can complete the entire program.

## What a premium experience requires

The competitor comparison uses official product documentation checked November
24, 2026 in Toronto. The university curriculum reference was added November 27.
This is not an authenticated walkthrough of competitors' apps.

| Reference | Documented experience | YoPratiqo acceptance criterion |
| --- | --- | --- |
| [Duolingo path and practice](https://blog.duolingo.com/duolingo-101-how-to-learn-a-language-on-duolingo/) | A next lesson, placement and personalized practice | One clear next action; preserve an unfinished lesson or assessment; expose the actual longer course after the intro |
| [Duolingo explanations](https://blog.duolingo.com/explain-my-answer-now-free/) | Error explanations are now free for most learners in seven named courses | Explain the selected and expected phrase using the existing authored concept; never call a correction independent success |
| [Babbel method](https://www.babbel.com/the-babbel-method) | Practical dialogues, explicit language rules, recaps and error review | Teach communication through contextual dialogue and explanations, then retrieve and apply the language in another situation |
| [University of Michigan Spanish 232 Topics](https://sites.google.com/umich.edu/spanish232specialtopics/home) | Thematically different courses pursue common language requirements and intended proficiency | Selected interests shape substantive main-course materials throughout all twelve modules while preserving coherent language goals; see the corrected curriculum brief |
| [Babbel review](https://support.babbel.com/hc/en-us/articles/205600228-Vocab-workout-Review) | Performance-based intervals with writing, speaking, listening and recall modes | Real mistakes enter a dated queue; immediate repeated successes cannot race through spaced intervals |
| [Lingvist recall](https://lingvist.com/help/where-do-i-start/) and [review](https://lingvist.com/help/why-do-i-see-the-same-words/) | Active recall in context and review driven by learning history | Include recall without visible options, explain corrections and reuse difficult material later |
| [Duolingo depth](https://blog.duolingo.com/courses-teach-advanced-content/) and [Babbel language coverage](https://support.babbel.com/hc/en-us/articles/205600508-Available-languages) | Duolingo documents B2 content for nine major languages; Babbel's levels vary by target/base language | Publish a curriculum/skill matrix. Animation, activity count and a foundation quiz do not establish A2/B1/B2 proficiency |

The immediate quality gaps are continuity, explanatory feedback, delayed recall,
meaningful personalization, reliable recorded audio and consistent course depth.
Native app convenience and account continuity are further gaps. Competitor feature
availability varies by course, base language, platform and subscription.

## Delivery ledger

| Workstream | State before this increment | Change prepared in this increment | Completion still required |
| --- | --- | --- | --- |
| Shared entry | Experience, purpose and pace; interests absent | Six interests, up to three choices, editable, preserved separately from progress, all eight languages | Connect selected interests to the actual main-course plan and first lesson; preserve diagnostic/progress boundaries and add account preference sync |
| Continuity | Intro final mostly returned to the same map | PR #481 deployed original 12-unit/36-lesson EN, ES and Québec French courses. PR #485 preserves unfinished typed unit/assessment answers in the five shared courses. PR #488 preserves shared-intro attempts, help and separate tab changes. PR #490 now preserves Japanese unfinished activity answers and checked attempts, with reset/revision boundaries and stale-check protection | Onboarding/placement recovery, full-course goal/pace guidance and authenticated device restoration |
| Feedback | Mostly correct phrase/translation in shared intro | Authored concept plus chosen/expected phrase, correct assistance tracking | Broader language-specific correction banks and unseen transfer assessments |
| Review | IT/DE/PT have dated local review; intro/JA/ZH inconsistent | First release connects seven intros and interest missions. Deployed PR #481 connects actual IT/DE/PT/new EN/ES/FR practice writers plus JA/ZH, and reuses their real answer checkers for dated review | Authenticated ownership, complete two-device restoration and offline server delivery |
| Interests | Local Parma reason only | 48 authored optional mini-mission variants: dialogue, venue choice, directions, typed noun recall, changed exit route, later error review | Incomplete: substantive selected-interest texts, audio, educational video, vocabulary and tasks throughout every module; mixed interests, exact variant grading/review and equivalent XP slots. Follow the [corrected curriculum brief](yopratiqo-interest-adaptive-curriculum.md) |
| Cinema | Travel MP4s and three still-only mission slots | Three actual 5-second motion clips; opening/success/backpack slots use verified local MP4s | Bespoke destination/mission footage and each specific earned artifact; the generic backpack clip does not display an invented reward |
| Speech | Bounded eight-language server implementation deployed but disabled | Gateway preview authenticated project OIDC and read credits; credit below one $0.20 reservation stopped the diagnostic before any socket or inference. Its one-time flag is now disabled | Existing Gateway funding or native server credential, observed Realtime configuration acknowledgement, live audio QA in all eight languages and measured quotas, then activation |
| Recordings | 176 gaps in intro/current Italian inventory; 785 existing MP3 files verified | PR #482 deployed 255 exact-text clips. PR #489 deployed another 1,205 files for EN/ES/FR foundations and 13 Italian corrections; all 1,460 public MP3s now match their reviewed hashes | Thirteen excerpts are still withheld in this frozen bundle; DE/PT/JA/ZH full-course coverage is a separate release. Native listening approval remains outstanding. Device voice is a disclosed preview for unresolved phrases |
| Pass pilot | Local/test-only transaction rehearsal; production purchases off | Preserved; no live sale or price activation in this increment | Hosted account/Checkout/webhook/refund lifecycle, complete stage-depth audit, tax/access-channel verification and real authorized test evidence |
| Daily loop | Italian preview foundation merged, gated | Public local review improves; gated server daily loop remains gated | Required ownership/import/reset, abuse controls, two-device and offline-delivery evidence before broad activation |
| Verified XP and rankings | Local Italian demonstration ranking only | Dedicated all-eight-language verified practice ledger, optional real learner rankings, weekly/all-time/language filters and accepted-friend rankings; fictional profiles removed and independent migration applied | Owner authorized push and deployment without additional tests or disposable accounts; final deployment evidence is recorded in PR #497. See [the XP/rankings contract](yopratiqo-xp-rankings.md) |
| Teacher/Café | Existing links/invitation contracts | Existing destinations preserved, no transcript sharing | Consent-approved exact teacher brief, retention/expiry and real booking handoff validation |
| Later phases | B1 content, subscription, certificates, B2B briefs | No claim of implementation | Author/review B1 content, separate subscription economics/entitlements, aggregate-only B2B reports and tested certificate rules |

See [the parity audit](yopratiqo-parity-audit.md) for language-by-language evidence.
Course depth remains unequal. The public parity gate is **not met** by this release.

## Second lot: substantial foundations and course continuity

Prepared on the first production release's tree (`8c60fa1`), not a replacement
of the older workplace, Dominican or Italian progress contracts. Each new course
has 12 original units, 36 lessons, 252 authored practice activities, 72 written
unit questions and a separate 24-question cumulative final. English has 252
distinct vocabulary phrases and 108 dialogue turns; Spanish has 252 and 72;
Québec French has 216 and 144. Counts describe content, not proficiency levels.
The courses do not claim a CEFR or CLB certification.

The shared course engine now uses each language's own answer normalization,
keyboard, speech locale and progress namespace. Six explicit learning panels
cover the mission, vocabulary, grammar, sounds, reading and spoken self-practice.
Regional notes are rendered in the actual player. Device speech is identified
as a preview and requires a click; missing premium recordings remain visible.
The new written assessment sequences do not depend on unavailable recordings.

Unit/session restoration preserves the actual cursor, help and checked result.
Assessment restoration preserves the first checked answer, accumulated help,
question cursor and completed score, without submitting another result. A new
attempt requires a deliberate restart. Reset/content revision invalidates stale
assessment drafts. PR #485 subsequently added unfinished typed text as described below.

The eight full-course review adapters now receive actual wrong/helped attempts.
Optional review uses the original exercise checkers, preserves the reading
passage and cannot write course grades, bookmarks, XP or access. Final and
placement questions are excluded. The separate append-only journal leaves old
progress untouched. PR #484 subsequently fixed Mandarin's local whole-state
concurrency. Authenticated two-device restoration remains separate unfinished work.

Release status: PR #481 is deployed. All 11 GitHub workflows and both Vercel
checks passed for head `226d974539906873865f3ded15d1eb3e03bec651`. Real Chromium
and macOS WebKit exercised all three courses at 393px and 320px, including actual
checkpoint answers, assistance, reload without duplicate scoring and final locks.
The browser gates also caught and fixed a Mandarin recall focus race; input focus
survives delayed heading focus, and an unfinished IME composition cannot be graded
by Enter. Course navigation now requests pages on demand without speculative
prefetches. The production record is listed below.

## Fourth lot: deeper German and Brazilian Portuguese foundations

Prepared after verified production PR #482. Each course now contains 12 units,
36 lessons, 232 practice activities, 180 vocabulary references and 72 unit
questions. German has 179 distinct vocabulary strings; Brazilian Portuguese has
180. The four new units add 84 activities and twelve three-turn dialogues per
language, with explicit grammar, contextual reading, recall, production and
primary-source cultural notes rendered in the actual unit player.

German adds shopping and quantities, home and location, past events, and reasons
or changed plans. Brazilian Portuguese adds people and routines, shopping and
comparisons, completed events versus background, and shared projects. Each has a
new 24-question written final covering all twelve units. The original eight
units, 16-question final and eight-question cultural final remain byte-identical.
The old final stays at `/bilan-initial`; `/final` uses a separate new assessment ID.
Old scores do not become new-final evidence, and earlier independent checkpoints
remain valid. New written checks do not depend on missing recordings.

PR #483 is deployed. Independent content and integration reviews, typecheck,
lint, and all original content/player/audio regressions passed. Chromium and
macOS WebKit each entered all 72 unit answers and 24 new-final answers per
language through the actual controls, completed all 24 required recordings per
language through native `ended` events, checked the eight-/twelve-unit boundary,
and restored the final without a second submission. The gate caught and fixed
natural audio completion being interrupted by its preceding browser pause event.
All five triggered workflows and both Vercel builds passed on head `18b34ee`.
New-unit audio coverage remains incomplete; original published recordings retain
their full checks. The production record is listed below.

## Fifth lot: Japanese and Mandarin foundations deployed

Both courses now have twelve authored modules in production, with their original
eight modules and original eight-question finals preserved byte for byte. Each
adds a separate 24-question written final, covering all twelve modules with twelve
reading and twelve recall questions. The old final remains at `/bilan-initial`;
the canonical `/bilan` uses a new internal assessment identity. Historical final
grades and bookmarks never become evidence for the new final.

Japanese adds shopping and quantities, requests and permission, outings and
wishes, and reasons or sequenced plans. Its four new modules contain 32 vocabulary
entries, 26 dialogue lines, twelve grammar explanations, 32 written activities,
twelve roleplay turns and four ungraded productions. The full review catalog now
has 132 practice items. Cultural notes link to the reviewed primary sources.

Mandarin adds frequency and routines, comparisons and budgets, past events, and
reasons or conditions. The extension contains forty vocabulary entries, 24
dialogue lines, twelve grammar explanations, four readings and 56 new exercises;
the full practice catalog has 160 exercises. Reading context is preserved when
an exercise returns through the dated review queue. New written checks do not
depend on recordings that have not been published.

Mandarin progress now merges independent tab changes before applying a local
action. Reset epochs dominate older snapshots; replayed snapshots do not inflate
attempt counts; assistance stays attached to the current attempt. Newly checked
answers with pinyin, translation or hints are marked assisted. Historical
independent results retain their meaning. A deliberate fresh attempt clears the
answer and help, and listening evidence is never imported from another tab.

Japanese and Mandarin review now fetch one authored exercise on demand from the
same bounded public review endpoint. Course maps do not fetch full course banks,
and the endpoint excludes both old and new finals. The actual course checkers
remain responsible for answers; review cannot grant course outcomes or access.

Independent content, progress and integration reviews and focused local tests
have passed. The Chromium/WebKit gate passed with explicitly labelled historical
eight-module learner fixtures, then enters two new recall answers per language at
393px and 320px, one with help. It checks old-final resume, new-final locks,
reload without resubmission, and no microphone, provider or automatic audio use.
It does not claim to earn twelve modules through the UI or certify listening.
All six triggered GitHub workflows and both Vercel builds passed on head
`07df508cc2f0bddba4591710392f67a754da8eae`. PR #484 is deployed; all 33
public page/API checks passed. The production record is listed below.

## Sixth lot: typed resume and mobile lesson space deployed

The shared DE/PT/EN/ES/Québec French course player now preserves the unfinished
160-character typed answer for each matching activity on this device. Assessment
drafts preserve the current question's text. Reload restores text and feedback
without calling a grade or review writer; only an explicit Check can submit it.
The older Italian player remains compatible with its existing transient contract.

Drafts are bounded, namespaced by course, unit and activity, and invalidated by
reset or content revision. Concurrent tabs merge distinct activities; explicit
text edits have their own timestamp, so passive cursor/help saves cannot replace
newer text. A Check rendered before another view changed the answer is rejected
and displays the current draft for a deliberate new check. Help stays assisted,
first checked results are retained, and a new independent attempt requires an
explicit restart. Typed text stays local and is absent from review/grade payloads.

Yoppo uses the same reserved inline coach placement as Italian for these five
courses, keeping lesson controls clear on narrow screens. A compact lesson
selector replaces horizontally scrolling lesson cards on mobile. Independent
review passed; 29 typed-draft cases, nine assessment-draft cases and both course
isolation cases pass locally. The real Chromium/WebKit gate now types partial
unit and assessment answers, reloads, checks restored text and absence of a grade,
then completes the authored checks. All six EN/ES/FR cases passed in both Chromium
and macOS WebKit, along with the DE/PT full checkpoint/final and recorded-audio
gates. All four triggered workflows and both Vercel builds passed on head
`b565ab81be10b760f5c42b434ea4513cffb3b6c6`. PR #485 is deployed; all 17
public delivery checks passed. The production record is listed below.

## Seventh lot: bounded speech Gateway diagnostic

PR #486 adds an exact-commit, exact-preview, exact-project diagnostic with a
ten-second deadline and one credit read before any configuration socket. The
observed preview authenticated OIDC and parsed credits, but could not cover one
$0.20 reservation. It stopped before opening a socket or requesting inference.
The preview flag was cleared immediately afterward. No production activation,
credit purchase, budget change or retry occurred. Realtime parameter compatibility
and eight-language live voice quality remain unverified. See the
[diagnostic record](yopratiqo-speech-gateway-preflight.md).

## Eighth lot: Mandarin mobile reading space deployed

The Mandarin map and player use the warm paper, green controls and serif headings
of the Italian reference. The mobile player keeps its existing learning controls
while replacing the fixed 112-pixel companion reservation and spacer with a
56-pixel inline companion rail. Reading content scrolls above that rail; the
previous/next controls remain below it in normal layout flow with safe-area space.
The compact header leaves more room for the actual exercise. Keyboard focus
remains visible, and the companion's horizontal position stays inside the screen.

This is presentation work: authored answers, help, grading, progress, assessment
locks and navigation handlers are unchanged. Independent review found no blocker.
The Eastern Chromium/macOS WebKit gate adds actual layout measurements at 393px
and 320px: at least 55% of viewport height for the reading area, a 44–60px companion
rail, correctly ordered controls and no overflow. The existing historical fixtures,
two real new recall answers, help and reload checks remain intact. All eight
Eastern cases passed across Chromium and macOS WebKit, and their screenshots
were reviewed. The shared foundation browser gates also passed. All five triggered
workflows and both Vercel builds passed on head `b980b2dbd792d5bf1606bcc7598fb7113fb4b118`.
PR #487 is deployed; all nine public route/bundle/status checks passed.

## Ninth lot: introduction continuity across tabs deployed

The seven shared introductions retain their original local storage keys and
historical results while adding bounded, content-scoped attempt metadata. Separate
activities changed in different tabs are preserved. Consulted help, a wrong answer
and an already checked result remain attached to their actual attempt; restoring
them emits no grade, reward or dated-review event. An explicit fresh attempt is
required to clear assistance. A stale Check reads current storage and cannot grade
words changed in another view or resubmit an already checked answer.

Reset markers dominate older views. Content changes clear unfinished drafts/final
runs while retaining historical best results. An invalidated old tab displays a
specific refresh action. Storage failure remains a separate visible condition and
allows the current session to continue in memory. This is browser-local continuity,
not authenticated cross-device restoration; the independent review journal is not
deleted by a course reset.

Independent review, eighteen store cases, eight real-component cases, typecheck,
lint and the preserved historical journeys passed locally. A new real two-tab
English scenario at 320px joins the existing Chromium/macOS WebKit onboarding gate.
It seeds only a profile and an unfinished cursor, then checks actual edits, remote
help, stale/duplicate checks, reload and key removal. Both real browser engines
passed, along with all historical onboarding, travel-film, mission-film and
interest scenarios. The new harness respects the existing 300 ms trailing-tap
guard; no product guard was weakened to make the scenario pass. All four triggered
workflows and both Vercel builds passed on `a47b152514b6958a666833997b2525656524971e`.
PR #488 is deployed, and all nine public route/bundle/status checks passed.
See [the continuity contract](yopratiqo-intro-continuity.md).

## Tenth lot: foundation recordings deployed

The reviewed repository bundle adds 1,205 MP3 files, retaining all 255 previous
records and bytes. It contains 1,192 accepted English, Spanish and Québec French
excerpts, plus 13 Italian list corrections. Exact playable-text coverage becomes
420/423 in English, 347/354 in Spanish, 429/430 in Québec French and 834/836 in the
current Italian inventory. The thirteen withheld excerpts are not registered as
playable. Further recordings and the remaining four full-course inventories are
separate work. Details and source evidence are in the
[recording contract](yopratiqo-premium-recordings.md).

The full 1,460-file bundle totals 60,366,970 bytes and 3,730.913 seconds. Independent
ASR, exact-script/explicit-equivalence checks, safe phrase boundaries, complete MP3
decoding and SHA-256 checks passed. These checks do not certify pronunciation or
regional accent. The course homes show measured coverage from their real playback
resolver. The compact player index avoids shipping the provider metadata ledger.

Twelve audio/index/coverage cases, TypeScript and targeted lint passed locally.
The existing foundation browser gate retains all actual written-assessment and
draft-restoration cases, and adds four explicit playback controls per language:
vocabulary, grammar example, reading and dialogue. Each requires the expected MP3
and native completion, with no automatic playback or provider/microphone call.
PR #489 passed all six triggered workflows and both Vercel builds on exact head
`c9e6f9cf68421b91217659e26321152c91b4af87`. Chromium and macOS WebKit each
completed the four real playback controls per foundation language, including native
`playing` and `ended` events. The onboarding WebKit job initially hit the existing
eight-second cinema loading fallback; one failed-job rerun on the unchanged head
passed all eight interest and six cinema cases. The original failure was retained;
no product guard or assertion was weakened. Production delivery verified all
1,460 exact MP3 hashes, audio MIME and immutable caching (60,366,970 bytes), the
three foundation homes and disabled live speech.

## Eleventh lot: Japanese activity continuity deployed

The existing twelve Japanese modules and both finals now preserve unfinished
answers and checked attempts locally. Assistance remains attached to an attempt,
even after hiding the hint or reloading. Two tabs merge distinct activities; Check
rereads storage and rejects a stale rendered answer before grading or writing SRS.
Explicit retry, content revision and reset each delimit an attempt. Historical
results and access rules remain compatible. This is not authenticated backup.

Recorded audio availability is shown before a click, and natural media completion
is distinguished from interruption. No new Japanese recording is claimed by this
lot. Focused store, renderer and audio regressions passed. The existing Eastern
Chromium/macOS WebKit gate exercises two actual pages, unfinished drafts,
sticky assistance and checked restoration. All five triggered workflows and both
Vercel builds passed on final head `21eb0916d9adafe3d7ce3922839766e32072a0aa`.
Two Kanji assertions were narrowed to their exact status messages after the new
audio-availability status made the old unqualified selector ambiguous; no product
notice or assertion was removed. PR #490 merged at
`c61a45d7808106da65392a567bb2b48fe63640dc` and reached production. See
[the continuity contract](yopratiqo-japanese-continuity.md).

## Twelfth lot: onboarding recovery and course guidance prepared

One bounded draft store now serves Italian onboarding and the seven shared
introductions. It preserves the learner's experience, goal, interests, selected
pace, unfinished custom pace, placement cursor, partial answer, first checked
answer, help and recommended starting mission. Reload and interface-language
changes do not grade, advance, start audio or call profile completion. Explicit
restart begins a new placement attempt. A stale answer or finish is rejected;
changed profiles, content and reset generations invalidate the old setup. A
storage failure remains usable for the current session with a visible notice.
This is local continuity, not account backup or a new placement certification.

All eight full-course maps retain the chosen goal and weekly pace as supporting
guidance beside their existing next action. The existing lesson/activity URL,
course outcome and entitlement logic are unchanged. This guidance does not claim
to generate a new curriculum. Public German/Portuguese/Japanese/Mandarin course
summaries now describe their actual twelve units/modules; the three-mission
introductions and original eight-module assessments keep their distinct scope.

The expanded opening-browser gate starts from a genuinely blank profile for all
eight languages: 17 viewport/motion cases per engine, through the actual
recommendation. A separate Italian/shared two-tab scenario exercises custom pace,
locale-changing reload, first checked answer, stale finish and deliberate restart.
Renderer tests cover all eight targets and all three interface languages. Local
browser interaction verified German custom-pace and checked-answer recovery and
heading focus. Exact-commit Chromium/macOS WebKit execution and production
verification remain required before this candidate is called deployed. See the
[onboarding contract](yopratiqo-onboarding-continuity.md) and
[course-guidance contract](yopratiqo-course-study-plan.md).

## Speech funding observed in the account dashboard

On November 25 at approximately 07:39 UTC, the signed-in
[Gateway dashboard](https://vercel.com/marcandretheberge-dotcoms-projects/~/ai-gateway)
showed a $0.00 balance. The minimum supported one-time purchase was US$10 credit,
plus a US$0.30 processing fee and applicable tax/fees. Auto-reload was disabled.
The final form required payment verification/billing information and acceptance
of Vercel's AI Product Terms. The quote was cancelled before submission; no credit,
key, budget, production flag or inference request was created by this inspection.
Those payment/identity/terms steps cannot be supplied by an independent code review.
Token Pass is not a substitute for this model: its current featured-model list
excludes OpenAI Realtime. See [the current Token Pass scope](https://vercel.com/docs/ai-gateway/token-pass).

## Commercial decisions retained

The retired CAD 24.99 travel-module hypothesis is not the current YoPratiqo offer.
The tested Yoppo Pass direction is one eligible stage at CAD 3.49, three passes at
CAD 8.99, and the named Italian Foundations itinerary at CAD 19.99 for 12 months,
without automatic renewal. The entire first module is free; five welcome passes
are one-time and shared across languages. Proposed referral/monthly grants must
be backed by verified eligibility. Monetary Pratiqo credits and Pass units remain
separate. The CAD 59.99 bundle stays unavailable until its named included courses
are complete and tested. These are product decisions, not proof of live Checkout.

The eleven pilot situations must be audited individually for complete instruction,
listening, meaningful choice, feedback, a fresh attempt and replay. Do not sell a
map marker, an untranslated stub or a generic movie as a completed paid stage.
Existing purchasers keep their original contracts and progress.

## Independent review decisions

- Use shared, versioned preference and review contracts; do not replace old course
  keys or reinterpret completion counts as learning evidence.
- Keep the current course assessment/entitlement logic separate from new free
  practice. A revealed answer stays assisted after retry and reload.
- Preserve a paused mini-mission before offering another due interest; do not
  silently discard its cursor.
- Reuse two verified exact Italian recordings. Record every new missing phrase
  in the offline plan instead of inventing playable paths.
- Approve the two existing CreativeClaw requests through their documented scoped
  review cards after inspecting source, prompt, duration, resolution, sound-off
  setting and price. Keep global Review mode unchanged. The third clip had
  already completed and was not resubmitted. Net final cost: 213 credits each,
  639 total; this turn submitted two, costing 426 credits, with no paid retries.
- Leave live speech and server daily/SRS gated until their actual prerequisites
  are available and verified. No automated reviewer can fabricate a missing key.

## Verification and release record

Before pushing: complete independent reviews; typecheck/lint; focused tests for
onboarding, old-progress preservation, 48-content integrity, all eight rendered
practice paths, retry/help/reload, due review and concurrency; verify the actual
films and both reused recordings. Then run the repository CI, including Chromium
and WebKit mobile layouts, against the exact pushed commit. Merge only after all
relevant checks succeed, verify the resulting production commit/deployment and
public assets, and record the real links below. This section is updated as the
release progresses; a prepared change is not yet a production release.

- First release: [PR #480](https://github.com/marcandretheberge-dotcom/Pratiqo/pull/480), merged at `8c60fa16457e604bd570c27ad6d50d89cb17b45d`. All 15 GitHub workflows and both Vercel builds passed, including Chromium and macOS WebKit. The 320px Québec overflow was fixed before merging.
- First production deployment: `dpl_GiL9SWg7bD59WSBbCGdGpETDZPoo`, READY and assigned to pratiqo.ca/www.pratiqo.ca. The 24 public smoke checks passed, including exact hashes for all three new MP4s. No runtime errors were returned in the first five-minute log window; this is a short observation window, not an uptime guarantee. Live speech remains disabled.
- Second release: [PR #481](https://github.com/marcandretheberge-dotcom/Pratiqo/pull/481), merged at `89e8bbe780a339f7472b7811d80bc0f611957453`. All 11 GitHub workflows and both Vercel builds passed on the exact final head, including the foundation and onboarding Chromium/macOS WebKit gates.
- Second production deployment: `dpl_6k8oqubLzeE7PMWD6cfm1mfjxsqg`, READY and assigned to pratiqo.ca/www.pratiqo.ca. All 24 public checks passed: twelve course pages, six actual contextual review responses, five malformed/missing/final-item boundaries, and disabled live speech. No error/fatal runtime logs were returned in the first five-minute observation window. Review returns one public authored practice item, not learner records or a complete course bundle.
- Third release: [PR #482](https://github.com/marcandretheberge-dotcom/Pratiqo/pull/482), merged at `c1bbb66ea8ebb7488e4de2247271e1e1febcfad8` after all six triggered GitHub workflows and both Vercel builds passed. Independent review verified all 255 clip hashes and the compact-index boundary.
- Third production deployment: `dpl_Ckd6mMQQSGmhXcBwAgy4h8AUXK81`, READY and assigned to pratiqo.ca/www.pratiqo.ca. All 255 public MP3s returned the reviewed bytes (6,559,441 total) with audio MIME and one-year immutable caching; disabled live speech remained unchanged. No error/fatal logs were returned in the first five-minute observation window.
- Fourth release: [PR #483](https://github.com/marcandretheberge-dotcom/Pratiqo/pull/483), merged at `8a263150d87c15898c3ac9b0dffa8b0849c07e61` after all five triggered GitHub workflows and both Vercel builds passed on head `18b34ee0d61ebca6ec89a3c58c33e5d09de11f3c`. Both browser engines completed the actual DE/PT assessments and required MP3 playback.
- Fourth production deployment: `dpl_GVZQFHakW8GsdjxqfVDHPSMPVC7N`, READY and assigned to pratiqo.ca/www.pratiqo.ca. All 27 public checks passed: fourteen course/old-final/new-final/culture routes, eight actual new-unit review responses, four final exclusions and disabled speech. No error/fatal logs were returned in the initial five-minute observation window.
- Fifth release: [PR #484](https://github.com/marcandretheberge-dotcom/Pratiqo/pull/484), merged at `b78d10f3aa3cc88315c95276eb5aedae2ef74ee9` after all six triggered GitHub workflows and both Vercel builds passed. All eight Japanese/Mandarin mobile cases passed in Chromium/macOS WebKit; their historical fixtures and limited new-recall scope are recorded above.
- Fifth production deployment: `dpl_HPxjuKSTfBnvDsMGETowqnT3m1AY`, READY and assigned to pratiqo.ca/www.pratiqo.ca. All 33 public checks passed: twelve course/final routes, sixteen exact new-unit review responses with their authored contexts, four final exclusions and disabled speech. No error/fatal runtime logs were returned in the initial observation window.
- Sixth release: [PR #485](https://github.com/marcandretheberge-dotcom/Pratiqo/pull/485), merged at `bc54a7f56940ba0817f479f32bc044d85da633d6` after all four triggered GitHub workflows and both Vercel builds passed. Chromium/macOS WebKit preserved actual partial unit/assessment text without grading on reload and completed the existing course gates.
- Sixth production deployment: `dpl_3TK6HusWF54hbgpbGyfTAf7Yw98z`, READY and assigned to pratiqo.ca/www.pratiqo.ca. All 17 public checks passed: fifteen course/unit/final pages, the served typed-resume/mobile-selector bundle and disabled speech. No error/fatal runtime logs were returned in the initial five-minute observation window.
- Seventh release: [PR #486](https://github.com/marcandretheberge-dotcom/Pratiqo/pull/486), merged at `2e6c44a69e6339f92e764167434978c8cc00b3bd` after all ten triggered GitHub workflows and both Vercel builds passed on final head `133e51babc19500b52084a5f50e93ae589608712`. The single diagnostic preview stopped on insufficient reservation credit; its flag was cleared before the healthy final build.
- Seventh production deployment: `dpl_6Pnbew4yDCbfXDLc9nsYFQCfbUJr`, READY and assigned to pratiqo.ca/www.pratiqo.ca. All nine public checks passed: eight course homes and disabled speech. The production build emitted no diagnostic report, and the initial five-minute runtime query returned no error/fatal logs. No inference or purchase was requested.
- Ninth release: [PR #488](https://github.com/marcandretheberge-dotcom/Pratiqo/pull/488), merged at `8cc6accc8d41070ee5d59e0ba4aaef30ef08b065` after all four triggered workflows and both Vercel builds passed. Both real two-tab browser scenarios preserved help, drafts and checked results, rejected stale submissions and kept deletion final without replaying SRS.
- Ninth production deployment: `dpl_HHBKLS7Z1ori8V1fTewNsUpA3Czc`, READY and assigned to pratiqo.ca/www.pratiqo.ca. All nine public checks passed: seven introduction pages, the served synchronization/refresh bundle and disabled speech. The initial five-minute runtime query returned no error/fatal logs.
- Eighth release: [PR #487](https://github.com/marcandretheberge-dotcom/Pratiqo/pull/487), merged at `a00016602f789d09b060f30119c86b610e2462d8` after all five triggered workflows and both Vercel builds passed. The actual Eastern browser screenshots and geometry checks confirm the mobile layout; shared foundation regressions also passed.
- Eighth production deployment: `dpl_AtG9CUuxPAUrt7phzxyFjksqPPaF`, READY and assigned to pratiqo.ca/www.pratiqo.ca. All nine public checks passed: five Mandarin pages, two Japanese pages, the served Mandarin layout bundle and disabled speech. No error/fatal logs were returned in the initial five-minute observation window.
- Tenth release: [PR #489](https://github.com/marcandretheberge-dotcom/Pratiqo/pull/489), merged at `9e9a30a9fab124bcd39a6d4ab96eda747b7ac0e9` after all six triggered workflows and both Vercel builds passed. Both foundation browser engines completed actual recorded playback; the unchanged onboarding WebKit failed-job rerun passed after one documented cinema loading timeout.
- Tenth production deployment: `dpl_9C2jd2dbyjEAkZb3qX9m5DfvDc5Z`, READY and assigned to pratiqo.ca/www.pratiqo.ca. All 1,460 public MP3 hashes, MIME types and immutable cache headers passed (60,366,970 bytes), along with three course homes and disabled speech. The initial five-minute runtime query returned no error/fatal logs.
- Eleventh release: [PR #490](https://github.com/marcandretheberge-dotcom/Pratiqo/pull/490), merged at `c61a45d7808106da65392a567bb2b48fe63640dc` after all five triggered workflows and both Vercel builds passed. Eastern and shared-foundation Chromium/macOS WebKit checks passed on the exact final head; Japanese draft restoration does not replay a grade or review receipt.
- Eleventh production deployment: `dpl_AQUZLghqcq4DqKjAWyGD49nUMzn1`, READY and assigned to pratiqo.ca/www.pratiqo.ca. Nine public checks passed: seven Japanese/Mandarin/Italian course pages, the new Japanese draft-store marker in the actual served module bundle, and disabled live speech. These HTTP/bundle checks supplement the browser gates; they are not a new physical-device or live-speaking test.
- Morning verification: scheduled for November 25 around 08:00 Toronto; it must
  read current GitHub/deployment state and this ledger, not repeat stale claims.
