# Brazilian Portuguese (pt-BR): native review and scope

Pratiqo's interface speaks Brazilian Portuguese (`pt`, shown as **Português (Brasil)**) only on the path a Brazilian learner takes to learn Spanish. Everything else falls back to Spanish.

> **Status: every pt string is a machine-assisted draft.** None of it has been reviewed by a native Brazilian Portuguese speaker. Do not treat it as final copy, and do not publish marketing that quotes it, until it has been reviewed.

## How it works

| Layer | Locale type | Fallback when `pt` is missing |
|---|---|---|
| Site dictionary (`lib/i18n/locales/*.json`) | `Locale = "en" \| "fr" \| "es" \| "pt"` | `pt → es → en` (`LOCALE_FALLBACKS`) |
| Typed copy tables, emails (`Record<CompleteLocale, …>`) | `CompleteLocale = "en" \| "fr" \| "es"` | `completeLocale(pt) = es` |
| YoPratiqo inline strings (`lstr`, `YoLocalizedString`) | `YoInterfaceLocale = YoLocale \| "pt"` | `pt → es → en → fr` (`YO_LOCALE_FALLBACKS`) |
| YoPratiqo components not translated yet | `YoLocale = "fr" \| "en" \| "es"` | `yoLegacyLocale(pt) = es` |

- `lstr(fr, en?, es?, pt?)` takes an optional 4th `pt` argument. The 635 existing positional calls are unchanged. `lstr({ fr, en, es, pt })` also works.
- `pickYoCopy({ fr, en, es?, pt? }, locale)` replaces `{ … }[locale]` lookups and `locale === "en" ? … : …` ternaries on translated pages.
- On YoPratiqo, the locale comes from `?lang=pt` (also `pt-BR`, `pt_BR`). Funnel pages use `getYoInterfaceLocale()`. Every other Yo page uses `getYoLocale()`, which reads `?lang=pt` as Spanish.
- **Entry redirect** (`proxy.ts` → `lib/yo/ptFunnel.ts`): a top-level navigation that enters the funnel from outside the site (`Sec-Fetch-Site: cross-site|none`) without `?lang` is redirected (307) to `?lang=pt` when the browser prefers Portuguese, or when the `pratiqo-locale` cookie is `pt`. Same-site clicks are never redirected, so a visitor who picks FR stays in French. An explicit `pratiqo-locale` cookie wins over `Accept-Language`.
- **Geo:** country `BR` now maps to locale `pt` with currency **USD** (BRL is not a supported currency).
- **Sign-up:** funnel login links add `&lang=pt`. The login page then switches the site locale to `pt`, and that choice is saved in the cookie.

## Translated surfaces (draft, need native review)

| Surface | Files |
|---|---|
| YoPratiqo home `/yo` | `app/yo/page.tsx`, `components/yo/YoAppHeroCard.tsx`, `YoAppValueStrip.tsx`, `YoLanguageQuickStart.tsx`, `YoPublicCompanionOnboardingCard.tsx`, `daily/TodayNavLink.tsx`, `rankings/RankingNavLink.tsx`, `lib/yo/publicCatalog.ts` |
| Spanish landing `/yo/langues/espagnol` | `app/yo/langues/espagnol/page.tsx`, `components/yo/study/*`, `lib/yo/study/navigation.ts` |
| Global Spanish intro `/yo/langues/espagnol/intro` | `app/yo/langues/espagnol/intro/page.tsx`, `lib/yo/spanishIntroA1.ts`, `lib/yo/copy.ts` (quiz, flashcards, reading, coach, unlock card), `components/yo/SpanishRegionalPractice.tsx` (component strings fall back to es) |
| Dominican Republic course home and free intro | `app/yo/langues/espagnol/pays/republique-dominicaine/page.tsx`, `…/intro/page.tsx`, `components/yo/DominicanRepublicIntroContent.tsx`, `lib/yo/dominicanRepublicA1.ts`, `components/yo/YoCourse{Hero,Path,CompanionPanel,AppHeader}.tsx`, `lib/yopratiqo/dominicanRepublicCourseProgress.ts`, `YoListeningExercisePreview.tsx`, `YoYoppoReward.tsx`, `YoAudioFeedbackProvider.tsx` |
| Shared app chrome on those pages | `YoAppHeader.tsx`, `YoLanguageSelector.tsx` (PT pill only where a page opts in), `YoStepNavigator.tsx`, `YoMobileAppStepShell.tsx`, `YoLessonDeck{,Header,Nav}.tsx`, `lib/yo/lessonDeckTypes.ts` |
| Checkout gate | `components/yo/YoPremiumModuleUnlockCTA.tsx` (currently hidden by the launch gate), `lib/config/yopratiqoPaidGate.ts` international notice |
| Sign-up / consent / role choice | `lib/i18n/locales/pt.json` (keys in `lib/i18n/ptTargetedKeys.ts`), `app/login/page.tsx` (Apple button) |
| SEO | `lib/yo/yopratiqoSeo.ts`: `pt` title/description for `hub`, `spanishLanding`, `spanishIntro`, plus a `pt-BR` hreflang alternate and `og:locale pt_BR` |
| Site language switcher | `components/LocaleSwitcher.tsx` ("Português (Brasil)", BR flag) |

