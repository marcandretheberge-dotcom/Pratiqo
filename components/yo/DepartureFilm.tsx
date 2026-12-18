import { createElement } from "react";
import Script from "next/script";
import type { YoLocale } from "@/lib/yo/types";

export function DepartureFilm({ city, locale, mode = "both" }: {
  city: "bologne" | "montevideo";
  locale: YoLocale;
  mode?: "intro" | "replay" | "both";
}) {
  return <>
    {createElement("yo-departure", { city, lang: locale, mode, key: city + locale })}
    <Script type="module" src="/companion/travel/departures/player.js" />
  </>;
}
