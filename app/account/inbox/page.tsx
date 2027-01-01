import TeamInbox from "@/components/team-inbox/TeamInbox";

export const metadata = { title: "Messages · Pratiqo", robots: { index: false, follow: false } };

export default async function AccountInbox({ searchParams }: {
  searchParams: Promise<{ from?: string | string[]; lang?: string | string[] }>;
}) {
  const { from, lang } = await searchParams;
  const back = from === "yo" ? "/yo" : from === "cafe" ? "/cafe" : from === "pratiqo" ? "/dashboard" : "/messages";
  return <TeamInbox back={back} language={lang === "fr" || lang === "en" || lang === "es" ? lang : undefined} />;
}
