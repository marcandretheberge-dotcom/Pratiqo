# Pratiqo — Analytics & Monitoring

**Last reviewed**: 2026-06-15 — alongside `feat/posthog-sentry-instrumentation` and `fix/posthog-provider-wiring`.

This is the contract for what Pratiqo measures, where it sends the data,
and — most importantly — what it **must never send**. If you change any
file listed here, update or extend `tests/analytics/postHogSentryInstrumentation.test.ts`
so the contract stays loud.

---

## 1. Tools

| Tool | Purpose | How it's wired |
|---|---|---|
| **PostHog** | Product analytics, funnels, retention | `lib/analytics/posthog.ts` posts to `${NEXT_PUBLIC_POSTHOG_HOST}/capture/` via `fetch + keepalive`. Zero npm dependency. |
| **Sentry** | Production error capture | `lib/monitoring/sentry.ts` posts to the parsed-DSN `/api/<projectId>/store/` endpoint via `fetch + keepalive`. Zero npm dependency. `lib/log.ts#logError` auto-forwards every server-side error. |
| **Supabase `search_events`** | Backend-owned search demand log (already in production) | `lib/searchAnalytics.ts` — preserved, untouched. Shares the same anonymous distinct id as PostHog. |

### Why fetch-based, not the official SDKs?

Two reasons:

1. **No new dependency churn** the week before launch. `@sentry/nextjs` and `posthog-js` together add ~250 KB to the browser bundle, modify `next.config`, and require source-maps pipelines. None of that is appropriate for a closed-beta unblock PR.
2. **Privacy by construction.** Both SDKs default to autocapture / autoreplay, which would indiscriminately serialize DOM nodes that may contain message bodies, raw addresses, and partial payment UI. Manual capture is the privacy floor — and the only floor compatible with the brief's "never send message content / private addresses / payment details" requirement.

**The fetch-based provider IS the canonical Pratiqo provider.** It is mounted exactly once via `<PostHogPageView />` inside `app/providers.tsx` (a `"use client"` boundary). Adding `posthog-js` + `<PostHogProvider>` on top of it would create a duplicate provider — that's why `tests/analytics/postHogSentryInstrumentation.test.ts` pins the absence of `posthog-js` from `package.json`. A documented upgrade path to the official SDKs is at the bottom of this file (§8); doing it accidentally is blocked by the regression suite.

### Pageview strategy (the only emitter is `<PostHogPageView />`)

`components/analytics/PostHogPageView.tsx` is the **single** pageview emitter in the app. On every Next.js navigation it fires two layers:

1. **Universal `$pageview`** — PostHog's reserved event name. Required for PostHog's out-of-the-box Insights / Funnels / Path-analysis widgets to render anything for routes we haven't custom-named.
2. **Path-specific product events** (`landing_viewed`, `yopratiqo_landing_viewed`, `yopratiqo_intro_started`, `admin_users_viewed`) for surfaces we want as named cohorts.

Both layers run through `capturePostHogEvent`, which auto-enriches every event with `$current_url`, `$host`, and `$pathname` — those values come from `window.location` (already public via the URL bar), so they don't widen the privacy surface. A `lastFiredRef` guard makes sure StrictMode double-mount in dev never produces duplicate events.

Because we don't call `posthog.init()`, there is no autocapture / `capture_pageview: true` to compete with — `<PostHogPageView />` has the field to itself. If a future PR ever installs `posthog-js`, it must explicitly pass `{ capture_pageview: false, autocapture: false }` to `posthog.init()` (see §8); the regression test enforces this contract.

---

## 2. Environment variables

All four placeholders already exist in `.env.example` (§ "Analytics / Observability"):

| Var | Scope | What happens if empty |
|---|---|---|
| `NEXT_PUBLIC_POSTHOG_KEY` | Browser | All PostHog capture helpers no-op silently |
| `NEXT_PUBLIC_POSTHOG_HOST` | Browser | Defaults to `https://us.i.posthog.com` |
| `SENTRY_DSN` | Server only | All server-side `captureMonitoringError()` calls no-op |
| `NEXT_PUBLIC_SENTRY_DSN` | Browser | Browser-side error captures no-op |

**Critical**: the two Sentry DSNs are kept separate on purpose. A misconfigured deploy must not silently leak the server DSN to the client bundle. `lib/monitoring/sentry.ts#readDsn()` enforces this at runtime by reading `SENTRY_DSN` only on the server.

---

## 3. Event taxonomy

### Learner funnel continuation (2026-10-14, not deployed)

The finder reuses `search_started` with `source: quiz`; it does not create a
second search event or export learner text. `booking_started` is emitted once
per teacher per mounted BookingModal, rather than separately by LandingPageClient.
These browser events retain the existing analytics-consent gate.

