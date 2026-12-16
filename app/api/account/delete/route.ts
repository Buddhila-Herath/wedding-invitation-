import { NextResponse } from "next/server";
import { compare } from "bcryptjs";
import { z } from "zod";
import { accountDeletedMail } from "@/lib/mail-messages";
import { guestWeddingFilter } from "@/lib/guests/scope";
import { audit } from "@/lib/server/audit";
import { clearCoupleSession, requireCouple, revokeCoupleSessions } from "@/lib/server/couple-auth";
import { jsonError, readJson, verifySameOrigin } from "@/lib/server/http";
import { mailAddress } from "@/lib/server/mail";
import { connectToDatabase } from "@/lib/server/mongodb";
import { allowFor } from "@/lib/server/rate-limit";
import CoupleAccount from "@/models/CoupleAccount";
import CustomRequest from "@/models/CustomRequest";
import Guest from "@/models/Guest";
import PaymentRequest from "@/models/PaymentRequest";
import PushSubscription from "@/models/PushSubscription";
import Receipt from "@/models/Receipt";
import Wedding from "@/models/Wedding";
import WeddingTemplate from "@/models/WeddingTemplate";
import Wish from "@/models/Wish";

const schema = z.object({ password: z.string().min(1).max(200) }).strict();

/**
 * The owner removes their own account: sites, guests, wishes, requests and sign-ins go. Approved
 * payments and their receipts stay, as the business's record of money it received.
 */
export async function POST(request: Request) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const auth = await requireCouple();
    if (auth.error) return auth.error;
    const coupleId = String(auth.couple._id);
    const body = await readJson(request);
    if (body.error) return body.error;
    const parsed = schema.safeParse(body.data);
    if (!parsed.success) return jsonError("Enter your password.", 400);
    if (!await allowFor("account-delete", coupleId, 5, 60 * 60_000)) return jsonError("Too many tries. Try again later.", 429);
    await connectToDatabase();
    const account = await CoupleAccount.findById(coupleId).select("+passwordHash email").lean<{ email: string; passwordHash: string }>();
    if (!account || !await compare(parsed.data.password, account.passwordHash)) return jsonError("That password is not correct.", 403);
    // Money may already be on its way for this receipt: it must be decided first.
    if (await PaymentRequest.exists({ coupleId, status: "pending" })) return jsonError("Your payment receipt is still being checked. You can delete the account after we answer it.", 409);

    const sites = await Wedding.find({ coupleId }).select("_id").lean<{ _id: string }[]>();
    for (const site of sites) {
      await Guest.deleteMany(guestWeddingFilter(site._id));
      await Wish.deleteMany({ weddingId: site._id });
    }
    await Wedding.deleteMany({ coupleId });
    const [rejected, requests] = await Promise.all([
      PaymentRequest.find({ coupleId, status: "rejected" }).select("receiptFileId").lean<{ receiptFileId: string }[]>(),
      CustomRequest.find({ coupleId }).select("files").lean<{ files?: string[] }[]>(),
    ]);
    await Receipt.deleteMany({ coupleId, _id: { $in: [...rejected.map((payment) => payment.receiptFileId), ...requests.flatMap((item) => item.files ?? [])] } });
    await PaymentRequest.deleteMany({ coupleId, status: "rejected" });
    await CustomRequest.deleteMany({ coupleId });
    await WeddingTemplate.deleteMany({ ownerCoupleId: coupleId });
    await PushSubscription.deleteMany({ ownerType: "couple", ownerId: coupleId });
    await CoupleAccount.deleteOne({ _id: coupleId });
    // The account is gone: nothing after this may turn a finished delete into an error.
    try {
      await revokeCoupleSessions(coupleId);
      await clearCoupleSession();
      await audit({ action: "account_delete", outcome: "success", actor: `account:${coupleId}` });
      await mailAddress(account.email, accountDeletedMail);
    } catch (error) {
      console.error("Finishing an account deletion failed:", error);
    }
    return NextResponse.json({ success: true, data: null });
  } catch (error) {
    console.error("Deleting an account failed:", error);
    // Every step removes by owner and the account itself goes last, so while the account still exists, running this again finishes the job.
    return jsonError("Deleting your account did not finish. Some of your data may already be removed; please try again.", 500);
  }
}
