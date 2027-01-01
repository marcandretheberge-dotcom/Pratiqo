import TeamInbox from "@/components/team-inbox/TeamInbox";

export const metadata = { title: "Messages de l’équipe", robots: { index: false, follow: false } };

type Query = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminInbox({ searchParams }: { searchParams: Query }) {
  const { recipient, booking } = await searchParams;
  const target = recipient !== undefined || booking !== undefined ? {
    recipient: typeof recipient === "string" ? recipient : "",
    booking: typeof booking === "string" ? booking : booking === undefined ? undefined : "",
  } : undefined;
  return <TeamInbox admin target={target} back="/admin" />;
}
