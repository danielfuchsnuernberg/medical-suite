// Dates and times (REACH Core R6, June bug B13).
// A Moment (when something happened) is a number of milliseconds in UTC.
// A CalendarDate (an expiry, a course done) is a plain "YYYY-MM-DD" with no time at all, so it can never slip a day.

export type Moment = number;
export type CalendarDate = string;

const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

/** B156: a time zone the computer knows, or the computer's own (a forged or damaged setting never stops a screen). */
export function safeTimeZone(timeZone: unknown): string | undefined {
  if (typeof timeZone === "string" && timeZone) { try { new Intl.DateTimeFormat("en-GB", { timeZone }); return timeZone; } catch { /* falls back */ } }
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined; } catch { return undefined; }
}
const goodMoment = (m: unknown): m is number => typeof m === "number" && Number.isFinite(m) && Math.abs(m) <= 8.64e15;

/** Today's calendar date at the base, in its own time zone (from the country settings).
 *  B156: never throws: a time zone that doesn't exist counts as the computer's own; a moment that isn't one gives "" (no date). */
export function todayIn(timeZone: string, now: Moment = Date.now()): CalendarDate {
  if (!goodMoment(now)) return "";
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: safeTimeZone(timeZone), year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(now));
  const get = (t: string) => parts.find(p => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function isCalendarDate(s: unknown): s is CalendarDate {
  if (typeof s !== "string") return false;
  const m = ISO.exec(s);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}

/** Whole days from a to b (b − a). Both are plain dates, so no time zone can move them. */
export function daysBetween(a: CalendarDate, b: CalendarDate): number {
  if (!isCalendarDate(a) || !isCalendarDate(b)) throw new Error(`Not a calendar date: ${a} / ${b}`);
  const ms = (s: string) => { const m = ISO.exec(s)!; return Date.UTC(+m[1], +m[2] - 1, +m[3]); };
  return Math.round((ms(b) - ms(a)) / 86400000);
}

export type ExpiryKind = "none" | "expired" | "today" | "tomorrow" | "soon" | "ok";
export const SOON_DAYS = 60;

/** How an expiry date looks today: the same answer in PNG and in Peru (B13).
 *  B156: never throws. An expiry that isn't a real date (2027-02-31, a number, junk from a forged change or an edited backup)
 *  counts as "no date" and comes with `check: true`, so a screen can show it as "to check". */
export function expiryStatus(expiry: CalendarDate | null | undefined, today: CalendarDate): { kind: ExpiryKind; days: number | null; check?: true } {
  if (expiry === null || expiry === undefined || expiry === "") return { kind: "none", days: null };
  if (!isCalendarDate(expiry)) return { kind: "none", days: null, check: true };
  if (!isCalendarDate(today)) return { kind: "none", days: null };
  const days = daysBetween(today, expiry);
  if (days < 0) return { kind: "expired", days };
  if (days === 0) return { kind: "today", days };
  if (days === 1) return { kind: "tomorrow", days };
  if (days <= SOON_DAYS) return { kind: "soon", days };
  return { kind: "ok", days };
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** "27 Nov 2026" (long) or "27/11/2026" (short), from the country setting. */
export function formatCalendarDate(d: CalendarDate, style: "long" | "short" = "long"): string {
  if (typeof d !== "string") return "";   // B156
  const m = ISO.exec(d);
  if (!m) return d;
  return style === "short" ? `${m[3]}/${m[2]}/${m[1]}` : `${+m[3]} ${MONTHS[+m[2] - 1]} ${m[1]}`;
}

/** "Friday 27 November 2026" for the Home screen. */
export function formatDayLong(d: CalendarDate): string {
  if (typeof d !== "string") return "";   // B156
  const m = ISO.exec(d);
  if (!m) return d;
  const wd = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay();
  return `${WEEKDAYS[wd]} ${+m[3]} ${MONTHS_LONG[+m[2] - 1]} ${m[1]}`;
}

/** A moment shown as the base's local time, 24-hour ("16:14"), whatever the computer's own clock is set to (R6). */
export function formatTimeIn(moment: Moment, timeZone: string): string {
  if (!goodMoment(moment)) return "";   // B156: never throws
  return new Intl.DateTimeFormat("en-GB", { timeZone: safeTimeZone(timeZone), hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(moment));
}
