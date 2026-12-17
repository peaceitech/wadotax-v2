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

// The same day in another month, or that month's last day.
export function addMonths(date, months) {
  const [year, month, day] = date.split("-").map(Number);
  const last = new Date(Date.UTC(year, month + months, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1 + months, Math.min(day, last)))
    .toISOString()
    .slice(0, 10);
}

const daysBetween = (from, to) => (Date.parse(to) - Date.parse(from)) / DAY;

export const formatDate = (
  date,
  options = { month: "short", day: "numeric" },
  locale = "en-CA",
) =>
  new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" }).format(
    Date.parse(date),
  );

// "Today", "Yesterday" or the date, for a moment such as a message.
export function formatMoment(timestamp) {
  const date = getToday(new Date(timestamp));
  const today = getToday();
  if (date === today) return "Today";
  if (date === addDays(today, -1)) return "Yesterday";
  return formatDate(date);
}

// The same inside a sentence: "today", "yesterday" or "on Dec 3".
export const formatMomentInText = (timestamp) => {
  const text = formatMoment(timestamp);
  return /\d/.test(text) ? `on ${text}` : text.toLowerCase();
};

// "overdue", "today", "tomorrow", "later", or null without a deadline.
export function getDueWindow(dueOn, today) {
  if (!dueOn) return null;
  const days = daysBetween(today, dueOn);
  if (days < 0) return "overdue";
  return days === 0 ? "today" : days === 1 ? "tomorrow" : "later";
}
