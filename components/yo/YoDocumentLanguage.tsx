"use client";

import { useEffect } from "react";
import { htmlLangFor } from "@/lib/yo/localize";
import type { YoInterfaceLocale } from "@/lib/yo/types";

/** SSR content owns its lang attribute; this also updates browser-level hints. */
export function YoDocumentLanguage({ locale }: { locale: YoInterfaceLocale }) {
  useEffect(() => {
    const previous = document.documentElement.lang;
    // `pt` is announced as Brazilian Portuguese; other locales keep their bare code.
    document.documentElement.lang = locale === "pt" ? htmlLangFor(locale) : locale;
    return () => { document.documentElement.lang = previous; };
  }, [locale]);
  return null;
}
