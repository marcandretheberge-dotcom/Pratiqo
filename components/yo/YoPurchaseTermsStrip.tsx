import Link from "next/link";
import { CheckCircle2, Gift } from "lucide-react";

import { YOPRATIQO_PAID_CHECKOUT_ENABLED } from "@/lib/config/yopratiqoPaidGate";
import { lstr, t } from "@/lib/yo/localize";
import type { YoLocale } from "@/lib/yo/types";

/**
 * Purchase terms shown on free YoPratiqo introductions.
 *
 * Roadmap item 7 requires public copy to match the current checkout state.
 * The 12-month access and 30-day guarantee describe the terms of a paid
 * purchase (`content/legal/yo-refund.*.md`). While
 * `YOPRATIQO_PAID_CHECKOUT_ENABLED` is false nothing can be bought, so the
 * strip says what is true today instead: the introduction is free and paid
 * courses are not on sale yet. Flipping the gate restores the purchase terms
 * without touching each page.
 */

const twelveMonthAccessLabel = lstr("Accès 12 mois", "12-month access", "Acceso por 12 meses");
const moneyBackLabel = lstr(
  "30 jours satisfait ou remboursé",
  "30-day money-back",
  "30 días de garantía de satisfacción",
);
const legalLinkLabel = lstr("Voir les conditions", "See the terms", "Ver las condiciones");
const freeIntroLabel = lstr("Introduction gratuite", "Free introduction", "Introducción gratuita");
const notOnSaleLabel = lstr(
  "Les parcours payants ne sont pas encore en vente.",
  "Paid courses are not on sale yet.",
  "Los cursos de pago aún no están a la venta.",
);

type Props = {
  locale: YoLocale;
  /** Chip background, so each page keeps its own palette. */
  chipClassName?: string;
};

export function YoPurchaseTermsStrip({
  locale,
  chipClassName = "bg-[#DDF4F1]/70",
}: Props) {
  const chip = `inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold text-[#0F6E56] ${chipClassName}`;

  if (!YOPRATIQO_PAID_CHECKOUT_ENABLED) {
    return (
      <div data-yo-purchase-terms="closed" className="flex flex-wrap items-center gap-2">
        <span className={chip}>
          <Gift className="size-3.5" aria-hidden />
          {t(freeIntroLabel, locale)}
        </span>
        <span className="text-xs text-[#0F6E56]/75">{t(notOnSaleLabel, locale)}</span>
      </div>
    );
  }

  return (
    <div data-yo-purchase-terms="open" className="flex flex-wrap items-center gap-2">
      <span className={chip}>
        <CheckCircle2 className="size-3.5" aria-hidden />
        {t(twelveMonthAccessLabel, locale)}
      </span>
      <span className={chip}>
        <CheckCircle2 className="size-3.5" aria-hidden />
        {t(moneyBackLabel, locale)}
      </span>
      <Link
        href="/legal/yo-remboursement"
        className="text-xs font-medium text-[#0F6E56]/75 underline-offset-2 hover:underline"
      >
        {t(legalLinkLabel, locale)}
      </Link>
    </div>
  );
}
