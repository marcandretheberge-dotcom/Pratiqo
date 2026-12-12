import "server-only";

export function dominicanJourneyPreviewEnabled() {
  return process.env.VERCEL_ENV === "preview" || process.env.NODE_ENV === "development";
}
