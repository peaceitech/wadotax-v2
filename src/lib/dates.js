/*
 * Calendar dates as "YYYY-MM-DD" text, in the practice's time zone. Deadlines
 * are days, not moments, so they must not shift with the viewer's time zone.
 */
const TIME_ZONE = "America/Toronto";
const DAY = 86_400_000;

const dayParts = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function getToday(now = new Date()) {
  const { year, month, day } = Object.fromEntries(
    dayParts.formatToParts(now).map(({ type, value }) => [type, value]),
  );
  return `${year}-${month}-${day}`;
}

export const addDays = (date, days) =>
  new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10);

const daysBetween = (from, to) => (Date.parse(to) - Date.parse(from)) / DAY;

export const formatDate = (
  date,
  options = { month: "short", day: "numeric" },
  locale = "en-CA",
) =>
  new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" }).format(
    Date.parse(date),
  );

// "overdue", "today", "tomorrow", "later", or null without a deadline.
export function getDueWindow(dueOn, today) {
  if (!dueOn) return null;
  const days = daysBetween(today, dueOn);
  if (days < 0) return "overdue";
  return days === 0 ? "today" : days === 1 ? "tomorrow" : "later";
}