Proposed migration 131 records private operational lifecycle facts in the same
transaction as the authoritative booking/payment/waitlist change. Its unique
`(event_name, entity_id)` key deduplicates confirmations, completed-and-paid
lessons and persisted consented waitlist requests. Cancellation, refund and
dispute are separate facts, not deleted conversions. The service-only aggregate
keeps raw event and distinct-learner counts. No new external exporter is added.

These facts start at migration deployment, not historical signup. The private
`learner_first_paid_lessons` view separately computes first-ever held/paid lessons
from the complete booking/payment ledger (real completion/payment timestamps;
currently refunded/disputed lessons excluded). Its student identifiers are never
public. Count rows by first_paid_lesson_at for the primary new-converted-learner
metric; do not substitute account creation or profile views.

`learner_waitlist_conversion_totals` retains both qualified_requests and
requests_with_completed_paid_lesson. Links require the account's verified contact,
the original exact discipline/city/format, chronological order and matching time
preference. Closed/unconsented requests are excluded. A booking entry is not yet
a conversion: the view joins its durable held-and-paid state. Repeat links are
deduplicated. `reconcileLearnerWaitlistBatch` offers bounded operator recovery,
including package-created bookings; it sends nothing and never edits bookings.

Do not divide durable totals by browser searches and call it a cohort conversion
rate. Search-to-booking-start remains the consented PostHog funnel; backend
completion and waitlist denominators are separate operational measures. No email,
free text, exact address or child data belongs in external analytics payloads.

All event names live in `lib/analytics/events.ts#ANALYTICS_EVENTS` and each event has a typed `track<EventName>(props)` helper. Adding a new event requires:

1. A snake_case entry in `ANALYTICS_EVENTS`.
2. A typed helper in the same file.
3. A row in this table.
4. A test assertion in `tests/analytics/postHogSentryInstrumentation.test.ts`.

### Universal pageview

| Event | Trigger | Properties |
|---|---|---|
| `$pageview` (PostHog reserved) | Every Next.js navigation | `{ path }` plus auto-attached `$current_url`, `$host`, `$pathname`, `$lib` |

### Core marketplace web

| Event | Trigger | Properties |
|---|---|---|
| `landing_viewed` | Visit `/` | `{ path }` |
| `search_started` | "Rechercher" button on landing/search/quiz | `{ source }` |
| `search_subject_selected` | Pick a "Quoi" suggestion | `{ source, subject_id?, query_length? }` |
| `search_location_selected` | Pick a "Lieu" autocomplete entry (region/country only — **never** raw address) | `{ source, region?, country_code? }` |
| `search_format_selected` | Change the "Format" filter | `{ source, format }` |
| `search_availability_filter_used` | Set day/period on advanced filter | `{ source, day?, period? }` |
| `teacher_card_clicked` | Open a teacher profile modal | `{ source, teacher_id, position? }` |
| `teacher_profile_viewed` | Teacher profile modal mounted | `{ teacher_id, source? }` |

### Booking

| Event | Trigger | Properties |
|---|---|---|
| `booking_started` | `BookingModal` mounts | `{ teacher_id, lesson_type?, teaching_mode?, price_cad? }` |
| `booking_slot_selected` | User picks a date+time slot | `{ teacher_id, period?, weekday?, lesson_type?, teaching_mode? }` |
| `booking_checkout_started` | **Just before** the Stripe Checkout `fetch` redirect | `{ teacher_id, lesson_type?, teaching_mode?, price_cad? }` |
| `booking_completed` | After Stripe Checkout redirect-back success (deferred — see §5) | `{ teacher_id, … }` |
| `booking_cancel_started` | Cancel-confirmation dialog opens (deferred — see §5) | `{ teacher_id }` |
| `booking_cancel_completed` | Cancel API returns success (deferred — see §5) | `{ teacher_id }` |

### Messaging

| Event | Trigger | Properties |
|---|---|---|
| `message_thread_opened` | `activeConversationId` changes to a new value | `{ thread_id }` — conversation id only, never peer email |
| `message_sent` | `sendMessage` returns success | `{ thread_id }` — **never** the message body |
| `message_email_notification_queued` | Server-side enqueue success (deferred — see §5) | `{ thread_id }` |
| `message_email_notification_failed` | Server-side enqueue failure (deferred — see §5) | `{ thread_id, reason_code? }` |

### YoPratiqo

| Event | Trigger | Properties |
|---|---|---|
| `yopratiqo_landing_viewed` | Visit any `/yo/langues/<lang>` route | `{ language, locale, module? }` |
| `yopratiqo_intro_started` | Visit any `/yo/langues/<lang>/intro` route | `{ language, locale, module? }` |
| `yopratiqo_lesson_started` | Open a `lecon-N` route (deferred — see §5) | `{ language, locale, module, lesson_id? }` |
| `yopratiqo_lesson_completed` | Finish-state CTA tapped (deferred — see §5) | `{ language, locale, module, lesson_id? }` |
| `yopratiqo_printable_opened` | Open a printable kit (deferred — see §5) | `{ language, locale, module, lesson_id? }` |

