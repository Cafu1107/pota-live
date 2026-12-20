// Date helpers. Dates the user picks are local calendar days ("YYYY-MM-DD");
// game times are UTC instants.

const pad = (n: number) => String(n).padStart(2, '0');

export function toDayKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayKey(): string {
  return toDayKey(new Date());
}

export function parseDayKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(key: string, delta: number): string {
  const d = parseDayKey(key);
  d.setDate(d.getDate() + delta);
  return toDayKey(d);
}

export function isValidDayKey(key: string | null | undefined): key is string {
  return !!key && /^\d{4}-\d{2}-\d{2}$/.test(key) && !Number.isNaN(parseDayKey(key).getTime());
}

/** Local day key of a UTC instant. */
export function localDayOf(iso: string): string {
  return toDayKey(new Date(iso));
}

/** UTC range [start, end) of a local day. */
export function localDayRange(key: string): [number, number] {
  const start = parseDayKey(key).getTime();
  const end = parseDayKey(addDays(key, 1)).getTime();
  return [start, end];
}

/**
 * Hours from UTC to US Eastern time at an instant. Daylight time runs from the second
 * Sunday of March, 02:00 EST, to the first Sunday of November, 02:00 EDT (the rule
 * since 2007). Worked out by hand: an Intl formatter with a time zone costs tens of
 * milliseconds on first use, and this runs on the launch path.
 */
export function usEasternOffsetHours(ms: number): number {
  const year = new Date(ms).getUTCFullYear();
  const sunday = (month: number, nth: number) => {
    const firstDay = new Date(Date.UTC(year, month, 1)).getUTCDay();
    return 1 + ((7 - firstDay) % 7) + 7 * (nth - 1);
  };
  const dstStart = Date.UTC(year, 2, sunday(2, 2), 7);
  const dstEnd = Date.UTC(year, 10, sunday(10, 1), 6);
  return ms >= dstStart && ms < dstEnd ? -4 : -5;
}

function usEasternDate(ms: number): string {
  const d = new Date(ms + usEasternOffsetHours(ms) * 3_600_000);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/** US Eastern calendar dates (ESPN's scoreboard days) that overlap the given local day. */
export function usEasternDatesForLocalDay(key: string): string[] {
  const [start, end] = localDayRange(key);
  const a = usEasternDate(start);
  const b = usEasternDate(end - 1);
  return a === b ? [a] : [a, b];
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// English date words without Intl, whose first use per locale costs several
// milliseconds on the glasses' CPU. Same output as en-GB toLocale*String, except "Sep"
// where newer ICU writes "Sept".
/** "20:30" in local time. */
export const clockTime = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
/** "Sunday", or "Sun" when short. */
export const weekdayName = (d: Date, short = false) => (short ? WEEKDAYS[d.getDay()].slice(0, 3) : WEEKDAYS[d.getDay()]);
/** "21 Dec". */
export const dayMonth = (d: Date) => `${d.getDate()} ${MONTHS[d.getMonth()]}`;

/**
 * Turkey has used a fixed UTC+3 since 2016. TBF publishes local wall-clock
 * times without an offset; this turns them into UTC ISO strings.
 */
export function istanbulToIso(local: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/.exec(local);
  if (!m) return new Date(local).toISOString();
  const ms = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4] - 3, +m[5], +(m[6] ?? 0));
  return new Date(ms).toISOString();
}

export function minutesUntil(iso: string): number {
  return (new Date(iso).getTime() - Date.now()) / 60000;
}

/** "MM:SS" → seconds. Accepts "H:MM:SS" too. */
export function clockToSeconds(clock: string | undefined | null): number {
  if (!clock) return 0;
  const parts = clock.split(':').map((p) => parseFloat(p) || 0);
  return parts.reduce((acc, p) => acc * 60 + p, 0);
}

export function secondsToClock(total: number): string {
  const s = Math.max(0, Math.round(total));
  return `${Math.floor(s / 60)}:${pad(s % 60)}`;
}

export function ageFrom(birthDate: string | undefined): number | undefined {
  if (!birthDate) return undefined;
  const b = new Date(birthDate);
  if (Number.isNaN(b.getTime())) return undefined;
  const now = new Date();
  let age = now.getFullYear() - b.getFullYear();
  const m = now.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < b.getDate())) age--;
  return age;
}
