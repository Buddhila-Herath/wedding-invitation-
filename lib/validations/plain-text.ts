import { z } from "zod";

/** Text that looks like markup or script: HTML tags, comments, script URLs or control characters. */
export function looksLikeMarkup(value: string) {
  return /<\s*(?:[/!?]|[a-z])/i.test(value) || /(?:javascript|vbscript)\s*:|data\s*:\s*text\/html/i.test(value) || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value);
}

export const MARKUP_MESSAGE = "Please use plain text only, without HTML tags or links to scripts.";

/** Free text typed by a person. Stored and shown as plain text, so markup is refused outright. */
export const plainText = (max: number) => z.string().trim().max(max).refine((value) => !looksLikeMarkup(value), MARKUP_MESSAGE);

const words = (key: string) => key.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase();

/**
 * The message to show for a failed check. Markup gets its own clear message; anything else says which
 * field failed and why ("Wedding information is invalid: footer › instagram url, Too big: ..."), so a
 * person can fix it instead of guessing. The text comes from the field names and rules, never from the input.
 */
export function invalidMessage(error: { issues: readonly { message: string; path?: readonly PropertyKey[] }[] }, general: string) {
  if (error.issues.some((issue) => issue.message === MARKUP_MESSAGE)) return MARKUP_MESSAGE;
  const issue = error.issues[0];
  const field = (issue?.path ?? []).filter((part): part is string => typeof part === "string").slice(-2).map(words).join(" › ");
  return field && issue?.message ? `${general.replace(/\.$/, "")}: ${field}, ${issue.message}` : general;
}
