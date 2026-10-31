// Dates are UTC-midnight Dates or YYYY-MM-DD strings; "today" is Asia/Bangkok (UTC+7, no DST).
const DAY = 86_400_000;

/** YYYY-MM-DD of a UTC-midnight Date. */
export const isoDay = (d: Date) => d.toISOString().slice(0, 10);

export const addDays = (d: Date, n: number) => new Date(d.getTime() + n * DAY);

/** Whole days from `from` to `to`. */
export const daysBetween = (from: Date, to: Date) => Math.round((to.getTime() - from.getTime()) / DAY);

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
