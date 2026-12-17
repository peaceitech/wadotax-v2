import { addDays } from "../dates.js";

/*
 * Sample opening hours: weekdays from 9:00 to 17:00 in Toronto, in 30-minute
 * appointments. The owner has not confirmed them, and the server decides what
 * is really free.
 */
export const APPOINTMENT_MINUTES = 30;
const FIRST_HOUR = 9;
const LAST_HOUR = 17;

export const appointmentTimes = Array.from(
  { length: ((LAST_HOUR - FIRST_HOUR) * 60) / APPOINTMENT_MINUTES },
  (_, index) => {
    const minutes = FIRST_HOUR * 60 + index * APPOINTMENT_MINUTES;
    const pad = (number) => String(number).padStart(2, "0");
    return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
  },
);

export const isWorkday = (date) =>
  ![0, 6].includes(new Date(Date.parse(date)).getUTCDay());

// The date itself, or the first workday after it.
export function toWorkday(date) {
  let day = date;
  while (!isWorkday(day)) day = addDays(day, 1);
  return day;
}

// The staff task that goes with an appointment.
export const getPreparationTask = ({ kind, time }) =>
  `Prepare for ${kind === "phone" ? "call" : "office visit"} · ${time}`;
