import { inboxAlertRequest } from "@/lib/teamInboxServer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(req: Request) { return inboxAlertRequest(req); }
export function POST(req: Request) { return inboxAlertRequest(req); }
