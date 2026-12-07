import en from "../lib/i18n/locales/en.json";
import fr from "../lib/i18n/locales/fr.json";
import es from "../lib/i18n/locales/es.json";
import pt from "../lib/i18n/locales/pt.json";
import { rawDictionaries, translate } from "../lib/i18n/dictionaries";
import { PT_TARGETED_KEYS } from "../lib/i18n/ptTargetedKeys";
import { LOCALE_FALLBACKS, type TranslationKey } from "../lib/i18n/types";

// Complete locales: every key of en.json, nothing more.
const dictionaries = { fr, es } as const;
const sourceKeys = Object.keys(en).sort();
const sourceSet = new Set(sourceKeys);

let hasError = false;

for (const [locale, dictionary] of Object.entries(dictionaries)) {
  const keys = Object.keys(dictionary).sort();
  const keySet = new Set(keys);

  const missing = sourceKeys.filter((key) => !keySet.has(key));
  const extra = keys.filter((key) => !sourceSet.has(key));

  if (missing.length > 0 || extra.length > 0) {
    hasError = true;
    console.error(`\n${locale}.json is out of sync with en.json`);
    if (missing.length > 0) console.error(`Missing (${missing.length}): ${missing.join(", ")}`);
    if (extra.length > 0) console.error(`Extra (${extra.length}): ${extra.join(", ")}`);
  }
}

// Targeted locale: Brazilian Portuguese (pt-BR) only covers the Spanish-learning
// funnel. Rules:
//   1. pt.json may be partial, but every key it has must exist in en.json and
//      be a non-empty string.
//   2. Every key in PT_TARGETED_KEYS must be authored in pt.json.
//   3. Fallback: every en.json key resolves for `pt` to the first non-empty value
//      along LOCALE_FALLBACKS.pt (pt → es → en) — never to the raw key.
const ptEntries = Object.entries(pt as Record<string, unknown>);
const ptExtra = ptEntries.filter(([key]) => !sourceSet.has(key)).map(([key]) => key);
const ptEmpty = ptEntries
  .filter(([, value]) => typeof value !== "string" || value.trim().length === 0)
  .map(([key]) => key);
const ptMissingTargeted = PT_TARGETED_KEYS.filter((key) => {
  const value = (pt as Record<string, unknown>)[key];
  return typeof value !== "string" || value.trim().length === 0;
});

if (ptExtra.length > 0) {
  hasError = true;
  console.error(`\npt.json has keys that do not exist in en.json (${ptExtra.length}): ${ptExtra.join(", ")}`);
}
if (ptEmpty.length > 0) {
  hasError = true;
  console.error(`\npt.json has empty or non-string values (${ptEmpty.length}): ${ptEmpty.join(", ")}`);
}
if (ptMissingTargeted.length > 0) {
  hasError = true;
  console.error(
    `\npt.json is missing targeted funnel keys (${ptMissingTargeted.length}): ${ptMissingTargeted.join(", ")}` +
      "\nAdd them to lib/i18n/locales/pt.json (see docs/i18n/pt-BR-native-review.md).",
  );
}

const fallbackFailures: string[] = [];
for (const key of sourceKeys as TranslationKey[]) {
  const resolved = translate("pt", key);
  const expected = LOCALE_FALLBACKS.pt
    .map((locale) => rawDictionaries[locale][key])
    .find((value): value is string => typeof value === "string" && value.length > 0);
  if (resolved === key || resolved !== expected) fallbackFailures.push(key);
}
if (fallbackFailures.length > 0) {
  hasError = true;
  console.error(
    `\npt fallback (pt → es → en) did not resolve ${fallbackFailures.length} key(s): ${fallbackFailures.slice(0, 50).join(", ")}`,
  );
}

if (hasError) {
  process.exit(1);
}

const ptAuthored = ptEntries.length;
console.log(
  `i18n dictionaries are valid (${sourceKeys.length} keys per complete locale; ` +
    `pt: ${ptAuthored} authored, ${sourceKeys.length - ptAuthored} via pt → es → en fallback).`,
);
