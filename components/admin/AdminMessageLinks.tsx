import Link from "next/link";
import { MessageSquareText } from "lucide-react";
import { AdminInboxBadge } from "@/components/inbox/OfficialInboxLink";
import { adminComposeHref } from "@/lib/admin/profileContact";

export function AdminInboxLink() {
  return (
    <Link
      href="/admin/messages"
      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-teal-800 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
    >
      <MessageSquareText size={17} aria-hidden />
      Messages
      <AdminInboxBadge />
    </Link>
  );
}

type ContactLinkProps = {
  recipient: string | null;
  name: string | null;
  booking?: string;
  label?: string;
};

export function AdminContactLink({ recipient, name, booking, label = "Écrire" }: ContactLinkProps) {
  const href = adminComposeHref(recipient, booking);
  if (!href) return null;
  const context = booking ? ` · réservation ${booking.slice(0, 8)}` : "";
  return (
    <Link
      href={href}
      prefetch={false}
      className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
    >
      <MessageSquareText size={15} aria-hidden />
      {label}
      <span className="sr-only">{name ? ` · ${name}` : ""}{context}</span>
    </Link>
  );
}
