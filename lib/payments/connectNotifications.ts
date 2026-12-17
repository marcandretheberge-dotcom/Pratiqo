import type Stripe from "stripe";
import type { SupabaseClient } from "@supabase/supabase-js";
import { connectStatusFromStripeAccount } from "./connect";

type ConnectReceiver = {
  stripe: Pick<Stripe, "parseEventNotification" | "accounts">;
  secret: string;
  live: boolean;
  admin: () => SupabaseClient;
};

const invalid = () => Response.json({ error: "Invalid notification." }, { status: 400 });

export async function handleConnectNotification(request: Request, receiver: ConnectReceiver) {
  const signature = request.headers.get("stripe-signature");
  if (!signature) return invalid();

  let notification;
  try {
    notification = receiver.stripe.parseEventNotification(
      await request.text(), signature, receiver.secret,
    );
  } catch {
    return invalid();
  }

  if (notification.object !== "v2.core.event" || notification.livemode !== receiver.live ||
      !/^evt_[A-Za-z0-9]+$/.test(notification.id)) return invalid();
  if (notification.type !== "v2.core.account[requirements].updated") {
    return Response.json({ received: true, outcome: "ignored" });
  }
  const related = notification.related_object;
  if (related?.type !== "v2.core.account" || !/^acct_[A-Za-z0-9]+$/.test(related.id)) return invalid();

  // A retry can arrive days later. Use the current Connect account, never the
  // notification's URL or a historical list of requirements. Replays assign
  // status fields only; they cannot fulfill a checkout or initiate a transfer.
  const eventId = notification.id;
  try {
    const admin = receiver.admin();
    const linked = await admin.from("teachers").select("id")
      .eq("stripe_account_id", related.id).maybeSingle();
    if (linked.error) throw linked.error;

    let outcome = "not_linked";
    if (linked.data) {
      const account = await receiver.stripe.accounts.retrieve(related.id);
      if (account.id !== related.id || account.deleted) throw new Error("Unavailable account");
      const saved = await admin.from("teachers").update(connectStatusFromStripeAccount(account))
        .eq("id", linked.data.id).eq("stripe_account_id", related.id).select("id").maybeSingle();
      if (saved.error || !saved.data) throw new Error("Connect status was not saved");
      outcome = "synced";
    }

    console.info("[stripe/webhook-v2]", { eventId, outcome });
    return Response.json({ received: true, outcome });
  } catch {
    console.error("[stripe/webhook-v2] sync failed", { eventId });
    return Response.json({ error: "Connect sync failed." }, { status: 503 });
  }
}