**Marking convention.** In TypeScript, pt values sit next to their source string and each table carries a `// pt-BR: native review pending (docs/i18n/pt-BR-native-review.md)` comment. `pt.json` cannot hold comments, so this whole file stands for its review status. When a reviewer signs off a file, list it in the log at the bottom and remove that file's comment.

### What the reviewer should check

- Register: informal **você** throughout (no *tu* conjugations, no European Portuguese forms such as *autocarro* or *telemóvel*).
- Gender: learner-facing adjectives use the masculine generic (*pronto*, *conectado*). Decide whether to keep that or use neutral phrasing.
- Terms kept in English or Spanish on purpose: *flashcards*, *quiz*, *check-in*, *resort*, *Coach YoPratiqo*, *guagua*, *colmado*, and Spanish example phrases (*Hola*, *Mucho gusto*).
- Brand gender: the copy uses *a Pratiqo* (feminine, the platform) and *o YoPratiqo* / *o Yoppo* (masculine). Confirm with the brand owner.
- Brazil-specific adaptations made during translation (please confirm):
  - `spanishIntroA1`: the "Brazil is not Spanish-speaking" note and the Brazil quiz feedback now speak to a Brazilian reader ("como você bem sabe", "Essa você já sabia!").
  - `dominicanRepublicA1`: "the most popular spot for travellers from Quebec" became "o destino mais procurado pelos turistas". The phrase translations "Sou do Quebec" / "Sou do Canadá" are kept as literal translations of the Spanish examples. A Brazilian version (*Soy de Brasil*) would need new Spanish content and audio.
- Legal-adjacent text: the YoPratiqo international-sales notice (`yopratiqoPaidGate.ts`) and the consent labels in `pt.json` (`loginAcceptTermsLabel`, `loginContinueAccept`) also need **legal** review. Original wording was approved verbatim for fr/en/es.

## Not translated (falls back to Spanish)

- **Legal documents** (terms, privacy, refunds, YoPratiqo refund policy, etc.): these are binding text, so they are NOT machine-translated. Brazilian visitors read the Spanish (or French-only) version under a notice: *"Versão em português em preparação"* (`components/LegalLayout.tsx`).
- **Emails**: `EmailLocale` is `CompleteLocale`, so pt recipients get the Spanish email.
- **12-unit Spanish course** `/yo/langues/espagnol/parcours/**`: built on the shared foundation-course engine (`components/yo/german/*`, `components/yo/foundations/*`), used by every language. Translating it is a separate task.
- **Dominican Republic modules 2–5, workbooks, and `decouvrir`**: they render with `?lang=pt` in Spanish (or in the data's French/English where no Spanish exists).
- Widgets inside the lesson deck: Yoppo coach, speech practice, mission films, phrase-speed control, image alt text.
- `/yo/langues`, other languages, rankings, `/yo/aujourdhui`, the student dashboard, the marketplace: all Spanish fallback.
- Uruguayan Spanish track `app/yo/langues/espagnol/pays/uruguay`: built in a separate session, and excluded from the entry redirect until it ships pt copy.

## Open questions (product / founder)

1. **BRL pricing.** Prices stay in CAD (`$24,99 CAD`); BR geo shows USD for marketplace prices. Should there be a BRL price point, and should it be shown as an estimate or charged in BRL?
2. **Brazilian payment methods.** Pix and boleto are not offered; checkout stays Stripe card-only. Should Pix be enabled in Stripe for BR?
3. **Portuguese legal texts.** A lawyer needs to translate and validate the terms, privacy and refund policies (including LGPD wording) before the notice can be removed.
4. **Emails in pt.** Welcome and booking emails are in Spanish for now.
5. **Uruguayan teacher partnership.** Should the Uruguay track become the default Spanish destination for Brazilian visitors (instead of the Dominican Republic) once it exists?

## Checks

```bash
npm run test:i18n-pt          # tests/i18n/ptBrazilianPortuguese.test.ts + scripts/validate_i18n.ts
```

- `scripts/validate_i18n.ts` checks that every key in `pt.json` exists in `en.json` and is non-empty, and that every key in `PT_TARGETED_KEYS` is authored. It also checks that each of the ~3,570 keys resolves for `pt` through `pt → es → en`, never to a raw key.
- The test also scans the targeted page sources for `lstr(...)` calls or inline `{ fr, en }` copy objects without a `pt` value, and walks `spanishIntroA1`, `dominicanRepublicA1` and the lesson copy for `YoLocalizedString` values missing `pt`.

## Review log

| Date | Reviewer | Files approved |
|---|---|---|
| — | — | — |
