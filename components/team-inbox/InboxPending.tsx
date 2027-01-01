"use client";

import React, { useEffect, useState } from "react";
import { useLocale } from "@/lib/locale-context";
import type { Locale } from "@/lib/i18n/types";

/** Keep the requested URL and its booking context if sign-in takes too long. */
export function InboxPending({ children, language, failed = false }: {
  children: React.ReactNode;
  language?: Locale;
  failed?: boolean;
}) {
  const { locale } = useLocale();
  const lang = language ?? locale;
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setSlow(true), 10000);
    return () => window.clearTimeout(id);
  }, []);
  if (!slow && !failed) return <>{children}</>;
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center gap-4 p-6 text-center">
      <p role="status">{lang === "en" ? "We’re having trouble opening your inbox." :
        lang === "es" ? "Hay un problema al abrir tu buzón." :
        "La messagerie prend du temps à s’ouvrir."}</p>
      <button type="button" className="min-h-11 rounded-full bg-teal-800 px-5 font-semibold text-white"
        onClick={() => window.location.reload()}>
        {lang === "en" ? "Try again" : lang === "es" ? "Volver a intentar" : "Réessayer"}
      </button>
    </div>
  );
}
