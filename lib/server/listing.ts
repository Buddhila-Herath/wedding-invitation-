/** Shared paging and filtering for the admin lists. */
export const PAGE_SIZE = 20;

export const pageOf = (params: URLSearchParams) => Math.min(10_000, Math.max(1, Math.trunc(Number(params.get("page"))) || 1));

export const pageCount = (total: number) => Math.max(1, Math.ceil(total / PAGE_SIZE));

/** Whole days in Sri Lanka time, from the date inputs. Anything that is not a date is ignored. */
export function dateRange(params: URLSearchParams) {
  const day = (name: string, time: string) => {
    const value = params.get(name) ?? "";
    const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T${time}+05:30`) : undefined;
    return date && !Number.isNaN(date.getTime()) ? date : undefined;
  };
  const from = day("from", "00:00:00.000");
  const to = day("to", "23:59:59.999");
  return from || to ? { ...(from && { $gte: from }), ...(to && { $lte: to }) } : undefined;
}

/** Typed search text as a literal, case-insensitive pattern. */
export function searchPattern(params: URLSearchParams) {
  const value = (params.get("q") ?? "").trim().slice(0, 80);
  return value ? new RegExp(value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i") : undefined;
}

export const accountSearch = (pattern: RegExp) => ({ $or: ["organizerName", "groomName", "brideName", "email"].map((field) => ({ [field]: pattern })) });
