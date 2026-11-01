// Dates are UTC-midnight Dates or YYYY-MM-DD strings; "today" is Asia/Bangkok (UTC+7, no DST).
const DAY = 86_400_000;

/** YYYY-MM-DD of a UTC-midnight Date. */
export const isoDay = (d: Date) => d.toISOString().slice(0, 10);

export const addDays = (d: Date, n: number) => new Date(d.getTime() + n * DAY);

/** Whole days from `from` to `to`. */
export const daysBetween = (from: Date, to: Date) => Math.round((to.getTime() - from.getTime()) / DAY);

/** Calendar distance from `from` to `to` as whole years, months and days (always non-negative), plus signed `days`. */
export const span = (from: Date, to: Date) => {
  const days = daysBetween(from, to);
  const [a, b] = days < 0 ? [to, from] : [from, to];
  // Whole months a + n stays on or before b (a month end clamps: 31 Jan + 1 month = 28 Feb), then leftover days.
  const plus = (n: number) => {
    const t = new Date(Date.UTC(a.getUTCFullYear(), a.getUTCMonth() + n, 1));
    const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
    return new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), Math.min(a.getUTCDate(), last)));
  };
  let n = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth();
  if (plus(n) > b) n--;
  const [y, m, d] = [Math.floor(n / 12), n % 12, daysBetween(plus(n), b)];
  return { days, y, m, d };
};
export type Span = ReturnType<typeof span>;

/** Bangkok today as a UTC-midnight Date, plus HH:MM. */
export const bangkok = (now: Date) => {
  const iso = new Date(now.getTime() + 7 * 3_600_000).toISOString();
  return { today: new Date(`${iso.slice(0, 10)}T00:00:00Z`), hhmm: iso.slice(11, 16) };
};

export const thaiDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("th-TH", {
    day: "numeric",
    month: "short",
    year: "2-digit",
    timeZone: "UTC",
  });
