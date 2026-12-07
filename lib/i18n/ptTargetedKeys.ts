import type { TranslationKey } from "./types";

/**
 * Dictionary keys rendered on the Brazilian Portuguese (pt-BR) Spanish-learning
 * funnel: sign-up / login, consent, learner role choice, legal footer links
 * and the locale switcher. These MUST have an authored `pt` value in
 * `locales/pt.json`; every other key falls back pt → es → en.
 *
 * Checked by `scripts/validate_i18n.ts` and `tests/i18n/ptBrazilianPortuguese.test.ts`.
 * All values are machine-assisted drafts awaiting native review
 * (see docs/i18n/pt-BR-native-review.md).
 */
export const PT_TARGETED_KEYS = [
  "anErrorOccurred",
  "companionProfileSyncError",
  "companionProfileSyncRetry",
  "footerCancellation",
  "footerCodeOfConduct",
  "footerPrivacy",
  "footerTerms",
  "loading",
  "localeCurrencyLabel",
  "localeLanguageLabel",
  "loginAcceptTermsLabel",
  "loginAccountTitle",
  "loginAlreadyConnectedBody",
  "loginAlreadyConnectedTitle",
  "loginAuthErrorSession",
  "loginChangeGoogleAccount",
  "loginChangePath",
  "loginChangePathHelper",
  "loginConsentAnd",
  "loginContinueAccept",
  "loginContinueDashboard",
  "loginContinueWithGoogle",
  "loginGenericAuthError",
  "loginIntentContinueHint",
  "loginIntentLearnerTitle",
  "loginIntentTeacherTitle",
  "loginPrivacyPolicy",
  "loginRedirectRoleChoice",
  "loginReturnHome",
  "loginSignOut",
  "loginSignOutError",
  "loginWorking",
  "loginWrongGoogleAccountPrompt",
  "onboardingRoleChoiceContinueLearner",
  "onboardingRoleChoiceContinueTeacher",
  "onboardingRoleChoiceEyebrow",
  "onboardingRoleChoiceHeading",
  "onboardingRoleChoiceLearner",
  "onboardingRoleChoiceLearnerHint",
  "onboardingRoleChoiceSubtitle",
  "onboardingRoleChoiceTeacher",
  "onboardingRoleChoiceTeacherCardHint",
  "onboardingRoleChoiceTeacherHint",
  "onboardingRoleChoiceTitle",
  "productCafeName",
] as const satisfies readonly TranslationKey[];