### Admin

| Event | Trigger | Properties |
|---|---|---|
| `admin_users_viewed` | `/admin/users` page fetches users successfully | `{ rendered_count }` — count only, **never** the list |
| `admin_role_change_started` | Admin confirms a role change in the dialog | `{ previous_role, new_role }` |
| `admin_role_change_completed` | `PATCH /api/admin/users` returns 200 | `{ previous_role, new_role, target_id?, result: "ok" }` |
| `admin_role_change_failed` | `PATCH /api/admin/users` returns non-2xx | `{ previous_role, new_role, reason_code, result: "error" }` |

---

## 4. Privacy rules — what must NEVER be tracked

The capture path (`lib/analytics/posthog.ts#sanitizeAnalyticsProperties`) drops any property whose key contains any of these fragments **before** sending:

```
password   token       secret    authorization auth_header  cookie
stripe     card        cvc       cvv           iban         ssn  sin  card_number
address    street      postal    zip
lat        lng         latitude  longitude     coords       geo
body       content     message_body            raw_query
email
```

It also:

- truncates strings to 256 characters,
- caps payloads at 32 properties,
- drops anything that isn't `string | number | boolean | null`.

**On top of that**, the typed helpers in `lib/analytics/events.ts` have property types that simply do not declare `body` / `address` / `email` / `coords` fields, so a TypeScript drift would also have to dodge the type system.

**Forbidden by policy**:

- Message bodies (the `message_sent` event sends `thread_id` only).
- Raw student/teacher addresses or precise coordinates (the `search_location_selected` event sends region + country code only).
- Full email addresses anywhere. The internal `target_id` UUID is acceptable in admin events; the email is not.
- Payment details: card numbers, Stripe session IDs, Stripe customer IDs, refund metadata. The `booking_checkout_started` event sends product shape only (`teacher_id`, `price_cad`, `lesson_type`, `teaching_mode`) — no Stripe identifiers.
- Auth tokens of any kind.

---

## 5. Deferred events

Wired into the taxonomy but **not yet emitted at a call-site** in this PR — they ship in follow-up PRs that touch the relevant flows:

| Event | Why deferred |
|---|---|
| `booking_completed`, `booking_cancel_started`, `booking_cancel_completed` | Need to instrument the Stripe redirect-back handler + cancel API. Out of scope here to honor "do not touch Stripe/payment code". |
| `message_email_notification_queued/failed` | Lives in the server-side email sender. Requires a server-side fetch path to PostHog — straightforward but worth its own PR. |
| `yopratiqo_lesson_started`, `yopratiqo_lesson_completed`, `yopratiqo_printable_opened` | Need a client wrapper inside the YoPratiqo lesson surfaces. Out of scope for the initial instrumentation foundation. |
| Per-card `teacher_card_clicked` `position` index | The taxonomy supports it; we currently emit `position: null`. Needs threading into the card-render code. |

---

## 6. How to test locally

```bash
# 1. Set the keys in .env.local (use a PostHog dev project + Sentry dev project).
NEXT_PUBLIC_POSTHOG_KEY=phc_xxx
SENTRY_DSN=https://abc@oXXX.ingest.sentry.io/123
NEXT_PUBLIC_SENTRY_DSN=https://abc@oXXX.ingest.sentry.io/123

# 2. Run the app.
npm run dev

# 3. In the browser, open DevTools → Network → filter "capture".
#    Every typed event helper produces one POST to /capture/.
#    Property previews should NOT contain message bodies, addresses, or emails.

# 4. Trigger a server-side logError() (e.g. malformed request to an API
#    route). The Sentry project's Issues tab should receive a "pratiqo"
#    event within seconds.

# 5. Run the regression test:
npx tsx tests/analytics/postHogSentryInstrumentation.test.ts
```

## 6.1 How to verify in production

- PostHog Live Events: filter by `event = "$pageview"` → events should arrive within seconds of any visit to any route. If `$pageview` is missing, the deploy hasn't picked up the new env vars (or they were set without redeploying).
- PostHog Live Events: filter by `event = "landing_viewed"` → events should arrive within seconds of any visit to `/`.
- PostHog Funnels: build `search_started → teacher_profile_viewed → booking_started → booking_checkout_started`. This is the canonical marketplace funnel; it works without any backfill because every step is in this PR.
- Sentry Issues: trigger a known server error (e.g. POST malformed body to `/api/admin/users`) and verify it appears.
- Spot-check the `$lib` property: every event from Pratiqo carries `$lib: "pratiqo-fetch"`. If you see events without that, something is bypassing the helpers — investigate.

## 6.2 Vercel env-var checklist (production)

