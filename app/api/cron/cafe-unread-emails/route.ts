import { cafeUnreadEmailCron } from "@/lib/cafe/unreadEmail";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export const GET = cafeUnreadEmailCron;
export const POST = cafeUnreadEmailCron;
