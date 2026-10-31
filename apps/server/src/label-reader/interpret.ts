import { addDays, isoDay as iso } from "../dates";
import type { RawItem, RawOutput, ShelfLife } from "./read";

export type Flag =
  | "no_reminder_date"
  | "unreadable_date"
  | "too_old"
  | "too_far"
  | "low_confidence"
  | "unlabeled_date"
  | "estimated";
/** The date was missed: such Items' photos are kept for prompt tuning (review log, ticket 18). */
export const REVIEW_FLAGS: Flag[] = ["no_reminder_date", "unlabeled_date"];
/** Notes explain how a Reminder Date was filled in; unlike Flags they don't mean Pukpui is unsure. */
export type Note = "month_end" | "remembered"; // remembered: name taken from barcode memory
export type Item = RawItem & {
  reminder_date: string | null;
  reminder_source: "exp" | "bbf" | "mfg+shelf_life" | "unlabeled" | "estimate" | null; // estimate: fresh-food keeping time
  flags: Flag[];
  notes: Note[];
};

const daysIn = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate(); // m is 1-based

/** Parses YYYY-MM-DD or YYYY-MM (to first or last day). Invalid → null. Buddhist Era years → CE. */
function parse(s: string | null, monthOnly: "first" | "last"): Date | null {
  const m = s?.match(/^(\d{4})-(\d{2})(?:-(\d{2}))?$/);
  if (!m) return null;
  let y = Number(m[1]);
  if (y > 2400) y -= 543;
  const mo = Number(m[2]);
  if (mo < 1 || mo > 12) return null;
  const d = m[3] ? Number(m[3]) : monthOnly === "last" ? daysIn(y, mo) : 1;
  if (d < 1 || d > daysIn(y, mo)) return null;
  return new Date(Date.UTC(y, mo - 1, d));
}

function addMonths(d: Date, n: number): Date {
  const y = d.getUTCFullYear(),
    m = d.getUTCMonth() + n;
  const target = new Date(Date.UTC(y, m, 1));
  const day = Math.min(d.getUTCDate(), daysIn(target.getUTCFullYear(), target.getUTCMonth() + 1));
  return new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), day));
}

function add(d: Date, { amount, unit }: ShelfLife): Date {
  if (unit === "day") return addDays(d, amount);
  return addMonths(d, unit === "month" ? amount : amount * 12);
}

const MONTH_ONLY = /^\d{4}-\d{2}$/;

/** [Reminder Date, source, the printed date string it came from (null for MFG + Shelf Life)]. */
function reminder(it: RawItem): [Date | null, Item["reminder_source"], string | null] {
  const exp = parse(it.exp, "last");
  if (exp) return [exp, "exp", it.exp];
  const bbf = parse(it.bbf, "last");
  if (bbf) return [bbf, "bbf", it.bbf];
  // ponytail: month-only MFG counts from day 1 so the Reminder Date is never later than reality.
  const mfg = parse(it.mfg, "first");
  if (mfg && it.shelf_life) return [add(mfg, it.shelf_life), "mfg+shelf_life", null];
  // Last resort: the latest date printed with no marker is usually the expiry (e.g. KEWPIE cap "181225 / 141026").
  // ponytail: a guess, so it always carries a Flag; lot codes that don't parse are skipped.
  let latest: [Date, string] | null = null;
  for (const s of it.unlabeled_dates) {
    const d = parse(s, "last");
    if (d && (!latest || d > latest[0])) latest = [d, s];
  }
  if (latest) return [latest[0], "unlabeled", latest[1]];
  return [null, null, null];
}

/** Pure: raw Claude output + barcodes the library found + today (YYYY-MM-DD) → Items with Reminder Date and Flags. */
export function interpret(raw: RawOutput, today: string, barcodes: string[] = []): Item[] {
  const now = parse(today, "first")!;
  const oldest = addMonths(now, -12),
    latest = addMonths(now, 36);
  return raw.items.map((it) => {
    const [date, source, printed] = reminder(it);
    const flags: Flag[] = [];
    if (!date) flags.push("no_reminder_date");
    else if (date < oldest) flags.push("too_old");
    else if (date > latest) flags.push("too_far");
    // A date that is present but unparseable could have outranked the one used, so never trust it silently.
    const monthOnly = { exp: "last", bbf: "last", mfg: "first" } as const;
    if ((["exp", "bbf", "mfg"] as const).some((k) => it[k] !== null && !parse(it[k], monthOnly[k])))
      flags.push("unreadable_date");
    if (source === "unlabeled") flags.push("unlabeled_date");
    if (it.confidence === "low") flags.push("low_confidence");
    return {
      ...it,
      barcode: it.barcode && barcodes.includes(it.barcode) ? it.barcode : null,
      reminder_date: date && iso(date),
      reminder_source: source,
      flags,
      notes: printed && MONTH_ONLY.test(printed) ? ["month_end"] : [],
    };
  });
}
