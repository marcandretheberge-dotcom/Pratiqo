import { localeToBcp47 } from "@/lib/i18n/types";
import type { EmailLocale } from "@/lib/email/locale";

/**
 * A price the way the reader's language writes it: "40,00 $" in French, "$40.00" in English.
 * The narrow symbol keeps the plain "$" these emails always showed; the payment receipt is
 * the email that names the currency.
 */
export function formatEmailPrice(
  amount: number,
  locale: EmailLocale,
  options: { cents?: boolean } = {},
): string {
  const digits = options.cents === false ? 0 : 2;
  return new Intl.NumberFormat(localeToBcp47(locale), {
    style: "currency",
    currency: "CAD",
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(Number.isFinite(amount) ? amount : 0);
}
