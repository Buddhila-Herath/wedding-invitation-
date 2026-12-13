import { guestInputSchema, type GuestInput } from "../validations/guest.ts";
import { parseCsv, rowsToGuests } from "./import.ts";
import { guestDisplayName } from "./greetings.ts";

export const MAX_IMPORT_ROWS = 300;

/** One spreadsheet row after checking: ready to add, already on the list, or with a problem to fix. */
export type CheckedRow =
  | { row: number; name: string; status: "ok"; guest: GuestInput }
  | { row: number; name: string; status: "duplicate" }
  | { row: number; name: string; status: "error"; problem: string };

const PROBLEMS: Record<string, string> = {
  guestType: "Type must be individual, couple or family",
  primaryGuestName: "Name is missing, too long or contains HTML",
  secondaryGuestName: "A couple needs a second name",
  familyName: "Family name is too long or contains HTML",
  email: "Email is not valid",
  phone: "Phone is too long",
};

/** The same "same guest" rule everywhere: name plus second name / family, ignoring case. */
export const guestKey = (guest: { primaryGuestName?: string | null; secondaryGuestName?: string | null; familyName?: string | null }) =>
  [guest.primaryGuestName, guest.secondaryGuestName ?? guest.familyName].map((value) => (value ?? "").trim().toLowerCase()).join("|");

/**
 * Checks a whole spreadsheet without saving anything. Row numbers match the spreadsheet
 * (row 1 is the headings). `existingKeys` are the guests already on the list.
 */
export function checkGuestCsv(csv: string, existingKeys: Iterable<string> = []): { rows: CheckedRow[] } | { error: string } {
  const parsed = rowsToGuests(parseCsv(csv));
  if (!parsed) return { error: 'The first row needs column headings, including "Name".' };
  if (!parsed.length) return { error: "The file has no guests." };
  if (parsed.length > MAX_IMPORT_ROWS) return { error: `Import at most ${MAX_IMPORT_ROWS} guests at a time.` };
  const seen = new Set(existingKeys);
  const rows = parsed.map((raw, index): CheckedRow => {
    const row = index + 2;
    // The same name the guest list, invitation and notifications will show ("Silva Family", "Dilan & Sachini").
    const name = raw.primaryGuestName ? guestDisplayName(raw as Parameters<typeof guestDisplayName>[0]).slice(0, 120) : "(no name)";
    const result = guestInputSchema.safeParse(raw);
    if (!result.success) {
      const field = String(result.error.issues[0]?.path[0] ?? "guestType");
      return { row, name, status: "error", problem: PROBLEMS[field] ?? `${field} is not valid` };
    }
    const key = guestKey(result.data);
    if (seen.has(key)) return { row, name, status: "duplicate" };
    seen.add(key);
    return { row, name, status: "ok", guest: result.data };
  });
  return { rows };
}