These are the **only** env vars required to switch analytics on. None of them affect the build — the app runs identically with all four absent (every helper no-ops). Setting them and **redeploying** is the entire activation step.

| Var | Where | Value source |
|---|---|---|
| `NEXT_PUBLIC_POSTHOG_KEY` | Vercel → Production (and Preview, if you want preview deploys to capture) | PostHog Project Settings → Project API Key (`phc_…`) |
| `NEXT_PUBLIC_POSTHOG_HOST` | Same | PostHog cloud region: `https://us.i.posthog.com` (default) or `https://eu.i.posthog.com` |
| `SENTRY_DSN` | Production server-only | Sentry Project Settings → Client Keys (DSN) |
| `NEXT_PUBLIC_SENTRY_DSN` | Production browser-safe | Same DSN as `SENTRY_DSN` (Sentry treats the public-key portion as a write-only ingest credential) |

After setting the vars in Vercel, **redeploy** (push or click "Redeploy"). `NEXT_PUBLIC_*` vars are inlined at build time, so a runtime-only env change won't activate analytics until the next build.

---

## 7. Deferred — admin metrics dashboard

The brief explicitly excludes a custom admin metrics dashboard from this PR (and from the admin/users PR before it). Visitor counts, funnel widgets, retention, search-quality, conversion-to-booking — **all of these belong in PostHog**, not in a homegrown `/admin/metrics`. Pratiqo's admin surface should stay narrowly focused on operational tasks (user roles, credential review). Building a metrics tab here would:

- Compete with PostHog's tooling without ever matching it.
- Pull every founder into SQL whenever a chart breaks.
- Mix operational role management with marketing analytics — making it a high-value target and a noisier UI.

If a future need is "give the founder a 10-second pulse-check on PratiqoLand", PostHog Dashboards has shareable read-only links that solve that without touching app code.

---

## 8. Upgrade path to the official SDKs (when justified)

When tracing / replays / source-maps / breadcrumbs become necessary:

1. `npm install @sentry/nextjs posthog-js`.
2. Add `instrumentation.ts` + `sentry.client.config.ts` + `sentry.server.config.ts` per the official guides.
3. Replace the fetch shim in `lib/monitoring/sentry.ts` with a re-export of `Sentry.captureException` / `Sentry.captureMessage`. The signature of `captureMonitoringError()` is intentionally compatible so call-sites do NOT change.
4. Replace the fetch capture in `lib/analytics/posthog.ts` with `posthog.capture()`. Keep the property sanitizer in place — it's the privacy floor regardless of transport.
5. Add the source-maps upload step to the Vercel build environment.
6. **Critical**: configure `posthog.init()` with `{ autocapture: false, capture_pageview: false, disable_session_recording: true }` until a privacy review clears those features. `<PostHogPageView />` already emits the universal `$pageview` event; letting posthog-js fire its own would double-count every navigation.

The contract tested by `tests/analytics/postHogSentryInstrumentation.test.ts` survives that upgrade unchanged. Critically, the test pins:

- `posthog-js` is **NOT** in `package.json` dependencies — adding it without applying the disabled-defaults above will fail the test.
- `<PostHogPageView />` is mounted exactly once in `app/providers.tsx`.
- The `$pageview` event is the only universal pageview emitter.
### Italian test pilot

`yopratiqo_pass_journey` uses the existing consent-aware event capture. All pilot events carry `environment=test` and must be excluded from live reporting. Transitions: offer_view, free_final, checkpoint_win, pass_redeemed, checkout_start, purchase_confirmed, covered_mission_started, covered_mission_completed. Client events describe observed transitions; for sales use reconciled server receipts, not clicks or return-page hits. No account identifiers, free text or receipt IDs are sent by this helper.

### Pilotes observés YoPratiqo

`yo_observed_pilot` utilise le consentement analytique existant. Aucun enregistrement, texte de réflexion ou texte de fiche ne fait partie de la charge utile.
- Italien : fin de lecture de la prise, choix effectif du vocabulaire ou des sons (avec indication de réécoute préalable), validation facultative d’une réflexion.
- Dominicain : fin du scénario gratuit, ouverture de la recherche depuis son lien, préférence déclarée et résultat sur les créneaux réservables commençant dans les 48 heures. Les horaires proposés utilisent le fuseau de l’appareil. Une collecte partielle et « Passer » donnent un résultat inconnu.
- Prendre la première recherche suivant la fin du scénario par participant observé. Une recherche sans réponse garde une préférence inconnue. Pour la disponibilité, publier les inconnus séparément des oui/non. Pour le passage à la séance réalisée, conserver tous les participants ayant fini le scénario, même sans recherche. Vérifier les réservations et les séances réalisées séparément ; le clic ne les prouve pas. Les événements soumis au consentement ne constituent pas un décompte exhaustif des apprenants.
