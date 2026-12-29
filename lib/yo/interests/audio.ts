import { publishedPremiumAudioPath } from "../audio/premiumPublished";
import { italianPremiumPath } from "../audio/italianPremium";
import { koreanAudioPath } from "../korean/audio";
// Exact existing Italian recordings; no new text or accent is assigned to these files.
const existingItalian: Record<string, string> = {
  "Scusi, dov’è il mercato?": "yo/it/italian-bologna-a1/v1/italian-standard/phrase/scusi-dov-e-il-mercato-b4072a51a8de.mp3",
  "Può ripetere, per favore?": "yo/it/italian-bologna-a1/v1/italian-standard/phrase/puo-ripetere-per-favore-e5422a0382a5.mp3",
};
export function interestAudioPath(locale: string, text: string): string | undefined {
  if (locale === "ko-KR") return koreanAudioPath(text);
  return locale === "it-IT"
    ? italianPremiumPath(text) ?? (Object.hasOwn(existingItalian, text) ? existingItalian[text] : undefined)
    : publishedPremiumAudioPath(locale, text);
}
