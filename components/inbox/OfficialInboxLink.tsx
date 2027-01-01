"use client";

import React from "react";
import Link from "next/link";
import { Mail } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { isPratiqoNativeApp } from "@/lib/mobile/nativeBridge";
import type { Locale } from "@/lib/i18n/types";
import { useInboxUnread } from "./inboxUnread";

const titles = {
  fr: "Messages de l’équipe Pratiqo",
  en: "Messages from the Pratiqo team",
  es: "Mensajes del equipo de Pratiqo",
};

function unreadLabel(locale: Locale, count: number) {
  return {
    fr: count === 1 ? "1 non lu" : count + " non lus",
    en: count + " unread",
    es: count + " sin leer",
  }[locale];
}

const pill = "inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[#b83820] px-1.5 text-xs font-bold leading-none text-white ring-1 ring-white";

export function AdminInboxBadge() {
  const { user } = useAuth();
  const count = useInboxUnread(user?.is_anonymous ? undefined : user?.id, "admin");
  return count ? (
    <span className={pill}>
      <span aria-hidden>{count > 99 ? "99+" : count}</span>
      <span className="sr-only">{unreadLabel("fr", count)}</span>
    </span>
  ) : null;
}

type Props = { from: "pratiqo" | "cafe" | "yo" | "messages"; locale: Locale; expanded?: boolean };

export function OfficialInboxLink({ from, locale, expanded = false }: Props) {
  const { user } = useAuth();
  const userId = user?.is_anonymous ? undefined : user?.id;
  const count = useInboxUnread(userId);
  if (!userId) return null;
  const origin = from === "messages" && isPratiqoNativeApp() ? "pratiqo" : from;
  const label = titles[locale] + (count ? ", " + unreadLabel(locale, count) : "");
  return (
    <Link
      href={"/account/inbox?from=" + origin + "&lang=" + locale}
      prefetch={false}
      aria-label={label}
      title={label}
      className={expanded
        ? "inline-flex min-h-12 items-center gap-3 rounded-xl border border-teal-200 bg-teal-50 px-4 py-2 text-sm font-semibold text-teal-950 hover:bg-teal-100 focus-visible:outline-2"
        : "relative inline-flex size-11 shrink-0 items-center justify-center rounded-full text-teal-900 hover:bg-teal-900/10 focus-visible:outline-2" + (from === "yo" ? " dark:bg-teal-50 dark:hover:bg-teal-100" : "")}
    >
      <Mail size={21} aria-hidden />
      {expanded ? <span className="flex-1">{titles[locale]}</span> : null}
      {count ? (
        <span aria-hidden className={pill + (expanded ? "" : " absolute right-0 top-0")}>
          {count > 99 ? "99+" : count}
        </span>
      ) : null}
    </Link>
  );
}
