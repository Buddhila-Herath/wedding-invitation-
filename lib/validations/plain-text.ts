import { z } from "zod";

/** Text that looks like markup or script: HTML tags, comments, script URLs or control characters. */
export function looksLikeMarkup(value: string) {
  return /<\s*(?:[/!?]|[a-z])/i.test(value) || /(?:javascript|vbscript)\s*:|data\s*:\s*text\/html/i.test(value) || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value);
}

export const MARKUP_MESSAGE = "Please use plain text only, without HTML tags or links to scripts.";

/** Free text typed by a person. Stored and shown as plain text, so markup is refused outright. */
export const plainText = (max: number) => z.string().trim().max(max).refine((value) => !looksLikeMarkup(value), MARKUP_MESSAGE);

/** The message to show for a failed check: says what to fix when markup was the problem, otherwise the general one. */
export function invalidMessage(error: { issues: readonly { message: string }[] }, general: string) {
  return error.issues.some((issue) => issue.message === MARKUP_MESSAGE) ? MARKUP_MESSAGE : general;
}
