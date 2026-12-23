import { receiveConnectNotification } from "@/lib/payments/connectNotificationRoute";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return receiveConnectNotification(request);
}
