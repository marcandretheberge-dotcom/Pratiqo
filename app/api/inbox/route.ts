import { teamInboxRequest } from "@/lib/teamInboxServer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: Request) {
  return teamInboxRequest(request, false);
}

export function POST(request: Request) {
  return teamInboxRequest(request, false);
}
