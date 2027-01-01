/** Public projections only. The service role, membership lists and sender IDs stay on the server. */
export type Addressee = { id: string; name: string | null; email: string | null };
export type LessonContext = {
  booking: string | null;
  lessonDate?: string | null;
  lessonTime?: string | null;
};
export type Destination = LessonContext & { recipient: Addressee; participant: "student" | "teacher" | null };
export type TeamThread = LessonContext & {
  id: string;
  subject: string;
  preview: string;
  updatedAt: string;
  unread: boolean;
  announcement: boolean;
  recipient?: Addressee;
  count?: number;
};
export type TeamLine = { id: number; fromTeam: boolean; body: string; createdAt: string };
export type TeamList = { items: TeamThread[]; more: boolean; unread: number };
export type TeamDetail = { item: TeamThread; messages: TeamLine[]; more: boolean };
export const INBOX_SUBJECT_MAX = 120;
export const INBOX_BODY_MAX = 3000;
export const INBOX_PAGE_SIZE = 30;

export function lessonLabel(context: LessonContext, language: "en" | "fr" | "es") {
  let date = context.lessonDate;
  if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
    const calendarDay = new Date(date + "T00:00:00Z");
    if (Number.isFinite(calendarDay.valueOf()) && calendarDay.toISOString().slice(0, 10) === date) {
      date = calendarDay.toLocaleDateString(language, {
        year: "numeric", month: "long", day: "numeric", timeZone: "UTC",
      });
    }
  }
  // Calendar and wall-clock values from the reservation. Never shift a day using
  // the browser's time zone, and don't assume a time zone for free-form slots.
  const time = context.lessonTime?.replace(/^(\d{2}:\d{2}):00$/, "$1");
  return [date, time].filter(Boolean).join(" · ");
}
