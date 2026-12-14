/** The business numbers on the admin dashboard, worked out from stored records. No database here, so it is easy to test. */

export const RANGES = { "30": "Last 30 days", "90": "Last 90 days", "365": "Last 12 months", all: "All time" } as const;
export type Range = keyof typeof RANGES;

export type PaymentRow = { status: "pending" | "approved" | "rejected"; amount: number; currency: string; templateName: string; category?: string; submittedAt: Date; reviewedAt?: Date };

export type Tally = { label: string; count: number; amount: number };

export type BusinessSummary = {
  currency: string;
  /** Approved money in the chosen period. */
  revenue: number;
  sales: number;
  averageSale: number;
  pending: { count: number; amount: number };
  rejected: { count: number; amount: number };
  /** Approved out of all reviewed, 0-100; null when nothing was reviewed. */
  approvalRate: number | null;
  /** The last 12 calendar months, oldest first, whatever the period. */
  months: Tally[];
  templates: Tally[];
  categories: Tally[];
  /** Payments in other currencies, left out of the money totals. */
  otherCurrency: number;
};

const ZONE = "Asia/Colombo";
const monthKey = (date: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: ZONE, year: "numeric", month: "2-digit" }).format(date).slice(0, 7);

/** When the money counts: the day it was accepted (or refused), else the day it was sent. */
const when = (row: PaymentRow) => (row.status === "pending" ? row.submittedAt : row.reviewedAt ?? row.submittedAt);

function group(rows: PaymentRow[], key: (row: PaymentRow) => string): Tally[] {
  const found = new Map<string, Tally>();
  for (const row of rows) {
    const label = key(row);
    const tally = found.get(label) ?? { label, count: 0, amount: 0 };
    tally.count += 1;
    tally.amount += row.amount;
    found.set(label, tally);
  }
  return [...found.values()].sort((a, b) => b.amount - a.amount || b.count - a.count || a.label.localeCompare(b.label));
}

const total = (rows: PaymentRow[]) => ({ count: rows.length, amount: rows.reduce((sum, row) => sum + row.amount, 0) });

export function summarise(all: PaymentRow[], currency: string, range: Range, categoryName: (value?: string) => string, now = new Date()): BusinessSummary {
  const rows = all.filter((row) => row.currency === currency);
  const since = range === "all" ? 0 : now.getTime() - Number(range) * 86_400_000;
  const inPeriod = rows.filter((row) => when(row).getTime() >= since);
  const approved = inPeriod.filter((row) => row.status === "approved");
  const rejected = inPeriod.filter((row) => row.status === "rejected");
  // What is waiting is waiting, however long ago it was sent.
  const pending = rows.filter((row) => row.status === "pending");
  const revenue = total(approved).amount;
  const reviewed = approved.length + rejected.length;

  const [year, month] = monthKey(now).split("-").map(Number);
  const months = Array.from({ length: 12 }, (_, index) => {
    const date = new Date(Date.UTC(year, month - 12 + index, 15));
    const key = monthKey(date);
    const sold = rows.filter((row) => row.status === "approved" && monthKey(when(row)) === key);
    return { label: date.toLocaleDateString("en", { month: "short", year: "numeric", timeZone: ZONE }), ...total(sold) };
  });

  return {
    currency,
    revenue,
    sales: approved.length,
    averageSale: approved.length ? Math.round(revenue / approved.length) : 0,
    pending: total(pending),
    rejected: total(rejected),
    approvalRate: reviewed ? Math.round((approved.length / reviewed) * 100) : null,
    months,
    templates: group(approved, (row) => row.templateName),
    categories: group(approved, (row) => categoryName(row.category)),
    otherCurrency: all.length - rows.length,
  };
}
