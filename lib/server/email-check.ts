import { createHash, randomInt } from "node:crypto";
import { Resolver } from "node:dns/promises";
import { mailAddress } from "@/lib/server/mail";
import { allowRequest } from "@/lib/server/rate-limit";
import SignupCode from "@/models/SignupCode";

const MINUTES = 15;
const MAX_TRIES = 5;
/** Wrong guesses one address may make per email and purpose, so a stranger cannot use up the code's tries for its real owner. */
const TRIES_PER_ADDRESS = 3;
const hash = (...parts: string[]) => createHash("sha256").update(parts.join("\n")).digest("hex");

/**
 * Whether the part after @ can receive mail at all, which catches typos such as "gmial.con".
 * When the lookup itself fails, the address is allowed: our problem must not block sign-up.
 */
export async function domainAcceptsMail(email: string) {
  if (process.env.EMAIL_DOMAIN_CHECK === "off") return true;
  const domain = email.slice(email.lastIndexOf("@") + 1);
  const dns = new Resolver({ timeout: 3000, tries: 1 });
  const missing = (error: unknown) => ["ENOTFOUND", "ENODATA"].includes((error as NodeJS.ErrnoException).code ?? "");
  try {
    const records = await dns.resolveMx(domain);
    // A single empty record is a domain saying it takes no mail.
    return records.some((record) => record.exchange !== "" && record.exchange !== ".");
  } catch (error) {
    if (!missing(error)) return true;
    // No mail record: mail then goes to the domain's own address, if it has one.
    return dns.resolve4(domain).then(() => true, (fallback) => !missing(fallback));
  }
}

/** A code made for one purpose cannot be used for the other. */
type Purpose = "signup" | "reset";
const key = (email: string, purpose: Purpose) => (purpose === "signup" ? hash(email) : hash(purpose, email));

/** Emails a new six-digit code, replacing any earlier one. False when the email could not be sent. */
export async function sendCode(email: string, purpose: Purpose) {
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await SignupCode.updateOne({ _id: key(email, purpose) }, { codeHash: hash(email, code), attempts: 0, expiresAt: new Date(Date.now() + MINUTES * 60_000) }, { upsert: true });
  return mailAddress(email, {
    subject: purpose === "signup" ? "Your verification code" : "Reset your password",
    text: `Your code is ${code}. Type it on the ${purpose === "signup" ? "sign-up" : "password reset"} page within ${MINUTES} minutes. If you did not ask for it, ignore this email.`,
    path: purpose === "signup" ? "/couple/register" : "/couple/forgot",
  });
}

/** A few tries only, so a six-digit code cannot be guessed. */
export async function checkCode(email: string, code: string, purpose: Purpose) {
  // Checked first: an address over its share is refused without touching the code's own counter.
  if (!await allowRequest(`code-${purpose}`, TRIES_PER_ADDRESS, MINUTES * 60_000, email)) return false;
  const found = await SignupCode.findOneAndUpdate(
    { _id: key(email, purpose), attempts: { $lt: MAX_TRIES }, expiresAt: { $gt: new Date() } },
    { $inc: { attempts: 1 } },
  ).lean<{ codeHash: string }>();
  return found?.codeHash === hash(email, code);
}

export const forgetCode = (email: string, purpose: Purpose) => SignupCode.deleteOne({ _id: key(email, purpose) });
